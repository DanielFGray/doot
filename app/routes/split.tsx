import { Split } from '~/components/shell/Split'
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

/** The home feed: `/` shows the feed alone and `/p/:post` opens a thread beside it. */
export default function HomeFeed({ loaderData: { posts, sort } }: Route.ComponentProps) {
  return <Split posts={posts} sort={sort} />
}
