import { useState } from 'react'
import { Button, Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { useFetcher, useLocation } from 'react-router'
import { tv } from 'tailwind-variants'
import { PostForm } from '~/components/PostForm'
import { formStyles } from '~/components/form'
import { Icon } from './Icon'

const dialog = tv({
  slots: {
    overlay: 'fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4',
    modal: 'my-8 w-full max-w-xl rounded-xl border border-line bg-pane p-5 text-ink shadow-xl',
  },
})

/**
 * The rail's "New post" button and the dialog it opens over the feed. The form posts to
 * `/create-post` through a fetcher: field errors come back into the dialog, and a created post
 * redirects to `/p/:id`, which closes the dialog (a route change while it is open means the
 * post landed). Escape or Cancel closes it and returns focus to the button.
 */
export function NewPostButton({ className }: { className: string }) {
  // The pathname the dialog was opened on: a route change while it is open closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const fetcher = useFetcher()
  const { pathname } = useLocation()
  const open = openedOn === pathname
  const { reset } = fetcher
  const { overlay, modal } = dialog()
  const { quiet } = formStyles()
  return (
    <DialogTrigger
      isOpen={open}
      onOpenChange={o => {
        setOpenedOn(o ? pathname : null)
        // A reopened dialog starts clean, without the last attempt's errors.
        if (!o) reset()
      }}
    >
      <Button aria-label="New post" className={className}>
        <Icon name="plus" />
      </Button>
      <ModalOverlay isDismissable className={overlay()}>
        <Modal className={modal()}>
          <Dialog aria-label="New post" className="flex flex-col gap-4 outline-none">
            {({ close }) => (
              <>
                <Heading slot="title" className="m-0 text-lg font-semibold">
                  New post
                </Heading>
                <PostForm
                  result={fetcher.data}
                  action="/create-post"
                  submitLabel="Post"
                  submit={target => void fetcher.submit(target)}
                  busy={fetcher.state !== 'idle'}
                  actions={
                    <Button className={quiet()} onPress={close}>
                      Cancel
                    </Button>
                  }
                />
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  )
}
