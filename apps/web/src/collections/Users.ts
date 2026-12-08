import type { CollectionBeforeOperationHook, CollectionConfig } from 'payload'

import { Forbidden } from 'payload'

/**
 * Credentials and auth state. An MCP client that could write one of these (an API key or password
 * it chose, an email it controls for a password reset) would keep access after the user removes
 * its session, so MCP never writes them.
 */
const CREDENTIAL_FIELDS = [
  '_verificationToken',
  '_verified',
  'apiKey',
  'apiKeyIndex',
  'email',
  'enableAPIKey',
  'hash',
  'lockUntil',
  'loginAttempts',
  'password',
  'resetPasswordExpiration',
  'resetPasswordToken',
  'salt',
  'sessions',
  'username',
]

/**
 * Refuses credential writes on MCP requests (`req.payloadAPI === 'MCP'`, set by
 * `@payloadcms/plugin-mcp` on every `/api/mcp` request, whatever authenticated it: OAuth token,
 * API key or the assistant's session). Other fields stay editable within the user's access, and
 * creating or deleting users is off in the plugin's `users.tools`. Change credentials in the admin.
 */
const refuseMCPCredentialWrites: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (req.payloadAPI !== 'MCP' || (operation !== 'create' && operation !== 'update')) {
    return
  }
  const data = (args as { data?: unknown }).data
  if (data && typeof data === 'object' && CREDENTIAL_FIELDS.some((field) => field in data)) {
    throw new Forbidden(req.t)
  }
}

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  auth: {
    // Lets MCP clients and other scripts authenticate with `users API-Key <key>`.
    useAPIKey: true,
  },
  fields: [
    // Email added by default
    // Add more fields as needed
  ],
  hooks: {
    beforeOperation: [refuseMCPCredentialWrites],
  },
  versions: false,
}
