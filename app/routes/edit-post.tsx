import { Effect, Schema } from 'effect'
import { useState } from 'react'
import { Form, data, redirect } from 'react-router'
import { CreatePostForm } from '~/components/CreatePost'
import { Button } from '~/components/Forms'
import { Layout } from '~/components/Layout'
import { readForm } from '~/server/forms.server'
import { Posts } from '~/server/posts.server'
import { requireUser, run } from '~/server/runtime.server'
import { validatePost, normalizePostTags } from '~/utils/validators'
import type { Route } from './+types/edit-post'

export async function loader({ request, context }: Route.LoaderArgs) {
  const user = requireUser(context, request)
  const id = new URL(request.url).searchParams.get('id')
  // Someone else's or an unknown post renders as "post not found".
  const post = id
    ? await run(
        context,
        Posts.use(posts => posts.editable(id, user.userId)).pipe(
          Effect.catchTag('PostNotFound', () => Effect.succeed(null)),
        ),
      )
    : null
  return { user, post }
}

export default function EditPostPage({
  loaderData: { user, post },
  actionData,
}: Route.ComponentProps) {
  const [stateErrors, setFieldErrors] = useState(
    actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : undefined,
  )
  const fieldErrors = {
    ...(actionData && 'fieldErrors' in actionData ? actionData.fieldErrors : {}),
    ...stateErrors,
  }
  return (
    <Layout user={user}>
      {!post ? (
        'post not found'
      ) : (
        <Form
          method="post"
          action={`/edit-post?id=${post.postId}`}
          className="mx-auto flex h-full max-w-7xl flex-col *:not-first:border-t *:not-first:border-gray-200 px-4 dark:*:not-first:border-gray-700 sm:px-6"
          onSubmit={ev => {
            const { title, body, tags } = Object.fromEntries(new FormData(ev.currentTarget))
            if (typeof title !== 'string' || typeof body !== 'string' || typeof tags !== 'string')
              return
            const tagList = normalizePostTags(tags)
            const fields = { title, body, tags: tagList }
            const errors = validatePost(fields)
            const hasError = Object.values(errors).some(Boolean)
            if (hasError) {
              ev.preventDefault()
              setFieldErrors(errors)
            }
          }}
        >
          <CreatePostForm defaultValues={post} fieldErrors={fieldErrors} />
          <div className="justify-end gap-2 py-4">
            <Button type="submit" primary>
              Update Post
            </Button>
          </div>
          <input type="hidden" name="id" value={post.postId} />
        </Form>
      )}
    </Layout>
  )
}

const EditPostForm = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  body: Schema.String,
  tags: Schema.String,
})

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, EditPostForm)
  if (form._tag === 'None')
    return data({ formError: 'Form not submitted correctly.' }, { status: 400 })
  const { id, title, body } = form.value
  const tags = normalizePostTags(form.value.tags)
  const fieldErrors = validatePost({ title, body, tags })
  if (Object.values(fieldErrors).some(Boolean)) {
    return data({ fieldErrors, fields: { title, body, tags } }, { status: 400 })
  }
  await run(
    context,
    Posts.use(posts => posts.update({ postId: id, title, body, tags, userId: user.userId })),
  )
  return redirect(`/p/${id}`)
}
