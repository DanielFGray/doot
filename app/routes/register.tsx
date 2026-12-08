import { Effect, Schema } from 'effect'
import { useState } from 'react'
import { Form, data, redirect, useSearchParams } from 'react-router'
import { Layout } from '~/components/Layout'
import { Input, Button } from '~/components/Forms'
import { readForm } from '~/server/forms.server'
import { run, safeRedirectPath } from '~/server/runtime.server'
import { Sessions } from '~/server/sessions.server'
import { Users } from '~/server/users.server'
import { validateUser } from '~/utils/validators'
import type { Route } from './+types/register'

type Fields = { username: string; email: string; password: string }

/** What the action reports back to the form. */
type RegisterResult = {
  readonly formError?: string
  readonly fieldErrors?: Partial<Record<keyof Fields, string>>
  readonly fields?: Fields
}

const reply = (result: RegisterResult, status: number) => data(result, { status })

export default function Register({ actionData }: Route.ComponentProps) {
  const [password, setPassword] = useState(actionData?.fields?.password ?? '')
  const [searchParams] = useSearchParams()
  return (
    <Layout user={null}>
      <Form
        method="post"
        className="mx-auto max-w-xl space-y-8 *:not-first:border-t *:not-first:border-gray-200 rounded-lg bg-gray-100 p-8 dark:*:not-first:border-gray-900 dark:bg-gray-800"
        aria-describedby={actionData?.formError ? 'form-error-message' : undefined}
      >
        <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-50">Register</h3>
        <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-200 sm:pt-5">
          <label
            htmlFor="username-input"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
          >
            Username
          </label>
          <div className="mt-1 sm:col-span-2 sm:mt-0">
            <div className="relative mt-1 rounded-md shadow-xs">
              <Input
                type="text"
                id="username-input"
                name="username"
                required
                defaultValue={actionData?.fields?.username}
                hasError={Boolean(actionData?.fieldErrors?.username)}
              />
            </div>
            {actionData?.fieldErrors?.username && (
              <p className="mt-2 text-sm text-red-600" id="username-error">
                {actionData?.fieldErrors.username}
              </p>
            )}
          </div>
        </div>
        <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-200 sm:pt-5">
          <label
            htmlFor="email-input"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
          >
            Email (optional)
          </label>
          <div className="mt-1 sm:col-span-2 sm:mt-0">
            <div className="relative mt-1 rounded-md shadow-xs">
              <Input
                type="text"
                id="email-input"
                name="email"
                defaultValue={actionData?.fields?.email}
                hasError={Boolean(actionData?.fieldErrors?.email)}
              />
            </div>
            {actionData?.fieldErrors?.email && (
              <p className="mt-2 text-sm text-red-600" id="email-error">
                {actionData?.fieldErrors.email}
              </p>
            )}
          </div>
        </div>
        <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-200 sm:pt-5">
          <label
            htmlFor="password-input"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
          >
            Password
          </label>
          <div className="mt-1 sm:col-span-2 sm:mt-0">
            <div className="relative mt-1">
              <Input
                type="password"
                id="password-input"
                name="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                defaultValue={actionData?.fields?.password}
                hasError={Boolean(actionData?.fieldErrors?.password)}
              />
            </div>
            {actionData?.fieldErrors?.password && (
              <p className="mt-2 text-sm text-red-600" id="password-error">
                {actionData?.fieldErrors.password}
              </p>
            )}
          </div>
        </div>
        <div className="pt-5">
          {actionData?.formError ? (
            <div id="form-error-message">
              <p className="text-red-600" role="alert">
                {actionData?.formError}
              </p>
            </div>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" primary>
              Submit
            </Button>
            <input
              type="hidden"
              name="redirectTo"
              value={searchParams.get('redirectTo') ?? undefined}
            />
          </div>
        </div>
      </Form>
    </Layout>
  )
}

const RegisterForm = Schema.Struct({
  username: Schema.String,
  email: Schema.String,
  password: Schema.String,
  redirectTo: Schema.optionalKey(Schema.String),
})

export async function action({ request, context }: Route.ActionArgs) {
  const form = await readForm(request, RegisterForm)
  if (form._tag === 'None') return reply({ formError: 'Form not submitted correctly.' }, 400)
  const { username, email, password, redirectTo } = form.value

  const fields = { username, email, password }
  const fieldErrors = validateUser(fields)
  if (Object.values(fieldErrors).some(Boolean)) return reply({ fieldErrors, fields }, 400)

  const registered = await run(
    context,
    Effect.gen(function* () {
      const userId = yield* Users.use(users =>
        users.register({ username, password, email: email || null }),
      )
      const { setCookie } = yield* Sessions.use(sessions => sessions.create(userId))
      return setCookie
    }).pipe(Effect.catchTag('UsernameTaken', () => Effect.succeed(null))),
  )
  if (registered === null) {
    return reply({ fields, formError: 'Username or email already exists' }, 409)
  }
  return redirect(safeRedirectPath(redirectTo), { headers: { 'Set-Cookie': registered } })
}
