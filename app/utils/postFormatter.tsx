import type React from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * Renders a post or comment body from Markdown (GitHub-flavoured: strikethrough, tables, bare
 * URLs). Raw HTML in the source is escaped, and react-markdown drops unsafe link protocols such
 * as `javascript:`, so user content cannot inject markup.
 */
export function formatter(source: string): React.ReactNode {
  return (
    <Markdown remarkPlugins={[remarkGfm]} components={components}>
      {source}
    </Markdown>
  )
}

// Links in user content leave the site in a new tab and pass no opener or referrer.
const components: Components = {
  a: ({ href, title, children }) => (
    <a href={href} title={title} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
}
