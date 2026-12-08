import { Schema } from 'effect'

/** A query failed or returned rows that do not match their schema. */
export class DatabaseError extends Schema.TaggedError<DatabaseError>()('DatabaseError', {
  cause: Schema.Defect(),
}) {}

export class PostNotFound extends Schema.TaggedError<PostNotFound>()('PostNotFound', {
  postId: Schema.String,
}) {}
