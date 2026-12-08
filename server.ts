// Production server: serves build/client assets and hands everything else to React Router.
import path from 'node:path'
import { createRequestHandler } from 'react-router'

const clientDir = path.resolve('build/client')
// A variable path keeps tsc from resolving a build that exists only after `bun run build`.
const serverBuild = './build/server/index.js'
const handleRequest = createRequestHandler(() => import(serverBuild), 'production')

async function staticResponse(url: URL): Promise<Response | null> {
  const file = path.resolve(clientDir, '.' + decodeURIComponent(url.pathname))
  if (!file.startsWith(clientDir + path.sep)) return null
  const bunFile = Bun.file(file)
  if (!(await bunFile.exists())) return null
  // Vite fingerprints everything under /assets.
  const cache = url.pathname.startsWith('/assets/')
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600'
  return new Response(bunFile, { headers: { 'Cache-Control': cache } })
}

const server = Bun.serve({
  port: Number(Bun.env.PORT ?? 3000),
  async fetch(request) {
    const url = new URL(request.url)
    return (await staticResponse(url)) ?? handleRequest(request)
  },
})

console.log(`listening on ${server.url}`)
