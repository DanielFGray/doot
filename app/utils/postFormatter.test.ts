import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { formatter } from './postFormatter'

const html = (source: string) => renderToStaticMarkup(formatter(source))

describe('formatter', () => {
  // React 19 rejected the elements simple-markdown built, so emphasis and code crashed the page.
  it('renders emphasis and inline code as React 19 elements', () => {
    expect(html('**bold** *em* `code`')).toBe(
      '<p><strong>bold</strong> <em>em</em> <code>code</code></p>',
    )
  })

  it('opens links in a new tab without opener or referrer', () => {
    expect(html('[doot](https://example.com)')).toBe(
      '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer">doot</a></p>',
    )
  })

  it('links bare URLs and renders strikethrough', () => {
    expect(html('~~old~~ https://example.com')).toContain('<del>old</del>')
    expect(html('see https://example.com')).toContain('href="https://example.com"')
  })

  it('escapes raw HTML and drops javascript: links', () => {
    expect(html('<script>alert(1)</script>')).not.toContain('<script>')
    expect(html('[x](javascript:alert(1))')).not.toContain('javascript:')
  })
})
