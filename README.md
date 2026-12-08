# doot

a reddit clone built with React Router, Effect, tailwind, and postgres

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

    Starts the development server on http://localhost:5173. To see the logged-in
    view, fake a login with a seeded session: `curl -H "Cookie: $(bun --env-file=.env scripts/dev-session.ts <username>)" localhost:5173/`
    (login is not ported yet). `bun run build && bun run start` serves the production build with Bun.

## database

Schema changes use [graphile-migrate](https://github.com/graphile/migrate).

- `migrations/committed/` holds applied migrations; never edit them.
- Write new changes in `migrations/current/1-current.sql` and run
  `bun run db:watch` to apply them as you save. `bun run db:commit` turns the
  file into a committed migration after checking it against the shadow database.
- Functions, types and views live in `migrations/fixtures/{types,functions,views}`.
  To change one, edit its fixture and add `--!include functions/<name>.sql` to
  `current.sql`; commit inlines the file into the migration. Functions use
  `create or replace`; changing a function's arguments or return type needs a
  `drop function` first in `current.sql`. Types and views are dropped and
  recreated.
- `bun run db:reset` drops and rebuilds the dev database from the committed
  migrations; `bun run db:migrate` applies pending ones.

## checks

`bun run verify` runs React Router typegen, `tsc --noEmit`, and the database
integration tests (`ops dev db test -- scripts/test-db.sh`, which migrates the
test database first).

`app/legacy/` holds the routes and slonik data layer that are not ported yet;
it is excluded from type checking and from the route config.
