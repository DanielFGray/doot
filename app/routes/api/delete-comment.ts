import { Effect, Schema } from 'effect'
import { Comments } from '~/server/comments.server'
import { readForm } from '~/server/forms.server'
import { runAction, signedInUser } from '~/server/runtime.server'
import { invalidRequest } from '~/utils/actionResult'
import type { Route } from './+types/delete-comment'

export async function action({ request, context }: Route.ActionArgs) {
  const form = await readForm(request, Schema.Struct({ id: Schema.String }))
  if (form._tag === 'None') return invalidRequest
  return runAction(
    context,
    signedInUser(context).pipe(
      Effect.flatMap(user =>
        Comments.use(comments =>
          comments.remove({ commentId: form.value.id, userId: user.userId }),
        ),
      ),
    ),
    'Comment deleted',
  )
}
