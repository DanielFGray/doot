import { useEffect, useReducer, useRef, useState } from 'react'
import {
  Input,
  SearchField,
  Tab,
  TabList,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
} from 'react-aria-components'
import {
  Link,
  useFetcher,
  useLocation,
  useNavigate,
  useParams,
  useRouteLoaderData,
} from 'react-router'
import { tv } from 'tailwind-variants'
import type { loader as rootLoader } from '~/root'
import { keyIntent, navReducer } from '~/utils/listNav'
import { feedBase, preview, shortAge, sorts, type Sort } from '~/utils/posts'
import type { Density } from '~/utils/prefs'
import type { RankedPost } from '~/types'
import { Icon } from './Icon'
import { usePrefs } from './prefs'
import { SaveButton } from './SaveToggle'
import { useActionToast } from './Toasts'

type ListPost = typeof RankedPost.Type

const segment = tv({
  base: 'flex h-7 items-center justify-center rounded-md px-2.5 font-medium text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent data-[selected]:bg-sel data-[selected]:text-ink',
})

const row = tv({
  base: 'flex w-full gap-3 rounded-lg px-3 text-left text-ink hover:bg-sel/50 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-accent',
  variants: {
    density: { compact: 'py-[9px]', cards: 'py-3.5' },
    current: { true: 'bg-sel hover:bg-sel' },
  },
})

export function PostList({
  posts,
  sort,
  empty = 'No posts yet.',
}: {
  posts: ListPost[]
  /** The sort tabs' selection, or null when the list keeps the server's order. */
  sort: Sort | null
  empty?: string
}) {
  const { density } = usePrefs()
  const signedIn = useRouteLoaderData<typeof rootLoader>('root')?.user != null
  const { post: openId } = useParams()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const base = feedBase(pathname)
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
        // Typing, open menus, dialogs and toasts keep their own keys.
        targetIsEditable: !!target?.closest(
          'input, textarea, select, [contenteditable], [role=menu], [role=dialog], [role=alertdialog]',
        ),
        defaultPrevented: e.defaultPrevented,
      })
      if (intent === 'close') {
        if (openId) {
          e.preventDefault()
          void navigate({ pathname: base || '/', search }, { viewTransition: true })
        }
      } else if (intent === 'open') {
        // With a row focused, Enter already follows its link; only act when nothing has focus.
        const id = visible[nav.cursor]?.postId
        if (id && target === document.body) {
          e.preventDefault()
          void navigate(`${base}/p/${id}${search}`, { viewTransition: !openId })
        }
      } else if (intent) {
        e.preventDefault()
        moved.current = true
        dispatch({ type: intent })
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [visible, nav.cursor, navigate, search, openId, base])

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
          {sort ? (
            <SortTabs sort={sort} pathname={pathname} />
          ) : (
            <h1 className="m-0 px-2.5 text-sm font-semibold text-ink">Saved</h1>
          )}
          <DensityToggle density={density} />
        </div>
      </div>
      <ol className="m-0 list-none p-1.5">
        {visible.map((p, i) => (
          <li key={p.postId}>
            <div
              aria-current={p.postId === openId ? 'page' : undefined}
              className={row({ density, current: p.postId === openId })}
            >
              <VoteButton post={p} />
              <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
                <Link
                  to={`${base}/p/${p.postId}${search}`}
                  // Moving the feed is only for opening a thread; switching posts swaps in place.
                  viewTransition={!openId}
                  ref={el => {
                    if (el) rows.current.set(p.postId, el)
                    else rows.current.delete(p.postId)
                  }}
                  onFocus={() => {
                    if (nav.cursor !== i) dispatch({ type: 'set', cursor: i })
                  }}
                  className="leading-[1.35] font-semibold text-ink no-underline outline-none hover:underline"
                >
                  {p.title}
                </Link>
                {density === 'cards' && p.body && (
                  <span className="leading-normal text-muted">{preview(p.body)}</span>
                )}
                <span className="text-xs text-muted">
                  {p.username} · <span suppressHydrationWarning>{shortAge(p.createdAt, now)}</span>{' '}
                  ·{' '}
                  <Link
                    to={`${base}/p/${p.postId}${search}`}
                    viewTransition={!openId}
                    className="text-muted no-underline hover:text-ink hover:underline"
                  >
                    {p.commentCount} {p.commentCount === 1 ? 'comment' : 'comments'}
                  </Link>
                  {p.tags.length > 0 && ` · ${p.tags.join(', ')}`}
                </span>
              </div>
              {signedIn && <SaveButton postId={p.postId} saved={p.saved} size="row" />}
            </div>
          </li>
        ))}
      </ol>
      {visible.length === 0 && (
        <p className="p-6 text-center text-muted">
          {posts.length === 0 ? empty : 'No posts match.'}
        </p>
      )}
    </>
  )
}

/** Upvote toggle. A failed vote, such as a signed-out one, shows a toast. */
function VoteButton({ post }: { post: ListPost }) {
  const vote = useFetcher()
  useActionToast(vote)
  const upvoted = post.currentUserVoted === 'up'
  return (
    <vote.Form method="post" action="/api/vote" className="contents">
      <input type="hidden" name="id" value={post.postId} />
      <input type="hidden" name="type" value="post" />
      <button
        type="submit"
        name="vote"
        value={upvoted ? 'null' : 'up'}
        aria-pressed={upvoted}
        aria-label={upvoted ? 'Remove upvote' : 'Upvote'}
        className={`flex w-[34px] shrink-0 cursor-pointer flex-col items-center self-start rounded-md border-0 bg-transparent p-0 font-mono text-xs outline-none hover:text-link focus-visible:ring-2 focus-visible:ring-accent ${upvoted ? 'text-link' : 'text-muted'}`}
      >
        <Icon name="up" size={14} strokeWidth={2.5} />
        {post.score}
      </button>
    </vote.Form>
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
