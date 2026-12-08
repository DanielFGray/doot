import { Effect, Layer, ManagedRuntime, Option, Result } from 'effect'
import {
  NotSignedIn,
  type CommentNotFound,
  type DatabaseError,
  type PostNotFound,
} from './errors.server'
import { failureResult, ok, type ActionResult } from '~/utils/actionResult'
import {
  createContext,
  redirect,
  type MiddlewareFunction,
  type RouterContextProvider,
} from 'react-router'
import { Posts } from './posts.server'
import { Saves } from './saves.server'
import { Comments } from './comments.server'
import { Sessions, type Session, type SessionUser } from './sessions.server'
import { Users } from './users.server'
import { Votes } from './votes.server'

// Every service provides PgLive; layers memoize by identity, so the
// merged build opens one pool.
const AppLayer = Layer.mergeAll(
  Posts.layer,
  Comments.layer,
  Votes.layer,
  Saves.layer,
  Users.layer,
  Sessions.layer,
)

type AppRuntime = ManagedRuntime.ManagedRuntime<
  Layer.Success<typeof AppLayer>,
  Layer.Error<typeof AppLayer>
>

const runtime: AppRuntime = ManagedRuntime.make(AppLayer)

// A reloaded module (Vite dev) gets a fresh runtime, so release the old pool.
import.meta.hot?.dispose(() => runtime.dispose())

/** The request-scoped handle that loaders and actions use to reach the runtime. */
const runtimeContext = createContext<AppRuntime>()

/** The request's login, resolved once by the root middleware. */
const sessionContext = createContext<Session | null>(null)

/**
 * Root route middleware: puts the runtime on every request's context and looks
 * up the session once, so the root loader and page loaders share one lookup.
 */
export const appMiddleware: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  context.set(runtimeContext, runtime)
  const session = await run(
    context,
    Sessions.use(sessions => sessions.fromCookieHeader(request.headers.get('Cookie'))),
  )
  context.set(sessionContext, Option.getOrNull(session))
  return next()
}

/** The logged-in user for this request, or null. Set by `appMiddleware`. */
export function getUser(context: Readonly<RouterContextProvider>) {
  return context.get(sessionContext)?.user ?? null
}

/**
 * Run a loader or action effect. A DatabaseError becomes a 503 response and a
 * missing post or comment a 404; other typed errors must be handled by the caller.
 */
export async function run<A>(
  context: Readonly<RouterContextProvider>,
  effect: Effect.Effect<
    A,
    DatabaseError | PostNotFound | CommentNotFound,
    Layer.Success<typeof AppLayer>
  >,
): Promise<A> {
  const result = await context.get(runtimeContext).runPromise(Effect.result(effect))
  if (Result.isSuccess(result)) return result.success
  if (result.failure._tag === 'DatabaseError') {
    console.error(result.failure)
    throw new Response('Database unavailable', { status: 503 })
  }
  throw new Response('Not found', { status: 404 })
}

/**
 * Run a fetcher action's effect and answer with an `ActionResult`. Unlike `run`, the
 * expected failures (no login, unknown post or comment, database down) become results the
 * client shows as a toast, so a failed action leaves the page in place.
 */
export async function runAction(
  context: Readonly<RouterContextProvider>,
  effect: Effect.Effect<
    unknown,
    NotSignedIn | DatabaseError | PostNotFound | CommentNotFound,
    Layer.Success<typeof AppLayer>
  >,
  message?: string,
): Promise<ActionResult> {
  const result = await context.get(runtimeContext).runPromise(Effect.result(effect))
  if (Result.isSuccess(result)) return ok(message)
  if (result.failure._tag === 'DatabaseError') console.error(result.failure)
  return failureResult(result.failure._tag)
}

/** The logged-in user, or a `NotSignedIn` failure for `runAction` to report. */
export function signedInUser(
  context: Readonly<RouterContextProvider>,
): Effect.Effect<SessionUser, NotSignedIn> {
  const user = getUser(context)
  return user ? Effect.succeed(user) : Effect.fail(new NotSignedIn())
}

/**
 * The login, or a redirect to the login page that returns here afterwards.
 * Throws the redirect, so call it first in a loader or action.
 */
export function requireSession(context: Readonly<RouterContextProvider>, request: Request) {
  const session = context.get(sessionContext)
  if (session) return session
  throw redirect(`/login?${new URLSearchParams({ redirectTo: returnPath(request) })}`)
}

// Where to send a visitor back after login. A form post has no page of its own to
// return to (its URL only accepts posts), so use the page the form was on.
function returnPath(request: Request) {
  const url = new URL(
    request.method === 'GET' ? request.url : (request.headers.get('Referer') ?? '/'),
    request.url,
  )
  return url.origin === new URL(request.url).origin ? url.pathname + url.search : '/'
}

/** The logged-in user, or a redirect to the login page. See `requireSession`. */
export function requireUser(context: Readonly<RouterContextProvider>, request: Request) {
  return requireSession(context, request).user
}

/** A same-site path from user input, or '/'. Rejects absolute and protocol-relative URLs. */
export function safeRedirectPath(target: string | null | undefined) {
  return target && /^\/(?![/\\])/.test(target) ? target : '/'
}
