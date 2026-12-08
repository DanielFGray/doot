// Fakes a login for local development: inserts a session row for a user and prints the signed
// cookie to send with it. For seeded users whose password is unknown; otherwise log in at /login.
// usage: bun --env-file=.env scripts/dev-session.ts <username>
//   curl -H "Cookie: $(bun --env-file=.env scripts/dev-session.ts alice)" localhost:5173/
import { Effect, Layer, Schema } from 'effect'
import { SqlClient } from 'effect/sql'
import { PgLive } from '../app/server/db.server'
import { Sessions } from '../app/server/sessions.server'

const username = process.argv[2]
if (!username) throw new Error('usage: dev-session.ts <username>')

const program = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  const sessions = yield* Sessions
  const rows = yield* sql.unsafe(`select user_id as "userId" from users where username = $1`, [
    username,
  ])
  const [{ userId }] = yield* Schema.decodeUnknownEffect(
    Schema.Tuple([Schema.Struct({ userId: Schema.String })]),
  )(rows)
  const { setCookie } = yield* sessions.create(userId)
  // Keep only name=value; the attributes are for browsers.
  return setCookie.split(';')[0]
})

const cookie = await Effect.runPromise(
  program.pipe(Effect.provide(Layer.mergeAll(Sessions.layer, PgLive)), Effect.scoped),
)
console.log(cookie)
process.exit(0)
