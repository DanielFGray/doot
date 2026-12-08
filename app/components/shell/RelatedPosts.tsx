import { Link, useLocation } from 'react-router'
import type { RelatedPost } from '~/types'
import { feedBase } from '~/utils/posts'

/** Posts sharing tags with the open one; links keep the feed (home or saved) the reader is in. */
export function RelatedPosts({ posts }: { posts: ReadonlyArray<typeof RelatedPost.Type> }) {
  const { pathname, search } = useLocation()
  const base = feedBase(pathname)
  if (posts.length === 0) return null
  return (
    <section
      aria-labelledby="related-heading"
      className="flex w-full max-w-[760px] flex-col gap-2 px-4 pb-6 lg:px-10"
    >
      <h2 id="related-heading" className="m-0 text-[15px] font-semibold">
        Related posts
      </h2>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {posts.map(p => (
          <li key={p.postId} className="flex flex-col">
            <Link
              to={`${base}/p/${p.postId}${search}`}
              // The thread is already open, so switching posts swaps in place (as feed rows do).
              viewTransition={false}
              className="font-semibold text-ink no-underline outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
            >
              {p.title}
            </Link>
            <span className="text-xs text-muted">{p.tags.join(', ')}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
