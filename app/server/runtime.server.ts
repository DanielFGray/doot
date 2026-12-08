import { Effect, Layer, ManagedRuntime, Result } from 'effect'
import type { DatabaseError } from './errors.server'
import { createContext, type MiddlewareFunction, type RouterContextProvider } from 'react-router'
import { Posts } from './posts.server'
import { Sessions } from './sessions.server'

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

/** Root route middleware: puts the runtime on every request's context. */
export const runtimeMiddleware: MiddlewareFunction<Response> = ({ context }, next) => {
  context.set(runtimeContext, runtime)
  return next()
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
