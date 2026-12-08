import { useLoaderData } from '@remix-run/react'
import { type LoaderArgs, json } from '@remix-run/node'
import { useState } from 'react'
import { Comment } from '~/components/CommentCard'
import { Post } from '~/components/PostCard'
import { Posts } from '~/utils/db.server'
import { getUser } from '~/utils/session.server'
import { Layout } from '~/components/Layout'
import { SelectMenu } from '~/components/Forms'

export async function loader({ request, params }: LoaderArgs) {
  const user = await getUser(request)
  if (!params.post) throw json({ user })
  const post = await Posts.withComments({ postId: params.post, currentUser: user })
  return json({ user, post })
}

const SortNames = {
  popularity: 'Popularity',
  score: 'Score',
  createdAt: 'Newest',
} as const

const sortItems = Object.entries(SortNames).map(([value, label]) => ({ label, value })) as Array<{
  label: string
  value: keyof typeof SortNames
}>

export default function PostPage() {
  const [commentSort, setCommentSort] = useState<keyof typeof SortNames>('popularity')
  const { user, post } = useLoaderData<typeof loader>()
  return (
    <Layout user={user}>
      {!post ? (
        <div>post not found</div>
      ) : (
        <div className="flex flex-col gap-2">
          <Post {...post} currentUser={user} />
          {post.comments.length < 1 ? null : (
            <>
              <div>
                <span>sort comments</span>
                <SelectMenu
                  name="sort"
                  id="comment_sort"
                  items={sortItems}
                  selected={commentSort}
                  setSelected={sort => setCommentSort(sort)}
                />
              </div>
              <div className="flex flex-col gap-2">
                {post.comments
                  .slice(0)
                  .sort((a, b) => b[commentSort] - a[commentSort])
                  .map(c => (
                    <Comment key={c.commentId} {...c} currentUser={user} sortedBy={commentSort} />
                  ))}
              </div>
            </>
          )}
        </div>
      )}
    </Layout>
  )
}
