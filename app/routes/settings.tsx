import { Effect, Schema } from 'effect'
import { Form, data, redirect, useSearchParams } from 'react-router'
import { PlusCircleIcon } from '@heroicons/react/solid'
import { Button, Input } from '~/components/Forms'
import { Layout } from '~/components/Layout'
import { readForm } from '~/server/forms.server'
import { requireSession, run } from '~/server/runtime.server'
import { Users, type ProfilePatch } from '~/server/users.server'
import type { Route } from './+types/settings'

type Fields = Partial<
  Record<'username' | 'avatar' | 'email' | 'oldPassword' | 'newPassword' | 'confirmPassword', string>
>

/** What the action reports back to the form. */
type SettingsResult = {
  readonly formErrors?: ReadonlyArray<string>
  readonly fieldErrors?: Fields
  readonly fields?: Fields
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
  return (
    <Layout user={user}>
      <Form
        method="post"
        className="mx-auto max-w-xl space-y-12 rounded-lg bg-gray-100 py-6 dark:bg-gray-800"
      >
        <AccountSetings user={user} actionData={actionData} />
        <EmailSettings emails={user.emails} actionData={actionData} />
        <SecuritySettings actionData={actionData} />
        <div className="px-8 pt-5">
          {actionData?.messages ? (
            <div id="form-messages">
              {actionData?.messages.map((message, i) => (
                <p className="text-green-700 dark:text-green-600" role="alert" key={i}>
                  {message}
                </p>
              ))}
            </div>
          ) : null}
          {actionData?.formErrors ? (
            <div id="form-error-message">
              {actionData.formErrors.map(e => (
                <p key={e} className="text-red-600" role="alert">
                  {e}
                </p>
              ))}
            </div>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" primary>
              Save Changes
            </Button>
          </div>
        </div>
      </Form>
    </Layout>
  )
}

function AccountSetings({
  actionData,
  user,
}: {
  user: {
    username: string
    avatarUrl: string | null
  }
  actionData: SettingsResult | undefined
}) {
  return (
    <fieldset className="space-y-8 *:not-first:border-t *:not-first:border-gray-300 px-8 dark:*:not-first:border-gray-900">
      <legend>
        <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-50">
          Profile Settings
        </h3>
      </legend>
      <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-300 sm:pt-5">
        <label
          htmlFor="username-input"
          className="block pt-4 text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
        >
          Username
        </label>
        <div className="mt-1 sm:col-span-2 sm:mt-0">
          <div className="relative mt-1">
            <Input
              type="text"
              id="username-input"
              name="username"
              defaultValue={user.username}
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
      <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-300 sm:pt-5">
        <label
          htmlFor="avatar-input"
          className="block pt-4 text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
        >
          Avatar
        </label>
        <div className="mt-1 sm:col-span-2 sm:mt-0">
          <div className="relative mt-1">
            <Input
              type="text"
              id="avatar-input"
              name="avatar"
              defaultValue={user.avatarUrl || ''}
              hasError={Boolean(actionData?.fieldErrors?.avatar)}
            />
          </div>
          {actionData?.fieldErrors?.avatar && (
            <p className="mt-2 text-sm text-red-600" id="avatar-error">
              {actionData?.fieldErrors.avatar}
            </p>
          )}
        </div>
      </div>
    </fieldset>
  )
}

function EmailSettings({
  emails,
  actionData,
}: {
  emails: ReadonlyArray<{ email: string; isVerified: boolean; isPrimary: boolean }>
  actionData: SettingsResult | undefined
}) {
  const [searchParams] = useSearchParams()
  const action = searchParams.get('action')
  return (
    <fieldset className="space-y-8 *:not-first:border-t *:not-first:border-gray-300 px-8 dark:*:not-first:border-gray-900">
      <legend>
        <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-50">
          Account Settings
        </h3>
      </legend>
      {emails.length < 1 ? (
        <div className="pt-8 sm:pt-2">you have no emails</div>
      ) : (
        emails.map((e, i) => (
          <div
            className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-300 sm:pt-5"
            key={e.email}
          >
            <label
              htmlFor="email-input"
              className="block pt-4 text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
            >
              {e.email}
            </label>
            <div className="mt-1 sm:col-span-2 sm:mt-0">
              <div className="relative mt-1">
                <div>primary: {e.isPrimary ? 'yes' : 'no'}</div>
                <div>verified: {e.isVerified ? 'yes' : 'no'}</div>
              </div>
            </div>
          </div>
        ))
      )}
      {action === 'show_add_email' ? (
        <div className="sm:border-t sm:border-gray-300 sm:pt-5">
          <Input type="text" name="new-email" placeholder="new email" />
        </div>
      ) : (
        <div className="pt-8 sm:pt-2">
          <Button
            type="submit"
            name="type"
            value="add_new_email"
            className="flex flex-row items-center gap-1 rounded-md bg-gray-50 text-gray-700 dark:bg-gray-700 dark:text-gray-100"
          >
            <PlusCircleIcon className="h-8 w-8" />
            add new
          </Button>
        </div>
      )}
    </fieldset>
  )
}

function SecuritySettings({ actionData }: { actionData: SettingsResult | undefined }) {
  return (
    <fieldset className="space-y-8 *:not-first:border-t *:not-first:border-gray-300 px-8 dark:*:not-first:border-gray-900">
      <legend>
        <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-50">
          Security Settings
        </h3>
      </legend>
      <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-300 sm:pt-5">
        <label
          htmlFor="old-password-input"
          className="block pt-4 text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
        >
          Old Password
        </label>
        <div className="mt-1 sm:col-span-2 sm:mt-0">
          <div className="relative mt-1">
            <Input
              type="password"
              id="old-password-input"
              name="old-password"
              defaultValue={actionData?.fields?.oldPassword}
              hasError={Boolean(actionData?.fieldErrors?.oldPassword)}
            />
          </div>
          {actionData?.fieldErrors?.oldPassword && (
            <p className="mt-2 text-sm text-red-600" id="old-password-error">
              {actionData?.fieldErrors.oldPassword}
            </p>
          )}
        </div>
      </div>
      <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-300 sm:pt-5">
        <label
          htmlFor="new-password-input"
          className="block pt-4 text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
        >
          New Password
        </label>
        <div className="mt-1 sm:col-span-2 sm:mt-0">
          <div className="relative mt-1">
            <Input
              type="password"
              id="new-password-input"
              name="new-password"
              defaultValue={actionData?.fields?.newPassword}
              hasError={Boolean(actionData?.fieldErrors?.newPassword)}
            />
          </div>
          {actionData?.fieldErrors?.newPassword && (
            <p className="mt-2 text-sm text-red-600" id="new-password-error">
              {actionData?.fieldErrors.newPassword}
            </p>
          )}
        </div>
      </div>
      <div className="sm:grid sm:grid-cols-3 sm:items-start sm:gap-4 sm:border-t sm:border-gray-300 sm:pt-5">
        <label
          htmlFor="password-input"
          className="block pt-4 text-sm font-medium text-gray-700 dark:text-gray-300 sm:mt-px sm:pt-2"
        >
          Confirm Password
        </label>
        <div className="mt-1 sm:col-span-2 sm:mt-0">
          <div className="relative mt-1">
            <Input
              type="password"
              id="confirm-password-input"
              name="confirm-password"
              defaultValue={actionData?.fields?.confirmPassword}
              hasError={Boolean(actionData?.fieldErrors?.confirmPassword)}
            />
          </div>
          {actionData?.fieldErrors?.confirmPassword && (
            <p className="mt-2 text-sm text-red-600" id="confirm-password-error">
              {actionData?.fieldErrors.confirmPassword}
            </p>
          )}
        </div>
      </div>
    </fieldset>
  )
}

// Blank fields arrive as empty strings; the form treats them as "not changed".
const SettingsForm = Schema.Struct({
  type: Schema.optionalKey(Schema.String),
  username: Schema.optionalKey(Schema.String),
  avatar: Schema.optionalKey(Schema.String),
  'old-password': Schema.optionalKey(Schema.String),
  'new-password': Schema.optionalKey(Schema.String),
  'confirm-password': Schema.optionalKey(Schema.String),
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
  const oldPassword = fields['old-password'] || undefined
  const newPassword = fields['new-password'] || undefined
  if (newPassword) {
    if (!oldPassword) {
      return reply({ fieldErrors: { oldPassword: 'Please enter your old password.' } }, 400)
    }
    if (newPassword !== fields['confirm-password']) {
      return reply({ fieldErrors: { confirmPassword: 'Passwords do not match.' } }, 400)
    }
  }

  const patch: ProfilePatch = {
    username: username !== user.username ? username : undefined,
    avatarUrl: avatarUrl !== user.avatarUrl ? avatarUrl : undefined,
    oldPassword: newPassword ? oldPassword : undefined,
    newPassword,
  }
  if (!Object.values(patch).some(Boolean)) return reply({ formErrors: ['Nothing to update.'] })

  return run(
    context,
    Users.use(users => users.updateProfile(user.userId, patch, sessionId)).pipe(
      Effect.map(messages => reply({ messages })),
      Effect.catchTags({
        IncorrectPassword: () =>
          Effect.succeed(reply({ fieldErrors: { oldPassword: 'Incorrect password.' } }, 400)),
        UsernameTaken: () =>
          Effect.succeed(reply({ fieldErrors: { username: 'Username is taken.' } }, 409)),
      }),
    ),
  )
}
