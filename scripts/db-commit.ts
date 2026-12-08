// Commits migrations/current/1-current.sql with graphile-migrate, and puts the file back
// byte-for-byte when the commit fails.
// usage: bun run db:commit [-m "message"]
//
// Why: `graphile-migrate commit` reads the current migration with its `--!include` lines
// expanded, and its own rollback writes that expanded text back (commands/commit.js, the
// catch block). A failed commit therefore leaves the fixtures inlined in current.sql.
import { readFileSync, writeFileSync } from 'node:fs'

const currentFile = 'migrations/current/1-current.sql'
const original = readFileSync(currentFile)

const { exitCode } = Bun.spawnSync(
  ['bun', '--env-file=.env', '-b', 'graphile-migrate', 'commit', ...process.argv.slice(2)],
  { stdio: ['inherit', 'inherit', 'inherit'] },
)

if (exitCode !== 0) {
  writeFileSync(currentFile, original)
  console.error(
    `\ndb:commit failed (exit ${exitCode}); ${currentFile} restored byte-for-byte.\n` +
      'commit replays the file on the dev database, so the SQL must be idempotent and must not\n' +
      'already have been applied by hand. If the error is "already exists", run\n' +
      '`bun run db:reset && bun run db:seed` ' +
      'and retry. Otherwise fix the SQL error shown above.',
  )
  process.exit(exitCode ?? 1)
}
