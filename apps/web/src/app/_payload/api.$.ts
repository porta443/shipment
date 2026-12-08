/* THIS FILE WAS GENERATED AUTOMATICALLY BY PAYLOAD. MODIFY AT YOUR OWN RISK. */
import { payloadApiHandlers } from '@payloadcms/tanstack-start/routes'
import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_payload/api/$')({
  // Modified: the API has no pages, so a client-side navigation here loads the URL from the server
  // instead. The admin login navigates to its `redirect` with the client router, and the MCP
  // plugin's OAuth authorize endpoint (`/api/mcp/oauth/authorize`) sends signed-out users to the
  // login with a redirect back to itself. Requests from the server never reach this: the handlers
  // below answer them.
  beforeLoad: ({ location }) => {
    if (typeof document !== 'undefined') {
      throw redirect({ href: location.href, reloadDocument: true })
    }
  },
  server: {
    handlers: payloadApiHandlers({
      getConfig: async () => (await import('@payload-config')).default,
    }),
  },
})
