import { Schema } from 'effect'

// Row and JSON shapes returned by the post queries. Components import these as
// types only, so effect stays out of the client bundle.

const Vote = Schema.NullOr(Schema.Literals(['up', 'down']))

const VotedFields = {
  score: Schema.Int,
  currentUserVoted: Vote,
  /** Whether the viewer saved it; false when signed out. */
  saved: Schema.Boolean,
}

/** What a post card shows. */
export const PostInfo = Schema.Struct({
  ...VotedFields,
  username: Schema.String,
  postId: Schema.String,
  title: Schema.String,
  body: Schema.String,
  tags: Schema.Array(Schema.String),
  commentCount: Schema.Int,
  createdAt: Schema.Date,
  updatedAt: Schema.Date,
})
export type PostInfo = typeof PostInfo.Type

/** A post as listed by ranking queries, which also return its popularity. */
export const RankedPost = Schema.Struct({ ...PostInfo.fields, popularity: Schema.Finite })

/** A post listed under another because they share tags. */
export const RelatedPost = Schema.Struct({
  postId: Schema.String,
  title: Schema.String,
  tags: Schema.Array(Schema.String),
  createdAt: Schema.Date,
})

export interface CommentInfo {
  readonly commentId: string
  readonly postId: string
  readonly body: string
  readonly username: string | null
  readonly score: number
  readonly currentUserVoted: 'up' | 'down' | null
  readonly saved: boolean
  readonly popularity: number
  readonly createdAt: Date
  readonly updatedAt: Date
  readonly children: ReadonlyArray<CommentInfo>
}

interface CommentInfoEncoded extends Omit<CommentInfo, 'createdAt' | 'updatedAt' | 'children'> {
  readonly createdAt: string
  readonly updatedAt: string
  readonly children: ReadonlyArray<CommentInfoEncoded>
}

// Comments come out of the database as a json tree, so dates are ISO strings.
export const CommentInfo: Schema.Codec<CommentInfo, CommentInfoEncoded> = Schema.Struct({
  ...VotedFields,
  username: Schema.NullOr(Schema.String),
  popularity: Schema.Finite,
  commentId: Schema.String,
  postId: Schema.String,
  body: Schema.String,
  createdAt: Schema.DateFromString,
  updatedAt: Schema.DateFromString,
  children: Schema.Array(
    Schema.suspend((): Schema.Codec<CommentInfo, CommentInfoEncoded> => CommentInfo),
  ),
})

export const PostWithComments = Schema.Struct({
  ...PostInfo.fields,
  comments: Schema.Array(CommentInfo),
})
export type PostWithComments = typeof PostWithComments.Type

/** A comment the viewer saved, with the post it belongs to. */
export const SavedComment = Schema.Struct({
  commentId: Schema.String,
  postId: Schema.String,
  postTitle: Schema.String,
  body: Schema.String,
  username: Schema.NullOr(Schema.String),
  createdAt: Schema.Date,
  savedAt: Schema.Date,
})
export type SavedComment = typeof SavedComment.Type
