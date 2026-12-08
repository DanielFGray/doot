import { assert, layer } from '@effect/vitest'
import { Context, Effect, Layer } from 'effect'
import { SqlClient } from 'effect/sql'
import { PgLive } from './db.server'
import { Posts } from './posts.server'
import { PostNotFound } from './errors.server'

// The seeded rows the tests read; built once per suite.
class Fixture extends Context.Service<Fixture>()('doot/server/posts.server.test/Fixture', {
  make: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const [{ userId }] = yield* sql<{ userId: string }>`
      select register('tester', 'secret-password') as "userId"`
    const [{ postId }] = yield* sql<{ postId: string }>`
      select create_post('First post', 'hello world', array['news', 'meta']::tag[], ${userId}::uuid) as "postId"`
    const [{ commentId }] = yield* sql<{ commentId: string }>`
      select create_comment(${postId}, 'top comment', ${userId}::uuid, null) as "commentId"`
    yield* sql`select create_comment(${postId}, 'a reply', ${userId}::uuid, ${commentId}::uuid)`
    return { userId, postId }
  }),
}) {
  static readonly layer = Layer.effect(this, this.make)
}

// Runs against the test database (scripts/test-db.sh), through one shared pool.
const TestLayer = Layer.mergeAll(Posts.layer, Fixture.layer).pipe(Layer.provideMerge(PgLive))

layer(TestLayer)('Posts', it => {
  it.effect('loads a post with its comment tree and the viewer vote', () =>
    Effect.gen(function* () {
      const { userId, postId } = yield* Fixture
      const posts = yield* Posts
      const post = yield* posts.withComments(postId, userId)

      assert.strictEqual(post.title, 'First post')
      assert.deepStrictEqual(post.tags, ['news', 'meta'])
      assert.strictEqual(post.username, 'tester')
      assert.strictEqual(post.currentUserVoted, 'up')
      assert.strictEqual(post.commentCount, 2)
      assert.instanceOf(post.createdAt, Date)
      assert.strictEqual(post.comments.length, 1)
      assert.strictEqual(post.comments[0].body, 'top comment')
      assert.instanceOf(post.comments[0].createdAt, Date)
      assert.strictEqual(post.comments[0].children[0].body, 'a reply')
    }),
  )

  it.effect('lists the post among the top posts', () =>
    Effect.gen(function* () {
      const posts = yield* Posts
      const top = yield* posts.top(null)
      const mine = top.find(p => p.title === 'First post')
      assert.strictEqual(mine?.currentUserVoted, null)
      assert.strictEqual(mine?.score, 1)
    }),
  )

  it.effect('fails with PostNotFound for an unknown post', () =>
    Effect.gen(function* () {
      const posts = yield* Posts
      const error = yield* posts.withComments('nope', null).pipe(Effect.flip)
      assert.instanceOf(error, PostNotFound)
    }),
  )

  const relatedFixture = Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const { userId } = yield* Fixture
    const make = (title: string, tags: string[]) =>
      sql<{ postId: string }>`
          select create_post(${title}, 'body', ${tags}::text[]::tag[], ${userId}::uuid) as "postId"`.pipe(
        Effect.map(([r]) => r.postId),
      )
    return { make, userId }
  })

  it.effect('ranks by rarity of shared tags, then newest, excluding self and deleted posts', () =>
    Effect.gen(function* () {
      const { make, userId } = yield* relatedFixture
      const posts = yield* Posts
      const target = yield* make('target', ['rel-common', 'rel-rare'])
      const rare = yield* make('shares rare', ['rel-rare'])
      const older = yield* make('older common', ['rel-common'])
      const newer = yield* make('newer common', ['rel-common'])
      const gone = yield* make('deleted common', ['rel-common', 'rel-rare'])
      yield* posts.remove(gone, userId)

      const related = yield* posts.related(target)
      assert.deepStrictEqual(
        related.map(r => r.postId),
        [rare, newer, older],
      )
    }),
  )

  it.effect('returns nothing for a post whose tags are all unique', () =>
    Effect.gen(function* () {
      const { make } = yield* relatedFixture
      const posts = yield* Posts
      const solo = yield* make('solo', ['rel-solo-only'])
      assert.deepStrictEqual(yield* posts.related(solo), [])
    }),
  )

  it.effect('finds tags by prefix, any case, wildcards taken literally', () =>
    Effect.gen(function* () {
      const { userId } = yield* Fixture
      const posts = yield* Posts
      const tags = ['zebrafish', 'zebra_x', 'zinnia']
      yield* posts.create({ title: 'Fish', body: 'in a tank', tags, userId })
      yield* posts.create({ title: 'More fish', body: 'in a lake', tags: ['zebrafish'], userId })

      assert.deepStrictEqual(yield* posts.searchTags('ZEBRA'), [
        { tag: 'zebrafish', count: 2 },
        { tag: 'zebra_x', count: 1 },
      ])
      assert.deepStrictEqual(yield* posts.searchTags('zebra_'), [{ tag: 'zebra_x', count: 1 }])
      assert.deepStrictEqual(yield* posts.searchTags('zebra%'), [])
      assert.deepStrictEqual(yield* posts.searchTags('zin'), [{ tag: 'zinnia', count: 1 }])
      assert.deepStrictEqual(yield* posts.searchTags('nosuchtag'), [])
    }),
  )

  it.effect('finds a tag a post gains when it is edited', () =>
    Effect.gen(function* () {
      const { userId } = yield* Fixture
      const posts = yield* Posts
      const postId = yield* posts.create({
        title: 'Edited',
        body: 'body',
        tags: ['quokka'],
        userId,
      })
      yield* posts.update({
        postId,
        title: 'Edited',
        body: 'body',
        tags: ['quokka', 'quail'],
        userId,
      })
      assert.deepStrictEqual(
        (yield* posts.searchTags('qu')).map(t => t.tag),
        ['quail', 'quokka'],
      )
    }),
  )
})
