import { type ActionArgs, json } from '@remix-run/node'
import { Comments } from '~/legacy/db.server'
import { requireUser } from '~/legacy/session.server'

export async function action({ request }: ActionArgs) {
  const { userId } = await requireUser(request)
  const form = await request.formData()
  const id = form.get('id')
  const body = form.get('body')

  if (typeof id !== 'string' || typeof body !== 'string') {
    return json({ body: 'Invalid request' }, 400)
  }

  try {
    const result = await Comments.update({ body, userId, commentId: id })
    return result
  } catch (e) {
    console.error(e)
    return json({ body: 'Internal server error' }, 500)
  }
}
