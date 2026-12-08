/**
 * Passwords hash with 100,000 PBKDF2 iterations (`auth.passwordHashIterations`, the Workers
 * limit), under the prefix the `20261208_131951_payload_beta_12` migration rewrites old hashes
 * to, and a user can log in with one. Run from `api.int.spec.ts` with its Payload instance.
 */
import { sql } from '@payloadcms/db-d1-sqlite'
import type { Payload } from 'payload'
import { afterAll, describe, expect, it } from 'vitest'

export const passwordHash = (getPayload: () => Payload) =>
  describe('password hashing', () => {
    const email = `password-hash-${Date.now()}@example.com`
    const password = 'a-long-enough-password'
    let id: number | string | undefined

    afterAll(async () => {
      if (id !== undefined) {
        await getPayload().delete({ collection: 'users', id, overrideAccess: true })
      }
    })

    it('stores 100,000-iteration hashes and verifies them on login', async () => {
      const payload = getPayload()
      expect(payload.config.auth.passwordHashIterations).toBe(100_000)

      const user = await payload.create({
        collection: 'users',
        data: { email, password, role: 'author' },
        overrideAccess: true,
      })
      id = user.id

      const rows = (await payload.db.drizzle.all(
        sql`SELECT hash FROM users WHERE id = ${user.id}`,
      )) as { hash: string }[]
      expect(rows[0]!.hash.startsWith('pbkdf2-sha256-100k-v1:')).toBe(true)

      const login = await payload.login({ collection: 'users', data: { email, password } })
      expect(login.token).toEqual(expect.any(String))
      await expect(
        payload.login({ collection: 'users', data: { email, password: 'not-the-password' } }),
      ).rejects.toThrow()
    })
  })
