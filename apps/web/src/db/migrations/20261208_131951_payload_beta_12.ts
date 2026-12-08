import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

// Password hashes. Until Payload beta.12 we patched `payload` to hash with 100,000 PBKDF2
// iterations (the Workers limit) and a `pbkdf2-sha256-v2-i100000-l32:` prefix. Payload now does
// the same through `auth.passwordHashIterations: 100000`, but writes (and only recognizes) the
// prefix `pbkdf2-sha256-100k-v1:`. The algorithm, iterations, key length and encoding are
// identical, so rewriting the prefix keeps every existing login working. `users` is the only
// auth collection.
const PATCHED_PREFIX = 'pbkdf2-sha256-v2-i100000-l32:'
const UPSTREAM_PREFIX = 'pbkdf2-sha256-100k-v1:'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`users_sessions\` ADD \`refresh_count\` numeric;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` ADD \`refreshed_at\` text;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` ADD \`label\` text;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` ADD \`type\` text;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` ADD \`metadata\` text;`)
  await db.run(sql`ALTER TABLE \`media\` ADD \`_stored\` integer;`)
  await db.run(sql`ALTER TABLE \`media\` ADD \`_transforms\` text;`)
  await db.run(sql`ALTER TABLE \`media\` ADD \`original__stored\` integer;`)
  await db.run(sql`ALTER TABLE \`_media_v\` ADD \`version__stored\` integer;`)
  await db.run(sql`ALTER TABLE \`_media_v\` ADD \`version__transforms\` text;`)
  await db.run(sql`ALTER TABLE \`_media_v\` ADD \`version_original__stored\` integer;`)
  await db.run(
    sql`UPDATE \`users\` SET \`hash\` = ${UPSTREAM_PREFIX} || substr(\`hash\`, ${PATCHED_PREFIX.length + 1}) WHERE \`hash\` LIKE ${PATCHED_PREFIX + '%'};`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(
    sql`UPDATE \`users\` SET \`hash\` = ${PATCHED_PREFIX} || substr(\`hash\`, ${UPSTREAM_PREFIX.length + 1}) WHERE \`hash\` LIKE ${UPSTREAM_PREFIX + '%'};`,
  )
  await db.run(sql`ALTER TABLE \`users_sessions\` DROP COLUMN \`refresh_count\`;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` DROP COLUMN \`refreshed_at\`;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` DROP COLUMN \`label\`;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` DROP COLUMN \`type\`;`)
  await db.run(sql`ALTER TABLE \`users_sessions\` DROP COLUMN \`metadata\`;`)
  await db.run(sql`ALTER TABLE \`media\` DROP COLUMN \`_stored\`;`)
  await db.run(sql`ALTER TABLE \`media\` DROP COLUMN \`_transforms\`;`)
  await db.run(sql`ALTER TABLE \`media\` DROP COLUMN \`original__stored\`;`)
  await db.run(sql`ALTER TABLE \`_media_v\` DROP COLUMN \`version__stored\`;`)
  await db.run(sql`ALTER TABLE \`_media_v\` DROP COLUMN \`version__transforms\`;`)
  await db.run(sql`ALTER TABLE \`_media_v\` DROP COLUMN \`version_original__stored\`;`)
}
