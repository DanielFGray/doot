// Creates the database owner role from DATABASE_URL, or resets its password if it exists.
// Runs as graphile-migrate's beforeReset action; connects as the root user.
import pg from 'pg'

// graphile-migrate hides DATABASE_URL from actions and passes the target database as GM_DBURL.
const { GM_DBURL: DATABASE_URL, ROOT_DATABASE_URL } = process.env
if (!DATABASE_URL || !ROOT_DATABASE_URL) throw new Error('GM_DBURL and ROOT_DATABASE_URL are required')

const owner = new URL(DATABASE_URL)
const client = new pg.Client({ connectionString: ROOT_DATABASE_URL })
await client.connect()
try {
  await client.query(
    `do $$
     declare
       r text := ${lit(decodeURIComponent(owner.username))};
       p text := ${lit(decodeURIComponent(owner.password))};
     begin
       if exists (select 1 from pg_roles where rolname = r) then
         execute format('alter role %I with login password %L', r, p);
       else
         execute format('create role %I with login password %L noinherit', r, p);
       end if;
     end $$`,
  )
} finally {
  await client.end()
}

// Dollar-quoted literal, safe for any content because the tag is unlikely to occur.
function lit(s) {
  const tag = `$q${Math.random().toString(36).slice(2)}$`
  return `${tag}${s}${tag}`
}
