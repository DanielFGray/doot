// Keyboard cursor for the post list: j/k move, Enter opens, Escape closes the open thread. The cursor is an
// index into the visible rows; -1 means no row is highlighted yet.

export type NavState = { cursor: number; length: number }
export type NavAction =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'set'; cursor: number }
  | { type: 'resize'; length: number }

export function navReducer(state: NavState, action: NavAction): NavState {
  const { cursor, length } = state
  if (action.type === 'resize') {
    return { cursor: Math.min(cursor, action.length - 1), length: action.length }
  }
  if (length === 0) return { cursor: -1, length }
  if (action.type === 'set') return { cursor: Math.min(action.cursor, length - 1), length }
  if (action.type === 'next') return { cursor: Math.min(cursor + 1, length - 1), length }
  return { cursor: cursor < 0 ? length - 1 : Math.max(cursor - 1, 0), length }
}

export type KeyIntent = 'next' | 'prev' | 'open' | 'close' | null

/** Maps a key press to a list intent. Modified keys and typing in fields are never intercepted. */
export function keyIntent(e: {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  targetIsEditable: boolean
  /** Another handler (a menu, a dialog) already used the key. */
  defaultPrevented?: boolean
}): KeyIntent {
  if (e.ctrlKey || e.metaKey || e.altKey || e.targetIsEditable || e.defaultPrevented) return null
  if (e.key === 'j') return 'next'
  if (e.key === 'k') return 'prev'
  if (e.key === 'Enter') return 'open'
  if (e.key === 'Escape') return 'close'
  return null
}
