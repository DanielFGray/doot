import { assert, layer } from '@effect/vitest'
import { describe } from 'vitest'
import { Context, Effect, Layer } from 'effect'
import { Comments } from './comments.server'
import { PgLive } from './db.server'
import { CommentNotFound, PostNotFound } from './errors.server'
import { Posts } from './posts.server'
import { Users } from './users.server'
import { Votes } from './votes.server'

// Two users and one post by the first, built once per suite. Usernames are
// unique to this file because test files share the database.
class Fixture extends Context.Service<Fixture>()('doot/server/content.server.test/Fixture', {
  make: Effect.gen(function* () {
    const users = yield* Users
    const posts = yield* Posts
    const author = yield* users.register({
      username: 'content_author',
      password: 'secret-1',
      email: null,
    })
    const other = yield* users.register({
      username: 'content_other',
      password: 'secret-2',
      email: null,
    })
    const postId = yield* posts.create({
      title: 'Votable',
      body: 'body',
      tags: ['alpha', 'beta'],
      userId: author,
    })
    return { author, other, postId }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make)
}

const Services = Layer.mergeAll(Users.layer, Posts.layer, Comments.layer, Votes.layer)
const TestLayer = Fixture.layer.pipe(Layer.provideMerge(Services), Layer.provideMerge(PgLive))

const voteOf = (postId: string, userId: string) =>
  Effect.gen(function* () {
    const posts = yield* Posts
    const post = yield* posts.withComments(postId, userId)
    return { score: post.score, voted: post.currentUserVoted }
  })

// One suite layer: the fixture registers fixed usernames, so it must be built once.
layer(TestLayer)('content', it => {
  describe('Posts', () => {
    it.effect('creates a post with the author vote and edits it as the author', () =>
      Effect.gen(function* () {
        const { author } = yield* Fixture
        const posts = yield* Posts
        const postId = yield* posts.create({
          title: 'Mine',
          body: 'x',
          tags: ['one'],
          userId: author,
        })
        yield* posts.update({
          postId,
          title: 'Mine v2',
          body: 'y',
          tags: ['two', 'three'],
          userId: author,
        })
        const edited = yield* posts.editable(postId, author)
        assert.deepStrictEqual(edited, { postId, title: 'Mine v2', body: 'y', tags: 'two, three' })
      }),
    )

    it.effect("refuses to edit, read for edit or delete someone else's post", () =>
      Effect.gen(function* () {
        const { other, postId } = yield* Fixture
        const posts = yield* Posts
        const update = yield* posts
          .update({ postId, title: 'hijack', body: 'x', tags: ['alpha'], userId: other })
          .pipe(Effect.flip)
        const editable = yield* posts.editable(postId, other).pipe(Effect.flip)
        const remove = yield* posts.remove(postId, other).pipe(Effect.flip)
        assert.instanceOf(update, PostNotFound)
        assert.instanceOf(editable, PostNotFound)
        assert.instanceOf(remove, PostNotFound)
        const still = yield* posts.withComments(postId, null)
        assert.strictEqual(still.title, 'Votable')
      }),
    )

    it.effect('deletes its own post', () =>
      Effect.gen(function* () {
        const { author } = yield* Fixture
        const posts = yield* Posts
        const postId = yield* posts.create({
          title: 'Doomed',
          body: 'x',
          tags: ['alpha'],
          userId: author,
        })
        yield* posts.remove(postId, author)
        const error = yield* posts.withComments(postId, null).pipe(Effect.flip)
        assert.instanceOf(error, PostNotFound)
      }),
    )
  })

  describe('Votes', () => {
    it.effect('casts, changes and removes a vote on a post', () =>
      Effect.gen(function* () {
        const { author, other, postId } = yield* Fixture
        const votes = yield* Votes
        // The author's own up vote is there from creation.
        assert.deepStrictEqual(yield* voteOf(postId, other), { score: 1, voted: null })

        yield* votes.onPost(other, postId, 'down')
        assert.deepStrictEqual(yield* voteOf(postId, other), { score: 0, voted: 'down' })

        yield* votes.onPost(other, postId, 'up')
        assert.deepStrictEqual(yield* voteOf(postId, other), { score: 2, voted: 'up' })

        yield* votes.onPost(other, postId, null)
        assert.deepStrictEqual(yield* voteOf(postId, other), { score: 1, voted: null })
        assert.strictEqual((yield* voteOf(postId, author)).voted, 'up')
      }),
    )

    it.effect('votes on a comment, and fails for unknown targets', () =>
      Effect.gen(function* () {
        const { author, other, postId } = yield* Fixture
        const votes = yield* Votes
        const comments = yield* Comments
        const posts = yield* Posts
        const commentId = yield* comments.create({
          postId,
          body: 'hi',
          userId: author,
          parentId: null,
        })
        yield* votes.onComment(other, commentId, 'down')
        const [comment] = (yield* posts.withComments(postId, other)).comments
        assert.strictEqual(comment.score, 0)
        assert.strictEqual(comment.currentUserVoted, 'down')

        const noPost = yield* votes.onPost(other, 'missing', 'up').pipe(Effect.flip)
        const noComment = yield* votes
          .onComment(other, '00000000-0000-4000-8000-000000000000', 'up')
          .pipe(Effect.flip)
        assert.instanceOf(noPost, PostNotFound)
        assert.instanceOf(noComment, CommentNotFound)
      }),
    )
  })

  describe('Comments', () => {
    it.effect("edits only the author's own comment", () =>
      Effect.gen(function* () {
        const { author, other, postId } = yield* Fixture
        const comments = yield* Comments
        const posts = yield* Posts
        const commentId = yield* comments.create({
          postId,
          body: 'first',
          userId: author,
          parentId: null,
        })
        const refused = yield* comments
          .update({ commentId, userId: other, body: 'hijack' })
          .pipe(Effect.flip)
        assert.instanceOf(refused, CommentNotFound)
        yield* comments.update({ commentId, userId: author, body: 'edited' })
        const found = (yield* posts.withComments(postId, null)).comments.find(
          c => c.commentId === commentId,
        )
        assert.strictEqual(found?.body, 'edited')
      }),
    )

    it.effect('deletes a leaf comment, but blanks one that has replies', () =>
      Effect.gen(function* () {
        const { author, other, postId } = yield* Fixture
        const comments = yield* Comments
        const posts = yield* Posts
        const parent = yield* comments.create({
          postId,
          body: 'parent',
          userId: author,
          parentId: null,
        })
        const reply = yield* comments.create({
          postId,
          body: 'reply',
          userId: other,
          parentId: parent,
        })

        const refused = yield* comments
          .remove({ commentId: parent, userId: other })
          .pipe(Effect.flip)
        assert.instanceOf(refused, CommentNotFound)

        yield* comments.remove({ commentId: parent, userId: author })
        const tree = (yield* posts.withComments(postId, null)).comments
        const blanked = tree.find(c => c.commentId === parent)
        assert.strictEqual(blanked?.body, '[deleted]')
        assert.strictEqual(blanked?.username, null)
        assert.strictEqual(blanked?.children[0].body, 'reply')

        yield* comments.remove({ commentId: reply, userId: other })
        const after = (yield* posts.withComments(postId, null)).comments.find(
          c => c.commentId === parent,
        )
        // Removing the last reply leaves the blanked parent in place, now childless.
        assert.strictEqual(after?.body, '[deleted]')
        assert.lengthOf(after?.children ?? [], 0)
      }),
    )
  })
})
