import { describe, expect, it } from 'vitest'
import { MAX_INDENT_DEPTH, flattenThread, indentLevel, isDeleted, scoreAfterVote } from './comments'

type C = {
  id: string
  popularity: number
  score: number
  createdAt: Date
  children: C[]
}
const c = (id: string, score: number, children: C[] = [], day = 1): C => ({
  id,
  popularity: score,
  score,
  createdAt: new Date(2026, 0, day),
  children,
})

describe('flattenThread', () => {
  const tree = [c('a', 1, [c('a1', 2), c('a2', 9, [c('a2x', 1)])]), c('b', 5)]

  it('walks depth first and sorts every level', () => {
    const rows = flattenThread(tree, 'score')
    expect(rows.map(r => [r.comment.id, r.depth])).toEqual([
      ['b', 0],
      ['a', 0],
      ['a2', 1],
      ['a2x', 2],
      ['a1', 1],
    ])
  })

  it('sorts by date when asked', () => {
    const rows = flattenThread([c('old', 9, [], 1), c('new', 1, [], 5)], 'createdAt')
    expect(rows.map(r => r.comment.id)).toEqual(['new', 'old'])
  })

  it('returns nothing for an empty thread', () => {
    expect(flattenThread([], 'score')).toEqual([])
  })
})

describe('indentLevel', () => {
  it('grows with depth and stops at the cap', () => {
    expect(indentLevel(0)).toBe(0)
    expect(indentLevel(3)).toBe(3)
    expect(indentLevel(40)).toBe(MAX_INDENT_DEPTH)
  })
})

describe('scoreAfterVote', () => {
  it('adds, removes and flips', () => {
    expect(scoreAfterVote(5, null, 'up')).toBe(6)
    expect(scoreAfterVote(5, 'up', null)).toBe(4)
    expect(scoreAfterVote(5, 'down', 'up')).toBe(7)
  })
})

describe('isDeleted', () => {
  it('needs the blank body and no author', () => {
    expect(isDeleted({ body: '[deleted]', username: null })).toBe(true)
    expect(isDeleted({ body: '[deleted]', username: 'bob' })).toBe(false)
    expect(isDeleted({ body: 'hi', username: null })).toBe(false)
  })
})
