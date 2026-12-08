import { Effect, Schema } from 'effect'
import { readForm } from '~/server/forms.server'
import { runAction, signedInUser } from '~/server/runtime.server'
import { Saves } from '~/server/saves.server'
import { invalidRequest } from '~/utils/actionResult'
import type { Route } from './+types/save'

const SaveForm = Schema.Struct({
  id: Schema.String,
  type: Schema.Literals(['post', 'comment']),
  saved: Schema.Literals(['true', 'false']),
})

export async function action({ request, context }: Route.ActionArgs) {
  const form = await readForm(request, SaveForm)
  if (form._tag === 'None') return invalidRequest
  const { id, type } = form.value
  const saved = form.value.saved === 'true'

  return runAction(
    context,
    Effect.gen(function* () {
      const user = yield* signedInUser(context)
      const saves = yield* Saves
      if (type === 'post') yield* saves.post(user.userId, id, saved)
      else yield* saves.comment(user.userId, id, saved)
    }),
  )
}
