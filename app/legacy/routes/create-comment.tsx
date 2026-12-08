import { type ActionArgs, json } from '@remix-run/node'
import { requireUser } from '~/legacy/session.server'
import { Comments } from '~/legacy/db.server'

export async function action({ request }: ActionArgs) {
  const { userId } = await requireUser(request)
  const formData = await request.formData()
  const body = formData.get('body')
  const postId = formData.get('postId')
  const parentId = formData.get('parentId')

  if (typeof body !== 'string' || typeof postId !== 'string') {
    return json({ formErrors: ['invalid body type'] }, { status: 400 })
  }

  if (parentId !== null && typeof parentId !== 'string') {
    return json({ formErrors: ['invalid parent id'] }, { status: 400 })
  }

  if (body.length < 1) {
    return json({ fieldError: { body: 'please enter a comment' } }, { status: 400 })
  }
  const comment_id = await Comments.create({ postId, body, userId, parentId })
  return json(comment_id)
}
