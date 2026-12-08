import { Option, Schema } from 'effect'

/**
 * Decode a request's form fields against a schema. None when a field is missing
 * or is a file where text is expected.
 */
export async function readForm<S extends Schema.ConstraintDecoder<unknown>>(
  request: Request,
  schema: S,
): Promise<Option.Option<S['Type']>> {
  const form = await request.formData()
  return Schema.decodeUnknownOption(schema)(Object.fromEntries(form))
}
