import { useEffect, useRef } from 'react'
import {
  Button,
  Link,
  Text,
  UNSTABLE_Toast as Toast,
  UNSTABLE_ToastContent as ToastContent,
  UNSTABLE_ToastQueue as ToastQueue,
  UNSTABLE_ToastRegion as ToastRegion,
} from 'react-aria-components'
import { useLocation } from 'react-router'
import { tv } from 'tailwind-variants'
import { Option } from 'effect'
import { decodeActionResult, type ActionResult } from '~/utils/actionResult'
import { Icon } from './Icon'

type ToastContent = {
  kind: 'success' | 'error'
  title: string
  action?: { label: string; href: string }
}

/** One queue for the whole app: toasts outlive the component that raised them, such as a deleted post's page. */
const queue = new ToastQueue<ToastContent>({ maxVisibleToasts: 3 })

const SUCCESS_MS = 5000
const ERROR_MS = 8000

const toast = tv({
  slots: {
    region:
      'fixed right-4 bottom-4 left-4 z-60 flex flex-col items-end gap-2 outline-none sm:left-auto sm:w-96',
    item: 'toast flex w-full items-start gap-3 rounded-xl border border-line border-l-4 bg-pane p-3 text-sm text-ink shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-accent',
    close:
      'inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent',
  },
  variants: {
    kind: {
      success: { item: 'border-l-accent' },
      error: { item: 'border-l-red-600' },
    },
  },
})

/** The live region that shows queued toasts. Mount once, inside the router provider. */
export function Toasts() {
  const { region, item, close } = toast()
  return (
    <ToastRegion queue={queue} className={region()}>
      {({ toast: t }) => (
        <Toast toast={t} className={item({ kind: t.content.kind })}>
          <ToastContent className="flex min-w-0 flex-1 flex-col gap-1">
            <Text slot="title" className="font-medium">
              {t.content.title}
            </Text>
            {t.content.action && (
              <Link href={t.content.action.href} className="w-fit font-semibold text-link">
                {t.content.action.label}
              </Link>
            )}
          </ToastContent>
          <Button slot="close" aria-label="Dismiss" className={close()}>
            <Icon name="close" size={14} />
          </Button>
        </Toast>
      )}
    </ToastRegion>
  )
}

/**
 * Turn a fetcher's action result into a toast, once per submission. It fires when the action
 * answers, before the loaders revalidate: a deleted comment's row may be gone by then, and
 * its fetcher with it. A success with a
 * message confirms it; a failure says why, and a signed-out failure links to the login
 * page, which returns here afterwards. `onOk` runs after a success.
 */
export function useActionToast(fetcher: { data?: unknown }, onOk?: () => void) {
  const { pathname, search } = useLocation()
  const handled = useRef<unknown>(null)
  const latest = useRef(onOk)
  useEffect(() => {
    latest.current = onOk
  })

  useEffect(() => {
    if (fetcher.data == null || handled.current === fetcher.data) return
    handled.current = fetcher.data
    const result = Option.getOrNull(decodeActionResult(fetcher.data))
    if (!result) return
    const shown = toastFor(result, pathname + search)
    if (shown) queue.add(shown, { timeout: shown.kind === 'error' ? ERROR_MS : SUCCESS_MS })
    if (result.ok) latest.current?.()
  }, [fetcher.data, pathname, search])
}

/** What to show for a result, or null when there is nothing to say. */
function toastFor(result: ActionResult, returnTo: string): ToastContent | null {
  if (result.ok) return result.message ? { kind: 'success', title: result.message } : null
  return {
    kind: 'error',
    title: result.message,
    action:
      result.code === 'signed-out'
        ? { label: 'Log in', href: `/login?${new URLSearchParams({ redirectTo: returnTo })}` }
        : undefined,
  }
}
