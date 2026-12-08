import {
  Form,
  useActionData,
  useLoaderData,
  useSearchParams,
} from '@remix-run/react'
import {
  json,
  redirect,
  type ActionArgs,
  type LoaderArgs,
  type SerializeFrom,
} from '@remix-run/node'
import { Button, Input } from '~/components/Forms'
import { Layout } from '~/components/Layout'
import { getUserSession, requireUser } from '~/legacy/session.server'
import { Users } from '~/legacy/db.server'
import { PlusCircleIcon } from '@heroicons/react/solid'

interface Fields {
  username: string
  avatar: string
  email: string
  oldPassword: string
  newPassword: string
  confirmPassword: string
}

type ActionData =
  | undefined
  | Partial<{
    formErrors: Array<string>
    fields: Partial<Fields>
    fieldErrors: Partial<Fields>
    messages: Array<string>
  }>

export async function loader({ request }: LoaderArgs) {
  const user = await requireUser(request, '/login?redirectTo=/settings')

  const emails = await Users.emails(user.userId)
  return json({ user: { emails, ...user } })
}

export default function SettingsPage() {
  const { user } = useLoaderData<typeof loader>()
  const actionData = useActionData<ActionData>()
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
  actionData: ActionData
}) {
  return (
    <fieldset className="space-y-8 divide-y divide-gray-300 px-8 dark:divide-gray-900">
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
  emails: SerializeFrom<typeof loader>['user']['emails']
  actionData: ActionData
}) {
  const [searchParams] = useSearchParams()
  const action = searchParams.get('action')
  return (
    <fieldset className="space-y-8 divide-y divide-gray-300 px-8 dark:divide-gray-900">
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

function SecuritySettings({ actionData }: { actionData: ActionData }) {
  return (
    <fieldset className="space-y-8 divide-y divide-gray-300 px-8 dark:divide-gray-900">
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

export async function action({ request }: ActionArgs) {
  const user = await requireUser(request, '/login?redirectTo=/settings')
  const session = await getUserSession(request)

  const form = await request.formData()

  switch (form.get('type')) {
    case 'add_new_email': {
      throw redirect('/settings?action=show_add_email')
    }
    // case 'set_primary': {
    //   const email = form.get('email')
    //   break
    // }
    // case 'set_verified': {
    //   const email = form.get('email')
    //   break
    // }
  }

  const username = form.get('username') || undefined
  const avatarUrl = form.get('avatar') || undefined
  const newEmail = form.get('new-email') || undefined
  const oldPassword = form.get('old-password') || undefined
  const newPassword = form.get('new-password') || undefined
  const confirmPassword = form.get('confirm-password') || undefined
  if (
    username instanceof File ||
    avatarUrl instanceof File ||
    newEmail instanceof File ||
    oldPassword instanceof File ||
    newPassword instanceof File ||
    confirmPassword instanceof File
  ) {
    throw json({ formErrors: ['Form not submitted correctly.'] })
  }

  if (newPassword) {
    if (!oldPassword) throw json({ fieldErrors: { oldPassword: 'Please enter your old password.' } })
    if (newPassword !== confirmPassword) throw json({ fieldErrors: { confirmPassword: 'Passwords do not match.' } })
  }

  const fields = {
    username: username !== user.username ? username : undefined,
    avatarUrl: avatarUrl !== user.avatarUrl ? avatarUrl : undefined,
    newEmail,
    oldPassword,
    newPassword,
    confirmPassword,
  }
  if (!Object.values(fields).some(Boolean)) return json({ formErrors: ['Nothing to update.'] })
  try {
    const messages = await Users.updateProfile(user.userId, fields, session.id)
    return json({ fields, messages: messages?.result })
  } catch (e) {
    if (e?.code === 'CREDS') throw json({ fieldErrors: { oldPassword: 'Incorrect password.' } })
    throw e
  }
}
