# doot

a reddit clone built with remix.run, tailwind, and postgres

## running it

You need [bun](https://bun.sh) and `docker` with the compose plugin.

1. `bun install`

2. `bun run setup`

    Asks a few questions and writes `.env`, starts postgres 18 in docker, then
    creates the database and its owner role and applies the migrations.

3. `bun run db:seed` (optional)

    Loads existing data from a `pg_dump --data-only --inserts` file
    (`bun run db:seed path/to/dump.sql`, or set `SEED_FILE`; default
    `db/data_dump.sql`). Rows for `sessions` are skipped. Create such a dump
    with `bun run db:dump`.

4. `bun run start`

    Starts the development server.

## database

Schema changes use [graphile-migrate](https://github.com/graphile/migrate).

- `migrations/committed/` holds applied migrations; never edit them.
- Write new changes in `migrations/current.sql` and run `bun run db:watch`
  to apply them as you save. `bun run db:commit` turns the file into a new
  committed migration after checking it against a throwaway `_shadow` database.
- `db/types`, `db/functions` and `db/views` hold the functions, types and views.
  They are re-applied after every migrate, so edit them in place. A file lists
  its dependencies with `-- require <dir>/<file>.sql` comments. Changing a
  function's arguments or return type needs a `drop function` in a migration.
- `bun run db:reset` drops the database and rebuilds it from the migrations.
- `bun run db:migrate` applies pending migrations without dropping anything.
