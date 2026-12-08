import { redirect } from 'react-router'
import { Layout } from '~/components/Layout'
import { getUser, run } from '~/server/runtime.server'
import { Sessions } from '~/server/sessions.server'
import type { Route } from './+types/logout'

export async function action({ request, context }: Route.ActionArgs) {
  const cookie = await run(
    context,
    Sessions.use(sessions => sessions.destroy(request.headers.get('Cookie'))),
  )
  return redirect('/', { headers: { 'Set-Cookie': cookie } })
}

export function loader({ context }: Route.LoaderArgs) {
  const user = getUser(context)
  if (!user) throw redirect('/')
  return { user }
}

export default function Logout({ loaderData: { user } }: Route.ComponentProps) {
  return (
    <Layout user={user}>
      <div className="mx-auto max-w-md rounded-lg px-4 py-5 text-center bg-gray-50 shadow-xl dark:bg-gray-800 sm:p-6">
        <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-300">Logout</h3>
        <div className="mt-2 max-w-xl text-sm text-gray-500">
          <p>Are you sure you want to logout?</p>
        </div>
        <form action="/logout" method="post" className="mt-5">
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-red-100 px-4 py-2 font-medium text-red-700 hover:bg-red-200 focus:outline-hidden focus:ring-2 focus:ring-red-500 focus:ring-offset-2 dark:bg-red-700 dark:text-red-100 sm:text-sm"
          >
            Log out
          </button>
        </form>
      </div>
    </Layout>
  )
}
