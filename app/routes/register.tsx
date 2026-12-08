import { Effect, Schema } from 'effect'
import { data, redirect, useSearchParams } from 'react-router'
import { Layout } from '~/components/Layout'
import { AppForm, Field, SubmitButton, formStyles } from '~/components/form'
import { readForm } from '~/server/forms.server'
import { run, safeRedirectPath } from '~/server/runtime.server'
import { Sessions } from '~/server/sessions.server'
import { Users } from '~/server/users.server'
import { fieldErrorsOf } from '~/utils/formErrors'
import { EMAIL_TAKEN_MESSAGE, INVALID_EMAIL_MESSAGE, validateUser } from '~/utils/validators'
import type { Route } from './+types/register'

type Fields = { username: string; email: string; password: string }
type EchoedFields = Pick<Fields, 'username' | 'email'>

/** What the action reports back to the form. */
type RegisterResult = {
  readonly formError?: string
  readonly fieldErrors?: Partial<Record<keyof Fields, string>>
  readonly fields?: EchoedFields
}

const reply = (result: RegisterResult, status: number) => data(result, { status })

export default function Register({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams()
  const { card, heading, alert } = formStyles()
  return (
    <Layout>
      <AppForm
        errors={fieldErrorsOf(actionData)}
        className={card()}
        aria-describedby={actionData?.formError ? 'form-error-message' : undefined}
      >
        <h1 className={heading()}>Register</h1>
        <Field
          label="Username"
          name="username"
          isRequired
          autoComplete="username"
          defaultValue={actionData?.fields?.username}
        />
        <Field
          label="Email (optional)"
          name="email"
          autoComplete="email"
          defaultValue={actionData?.fields?.email}
        />
        <Field label="Password" name="password" type="password" autoComplete="new-password" />
        {actionData?.formError && (
          <p id="form-error-message" className={alert()} role="alert">
            {actionData.formError}
          </p>
        )}
        <input type="hidden" name="redirectTo" value={searchParams.get('redirectTo') ?? ''} />
        <div className="flex justify-end">
          <SubmitButton>Register</SubmitButton>
        </div>
      </AppForm>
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

  const fieldErrors = validateUser({ username, email, password })
  // The password is never sent back to the page.
  const fields = { username, email }
  if (Object.values(fieldErrors).some(Boolean)) return reply({ fieldErrors, fields }, 400)

  const registered = await run(
    context,
    Effect.gen(function* () {
      const userId = yield* Users.use(users =>
        users.register({ username, password, email: email || null }),
      )
      const { setCookie } = yield* Sessions.use(sessions => sessions.create(userId))
      return setCookie
    }).pipe(
      Effect.catchTags({
        UsernameTaken: () => Effect.succeed(null),
        InvalidEmail: () => Effect.succeed('invalid-email' as const),
        EmailTaken: () => Effect.succeed('email-taken' as const),
      }),
    ),
  )
  if (registered === 'invalid-email') {
    return reply({ fieldErrors: { email: INVALID_EMAIL_MESSAGE }, fields }, 400)
  }
  if (registered === 'email-taken') {
    return reply({ fieldErrors: { email: EMAIL_TAKEN_MESSAGE }, fields }, 409)
  }
  if (registered === null) {
    return reply({ fieldErrors: { username: 'Username is taken.' }, fields }, 409)
  }
  return redirect(safeRedirectPath(redirectTo), { headers: { 'Set-Cookie': registered } })
}
