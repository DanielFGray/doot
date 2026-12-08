import { type RouteConfig, index, route } from '@react-router/dev/routes'

// Unported routes live in app/legacy/routes and are added here as they move over.
export default [
  index('routes/home.tsx'),
  route('p/:post', 'routes/post.tsx'),
] satisfies RouteConfig
