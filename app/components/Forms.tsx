import React, { useState } from 'react'
import { Tab } from '@headlessui/react'
import { ExclamationCircleIcon, AtSymbolIcon, CodeIcon, LinkIcon } from '@heroicons/react/solid'
import { clsx } from '~/utils/classNames'
import { formatter } from '~/utils/postFormatter'

const buttonStyles = {
  xs: 'rounded-sm px-1 text-xs',
  sm: 'rounded-md px-2 py-1 text-sm',
  md: 'rounded-md px-4 py-2',
  lg: 'rounded-lg px-6 py-3 text-lg',
}
export const Button = React.forwardRef(function Button<Ref extends HTMLButtonElement>(
  {
    children,
    className,
    primary = false,
    size = 'md',
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    primary?: boolean
    size?: keyof typeof buttonStyles
  },
  ref: React.Ref<Ref>,
) {
  return (
    <button
      {...props}
      ref={ref}
      className={clsx(
        'inline-flex items-center border border-transparent font-medium shadow-sm focus:outline-hidden focus:ring-2 focus:ring-primary-500 focus:ring-offset-2',
        primary
          ? 'bg-primary-600 text-white hover:bg-primary-700 dark:bg-primary-600 dark:hover:bg-primary-500'
          : 'bg-white/25 text-primary-700 hover:bg-gray-100 dark:bg-gray-700 dark:text-white dark:hover:bg-gray-600',
        buttonStyles[size],
        className,
      )}
    >
      {children}
    </button>
  )
})

export const Input = React.forwardRef(function Input<Ref extends HTMLInputElement>(
  {
    name,
    hasError,
    className,
    ...props
  }: React.InputHTMLAttributes<HTMLInputElement> & {
    name: string
    hasError?: undefined | boolean
  },
  ref: React.Ref<Ref>,
) {
  return (
    <>
      <input
        name={name}
        {...props}
        ref={ref}
        className={clsx(
          hasError
            ? 'border-red-300 text-red-900 placeholder:text-red-300 focus:border-red-500 focus:ring-red-500'
            : 'focus:border-primary-500 focus:ring-primary-500',
          'block w-full rounded-md border-gray-300 bg-white pr-10 text-black shadow-sm focus:outline-hidden dark:border-gray-600 dark:bg-gray-700 dark:text-gray-50 sm:text-sm',
          className,
        )}
        aria-invalid={hasError}
        aria-describedby={hasError ? `${name}-error` : undefined}
      />
      {hasError && (
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
          <ExclamationCircleIcon className="h-5 w-5 text-red-500" aria-hidden="true" />
        </div>
      )}
    </>
  )
})

const noClasses = {}

export const PostInput = ({
  name,
  classes = noClasses,
  ...textareaprops
}: React.InputHTMLAttributes<HTMLTextAreaElement> & {
  name: string
  defaultValue?: string
  classes?: Partial<Record<'textarea' | 'actions', string>>
}) => {
  const [textinput, changeTextinput] = useState(textareaprops.defaultValue || '')
  const ref = React.useRef<HTMLTextAreaElement>(null)
  return (
    <Tab.Group defaultIndex={0}>
      {({ selectedIndex }) => {
        if (selectedIndex === 0) {
          ref.current?.focus()
        }
        return (
          <>
            <Tab.List className="flex items-center gap-2">
              {[{ label: 'Write' }, { label: 'Preview', disabled: !textinput }].map(
                ({ label, ...props }) => (
                  <Tab
                    key={label}
                    {...props}
                    className={({ selected }) =>
                      clsx(
                        selected
                          ? 'text-gray-900 dark:text-gray-50'
                          : 'text-gray-500 outline-primary-500 hover:bg-gray-300 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-gray-50',
                        'rounded-md border border-transparent px-3 py-1.5 text-sm font-medium',
                      )
                    }
                  >
                    {label}
                  </Tab>
                ),
              )}
              {/* These buttons are here simply as examples and don't actually do anything. */}
              {selectedIndex !== 0 ? null : (
                <div className={clsx('ml-auto flex items-center space-x-5', classes.actions)}>
                  <div className="flex items-center">
                    <button
                      type="button"
                      className="-m-2.5 inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                    >
                      <span className="sr-only">Insert link</span>
                      <LinkIcon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex items-center">
                    <button
                      type="button"
                      className="-m-2.5 inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                    >
                      <span className="sr-only">Insert code</span>
                      <CodeIcon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex items-center">
                    <button
                      type="button"
                      className="-m-2.5 inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                    >
                      <span className="sr-only">Mention someone</span>
                      <AtSymbolIcon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </Tab.List>
            <Tab.Panels className="mt-2">
              <Tab.Panel className="-m-0.5 rounded-lg p-0.5">
                <textarea
                  rows={5}
                  ref={ref}
                  {...textareaprops}
                  name={name}
                  className={clsx(
                    'block w-full max-w-none rounded-md border-gray-300 bg-white leading-7 shadow-sm focus:border-primary-500 focus:outline-hidden focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700',
                    classes.textarea,
                  )}
                  value={textinput}
                  onChange={e => changeTextinput(e.target.value)}
                />
              </Tab.Panel>
              <Tab.Panel className="-m-0.5 p-0.5">
                <div className="prose mx-px mt-px max-w-none rounded-sm border-gray-100 px-3 pt-2 pb-12 shadow-sm outline-solid outline-2 outline-primary-500 dark:prose-invert">
                  {formatter(textinput)}
                  <input type="hidden" name={name} value={textinput} />
                </div>
              </Tab.Panel>
            </Tab.Panels>
          </>
        )
      }}
    </Tab.Group>
  )
}

export const SelectMenu = React.forwardRef(function SelectMenu<
  T extends string,
  Ref extends HTMLSelectElement,
>(
  {
    items,
    selected,
    setSelected,
    name,
    id,
    className,
    ...props
  }: {
    name: string
    id?: string
    selected: T
    setSelected: (value: T) => void
    items: Array<{ value: T; label: string }>
  } & React.SelectHTMLAttributes<HTMLSelectElement>,
  ref: React.Ref<Ref>,
) {
  return (
    <select
      name={name}
      id={id}
      ref={ref}
      {...props}
      className={clsx(
        'mt-1 block w-full rounded-md border-gray-300 bg-gray-50 py-2 pl-3 pr-10 text-sm text-gray-900 focus:border-primary-500 focus:outline-hidden focus:ring-primary-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-50',
        className,
      )}
      defaultValue={selected}
      onChange={e => {
        const item = items.find(i => i.value === e.target.value)
        if (item) setSelected(item.value)
      }}
    >
      {items.map(({ label, value }) => (
        <option key={label} value={value}>
          {label}
        </option>
      ))}
    </select>
  )
})

/**
 * @typedef {Object} TestProps
 * @property {string} a - the first string
 * @property {string} [b] - the second string
 */

/**
 *
 * @param {TestProps} props - component props
 * @returns {JSX.Element}
 */

export function Test({ a, b }: { a: string; b?: string }) {
  return (
    <>
      {a} {b}
    </>
  )
}
