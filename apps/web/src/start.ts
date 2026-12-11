import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start'

import { authRateLimitOperation, checkAuthRateLimit } from '@/utilities/authRateLimit'
import { withMediaCacheControl } from '@/utilities/mediaCacheControl'
import { withOnPageNoStore } from '@/utilities/onpageNoStore'
import { MEDIA_FILE_ROUTE } from '@/utilities/responsiveImage'
import { trailingSlashTarget } from '@/utilities/trailingSlash'

/**
 * Per-IP rate limit on Payload auth POSTs (`/api/users/login`, `forgot-password`, …), checked
 * before Payload parses the body or touches D1/PBKDF2. Active on Workers (`pnpm preview`,
 * staging, production); off under Node dev so local Playwright E2E logins don't share one counter.
 */
const authRateLimitMiddleware = createMiddleware({ type: 'request' }).server(
  async ({ next, request }) => {
    if (authRateLimitOperation(request)) {
      const { cloudflareEnv, isWorkersRuntime } = await import('#cloudflare-runtime')
      if (isWorkersRuntime) {
        const limited = await checkAuthRateLimit(request, cloudflareEnv.AUTH_RATE_LIMIT)
        if (limited) return limited
      }
    }
    return next()
  },
)

/**
 * `/foo/` → 308 `/foo`. Without it, TanStack's SSR redirects with a hard-coded 307 before any
 * route or `seo-redirects` lookup runs, and search engines treat a 307 as temporary.
 */
const trailingSlashMiddleware = createMiddleware({ type: 'request' }).server(({ next, request }) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next()

  const target = trailingSlashTarget(new URL(request.url))
  if (!target) return next()

  return new Response(null, { headers: { Location: target }, status: 308 })
})

/** No shared cache may store a response to a marked (`?_onpage=1`) URL; see withOnPageNoStore. */
const onpageNoStoreMiddleware = createMiddleware({ type: 'request' }).server(async ({ next, request }) => {
  const result = await next()
  return { ...result, response: withOnPageNoStore(request, result.response) }
})

/** Public, long-lived `Cache-Control` on media files (`/api/media/file/*`); see withMediaCacheControl. */
const mediaCacheMiddleware = createMiddleware({ type: 'request' }).server(async ({ next, pathname, request }) => {
  if (!pathname.startsWith(MEDIA_FILE_ROUTE)) return next()
  const result = await next()
  return { ...result, response: withMediaCacheControl(request, result.response) }
})

export const startInstance = createStart(() => ({
  requestMiddleware: [
    // Defining a start instance replaces TanStack's default request middleware, which is
    // exactly this CSRF check on server-function calls. Keep it.
    createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === 'serverFn' }),
    authRateLimitMiddleware,
    trailingSlashMiddleware,
    // Before (so around) every middleware that sets Cache-Control: it has the last word.
    onpageNoStoreMiddleware,
    mediaCacheMiddleware,
  ],
}))
