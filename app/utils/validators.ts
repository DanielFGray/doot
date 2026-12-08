function validateUserUsername(username: string): string | undefined {
  if (username.length < 3) {
    return 'Usernames must be at least 3 characters long'
  }
  if (username.length > 64) {
    return 'Usernames must be less than 64 characters long'
  }
  return undefined
}

function validateUserPassword(password: string): string | undefined {
  if (typeof password !== 'string' || password.length < 6) {
    return 'Passwords must be at least 6 characters long'
  }
  return undefined
}

/**
 * The same pattern as the `user_emails` check constraint, which is the rule that decides.
 * This copy only gives a quick hint; it must never accept what the constraint refuses.
 * The action maps the constraint's own violation to the same field error.
 */
export const EMAIL_PATTERN = /[^@]+@[^@]+\.[^@]+/

export const EMAIL_TAKEN_MESSAGE = 'That email is in use'

export const INVALID_EMAIL_MESSAGE = 'Please enter a valid email address'

export function validateEmail(email: string): string | undefined {
  if (email !== '' && !EMAIL_PATTERN.test(email)) {
    return INVALID_EMAIL_MESSAGE
  }
  return undefined
}

export function validateUser(fields: { username: string; email: string; password: string }) {
  return {
    username: validateUserUsername(fields.username),
    password: validateUserPassword(fields.password),
    email: validateEmail(fields.email),
  }
}

function validatePostTitle(title: string): string | undefined {
  if (title.length < 1) {
    return 'Title must not not empty'
  }
  if (title.length > 140) {
    return 'Title must be less than 100 characters long'
  }
  return undefined
}

function validatePostBody(body: string): string | undefined {
  if (body.length < 1) {
    return 'Body must not not empty'
  }
  if (body.length > 2000) {
    return 'Body must be less than 2000 characters long'
  }
  return undefined
}

function validatePostTags(tags: string[]): string | undefined {
  if (tags.length > 5 || tags.length < 1) {
    return 'Must have between 1 and 5 tags'
  }
  if (tags.some(tag => tag.length > 64)) {
    return 'Tags must be less than 64 characters long'
  }
  return undefined
}

export function normalizePostTags(tags: string | null | undefined) {
  return Array.from(new Set((tags ?? '').split(/,\s*/).filter(Boolean)))
}

export function validatePost(fields: { title: string; body: string; tags: string[] }) {
  return {
    title: validatePostTitle(fields.title),
    body: validatePostBody(fields.body),
    tags: validatePostTags(fields.tags),
  }
}
