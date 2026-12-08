// Pure helpers for presenting a comment thread.
import { byCommentSort } from '~/utils'

export type CommentSort = 'popularity' | 'score' | 'createdAt'

/** Depth past which replies stop moving right, so deep threads stay readable on a phone. */
export const MAX_INDENT_DEPTH = 6

type TreeNode<T> = T & { readonly children: ReadonlyArray<TreeNode<T>> }

/**
 * Depth-first walk of a comment tree into one list, each level sorted by `sort`.
 * A flat list lets every row set its own indent, which caps at MAX_INDENT_DEPTH.
 */
export function flattenThread<T extends { popularity: number; score: number; createdAt: Date }>(
  comments: ReadonlyArray<TreeNode<T>>,
  sort: CommentSort,
): Array<{ comment: TreeNode<T>; depth: number }> {
  const out: Array<{ comment: TreeNode<T>; depth: number }> = []
  const walk = (level: ReadonlyArray<TreeNode<T>>, depth: number) => {
    for (const comment of level.toSorted(byCommentSort(sort))) {
      out.push({ comment, depth })
      walk(comment.children, depth + 1)
    }
  }
  walk(comments, 0)
  return out
}

/** How many indent steps a comment at `depth` is drawn with. */
export function indentLevel(depth: number): number {
  return Math.min(depth, MAX_INDENT_DEPTH)
}

const weight = (v: 'up' | 'down' | null) => (v === 'up' ? 1 : v === 'down' ? -1 : 0)

/** Score after the viewer's vote changes from `from` to `to`; the server does the same sum. */
export function scoreAfterVote(
  score: number,
  from: 'up' | 'down' | null,
  to: 'up' | 'down' | null,
): number {
  return score - weight(from) + weight(to)
}

/** A comment the author removed while replies remain: the database blanks it to this. */
export const DELETED_BODY = '[deleted]'
export const isDeleted = (c: { body: string; username: string | null }) =>
  c.username === null && c.body === DELETED_BODY
