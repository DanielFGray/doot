import { Form, useActionData, useSearchParams } from '@remix-run/react'
import { type ActionArgs, json } from '@remix-run/node'
import { Layout } from '~/components/Layout'
import { Input, Button } from '~/components/Forms'
import { createUserSession } from '~/legacy/session.server'
import { Users } from '~/legacy/db.server'

export default function Login() {
  const actionData = useActionData<typeof action>()
  const [searchParams] = useSearchParams()
  return (
    <Layout user={null}>
      <Form
        method="post"
        className="mx-auto max-w-xl space-y-8 divide-y divide-gray-200 rounded-lg bg-gray-100 p-8 dark:divide-gray-900 dark:bg-gray-800"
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

export async function action({ request }: ActionArgs) {
  const form = await request.formData()
  const username = form.get('username')
  const password = form.get('password')
  const redirectTo = form.get('redirectTo') || '/'
  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    typeof redirectTo !== 'string'
  ) {
    return json({ formError: 'Form not submitted correctly.' }, 400)
  }

  const fields = { username, password }

  try {
    const user = await Users.login({ username, password })
    if (!user?.userId) return json({ fields, formError: 'Invalid credentials' }, { status: 401 })
    return createUserSession(user.userId, redirectTo)
  } catch (e) {
    if ('code' in e && e.code == 'LOCKD')
      return json(
        {
          fields,
          formError: 'User account locked - too many login attempts. Try again after 5 minutes.',
        },
        400,
      )
    console.error(e)
    throw json(null, 500)
  }
}
