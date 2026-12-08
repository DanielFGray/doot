import { Outlet, useMatch } from 'react-router'
import { PostList } from '~/components/shell/PostList'
import { Posts } from '~/server/posts.server'
import { getUser, run } from '~/server/runtime.server'
import { parseSort, sortPosts } from '~/utils/posts'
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
 * One feed column, 520px wide from 1024px up. With no thread open it sits in the
 * centre; on `/p/:post` it moves to the left edge and the thread fills the rest.
 * Below 1024px the feed is full width and the thread slides over it.
 *
 * The feed section is always the first child, so it stays mounted across `/` and
 * `/p/:post` and keeps its scroll, filter text and keyboard cursor. Opening or
 * closing a thread runs as a view transition (see `tailwind.css`): the feed and
 * the thread have the stable names `feed` and `thread`.
 */
export default function Split({ loaderData: { posts, sort } }: Route.ComponentProps) {
  const postOpen = useMatch('/p/:post') !== null
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section
        aria-label="Posts"
        className={`flex w-full min-w-0 flex-col bg-pane [view-transition-name:feed] lg:w-[520px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-line ${postOpen ? '' : 'lg:mx-auto lg:border-l'}`}
      >
        <PostList posts={posts} sort={sort} />
      </section>
      {postOpen && (
        <main className="fixed inset-0 z-30 flex flex-col overflow-y-auto bg-canvas [view-transition-name:thread] lg:static lg:z-auto lg:min-w-0 lg:flex-1">
          <Outlet />
        </main>
      )}
    </div>
  )
}
