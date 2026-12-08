import { ToggleButton } from 'react-aria-components'
import { useFetcher } from 'react-router'
import { tv } from 'tailwind-variants'
import { optimistic } from '~/utils/optimistic'
import { Icon } from './Icon'
import { useActionToast } from './Toasts'

type Target = { type: 'post' | 'comment'; id: string }

/**
 * Save state with an optimistic flip: while a toggle is posting, the value it asked
 * for replaces the loaded one, so the control changes at once and settles when the
 * loaders revalidate.
 */
export function useSave({ type, id }: Target, saved: boolean) {
  const fetcher = useFetcher()
  useActionToast(fetcher)
  const current = optimistic(saved, fetcher.formData?.get('saved'), field => field === 'true')
  const toggle = () =>
    void fetcher.submit(
      { id, type, saved: String(!current) },
      { method: 'post', action: '/api/save' },
    )
  return { saved: current, toggle }
}

const button = tv({
  base: 'inline-flex cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent data-[selected]:text-link',
  variants: {
    size: {
      row: 'size-7 shrink-0 justify-center self-start p-0',
      article:
        'h-9 rounded-lg border border-solid border-line px-3.5 text-ink hover:bg-sel/50 data-[selected]:font-semibold',
    },
  },
})

/**
 * Save toggle for a post. `row` is an icon in a feed row; `article` is a labelled
 * button in the reading pane's action row. Render it only for signed-in users.
 */
export function SaveButton({
  postId,
  saved,
  size,
}: {
  postId: string
  saved: boolean
  size: 'row' | 'article'
}) {
  const save = useSave({ type: 'post', id: postId }, saved)
  const label = save.saved ? 'Saved' : 'Save'
  return (
    <ToggleButton
      isSelected={save.saved}
      onChange={save.toggle}
      aria-label={size === 'row' ? label : undefined}
      className={button({ size })}
    >
      <Icon name="saved" size={size === 'row' ? 15 : 16} fill={save.saved} />
      {size === 'article' && label}
    </ToggleButton>
  )
}
