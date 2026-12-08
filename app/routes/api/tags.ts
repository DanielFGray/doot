import { Posts } from '~/server/posts.server'
import { run } from '~/server/runtime.server'
import type { Route } from './+types/tags'

/** Tags starting with `?q=` (all tags when absent), most used first. */
export function loader({ request, context }: Route.LoaderArgs) {
  const prefix = new URL(request.url).searchParams.get('q') ?? ''
  return run(
    context,
    Posts.use(posts => posts.searchTags(prefix.trim())),
  )
}
