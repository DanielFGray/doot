import { Context, Effect, Layer, Option, Schema } from 'effect'
import { SqlClient, SqlSchema } from 'effect/sql'
import { PgLive } from './db.server'
import { CommentNotFound, DatabaseError, PostNotFound, hasPgCode } from './errors.server'

const FOREIGN_KEY_VIOLATION = '23503'
const INVALID_TEXT_REPRESENTATION = '22P02' // a comment id that is not a uuid

const CommentId = Schema.Struct({ commentId: Schema.String })

/** Comments. Edits and deletes work only on the author's own comments. */
export class Comments extends Context.Service<Comments>()('doot/server/comments', {
  make: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    const createQuery = SqlSchema.findOne({
      Request: Schema.Struct({
        postId: Schema.String,
        body: Schema.String,
        userId: Schema.String,
        parentId: Schema.NullOr(Schema.String),
      }),
      Result: CommentId,
      execute: ({ postId, body, userId, parentId }) => sql`
        select create_comment(${postId}, ${body}, ${userId}::uuid, ${parentId}::uuid) as "commentId"
      `,
    })

    const updateQuery = SqlSchema.findOneOption({
      Request: Schema.Struct({ commentId: Schema.String, userId: Schema.String, body: Schema.String }),
      Result: CommentId,
      execute: ({ commentId, userId, body }) => sql`
        update posts_comments set body = ${body}
        where comment_id = ${commentId}::uuid and user_id = ${userId}::uuid
        returning comment_id as "commentId"
      `,
    })

    // A comment with replies is blanked so the thread keeps its shape (replies would
    // otherwise be deleted with it); a comment without replies is removed.
    const removeQuery = SqlSchema.findOneOption({
      Request: Schema.Struct({ commentId: Schema.String, userId: Schema.String }),
      Result: CommentId,
      execute: ({ commentId, userId }) => sql`
        with mine as (
          select comment_id from posts_comments
          where comment_id = ${commentId}::uuid and user_id = ${userId}::uuid
        ),
        blanked as (
          update posts_comments set body = '[deleted]', user_id = null
          where comment_id in (select comment_id from mine)
            and exists (select 1 from posts_comments r where r.parent_id = ${commentId}::uuid)
          returning comment_id
        ),
        removed as (
          delete from posts_comments
          where comment_id in (select comment_id from mine)
            and not exists (select 1 from blanked)
          returning comment_id
        )
        select comment_id as "commentId" from blanked
        union all
        select comment_id as "commentId" from removed
      `,
    })

    // An id that is not a uuid names no comment.
    const unknownComment = (cause: unknown, commentId: string) =>
      hasPgCode(cause, INVALID_TEXT_REPRESENTATION)
        ? new CommentNotFound({ commentId })
        : new DatabaseError({ cause })

    const notFound = (commentId: string) =>
      Option.match({
        onNone: () => Effect.fail(new CommentNotFound({ commentId })),
        onSome: ({ commentId }: { readonly commentId: string }) => Effect.succeed(commentId),
      })

    /** Add a comment to a post, or a reply when `parentId` is given. The author votes it up. */
    const create = Effect.fn('Comments.create')(
      (fields: { postId: string; body: string; userId: string; parentId: string | null }) =>
        createQuery(fields).pipe(
          Effect.mapError(cause =>
            hasPgCode(cause, FOREIGN_KEY_VIOLATION)
              ? new PostNotFound({ postId: fields.postId })
              : hasPgCode(cause, INVALID_TEXT_REPRESENTATION)
                ? new CommentNotFound({ commentId: fields.parentId ?? '' })
                : new DatabaseError({ cause }),
          ),
          Effect.map(({ commentId }) => commentId),
        ),
    )

    /** Change a comment's body. Fails with CommentNotFound unless `userId` wrote it. */
    const update = Effect.fn('Comments.update')(
      (fields: { commentId: string; userId: string; body: string }) =>
        updateQuery(fields).pipe(
          Effect.mapError(cause => unknownComment(cause, fields.commentId)),
          Effect.flatMap(notFound(fields.commentId)),
        ),
    )

    /** Delete a comment, or blank it when it has replies. Fails with CommentNotFound unless `userId` wrote it. */
    const remove = Effect.fn('Comments.remove')((fields: { commentId: string; userId: string }) =>
      removeQuery(fields).pipe(
        Effect.mapError(cause => unknownComment(cause, fields.commentId)),
        Effect.flatMap(notFound(fields.commentId)),
      ),
    )

    return { create, update, remove }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}
