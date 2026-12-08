import { useMemo, useState, type ReactNode } from 'react'
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components'
import { fieldErrorsOf } from '~/utils/formErrors'
import { formatter } from '~/utils/postFormatter'
import { AppForm, Field, SubmitButton, formStyles } from './form'
import { TagPicker } from './TagPicker'

export type PostFormValues = { title: string; body: string; tags: readonly string[] }

/**
 * The one post form: new posts (page and dialog) and edits. `result` is the last action
 * response (`actionData` or `fetcher.data`); its field errors show on the matching field.
 * `submit` posts the form; leave it out to submit through the route's own action.
 */
export function PostForm({
  result,
  defaultValues,
  postId,
  action,
  submitLabel,
  submit,
  busy,
  actions,
}: {
  result?: unknown
  defaultValues?: Partial<PostFormValues>
  /** Set when editing; sent as the `id` field. */
  postId?: string
  action?: string
  submitLabel: string
  submit?: (target: HTMLFormElement | HTMLButtonElement | HTMLInputElement) => void
  busy?: boolean
  /** Extra buttons beside the submit button, such as Cancel. */
  actions?: ReactNode
}) {
  const errors = useMemo(() => fieldErrorsOf(result), [result])
  const formError =
    typeof result === 'object' && result !== null && 'formError' in result
      ? String(result.formError)
      : undefined
  const { alert } = formStyles()
  return (
    <AppForm errors={errors} action={action} submit={submit} className="flex flex-col gap-4">
      {postId && <input type="hidden" name="id" value={postId} />}
      <Field
        label="Title"
        name="title"
        isRequired
        maxLength={140}
        defaultValue={defaultValues?.title}
      />
      <BodyField defaultValue={defaultValues?.body ?? ''} />
      <TagPicker defaultValue={defaultValues?.tags} errors={errors} />
      {formError && (
        <p className={alert()} role="alert">
          {formError}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {actions}
        <SubmitButton isDisabled={busy}>{submitLabel}</SubmitButton>
      </div>
    </AppForm>
  )
}

/** The body textarea with a Markdown preview. The textarea stays mounted so it always submits. */
function BodyField({ defaultValue }: { defaultValue: string }) {
  const [text, setText] = useState(defaultValue)
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const tabClass =
    'cursor-default rounded-md px-3 py-1 text-sm text-muted outline-none data-[disabled]:opacity-40 data-[focus-visible]:ring-2 data-[focus-visible]:ring-accent data-[selected]:bg-sel data-[selected]:text-ink'
  return (
    <Tabs
      selectedKey={tab}
      onSelectionChange={key => setTab(key === 'preview' ? 'preview' : 'write')}
      className="flex flex-col gap-1.5"
    >
      <TabList aria-label="Body mode" className="flex gap-1">
        <Tab id="write" className={tabClass}>
          Write
        </Tab>
        <Tab id="preview" isDisabled={!text} className={tabClass}>
          Preview
        </Tab>
      </TabList>
      <TabPanel id="write" shouldForceMount className="data-[inert]:hidden">
        <Field
          label="Body"
          name="body"
          multiline
          isRequired
          maxLength={2000}
          defaultValue={defaultValue}
          onTextChange={setText}
        />
      </TabPanel>
      <TabPanel id="preview">
        <div className="prose max-w-none rounded-lg border border-line p-3 dark:prose-invert">
          {formatter(text)}
        </div>
      </TabPanel>
    </Tabs>
  )
}
