import { createSessionStorage, redirect, type SessionData } from '@remix-run/node'
import { db, sql } from './db.server'

const sessionSecret = process.env.SECRET
if (! sessionSecret) {
  throw new Error(
    'environment variable SECRET must be set\ndid you forget to run the setup script?',
  )
}

const storage = createSessionStorage({
  async createData(data, expires) {
    const { sessionId } = await db.one<{ sessionId: string }>(sql`
      insert into sessions (session, expires)
      values (${data}, ${expires?.toJSON() ?? null})
      returning session_id
    `)
    return sessionId
  },
  async readData(sessionId) {
    const data = await db.maybeOne<{ data: SessionData }>(sql`
      select
        user_id,
        username,
        avatar_url
      from sessions
        join users using (user_id)
      where
        session_id = ${sessionId}
          and expires > now()
    `)
    return data
  },
  async updateData(id, data, expires) {
    await db.query(sql`
      update sessions set
        user_id = ${data as unknown as string},
        expires = ${expires?.toJSON() ?? null}
      where
        session_id = ${id}
    `)
  },
  async deleteData(id) {
    await db.query(sql`
      delete from sessions
      where
        session_id = ${id}
    `)
  },
  cookie: {
    name: 'doot.sid',
    // normally you want this to be `secure: true`
    // but that doesn't work on localhost for Safari
    // https://web.dev/when-to-use-local-https/
    secure: process.env.NODE_ENV === 'production',
    secrets: [sessionSecret],
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    httpOnly: true,
  },
})

export function getUserSession(request: Request) {
  return storage.getSession(request.headers.get('Cookie'))
}

export async function getUser(request: Request) {
  const session = await getUserSession(request)
  const userId = session.get('userId')
  const username = session.get('username')
  const avatarUrl = session.get('avatarUrl')
  if (
    ! (
      userId &&
      username &&
      typeof userId === 'string' &&
      typeof username === 'string' &&
      (avatarUrl === null || typeof avatarUrl === 'string')
    )
  ) {
    return null
  }
  return { username, avatarUrl, userId } as {
    username: string
    avatarUrl: null | string
    userId: string
  }
}

export async function requireUser(
  request: Request,
  redirectTo: string = new URL(request.url).pathname,
) {
  const user = await getUser(request)
  if (! user?.userId || typeof user.userId !== 'string') {
    const searchParams = new URLSearchParams([['redirectTo', redirectTo]])
    throw redirect(`/login?${searchParams}`)
  }
  return user
}

export type UserSession = Awaited<ReturnType<typeof requireUser>>

export async function createUserSession(userId: string, redirectTo: string) {
  const session = await storage.getSession()
  session.set('userId', userId)
  const cookie = await storage.commitSession(session)
  return redirect(redirectTo, {
    headers: {
      'Set-Cookie': cookie,
    },
  })
}

export async function logout(request: Request) {
  const session = await storage.getSession(request.headers.get('Cookie'))
  return redirect('/', {
    headers: {
      'Set-Cookie': await storage.destroySession(session),
    },
  })
}
