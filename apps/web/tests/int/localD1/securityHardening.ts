/**
 * Template-level Payload API hardening (`src/plugins/securityHardening.ts` + collection/global
 * read rules):
 * - `/api/access`, `/api/<collection>/access`, and `/api/globals/<slug>/access` require auth
 * - `createdBy` / `updatedBy` are hidden from anonymous readers
 * - `/api/media`, `/api/sections`, `/api/authors`, `/api/categories`, `/api/globals/header`, and
 *   `/api/globals/footer` deny anonymous REST reads while Local API SSR and static media file
 *   serving continue to work
 * - `/api/pages/versions` denies anonymous reads
 *
 * Runs from `api.int.spec.ts` with its Payload instance.
 */
import { handleEndpoints, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { paragraph, richText } from '@/blocks/shared/lexical'
import { Media } from '@/collections/Media'
import type { User } from '@/payload-types'

const stamp = Date.now()

export const securityHardeningSuite = (getPayload: () => Payload) =>
  describe('securityHardening', () => {
    let payload: Payload
    let adminUser: User & { collection: 'users' }
    let authCookie: string
    let pageId: number | undefined
    let sectionId: number | undefined

    const rest = (path: string, init: RequestInit = {}) =>
      handleEndpoints({
        config: payload.config,
        request: new Request(`http://localhost:3000${path}`, init),
      })

    beforeAll(async () => {
      payload = getPayload()
      const email = `sec-hardening-${stamp}@example.com`
      const password = 'sec-hardening-test-password'
      const created = await payload.create({
        collection: 'users',
        data: { email, password, role: 'admin' },
        overrideAccess: true,
      })
      adminUser = { ...created, collection: 'users' }

      const login = await payload.login({
        collection: 'users',
        data: { email, password },
      })
      authCookie = `payload-token=${login.token}`

      const page = await payload.create({
        collection: 'pages',
        data: {
          _status: 'published',
          layout: [
            {
              blockType: 'richText',
              richText: richText(paragraph('Public page')),
              section: { background: 'default', spacing: 'md' },
              variant: 'narrow',
            },
          ],
          slug: `sec-hardening-${stamp}`,
          title: `Security page ${stamp}`,
        },
        overrideAccess: false,
        user: adminUser,
      })
      pageId = page.id

      const section = await payload.create({
        collection: 'sections',
        data: {
          layout: [
            {
              blockType: 'richText',
              richText: richText(paragraph('Reusable section')),
              section: { background: 'default', spacing: 'md' },
              variant: 'narrow',
            },
          ],
          title: `Security section ${stamp}`,
        },
        overrideAccess: false,
        user: adminUser,
      })
      sectionId = section.id
    })

    afterAll(async () => {
      if (sectionId) await payload.delete({ collection: 'sections', id: sectionId, overrideAccess: true })
      if (pageId) await payload.delete({ collection: 'pages', id: pageId, overrideAccess: true })
      if (adminUser) await payload.delete({ collection: 'users', id: adminUser.id, overrideAccess: true })
    })

    it('blocks anonymous access to /api/access and collection/global docAccess, allowing signed-in users', async () => {
      const anonRoot = await rest('/api/access')
      expect(anonRoot.status).toBe(401)

      const anonCol = await rest('/api/pages/access', { method: 'POST' })
      expect(anonCol.status).toBe(401)

      const anonColId = await rest(`/api/pages/access/${pageId}`, { method: 'POST' })
      expect(anonColId.status).toBe(401)

      const anonGlobal = await rest('/api/globals/header/access', { method: 'POST' })
      expect(anonGlobal.status).toBe(401)

      const anonInternal = await rest('/api/payload-preferences/access', { method: 'POST' })
      expect(anonInternal.status).toBe(401)

      const authedRoot = await rest('/api/access', { headers: { Cookie: authCookie } })
      expect(authedRoot.status).toBe(200)
      const rootBody = (await authedRoot.json()) as { collections?: Record<string, unknown> }
      expect(rootBody.collections?.pages).toBeDefined()

      const authedCol = await rest(`/api/pages/access/${pageId}`, {
        method: 'POST',
        headers: { Cookie: authCookie, 'Content-Type': 'application/json' },
        body: '{}',
      })
      expect(authedCol.status).toBe(200)

      const authedGlobal = await rest('/api/globals/header/access', {
        method: 'POST',
        headers: { Cookie: authCookie, 'Content-Type': 'application/json' },
        body: '{}',
      })
      expect(authedGlobal.status).toBe(200)
    })

    it('hides createdBy and updatedBy from anonymous readers while keeping them for signed-in users', async () => {
      const anonRes = await rest(`/api/pages/${pageId}`)
      expect(anonRes.status).toBe(200)
      const anonDoc = (await anonRes.json()) as Record<string, unknown>
      expect(anonDoc.createdBy).toBeUndefined()
      expect(anonDoc.updatedBy).toBeUndefined()

      const authedRes = await rest(`/api/pages/${pageId}`, { headers: { Cookie: authCookie } })
      expect(authedRes.status).toBe(200)
      const authedDoc = (await authedRes.json()) as Record<string, unknown>
      expect(authedDoc.createdBy).toBeDefined()
      expect(authedDoc.updatedBy).toBeDefined()
    })

    it('blocks anonymous REST reads on media, sections, authors, categories, header, footer, and versions', async () => {
      for (const path of [
        '/api/media',
        '/api/sections',
        '/api/authors',
        '/api/categories',
        '/api/globals/header',
        '/api/globals/footer',
        '/api/pages/versions',
      ]) {
        const res = await rest(path)
        expect(res.status, path).toBe(403)
      }

      // Signed-in REST still works.
      const authedSections = await rest('/api/sections', { headers: { Cookie: authCookie } })
      expect(authedSections.status).toBe(200)

      // Local API SSR (anonymous, overrideAccess: false) still works.
      const localSections = await payload.find({
        collection: 'sections',
        overrideAccess: false,
        where: { id: { equals: sectionId } },
      })
      expect(localSections.totalDocs).toBe(1)

      const localHeader = await payload.findGlobal({ slug: 'header', overrideAccess: false })
      expect(localHeader).toBeDefined()

      // Media read allows static file serving (`/api/media/file/:filename`) anonymously.
      const readMedia = Media.access?.read
      if (typeof readMedia !== 'function') throw new Error('Media has no read access')
      const anonRestStatic = await readMedia({
        isReadingStaticFile: true,
        req: { payloadAPI: 'REST', user: null } as never,
      } as never)
      expect(anonRestStatic).toBe(true)
      const anonRestJson = await readMedia({
        isReadingStaticFile: false,
        req: { payloadAPI: 'REST', user: null } as never,
      } as never)
      expect(anonRestJson).toBe(false)
    })
  })
