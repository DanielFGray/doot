import { Context, Effect, Layer, Option, Schema } from 'effect'
import { SqlClient, SqlSchema } from 'effect/sql'
import { PostWithComments, RankedPost } from '~/types'
import { PgLive } from './db.server'
import { DatabaseError, PostNotFound } from './errors.server'

const UserId = Schema.NullOr(Schema.String)

export class Posts extends Context.Service<Posts>()('doot/server/posts', {
  make: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    const topQuery = SqlSchema.findAll({
      Request: UserId,
      Result: RankedPost,
      execute: userId => sql`
        select
          "postId", title, body, username, tags::text[] as tags, score, "commentCount",
          "createdAt", "updatedAt", popularity, "currentUserVoted"::text as "currentUserVoted"
        from top_posts(${userId}::uuid)
      `,
    })

    const withCommentsQuery = SqlSchema.findOneOption({
      Request: Schema.Struct({ postId: Schema.String, userId: UserId }),
      Result: PostWithComments,
      execute: ({ postId, userId }) => sql`
        select
          "postId", title, body, username, tags::text[] as tags, score, "commentCount",
          "createdAt", "updatedAt", "currentUserVoted"::text as "currentUserVoted", comments
        from get_post_with_comments(${postId}, ${userId}::uuid)
      `,
    })

    /** Posts ordered by popularity, with the viewer's votes when `userId` is given. */
    const top = Effect.fn('Posts.top')((userId: string | null) =>
      topQuery(userId).pipe(Effect.mapError(cause => new DatabaseError({ cause }))),
    )

    /** One post with its comment tree. */
    const withComments = Effect.fn('Posts.withComments')(
      (postId: string, userId: string | null) =>
        withCommentsQuery({ postId, userId }).pipe(
          Effect.mapError(cause => new DatabaseError({ cause })),
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new PostNotFound({ postId })),
              onSome: Effect.succeed,
            }),
          ),
        ),
    )

    return { top, withComments }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}
