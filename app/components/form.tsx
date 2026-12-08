import type { ReactNode } from 'react'
import {
  Button,
  FieldError,
  Form,
  Input,
  Label,
  Text,
  TextArea,
  TextField,
  type ButtonProps,
  type FormProps,
} from 'react-aria-components'
import { useSubmit } from 'react-router'
import { tv } from 'tailwind-variants'

export const formStyles = tv({
  slots: {
    card: 'mx-auto flex w-full max-w-xl flex-col gap-5 rounded-xl border border-line bg-pane p-6 text-ink',
    heading: 'm-0 text-lg font-semibold',
    field: 'flex flex-col gap-1.5',
    label: 'text-sm font-medium',
    input:
      'box-border w-full rounded-lg border border-line bg-pane px-3 py-2 text-ink outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent data-[invalid]:border-red-500',
    hint: 'text-[13px] text-muted',
    error: 'text-[13px] text-red-500',
    alert: 'm-0 text-sm text-red-500',
    note: 'm-0 text-sm text-link',
    button:
      'h-9 rounded-lg bg-accent px-4 font-semibold text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-60',
    quiet:
      'h-9 rounded-lg border border-line px-3.5 text-ink outline-none hover:bg-sel/60 focus-visible:ring-2 focus-visible:ring-accent',
  },
})

type SubmitTarget = HTMLFormElement | HTMLButtonElement | HTMLInputElement

/**
 * A react-aria `Form` that submits through React Router, so the page does not reload.
 * `errors` (see `fieldErrorsOf`) show on the field whose `name` matches. Without JavaScript
 * the form still posts natively to its own `action`. `submit` overrides the router submit,
 * for a form that posts through a fetcher.
 */
export function AppForm({
  errors,
  submit,
  ...props
}: Omit<FormProps, 'validationErrors' | 'onSubmit'> & {
  errors?: Record<string, string>
  submit?: (target: SubmitTarget) => void
}) {
  const routerSubmit = useSubmit()
  return (
    <Form
      method="post"
      {...props}
      validationErrors={errors}
      onSubmit={e => {
        e.preventDefault()
        // Passing the pressed button keeps its name and value in the posted data.
        const { nativeEvent } = e
        const submitter = 'submitter' in nativeEvent ? nativeEvent.submitter : null
        const target =
          submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement
            ? submitter
            : e.currentTarget
        if (submit) submit(target)
        else void routerSubmit(target)
      }}
    />
  )
}

/** A labelled text input or textarea. A server error for `name` shows under it, linked by `aria-describedby`. */
export function Field({
  label,
  hint,
  multiline,
  rows = 5,
  type,
  placeholder,
  onTextChange,
  ...props
}: {
  name: string
  label: string
  hint?: string
  multiline?: boolean
  rows?: number
  type?: string
  placeholder?: string
  maxLength?: number
  isRequired?: boolean
  defaultValue?: string
  autoComplete?: string
  onTextChange?: (value: string) => void
}) {
  const { field, label: labelClass, input, hint: hintClass, error } = formStyles()
  return (
    <TextField {...props} type={type} onChange={onTextChange} className={field()}>
      <Label className={labelClass()}>{label}</Label>
      {multiline ? (
        <TextArea
          rows={rows}
          placeholder={placeholder}
          className={`${input()} resize-y leading-6`}
        />
      ) : (
        <Input placeholder={placeholder} className={input()} />
      )}
      {hint && (
        <Text slot="description" className={hintClass()}>
          {hint}
        </Text>
      )}
      <FieldError className={error()} />
    </TextField>
  )
}

export function SubmitButton({
  children,
  ...props
}: Omit<ButtonProps, 'type' | 'className'> & { children: ReactNode }) {
  return (
    <Button {...props} type="submit" className={formStyles().button()}>
      {children}
    </Button>
  )
}
