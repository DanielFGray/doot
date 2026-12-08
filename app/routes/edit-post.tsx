import { useState } from 'react'
import {
  Form,
  useLoaderData,
  useActionData,
} from '@remix-run/react'
import {
  json,
  redirect,
  type ActionArgs,
  type LoaderArgs,
} from '@remix-run/node'
import { CreatePostForm } from '~/components/CreatePost'
import { Button } from '~/components/Forms'
import { Layout } from '~/components/Layout'
import { Posts } from '~/legacy/db.server'
import { requireUser } from '~/legacy/session.server'
import { validatePost, normalizePostTags } from '~/utils/validators'

export async function loader({ request }: LoaderArgs) {
  const user = await requireUser(request, '/login?redirectTo=/')
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (typeof id !== 'string') throw json({ user })
  const post = await Posts.rawData(id, user)
  return json({ user, post })
}

export default function CreatePostPage() {
  const { user, post } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const [stateErrors, setFieldErrors] = useState(actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : undefined)
  const fieldErrors = { ...(actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : {}), ...stateErrors }
  return (
    <Layout user={user}>
      {!post ? (
        'post not found'
      ) : (
        <Form
          method="post"
          action={`/edit-post?id=${post.postId}`}
          className="mx-auto flex h-full max-w-7xl flex-col divide-y divide-gray-200 divide-gray-200 px-4 dark:divide-gray-700 sm:px-6"
          onSubmit={ev => {
            const { title, body, tags } = Object.fromEntries(new FormData(ev.currentTarget))
            if (typeof title !== 'string' || typeof body !== 'string' || typeof tags !== 'string')
              throw json({ formError: 'Form not submitted correctly.' })
            const tagList = normalizePostTags(tags)
            const fields = { title, body, tags: tagList }
            const fieldErrors = validatePost(fields)
            const hasError = Object.values(fieldErrors).some(Boolean)
            if (hasError) {
              ev.preventDefault()
              setFieldErrors(fieldErrors)
            }
          }}
        >
          <CreatePostForm defaultValues={post} fieldErrors={fieldErrors} />
          <div className="justify-end gap-2 py-4">
            <Button type="submit" primary>
              Update Post
            </Button>
          </div>
          <input type="hidden" name="id" value={post?.postId} />
        </Form>
      )}
    </Layout>
  )
}

export async function action({ request }: ActionArgs) {
  const form = await request.formData()
  const id = form.get('id')
  const title = form.get('title')
  const body = form.get('body')
  const tags = form.get('tags')
  if (
    typeof id !== 'string' ||
    typeof title !== 'string' ||
    typeof body !== 'string' ||
    typeof tags !== 'string'
  ) {
    return json({ formError: 'Form not submitted correctly.' })
  }
  const user = await requireUser(request, `/edit-post?id=${id}`)
  const tagList = normalizePostTags(tags)

  const fields = { title, body, tags: tagList }
  const fieldErrors = validatePost(fields)
  const hasError = Object.values(fieldErrors).some(Boolean)
  if (hasError) return json({ fieldErrors, fields })

  try {
    await Posts.update({ postId: id, title, body, tags: tagList, userId: user.userId })
    return redirect(`/p/${id}`)
  } catch (e) {
    console.log(e)
    throw json({ formError: 'Something went wrong.' }, 400)
  }
}
