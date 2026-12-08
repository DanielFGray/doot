import { type ActionArgs, redirect } from '@remix-run/node'
import { requireUser } from '~/legacy/session.server'
import { Posts } from '~/legacy/db.server'

export async function action({ request }: ActionArgs) {
  const { userId } = await requireUser(request)
  const data = await request.formData()
  const id = data.get('id')
  if (typeof id !== 'string') return redirect('/')
  await Posts.delete({ userId, postId: Number(id) })
  return redirect('/')
}
