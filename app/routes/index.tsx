import { useLoaderData } from '@remix-run/react'
import { type LoaderArgs, json } from '@remix-run/node'
import { Posts } from '~/utils/db.server'
import { getUser } from '~/utils/session.server'
import { Post } from '~/components/PostCard'
import { Layout } from '~/components/Layout'

export async function loader({ request }: LoaderArgs) {
  const user = await getUser(request)
  const posts = await Posts.top(user)
  return json({ user, posts })
}

export default function Index() {
  const { user, posts } = useLoaderData<typeof loader>()
  return (
    <Layout user={user}>
      {posts.map(p => (
        <Post key={p.postId} currentUser={user} {...p} />
      ))}
    </Layout>
  )
}
