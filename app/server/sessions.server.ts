import { Config, Context, Effect, Layer, Option, Redacted, Schema } from 'effect'
import { SqlClient, SqlSchema } from 'effect/sql'
import { createCookie } from 'react-router'
import { PgLive } from './db.server'
import { DatabaseError } from './errors.server'

export const SessionUser = Schema.Struct({
  userId: Schema.String,
  username: Schema.String,
  avatarUrl: Schema.NullOr(Schema.String),
})
export type SessionUser = typeof SessionUser.Type

const SessionId = Schema.String.check(Schema.isUUID())

/**
 * Login sessions: a signed cookie carries a session id that points at a row in
 * the `sessions` table. Creating sessions (login) is not ported yet.
 */
export class Sessions extends Context.Service<Sessions>()('doot/server/sessions', {
  make: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const secret = yield* Config.Redacted('SECRET')
    const nodeEnv = yield* Config.String('NODE_ENV').pipe(Config.withDefault('development'))

    const cookie = createCookie('doot.sid', {
      // Safari rejects secure cookies on localhost, so only production sets it.
      secure: nodeEnv === 'production',
      secrets: [Redacted.value(secret)],
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
      httpOnly: true,
    })

    const findUser = SqlSchema.findOneOption({
      Request: SessionId,
      Result: SessionUser,
      execute: sessionId => sql`
        select user_id as "userId", username, avatar_url as "avatarUrl"
        from sessions
          join users using (user_id)
        where session_id = ${sessionId}::uuid and expires > now()
      `,
    })

    /** The logged-in user for a request's Cookie header, or none. */
    const userFromCookieHeader = Effect.fn('Sessions.userFromCookieHeader')(function* (
      header: string | null,
    ) {
      // `parse` returns null for a missing cookie or a bad signature.
      const value = yield* Effect.promise(() => cookie.parse(header))
      const sessionId = Schema.decodeUnknownOption(SessionId)(value)
      if (Option.isNone(sessionId)) return Option.none<SessionUser>()
      return yield* findUser(sessionId.value).pipe(
        Effect.mapError(cause => new DatabaseError({ cause })),
      )
    })

    /** The Set-Cookie value that logs in as the given session. */
    const serializeSession = (sessionId: string) => Effect.promise(() => cookie.serialize(sessionId))

    return { userFromCookieHeader, serializeSession }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}
