// Fakes a login for local development: inserts a session row for a user and prints the signed
// cookie to send with it. Login itself is not ported yet.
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
  const rows = yield* sql.unsafe(
    `insert into sessions (user_id, expires)
     select user_id, now() + interval '30 days' from users where username = $1
     returning session_id as "sessionId"`,
    [username],
  )
  const [{ sessionId }] = yield* Schema.decodeUnknownEffect(
    Schema.Tuple([Schema.Struct({ sessionId: Schema.String })]),
  )(rows)
  const setCookie = yield* sessions.serializeSession(sessionId)
  // Keep only name=value; the attributes are for browsers.
  return setCookie.split(';')[0]
})

const cookie = await Effect.runPromise(
  program.pipe(Effect.provide(Layer.mergeAll(Sessions.layer, PgLive)), Effect.scoped),
)
console.log(cookie)
process.exit(0)
