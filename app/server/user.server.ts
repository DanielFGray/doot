import { Effect, Option } from 'effect'
import type { RouterContextProvider } from 'react-router'
import { run } from './runtime.server'
import { Sessions } from './sessions.server'

/** The logged-in user for a request, or null. */
export function getUser(request: Request, context: Readonly<RouterContextProvider>) {
  return run(
    context,
    Sessions.use(sessions => sessions.userFromCookieHeader(request.headers.get('Cookie'))).pipe(
      Effect.map(Option.getOrNull),
    ),
  )
}
