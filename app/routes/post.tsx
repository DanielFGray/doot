import { Effect } from 'effect'
import { useState } from 'react'
import { Link, data, useLocation, type ShouldRevalidateFunction } from 'react-router'
import { Comment } from '~/components/CommentCard'
import { PostArticle } from '~/components/shell/PostArticle'
import { Posts } from '~/server/posts.server'
import { getUser, run } from '~/server/runtime.server'
import { byCommentSort } from '~/utils'
import { feedBase, isSearchOnlyChange } from '~/utils/posts'
import { SelectMenu } from '~/components/Forms'
import type { Route } from './+types/post'

export async function loader({ context, params }: Route.LoaderArgs) {
  const user = getUser(context)
  const post = await run(
    context,
    Posts.use(p => p.withComments(params.post, user?.userId ?? null)).pipe(
      Effect.catchTag('PostNotFound', () => Effect.succeed(null)),
    ),
  )
  // The page renders its own "post not found" message, so only the status changes.
  return post ? { post } : data({ post }, { status: 404 })
}

/** The feed's `?sort=` changes the URL but not the post, so the open thread keeps its data. */
export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => (!formMethod && isSearchOnlyChange(currentUrl, nextUrl) ? false : defaultShouldRevalidate)

const SortNames = {
  popularity: 'Popularity',
  score: 'Score',
  createdAt: 'Newest',
} as const

const sortItems: Array<{ label: string; value: keyof typeof SortNames }> = [
  { label: SortNames.popularity, value: 'popularity' },
  { label: SortNames.score, value: 'score' },
  { label: SortNames.createdAt, value: 'createdAt' },
]

export default function PostPage({ loaderData: { post }, matches }: Route.ComponentProps) {
  const user = matches[0].loaderData.user
  const { pathname, search } = useLocation()
  const [commentSort, setCommentSort] = useState<keyof typeof SortNames>('popularity')
  if (!post) {
    return (
      <div className="flex flex-col gap-3 p-6 lg:p-10">
        <Link
          to={{ pathname: feedBase(pathname) || '/', search }}
          viewTransition
          className="text-muted"
        >
          ← Feed
        </Link>
        <p>Post not found.</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col">
      <PostArticle post={post} currentUser={user} />
      {post.comments.length > 0 && (
        <div className="flex w-full max-w-[760px] flex-col gap-2 px-4 pb-10 lg:px-10">
          <div>
            <span>sort comments</span>
            <SelectMenu
              name="sort"
              id="comment_sort"
              items={sortItems}
              selected={commentSort}
              setSelected={sort =>
                setCommentSort(sortItems.find(i => i.value === sort)?.value ?? 'popularity')
              }
            />
          </div>
          <div className="flex flex-col gap-2">
            {post.comments.toSorted(byCommentSort(commentSort)).map(c => (
              <Comment key={c.commentId} comment={c} currentUser={user} sortedBy={commentSort} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
