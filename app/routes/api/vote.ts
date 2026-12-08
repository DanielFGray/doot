import { type ActionArgs, json, redirect } from '@remix-run/node'
import { Comments, Posts } from '~/legacy/db.server'
import { requireUser } from '~/legacy/session.server'

export async function action({ request }: ActionArgs) {
  const form = await request.formData()
  const vote = form.get('vote')
  const id = form.get('id')
  const type = form.get('type')
  const currentUser = await requireUser(request, id ? `/p/${id}` : '/')
  if (typeof vote !== 'string' || typeof id !== 'string' || typeof type !== 'string') {
    throw json('Invalid parameters', 400)
  }
  if (vote !== 'up' && vote !== 'down' && vote !== 'null') {
    throw json('Invalid vote', 400)
  }
  if (type === 'post') {
    await Posts.vote({postId: id, vote, currentUser})
  } else if (type === 'comment') {
    await Comments.vote({commentId: id, vote, currentUser})
  }
  const referer = request.headers.get('referer')
  return referer ? redirect(referer) : null
}
