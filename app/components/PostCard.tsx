import React, { useState } from 'react'
import { Link, useNavigate, useFetcher } from 'react-router'
import { ReplyIcon } from '@heroicons/react/solid'
import ago from 's-ago'
import { formatter } from '~/utils/postFormatter'
import { clsx } from '~/utils/classNames'
import { VoteControls } from './Vote'
import { ContentDropdown } from './Dropdown'
import { CreateCommentForm } from './CreateComment'
import { ExclamationIcon } from '@heroicons/react/outline'
import { Modal } from './Modal'
import type { SessionUser } from '~/server/sessions.server'
import type { PostInfo } from '~/types'

export function Post({
  postId,
  title,
  body,
  username,
  tags,
  score,
  createdAt,
  commentCount,
  currentUserVoted,
  currentUser,
}: PostInfo & {
  currentUser: null | SessionUser
}) {
  const [showCommentForm, setShowCommentForm] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const navigate = useNavigate()
  const fetcher = useFetcher()
  const createdDate = new Date(createdAt)
  return (
    <>
      <div className="mb-4 rounded-lg bg-gray-100 shadow-sm dark:bg-gray-800">
        <div className="flex flex-row text-clip rounded-lg bg-gray-50 p-4 shadow-xs dark:bg-gray-700 dark:text-gray-50">
          <VoteControls type="post" voted={currentUserVoted} id={postId} score={score} />
          <div className="ml-2 flex w-full flex-col justify-center">
            <div className="flex flex-row">
              <Link
                to={`/p/${postId}`}
                className="w-full wrap-break-word text-xl font-medium text-gray-800 dark:text-gray-50"
              >
                {title}
              </Link>
            </div>

            {body && (
              <div className="prose max-w-none wrap-break-word dark:prose-invert">
                {formatter(body)}
              </div>
            )}
          </div>
          <div className="flex flex-col justify-between">
            <ContentDropdown
              isOwner={username === currentUser?.username}
              delete={() => setShowDeleteModal(true)}
              edit={() => navigate(`/edit-post?id=${postId}`)}
              share={() => {}}
              favorite={() => {}}
            />
            {body && (
              <button
                className={clsx(
                  'rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-300',
                  showCommentForm &&
                    'bg-gray-200 text-gray-700 outline-solid outline-8 outline-gray-200 dark:bg-gray-600 dark:text-gray-400 dark:outline-gray-600',
                )}
                onClick={() => {
                  if (currentUser) setShowCommentForm(s => !s)
                  else navigate(`/login?redirectTo=/p/${postId}`)
                }}
              >
                <ReplyIcon className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-row flex-wrap items-center gap-1 px-4 py-0.5 text-sm font-light text-gray-600 dark:text-gray-400">
          <span>
            {'by '}
            <Link
              to={`/search?q=user:${username}`}
              className="font-normal text-gray-900 dark:text-gray-50"
            >
              {username}
            </Link>
          </span>
          <span>
            <a
              title={createdDate.toLocaleString()}
              className="cursor-help underline hover:no-underline"
            >
              <time dateTime={createdDate.toLocaleString()}>{ago(createdDate)}</time>
            </a>
          </span>
          <span>
            {'tagged '}
            <TagList tags={tags} />
          </span>
          <span>
            {'has '}
            <Link to={`/p/${postId}`} className="font-normal text-gray-900 dark:text-gray-50">
              {commentCount === 0 ? 'no' : commentCount}{' '}
              {commentCount === 1 ? 'comment' : 'comments'}
            </Link>
          </span>
        </div>
      </div>
      {showCommentForm && (
        <CreateCommentForm postId={postId} isDone={() => setShowCommentForm(false)} />
      )}
      <Modal
        action="Delete"
        open={showDeleteModal}
        title="Delete post?"
        close={() => setShowDeleteModal(false)}
        confirmed={() => {
          fetcher.submit({ id: postId }, { action: '/api/delete-post', method: 'post' })
          setShowDeleteModal(false)
        }}
        danger
        icon={ExclamationIcon}
      >
        Are you sure you want to delete your post?
      </Modal>
    </>
  )
}

function TagList({ tags }: { tags: ReadonlyArray<string> }) {
  return (
    <div className="inline-flex flex-row flex-wrap gap-1.5">
      {tags?.map(tag => (
        <Tag key={tag} to={`/search?q=tags:${tag}`} as={Link}>
          {tag}
        </Tag>
      ))}
    </div>
  )
}

function Tag<E extends React.ElementType>({
  as: As,
  className,
  children,
  ...props
}: { as: E; className?: string } & React.ComponentPropsWithoutRef<E>) {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  return (
    // @ts-expect-error i cant figure out how to type this
    <As
      {...props}
      className={clsx('inline font-normal text-gray-900 dark:text-gray-50', className)}
    >
      #{children}
    </As>
  )
}
