import { describe, expect, it } from 'vitest'

import { authRateLimitOperation, checkAuthRateLimit } from '@/utilities/authRateLimit'

function makeLimiter(max: number): { binding: RateLimit; keys: string[] } {
  const counts = new Map<string, number>()
  const keys: string[] = []
  return {
    keys,
    binding: {
      limit: async ({ key }) => {
        keys.push(key)
        const next = (counts.get(key) ?? 0) + 1
        counts.set(key, next)
        return { success: next <= max }
      },
    },
  }
}

describe('authRateLimit', () => {
  it.each([
    ['/api/users/login', 'login'],
    ['/api/users/login/', 'login'],
    ['/api/users/forgot-password', 'forgot-password'],
    ['/api/users/reset-password', 'reset-password'],
    ['/api/users/unlock', 'unlock'],
    ['/api/users/first-register', 'first-register'],
  ])('matches POST %s as %s', (path, op) => {
    expect(authRateLimitOperation(new Request(`https://example.com${path}`, { method: 'POST' }))).toBe(
      op,
    )
    expect(authRateLimitOperation(new Request(`https://example.com${path}`, { method: 'GET' }))).toBeNull()
  })

  it('ignores non-auth endpoints', () => {
    expect(
      authRateLimitOperation(new Request('https://example.com/api/pages', { method: 'POST' })),
    ).toBeNull()
    expect(
      authRateLimitOperation(new Request('https://example.com/api/users/me', { method: 'GET' })),
    ).toBeNull()
  })

  it('returns 429 with Retry-After and Payload error shape once over the per-IP limit', async () => {
    const { binding, keys } = makeLimiter(2)
    const makeReq = (ip: string) =>
      new Request('https://example.com/api/users/login', {
        method: 'POST',
        headers: { 'cf-connecting-ip': ip },
      })

    expect(await checkAuthRateLimit(makeReq('203.0.113.10'), binding)).toBeNull()
    expect(await checkAuthRateLimit(makeReq('203.0.113.10'), binding)).toBeNull()

    const blocked = await checkAuthRateLimit(makeReq('203.0.113.10'), binding)
    expect(blocked?.status).toBe(429)
    expect(blocked?.headers.get('Retry-After')).toBe('60')
    expect(blocked?.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await blocked?.json()).toEqual({
      errors: [{ message: 'Too many requests. Please try again shortly.' }],
    })

    // Another IP has its own bucket.
    expect(await checkAuthRateLimit(makeReq('203.0.113.11'), binding)).toBeNull()
    expect(keys).toEqual([
      'auth:login:203.0.113.10',
      'auth:login:203.0.113.10',
      'auth:login:203.0.113.10',
      'auth:login:203.0.113.11',
    ])
  })

  it('passes through when no binding is configured', async () => {
    const req = new Request('https://example.com/api/users/login', { method: 'POST' })
    expect(await checkAuthRateLimit(req, undefined)).toBeNull()
  })
})
