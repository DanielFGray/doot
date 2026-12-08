import { assert, layer } from '@effect/vitest'
import { Context, Effect, Layer } from 'effect'
import { SqlClient } from 'effect/sql'
import { Comments } from './comments.server'
import { PgLive } from './db.server'
import { CommentNotFound, PostNotFound } from './errors.server'
import { Posts } from './posts.server'
import { Saves } from './saves.server'
import { Users } from './users.server'

// Users, posts and comments built once per suite. Each test uses its own post or
// comment so the tests do not depend on each other's saves. Usernames are unique to
// this file because test files share the database.
class Fixture extends Context.Service<Fixture>()('doot/server/saves.server.test/Fixture', {
  make: Effect.gen(function* () {
    const users = yield* Users
    const posts = yield* Posts
    const comments = yield* Comments
    const saver = yield* users.register({
      username: 'saves_saver',
      password: 'secret-1',
      email: null,
    })
    const other = yield* users.register({
      username: 'saves_other',
      password: 'secret-2',
      email: null,
    })
    const post = (title: string) =>
      posts.create({ title, body: 'body', tags: ['alpha'], userId: other })
    return { users, posts, comments, saver, other, post }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make)
}

const Services = Layer.mergeAll(Users.layer, Posts.layer, Comments.layer, Saves.layer)
const TestLayer = Fixture.layer.pipe(Layer.provideMerge(Services), Layer.provideMerge(PgLive))

const countSaves = (table: 'posts_saves' | 'comments_saves', userId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const [row] = yield* sql<{ n: string }>`
      select count(*)::text as n from ${sql(table)} where user_id = ${userId}::uuid`
    return Number(row.n)
  })

layer(TestLayer)('Saves', it => {
  it.effect('saves and unsaves a post, and the row queries show it to that user only', () =>
    Effect.gen(function* () {
      const { posts, saver, other, post } = yield* Fixture
      const saves = yield* Saves
      const postId = yield* post('Plain save')

      yield* saves.post(saver, postId, true)
      assert.isTrue((yield* posts.withComments(postId, saver)).saved)
      assert.isFalse((yield* posts.withComments(postId, other)).saved)
      assert.isFalse((yield* posts.withComments(postId, null)).saved)
      const rankedFor = (userId: string | null) =>
        posts.top(userId).pipe(Effect.map(rows => rows.find(p => p.postId === postId)?.saved))
      assert.strictEqual(yield* rankedFor(saver), true)
      assert.strictEqual(yield* rankedFor(other), false)
      assert.strictEqual(yield* rankedFor(null), false)

      yield* saves.post(saver, postId, false)
      assert.isFalse((yield* posts.withComments(postId, saver)).saved)
      assert.strictEqual(yield* rankedFor(saver), false)
    }),
  )

  it.effect('saves and unsaves a comment, and the comment tree shows it to that user only', () =>
    Effect.gen(function* () {
      const { posts, comments, saver, other, post } = yield* Fixture
      const saves = yield* Saves
      const postId = yield* post('Comment save')
      const commentId = yield* comments.create({
        postId,
        body: 'save me',
        userId: other,
        parentId: null,
      })
      const replyId = yield* comments.create({
        postId,
        body: 'a reply',
        userId: other,
        parentId: commentId,
      })

      yield* saves.comment(saver, replyId, true)
      const seenBy = (userId: string | null) =>
        posts.withComments(postId, userId).pipe(
          Effect.map(p => ({
            top: p.comments[0].saved,
            reply: p.comments[0].children[0].saved,
          })),
        )
      assert.deepStrictEqual(yield* seenBy(saver), { top: false, reply: true })
      assert.deepStrictEqual(yield* seenBy(other), { top: false, reply: false })
      assert.deepStrictEqual(yield* seenBy(null), { top: false, reply: false })

      yield* saves.comment(saver, replyId, false)
      assert.deepStrictEqual(yield* seenBy(saver), { top: false, reply: false })
    }),
  )

  it.effect('keeps one row per user and target, and the first save time', () =>
    Effect.gen(function* () {
      const { comments, saver, other, post } = yield* Fixture
      const saves = yield* Saves
      const before = yield* countSaves('posts_saves', saver)
      const commentsBefore = yield* countSaves('comments_saves', saver)
      const postId = yield* post('Double save')
      const commentId = yield* comments.create({ postId, body: 'c', userId: other, parentId: null })

      yield* saves.post(saver, postId, true)
      const first = (yield* saves.posts(saver)).find(p => p.postId === postId)
      yield* saves.post(saver, postId, true)
      yield* saves.comment(saver, commentId, true)
      const firstComment = (yield* saves.comments(saver)).find(c => c.commentId === commentId)
      yield* saves.comment(saver, commentId, true)

      assert.strictEqual(yield* countSaves('posts_saves', saver), before + 1)
      assert.strictEqual(yield* countSaves('comments_saves', saver), commentsBefore + 1)
      const again = (yield* saves.comments(saver)).find(c => c.commentId === commentId)
      assert.deepStrictEqual(again?.savedAt, firstComment?.savedAt)
      assert.isTrue(first?.saved)

      // Removing something never saved is a no-op, not an error.
      yield* saves.post(other, postId, false)
      yield* saves.comment(other, commentId, false)
    }),
  )

  it.effect('lists saved posts and comments for one user, newest save first', () =>
    Effect.gen(function* () {
      const { users, comments, saver, other, post } = yield* Fixture
      const saves = yield* Saves
      const lister = yield* users.register({
        username: 'saves_lister',
        password: 'secret-3',
        email: null,
      })
      const a = yield* post('List A')
      const b = yield* post('List B')
      const c = yield* post('List C')
      const c1 = yield* comments.create({
        postId: a,
        body: 'first comment',
        userId: other,
        parentId: null,
      })
      const c2 = yield* comments.create({
        postId: b,
        body: 'second comment',
        userId: other,
        parentId: null,
      })

      yield* saves.post(lister, a, true)
      yield* saves.post(lister, b, true)
      yield* saves.post(lister, c, true)
      yield* saves.post(lister, a, true) // saving again does not move it
      yield* saves.post(saver, c, true) // someone else's save does not show up
      yield* saves.comment(lister, c1, true)
      yield* saves.comment(lister, c2, true)

      const posts = yield* saves.posts(lister)
      assert.deepStrictEqual(
        posts.map(p => p.title),
        ['List C', 'List B', 'List A'],
      )
      assert.isTrue(posts.every(p => p.saved))
      const list = yield* saves.comments(lister)
      assert.deepStrictEqual(
        list.map(x => x.body),
        ['second comment', 'first comment'],
      )
      assert.strictEqual(list[0].postTitle, 'List B')
      assert.strictEqual(list[0].username, 'saves_other')
      assert.deepStrictEqual(yield* saves.posts('00000000-0000-0000-0000-000000000000'), [])
    }),
  )

  it.effect('drops saves with a deleted post or comment, and keeps a blanked comment', () =>
    Effect.gen(function* () {
      const { users, posts, comments, other, post } = yield* Fixture
      const saves = yield* Saves
      const saver = yield* users.register({
        username: 'saves_cascade',
        password: 'secret-5',
        email: null,
      })
      const postId = yield* post('Cascade')
      const lone = yield* comments.create({ postId, body: 'lone', userId: other, parentId: null })
      const parent = yield* comments.create({
        postId,
        body: 'parent',
        userId: other,
        parentId: null,
      })
      yield* comments.create({ postId, body: 'reply', userId: saver, parentId: parent })
      yield* saves.post(saver, postId, true)
      yield* saves.comment(saver, lone, true)
      yield* saves.comment(saver, parent, true)

      // No replies: the comment is deleted and its save goes with it.
      yield* comments.remove({ commentId: lone, userId: other })
      // Replies: the comment is blanked, so it stays and the save stays too.
      yield* comments.remove({ commentId: parent, userId: other })
      const listed = yield* saves.comments(saver)
      assert.deepStrictEqual(
        listed.map(c => [c.commentId, c.body, c.username]),
        [[parent, '[deleted]', null]],
      )

      yield* posts.remove(postId, other)
      assert.deepStrictEqual(
        (yield* saves.posts(saver)).filter(p => p.postId === postId),
        [],
      )
      assert.deepStrictEqual(yield* saves.comments(saver), [])
    }),
  )

  it.effect('drops a user saves with the user', () =>
    Effect.gen(function* () {
      const { users, post } = yield* Fixture
      const saves = yield* Saves
      const sql = yield* SqlClient.SqlClient
      const gone = yield* users.register({
        username: 'saves_gone',
        password: 'secret-4',
        email: null,
      })
      yield* saves.post(gone, yield* post('Orphan'), true)
      assert.strictEqual(yield* countSaves('posts_saves', gone), 1)
      yield* sql`delete from users where user_id = ${gone}::uuid`
      assert.strictEqual(yield* countSaves('posts_saves', gone), 0)
    }),
  )

  it.effect('fails with a typed error for an unknown post or comment', () =>
    Effect.gen(function* () {
      const { saver } = yield* Fixture
      const saves = yield* Saves
      assert.instanceOf(
        yield* saves.post(saver, 'no-such-post', true).pipe(Effect.flip),
        PostNotFound,
      )
      assert.instanceOf(
        yield* saves.comment(saver, '00000000-0000-0000-0000-000000000000', true).pipe(Effect.flip),
        CommentNotFound,
      )
      assert.instanceOf(
        yield* saves.comment(saver, 'not-a-uuid', true).pipe(Effect.flip),
        CommentNotFound,
      )
    }),
  )
})
