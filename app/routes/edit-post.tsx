import { Effect, Schema } from 'effect'
import { data, redirect } from 'react-router'
import { Layout } from '~/components/Layout'
import { PostForm } from '~/components/PostForm'
import { readForm } from '~/server/forms.server'
import { Posts } from '~/server/posts.server'
import { requireUser, run } from '~/server/runtime.server'
import { normalizePostTags, validatePost } from '~/utils/validators'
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
  return { post }
}

export default function EditPostPage({ loaderData: { post }, actionData }: Route.ComponentProps) {
  return (
    <Layout>
      {!post ? (
        'post not found'
      ) : (
        <div className="mx-auto max-w-xl">
          <h1 className="mt-0 mb-4 text-lg font-semibold">Edit post</h1>
          <PostForm
            result={actionData}
            defaultValues={{ ...post, tags: normalizePostTags(post.tags) }}
            postId={post.postId}
            action={`/edit-post?id=${post.postId}`}
            submitLabel="Update post"
          />
        </div>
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
