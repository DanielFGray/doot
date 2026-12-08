import { Effect, Schema } from 'effect'
import { redirect } from 'react-router'
import { readForm } from '~/server/forms.server'
import { runAction, signedInUser } from '~/server/runtime.server'
import { Votes } from '~/server/votes.server'
import { invalidRequest } from '~/utils/actionResult'
import type { Route } from './+types/vote'

const VoteForm = Schema.Struct({
  id: Schema.String,
  type: Schema.Literals(['post', 'comment']),
  vote: Schema.Literals(['up', 'down', 'null']),
})

export async function action({ request, context }: Route.ActionArgs) {
  const form = await readForm(request, VoteForm)
  if (form._tag === 'None') return invalidRequest
  const { id, type, vote } = form.value
  const cast = vote === 'null' ? null : vote

  const result = await runAction(
    context,
    Effect.gen(function* () {
      const user = yield* signedInUser(context)
      const votes = yield* Votes
      if (type === 'post') yield* votes.onPost(user.userId, id, cast)
      else yield* votes.onComment(user.userId, id, cast)
    }),
  )
  // A failure stays on the page as a result the client turns into a toast. Success goes back
  // to the page the form was on, so the vote also works without JavaScript.
  const referer = request.headers.get('referer')
  return result.ok && referer ? redirect(referer) : result
}
