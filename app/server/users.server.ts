import { Context, Effect, Layer, Schema } from 'effect'
import { PgClient } from '@effect/sql-pg'
import { SqlSchema } from 'effect/sql'
import { PgLive } from './db.server'
import {
  AccountLocked,
  EmailTaken,
  DatabaseError,
  IncorrectPassword,
  InvalidCredentials,
  InvalidEmail,
  UsernameTaken,
  hasPgCode,
  hasPgConstraint,
} from './errors.server'

const UserId = Schema.Struct({ userId: Schema.NullOr(Schema.String) })

export const UserEmail = Schema.Struct({
  email: Schema.String,
  isVerified: Schema.Boolean,
  isPrimary: Schema.Boolean,
})

/** The profile fields a user may change. `oldPassword` is required with `newPassword`. */
export const ProfilePatch = Schema.Struct({
  username: Schema.optional(Schema.String),
  avatarUrl: Schema.optional(Schema.String),
  oldPassword: Schema.optional(Schema.String),
  newPassword: Schema.optional(Schema.String),
  newEmail: Schema.optional(Schema.String),
})
export type ProfilePatch = typeof ProfilePatch.Type

const UNIQUE_VIOLATION = '23505'
const CHECK_VIOLATION = '23514'
/** The check on `user_emails.email`: the one definition of a valid email address. */
const EMAIL_CHECK = 'user_emails_email_check'

const USER_EMAIL_UNIQUE = 'user_emails_email_key'

const isEmailTaken = (cause: unknown) =>
  hasPgCode(cause, UNIQUE_VIOLATION) && hasPgConstraint(cause, USER_EMAIL_UNIQUE)

const isInvalidEmail = (cause: unknown) =>
  hasPgCode(cause, CHECK_VIOLATION) && hasPgConstraint(cause, EMAIL_CHECK)
// The codes `login` and `change_password` raise themselves.
const LOCKED = 'LOCKD'
const BAD_PASSWORD = 'CREDS'

/** Accounts: registering, logging in and changing one's profile. */
export class Users extends Context.Service<Users>()('doot/server/users', {
  make: Effect.gen(function* () {
    const sql = yield* PgClient.PgClient

    const registerQuery = SqlSchema.findOne({
      Request: Schema.Struct({
        username: Schema.String,
        password: Schema.String,
        email: Schema.NullOr(Schema.String),
      }),
      Result: UserId,
      execute: ({ username, password, email }) => sql`
        select register(${username}, ${password}, ${email}) as "userId"
      `,
    })

    const loginQuery = SqlSchema.findOne({
      Request: Schema.Struct({ username: Schema.String, password: Schema.String }),
      Result: UserId,
      execute: ({ username, password }) => sql`
        select login(${username}, ${password}) as "userId"
      `,
    })

    const updateProfileQuery = SqlSchema.findOne({
      Request: Schema.Struct({
        userId: Schema.String,
        patch: ProfilePatch,
        sessionId: Schema.String,
      }),
      Result: Schema.Struct({ messages: Schema.NullOr(Schema.Array(Schema.String)) }),
      execute: ({ userId, patch, sessionId }) => sql`
        select update_profile(${userId}::uuid, ${sql.json(patch)}, ${sessionId}::uuid) as messages
      `,
    })

    const emailsQuery = SqlSchema.findAll({
      Request: Schema.String,
      Result: UserEmail,
      execute: userId => sql`
        select email, is_verified as "isVerified", is_primary as "isPrimary"
        from user_emails
        where user_id = ${userId}::uuid
        order by created_at
      `,
    })

    /** Create an account. Returns its user id. */
    const register = Effect.fn('Users.register')(
      (fields: { username: string; password: string; email: string | null }) =>
        registerQuery(fields).pipe(
          Effect.mapError(cause =>
            isInvalidEmail(cause)
              ? new InvalidEmail({ email: fields.email ?? '' })
              : isEmailTaken(cause)
                ? new EmailTaken({ email: fields.email ?? '' })
                : new DatabaseError({ cause }),
          ),
          // `register` returns null when the username exists.
          Effect.flatMap(({ userId }) =>
            userId === null
              ? Effect.fail(new UsernameTaken({ username: fields.username }))
              : Effect.succeed(userId),
          ),
        ),
    )

    /**
     * Check a username (or email) and password. Returns the user id. Repeated
     * wrong passwords lock the account for a few minutes.
     */
    const login = Effect.fn('Users.login')((fields: { username: string; password: string }) =>
      loginQuery(fields).pipe(
        Effect.mapError(cause =>
          hasPgCode(cause, LOCKED) ? new AccountLocked() : new DatabaseError({ cause }),
        ),
        Effect.flatMap(({ userId }) =>
          userId === null ? Effect.fail(new InvalidCredentials()) : Effect.succeed(userId),
        ),
      ),
    )

    /**
     * Apply a profile patch. Changing the password ends the user's other
     * sessions but keeps `sessionId`. Returns a message per change made.
     */
    const updateProfile = Effect.fn('Users.updateProfile')(
      (userId: string, patch: ProfilePatch, sessionId: string) =>
        updateProfileQuery({ userId, patch, sessionId }).pipe(
          Effect.mapError(cause =>
            hasPgCode(cause, BAD_PASSWORD)
              ? new IncorrectPassword()
              : isInvalidEmail(cause)
                ? new InvalidEmail({ email: patch.newEmail ?? '' })
                : isEmailTaken(cause)
                  ? new EmailTaken({ email: patch.newEmail ?? '' })
                  : hasPgCode(cause, UNIQUE_VIOLATION)
                    ? new UsernameTaken({ username: patch.username ?? '' })
                    : new DatabaseError({ cause }),
          ),
          Effect.map(({ messages }) => messages ?? []),
        ),
    )

    /** The email addresses on file for a user. */
    const emails = Effect.fn('Users.emails')((userId: string) =>
      emailsQuery(userId).pipe(Effect.mapError(cause => new DatabaseError({ cause }))),
    )

    return { register, login, updateProfile, emails }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}
