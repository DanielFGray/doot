import { Effect, Schema } from 'effect'
import { data } from 'react-router'
import { Comments } from '~/server/comments.server'
import { readForm } from '~/server/forms.server'
import { requireUser, run } from '~/server/runtime.server'
import type { Route } from './+types/delete-comment'

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, Schema.Struct({ id: Schema.String }))
  if (form._tag === 'None') return data({ error: 'id is not a string' }, { status: 400 })
  const deleted = await run(
    context,
    Comments.use(comments =>
      comments.remove({ commentId: form.value.id, userId: user.userId }),
    ).pipe(
      Effect.as(true),
      Effect.catchTag('CommentNotFound', () => Effect.succeed(false)),
    ),
  )
  return { deleted }
}
