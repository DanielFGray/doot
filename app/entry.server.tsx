import { isbot } from 'isbot'
import ReactDOMServer from 'react-dom/server.browser'
import type { EntryContext } from 'react-router'
import { ServerRouter } from 'react-router'

// The browser build of react-dom/server provides the web-stream renderer, which Bun runs.
export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) {
  let status = responseStatusCode
  const body = await ReactDOMServer.renderToReadableStream(
    <ServerRouter context={routerContext} url={request.url} />,
    {
      signal: request.signal,
      onError(error) {
        status = 500
        console.error(error)
      },
    },
  )
  // Crawlers get the complete document rather than a stream.
  if (isbot(request.headers.get('user-agent') ?? '')) await body.allReady
  responseHeaders.set('Content-Type', 'text/html')
  return new Response(body, { status, headers: responseHeaders })
}
