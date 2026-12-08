import { Layout } from '~/components/Layout'
import { Post } from '~/components/PostCard'
import { Posts } from '~/server/posts.server'
import { getUser, run } from '~/server/runtime.server'
import type { Route } from './+types/home'

export async function loader({ context }: Route.LoaderArgs) {
  const user = getUser(context)
  const posts = await run(
    context,
    Posts.use(p => p.top(user?.userId ?? null)),
  )
  return { posts }
}

export default function Index({ loaderData, matches }: Route.ComponentProps) {
  const user = matches[0].loaderData.user
  return (
    <Layout user={user}>
      {loaderData.posts.map(p => (
        <Post key={p.postId} currentUser={user} {...p} />
      ))}
    </Layout>
  )
}
