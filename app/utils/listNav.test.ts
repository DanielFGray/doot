import { describe, expect, it } from 'vitest'
import { keyIntent, navReducer } from './listNav'

const key = (k: string, extra = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  targetIsEditable: false,
  ...extra,
})

describe('navReducer', () => {
  it('starts on the first row going down and the last going up', () => {
    expect(navReducer({ cursor: -1, length: 3 }, { type: 'next' }).cursor).toBe(0)
    expect(navReducer({ cursor: -1, length: 3 }, { type: 'prev' }).cursor).toBe(2)
  })

  it('stops at both ends', () => {
    expect(navReducer({ cursor: 2, length: 3 }, { type: 'next' }).cursor).toBe(2)
    expect(navReducer({ cursor: 0, length: 3 }, { type: 'prev' }).cursor).toBe(0)
  })

  it('has no cursor in an empty list', () => {
    expect(navReducer({ cursor: -1, length: 0 }, { type: 'next' }).cursor).toBe(-1)
  })

  it('pulls the cursor back when the list shrinks', () => {
    expect(navReducer({ cursor: 5, length: 6 }, { type: 'resize', length: 2 })).toEqual({
      cursor: 1,
      length: 2,
    })
  })
})

describe('keyIntent', () => {
  it('maps j, k and Enter', () => {
    expect(keyIntent(key('j'))).toBe('next')
    expect(keyIntent(key('k'))).toBe('prev')
    expect(keyIntent(key('Enter'))).toBe('open')
  })

  it('leaves modified keys and typing alone', () => {
    expect(keyIntent(key('j', { metaKey: true }))).toBeNull()
    expect(keyIntent(key('j', { targetIsEditable: true }))).toBeNull()
    expect(keyIntent(key('x'))).toBeNull()
  })
})

describe('keyIntent close', () => {
  it('maps Escape to close', () => {
    expect(keyIntent(key('Escape'))).toBe('close')
  })

  it('leaves Escape to fields, menus and dialogs', () => {
    expect(keyIntent(key('Escape', { targetIsEditable: true }))).toBeNull()
    expect(keyIntent(key('Escape', { defaultPrevented: true }))).toBeNull()
  })
})
