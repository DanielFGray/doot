import { Effect } from 'effect'
import { Link } from 'react-router'
import { Split } from '~/components/shell/Split'
import { requireUser, run } from '~/server/runtime.server'
import { Saves } from '~/server/saves.server'
import type { SavedComment } from '~/types'
import { preview } from '~/utils/posts'
import type { Route } from './+types/saved'

export async function loader({ context, request }: Route.LoaderArgs) {
  const user = requireUser(context, request)
  return run(
    context,
    Effect.gen(function* () {
      const saves = yield* Saves
      const [posts, comments] = yield* Effect.all([
        saves.posts(user.userId),
        saves.comments(user.userId),
      ])
      return { posts, comments }
    }),
  )
}

/**
 * The saved feed: the home feed's layout over the viewer's saved posts, newest save first,
 * with saved comments under it. `/saved/p/:post` opens a thread beside it.
 */
export default function SavedFeed({ loaderData: { posts, comments } }: Route.ComponentProps) {
  return (
    <Split
      posts={posts}
      sort={null}
      empty="Nothing saved yet."
      footer={<SavedComments comments={comments} />}
    />
  )
}

function SavedComments({ comments }: { comments: SavedComment[] }) {
  if (comments.length === 0) return null
  return (
    <section aria-labelledby="saved-comments" className="border-t border-line p-4">
      <h2 id="saved-comments" className="m-0 mb-2 text-sm font-semibold text-muted">
        Saved comments
      </h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {comments.map(c => (
          <li
            key={c.commentId}
            className="flex flex-col gap-0.5 rounded-lg px-3 py-2 hover:bg-sel/50"
          >
            <Link
              to={`/saved/p/${c.postId}`}
              className="leading-normal text-ink no-underline hover:underline"
            >
              {preview(c.body, 160)}
            </Link>
            <span className="text-xs text-muted">
              {c.username ?? '[deleted]'} on {c.postTitle}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
