export function isNotNullish<T>(x: T | null | undefined): x is T {
  return x != null
}

type Predicate<T> = (item: T, index: number, array: T[]) => boolean
type PredicatesResult<T, Predicates extends [Predicate<T>, ...Array<Predicate<T>>]> = [
  ...{ [K in keyof Predicates]: Array<T> },
  unmatched: Array<T>,
]

export function partition<T, Predicates extends [Predicate<T>, ...Array<Predicate<T>>]>(
  predicates: Predicates,
  foldable: Array<T>,
): PredicatesResult<T, Predicates> {
  return foldable.reduce((previous, item, index, array) => {
    let i = predicates.findIndex(p => p(item, index, array))
    if (i < 0) i = previous.length - 1
    previous[i].push(item)
    return previous
  }, predicates.map(() => []).concat([[]]) as unknown as PredicatesResult<T, Predicates>)
}

type CommentSort = 'popularity' | 'score' | 'createdAt'

/** Descending order by the chosen key; dates compare by their timestamp. */
export function byCommentSort(sortedBy: CommentSort) {
  const value = (c: { popularity: number; score: number; createdAt: Date }) =>
    sortedBy === 'createdAt' ? c.createdAt.getTime() : c[sortedBy]
  return (a: Parameters<typeof value>[0], b: Parameters<typeof value>[0]) => value(b) - value(a)
}
