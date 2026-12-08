/**
 * Per-field messages from an action result, shaped for react-aria's `Form validationErrors`.
 *
 * Actions report field problems as `{ fieldErrors: { [inputName]: message } }`. Entries without
 * a message are dropped, and anything else (success data, `formError`, undefined) gives `{}`,
 * so the caller can pass `fetcher.data` or `actionData` straight in.
 */
export function fieldErrorsOf(result: unknown): Record<string, string> {
  if (typeof result !== 'object' || result === null || !('fieldErrors' in result)) return {}
  const { fieldErrors } = result
  if (typeof fieldErrors !== 'object' || fieldErrors === null) return {}
  return Object.fromEntries(
    Object.entries(fieldErrors).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== '',
    ),
  )
}
