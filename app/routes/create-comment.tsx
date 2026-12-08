import { Schema } from 'effect'
import { data } from 'react-router'
import { Comments } from '~/server/comments.server'
import { readForm } from '~/server/forms.server'
import { requireUser, run } from '~/server/runtime.server'
import type { Route } from './+types/create-comment'

const CommentForm = Schema.Struct({
  body: Schema.String,
  postId: Schema.String,
  parentId: Schema.optionalKey(Schema.String),
})

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, CommentForm)
  if (form._tag === 'None') return data({ formError: 'invalid comment' }, { status: 400 })
  const { body, postId, parentId } = form.value
  if (body.length < 1) {
    return data({ fieldErrors: { body: 'please enter a comment' } }, { status: 400 })
  }
  const commentId = await run(
    context,
    Comments.use(comments =>
      comments.create({ postId, body, userId: user.userId, parentId: parentId || null }),
    ),
  )
  return { commentId }
}
