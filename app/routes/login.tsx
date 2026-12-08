import { Effect, Schema } from 'effect'
import { Form, data, redirect, useSearchParams } from 'react-router'
import { Layout } from '~/components/Layout'
import { Input, Button } from '~/components/Forms'
import { readForm } from '~/server/forms.server'
import { run, safeRedirectPath } from '~/server/runtime.server'
import { Sessions } from '~/server/sessions.server'
import { Users } from '~/server/users.server'
import type { Route } from './+types/login'

export default function Login({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams()
  return (
    <Layout user={null}>
      <Form
        method="post"
        className="mx-auto max-w-xl space-y-8 *:not-first:border-t *:not-first:border-gray-200 rounded-lg bg-gray-100 p-8 dark:*:not-first:border-gray-900 dark:bg-gray-800"
        aria-describedby={actionData?.formError ? 'form-error-message' : undefined}
      >
        <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-50">Log in</h3>
        <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-200 sm:pt-5">
          <label
            htmlFor="username-input"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
          >
            Username or Email
          </label>
          <div className="mt-1 sm:col-span-2 sm:mt-0">
            <div className="relative mt-1 rounded-md">
              <Input
                type="text"
                id="username-input"
                name="username"
                required
              />
            </div>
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
            <div className="relative mt-1 rounded-md">
              <Input
                type="password"
                id="password-input"
                name="password"
                required
              />
            </div>
          </div>
        </div>
        <div className="pt-5">
          <div id="form-error-message">
            {actionData?.formError ? (
              <p className="text-red-600" role="alert">
                {actionData?.formError}
              </p>
            ) : null}
          </div>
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

const LoginForm = Schema.Struct({
  username: Schema.String,
  password: Schema.String,
  redirectTo: Schema.optionalKey(Schema.String),
})

export async function action({ request, context }: Route.ActionArgs) {
  const form = await readForm(request, LoginForm)
  if (form._tag === 'None') {
    return data({ formError: 'Form not submitted correctly.' }, { status: 400 })
  }
  const { username, password } = form.value
  const login = await run(
    context,
    Effect.gen(function* () {
      const userId = yield* Users.use(users => users.login({ username, password }))
      const { setCookie } = yield* Sessions.use(sessions => sessions.create(userId))
      return { cookie: setCookie }
    }).pipe(
      Effect.catchTags({
        InvalidCredentials: () => Effect.succeed({ formError: 'Invalid credentials', status: 401 }),
        AccountLocked: () =>
          Effect.succeed({
            formError: 'User account locked - too many login attempts. Try again after 5 minutes.',
            status: 400,
          }),
      }),
    ),
  )
  if ('formError' in login) return data({ formError: login.formError }, { status: login.status })
  return redirect(safeRedirectPath(form.value.redirectTo), {
    headers: { 'Set-Cookie': login.cookie },
  })
}
