import { Effect } from 'effect'
import { useState } from 'react'
import { data } from 'react-router'
import { Comment } from '~/components/CommentCard'
import { Post } from '~/components/PostCard'
import { Posts } from '~/server/posts.server'
import { run } from '~/server/runtime.server'
import { getUser } from '~/server/user.server'
import { Layout } from '~/components/Layout'
import { byCommentSort } from '~/utils'
import { SelectMenu } from '~/components/Forms'
import type { Route } from './+types/post'

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const user = await getUser(request, context)
  const post = await run(
    context,
    Posts.use(p => p.withComments(params.post, user?.userId ?? null)).pipe(
      Effect.catchTag('PostNotFound', () => Effect.succeed(null)),
    ),
  )
  // The page renders its own "post not found" message, so only the status changes.
  return post ? { post } : data({ post }, { status: 404 })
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

export default function PostPage({ loaderData: { post }, matches }: Route.ComponentProps) {
  const user = matches[0].data.user
  const [commentSort, setCommentSort] = useState<keyof typeof SortNames>('popularity')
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
                  setSelected={sort => setCommentSort(sortItems.find(i => i.value === sort)?.value ?? 'popularity')}
                />
              </div>
              <div className="flex flex-col gap-2">
                {post.comments
                  .slice(0)
                  .sort(byCommentSort(commentSort))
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
