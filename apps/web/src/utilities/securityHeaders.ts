/**
 * Sitewide HTTP hardening applied in `src/server.ts`:
 *
 * 1. **HTTPS & canonical host redirects (`canonicalRedirect`)**: upgrades plaintext HTTP to HTTPS
 *    on deployed Workers (defense-in-depth if Cloudflare's "Always Use HTTPS" is off) and
 *    redirects between `www.<host>` and `<host>` to match `SITE_URL` so apex and `www` don't
 *    serve duplicate origins. Localhost is never redirected.
 * 2. **Security headers (`withSecurityHeaders`)**: clickjacking protection (`X-Frame-Options` +
 *    `frame-ancestors`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`,
 *    `Permissions-Policy`, `Strict-Transport-Security` (HTTPS only), `X-Robots-Tag` on `/admin`
 *    and `/api` (so search engines don't index them without advertising the paths in `robots.txt`),
 *    and tailored Content-Security-Policy headers. Never overwrites a header a route already set
 *    (preserving Payload's strict SVG `Content-Security-Policy`).
 *
 * Pure: no Payload, TanStack or `cloudflare:workers` imports, so tests and the server entry can
 * load it directly.
 */

export const HSTS_HEADER = 'max-age=31536000; includeSubDomains'
export const REFERRER_POLICY = 'strict-origin-when-cross-origin'
export const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(), payment=(), usb=()'

/**
 * Allowlisted iframe origins for the Embed block (`src/blocks/Embed/providers.ts`), plus
 * Cloudflare Turnstile (`src/forms/turnstileClient.ts`).
 */
const FRONTEND_FRAME_ORIGINS = [
  'https://challenges.cloudflare.com',
  'https://www.youtube-nocookie.com',
  'https://player.vimeo.com',
  'https://www.loom.com',
  'https://open.spotify.com',
  'https://www.google.com',
  'https://calendly.com',
]

const isLocalHost = (hostname: string): boolean => {
  const lower = hostname.toLowerCase()
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '[::1]' ||
    lower === '::1' ||
    lower.endsWith('.localhost')
  )
}

/**
 * True when the visitor reached the Worker over HTTPS (either the request URL scheme or
 * Cloudflare's `CF-Visitor` header reports `https`).
 */
export const isHttpsRequest = (request: Request): boolean => {
  const url = new URL(request.url)
  if (url.protocol === 'https:') return true
  const cfVisitor = request.headers.get('cf-visitor')
  if (cfVisitor && /"scheme"\s*:\s*"https"/i.test(cfVisitor)) return true
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  return forwardedProto === 'https'
}

const isAdminPath = (pathname: string): boolean =>
  pathname === '/admin' || pathname.startsWith('/admin/')

const isApiPath = (pathname: string): boolean =>
  pathname === '/api' || pathname.startsWith('/api/')

const isMediaFilePath = (pathname: string): boolean => pathname.startsWith('/api/media/file/')

/**
 * OAuth consent page: its form POST redirects the browser to an external client's `redirect_uri`
 * (`claude.ai`, `chatgpt.com`, …), which Chromium/WebKit block if `form-action 'self'` is set.
 */
const isOAuthConsentPath = (pathname: string): boolean =>
  pathname === '/admin/mcp/authorize' || pathname.startsWith('/admin/mcp/authorize/')

const isWwwPair = (a: string, b: string): boolean => {
  const left = a.toLowerCase()
  const right = b.toLowerCase()
  return left !== right && (`www.${left}` === right || left === `www.${right}`)
}

export type CanonicalRedirectOptions = {
  /** Upgrade plaintext `http://` to `https://` for non-local hosts (true on deployed Workers). */
  enforceHttps?: boolean
  /** Configured public origin (`SITE_URL`). Used only for `www.` ↔ apex canonicalization. */
  siteUrl?: string
}

/**
 * Returns a permanent redirect when a request should be upgraded to HTTPS and/or canonicalized
 * between `www.` and the apex hostname of `siteUrl`, or `null` when it should proceed as-is.
 * Performs both upgrades in a single hop. Uses `301` for `GET`/`HEAD` and `308` for other methods
 * so non-GET requests are never silently downgraded to `GET`.
 */
export function canonicalRedirect(
  request: Request,
  options: CanonicalRedirectOptions = {},
): Response | null {
  const url = new URL(request.url)
  if (isLocalHost(url.hostname)) return null

  let targetProtocol = url.protocol
  let targetHost = url.host
  let changed = false

  if (options.enforceHttps && !isHttpsRequest(request)) {
    targetProtocol = 'https:'
    changed = true
  }

  if (options.siteUrl) {
    try {
      const canonical = new URL(options.siteUrl)
      if (!isLocalHost(canonical.hostname) && isWwwPair(url.hostname, canonical.hostname)) {
        targetHost = canonical.host
        if (canonical.protocol === 'https:') targetProtocol = 'https:'
        changed = true
      }
    } catch {
      // Malformed SITE_URL: skip host canonicalization.
    }
  }

  if (!changed) return null

  const location = `${targetProtocol}//${targetHost}${url.pathname}${url.search}`
  const method = request.method.toUpperCase()
  const status = method === 'GET' || method === 'HEAD' ? 301 : 308
  return new Response(null, { headers: { Location: location }, status })
}

export type SecurityHeadersOptions = {
  /** True under Vite dev (`pnpm dev`) so HMR websockets stay allowed in `connect-src`. */
  dev?: boolean
}

/**
 * Builds the `Content-Security-Policy` value for `pathname`.
 *
 * - `/admin/*`: blocks framing (`frame-ancestors 'none'`), allows Live Preview (`frame-src 'self'`)
 *   and the admin's Google Fonts stylesheet (`src/app/_payload.tsx`).
 * - `/api/media/file/*`: allows same-origin framing (`frame-ancestors 'self'`) for inline previews
 *   (Payload already sends a stricter sandbox CSP on SVGs, which `withSecurityHeaders` preserves).
 * - `/api/*`: locks down execution and framing (`default-src 'none'; frame-ancestors 'none'`).
 * - Frontend: allows same-origin framing (`frame-ancestors 'self'`, required by Payload Live
 *   Preview and on-page device previews), Cloudflare Turnstile, GA4, and the Embed block's
 *   allowlisted providers.
 */
export function buildCsp(
  pathname: string,
  { dev = false, https = false }: { dev?: boolean; https?: boolean } = {},
): string {
  const ws = dev ? ' ws: wss:' : ''
  const upgrade = https ? ['upgrade-insecure-requests'] : []

  if (isMediaFilePath(pathname)) {
    return ["frame-ancestors 'self'", ...upgrade].join('; ')
  }

  if (isApiPath(pathname)) {
    return ["default-src 'none'", "frame-ancestors 'none'", ...upgrade].join('; ')
  }

  if (isAdminPath(pathname)) {
    return [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      ...(isOAuthConsentPath(pathname) ? [] : ["form-action 'self'"]),
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob:",
      "worker-src 'self' blob:",
      `connect-src 'self'${ws}`,
      "frame-src 'self'",
      ...upgrade,
    ].join('; ')
  }

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    `connect-src 'self' https://challenges.cloudflare.com https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com${ws}`,
    `frame-src 'self' ${FRONTEND_FRAME_ORIGINS.join(' ')}`,
    ...upgrade,
  ].join('; ')
}

const setIfAbsent = (headers: Headers, name: string, value: string): void => {
  if (!headers.has(name)) headers.set(name, value)
}

/**
 * Adds standard security headers to `response` without overwriting any header the response
 * already set (such as Payload's strict SVG `Content-Security-Policy`). Returns the same response
 * when headers are mutable, or a copy when immutable. WebSocket upgrades (`101`) are untouched.
 */
export function withSecurityHeaders(
  request: Request,
  response: Response,
  options: SecurityHeadersOptions = {},
): Response {
  if (response.status === 101) return response

  const pathname = new URL(request.url).pathname
  const https = isHttpsRequest(request)
  const admin = isAdminPath(pathname)
  const api = isApiPath(pathname)

  const apply = (headers: Headers) => {
    setIfAbsent(headers, 'X-Content-Type-Options', 'nosniff')
    setIfAbsent(headers, 'Referrer-Policy', REFERRER_POLICY)
    setIfAbsent(headers, 'Permissions-Policy', PERMISSIONS_POLICY)
    setIfAbsent(headers, 'X-Frame-Options', admin ? 'DENY' : 'SAMEORIGIN')
    setIfAbsent(headers, 'Content-Security-Policy', buildCsp(pathname, { dev: options.dev, https }))
    if (https) setIfAbsent(headers, 'Strict-Transport-Security', HSTS_HEADER)
    if (admin || api) setIfAbsent(headers, 'X-Robots-Tag', 'noindex, nofollow')
  }

  try {
    apply(response.headers)
    return response
  } catch {
    const copy = new Response(response.body, response)
    apply(copy.headers)
    return copy
  }
}
