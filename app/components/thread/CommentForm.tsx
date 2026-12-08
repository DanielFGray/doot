import { useEffect, useRef } from 'react'
import { Button, FieldError, Label, Text, TextArea, TextField } from 'react-aria-components'
import { useFetcher } from 'react-router'
import { tv } from 'tailwind-variants'
import { AppForm } from '~/components/form'
import { fieldErrorsOf } from '~/utils/formErrors'

const form = tv({
  slots: {
    field: 'flex flex-col gap-1.5',
    area: 'box-border w-full resize-y rounded-lg border border-line bg-pane px-3 py-2.5 text-ink outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent',
    cancel:
      'h-[34px] rounded-lg border border-line px-3.5 text-ink outline-none hover:bg-sel/60 focus-visible:ring-2 focus-visible:ring-accent',
    submit:
      'h-[34px] rounded-lg bg-accent px-3.5 font-semibold text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-60',
  },
})

type Props = {
  /** Visible to screen readers; also the field's accessible name. */
  label: string
  submitLabel: string
  onDone: () => void
  onCancel?: () => void
} & (
  | { kind: 'create'; postId: string; parentId?: string }
  | { kind: 'edit'; commentId: string; defaultValue: string }
)

/**
 * One form for new top-level comments, replies and edits. It posts to the matching route and
 * calls `onDone` once the action returns a `commentId`; the loader then refreshes the thread.
 */
export function CommentForm(props: Props) {
  const { label, submitLabel, onDone, onCancel } = props
  const fetcher = useFetcher<{
    commentId?: string
    formError?: string
    fieldErrors?: { body?: string }
  }>()
  const { field, area, cancel, submit } = form()
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  const succeeded = fetcher.state === 'idle' && fetcher.data?.commentId != null
  useEffect(() => {
    if (succeeded) done.current()
  }, [succeeded])
  const formError = fetcher.data?.formError
  const saving = fetcher.state !== 'idle'
  return (
    <AppForm
      errors={fieldErrorsOf(fetcher.data)}
      submit={target => void fetcher.submit(target)}
      action={props.kind === 'create' ? '/create-comment' : '/edit-comment'}
      className="flex flex-col gap-2"
    >
      {props.kind === 'create' ? (
        <>
          <input type="hidden" name="postId" value={props.postId} />
          {props.parentId && <input type="hidden" name="parentId" value={props.parentId} />}
        </>
      ) : (
        <input type="hidden" name="id" value={props.commentId} />
      )}
      <TextField
        name="body"
        defaultValue={props.kind === 'edit' ? props.defaultValue : ''}
        className={field()}
      >
        <Label className="sr-only">{label}</Label>
        <TextArea
          rows={3}
          // The form only mounts after the reader asks for it, so it takes focus.
          ref={el => el?.focus()}
          placeholder="Say something nice. Markdown works."
          className={area()}
          onKeyDown={e => {
            if (e.key === 'Escape' && onCancel) onCancel()
          }}
        />
        <Text slot="description" className="sr-only">
          Markdown is supported.
        </Text>
        <FieldError className="text-[13px] text-red-500" />
      </TextField>
      {formError && (
        <p role="alert" className="m-0 text-[13px] text-red-500">
          {formError}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button className={cancel()} onPress={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" isDisabled={saving} className={submit()}>
          {submitLabel}
        </Button>
      </div>
    </AppForm>
  )
}
