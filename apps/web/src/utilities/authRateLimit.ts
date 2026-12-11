/**
 * IP-based rate limiting for Payload's authentication endpoints (`/api/users/login`,
 * `/api/users/forgot-password`, `/api/users/reset-password`, `/api/users/unlock`,
 * `/api/users/first-register`).
 *
 * Payload's built-in `maxLoginAttempts` locks an existing user account after 5 wrong passwords,
 * which doesn't stop password spraying across non-existent emails or credential stuffing from one
 * IP, and still burns D1 reads and PBKDF2 CPU on every try. Checking `AUTH_RATE_LIMIT` here
 * rejects floods before Payload parses the body or touches D1.
 *
 * Pure: no Payload, TanStack or `cloudflare:workers` imports, so tests can call it directly.
 */

const AUTH_POST_OPERATIONS: ReadonlyMap<string, string> = new Map([
  ['/api/users/login', 'login'],
  ['/api/users/forgot-password', 'forgot-password'],
  ['/api/users/reset-password', 'reset-password'],
  ['/api/users/unlock', 'unlock'],
  ['/api/users/first-register', 'first-register'],
])

const RETRY_AFTER_SECONDS = 60

const stripTrailingSlash = (pathname: string) =>
  pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname

/** The rate-limited auth operation for this request, or `null` when the request isn't one. */
export const authRateLimitOperation = (request: Request): string | null => {
  if (request.method.toUpperCase() !== 'POST') return null
  const pathname = stripTrailingSlash(new URL(request.url).pathname)
  return AUTH_POST_OPERATIONS.get(pathname) ?? null
}

/** The client IP, which Cloudflare's edge sets and clients can't forge. */
const clientKey = (headers: Headers) => headers.get('cf-connecting-ip')?.trim() || 'unknown'

/**
 * Checks `binding` for a rate-limited auth POST. Returns a `429` JSON response (matching Payload's
 * error envelope so the admin login form displays the message) when over the limit, or `null`
 * when the request may proceed. Without a binding (Node dev server, tests), returns `null`.
 */
export async function checkAuthRateLimit(
  request: Request,
  binding: RateLimit | undefined,
): Promise<Response | null> {
  if (!binding) return null
  const operation = authRateLimitOperation(request)
  if (!operation) return null

  const { success } = await binding.limit({
    key: `auth:${operation}:${clientKey(request.headers)}`,
  })
  if (success) return null

  return Response.json(
    { errors: [{ message: 'Too many requests. Please try again shortly.' }] },
    {
      status: 429,
      headers: {
        'Cache-Control': 'private, no-store',
        'Retry-After': String(RETRY_AFTER_SECONDS),
      },
    },
  )
}
