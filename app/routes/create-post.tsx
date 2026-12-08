import { Schema } from 'effect'
import { data, redirect } from 'react-router'
import { Layout } from '~/components/Layout'
import { PostForm } from '~/components/PostForm'
import { readForm } from '~/server/forms.server'
import { Posts } from '~/server/posts.server'
import { requireUser, run } from '~/server/runtime.server'
import { normalizePostTags, validatePost } from '~/utils/validators'
import type { Route } from './+types/create-post'

export function loader({ context, request }: Route.LoaderArgs) {
  requireUser(context, request)
  return null
}

/** The no-JS page; with JavaScript the rail's dialog posts to the same action. */
export default function CreatePostPage({ actionData }: Route.ComponentProps) {
  const fields = actionData && 'fields' in actionData ? actionData.fields : undefined
  return (
    <Layout>
      <div className="mx-auto max-w-xl">
        <h1 className="mt-0 mb-4 text-lg font-semibold">New post</h1>
        <PostForm result={actionData} defaultValues={fields} submitLabel="Post" />
      </div>
    </Layout>
  )
}

const PostFormSchema = Schema.Struct({
  title: Schema.String,
  body: Schema.String,
  tags: Schema.optionalKey(Schema.String),
})

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = await readForm(request, PostFormSchema)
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
