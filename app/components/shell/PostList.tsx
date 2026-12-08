import { useEffect, useReducer, useRef, useState } from 'react'
import {
  Input,
  Link,
  SearchField,
  Tab,
  TabList,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
} from 'react-aria-components'
import { useFetcher, useLocation, useNavigate, useParams } from 'react-router'
import { tv } from 'tailwind-variants'
import { keyIntent, navReducer } from '~/utils/listNav'
import { preview, shortAge, sorts, type Sort } from '~/utils/posts'
import type { Density } from '~/utils/prefs'
import type { RankedPost } from '~/types'
import { Icon } from './Icon'
import { usePrefs } from './prefs'

type ListPost = typeof RankedPost.Type

const segment = tv({
  base: 'flex h-7 items-center justify-center rounded-md px-2.5 font-medium text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent data-[selected]:bg-sel data-[selected]:text-ink',
})

const row = tv({
  base: 'flex w-full gap-3 rounded-lg px-3 text-left text-ink no-underline outline-none hover:bg-sel/50 focus-visible:ring-2 focus-visible:ring-accent',
  variants: {
    density: { compact: 'py-[9px]', cards: 'py-3.5' },
    current: { true: 'bg-sel hover:bg-sel' },
  },
})

export function PostList({ posts, sort }: { posts: ListPost[]; sort: Sort }) {
  const { density } = usePrefs()
  const { post: openId } = useParams()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [now] = useState(() => new Date())
  const visible = filterPosts(posts, query)

  const [nav, dispatch] = useReducer(navReducer, {
    cursor: visible.findIndex(p => p.postId === openId),
    length: visible.length,
  })
  const rows = useRef(new Map<string, HTMLAnchorElement>())

  useEffect(() => dispatch({ type: 'resize', length: visible.length }), [visible.length])

  // Focus follows the cursor so Enter and the screen reader both land on the row.
  const moved = useRef(false)
  useEffect(() => {
    if (!moved.current) return
    const id = visible[nav.cursor]?.postId
    const el = id ? rows.current.get(id) : undefined
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ block: 'nearest' })
  }, [nav.cursor, visible])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null
      const intent = keyIntent({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        // Typing, open menus and dialogs keep their own keys.
        targetIsEditable: !!target?.closest(
          'input, textarea, select, [contenteditable], [role=menu], [role=dialog]',
        ),
      })
      if (intent === 'open') {
        // With a row focused, Enter already follows its link; only act when nothing has focus.
        const id = visible[nav.cursor]?.postId
        if (id && target === document.body) {
          e.preventDefault()
          void navigate(`/p/${id}${search}`)
        }
      } else if (intent) {
        e.preventDefault()
        moved.current = true
        dispatch({ type: intent })
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [visible, nav.cursor, navigate, search])

  return (
    <>
      <div className="flex flex-col gap-3 border-b border-line p-4">
        <SearchField
          aria-label="Search posts"
          value={query}
          onChange={setQuery}
          className="flex h-9 items-center gap-2 rounded-lg border border-line px-2.5 text-muted focus-within:ring-2 focus-within:ring-accent"
        >
          <Icon name="search" size={15} />
          <Input
            placeholder="Filter this list"
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-ink shadow-none outline-none focus:ring-0 placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
        </SearchField>
        <div className="flex items-center justify-between gap-2">
          <SortTabs sort={sort} pathname={pathname} />
          <DensityToggle density={density} />
        </div>
      </div>
      <ol className="m-0 list-none p-1.5">
        {visible.map((p, i) => (
          <li key={p.postId}>
            <Link
              href={`/p/${p.postId}${search}`}
              ref={el => {
                if (el) rows.current.set(p.postId, el)
                else rows.current.delete(p.postId)
              }}
              aria-current={p.postId === openId ? 'page' : undefined}
              onFocus={() => {
                if (nav.cursor !== i) dispatch({ type: 'set', cursor: i })
              }}
              className={row({ density, current: p.postId === openId })}
            >
              <span
                className={`flex w-[34px] shrink-0 flex-col items-center font-mono text-xs ${p.currentUserVoted === 'up' ? 'text-link' : 'text-muted'}`}
              >
                <Icon name="up" size={14} strokeWidth={2.5} />
                {p.score}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
                <span className="leading-[1.35] font-semibold">{p.title}</span>
                {density === 'cards' && p.body && (
                  <span className="leading-normal text-muted">{preview(p.body)}</span>
                )}
                <span className="text-xs text-muted">
                  {p.username} · <span suppressHydrationWarning>{shortAge(p.createdAt, now)}</span>{' '}
                  · {p.commentCount} {p.commentCount === 1 ? 'comment' : 'comments'}
                  {p.tags.length > 0 && ` · ${p.tags.join(', ')}`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {visible.length === 0 && (
        <p className="p-6 text-center text-muted">
          {posts.length === 0 ? 'No posts yet.' : 'No posts match.'}
        </p>
      )}
    </>
  )
}

function filterPosts(posts: ListPost[], query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return posts
  return posts.filter(
    p =>
      p.title.toLowerCase().includes(q) ||
      p.username.toLowerCase().includes(q) ||
      p.tags.some(t => t.toLowerCase().includes(q)),
  )
}

const sortLabels: Record<Sort, string> = { hot: 'Hot', new: 'New', top: 'Top' }

function SortTabs({ sort, pathname }: { sort: Sort; pathname: string }) {
  return (
    <Tabs selectedKey={sort}>
      <TabList aria-label="Sort posts" className="flex gap-0.5">
        {sorts.map(s => (
          <Tab key={s} id={s} href={`${pathname}?sort=${s}`} className={segment()}>
            {sortLabels[s]}
          </Tab>
        ))}
      </TabList>
    </Tabs>
  )
}

function DensityToggle({ density }: { density: Density }) {
  const fetcher = useFetcher()
  return (
    <ToggleButtonGroup
      aria-label="Density"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[density]}
      onSelectionChange={keys => {
        const [next] = keys
        if (next)
          void fetcher.submit({ density: String(next) }, { method: 'post', action: '/prefs' })
      }}
      className="flex gap-0.5"
    >
      <ToggleButton id="compact" aria-label="Compact" className={`${segment()} w-[30px] px-0`}>
        <Icon name="rows" size={15} />
      </ToggleButton>
      <ToggleButton id="cards" aria-label="Cards" className={`${segment()} w-[30px] px-0`}>
        <Icon name="cards" size={15} />
      </ToggleButton>
    </ToggleButtonGroup>
  )
}
