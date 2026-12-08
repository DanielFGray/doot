import { assert, layer } from '@effect/vitest'
import { Effect, Layer, Option } from 'effect'
import { PgLive } from './db.server'
import { Sessions } from './sessions.server'
import { Users } from './users.server'
import {
  AccountLocked,
  EmailTaken,
  IncorrectPassword,
  InvalidCredentials,
  InvalidEmail,
  UsernameTaken,
} from './errors.server'

// Runs against the test database (scripts/test-db.sh) through one shared pool.
// Usernames are unique to this file because test files share the database.
const TestLayer = Layer.mergeAll(Users.layer, Sessions.layer).pipe(Layer.provideMerge(PgLive))

// The Cookie header a browser sends back for a Set-Cookie value.
const cookieHeader = (setCookie: string) => setCookie.split(';')[0]

layer(TestLayer)('Users', it => {
  it.effect('registers, then logs in with the password, and by email', () =>
    Effect.gen(function* () {
      const users = yield* Users
      const userId = yield* users.register({
        username: 'auth_alice',
        password: 'correct horse',
        email: 'auth_alice@example.com',
      })
      assert.strictEqual(
        yield* users.login({ username: 'auth_alice', password: 'correct horse' }),
        userId,
      )
      assert.strictEqual(
        yield* users.login({ username: 'auth_alice@example.com', password: 'correct horse' }),
        userId,
      )
      const emails = yield* users.emails(userId)
      assert.deepStrictEqual(emails, [
        { email: 'auth_alice@example.com', isVerified: false, isPrimary: false },
      ])
    }),
  )

  it.effect('refuses a second registration of the same username', () =>
    Effect.gen(function* () {
      const users = yield* Users
      yield* users.register({ username: 'auth_bob', password: 'secret-1', email: null })
      const error = yield* users
        .register({ username: 'auth_bob', password: 'other-pass', email: null })
        .pipe(Effect.flip)
      assert.instanceOf(error, UsernameTaken)
    }),
  )

  it.effect('reports an email the database refuses as InvalidEmail and creates no user', () =>
    Effect.gen(function* () {
      const users = yield* Users
      const error = yield* users
        .register({ username: 'auth_zed', password: 'secret-1', email: 'a@b' })
        .pipe(Effect.flip)
      assert.instanceOf(error, InvalidEmail)
      // The failed register rolled back, so the username is still free.
      yield* users.register({ username: 'auth_zed', password: 'secret-1', email: null })
    }),
  )

  it.effect('rejects a wrong password and an unknown user the same way', () =>
    Effect.gen(function* () {
      const users = yield* Users
      yield* users.register({ username: 'auth_carol', password: 'right-pass', email: null })
      const wrong = yield* users
        .login({ username: 'auth_carol', password: 'wrong-pass' })
        .pipe(Effect.flip)
      const unknown = yield* users
        .login({ username: 'auth_nobody', password: 'whatever' })
        .pipe(Effect.flip)
      assert.instanceOf(wrong, InvalidCredentials)
      assert.instanceOf(unknown, InvalidCredentials)
    }),
  )

  it.effect('locks the account after repeated wrong passwords', () =>
    Effect.gen(function* () {
      const users = yield* Users
      yield* users.register({ username: 'auth_dave', password: 'right-pass', email: null })
      yield* Effect.forEach([1, 2, 3], () =>
        users.login({ username: 'auth_dave', password: 'nope-nope' }).pipe(Effect.flip),
      )
      // Even the right password is refused while locked.
      const error = yield* users
        .login({ username: 'auth_dave', password: 'right-pass' })
        .pipe(Effect.flip)
      assert.instanceOf(error, AccountLocked)
    }),
  )

  it.effect('changes the password, keeps the current session and ends the others', () =>
    Effect.gen(function* () {
      const users = yield* Users
      const sessions = yield* Sessions
      const userId = yield* users.register({
        username: 'auth_erin',
        password: 'old-pass-1',
        email: null,
      })
      const current = yield* sessions.create(userId)
      const other = yield* sessions.create(userId)

      const messages = yield* users.updateProfile(
        userId,
        { oldPassword: 'old-pass-1', newPassword: 'new-pass-2' },
        current.sessionId,
      )
      assert.deepStrictEqual(messages, ['password changed'])

      const oldLogin = yield* users
        .login({ username: 'auth_erin', password: 'old-pass-1' })
        .pipe(Effect.flip)
      assert.instanceOf(oldLogin, InvalidCredentials)
      assert.strictEqual(
        yield* users.login({ username: 'auth_erin', password: 'new-pass-2' }),
        userId,
      )

      const stillIn = yield* sessions.fromCookieHeader(cookieHeader(current.setCookie))
      assert.strictEqual(Option.getOrNull(stillIn)?.user.username, 'auth_erin')
      assert.isTrue(Option.isNone(yield* sessions.fromCookieHeader(cookieHeader(other.setCookie))))
    }),
  )

  it.effect('changes only the username when the patch has only that field', () =>
    Effect.gen(function* () {
      const users = yield* Users
      const sessions = yield* Sessions
      const userId = yield* users.register({
        username: 'auth_hal',
        password: 'some-pass',
        email: null,
      })
      const { sessionId, setCookie } = yield* sessions.create(userId)
      const messages = yield* users.updateProfile(
        userId,
        {
          username: 'auth_hal2',
          avatarUrl: undefined,
          oldPassword: undefined,
          newPassword: undefined,
        },
        sessionId,
      )
      assert.deepStrictEqual(messages, ['updated username'])
      const session = yield* sessions.fromCookieHeader(cookieHeader(setCookie))
      assert.strictEqual(Option.getOrNull(session)?.user.username, 'auth_hal2')
    }),
  )

  it.effect('adds an email through update_profile, and refuses a bad or repeated one', () =>
    Effect.gen(function* () {
      const users = yield* Users
      const sessions = yield* Sessions
      const userId = yield* users.register({
        username: 'auth_ivy',
        password: 'some-pass',
        email: null,
      })
      const { sessionId } = yield* sessions.create(userId)
      const add = (newEmail: string) => users.updateProfile(userId, { newEmail }, sessionId)

      assert.deepStrictEqual(yield* add('ivy@example.com'), ['added email'])
      assert.deepStrictEqual(yield* users.emails(userId), [
        { email: 'ivy@example.com', isVerified: false, isPrimary: false },
      ])
      assert.instanceOf(yield* add('ivy@example.com').pipe(Effect.flip), EmailTaken)
      assert.instanceOf(yield* add('IVY@example.com').pipe(Effect.flip), EmailTaken)
      assert.instanceOf(yield* add('a@b').pipe(Effect.flip), InvalidEmail)
      assert.strictEqual((yield* users.emails(userId)).length, 1)
    }),
  )

  it.effect(
    'keeps an email to one account: register and add refuse it, login finds the owner',
    () =>
      Effect.gen(function* () {
        const users = yield* Users
        const sessions = yield* Sessions
        const owner = yield* users.register({
          username: 'auth_owner',
          password: 'owner-pass',
          email: 'shared_addr@example.com',
        })
        const taken = yield* users
          .register({
            username: 'auth_taker',
            password: 'taker-pass',
            email: 'Shared_Addr@example.com',
          })
          .pipe(Effect.flip)
        assert.instanceOf(taken, EmailTaken)

        const other = yield* users.register({
          username: 'auth_other',
          password: 'other-pass',
          email: null,
        })
        const { sessionId } = yield* sessions.create(other)
        const added = yield* users
          .updateProfile(other, { newEmail: 'shared_addr@example.com' }, sessionId)
          .pipe(Effect.flip)
        assert.instanceOf(added, EmailTaken)
        assert.deepStrictEqual(yield* users.emails(other), [])

        assert.strictEqual(
          yield* users.login({ username: 'shared_addr@example.com', password: 'owner-pass' }),
          owner,
        )
      }),
  )

  it.effect('rejects a password change with the wrong old password', () =>
    Effect.gen(function* () {
      const users = yield* Users
      const sessions = yield* Sessions
      const userId = yield* users.register({
        username: 'auth_frank',
        password: 'old-pass-1',
        email: null,
      })
      const { sessionId } = yield* sessions.create(userId)
      const error = yield* users
        .updateProfile(userId, { oldPassword: 'not-it', newPassword: 'new-pass-2' }, sessionId)
        .pipe(Effect.flip)
      assert.instanceOf(error, IncorrectPassword)
    }),
  )

  it.effect('logging out removes the session', () =>
    Effect.gen(function* () {
      const users = yield* Users
      const sessions = yield* Sessions
      const userId = yield* users.register({
        username: 'auth_gina',
        password: 'some-pass',
        email: null,
      })
      const header = cookieHeader((yield* sessions.create(userId)).setCookie)
      assert.isTrue(Option.isSome(yield* sessions.fromCookieHeader(header)))
      const cleared = yield* sessions.destroy(header)
      assert.include(cleared, 'Max-Age=0')
      assert.isTrue(Option.isNone(yield* sessions.fromCookieHeader(header)))
    }),
  )
})
