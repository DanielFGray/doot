import { Option, Schema } from 'effect'

/**
 * What every fetcher action under /api returns: the work was done, or it failed in a way
 * the user can be told about. Failures that are bugs or outages of the whole page still
 * throw and reach the route's error boundary.
 */
const ActionResult = Schema.Union([
  Schema.Struct({ ok: Schema.Literal(true), message: Schema.optionalKey(Schema.String) }),
  Schema.Struct({
    ok: Schema.Literal(false),
    code: Schema.Literals(['signed-out', 'not-found', 'unavailable', 'invalid']),
    message: Schema.String,
  }),
])
export type ActionResult = typeof ActionResult.Type

/** Decode what a fetcher holds in `data`; None when it is not an action result. */
export const decodeActionResult: (data: unknown) => Option.Option<ActionResult> =
  Schema.decodeUnknownOption(ActionResult)

export const ok = (message?: string): ActionResult =>
  message === undefined ? { ok: true } : { ok: true, message }

export const invalidRequest: ActionResult = {
  ok: false,
  code: 'invalid',
  message: 'That request was not understood.',
}

/**
 * The user-facing result for an expected failure, chosen by its error tag. Takes the tag
 * and not the error classes so the client bundle never imports server modules.
 */
export function failureResult(tag: keyof typeof failures): ActionResult {
  return failures[tag]
}

const failures = {
  NotSignedIn: {
    ok: false,
    code: 'signed-out',
    message: 'Your session has ended. Log in to continue.',
  },
  PostNotFound: {
    ok: false,
    code: 'not-found',
    message: 'That post was not found, or it is not yours.',
  },
  CommentNotFound: {
    ok: false,
    code: 'not-found',
    message: 'That comment was not found, or it is not yours.',
  },
  DatabaseError: {
    ok: false,
    code: 'unavailable',
    message: 'Something went wrong on our side. Try again.',
  },
} as const satisfies Record<string, ActionResult>
