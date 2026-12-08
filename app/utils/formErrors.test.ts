import { describe, expect, it } from 'vitest'
import { fieldErrorsOf } from './formErrors'

describe('fieldErrorsOf', () => {
  it('keeps the message of each failing field', () => {
    expect(fieldErrorsOf({ fieldErrors: { title: 'Too long', body: 'Empty' } })).toEqual({
      title: 'Too long',
      body: 'Empty',
    })
  })

  it('drops fields that passed validation', () => {
    expect(
      fieldErrorsOf({ fieldErrors: { title: undefined, body: '', tags: 'Need one' } }),
    ).toEqual({ tags: 'Need one' })
  })

  it.each([undefined, null, 'oops', { commentId: '1' }, { formError: 'x' }, { fieldErrors: null }])(
    'gives no field errors for %j',
    result => {
      expect(fieldErrorsOf(result)).toEqual({})
    },
  )
})
