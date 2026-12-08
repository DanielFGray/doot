import { Schema } from 'effect'
import { useState } from 'react'
import { Form, data, redirect } from 'react-router'
import { CreatePostForm } from '~/components/CreatePost'
import { Button } from '~/components/Forms'
import { Layout } from '~/components/Layout'
import { readForm } from '~/server/forms.server'
import { Posts } from '~/server/posts.server'
import { requireUser, run } from '~/server/runtime.server'
import { validatePost, normalizePostTags } from '~/utils/validators'
import type { Route } from './+types/create-post'

type Fields = { title?: string; body?: string; tags?: string }

export function loader({ context, request }: Route.LoaderArgs) {
  return { user: requireUser(context, request) }
}

export default function CreatePostPage({ loaderData: { user }, actionData }: Route.ComponentProps) {
  const [stateErrors, setFieldErrors] = useState<undefined | Fields>(
    actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : undefined,
  )
  const fieldErrors = {
    ...(actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : {}),
    ...stateErrors,
  }
  return (
    <Layout user={user}>
      <Form
        method="post"
        className="mx-auto h-full max-w-7xl px-4 sm:px-6"
        onSubmit={ev => {
          const { title, body, tags } = Object.fromEntries(new FormData(ev.currentTarget))
          if (typeof title !== 'string' || typeof body !== 'string' || typeof tags !== 'string') {
            return
          }
          const tagList = normalizePostTags(tags)
          const errors = validatePost({ title, body, tags: tagList })
          const hasError = Object.values(errors).some(Boolean)
          if (hasError) {
            ev.preventDefault()
            setFieldErrors(errors)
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

const PostForm = Schema.Struct({
  title: Schema.String,
  body: Schema.String,
  tags: Schema.optionalKey(Schema.String),
})

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, PostForm)
  if (form._tag === 'None')
    return data({ formError: 'Form not submitted correctly.' }, { status: 400 })
  const { title, body } = form.value
  const tags = normalizePostTags(form.value.tags)
  const fieldErrors = validatePost({ title, body, tags })
  if (Object.values(fieldErrors).some(Boolean)) {
    return data({ fieldErrors, fields: { title, body, tags } }, { status: 400 })
  }
  const postId = await run(
    context,
    Posts.use(posts => posts.create({ title, body, tags, userId: user.userId })),
  )
  return redirect(`/p/${postId}`)
}
