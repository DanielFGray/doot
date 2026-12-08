import { RouterProvider } from 'react-aria-components'
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useHref,
  useLoaderData,
  useNavigate,
  type Location,
} from 'react-router'
import { Toasts } from '~/components/shell/Toasts'
import { Rail } from '~/components/shell/Rail'
import { usePrefs } from '~/components/shell/prefs'
import { parsePrefs } from '~/utils/prefs'
import type { Route } from './+types/root'
import { appMiddleware, getUser } from '~/server/runtime.server'

import tailwind from './tailwind.css?url'

export const links: Route.LinksFunction = () => [{ rel: 'stylesheet', href: tailwind }]

export const meta: Route.MetaFunction = () => [{ title: 'doot' }]

export const middleware: Route.MiddlewareFunction[] = [appMiddleware]

export function loader({ context, request }: Route.LoaderArgs) {
  return { user: getUser(context), prefs: parsePrefs(request.headers.get('Cookie')) }
}

function scrollKey(location: Location) {
  return /^\/(p\/[^/]+)?$/.test(location.pathname) ? 'feed' : location.key
}

export default function App() {
  const navigate = useNavigate()
  const { theme } = usePrefs()
  const { user } = useLoaderData<typeof loader>()
  return (
    // No class means "follow the system": tailwind.css handles that case with a media query.
    <html lang="en" className={theme ?? undefined}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {/* oxlint-disable-next-line react/hooks -- react-aria calls useHref as a hook during render; its router integration takes the hook itself */}
        <RouterProvider navigate={(to, options) => void navigate(to, options)} useHref={useHref}>
          <div className="flex min-h-dvh flex-col lg:h-dvh lg:flex-row">
            <Rail user={user} />
            <div className="flex min-w-0 flex-1 flex-col lg:h-dvh lg:overflow-y-auto">
              <Outlet />
            </div>
          </div>
          <Toasts />
        </RouterProvider>
        {/* Opening or closing a thread keeps the feed's scroll below 1024px, where the page itself scrolls. */}
        <ScrollRestoration getKey={scrollKey} />
        <Scripts />
      </body>
    </html>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  console.error(error)
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error)
  return (
    <html lang="en">
      <head>
        <title>Oh no!</title>
        <Meta />
        <Links />
      </head>
      <body>
        <Scripts />
        an error occurred 🙁{message}
      </body>
    </html>
  )
}
