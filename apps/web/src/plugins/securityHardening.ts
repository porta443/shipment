import {
  accessOperation,
  addDataAndFileToRequest,
  addLocalesToRequestFromData,
  createCreatedByField,
  createUpdatedByField,
  docAccessOperation,
  docAccessOperationGlobal,
  headersWithCors,
  type Collection,
  type CollectionConfig,
  type CollectionSlug,
  type Config,
  type Endpoint,
  type Field,
  type GlobalConfig,
  type PayloadRequest,
  type Plugin,
} from 'payload'

import { authenticated, authenticatedField } from '@/access/authenticated'

const unauthorized = (req: PayloadRequest): Response =>
  Response.json(
    { errors: [{ message: 'Unauthorized' }] },
    {
      headers: headersWithCors({ headers: new Headers(), req }),
      status: 401,
    },
  )

const hasFieldNamed = (fields: Field[] | undefined, name: string): boolean => {
  if (!fields) return false
  for (const field of fields) {
    if ('name' in field && field.name === name) return true
    if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        if (!('name' in tab) && hasFieldNamed(tab.fields, name)) return true
      }
    } else if (field.type === 'row' || field.type === 'collapsible') {
      if (hasFieldNamed(field.fields, name)) return true
    }
  }
  return false
}

const withPrivateAuthorshipFields = (
  fields: Field[] | undefined,
  authorship: CollectionConfig['authorship'] | GlobalConfig['authorship'],
  authCollections: CollectionSlug[],
): Field[] => {
  const existing = fields ?? []
  if (authorship === false || authCollections.length === 0) return existing

  const wantCreatedBy = authorship === true || authorship === undefined || authorship.createdBy !== false
  const wantUpdatedBy = authorship === true || authorship === undefined || authorship.updatedBy !== false

  const added: Field[] = []
  if (wantCreatedBy && !hasFieldNamed(existing, 'createdBy')) {
    added.push(
      createCreatedByField({
        authCollections,
        overrides: { access: { read: authenticatedField } },
      }),
    )
  }
  if (wantUpdatedBy && !hasFieldNamed(existing, 'updatedBy')) {
    added.push(
      createUpdatedByField({
        authCollections,
        overrides: { access: { read: authenticatedField } },
      }),
    )
  }
  return added.length > 0 ? [...existing, ...added] : existing
}

/** Root `GET /api/access`: requires a signed-in user so anonymous callers can't dump the schema. */
const guardedRootAccessEndpoint: Endpoint = {
  path: '/access',
  method: 'get',
  handler: async (req) => {
    if (!req.user) return unauthorized(req)
    const results = await accessOperation({ req })
    return Response.json(results, {
      headers: headersWithCors({ headers: new Headers(), req }),
      status: 200,
    })
  },
}

/** Collection `POST /api/<slug>/access/:id?`: requires a signed-in user. */
const guardedCollectionDocAccessEndpoint = (): Endpoint => ({
  path: '/access/:id?',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return unauthorized(req)
    await addDataAndFileToRequest(req)
    addLocalesToRequestFromData(req)

    const slug = req.routeParams?.collection
    const collections = req.payload.collections as Record<string, Collection | undefined>
    const collection = typeof slug === 'string' ? collections[slug] : undefined
    if (!collection) {
      return Response.json(
        { errors: [{ message: 'Collection not found' }] },
        { headers: headersWithCors({ headers: new Headers(), req }), status: 404 },
      )
    }

    const rawId = req.routeParams?.id
    let id: number | string | undefined
    if (typeof rawId === 'string') {
      const shouldParseNumber =
        req.payload.db.defaultIDType === 'number' && collection.customIDType !== 'text'
      id = shouldParseNumber ? parseFloat(rawId) : rawId
    }

    const result = await docAccessOperation({
      collection,
      data: req.data,
      id,
      req,
    })
    return Response.json(result, {
      headers: headersWithCors({ headers: new Headers(), req }),
      status: 200,
    })
  },
})

/** Global `POST /api/globals/<slug>/access`: requires a signed-in user. */
const guardedGlobalDocAccessEndpoint = (): Endpoint => ({
  path: '/access',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return unauthorized(req)
    await addDataAndFileToRequest(req)
    addLocalesToRequestFromData(req)

    const slug = req.routeParams?.global
    const globalConfig =
      typeof slug === 'string'
        ? req.payload.globals.config.find((entry) => entry.slug === slug)
        : undefined
    if (!globalConfig) {
      return Response.json(
        { errors: [{ message: 'Global not found' }] },
        { headers: headersWithCors({ headers: new Headers(), req }), status: 404 },
      )
    }

    const result = await docAccessOperationGlobal({
      data: req.data,
      globalConfig,
      req,
    })
    return Response.json(result, {
      headers: headersWithCors({ headers: new Headers(), req }),
      status: 200,
    })
  },
})

const GUARDED_MARKER = '__shipmentGuardedAccess'

const prependEntityEndpoint = (
  endpoints: CollectionConfig['endpoints'],
  endpoint: Omit<Endpoint, 'root'>,
): CollectionConfig['endpoints'] => {
  if (endpoints === false) return false
  const tagged = Object.assign(endpoint, { [GUARDED_MARKER]: true })
  return [tagged, ...(endpoints ?? [])]
}

const hasGuardedAccessEndpoint = (endpoints: Omit<Endpoint, 'root'>[] | false | undefined): boolean =>
  Array.isArray(endpoints) &&
  endpoints.some((endpoint) => Boolean((endpoint as Record<string, unknown>)[GUARDED_MARKER]))

/**
 * Template-level Payload API hardening. Register near the end of `plugins` so it also covers
 * collections and globals added by earlier plugins:
 *
 * 1. **Locks down `/api/access`, `/api/<collection>/access/:id?`, and `/api/globals/<slug>/access`**
 *    to authenticated users (`401` when anonymous). Payload 4 serves these publicly by default,
 *    exposing the complete collection, global, and field permission map to unauthenticated recon.
 *    Admin UI users (admins, editors, authors) are authenticated and continue to work unchanged.
 * 2. **Hides `createdBy` and `updatedBy` from anonymous readers** across every collection and
 *    global with authorship enabled, preventing admin user ID leaks in public API responses
 *    (same DB columns, no migration needed).
 * 3. **Restricts `readVersions` to authenticated users** whenever a collection or global didn't
 *    declare its own `readVersions`, so anonymous callers can't read historical versions via
 *    `/api/<collection>/versions`.
 */
export const securityHardening =
  (): Plugin =>
  (config: Config): Config => {
    const authCollections = (config.collections ?? [])
      .filter((collection) => Boolean(collection.auth))
      .map((collection) => collection.slug as CollectionSlug)

    const prevOnInit = config.onInit

    return {
      ...config,
      endpoints: [guardedRootAccessEndpoint, ...(config.endpoints ?? [])],
      collections: (config.collections ?? []).map((collection) => ({
        ...collection,
        access: {
          ...collection.access,
          readVersions: collection.access?.readVersions ?? authenticated,
        },
        endpoints: prependEntityEndpoint(collection.endpoints, guardedCollectionDocAccessEndpoint()),
        fields: withPrivateAuthorshipFields(
          collection.fields,
          collection.authorship,
          authCollections,
        ),
      })),
      globals: (config.globals ?? []).map((globalConfig) => ({
        ...globalConfig,
        access: {
          ...globalConfig.access,
          readVersions: globalConfig.access?.readVersions ?? authenticated,
        },
        endpoints: prependEntityEndpoint(globalConfig.endpoints, guardedGlobalDocAccessEndpoint()),
        fields: withPrivateAuthorshipFields(
          globalConfig.fields,
          globalConfig.authorship,
          authCollections,
        ),
      })),
      onInit: async (payload) => {
        // Also guard internal collections Payload adds after plugins (`payload-preferences`,
        // `payload-locked-documents`, `payload-jobs`, `payload-kv`).
        for (const collection of Object.values(payload.collections)) {
          const endpoints = collection.config.endpoints
          if (endpoints !== false && !hasGuardedAccessEndpoint(endpoints)) {
            collection.config.endpoints = [
              Object.assign(guardedCollectionDocAccessEndpoint(), { [GUARDED_MARKER]: true }),
              ...(endpoints ?? []),
            ]
          }
        }
        if (prevOnInit) await prevOnInit(payload)
      },
    }
  }
