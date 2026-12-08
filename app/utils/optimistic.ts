/**
 * The value a control shows while its form posts: the pending form field overrides the
 * loaded value, and the loaded value returns when nothing is pending (idle, or after a
 * failed post whose loaders revalidated).
 */
export function optimistic<T>(
  loaded: T,
  pending: FormDataEntryValue | null | undefined,
  decode: (field: string) => T,
): T {
  return typeof pending === 'string' ? decode(pending) : loaded
}
