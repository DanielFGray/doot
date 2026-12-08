import { type RouteConfig, index, layout, route } from '@react-router/dev/routes'

export default [
  layout('routes/split.tsx', [index('routes/home.tsx'), route('p/:post', 'routes/post.tsx')]),
  // The saved feed is the same layout over a different loader. Its routes reuse the
  // home route modules under their own ids.
  route('saved', 'routes/saved.tsx', [
    index('routes/home.tsx', { id: 'saved-index' }),
    route('p/:post', 'routes/post.tsx', { id: 'saved-post' }),
  ]),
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
  route('api/save', 'routes/api/save.ts'),
  route('api/delete-post', 'routes/api/delete-post.ts'),
  route('api/delete-comment', 'routes/api/delete-comment.ts'),
  route('api/tags', 'routes/api/tags.ts'),
] satisfies RouteConfig
