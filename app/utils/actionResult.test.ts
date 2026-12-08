import { Option } from 'effect'
import { describe, expect, it } from 'vitest'
import { decodeActionResult, failureResult, invalidRequest, ok } from './actionResult'

describe('decodeActionResult', () => {
  it('accepts ok, with or without a message', () => {
    expect(Option.getOrNull(decodeActionResult({ ok: true }))).toEqual({ ok: true })
    expect(Option.getOrNull(decodeActionResult({ ok: true, message: 'Done' }))).toEqual({
      ok: true,
      message: 'Done',
    })
  })

  it('accepts every result the server can build', () => {
    for (const result of [
      ok(),
      ok('Deleted'),
      invalidRequest,
      failureResult('NotSignedIn'),
      failureResult('PostNotFound'),
      failureResult('CommentNotFound'),
      failureResult('DatabaseError'),
    ]) {
      expect(Option.getOrNull(decodeActionResult(JSON.parse(JSON.stringify(result))))).toEqual(
        result,
      )
    }
  })

  it('rejects data that is not an action result', () => {
    for (const data of [
      undefined,
      null,
      'ok',
      {},
      { deleted: true },
      { ok: false },
      { ok: false, message: 'no code' },
      { ok: false, code: 'bogus', message: 'x' },
    ]) {
      expect(Option.isNone(decodeActionResult(data))).toBe(true)
    }
  })
})
