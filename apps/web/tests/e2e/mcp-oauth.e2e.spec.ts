import { createHash, randomBytes } from 'node:crypto'

import { expect, test } from '@playwright/test'

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

// OAuth for the MCP endpoint (@payloadcms/plugin-mcp's built-in OAuth server) in a real browser:
// discovery (the challenge's link, the issuer's OpenID document and the site-root locations in
// src/app/[.]well-known.$.ts), the admin login sending a signed-out user back to the authorize
// endpoint, the Allow page at /admin/mcp/authorize, and a working token on /api/mcp. The client's
// redirect URI is answered by Playwright, so nothing leaves the machine.
const REDIRECT_URI = 'https://client.example/callback'

test.beforeAll(seedTestUser)
test.afterAll(cleanupTestUser)

const listTools = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }
const mcpHeaders = { Accept: 'application/json, text/event-stream' }

test('discovery: /api/mcp challenges anonymous callers, and the metadata is found', async ({
  request,
  baseURL,
}) => {
  const resource = `${baseURL}/api/mcp`
  const issuer = `${resource}/oauth`

  const mcp = await request.post('/api/mcp', { headers: mcpHeaders, data: listTools })
  expect(mcp.status()).toBe(401)
  expect(mcp.headers()['www-authenticate']).toContain(
    `resource_metadata="${resource}/oauth-protected-resource"`,
  )

  for (const path of [
    '/api/mcp/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/api/mcp',
    '/.well-known/oauth-protected-resource',
  ]) {
    const metadata = await request.get(path)
    expect(metadata.status(), path).toBe(200)
    expect(await metadata.json(), path).toMatchObject({ authorization_servers: [issuer], resource })
  }

  for (const path of [
    '/api/mcp/oauth/.well-known/openid-configuration',
    '/.well-known/oauth-authorization-server/api/mcp/oauth',
    '/.well-known/openid-configuration/api/mcp/oauth',
  ]) {
    const metadata = await request.get(path)
    expect(metadata.status(), path).toBe(200)
    expect(await metadata.json(), path).toMatchObject({
      issuer,
      authorization_endpoint: `${issuer}/authorize`,
      token_endpoint: `${issuer}/token`,
      registration_endpoint: `${issuer}/register`,
      code_challenge_methods_supported: ['S256'],
    })
  }

  expect((await request.get('/.well-known/not-ours')).status()).toBe(404)
})

test('a signed-out user logs in, allows the client, and it gets a working token', async ({
  page,
  request,
  baseURL,
}) => {
  const registration = await request.post('/api/mcp/oauth/register', {
    data: { client_name: 'E2E client', redirect_uris: [REDIRECT_URI] },
  })
  expect(registration.status()).toBe(201)
  const { client_id: clientId } = await registration.json()

  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const authorize = new URL('/api/mcp/oauth/authorize', baseURL)
  authorize.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state: 'e2e-state',
    resource: `${baseURL}/api/mcp`,
  }).toString()

  let callback: URL | undefined
  await page.route(`${REDIRECT_URI}**`, async (route) => {
    callback = new URL(route.request().url())
    await route.fulfill({ status: 200, contentType: 'text/plain', body: 'client callback' })
  })

  // Signed out: the admin login, which comes back to the authorize endpoint and on to the Allow page.
  await page.goto(authorize.toString())
  await expect(page).toHaveURL(/\/admin\/login\?redirect=/, { timeout: 30_000 })
  await page.fill('#field-email', testUser.email)
  await page.fill('#field-password', testUser.password)
  await page.click('button[type="submit"]')

  await expect(page).toHaveURL(/\/admin\/mcp\/authorize\?consent=/, { timeout: 30_000 })
  await expect(page.getByText('Allow E2E client to use your account?')).toBeVisible()
  await expect(page.getByText(`as ${testUser.email}`)).toBeVisible()
  await expect(page.getByText('return to client.example')).toBeVisible()

  // Enabled once the page has been in front of the user for a moment.
  const allow = page.getByRole('button', { name: 'Allow' })
  await expect(allow).toBeEnabled({ timeout: 10_000 })
  await allow.click()
  await expect(page.getByText('client callback')).toBeVisible()
  expect(callback?.searchParams.get('state')).toBe('e2e-state')
  expect(callback?.searchParams.get('iss')).toBe(`${baseURL}/api/mcp/oauth`)
  const code = callback?.searchParams.get('code')
  expect(code).toBeTruthy()

  const token = await request.post('/api/mcp/oauth/token', {
    form: {
      grant_type: 'authorization_code',
      code: code!,
      client_id: clientId,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
    },
  })
  expect(token.status()).toBe(200)
  const { access_token: accessToken, refresh_token: refreshToken } = await token.json()
  expect(refreshToken).toBeTruthy()

  // `request` shares no cookies with the page, so only the token authenticates these.
  const mcp = await request.post('/api/mcp', {
    headers: { ...mcpHeaders, Authorization: `Bearer ${accessToken}` },
    data: listTools,
  })
  expect(mcp.status()).toBe(200)
  expect(JSON.stringify(await mcp.json())).toContain('findDocuments')

  // The token only works for MCP, not as an admin login on the REST API.
  const rest = await request.get('/api/users/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  expect((await rest.json()).user).toBeNull()

  // Credentials stay out of MCP's reach (the Users collection's beforeOperation hook).
  const me = await request.post('/api/mcp', {
    headers: { ...mcpHeaders, Authorization: `Bearer ${accessToken}` },
    data: {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'updateDocument',
        arguments: {
          slug: 'users',
          where: { email: { equals: testUser.email } },
          data: { password: 'taken-over' },
        },
      },
    },
  })
  const result = JSON.stringify(await me.json())
  expect(result).toContain('"isError":true')
  expect(result).not.toMatch(/Updated: [1-9]/)

  // The refresh token trades for new tokens (Payload allows reusing it for 30 s, for clients that
  // refresh twice at once), but the code works only once.
  const refreshed = await request.post('/api/mcp/oauth/token', {
    form: { grant_type: 'refresh_token', refresh_token: refreshToken, client_id: clientId },
  })
  expect(refreshed.status()).toBe(200)
  expect((await refreshed.json()).access_token).toBeTruthy()
  const codeAgain = await request.post('/api/mcp/oauth/token', {
    form: {
      grant_type: 'authorization_code',
      code: code!,
      client_id: clientId,
      code_verifier: verifier,
    },
  })
  expect(codeAgain.status()).toBe(400)
})
