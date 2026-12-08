import { Posts } from '~/server/posts.server'
import { run } from '~/server/runtime.server'
import type { Route } from './+types/tags'

export function loader({ context }: Route.LoaderArgs) {
  return run(
    context,
    Posts.use(posts => posts.topTags()),
  )
}
