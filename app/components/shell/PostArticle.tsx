import { useState } from 'react'
import { Link as AriaLink } from 'react-aria-components'
import { Link, useFetcher, useLocation, useNavigate } from 'react-router'
import { tv } from 'tailwind-variants'
import { CommentForm } from '~/components/thread/CommentForm'
import { ConfirmDialog } from '~/components/thread/ConfirmDialog'
import type { SessionUser } from '~/server/sessions.server'
import type { PostInfo } from '~/types'
import { formatter } from '~/utils/postFormatter'
import { feedBase, shortAge } from '~/utils/posts'
import { Icon } from './Icon'
import { SaveButton } from './SaveToggle'
import { useActionToast } from './Toasts'

const action = tv({
  base: 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-transparent px-3.5 text-ink no-underline outline-none hover:bg-sel/50 focus-visible:ring-2 focus-visible:ring-accent',
  variants: { active: { true: 'font-semibold text-link' } },
})

/** The post header, body and actions shown beside the feed. */
export function PostArticle({
  post,
  currentUser,
}: {
  post: PostInfo
  currentUser: SessionUser | null
}) {
  const [now] = useState(() => new Date())
  const [replying, setReplying] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const base = feedBase(pathname)
  const vote = useFetcher()
  const remove = useFetcher()
  useActionToast(vote)
  // The post is gone once its delete succeeds, so leave its page.
  useActionToast(remove, () => void navigate(base || '/'))
  const upvoted = post.currentUserVoted === 'up'
  const isOwner = post.username === currentUser?.username
  return (
    <article className="flex w-full max-w-[760px] flex-col gap-[18px] px-4 py-6 lg:px-10 lg:py-9">
      <Link
        to={{ pathname: base || '/', search }}
        viewTransition
        className="inline-flex items-center gap-1 self-start text-muted no-underline hover:text-ink"
      >
        <Icon name="back" size={16} /> Feed
      </Link>
      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {post.tags.map(tag => (
            <AriaLink
              key={tag}
              href={`/search?q=tags:${tag}`}
              className="rounded-md border border-line px-[9px] py-0.5 text-xs text-muted no-underline outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent"
            >
              {tag}
            </AriaLink>
          ))}
        </div>
      )}
      <h1 className="m-0 text-[30px] leading-[1.2] font-semibold tracking-[-0.02em]">
        {post.title}
      </h1>
      <div className="text-[13px] text-muted">
        <Link to={`/search?q=user:${post.username}`} className="no-underline hover:underline">
          {post.username}
        </Link>
        {' · '}
        <time
          dateTime={post.createdAt.toISOString()}
          title={post.createdAt.toLocaleString()}
          suppressHydrationWarning
        >
          {shortAge(post.createdAt, now)}
        </time>
        {' · '}
        {post.commentCount} {post.commentCount === 1 ? 'comment' : 'comments'}
      </div>
      {post.body && (
        <div className="prose max-w-none text-base leading-[1.7] wrap-break-word text-ink prose-headings:text-ink prose-a:text-link prose-code:text-ink prose-strong:text-ink">
          {formatter(post.body)}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <vote.Form method="post" action="/api/vote" className="contents">
          <input type="hidden" name="id" value={post.postId} />
          <input type="hidden" name="type" value="post" />
          <button
            type="submit"
            name="vote"
            value={upvoted ? 'null' : 'up'}
            aria-pressed={upvoted}
            className={action({ active: upvoted })}
          >
            <Icon name="up" size={15} strokeWidth={2.5} />
            Upvote · {post.score}
          </button>
        </vote.Form>
        <button
          type="button"
          className={action()}
          onClick={() => {
            if (currentUser) setReplying(r => !r)
            else void navigate(`/login?redirectTo=${base}/p/${post.postId}`)
          }}
        >
          Comment
        </button>
        {currentUser && <SaveButton postId={post.postId} saved={post.saved} size="article" />}
        {isOwner && (
          <>
            <Link to={`/edit-post?id=${post.postId}`} className={action()}>
              Edit
            </Link>
            <button type="button" className={action()} onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          </>
        )}
      </div>
      {replying && (
        <CommentForm
          kind="create"
          postId={post.postId}
          label="Add a comment"
          submitLabel="Comment"
          onDone={() => setReplying(false)}
          onCancel={() => setReplying(false)}
        />
      )}
      <ConfirmDialog
        action="Delete"
        open={confirmDelete}
        title="Delete post?"
        close={() => setConfirmDelete(false)}
        confirmed={() => {
          void remove.submit({ id: post.postId }, { action: '/api/delete-post', method: 'post' })
          setConfirmDelete(false)
        }}
        danger
      >
        Are you sure you want to delete your post?
      </ConfirmDialog>
    </article>
  )
}
