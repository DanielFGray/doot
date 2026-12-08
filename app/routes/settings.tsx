import { Effect, Schema } from 'effect'
import { Button } from 'react-aria-components'
import { data, redirect, useSearchParams } from 'react-router'
import { AppForm, Field, SubmitButton, formStyles } from '~/components/form'
import { Layout } from '~/components/Layout'
import { readForm } from '~/server/forms.server'
import { requireSession, run } from '~/server/runtime.server'
import { Users, type ProfilePatch } from '~/server/users.server'
import { fieldErrorsOf } from '~/utils/formErrors'
import { INVALID_EMAIL_MESSAGE, validateEmail } from '~/utils/validators'
import type { Route } from './+types/settings'

type Fields = Partial<
  Record<
    'username' | 'avatar' | 'newEmail' | 'oldPassword' | 'newPassword' | 'confirmPassword',
    string
  >
>

/** What the action reports back to the form. */
type SettingsResult = {
  readonly formErrors?: ReadonlyArray<string>
  readonly fieldErrors?: Fields
  readonly messages?: ReadonlyArray<string>
}

const reply = (result: SettingsResult, status = 200) => data(result, { status })

export async function loader({ request, context }: Route.LoaderArgs) {
  const { user } = requireSession(context, request)
  const emails = await run(
    context,
    Users.use(users => users.emails(user.userId)),
  )
  return { user: { emails, ...user } }
}

export default function SettingsPage({ loaderData: { user }, actionData }: Route.ComponentProps) {
  const { card, heading, alert, note } = formStyles()
  return (
    <Layout>
      <AppForm errors={fieldErrorsOf(actionData)} className={card()}>
        <h1 className={heading()}>Profile settings</h1>
        <Field label="Username" name="username" defaultValue={user.username} />
        <Field label="Avatar" name="avatar" defaultValue={user.avatarUrl ?? ''} />

        <EmailSettings emails={user.emails} />

        <h2 className={heading()}>Security settings</h2>
        <Field
          label="Old password"
          name="oldPassword"
          type="password"
          autoComplete="current-password"
        />
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
        />
        <Field
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
        />

        {actionData?.messages?.map(message => (
          <output className={note()} key={message}>
            {message}
          </output>
        ))}
        {actionData?.formErrors?.map(e => (
          <p key={e} className={alert()} role="alert">
            {e}
          </p>
        ))}
        <div className="flex justify-end">
          <SubmitButton>Save changes</SubmitButton>
        </div>
      </AppForm>
    </Layout>
  )
}

function EmailSettings({
  emails,
}: {
  emails: ReadonlyArray<{ email: string; isVerified: boolean; isPrimary: boolean }>
}) {
  const [searchParams] = useSearchParams()
  const { heading, hint, quiet } = formStyles()
  return (
    <>
      <h2 className={heading()}>Emails</h2>
      {emails.length < 1 ? (
        <p className={hint()}>You have no emails.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
          {emails.map(e => (
            <li key={e.email}>
              {e.email}
              <span className={hint()}>
                {' '}
                primary: {e.isPrimary ? 'yes' : 'no'}, verified: {e.isVerified ? 'yes' : 'no'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {searchParams.get('action') === 'show_add_email' ? (
        <Field label="New email" name="newEmail" autoComplete="email" />
      ) : (
        <Button type="submit" name="type" value="add_new_email" className={`${quiet()} self-start`}>
          Add an email
        </Button>
      )}
    </>
  )
}

// Blank fields arrive as empty strings; the form treats them as "not changed".
const SettingsForm = Schema.Struct({
  type: Schema.optionalKey(Schema.String),
  username: Schema.optionalKey(Schema.String),
  avatar: Schema.optionalKey(Schema.String),
  newEmail: Schema.optionalKey(Schema.String),
  oldPassword: Schema.optionalKey(Schema.String),
  newPassword: Schema.optionalKey(Schema.String),
  confirmPassword: Schema.optionalKey(Schema.String),
})

export async function action({ request, context }: Route.ActionArgs) {
  const { user, sessionId } = requireSession(context, request)
  const form = await readForm(request, SettingsForm)
  if (form._tag === 'None') {
    return reply({ formErrors: ['Form not submitted correctly.'] }, 400)
  }
  const fields = form.value
  if (fields.type === 'add_new_email') throw redirect('/settings?action=show_add_email')

  const username = fields.username || undefined
  const avatarUrl = fields.avatar || undefined
  const oldPassword = fields.oldPassword || undefined
  const newPassword = fields.newPassword || undefined
  const newEmail = fields.newEmail || undefined
  const emailHint = newEmail !== undefined ? validateEmail(newEmail) : undefined
  if (emailHint) return reply({ fieldErrors: { newEmail: emailHint } }, 400)
  if (newPassword) {
    if (!oldPassword) {
      return reply({ fieldErrors: { oldPassword: 'Please enter your old password.' } }, 400)
    }
    if (newPassword !== fields.confirmPassword) {
      return reply({ fieldErrors: { confirmPassword: 'Passwords do not match.' } }, 400)
    }
  }

  const patch: ProfilePatch = {
    username: username !== user.username ? username : undefined,
    avatarUrl: avatarUrl !== user.avatarUrl ? avatarUrl : undefined,
    oldPassword: newPassword ? oldPassword : undefined,
    newPassword,
    newEmail,
  }
  if (!Object.values(patch).some(Boolean)) return reply({ formErrors: ['Nothing to update.'] })

  return run(
    context,
    Users.use(users => users.updateProfile(user.userId, patch, sessionId)).pipe(
      Effect.map(messages => reply({ messages })),
      Effect.catchTags({
        IncorrectPassword: () =>
          Effect.succeed(reply({ fieldErrors: { oldPassword: 'Incorrect password.' } }, 400)),
        InvalidEmail: () =>
          Effect.succeed(reply({ fieldErrors: { newEmail: INVALID_EMAIL_MESSAGE } }, 400)),
        EmailAlreadyAdded: () =>
          Effect.succeed(
            reply({ fieldErrors: { newEmail: 'You already added this email.' } }, 409),
          ),
        UsernameTaken: () =>
          Effect.succeed(reply({ fieldErrors: { username: 'Username is taken.' } }, 409)),
      }),
    ),
  )
}
