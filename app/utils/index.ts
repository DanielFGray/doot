export function isNotNullish<T>(x: T | null | undefined): x is T {
  return x != null
}

type CommentSort = 'popularity' | 'score' | 'createdAt'

/** Descending order by the chosen key; dates compare by their timestamp. */
export function byCommentSort(sortedBy: CommentSort) {
  const value = (c: { popularity: number; score: number; createdAt: Date }) =>
    sortedBy === 'createdAt' ? c.createdAt.getTime() : c[sortedBy]
  return (a: Parameters<typeof value>[0], b: Parameters<typeof value>[0]) => value(b) - value(a)
}
