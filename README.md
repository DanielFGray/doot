# doot

a Reddit-style community site (tagged posts, votes, threaded comments) read through a Twitter-style single feed, built with React Router, Effect, Tailwind and Postgres

## running it

You need [bun](https://bun.sh) and the `ops` CLI, which provisions the dev
database from `cartridge.json` (postgres with the citext, pgcrypto and
pg_hashids extensions).

1. `bun install`

2. `bun run db:up`

    Starts the local dev postgres, creates the dev, shadow and test databases,
    and writes their connection settings to `.env`, including `DATABASE_OWNER`
    and `DATABASE_URL`, which the doot service in `cartridge.json` declares.

3. `bun run db:reset`

    Rebuilds the dev database and applies the migrations.

4. `bun run db:seed` (optional)

    Loads existing data from a `pg_dump --data-only --inserts` file
    (`bun run db:seed path/to/dump.sql`, or set `SEED_FILE`; default
    `db/data_dump.sql`). Rows for `sessions` are skipped.

5. `bun run dev`

    Starts the development server on http://localhost:5173.
    Register at /register, or log in as a seeded user whose password you know. For a seeded
    user whose password you do not know, mint a session cookie:
    `curl -H "Cookie: $(bun --env-file=.env scripts/dev-session.ts <username>)" localhost:5173/`. `bun run build && bun run start` serves the production build with Bun.

## database

Schema changes use [graphile-migrate](https://github.com/graphile/migrate).

- `migrations/committed/` holds applied migrations; never edit them.
- Write new changes in `migrations/current/1-current.sql` and run
  `bun run db:watch` to apply them as you save. This is graphile-migrate's
  intended flow: watch while you write, then commit. The current migration must
  be idempotent, because watch re-runs it on every save and commit replays it on
  the dev database.
- `bun run db:commit [-m "message"]` turns the file into a committed migration
  after checking it against the shadow database. If the commit fails,
  graphile-migrate leaves any `--!include` lines expanded in the file; the script
  restores the file byte-for-byte and prints the reason. A commit also fails when
  the SQL was applied to the dev database outside watch and is not idempotent
  (for example a bare `create table`). Make it idempotent, or run
  `bun run db:reset && bun run db:seed` and commit again.
- Functions, types and views live in `migrations/fixtures/{types,functions,views}`.
  To change one, edit its fixture and add `--!include functions/<name>.sql` to
  `current.sql`; commit inlines the file into the migration. Functions use
  `create or replace`; changing a function's arguments or return type needs a
  `drop function` first in `current.sql`. Types and views are dropped and
  recreated.
- `bun run db:reset` drops and rebuilds the dev database from the committed
  migrations, with no data; `bun run db:seed` loads the seed data again.
  `bun run db:migrate` applies pending ones.

## checks

`bun run verify` runs React Router typegen, `tsc --noEmit`, and the database
integration tests (`ops dev db test -- scripts/test-db.sh`, which migrates the
test database first).
