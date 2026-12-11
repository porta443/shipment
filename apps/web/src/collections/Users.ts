import {
  APIError,
  type CollectionBeforeOperationHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionConfig,
  type FieldHook,
  Forbidden,
  type PayloadRequest,
  ValidationError,
} from 'payload'

import { cloudflareEnv } from '#cloudflare-runtime'
import {
  admins,
  adminsField,
  adminsOrSelf,
  DEFAULT_ROLE,
  editorsOrSelf,
  hasRole,
  roleOptions,
} from '@/access/roles'

/**
 * Mark auth session cookies `Secure` on deployed HTTPS environments (production/staging or any
 * site with an `https://` `SITE_URL`). Local dev and `pnpm preview` run on `http://localhost`
 * where `Secure` cookies would break login in non-exempt clients.
 */
const useSecureAuthCookies = (() => {
  const appEnv = process.env.APP_ENV || cloudflareEnv.APP_ENV
  if (appEnv === 'production' || appEnv === 'staging') return true
  const siteUrl = process.env.SITE_URL || cloudflareEnv.SITE_URL || ''
  return siteUrl.startsWith('https://')
})()

/** The first account (from "Create first user" or a seed) is an admin, whatever was sent. */
const firstUserIsAdmin: FieldHook = async ({ operation, req, value }) => {
  if (operation !== 'create') return value
  const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true, req })
  return totalDocs === 0 ? 'admin' : value
}

/** The account acting on itself. Trusted calls with no user (seeds, scripts, tests) never are. */
const isSelf = (req: PayloadRequest, id: number | string | undefined) =>
  req.user != null && id != null && String(req.user.id) === String(id)

/*
 * Someone must keep the keys: admins can't demote or delete their own account. Only admins change
 * roles or delete users, so whoever does it is still an admin afterwards. Checked per document,
 * with no count of the other admins, so a bulk edit or delete of every admin can't race past it.
 */

const keepOwnAdminRole: CollectionBeforeChangeHook = ({ data, operation, originalDoc, req }) => {
  if (operation !== 'update' || originalDoc?.role !== 'admin' || !isSelf(req, originalDoc.id)) {
    return data
  }
  if (data.role === undefined || data.role === 'admin') return data
  throw new ValidationError({
    collection: 'users',
    errors: [{ message: "You can't remove your own admin role. Ask another admin.", path: 'role' }],
    req,
  })
}

const keepOwnAdminAccount: CollectionBeforeDeleteHook = ({ id, req }) => {
  if (isSelf(req, id) && hasRole(req.user, 'admin')) {
    throw new APIError("You can't delete your own admin account. Ask another admin.", 400)
  }
}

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
  // Roles: src/access/roles.ts. Only admins add, remove and promote users; everyone else sees and
  // edits their own account (editors can also see the others, to tell who created what).
  access: {
    create: admins,
    delete: admins,
    read: editorsOrSelf,
    unlock: admins,
    update: adminsOrSelf,
  },
  admin: {
    defaultColumns: ['email', 'role', 'updatedAt'],
    useAsTitle: 'email',
  },
  auth: {
    // Lets MCP clients and other scripts authenticate with `users API-Key <key>`. A key acts as
    // its user, with that user's role.
    useAPIKey: true,
    // Lock an account for 10 minutes after 5 failed passwords (Payload's defaults, kept explicit),
    // on top of the per-IP AUTH_RATE_LIMIT in wrangler.jsonc / src/start.ts.
    maxLoginAttempts: 5,
    lockTime: 600_000,
    cookies: {
      sameSite: 'Lax',
      secure: useSecureAuthCookies,
    },
  },
  hooks: {
    beforeChange: [keepOwnAdminRole],
    beforeDelete: [keepOwnAdminAccount],
    beforeOperation: [refuseMCPCredentialWrites],
  },
  fields: [
    // Email added by default
    {
      name: 'role',
      type: 'select',
      options: roleOptions,
      defaultValue: DEFAULT_ROLE,
      required: true,
      saveToJWT: true,
      // Users can't change their own role; field access is skipped for `overrideAccess` (seeds).
      access: { create: adminsField, update: adminsField },
      admin: {
        position: 'sidebar',
        description:
          'Admins manage everything, including users. Editors manage all content and site settings. ' +
          'Authors write blog posts and upload media, and edit only what they created.',
      },
      hooks: { beforeChange: [firstUserIsAdmin] },
    },
  ],
  versions: false,
}
