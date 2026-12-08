import { type ActionArgs, json } from '@remix-run/node'
import { requireUser } from '~/legacy/session.server'
import { Comments } from '~/legacy/db.server'

export async function action({ request }: ActionArgs) {
  const { userId } = await requireUser(request)
  const data = await request.formData()
  const id = data.get('id')
  if (typeof id !== 'string') return json({ error: 'id is not a string' })
  const deleted = await Comments.delete({ commentId: id, userId })
  return json({ deleted })
}
