import { Effect } from 'effect'
import { useState } from 'react'
import { Link, data, useLocation, type ShouldRevalidateFunction } from 'react-router'
import { PostArticle } from '~/components/shell/PostArticle'
import { Posts } from '~/server/posts.server'
import { getUser, run } from '~/server/runtime.server'
import type { CommentSort } from '~/utils/comments'
import { feedBase, isSearchOnlyChange } from '~/utils/posts'
import { Tab, TabList, Tabs } from 'react-aria-components'
import { RelatedPosts } from '~/components/shell/RelatedPosts'
import { Thread } from '~/components/thread/Thread'
import type { Route } from './+types/post'

export async function loader({ context, params }: Route.LoaderArgs) {
  const user = getUser(context)
  const found = await run(
    context,
    Posts.use(p =>
      Effect.all({
        post: p.withComments(params.post, user?.userId ?? null),
        related: p.related(params.post),
      }),
    ).pipe(Effect.catchTag('PostNotFound', () => Effect.succeed(null))),
  )
  // The page renders its own "post not found" message, so only the status changes.
  return found ?? data({ post: null, related: [] }, { status: 404 })
}

/** The feed's `?sort=` changes the URL but not the post, so the open thread keeps its data. */
export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => (!formMethod && isSearchOnlyChange(currentUrl, nextUrl) ? false : defaultShouldRevalidate)

const sortItems: Array<{ label: string; value: CommentSort }> = [
  { label: 'Popular', value: 'popularity' },
  { label: 'Score', value: 'score' },
  { label: 'Newest', value: 'createdAt' },
]

export default function PostPage({ loaderData: { post, related }, matches }: Route.ComponentProps) {
  const user = matches[0].loaderData.user
  const { pathname, search } = useLocation()
  const [commentSort, setCommentSort] = useState<CommentSort>('popularity')
  const [now] = useState(() => new Date())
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
      <RelatedPosts posts={related} />
      {post.comments.length > 0 && (
        <section
          aria-labelledby="comments-heading"
          className="flex w-full max-w-[760px] flex-col gap-1 px-4 pb-10 lg:px-10"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="comments-heading" className="m-0 text-[15px] font-semibold">
              {post.commentCount} {post.commentCount === 1 ? 'comment' : 'comments'}
            </h2>
            <Tabs
              selectedKey={commentSort}
              onSelectionChange={key =>
                setCommentSort(sortItems.find(i => i.value === key)?.value ?? 'popularity')
              }
            >
              <TabList aria-label="Sort comments" className="flex gap-0.5">
                {sortItems.map(i => (
                  <Tab
                    key={i.value}
                    id={i.value}
                    className="flex h-7 items-center rounded-md px-2.5 text-[13px] font-medium text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent data-[selected]:bg-sel data-[selected]:text-ink"
                  >
                    {i.label}
                  </Tab>
                ))}
              </TabList>
            </Tabs>
          </div>
          <Thread comments={post.comments} sort={commentSort} currentUser={user} now={now} />
        </section>
      )}
    </div>
  )
}
