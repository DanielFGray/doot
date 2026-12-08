// Pure helpers for presenting the post list.

export const sorts = ['hot', 'new', 'top'] as const
export type Sort = (typeof sorts)[number]

export function parseSort(value: string | null): Sort {
  return sorts.find(s => s === value) ?? 'hot'
}

type Sortable = { popularity: number; score: number; createdAt: Date }

/** `hot` is the server's popularity ranking; `new` and `top` re-sort a copy of it. */
export function sortPosts<T extends Sortable>(posts: readonly T[], sort: Sort): T[] {
  const by: Record<Sort, (a: T, b: T) => number> = {
    hot: (a, b) => b.popularity - a.popularity,
    new: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    top: (a, b) => b.score - a.score,
  }
  return posts.toSorted(by[sort])
}

/** The first `max` characters of a post body as one plain line, for the cards density. */
export function preview(body: string, max = 140): string {
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[`*_>#~]|!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  if (plain.length <= max) return plain
  return plain.slice(0, max).replace(/\s+\S*$/, '') + '…'
}

/** "3h", "5d": the largest whole unit since `then`. */
export function shortAge(then: Date, now: Date): string {
  const s = Math.max(0, Math.floor((now.getTime() - then.getTime()) / 1000))
  const units: Array<[string, number]> = [
    ['y', 31536000],
    ['mo', 2592000],
    ['d', 86400],
    ['h', 3600],
    ['m', 60],
  ]
  for (const [label, size] of units) if (s >= size) return `${Math.floor(s / size)}${label}`
  return 'now'
}

/** True when two URLs differ only in their query string (same path), such as the feed's `?sort=`. */
export function isSearchOnlyChange(from: URL, to: URL): boolean {
  return from.pathname === to.pathname && from.search !== to.search
}

/**
 * The path the feed lives at: '' for the home feed (threads at `/p/:post`) and
 * '/saved' for the saved feed (threads at `/saved/p/:post`).
 */
export function feedBase(pathname: string): '' | '/saved' {
  return pathname === '/saved' || pathname.startsWith('/saved/') ? '/saved' : ''
}
