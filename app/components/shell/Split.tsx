import type { ReactNode } from 'react'
import { Outlet, useParams } from 'react-router'
import type { RankedPost } from '~/types'
import type { Sort } from '~/utils/posts'
import { PostList } from './PostList'

/**
 * One feed column, 520px wide from 1024px up. With no thread open it sits in the
 * centre; with one open it moves to the left edge and the thread fills the rest.
 * Below 1024px the feed is full width and the thread slides over it.
 *
 * The feed section is always the first child, so it stays mounted while a thread
 * opens and closes and keeps its scroll, filter text and keyboard cursor. Opening or
 * closing a thread runs as a view transition (see `tailwind.css`): the feed and
 * the thread have the stable names `feed` and `thread`.
 *
 * Both feeds (`/` and `/saved`) render this layout; each is a layout route with
 * its own loader, and the thread route (`p/:post`) is its child.
 */
export function Split({
  posts,
  sort,
  empty,
  footer,
}: {
  posts: (typeof RankedPost.Type)[]
  /** The sort tabs' selection, or null for a feed that keeps the server's order. */
  sort: Sort | null
  empty?: string
  /** Rendered under the post list, inside the feed column. */
  footer?: ReactNode
}) {
  const postOpen = useParams().post !== undefined
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section
        aria-label="Posts"
        className={`flex w-full min-w-0 flex-col bg-pane [view-transition-name:feed] lg:w-[520px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-line ${postOpen ? '' : 'lg:mx-auto lg:border-l'}`}
      >
        <PostList posts={posts} sort={sort} empty={empty} />
        {footer}
      </section>
      {postOpen && (
        <main className="fixed inset-0 z-30 flex flex-col overflow-y-auto bg-canvas [view-transition-name:thread] lg:static lg:z-auto lg:min-w-0 lg:flex-1">
          <Outlet />
        </main>
      )}
    </div>
  )
}
