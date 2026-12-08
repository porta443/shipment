import { pbkdf2Sync } from 'node:crypto'

import { sql } from '@payloadcms/db-d1-sqlite'
import { drizzle } from '@payloadcms/db-d1-sqlite/drizzle/d1'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'

import { migrations } from '@/db/migrations'

// `20261208_131951_payload_beta_12`: until Payload beta.12 a patch made `payload` hash passwords
// with 100,000 PBKDF2 iterations under the prefix `pbkdf2-sha256-v2-i100000-l32:`. Payload now
// does the same through `auth.passwordHashIterations` but recognizes only
// `pbkdf2-sha256-100k-v1:`, so the migration rewrites the prefix; the rest of the hash (PBKDF2-
// SHA256, 100,000 iterations, 32 bytes, hex) is the same. Without it, every existing user would
// fail to log in. On its own in-memory D1 (workerd, like production), built from the committed
// migrations; the shared local D1 in `.wrangler/state` stays untouched.

const NAME = '20261208_131951_payload_beta_12'
const index = migrations.findIndex((migration) => migration.name === NAME)
const migration = migrations[index]!

const PATCHED = 'pbkdf2-sha256-v2-i100000-l32:'
const UPSTREAM = 'pbkdf2-sha256-100k-v1:'

let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ D1: D1Database }>>>
let db: ReturnType<typeof drizzle>

type Row = Record<string, unknown>
const all = async (query: string) => (await db.all(sql.raw(query))) as Row[]
const run = (query: string) => db.run(sql.raw(query))
const args = () => ({ db, payload: undefined, req: undefined }) as never

const hashOf = (password: string, salt: string, iterations: number, keyLength: number) =>
  pbkdf2Sync(password, salt, iterations, keyLength, 'sha256').toString('hex')

// What Payload does on login with a 100,000-iteration hash: derive with the stored salt and
// compare with the hash after the recognized prefix.
const verifies = (row: Row, password: string) => {
  const hash = row.hash as string
  expect(hash.startsWith(UPSTREAM)).toBe(true)
  return hashOf(password, row.salt as string, 100_000, 32) === hash.slice(UPSTREAM.length)
}

const ALICE = { salt: 'a1'.repeat(32), password: 'correct horse battery staple' }
const BOB = { salt: 'b2'.repeat(32), password: 'hunter2-but-longer' }
const LEGACY = 'c3c3c3c3'
const V1 = 'pbkdf2-sha256-v1:' + 'd4'.repeat(32)

beforeAll(async () => {
  proxy = await getPlatformProxy<{ D1: D1Database }>({ persist: false, remoteBindings: false })
  db = drizzle(proxy.env.D1)
  for (const earlier of migrations.slice(0, index)) await earlier.up(args())

  await run(`INSERT INTO users (id, email, salt, hash) VALUES
    (1, 'alice@example.com', '${ALICE.salt}', '${PATCHED}${hashOf(ALICE.password, ALICE.salt, 100_000, 32)}'),
    (2, 'bob@example.com', '${BOB.salt}', '${PATCHED}${hashOf(BOB.password, BOB.salt, 100_000, 32)}'),
    (3, 'legacy@example.com', 'e5', '${LEGACY}'),
    (4, 'v1@example.com', 'f6', '${V1}'),
    (5, 'nohash@example.com', NULL, NULL)`)
  await migration.up(args())
}, 60_000)

afterAll(async () => {
  await proxy?.dispose()
})

describe(NAME, () => {
  it('rewrites the patched prefix, so the stored hashes still verify', async () => {
    const rows = await all('SELECT id, salt, hash FROM users WHERE id IN (1, 2) ORDER BY id')
    expect(verifies(rows[0]!, ALICE.password)).toBe(true)
    expect(verifies(rows[1]!, BOB.password)).toBe(true)
    expect(verifies(rows[0]!, BOB.password)).toBe(false)
  })

  it('leaves every other hash alone', async () => {
    expect(await all('SELECT id, hash FROM users WHERE id >= 3 ORDER BY id')).toEqual([
      { id: 3, hash: LEGACY },
      { id: 4, hash: V1 },
      { id: 5, hash: null },
    ])
  })

  it('adds the session columns', async () => {
    const columns = (await all(`SELECT name FROM pragma_table_info('users_sessions')`)).map(
      (column) => column.name,
    )
    expect(columns).toEqual(
      expect.arrayContaining(['refresh_count', 'refreshed_at', 'label', 'type', 'metadata']),
    )
  })

  it('down puts the patched prefix back, and up redoes it', async () => {
    const before = await all('SELECT id, hash FROM users ORDER BY id')
    await migration.down(args())
    const reverted = await all('SELECT id, hash FROM users ORDER BY id')
    expect(reverted[0]!.hash).toBe(
      `${PATCHED}${hashOf(ALICE.password, ALICE.salt, 100_000, 32)}`,
    )
    expect(reverted.slice(2)).toEqual(before.slice(2))

    await migration.up(args())
    expect(await all('SELECT id, hash FROM users ORDER BY id')).toEqual(before)
  })
})
