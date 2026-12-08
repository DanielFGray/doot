import { useContext, useEffect, useState, type ReactElement } from 'react'
import {
  Button,
  ComboBox,
  ComboBoxStateContext,
  FieldError,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Tag,
  TagGroup,
  TagList,
  Text,
} from 'react-aria-components'
import { tv } from 'tailwind-variants'

const picker = tv({
  slots: {
    root: 'flex flex-col gap-1.5',
    label: 'text-sm font-medium',
    chips: 'm-0 flex list-none flex-wrap gap-1.5 p-0',
    chip: 'flex cursor-default items-center gap-1 rounded-md bg-sel py-0.5 pr-1 pl-2 text-sm text-ink outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-accent',
    remove:
      'flex size-5 items-center justify-center rounded-sm border-0 bg-transparent p-0 text-muted outline-none hover:text-ink data-[focus-visible]:ring-2 data-[focus-visible]:ring-accent',
    input:
      'box-border w-full rounded-lg border border-line bg-pane px-3 py-2 text-ink outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent data-[invalid]:border-red-500',
    popover:
      'w-(--trigger-width) rounded-lg border border-line bg-pane p-1 text-sm text-ink shadow-lg',
    option:
      'flex cursor-default items-center justify-between rounded-md px-2.5 py-1.5 outline-none data-[focused]:bg-sel',
    count: 'text-muted',
    hint: 'text-[13px] text-muted',
    error: 'text-[13px] text-red-500',
  },
})

const noTags: readonly string[] = []

type TagCount = { tag: string; count: number }

/**
 * Chosen tags as removable chips (Backspace or Delete on a focused chip removes it), and a
 * combo box that adds more: pick a suggested tag from `/api/tags` (the popular ones, then those starting with the typed text), or type a new one and press
 * Enter or comma. The chips submit as one comma-separated `tags` field, which is what the
 * post actions read. `errors` is the form's server field errors; the `tags` entry shows until
 * the tag list changes.
 */
export function TagPicker({
  defaultValue = noTags,
  errors,
}: {
  defaultValue?: readonly string[]
  errors?: Record<string, string>
}) {
  const [tags, setTags] = useState<readonly string[]>(defaultValue)
  const [query, setQuery] = useState('')
  const [dismissedFor, setDismissedFor] = useState<unknown>(null)
  const popular = useTagSuggestions(query)
  const { root, label, chips, chip, remove, input, popover, option, count, hint, error } = picker()
  const serverError = errors?.tags && dismissedFor !== errors ? errors.tags : undefined

  const change = (next: readonly string[]) => {
    setTags(next)
    setDismissedFor(errors)
  }
  const add = (raw: string) => {
    const tag = raw.replaceAll(',', '').trim()
    if (tag && !tags.includes(tag)) change([...tags, tag])
    setQuery('')
  }
  const options = popular.filter(
    ({ tag }) => !tags.includes(tag) && tag.toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <div className={root()}>
      <input type="hidden" name="tags" value={tags.join(',')} />
      <ComboBox
        allowsCustomValue
        items={options}
        inputValue={query}
        onInputChange={setQuery}
        selectedKey={null}
        onSelectionChange={key => {
          if (typeof key === 'string') add(key)
        }}
        isInvalid={serverError != null}
        className={root()}
      >
        <Label className={label()}>Tags</Label>
        <AddOnEnter add={add}>
          <Input placeholder="Add a tag" className={input()} />
        </AddOnEnter>
        <Text slot="description" className={hint()}>
          Up to five. Enter or comma adds a tag.
        </Text>
        <FieldError className={error()}>{serverError}</FieldError>
        <Popover className={popover()}>
          <ListBox items={options} aria-label="Popular tags" className="outline-none">
            {({ tag, count: n }) => (
              <ListBoxItem id={tag} textValue={tag} className={option()}>
                {tag}
                <span className={count()}>{n}</span>
              </ListBoxItem>
            )}
          </ListBox>
        </Popover>
      </ComboBox>
      <TagGroup
        aria-label="Selected tags"
        onRemove={keys => change(tags.filter(t => !keys.has(t)))}
      >
        <TagList
          items={tags.map(id => ({ id }))}
          className={chips()}
          renderEmptyState={() => <span className={hint()}>No tags yet.</span>}
        >
          {({ id }) => (
            <Tag id={id} textValue={id} className={chip()}>
              {id}
              <Button slot="remove" aria-label={`Remove ${id}`} className={remove()}>
                ×
              </Button>
            </Tag>
          )}
        </TagList>
      </TagGroup>
    </div>
  )
}

/**
 * Turns Enter or comma on the combo box input into "add what was typed", unless Enter
 * is choosing the highlighted option. Enter never submits the form from this input.
 */
function AddOnEnter({ add, children }: { add: (value: string) => void; children: ReactElement }) {
  const state = useContext(ComboBoxStateContext)
  return (
    <div
      onKeyDownCapture={e => {
        const value = state?.inputValue ?? ''
        if (e.key === 'Enter' && state?.selectionManager.focusedKey != null && state.isOpen) return
        if ((e.key === 'Enter' || e.key === ',') && e.target instanceof HTMLInputElement) {
          e.preventDefault()
          e.stopPropagation()
          if (value.trim()) add(value)
          state?.close()
        }
      }}
    >
      {children}
    </div>
  )
}

const SUGGESTION_DEBOUNCE_MS = 200

/**
 * Tags from `/api/tags` that start with what the user typed (all popular tags when empty).
 * Waits for a pause in typing, and drops a request that a newer one replaces. Keeps the last
 * answer on screen while the next one loads.
 */
function useTagSuggestions(input: string) {
  const [rows, setRows] = useState<TagCount[]>([])
  const prefix = input.trim()
  useEffect(() => {
    const ctrl = new AbortController()
    const timer = setTimeout(
      () => {
        fetch(`/api/tags?${new URLSearchParams({ q: prefix })}`, { signal: ctrl.signal })
          .then(res => res.json())
          .then((data: unknown) => {
            if (Array.isArray(data)) setRows(data.filter(isTagCount))
          })
          .catch(() => {})
      },
      prefix === '' ? 0 : SUGGESTION_DEBOUNCE_MS,
    )
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [prefix])
  return rows
}

function isTagCount(x: unknown): x is TagCount {
  return (
    typeof x === 'object' &&
    x !== null &&
    'tag' in x &&
    typeof x.tag === 'string' &&
    'count' in x &&
    typeof x.count === 'number'
  )
}
