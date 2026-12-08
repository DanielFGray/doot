import { Combobox } from '@headlessui/react'
import { useEffect, useState } from 'react'
import { clsx } from '~/utils/classNames'

export function TagPicker({ defaultValue }: { defaultValue?: string }) {
  const [query, setQuery] = useState(defaultValue ?? '')
  const [selection, setSelection] = useState<string[]>(defaultValue?.split(',') ?? [])
  const [values, setValues] = useState<Array<{ tag: string; count: number }>>([])
  useEffect(() => {
    if (query) {
      void fetch(`/api/tags?query=${query}`)
        .then(res => res.json())
        .then((rows: unknown) => {
          if (Array.isArray(rows)) setValues(rows.filter(isTagCount))
        })
    }
  }, [query])
  return (
    <Combobox
      value={selection}
      onChange={(tags: string[]) => setSelection(tags)}
      name="tags"
      multiple
    >
      <Combobox.Label className="block text-sm font-medium leading-5 text-gray-900 dark:text-gray-300">
        Tags
      </Combobox.Label>

      <div className="relative">
        <span className="inline-block w-full rounded-md shadow-xs">
          <div className="relative w-full cursor-default rounded-md border border-gray-300 bg-white py-2 pl-2 pr-10 text-left focus-within:border-primary-700 focus-within:outline-hidden focus-within:ring-1 focus-within:ring-primary-700 dark:border-gray-700 dark:bg-gray-800 sm:text-sm sm:leading-5">
            <span className="block flex flex-wrap gap-2">
              {selection?.map(tag => (
                <span
                  key={tag}
                  className="flex items-center gap-1 rounded-sm bg-primary-50 px-2 py-0.5 dark:bg-primary-700"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${tag}`}
                    className="flex"
                    onClick={e => {
                      e.stopPropagation()
                      e.preventDefault()
                      setSelection(existing => existing?.filter(p => p !== tag))
                    }}
                  >
                    <svg
                      className="h-4 w-4 hover:text-primary-900"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </span>
              ))}
              <Combobox.Input
                onChange={event => setQuery(event.target.value)}
                className="w-full border-none bg-white p-0 focus:ring-0 dark:bg-gray-800"
                placeholder="Search..."
              />
            </span>
            <Combobox.Button className="absolute inset-y-0 right-0 flex items-center pr-2">
              <svg
                className="h-5 w-5 text-gray-400"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
              >
                <path
                  d="M7 7l3-3 3 3m0 6l-3 3-3-3"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Combobox.Button>
          </div>
        </span>

        <div className="mt-1 w-full rounded-md bg-white shadow-sm dark:bg-gray-800">
          <Combobox.Options className="max-h-60 overflow-auto rounded-md py-1 text-base leading-6 focus:outline-hidden sm:text-sm sm:leading-5">
            {values
              .filter(({ tag }) => tag?.includes(query))
              .map(({ tag, count }) => (
                <Combobox.Option
                  key={tag}
                  value={tag}
                  className={({ active }) =>
                    clsx(
                      'relative cursor-default select-none py-2 pl-3 pr-9 focus:outline-hidden',
                      active ? 'bg-primary-600 text-white' : 'text-gray-900 dark:text-gray-300',
                    )
                  }
                >
                  {({ active, selected }) => (
                    <>
                      <span
                        className={clsx(
                          'block truncate',
                          selected ? 'font-semibold' : 'font-normal',
                        )}
                      >
                        {tag}
                        {count && (
                          <>
                            {' '}
                            {count} post{count === 1 ? '' : 's'}
                          </>
                        )}
                      </span>
                      {selected && (
                        <span
                          className={clsx(
                            'absolute inset-y-0 right-0 flex items-center pr-4',
                            active ? 'text-white' : 'text-primary-600',
                          )}
                        >
                          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path
                              fillRule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </span>
                      )}
                    </>
                  )}
                </Combobox.Option>
              ))}
          </Combobox.Options>
        </div>
      </div>
    </Combobox>
  )
}

function isTagCount(x: unknown): x is { tag: string; count: number } {
  return (
    typeof x === 'object' &&
    x !== null &&
    'tag' in x &&
    typeof x.tag === 'string' &&
    'count' in x &&
    typeof x.count === 'number'
  )
}
