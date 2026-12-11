import { describe, expect, it } from 'vitest'

import {
  buildCsp,
  canonicalRedirect,
  HSTS_HEADER,
  PERMISSIONS_POLICY,
  REFERRER_POLICY,
  withSecurityHeaders,
} from '@/utilities/securityHeaders'

describe('canonicalRedirect', () => {
  it('upgrades plaintext HTTP to HTTPS on deployed Workers (301 for GET/HEAD, 308 for POST)', () => {
    const get = canonicalRedirect(new Request('http://example.com/about?x=1'), {
      enforceHttps: true,
    })
    expect(get?.status).toBe(301)
    expect(get?.headers.get('Location')).toBe('https://example.com/about?x=1')

    const post = canonicalRedirect(
      new Request('http://example.com/api/users/login', { method: 'POST' }),
      { enforceHttps: true },
    )
    expect(post?.status).toBe(308)
    expect(post?.headers.get('Location')).toBe('https://example.com/api/users/login')
  })

  it('never redirects localhost or already-HTTPS requests (including CF-Visitor)', () => {
    expect(
      canonicalRedirect(new Request('http://localhost:3000/'), {
        enforceHttps: true,
        siteUrl: 'https://example.com',
      }),
    ).toBeNull()
    expect(
      canonicalRedirect(new Request('http://127.0.0.1:4173/'), { enforceHttps: true }),
    ).toBeNull()
    expect(
      canonicalRedirect(new Request('https://example.com/about'), {
        enforceHttps: true,
        siteUrl: 'https://example.com',
      }),
    ).toBeNull()
    expect(
      canonicalRedirect(
        new Request('http://example.com/', {
          headers: { 'cf-visitor': '{"scheme":"https"}' },
        }),
        { enforceHttps: true },
      ),
    ).toBeNull()
  })

  it('canonicalizes www and apex to SITE_URL in a single hop, leaving other subdomains alone', () => {
    const fromWww = canonicalRedirect(new Request('http://www.example.com/blog?page=2'), {
      enforceHttps: true,
      siteUrl: 'https://example.com',
    })
    expect(fromWww?.status).toBe(301)
    expect(fromWww?.headers.get('Location')).toBe('https://example.com/blog?page=2')

    const toWww = canonicalRedirect(new Request('https://example.com/about'), {
      enforceHttps: true,
      siteUrl: 'https://www.example.com',
    })
    expect(toWww?.status).toBe(301)
    expect(toWww?.headers.get('Location')).toBe('https://www.example.com/about')

    // Unrelated subdomains are never redirected.
    expect(
      canonicalRedirect(new Request('https://shipment.example.com/'), {
        enforceHttps: true,
        siteUrl: 'https://example.com',
      }),
    ).toBeNull()
  })
})

describe('withSecurityHeaders', () => {
  it('sets full security headers and HSTS on HTTPS frontend responses', () => {
    const res = withSecurityHeaders(
      new Request('https://example.com/about'),
      new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
    )

    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('Referrer-Policy')).toBe(REFERRER_POLICY)
    expect(res.headers.get('Permissions-Policy')).toBe(PERMISSIONS_POLICY)
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
    expect(res.headers.get('Strict-Transport-Security')).toBe(HSTS_HEADER)
    expect(res.headers.get('X-Robots-Tag')).toBeNull()

    const csp = res.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("frame-ancestors 'self'")
    expect(csp).toContain('https://challenges.cloudflare.com')
    expect(csp).toContain('https://www.youtube-nocookie.com')
    expect(csp).toContain('upgrade-insecure-requests')
    expect(csp).not.toContain('ws:')
  })

  it('blocks all framing and indexing on /admin, and omits HSTS on HTTP localhost', () => {
    const res = withSecurityHeaders(
      new Request('http://localhost:3000/admin/login'),
      new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
      { dev: true },
    )

    expect(res.headers.get('X-Frame-Options')).toBe('DENY')
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    expect(res.headers.get('Strict-Transport-Security')).toBeNull()

    const csp = res.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("frame-src 'self'")
    expect(csp).toContain("form-action 'self'")
    expect(csp).toContain('https://fonts.googleapis.com')
    expect(csp).toContain('ws: wss:')
    expect(csp).not.toContain('upgrade-insecure-requests')
  })

  it('omits form-action on /admin/mcp/authorize so OAuth redirects to external clients work', () => {
    const csp = buildCsp('/admin/mcp/authorize', { https: true })
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain('form-action')
  })

  it('preserves stricter per-response headers such as Payload SVG sandbox CSP', () => {
    const svgCsp = "script-src 'none'; frame-src 'none'; object-src 'none'"
    const res = withSecurityHeaders(
      new Request('https://example.com/api/media/file/logo.svg'),
      new Response('<svg/>', {
        headers: {
          'Content-Security-Policy': svgCsp,
          'Content-Type': 'image/svg+xml',
        },
      }),
    )

    expect(res.headers.get('Content-Security-Policy')).toBe(svgCsp)
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
  })

  it('marks /api/* as noindex with a locked-down default CSP', () => {
    const res = withSecurityHeaders(
      new Request('https://example.com/api/pages'),
      Response.json({ docs: [] }),
    )
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    expect(res.headers.get('Content-Security-Policy')).toBe(
      "default-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
    )
  })

  it('copies immutable responses (e.g. Response.redirect) cleanly', () => {
    const immutable = Response.redirect('https://example.com/new', 302)
    const res = withSecurityHeaders(new Request('https://example.com/old'), immutable)
    expect(res).not.toBe(immutable)
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe('https://example.com/new')
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('Strict-Transport-Security')).toBe(HSTS_HEADER)
  })
})
