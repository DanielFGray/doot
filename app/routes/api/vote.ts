import { Effect, Schema } from 'effect'
import { data, redirect } from 'react-router'
import { readForm } from '~/server/forms.server'
import { requireUser, run } from '~/server/runtime.server'
import { Votes } from '~/server/votes.server'
import type { Route } from './+types/vote'

const VoteForm = Schema.Struct({
  id: Schema.String,
  type: Schema.Literals(['post', 'comment']),
  vote: Schema.Literals(['up', 'down', 'null']),
})

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, VoteForm)
  if (form._tag === 'None') throw data('Invalid parameters', { status: 400 })
  const { id, type, vote } = form.value
  const cast = vote === 'null' ? null : vote

  await run(
    context,
    Effect.gen(function* () {
      const votes = yield* Votes
      if (type === 'post') yield* votes.onPost(user.userId, id, cast)
      else yield* votes.onComment(user.userId, id, cast)
    }),
  )
  const referer = request.headers.get('referer')
  return referer ? redirect(referer) : null
}
