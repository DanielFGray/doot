import { LoaderArgs } from '@remix-run/node'
import { Tags } from '~/legacy/db.server'

export async function loader({ request }: LoaderArgs) {
  // const url = new URL(request.url);
  // const query = url.searchParams.get("query")
  const tags = await Tags.top()
  return tags
}
