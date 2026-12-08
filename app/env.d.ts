// The browser build of react-dom/server has no bundled types; it exposes the same API.
declare module 'react-dom/server.browser' {
  const server: typeof import('react-dom/server')
  export default server
}
