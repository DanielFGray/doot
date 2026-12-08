import { Effect, Layer, ManagedRuntime, Option, Result } from 'effect'
import type { DatabaseError } from './errors.server'
import { createContext, type MiddlewareFunction, type RouterContextProvider } from 'react-router'
import { Posts } from './posts.server'
import { Sessions, type SessionUser } from './sessions.server'

// Posts and Sessions each provide PgLive; layers memoize by identity, so the
// merged build opens one pool.
const AppLayer = Layer.mergeAll(Posts.layer, Sessions.layer)

type AppRuntime = ManagedRuntime.ManagedRuntime<
  Layer.Success<typeof AppLayer>,
  Layer.Error<typeof AppLayer>
>

const runtime: AppRuntime = ManagedRuntime.make(AppLayer)

// A reloaded module (Vite dev) gets a fresh runtime, so release the old pool.
import.meta.hot?.dispose(() => runtime.dispose())

/** The request-scoped handle that loaders and actions use to reach the runtime. */
const runtimeContext = createContext<AppRuntime>()

/** The logged-in user of the request, resolved once by the root middleware. */
const userContext = createContext<SessionUser | null>(null)

/**
 * Root route middleware: puts the runtime on every request's context and looks
 * up the session once, so the root loader and page loaders share one lookup.
 */
export const appMiddleware: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  context.set(runtimeContext, runtime)
  const user = await run(
    context,
    Sessions.use(sessions => sessions.userFromCookieHeader(request.headers.get('Cookie'))),
  )
  context.set(userContext, Option.getOrNull(user))
  return next()
}

/** The logged-in user for this request, or null. Set by `appMiddleware`. */
export function getUser(context: Readonly<RouterContextProvider>) {
  return context.get(userContext)
}

/** Run a loader or action effect; a DatabaseError becomes a 503 response. */
export async function run<A>(
  context: Readonly<RouterContextProvider>,
  effect: Effect.Effect<A, DatabaseError, Layer.Success<typeof AppLayer>>,
): Promise<A> {
  const result = await context.get(runtimeContext).runPromise(Effect.result(effect))
  if (Result.isFailure(result)) {
    console.error(result.failure)
    throw new Response('Database unavailable', { status: 503 })
  }
  return result.success
}
