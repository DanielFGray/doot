import { useState } from 'react'
import { Link, useNavigate, useFetcher } from 'react-router'
import { ReplyIcon } from '@heroicons/react/solid'
import ago from 's-ago'
import { formatter } from '~/utils/postFormatter'
import { Button, PostInput } from './Forms'
import { CreateCommentForm } from './CreateComment'
import { byCommentSort } from '~/utils'
import { clsx } from '~/utils/classNames'
import { VoteControls } from './Vote'
import { useSave } from './shell/SaveToggle'
import { ContentDropdown } from './Dropdown'
import type { CommentInfo } from '~/types'
import { Modal } from './Modal'
import { ExclamationIcon } from '@heroicons/react/outline'
import type { SessionUser } from '~/server/sessions.server'

export function Comment({
  comment,
  currentUser,
  depth = 0,
  sortedBy,
}: {
  comment: CommentInfo
  currentUser: null | SessionUser
  depth?: number
  sortedBy: 'popularity' | 'score' | 'createdAt'
}) {
  const {
    commentId,
    postId,
    body,
    username,
    score,
    createdAt,
    updatedAt,
    currentUserVoted,
    children,
  } = comment
  const save = useSave({ type: 'comment', id: commentId }, comment.saved)
  const [showCommentForm, setShowCommentForm] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showEditForm, setShowEditForm] = useState(false)
  const createdDate = createdAt
  const navigate = useNavigate()
  const deleteFetcher = useFetcher()
  const editFetcher = useFetcher()
  useOnFetcherData(deleteFetcher.data, () => setShowCommentForm(false))
  useOnFetcherData(editFetcher.data, () => setShowEditForm(false))
  return (
    <div
      className={clsx(
        'rounded-lg py-1 pl-1 shadow-xs',
        depth % 2 ? 'bg-gray-50 dark:bg-gray-700' : 'bg-gray-100 dark:bg-gray-800',
      )}
    >
      <div className="flex flex-row p-3">
        <VoteControls type="comment" voted={currentUserVoted} id={commentId} score={score} />
        <div className="w-full text-sm text-gray-600 dark:text-gray-400">
          {showEditForm ? (
            <editFetcher.Form method="post" action="/edit-comment">
              <PostInput name="body" defaultValue={body} />
              <div className="mt-2 flex justify-between">
                <div
                  className={
                    editFetcher.data?.formError || editFetcher.data?.fieldError
                      ? 'text-red-500'
                      : ''
                  }
                >
                  {editFetcher.data?.formError
                    ? editFetcher.data?.formError
                    : editFetcher.data?.fieldError?.body
                      ? editFetcher.data.fieldError.body
                      : null}
                </div>
                <div>
                  <Button type="submit" onClick={() => setShowEditForm(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" primary>
                    Post
                  </Button>
                </div>
              </div>
              <input type="hidden" name="id" value={commentId} />
            </editFetcher.Form>
          ) : (
            <div className="prose max-w-none wrap-break-word dark:prose-invert">
              {formatter(body)}
            </div>
          )}
          <span className="text-sm font-light">
            <span
              title={createdDate.toLocaleString()}
              className="cursor-help underline hover:no-underline"
            >
              <time dateTime={createdDate.toLocaleString()}>{ago(createdDate)}</time>
            </span>
            {updatedAt.getTime() !== createdAt.getTime() && (
              <span className="text-sm text-gray-500"> (updated {ago(updatedAt)})</span>
            )}
            {username && (
              <span>
                {' by '}
                <Link
                  to={`/search?q=user:${username}`}
                  className="font-normal text-gray-900 dark:text-gray-50"
                >
                  {username}
                </Link>
              </span>
            )}
          </span>
        </div>
        <span className="flex flex-col justify-between">
          <ContentDropdown
            isOwner={username == currentUser?.username}
            delete={() => setShowDeleteModal(true)}
            edit={() => setShowEditForm(true)}
            share={() => {}}
            save={currentUser ? save : undefined}
          />
          <button
            className={clsx(
              'rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-300',
              showCommentForm &&
                'bg-gray-200 text-gray-700 outline-solid outline-8 outline-gray-200 dark:bg-gray-600 dark:text-gray-400 dark:outline-gray-600',
            )}
            onClick={() => {
              if (currentUser) setShowCommentForm(s => !s)
              else void navigate(`/login?redirectTo=/p/${postId}`)
            }}
          >
            <ReplyIcon className="h-5 w-5" />
          </button>
        </span>
      </div>
      {showCommentForm && (
        <CreateCommentForm
          postId={postId}
          parentId={commentId}
          isDone={() => setShowCommentForm(false)}
        />
      )}
      <div className="flex flex-col gap-2 pt-1">
        {children.toSorted(byCommentSort(sortedBy)).map(child => (
          <Comment
            key={child.commentId}
            comment={child}
            currentUser={currentUser}
            sortedBy={sortedBy}
            depth={depth + 1}
          />
        ))}
      </div>
      <Modal
        action="Delete"
        open={showDeleteModal}
        title="Delete comment?"
        close={() => setShowDeleteModal(false)}
        confirmed={() => {
          void deleteFetcher.submit(
            { id: commentId },
            { action: '/api/delete-comment', method: 'post' },
          )
          setShowDeleteModal(false)
        }}
        danger
        icon={ExclamationIcon}
      >
        Are you sure you want to delete your comment?
      </Modal>
    </div>
  )
}

/**
 * Runs `onData` once for each new value a fetcher's `data` takes. State is adjusted during render
 * rather than in an effect, so the closing re-render happens before paint.
 */
function useOnFetcherData(data: unknown, onData: () => void) {
  const [seen, setSeen] = useState(data)
  if (data && data !== seen) {
    setSeen(data)
    onData()
  }
}
