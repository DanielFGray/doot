// Loads a `pg_dump --data-only --inserts` file into DATABASE_URL, then fixes sequences.
// usage: bun scripts/seed.mjs [dump-file]   (default: $SEED_FILE, then db/data_dump.sql)
//
// Rows for public.sessions are skipped: they are login tokens, stale by definition.
// The load is one transaction; any error leaves the database untouched.
import fs from 'node:fs'
import pg from 'pg'

const file = process.argv[2] ?? process.env.SEED_FILE ?? 'db/data_dump.sql'
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
if (!fs.existsSync(file)) {
  console.error(`seed file not found: ${file}\nPass a pg_dump --data-only --inserts file as an argument or set SEED_FILE.`)
  process.exit(1)
}

const SKIPPED_TABLES = ['public.sessions']

// Dumps written with --inserts put each statement on its own line(s) and end it with ";".
function withoutSkippedTables(sql) {
  const kept = []
  let skipping = false
  for (const line of sql.split('\n')) {
    if (!skipping && SKIPPED_TABLES.some(t => line.startsWith(`INSERT INTO ${t} `))) skipping = true
    if (!skipping) kept.push(line)
    else if (line.trimEnd().endsWith(';')) skipping = false
  }
  return kept.join('\n')
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
try {
  await client.query('begin')
  await client.query(withoutSkippedTables(fs.readFileSync(file, 'utf8')))
  // Identity sequences are not advanced by explicit inserts (OVERRIDING SYSTEM VALUE).
  const { rows } = await client.query(`
    select s.relname as seq, format('%I.%I', t.relnamespace::regnamespace, t.relname) as tbl, a.attname as col
    from pg_depend d
      join pg_class s on s.oid = d.objid and s.relkind = 'S'
      join pg_class t on t.oid = d.refobjid
      join pg_attribute a on a.attrelid = t.oid and a.attnum = d.refobjsubid
    where d.deptype in ('a', 'i') and t.relnamespace = 'public'::regnamespace`)
  for (const { seq, tbl, col } of rows) {
    await client.query(
      `select setval(format('%I.%I', 'public', $1::text), coalesce(max(${pg.escapeIdentifier(col)}), 1), max(${pg.escapeIdentifier(col)}) is not null) from ${tbl}`,
      [seq],
    )
  }
  await client.query('commit')
  console.log(`seeded from ${file}; fixed ${rows.length} sequence(s)`)
} catch (e) {
  await client.query('rollback').catch(() => {})
  throw e
} finally {
  await client.end()
}
