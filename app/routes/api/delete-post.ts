import { Effect, Schema } from 'effect'
import { redirect } from 'react-router'
import { readForm } from '~/server/forms.server'
import { Posts } from '~/server/posts.server'
import { requireUser, run } from '~/server/runtime.server'
import type { Route } from './+types/delete-post'

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, Schema.Struct({ id: Schema.String }))
  if (form._tag === 'Some') {
    // Someone else's or an unknown post is a no-op, as it always was.
    await run(
      context,
      Posts.use(posts => posts.remove(form.value.id, user.userId)).pipe(
        Effect.catchTag('PostNotFound', () => Effect.void),
      ),
    )
  }
  return redirect('/')
}
