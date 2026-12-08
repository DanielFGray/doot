import { Link, useLoaderData } from '@remix-run/react'
import { LoaderArgs } from '@remix-run/node'
import { Layout } from '~/components/Layout'
import { getUser } from '~/legacy/session.server'
import { Posts } from '~/legacy/db.server'
import { Post as PostCard } from '~/components/PostCard'
import { Comment as CommentCard } from '~/components/CommentCard'

export async function loader({ request }: LoaderArgs) {
  const user = await getUser(request)
  const url = new URL(request.url)
  const query = url.searchParams.get('q') ?? undefined
  const results = await Posts.search({ query, currentUser: user })
  return { user, results, query }
}

export default function Search() {
  const { query, user, results } = useLoaderData<typeof loader>()
  return (
    <Layout user={user}>
      {!query ? (
        <div>Search for something</div>
      ) : (
        <div className="space-y-4">
          <h1>
            search results for <b>{query}</b>
          </h1>
          {!results || results?.length === 0 ? (
            <div>no results found</div>
          ) : (
            results.map(({ type, ...n }) => {
              switch (type) {
                case 'comment':
                  return (
                    <div
                      key={n.commentId}
                      className="mb-4 rounded-lg bg-gray-100 shadow-sm dark:bg-gray-800"
                    >
                      <CommentCard currentUser={user} {...n} children={[]} depth={1} />
                      <div className="px-4 py-0.5 text-sm font-light">
                        {'posted in '}
                        <Link to={`/p/${n.parent.postId}`} className="font-medium dark:text-gray-100 text-gray-900">
                          {n.parent.title}
                        </Link>
                      </div>
                    </div>
                  )
                default:
                  return <PostCard key={n.postId} currentUser={user} {...n} />
              }
            })
          )}
        </div>
      )}
    </Layout>
  )
}
