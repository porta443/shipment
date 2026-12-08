import { createFileRoute } from '@tanstack/react-router'

/**
 * OAuth discovery at the site root, for MCP clients that don't only follow the `401` challenge's
 * link to `/api/mcp/oauth-protected-resource`. `@payloadcms/plugin-mcp` serves the documents under
 * `/api`; this forwards the root locations clients derive from the resource and the issuer:
 *
 * - RFC 9728 protected resource metadata: `/.well-known/oauth-protected-resource` and its
 *   path-inserted form `/.well-known/oauth-protected-resource/api/mcp` (upstream's docs mount
 *   `oauthProtectedResourceHandler` here; forwarding gives the same response).
 * - RFC 8414 / OpenID metadata for the issuer `<origin>/api/mcp/oauth`, path-inserted:
 *   `/.well-known/oauth-authorization-server/api/mcp/oauth` and
 *   `/.well-known/openid-configuration/api/mcp/oauth`. The plugin only serves the path-appended
 *   `/api/mcp/oauth/.well-known/openid-configuration`, which MCP clients try last.
 *
 * Anything else is a 404.
 */
const wellKnownTarget = (pathname: string, apiRoute = '/api'): null | string => {
  const resource = `${apiRoute}/mcp`
  const issuer = `${resource}/oauth`
  switch (pathname.replace(/\/+$/, '')) {
    case '/.well-known/oauth-protected-resource':
    case `/.well-known/oauth-protected-resource${resource}`:
      return `${resource}/oauth-protected-resource`
    case `/.well-known/oauth-authorization-server${issuer}`:
    case `/.well-known/openid-configuration${issuer}`:
      return `${issuer}/.well-known/openid-configuration`
    default:
      return null
  }
}

const serve = async (request: Request): Promise<Response> => {
  const config = await (await import('@payload-config')).default
  const url = new URL(request.url)
  const target = wellKnownTarget(url.pathname, config.routes.api)
  if (!target) {
    return new Response('Not Found', { status: 404 })
  }
  // In-process, like servePluginFile: a Worker's subrequests to its own zone are unreliable.
  const { payloadApiHandlers } = await import('@payloadcms/tanstack-start/routes')
  const handlers = payloadApiHandlers({ getConfig: async () => config })
  url.pathname = target
  url.search = ''
  const forwarded = new Request(url, { headers: request.headers, method: request.method })
  return request.method === 'OPTIONS'
    ? handlers.OPTIONS({ request: forwarded })
    : handlers.GET({ request: forwarded })
}

export const Route = createFileRoute('/.well-known/$')({
  server: {
    handlers: {
      GET: ({ request }) => serve(request),
      OPTIONS: ({ request }) => serve(request),
    },
  },
})
