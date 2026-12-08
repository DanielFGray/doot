import { Option, Schema } from 'effect'

/** A query failed or returned rows that do not match their schema. */
export class DatabaseError extends Schema.TaggedError<DatabaseError>()('DatabaseError', {
  cause: Schema.Defect(),
}) {}

export class PostNotFound extends Schema.TaggedError<PostNotFound>()('PostNotFound', {
  postId: Schema.String,
}) {}

export class CommentNotFound extends Schema.TaggedError<CommentNotFound>()('CommentNotFound', {
  commentId: Schema.String,
}) {}

/** An action that needs a login arrived without a valid session. */
export class NotSignedIn extends Schema.TaggedError<NotSignedIn>()('NotSignedIn', {}) {}

export class UsernameTaken extends Schema.TaggedError<UsernameTaken>()('UsernameTaken', {
  username: Schema.String,
}) {}

/** No user matches the name and password. Wrong name and wrong password look the same. */
export class InvalidCredentials extends Schema.TaggedError<InvalidCredentials>()(
  'InvalidCredentials',
  {},
) {}

/** Too many failed logins; the account unlocks after a window. */
export class AccountLocked extends Schema.TaggedError<AccountLocked>()('AccountLocked', {}) {}

export class IncorrectPassword extends Schema.TaggedError<IncorrectPassword>()(
  'IncorrectPassword',
  {},
) {}

/** The address was refused by the `user_emails` check constraint, the rule for what an email is. */
export class InvalidEmail extends Schema.TaggedError<InvalidEmail>()('InvalidEmail', {
  email: Schema.String,
}) {}

/** The user already has this email address on file. */
export class EmailAlreadyAdded extends Schema.TaggedError<EmailAlreadyAdded>()(
  'EmailAlreadyAdded',
  { email: Schema.String },
) {}

// The driver nests the Postgres error (with its SQLSTATE `code`) inside the SqlError.
const PgFailure = Schema.Struct({
  reason: Schema.Struct({
    cause: Schema.Struct({ code: Schema.String, constraint: Schema.optionalKey(Schema.String) }),
  }),
})
const decodePgFailure = Schema.decodeUnknownOption(PgFailure)

/**
 * Whether a failed query carries the given Postgres error code: a SQLSTATE such
 * as '23503' (foreign key violation), or a code a database function raises itself.
 * Takes the failure undecoded because it is a boundary decoder.
 */
export function hasPgCode(failure: unknown, code: string) {
  return Option.exists(decodePgFailure(failure), f => f.reason.cause.code === code)
}

/** Whether a failed query violated the named constraint (a check or unique violation). */
export function hasPgConstraint(failure: unknown, constraint: string) {
  return Option.exists(decodePgFailure(failure), f => f.reason.cause.constraint === constraint)
}
