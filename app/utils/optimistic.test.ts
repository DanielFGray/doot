import { describe, expect, it } from 'vitest'
import { optimistic } from './optimistic'

const vote = (field: string) => (field === 'up' ? ('up' as const) : null)

describe('optimistic', () => {
  it('shows the loaded value when nothing is pending', () => {
    expect(optimistic<'up' | null>('up', undefined, vote)).toBe('up')
    expect(optimistic<'up' | null>(null, null, vote)).toBe(null)
  })

  it('shows the pending value over the loaded one', () => {
    expect(optimistic<'up' | null>(null, 'up', vote)).toBe('up')
    expect(optimistic<'up' | null>('up', 'null', vote)).toBe(null)
  })

  it('ignores a pending file', () => {
    expect(optimistic(true, new File([], 'a'), f => f === 'true')).toBe(true)
  })
})
