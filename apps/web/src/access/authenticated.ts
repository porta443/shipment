import type { Access, AccessArgs, FieldAccess } from 'payload'

import type { User } from '@/payload-types'

type isAuthenticated = (args: AccessArgs<User>) => boolean

/** Signed-in users only (any role). */
export const authenticated: isAuthenticated = ({ req: { user } }) => {
  return Boolean(user)
}

/** Field-level: signed-in users only (hides internal/PII fields from anonymous readers). */
export const authenticatedField: FieldAccess = ({ req: { user } }) => Boolean(user)

/**
 * Signed-in users (admin, MCP, REST) plus server-side Local API reads (`loadPage`, `loadPost`,
 * `loadLayout`). Blocks anonymous REST/GraphQL scraping of supporting collections and globals
 * that have no public API consumer of their own.
 *
 * Never use this on a collection with drafts (`Pages`, `Posts`): Local API callers with
 * `user: null` would read drafts. Use `authenticatedOrPublished` there.
 */
export const authenticatedOrLocal: Access = ({ req }) =>
  Boolean(req.user) || req.payloadAPI === 'local'

/**
 * Like `authenticatedOrLocal`, plus Payload's static file endpoint (`/api/media/file/:filename`).
 * Uploaded images and files remain publicly servable and SSR populates media via Local API, while
 * `/api/media` JSON metadata (`_objectKey`, timestamps, unreferenced uploads) stays private to
 * signed-in users.
 */
export const authenticatedOrLocalOrStaticFile: Access = ({ isReadingStaticFile, req }) =>
  Boolean(req.user) || req.payloadAPI === 'local' || Boolean(isReadingStaticFile)
