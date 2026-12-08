import { Effect, Schema } from 'effect'
import { data } from 'react-router'
import { Comments } from '~/server/comments.server'
import { readForm } from '~/server/forms.server'
import { requireUser, run } from '~/server/runtime.server'
import type { Route } from './+types/edit-comment'

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, Schema.Struct({ id: Schema.String, body: Schema.String }))
  if (form._tag === 'None') return data({ formError: 'Invalid request' }, { status: 400 })
  return run(
    context,
    Comments.use(comments =>
      comments.update({ commentId: form.value.id, userId: user.userId, body: form.value.body }),
    ).pipe(
      Effect.map(commentId => ({ commentId })),
      Effect.catchTag('CommentNotFound', () =>
        Effect.succeed(data({ formError: 'Comment not found' }, { status: 404 })),
      ),
    ),
  )
}
