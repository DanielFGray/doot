import { Effect, Schema } from 'effect'
import { data } from 'react-router'
import { readForm } from '~/server/forms.server'
import { requireUser, run } from '~/server/runtime.server'
import { Saves } from '~/server/saves.server'
import type { Route } from './+types/save'

const SaveForm = Schema.Struct({
  id: Schema.String,
  type: Schema.Literals(['post', 'comment']),
  saved: Schema.Literals(['true', 'false']),
})

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, SaveForm)
  if (form._tag === 'None') throw data('Invalid parameters', { status: 400 })
  const { id, type } = form.value
  const saved = form.value.saved === 'true'

  await run(
    context,
    Effect.gen(function* () {
      const saves = yield* Saves
      if (type === 'post') yield* saves.post(user.userId, id, saved)
      else yield* saves.comment(user.userId, id, saved)
    }),
  )
  return null
}
