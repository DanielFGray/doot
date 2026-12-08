import { Context, Effect, Layer, Option, Schema } from 'effect'
import { SqlClient, SqlSchema } from 'effect/sql'
import { PostWithComments, RankedPost, RelatedPost } from '~/types'
import { PgLive } from './db.server'
import { DatabaseError, PostNotFound } from './errors.server'

const PostId = Schema.Struct({ postId: Schema.String })
const PostFields = Schema.Struct({
  title: Schema.String,
  body: Schema.String,
  tags: Schema.Array(Schema.String),
})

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
          "createdAt", "updatedAt", popularity, "currentUserVoted"::text as "currentUserVoted", saved
        from top_posts(${userId}::uuid)
      `,
    })

    const withCommentsQuery = SqlSchema.findOneOption({
      Request: Schema.Struct({ postId: Schema.String, userId: UserId }),
      Result: PostWithComments,
      execute: ({ postId, userId }) => sql`
        select
          "postId", title, body, username, tags::text[] as tags, score, "commentCount",
          "createdAt", "updatedAt", "currentUserVoted"::text as "currentUserVoted", saved, comments
        from get_post_with_comments(${postId}, ${userId}::uuid)
      `,
    })

    const createQuery = SqlSchema.findOne({
      Request: Schema.Struct({ ...PostFields.fields, userId: Schema.String }),
      Result: PostId,
      execute: ({ title, body, tags, userId }) => sql`
        select create_post(${title}, ${body}, ${tags}::text[]::tag[], ${userId}::uuid) as "postId"
      `,
    })

    const updateQuery = SqlSchema.findOneOption({
      Request: Schema.Struct({ ...PostFields.fields, ...PostId.fields, userId: Schema.String }),
      Result: PostId,
      execute: ({ postId, title, body, tags, userId }) => sql`
        update posts set (title, body, tags) = (${title}, ${body}, ${tags}::text[]::tag[])
        where post_id = ${postId} and user_id = ${userId}::uuid
        returning post_id as "postId"
      `,
    })

    const removeQuery = SqlSchema.findOneOption({
      Request: Schema.Struct({ ...PostId.fields, userId: Schema.String }),
      Result: PostId,
      execute: ({ postId, userId }) => sql`
        delete from posts
        where post_id = ${postId} and user_id = ${userId}::uuid
        returning post_id as "postId"
      `,
    })

    const editableQuery = SqlSchema.findOneOption({
      Request: Schema.Struct({ ...PostId.fields, userId: Schema.String }),
      Result: Schema.Struct({
        ...PostId.fields,
        title: Schema.String,
        body: Schema.String,
        tags: Schema.String,
      }),
      execute: ({ postId, userId }) => sql`
        select post_id as "postId", title, body, array_to_string(tags, ', ') as tags
        from posts
        where post_id = ${postId} and user_id = ${userId}::uuid
      `,
    })

    const searchTagsQuery = SqlSchema.findAll({
      Request: Schema.String,
      Result: Schema.Struct({ tag: Schema.String, count: Schema.NumberFromString }),
      execute: prefix => sql`select tag, count::text as count from search_tags(${prefix}, 10)`,
    })

    const relatedQuery = SqlSchema.findAll({
      Request: Schema.String,
      Result: RelatedPost,
      execute: postId => sql`
        select "postId", title, tags::text[] as tags, "createdAt" from related_posts(${postId})
      `,
    })

    /** Posts ordered by popularity, with the viewer's votes when `userId` is given. */
    const top = Effect.fn('Posts.top')((userId: string | null) =>
      topQuery(userId).pipe(Effect.mapError(cause => new DatabaseError({ cause }))),
    )

    /** One post with its comment tree. */
    const withComments = Effect.fn('Posts.withComments')((postId: string, userId: string | null) =>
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

    /** Up to 5 posts sharing tags with the post, the best match first. */
    const related = Effect.fn('Posts.related')((postId: string) =>
      relatedQuery(postId).pipe(Effect.mapError(cause => new DatabaseError({ cause }))),
    )

    /** Add a post. The author votes it up. Returns its id. */
    const create = Effect.fn('Posts.create')(
      (fields: { title: string; body: string; tags: ReadonlyArray<string>; userId: string }) =>
        createQuery(fields).pipe(
          Effect.mapError(cause => new DatabaseError({ cause })),
          Effect.map(({ postId }) => postId),
        ),
    )

    /** Change a post. Fails with PostNotFound unless `userId` wrote it. */
    const update = Effect.fn('Posts.update')(
      (fields: {
        postId: string
        title: string
        body: string
        tags: ReadonlyArray<string>
        userId: string
      }) =>
        updateQuery(fields).pipe(
          Effect.mapError(cause => new DatabaseError({ cause })),
          Effect.flatMap(notOwned(fields.postId)),
        ),
    )

    /** Delete a post with its comments. Fails with PostNotFound unless `userId` wrote it. */
    const remove = Effect.fn('Posts.remove')((postId: string, userId: string) =>
      removeQuery({ postId, userId }).pipe(
        Effect.mapError(cause => new DatabaseError({ cause })),
        Effect.flatMap(notOwned(postId)),
      ),
    )

    /** The fields of the user's own post as the edit form shows them (tags comma-joined). */
    const editable = Effect.fn('Posts.editable')((postId: string, userId: string) =>
      editableQuery({ postId, userId }).pipe(
        Effect.mapError(cause => new DatabaseError({ cause })),
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.fail(new PostNotFound({ postId })),
            onSome: Effect.succeed,
          }),
        ),
      ),
    )

    /**
     * Up to 10 tags starting with `prefix` (any case; empty matches all), most used first.
     * Backed by an index on the known tags, so it stays cheap as posts grow.
     */
    const searchTags = Effect.fn('Posts.searchTags')((prefix: string) =>
      searchTagsQuery(prefix).pipe(Effect.mapError(cause => new DatabaseError({ cause }))),
    )

    return { top, withComments, related, create, update, remove, editable, searchTags }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make).pipe(Layer.provide(PgLive))
}

const notOwned = (postId: string) =>
  Option.match({
    onNone: () => Effect.fail(new PostNotFound({ postId })),
    onSome: ({ postId: found }: { readonly postId: string }) => Effect.succeed(found),
  })
