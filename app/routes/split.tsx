import { useMatch } from 'react-router'
import { PostList } from '~/components/shell/PostList'
import { Posts } from '~/server/posts.server'
import { getUser, run } from '~/server/runtime.server'
import { parseSort, sortPosts } from '~/utils/posts'
import { Outlet } from 'react-router'
import type { Route } from './+types/split'

export async function loader({ context, request }: Route.LoaderArgs) {
  const user = getUser(context)
  const sort = parseSort(new URL(request.url).searchParams.get('sort'))
  const posts = await run(
    context,
    Posts.use(p => p.top(user?.userId ?? null)),
  )
  return { posts: sortPosts(posts, sort), sort }
}

/**
 * Split view: the list pane stays mounted while `/p/:post` swaps the reading
 * pane, so the list keeps its scroll, filter and keyboard cursor.
 * Below 1024px only one pane shows: the list, or the post when one is open.
 */
export default function Split({ loaderData: { posts, sort } }: Route.ComponentProps) {
  const postOpen = useMatch('/p/:post') !== null
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section
        aria-label="Posts"
        className={`min-w-0 flex-1 flex-col border-line bg-pane lg:flex lg:max-w-[460px] lg:flex-[1_1_380px] lg:overflow-y-auto lg:border-r ${postOpen ? 'hidden' : 'flex'}`}
      >
        <PostList posts={posts} sort={sort} />
      </section>
      <main
        className={`min-w-0 flex-1 flex-col lg:flex lg:overflow-y-auto lg:flex-[999_1_520px] ${postOpen ? 'flex' : 'hidden'}`}
      >
        <Outlet />
      </main>
    </div>
  )
}
