import type { ReactNode } from 'react'
import { Button, Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { tv } from 'tailwind-variants'

const dialog = tv({
  slots: {
    overlay: 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4',
    modal: 'w-full max-w-sm rounded-xl border border-line bg-pane p-5 text-ink shadow-xl',
    button:
      'h-9 rounded-lg border border-line px-3.5 font-medium text-ink outline-none hover:bg-sel/60 focus-visible:ring-2 focus-visible:ring-accent',
  },
  variants: {
    danger: { true: {} },
  },
})

const confirmButton = tv({
  base: 'h-9 rounded-lg border-0 px-3.5 font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-ink',
  variants: {
    danger: { true: 'bg-red-600 hover:bg-red-700', false: 'bg-accent hover:opacity-90' },
  },
})

/**
 * Modal yes/no question. Focus starts on Cancel, so Enter never confirms by accident, and
 * returns to the control that opened it when the dialog closes.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  action,
  danger = false,
  confirmed,
  close,
}: {
  open: boolean
  title: string
  children: ReactNode
  action: string
  danger?: boolean
  confirmed: () => void
  close: () => void
}) {
  const { overlay, modal, button } = dialog()
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={o => {
        if (!o) close()
      }}
      isDismissable
      className={overlay()}
    >
      <Modal className={modal()}>
        <Dialog role="alertdialog" className="flex flex-col gap-3 outline-none">
          <Heading slot="title" className="m-0 text-lg font-semibold">
            {title}
          </Heading>
          <p className="m-0 text-sm text-muted">{children}</p>
          <div className="mt-2 flex justify-end gap-2">
            <Button ref={el => el?.focus()} className={button()} onPress={close}>
              Cancel
            </Button>
            <Button
              className={confirmButton({ danger })}
              onPress={() => {
                close()
                confirmed()
              }}
            >
              {action}
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
