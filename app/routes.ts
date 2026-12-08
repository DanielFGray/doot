import { type RouteConfig, index, layout, route } from '@react-router/dev/routes'

export default [
  layout('routes/split.tsx', [index('routes/home.tsx'), route('p/:post', 'routes/post.tsx')]),
  route('login', 'routes/login.tsx'),
  route('prefs', 'routes/prefs.ts'),
  route('logout', 'routes/logout.tsx'),
  route('register', 'routes/register.tsx'),
  route('settings', 'routes/settings.tsx'),
  route('create-post', 'routes/create-post.tsx'),
  route('edit-post', 'routes/edit-post.tsx'),
  route('create-comment', 'routes/create-comment.tsx'),
  route('edit-comment', 'routes/edit-comment.tsx'),
  route('api/vote', 'routes/api/vote.ts'),
  route('api/delete-post', 'routes/api/delete-post.ts'),
  route('api/delete-comment', 'routes/api/delete-comment.ts'),
  route('api/tags', 'routes/api/tags.ts'),
] satisfies RouteConfig
