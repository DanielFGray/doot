function validateUserUsername(username: string) {
  if (username.length < 3) {
    return 'Usernames must be at least 3 characters long'
  }
  if (username.length > 64) {
    return 'Usernames must be less than 64 characters long'
  }
}

function validateUserPassword(password: string) {
  if (typeof password !== 'string' || password.length < 6) {
    return 'Passwords must be at least 6 characters long'
  }
}

function validateUserEmail(email: string) {
  if (email.length > 1 && ! email.includes('@')) {
    return 'Please enter a valid email address'
  }
}

export function validateUser(fields: { username: string, email: string, password: string }) {
  return {
    username: validateUserUsername(fields.username),
    password: validateUserPassword(fields.password),
    email: validateUserEmail(fields.email),
  }
}

function validatePostTitle(title: string) {
  if (title.length < 1) {
    return 'Title must not not empty'
  }
  if (title.length > 140) {
    return 'Title must be less than 100 characters long'
  }
}

function validatePostBody(body: string) {
  if (body.length < 1) {
    return 'Body must not not empty'
  }
  if (body.length > 2000) {
    return 'Body must be less than 2000 characters long'
  }
}

function validatePostTags(tags: string[]) {
  if (tags.length > 5 || tags.length < 1) {
    return 'Must have between 1 and 5 tags'
  }
  if (tags.some(tag => tag.length > 64)) {
    return 'Tags must be less than 64 characters long'
  }
}

export function normalizePostTags(tags: string | null | undefined) {
  return Array.from(new Set((tags ?? '').split(/,\s*/).filter(Boolean)))
}

export function validatePost(fields: { title: string, body: string, tags: string[] }) {
  return {
    title: validatePostTitle(fields.title),
    body: validatePostBody(fields.body),
    tags: validatePostTags(fields.tags),
  }
}
