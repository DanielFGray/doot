import { Context, Effect, Layer, Schema } from 'effect'
import { SqlClient, SqlSchema } from 'effect/sql'
import { RankedPost, SavedComment } from '~/types'
import { PgLive } from './db.server'
import { CommentNotFound, DatabaseError, PostNotFound, hasPgCode } from './errors.server'

const FOREIGN_KEY_VIOLATION = '23503'
const INVALID_TEXT_REPRESENTATION = '22P02' // a comment id that is not a uuid

const Toggle = Schema.Struct({
  userId: Schema.String,
  id: Schema.String,
  saved: Schema.Boolean,
})

/**
 * A user's saved posts and comments. One row per user and target; saving twice keeps the
 * first save time, so a repeated request cannot reorder the saved list.
 */
export class Saves extends Context.Service<Saves>()('doot/server/saves', {
  make: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    const setPost = SqlSchema.void({
      Request: Toggle,
      execute: ({ userId, id, saved }) =>
        saved
          ? sql`
              insert into posts_saves (user_id, post_id)
              values (${userId}::uuid, ${id})
              on conflict (post_id, user_id) do nothing`
          : sql`delete from posts_saves where user_id = ${userId}::uuid and post_id = ${id}`,
    })

    const setComment = SqlSchema.void({
      Request: Toggle,
      execute: ({ userId, id, saved }) =>
        saved
          ? sql`
              insert into comments_saves (user_id, comment_id)
              values (${userId}::uuid, ${id}::uuid)
              on conflict (comment_id, user_id) do nothing`
          : sql`delete from comments_saves where user_id = ${userId}::uuid and comment_id = ${id}::uuid`,
    })

    const postsQuery = SqlSchema.findAll({
      Request: Schema.String,
      Result: RankedPost,
      execute: userId => sql`
        select
          "postId", title, body, username, tags::text[] as tags, score, "commentCount",
          "createdAt", "updatedAt", popularity, "currentUserVoted"::text as "currentUserVoted", saved
        from saved_posts(${userId}::uuid)
      `,
    })

    const commentsQuery = SqlSchema.findAll({
      Request: Schema.String,
      Result: SavedComment,
      execute: userId => sql`
        select
          c.comment_id as "commentId", c.post_id as "postId", p.title as "postTitle",
          c.body, u.username, c.created_at as "createdAt", s.created_at as "savedAt"
        from comments_saves s
          join posts_comments c on c.comment_id = s.comment_id
          join posts p on p.post_id = c.post_id
          left join users u on u.user_id = c.user_id
        where s.user_id = ${userId}::uuid
        order by s.created_at desc
      `,
    })

    /** Save or unsave a post. Saving a saved post and unsaving an unsaved one change nothing. */
    const post = Effect.fn('Saves.post')((userId: string, postId: string, saved: boolean) =>
      setPost({ userId, id: postId, saved }).pipe(
        Effect.mapError(cause =>
          hasPgCode(cause, FOREIGN_KEY_VIOLATION)
            ? new PostNotFound({ postId })
            : new DatabaseError({ cause }),
        ),
      ),
    )

    /** Save or unsave a comment. Saving a saved comment and unsaving an unsaved one change nothing. */
    const comment = Effect.fn('Saves.comment')(
      (userId: string, commentId: string, saved: boolean) =>
        setComment({ userId, id: commentId, saved }).pipe(
          Effect.mapError(cause =>
            hasPgCode(cause, FOREIGN_KEY_VIOLATION) || hasPgCode(cause, INVALID_TEXT_REPRESENTATION)
              ? new CommentNotFound({ commentId })
              : new DatabaseError({ cause }),
          ),
        ),
    )

    /** The user's saved posts, newest save first. */
    const posts = Effect.fn('Saves.posts')((userId: string) =>
      postsQuery(userId).pipe(Effect.mapError(cause => new DatabaseError({ cause }))),
    )

    /** The user's saved comments, newest save first. */
    const comments = Effect.fn('Saves.comments')((userId: string) =>
      commentsQuery(userId).pipe(Effect.mapError(cause => new DatabaseError({ cause }))),
    )

    return { post, comment, posts, comments }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}
