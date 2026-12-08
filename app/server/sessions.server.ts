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

/** A live login: the user, and the id of the `sessions` row their cookie points at. */
export type Session = { readonly sessionId: string; readonly user: SessionUser }

const SessionId = Schema.String.check(Schema.isUUID())

/**
 * Login sessions: a signed cookie carries a session id that points at a row in
 * the `sessions` table.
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

    const findSession = SqlSchema.findOneOption({
      Request: SessionId,
      Result: Schema.Struct({ sessionId: SessionId, ...SessionUser.fields }),
      execute: sessionId => sql`
        select session_id as "sessionId", user_id as "userId", username, avatar_url as "avatarUrl"
        from sessions
          join users using (user_id)
        where session_id = ${sessionId}::uuid and expires > now()
      `,
    })

    // The id a Cookie header carries, if its signature and shape are valid.
    const sessionIdFromCookieHeader = Effect.fnUntraced(function* (
      header: string | null,
    ) {
      // `parse` returns null for a missing cookie or a bad signature.
      const value = yield* Effect.promise(() => cookie.parse(header))
      return Schema.decodeUnknownOption(SessionId)(value)
    })

    /** The login a request's Cookie header carries, or none. */
    const fromCookieHeader = Effect.fn('Sessions.fromCookieHeader')(function* (
      header: string | null,
    ) {
      const sessionId = yield* sessionIdFromCookieHeader(header)
      if (Option.isNone(sessionId)) return Option.none<Session>()
      const row = yield* findSession(sessionId.value).pipe(
        Effect.mapError(cause => new DatabaseError({ cause })),
      )
      return Option.map(row, ({ sessionId, ...user }): Session => ({ sessionId, user }))
    })

    const insertSession = SqlSchema.findOne({
      Request: Schema.String,
      Result: Schema.Struct({ sessionId: SessionId }),
      execute: userId => sql`
        insert into sessions (user_id, expires)
        values (${userId}::uuid, now() + interval '30 days')
        returning session_id as "sessionId"
      `,
    })

    const deleteSession = SqlSchema.void({
      Request: SessionId,
      execute: sessionId => sql`delete from sessions where session_id = ${sessionId}::uuid`,
    })

    /** Start a session for a user. Returns its id and the Set-Cookie value that carries it. */
    const create = Effect.fn('Sessions.create')(function* (userId: string) {
      const { sessionId } = yield* insertSession(userId).pipe(
        Effect.mapError(cause => new DatabaseError({ cause })),
      )
      const setCookie = yield* Effect.promise(() => cookie.serialize(sessionId))
      return { sessionId, setCookie }
    })

    /** End the session a Cookie header carries. Returns the Set-Cookie value that clears it. */
    const destroy = Effect.fn('Sessions.destroy')(function* (header: string | null) {
      const sessionId = yield* sessionIdFromCookieHeader(header)
      if (Option.isSome(sessionId)) {
        yield* deleteSession(sessionId.value).pipe(
          Effect.mapError(cause => new DatabaseError({ cause })),
        )
      }
      return yield* Effect.promise(() => cookie.serialize('', { maxAge: 0 }))
    })

    return { fromCookieHeader, create, destroy }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}
