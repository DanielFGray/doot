import { Effect, Schema } from 'effect'
import { readForm } from '~/server/forms.server'
import { Posts } from '~/server/posts.server'
import { runAction, signedInUser } from '~/server/runtime.server'
import { invalidRequest } from '~/utils/actionResult'
import type { Route } from './+types/delete-post'

export async function action({ request, context }: Route.ActionArgs) {
  const form = await readForm(request, Schema.Struct({ id: Schema.String }))
  if (form._tag === 'None') return invalidRequest
  return runAction(
    context,
    signedInUser(context).pipe(
      Effect.flatMap(user => Posts.use(posts => posts.remove(form.value.id, user.userId))),
    ),
    'Post deleted',
  )
}
