import { Effect, Schema } from 'effect'
import { data, redirect, useSearchParams } from 'react-router'
import { Layout } from '~/components/Layout'
import { AppForm, Field, SubmitButton, formStyles } from '~/components/form'
import { readForm } from '~/server/forms.server'
import { run, safeRedirectPath } from '~/server/runtime.server'
import { Sessions } from '~/server/sessions.server'
import { Users } from '~/server/users.server'
import { fieldErrorsOf } from '~/utils/formErrors'
import type { Route } from './+types/login'

export default function Login({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams()
  const { card, heading, alert } = formStyles()
  const formError = actionData && 'formError' in actionData ? actionData.formError : undefined
  return (
    <Layout>
      <AppForm
        errors={fieldErrorsOf(actionData)}
        className={card()}
        aria-describedby={formError ? 'form-error-message' : undefined}
      >
        <h1 className={heading()}>Log in</h1>
        <Field label="Username or email" name="username" isRequired autoComplete="username" />
        <Field
          label="Password"
          name="password"
          type="password"
          isRequired
          autoComplete="current-password"
        />
        {formError && (
          <p id="form-error-message" className={alert()} role="alert">
            {formError}
          </p>
        )}
        <input type="hidden" name="redirectTo" value={searchParams.get('redirectTo') ?? ''} />
        <div className="flex justify-end">
          <SubmitButton>Log in</SubmitButton>
        </div>
      </AppForm>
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
        InvalidCredentials: () =>
          Effect.succeed({ fieldErrors: { password: 'Invalid credentials' }, status: 401 }),
        AccountLocked: () =>
          Effect.succeed({
            formError: 'User account locked - too many login attempts. Try again after 5 minutes.',
            status: 400,
          }),
      }),
    ),
  )
  if ('fieldErrors' in login) {
    return data({ fieldErrors: login.fieldErrors }, { status: login.status })
  }
  if ('formError' in login) return data({ formError: login.formError }, { status: login.status })
  return redirect(safeRedirectPath(form.value.redirectTo), {
    headers: { 'Set-Cookie': login.cookie },
  })
}
