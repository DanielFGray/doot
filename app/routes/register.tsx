import { Form, useActionData, useSearchParams } from '@remix-run/react'
import { type ActionArgs, json } from '@remix-run/node'
import { useState } from 'react'
import { Layout } from '~/components/Layout'
import { Input, Button } from '~/components/Forms'
import { createUserSession } from '~/legacy/session.server'
import { validateUser } from '~/utils/validators'
import { Users } from '~/legacy/db.server'

type ActionData = {
  formError?: string
  fieldErrors?: {
    username: string | undefined
    password: string | undefined
    email: string | undefined
  }
  fields?: {
    username: string
    password: string
    email: string
  }
}

export default function Register() {
  const actionData = useActionData<ActionData>()
  const [password, setPassword] = useState(actionData?.fields?.password ?? '')
  const [searchParams] = useSearchParams()
  return (
    <Layout user={null}>
      <Form
        method="post"
        className="mx-auto max-w-xl space-y-8 divide-y divide-gray-200 rounded-lg bg-gray-100 p-8 dark:divide-gray-900 dark:bg-gray-800"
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
            <div className="relative mt-1 rounded-md shadow-sm">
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
            <div className="relative mt-1 rounded-md shadow-sm">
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

export async function action({ request }: ActionArgs) {
  const form = await request.formData()
  const username = form.get('username')
  const password = form.get('password')
  const email = form.get('email')
  const redirectTo = form.get('redirectTo') || '/'
  if (
    typeof email !== 'string' ||
    typeof username !== 'string' ||
    typeof redirectTo !== 'string' ||
    typeof password !== 'string'
  ) {
    return json({
      formError: 'Form not submitted correctly.',
    })
  }

  const fields = { username, email, password }
  const fieldErrors = validateUser(fields)
  const hasErrors = Object.values(fieldErrors).some(Boolean)
  if (hasErrors) return json({ fieldErrors, fields })

  const user = await Users.register({ username, password, email: email || null })
  if (!user) {
    return json(
      {
        fields,
        formError: 'Username or email already exists',
      },
      409,
    )
  }
  return createUserSession(user, redirectTo)
}
