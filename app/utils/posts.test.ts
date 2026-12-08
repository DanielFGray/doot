import { describe, expect, it } from 'vitest'
import { isSearchOnlyChange, parseSort, preview, shortAge, sortPosts } from './posts'

const post = (id: string, popularity: number, score: number, day: number) => ({
  id,
  popularity,
  score,
  createdAt: new Date(2026, 0, day),
})
const posts = [post('a', 3, 1, 1), post('b', 1, 9, 2), post('c', 2, 5, 3)]

describe('sortPosts', () => {
  it('orders each tab', () => {
    expect(sortPosts(posts, 'hot').map(p => p.id)).toEqual(['a', 'c', 'b'])
    expect(sortPosts(posts, 'new').map(p => p.id)).toEqual(['c', 'b', 'a'])
    expect(sortPosts(posts, 'top').map(p => p.id)).toEqual(['b', 'c', 'a'])
  })

  it('does not mutate its input', () => {
    sortPosts(posts, 'new')
    expect(posts[0]?.id).toBe('a')
  })
})

describe('parseSort', () => {
  it('falls back to hot', () => {
    expect(parseSort('new')).toBe('new')
    expect(parseSort('bogus')).toBe('hot')
    expect(parseSort(null)).toBe('hot')
  })
})

describe('preview', () => {
  it('flattens markdown and truncates on a word boundary', () => {
    expect(preview('**bold** and [a link](http://x.test)\n\ntext')).toBe('bold and a link text')
    expect(preview('one two three four', 10)).toBe('one two…')
  })
})

describe('shortAge', () => {
  const now = new Date('2026-01-10T12:00:00Z')
  it('uses the largest whole unit', () => {
    expect(shortAge(new Date('2026-01-10T09:00:00Z'), now)).toBe('3h')
    expect(shortAge(new Date('2026-01-08T12:00:00Z'), now)).toBe('2d')
    expect(shortAge(new Date('2026-01-10T11:59:50Z'), now)).toBe('now')
  })
})

const u = (s: string) => new URL(s, 'http://x.test')

describe('isSearchOnlyChange', () => {
  it('is true when only the query changes', () => {
    expect(isSearchOnlyChange(u('/p/a'), u('/p/a?sort=new'))).toBe(true)
  })
  it('is false for another path or the same URL', () => {
    expect(isSearchOnlyChange(u('/p/a'), u('/p/b?sort=new'))).toBe(false)
    expect(isSearchOnlyChange(u('/p/a?sort=new'), u('/p/a?sort=new'))).toBe(false)
  })
})
