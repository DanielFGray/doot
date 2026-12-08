import { Fragment } from 'react'
import {
  DotsVerticalIcon,
  BookmarkIcon,
  PencilAltIcon,
  TrashIcon,
  UserAddIcon,
} from '@heroicons/react/solid'
import { Menu, Transition } from '@headlessui/react'
import { clsx } from '~/utils/classNames'

type ListItems = Array<
  Array<{
    id: string
    Icon: (a: any) => React.JSX.Element
    label: React.ReactNode
    action: () => void
    styles?: { iconClassNames?: string }
  }>
>

export function ContentDropdown({
  isOwner,
  save,
  ...actions
}: {
  isOwner: boolean
  /** The viewer's save state and its toggle; omit it for signed-out viewers. */
  save?: { saved: boolean; toggle: () => void }
} & Record<'share' | 'edit' | 'delete', () => void>) {
  const items: ListItems = [
    [
      ...(save
        ? [
            {
              id: 'save',
              Icon: BookmarkIcon,
              label: save.saved ? 'Unsave' : 'Save',
              action: save.toggle,
            },
          ]
        : []),
      { id: 'share', Icon: UserAddIcon, label: 'Share', action: actions.share },
    ],
  ]
  if (isOwner) {
    items.push([
      { id: 'edit', Icon: PencilAltIcon, label: 'Edit', action: actions.edit },
      {
        id: 'delete',
        Icon: TrashIcon,
        label: 'Delete',
        action: actions.delete,
        styles: { iconClassNames: '' },
      },
    ])
  }
  return <Dropdown items={items} />
}

export function Dropdown({ items }: { items: ListItems }) {
  return (
    <Menu as="span" className="relative inline-block text-left">
      <Menu.Button className="flex items-center rounded-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
        <span className="sr-only">Open options</span>
        <DotsVerticalIcon className="h-5 w-5" aria-hidden="true" />
      </Menu.Button>
      <Transition
        as={Fragment}
        enter="transition ease-out duration-100"
        enterFrom="transform opacity-0 scale-90"
        enterTo="transform opacity-100 scale-100"
        leave="transition ease-in duration-75"
        leaveFrom="transform opacity-100 scale-100"
        leaveTo="transform opacity-0 scale-90"
      >
        <Menu.Items className="absolute right-0 z-10 mt-2 w-56 origin-top-right *:not-first:border-t *:not-first:border-gray-100 rounded-md bg-white shadow-sm ring-1 ring-black/5 focus:outline-hidden dark:*:not-first:border-gray-700 dark:bg-gray-800">
          {items.map(group => (
            <div key={group.map(item => item.id).join()} className="py-1">
              {group.map(item => (
                <Menu.Item key={item.id}>
                  {({ active }) => (
                    <button
                      onClick={item.action}
                      className={clsx(
                        active
                          ? 'bg-gray-100 text-gray-900 dark:bg-gray-700 dark:text-gray-50'
                          : 'text-gray-700 dark:text-gray-200',
                        'group flex w-full items-center px-4 py-2 text-sm',
                      )}
                    >
                      <item.Icon
                        aria-hidden="true"
                        className={clsx(
                          'mr-3 h-5 w-5 text-gray-400 dark:group-hover:text-gray-50',
                          item.styles?.iconClassNames,
                        )}
                      />
                      {item.label}
                    </button>
                  )}
                </Menu.Item>
              ))}
            </div>
          ))}
        </Menu.Items>
      </Transition>
    </Menu>
  )
}
