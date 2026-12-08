import { Context, Effect, Layer, Schema } from 'effect'
import { SqlClient, SqlSchema } from 'effect/sql'
import { PgLive } from './db.server'
import { CommentNotFound, DatabaseError, PostNotFound, hasPgCode } from './errors.server'

/** A vote to cast, or null to take the user's vote back. */
export const Vote = Schema.NullOr(Schema.Literals(['up', 'down']))
export type Vote = typeof Vote.Type

const FOREIGN_KEY_VIOLATION = '23503'
const INVALID_TEXT_REPRESENTATION = '22P02' // a comment id that is not a uuid

const Cast = Schema.Struct({
  userId: Schema.String,
  id: Schema.String,
  vote: Vote,
})

/** One vote per user per post or comment; a user may change or remove their vote. */
export class Votes extends Context.Service<Votes>()('doot/server/votes', {
  make: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    const castPost = SqlSchema.void({
      Request: Cast,
      execute: ({ userId, id, vote }) =>
        vote === null
          ? sql`delete from posts_votes where user_id = ${userId}::uuid and post_id = ${id}`
          : sql`
              insert into posts_votes (user_id, post_id, vote)
              values (${userId}::uuid, ${id}, ${vote})
              on conflict (user_id, post_id) do update set vote = excluded.vote`,
    })

    const castComment = SqlSchema.void({
      Request: Cast,
      execute: ({ userId, id, vote }) =>
        vote === null
          ? sql`delete from comments_votes where user_id = ${userId}::uuid and comment_id = ${id}::uuid`
          : sql`
              insert into comments_votes (user_id, comment_id, vote)
              values (${userId}::uuid, ${id}::uuid, ${vote})
              on conflict (user_id, comment_id) do update set vote = excluded.vote`,
    })

    /** Set, change or remove the user's vote on a post. */
    const onPost = Effect.fn('Votes.onPost')((userId: string, postId: string, vote: Vote) =>
      castPost({ userId, id: postId, vote }).pipe(
        Effect.mapError(cause =>
          hasPgCode(cause, FOREIGN_KEY_VIOLATION)
            ? new PostNotFound({ postId })
            : new DatabaseError({ cause }),
        ),
      ),
    )

    /** Set, change or remove the user's vote on a comment. */
    const onComment = Effect.fn('Votes.onComment')(
      (userId: string, commentId: string, vote: Vote) =>
        castComment({ userId, id: commentId, vote }).pipe(
          Effect.mapError(cause =>
            hasPgCode(cause, FOREIGN_KEY_VIOLATION) || hasPgCode(cause, INVALID_TEXT_REPRESENTATION)
              ? new CommentNotFound({ commentId })
              : new DatabaseError({ cause }),
          ),
        ),
    )

    return { onPost, onComment }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}
