import { useRef, useState } from 'react'
import { Button, ToggleButton } from 'react-aria-components'
import { Link, useFetcher, useNavigate } from 'react-router'
import { tv } from 'tailwind-variants'
import type { SessionUser } from '~/server/sessions.server'
import type { CommentInfo } from '~/types'
import {
  type CommentSort,
  flattenThread,
  indentLevel,
  isDeleted,
  scoreAfterVote,
} from '~/utils/comments'
import { formatter } from '~/utils/postFormatter'
import { shortAge } from '~/utils/posts'
import { useSave } from '~/components/shell/SaveToggle'
import { useActionToast } from '~/components/shell/Toasts'
import { optimistic } from '~/utils/optimistic'
import { CommentForm } from './CommentForm'
import { ConfirmDialog } from './ConfirmDialog'

/** Pixels each reply level moves right, and the row's left rule. */
const INDENT_PX = 20

const action = tv({
  base: 'inline-flex h-7 items-center gap-1 rounded-md bg-transparent px-1.5 text-[13px] text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent',
  variants: { active: { true: 'font-semibold text-link' } },
})

/** Every comment of a post, flattened so each row sets its own indent. */
export function Thread({
  comments,
  sort,
  currentUser,
  now,
}: {
  comments: ReadonlyArray<CommentInfo>
  sort: CommentSort
  currentUser: SessionUser | null
  now: Date
}) {
  const rows = flattenThread(comments, sort)
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map(({ comment, depth }) => (
        <ThreadComment
          key={comment.commentId}
          comment={comment}
          depth={depth}
          currentUser={currentUser}
          now={now}
        />
      ))}
    </ul>
  )
}

function ThreadComment({
  comment,
  depth,
  currentUser,
  now,
}: {
  comment: CommentInfo
  depth: number
  currentUser: SessionUser | null
  now: Date
}) {
  const [mode, setMode] = useState<'view' | 'reply' | 'edit'>('view')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const replyButton = useRef<HTMLButtonElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  const vote = useFetcher()
  const remove = useFetcher()

  const deleted = isDeleted(comment)
  const isOwner = !deleted && comment.username === currentUser?.username
  // Optimistic: the submitted vote shows at once, then the loader's value replaces it.
  const voted = optimistic(comment.currentUserVoted, vote.formData?.get('vote'), field =>
    field === 'up' ? ('up' as const) : null,
  )
  useActionToast(vote)
  useActionToast(remove)
  const score = scoreAfterVote(comment.score, comment.currentUserVoted, voted)
  const edited = comment.updatedAt.getTime() !== comment.createdAt.getTime()

  // Hand focus back to the button that opened the form, once the form has unmounted.
  const close = (to: React.RefObject<HTMLButtonElement | null>) => {
    setMode('view')
    requestAnimationFrame(() => to.current?.focus())
  }

  return (
    <li
      style={{ marginLeft: indentLevel(depth) * INDENT_PX }}
      className={`flex flex-col gap-1.5 border-l-2 py-3 pl-4 ${depth === 0 ? 'border-link' : 'border-line'}`}
    >
      <div className="text-[13px] text-muted">
        {comment.username ? (
          <Link
            to={`/search?q=user:${comment.username}`}
            className="font-semibold text-ink no-underline hover:underline"
          >
            {comment.username}
          </Link>
        ) : (
          <span className="font-semibold text-ink">[deleted]</span>
        )}
        {' · '}
        <time
          dateTime={comment.createdAt.toISOString()}
          title={comment.createdAt.toLocaleString()}
          suppressHydrationWarning
        >
          {shortAge(comment.createdAt, now)}
        </time>
        {edited && !deleted && <span title={comment.updatedAt.toLocaleString()}> (edited)</span>}
        {' · '}
        <span className="font-mono">{score}</span> {score === 1 ? 'point' : 'points'}
      </div>

      {mode === 'edit' ? (
        <CommentForm
          kind="edit"
          commentId={comment.commentId}
          defaultValue={comment.body}
          label="Edit comment"
          submitLabel="Save"
          onDone={() => close(editButton)}
          onCancel={() => close(editButton)}
        />
      ) : deleted ? (
        <p className="m-0 text-muted italic">[deleted]</p>
      ) : (
        <div className="prose max-w-none leading-[1.6] wrap-break-word text-ink prose-a:text-link prose-code:text-ink prose-strong:text-ink">
          {formatter(comment.body)}
        </div>
      )}

      <div className="-ml-1.5 flex flex-wrap items-center gap-1">
        <vote.Form method="post" action="/api/vote" className="contents">
          <input type="hidden" name="id" value={comment.commentId} />
          <input type="hidden" name="type" value="comment" />
          <Button
            type="submit"
            aria-pressed={voted === 'up'}
            className={action({ active: voted === 'up' })}
          >
            Upvote
          </Button>
          {/* A hidden field, because react-aria's Button does not submit its own name/value. */}
          <input type="hidden" name="vote" value={voted === 'up' ? 'null' : 'up'} />
        </vote.Form>
        <Button
          ref={replyButton}
          aria-expanded={mode === 'reply'}
          className={action({ active: mode === 'reply' })}
          onPress={() => {
            if (!currentUser) void navigate(`/login?redirectTo=/p/${comment.postId}`)
            else if (mode === 'reply') close(replyButton)
            else setMode('reply')
          }}
        >
          Reply
        </Button>
        {currentUser && <CommentSave commentId={comment.commentId} saved={comment.saved} />}
        {isOwner && (
          <>
            <Button
              ref={editButton}
              className={action()}
              onPress={() => setMode(mode === 'edit' ? 'view' : 'edit')}
            >
              Edit
            </Button>
            <Button className={action()} onPress={() => setConfirmDelete(true)}>
              Delete
            </Button>
          </>
        )}
      </div>

      {mode === 'reply' && (
        <CommentForm
          kind="create"
          postId={comment.postId}
          parentId={comment.commentId}
          label={`Reply to ${comment.username ?? 'deleted comment'}`}
          submitLabel="Reply"
          onDone={() => close(replyButton)}
          onCancel={() => close(replyButton)}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete comment?"
        action="Delete"
        danger
        close={() => setConfirmDelete(false)}
        confirmed={() => {
          void remove.submit(
            { id: comment.commentId },
            { action: '/api/delete-comment', method: 'post' },
          )
        }}
      >
        {comment.children.length > 0
          ? 'Its replies stay. Your comment becomes [deleted].'
          : 'This removes your comment.'}
      </ConfirmDialog>
    </li>
  )
}

/** Save toggle in a comment's action row; the label says the state, `aria-pressed` carries it. */
function CommentSave({ commentId, saved }: { commentId: string; saved: boolean }) {
  const save = useSave({ type: 'comment', id: commentId }, saved)
  return (
    <ToggleButton
      isSelected={save.saved}
      onChange={save.toggle}
      className={action({ active: save.saved })}
    >
      {save.saved ? 'Saved' : 'Save'}
    </ToggleButton>
  )
}
