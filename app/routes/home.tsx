import { Layout } from '~/components/Layout'
import { Post } from '~/components/PostCard'
import { Posts } from '~/server/posts.server'
import { run } from '~/server/runtime.server'
import { getUser } from '~/server/user.server'
import type { Route } from './+types/home'

export async function loader({ request, context }: Route.LoaderArgs) {
  const user = await getUser(request, context)
  const posts = await run(context, Posts.use(p => p.top(user?.userId ?? null)))
  return { posts }
}

export default function Index({ loaderData, matches }: Route.ComponentProps) {
  const user = matches[0].data.user
  return (
    <Layout user={user}>
      {loaderData.posts.map(p => (
        <Post key={p.postId} currentUser={user} {...p} />
      ))}
    </Layout>
  )
}
