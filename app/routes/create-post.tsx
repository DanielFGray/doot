import { useState } from 'react'
import {
  Form,
  useLoaderData,
  useActionData,
} from '@remix-run/react'
import {
  redirect,
  json,
  type ActionArgs,
  type LoaderArgs,
} from '@remix-run/node'
import { CreatePostForm } from '~/components/CreatePost'
import { Button } from '~/components/Forms'
import { Layout } from '~/components/Layout'
import { Posts } from '~/legacy/db.server'
import { getUser } from '~/legacy/session.server'
import { validatePost, normalizePostTags } from '~/utils/validators'

type Fields = { title?: string; body?: string; tags?: string }

export async function loader({ request }: LoaderArgs) {
  const user = await getUser(request)
  if (!user) throw redirect('/login?redirectTo=/')
  return json({ user })
}

export default function CreatePostPage() {
  const { user } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const [stateErrors, setFieldErrors] = useState<undefined | Fields>(actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : undefined)
  const fieldErrors = { ...(actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : {}), ...stateErrors }
  return (
    <Layout user={user}>
      <Form
        method="post"
        className="mx-auto h-full max-w-7xl px-4 sm:px-6"
        onSubmit={ev => {
          const { title, body, tags } = Object.fromEntries(new FormData(ev.currentTarget))
          if (typeof title !== 'string' || typeof body !== 'string' || typeof tags !== 'string') {
            return json({ formError: 'Form not submitted correctly.' })
          }
          const tagList = normalizePostTags(tags)
          const fieldErrors = validatePost({ title, body, tags: tagList })
          const hasError = Object.values(fieldErrors).some(Boolean)
          if (hasError) {
            ev.preventDefault()
            setFieldErrors(fieldErrors)
          }
        }}
      >
        <CreatePostForm fieldErrors={fieldErrors} />
        <div className="py-4">
          <Button type="submit" primary>
            Create Post
          </Button>
        </div>
      </Form>
    </Layout>
  )
}

export async function action({ request }: ActionArgs) {
  const user = await getUser(request)

  if (!user) throw json({ message: 'You must be logged in to create a new post' })
  const form = await request.formData()
  const title = form.get('title')
  const body = form.get('body')
  const tagstr = form.get('tags') || ''
  if (typeof title !== 'string' || typeof body !== 'string' || typeof tagstr !== 'string') {
    return json({ formError: 'Form not submitted correctly.' })
  }

  const tags = normalizePostTags(tagstr)
  const fields = { title, body, tags }
  const fieldErrors = validatePost(fields)
  const hasError = Object.values(fieldErrors).some(Boolean)
  if (hasError) return json({ fieldErrors, fields })

  try {
    const post = await Posts.create({ userId: user.userId, title, body, tags })
    if (!post) throw json({ formError: 'Something went wrong.' }, 500)
    return redirect(`/p/${post.postId}`)
  } catch (e) {
    console.error(e)
    return json({ formError: 'Something went wrong.' })
  }
}
