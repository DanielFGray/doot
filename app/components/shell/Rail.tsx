import { Button, Link, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components'
import { useFetcher, useLocation } from 'react-router'
import { tv } from 'tailwind-variants'
import type { SessionUser } from '~/server/sessions.server'
import { feedBase } from '~/utils/posts'
import { nextTheme } from '~/utils/prefs'
import { Icon, type iconPaths } from './Icon'
import { NewPostButton } from './NewPostDialog'
import { usePrefs } from './prefs'

const railItem = tv({
  base: 'flex size-11 shrink-0 items-center justify-center rounded-[10px] text-muted outline-none hover:bg-sel/60 hover:text-ink focus-visible:ring-2 focus-visible:ring-accent data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[disabled]:hover:bg-transparent',
  variants: {
    current: { true: 'bg-sel text-ink' },
    outlined: { true: 'border border-line' },
  },
})

const menu = tv({
  slots: {
    popover:
      'min-w-44 rounded-lg border border-line bg-pane p-1 text-sm text-ink shadow-lg outline-none',
    item: 'flex h-8 cursor-default items-center rounded-md px-2.5 outline-none data-[focused]:bg-sel',
  },
})

/** The 64px icon rail; below 1024px it lies flat as a top bar. */
export function Rail({ user }: { user: SessionUser | null }) {
  const { pathname } = useLocation()
  const saved = feedBase(pathname) === '/saved'
  const home = !saved && (pathname === '/' || pathname.startsWith('/p/'))
  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-20 flex shrink-0 flex-row items-center gap-2.5 border-b border-line bg-rail px-3 py-2 lg:h-dvh lg:w-16 lg:flex-col lg:border-r lg:border-b-0 lg:px-0 lg:py-4"
    >
      <Link
        href="/"
        aria-label="doot home"
        className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent font-bold text-white no-underline outline-none focus-visible:ring-2 focus-visible:ring-ink lg:mr-0"
      >
        d
      </Link>
      <RailLink label="Home" icon="home" href="/" current={home} />
      {/* Tags has no page yet; it stays visible so the rail matches the design. */}
      <RailLink label="Tags" icon="tags" disabled />
      <RailLink label="Saved" icon="saved" href="/saved" current={saved} />
      {user ? (
        <NewPostButton className={railItem()} />
      ) : (
        <RailLink label="New post" icon="plus" href="/create-post" />
      )}
      <div className="ml-auto flex flex-row items-center gap-2.5 lg:mt-auto lg:ml-0 lg:flex-col">
        <ThemeToggle />
        <AccountMenu user={user} />
      </div>
    </nav>
  )
}

function RailLink({
  label,
  icon,
  href,
  current,
  disabled,
}: {
  label: string
  icon: keyof typeof iconPaths
  href?: string
  current?: boolean
  disabled?: boolean
}) {
  return (
    <Link
      href={href}
      isDisabled={disabled}
      aria-label={label}
      aria-current={current ? 'page' : undefined}
      className={railItem({ current })}
    >
      <Icon name={icon} />
    </Link>
  )
}

const themeIcons = { light: 'sun', dark: 'moon', system: 'system' } as const

function ThemeToggle() {
  const fetcher = useFetcher()
  const { theme } = usePrefs()
  const next = nextTheme(theme)
  return (
    <Button
      aria-label={`Theme: ${theme ?? 'system'}. Switch to ${next ?? 'system'}`}
      className={railItem({ outlined: true })}
      onPress={() =>
        fetcher.submit({ theme: next ?? 'system' }, { method: 'post', action: '/prefs' })
      }
    >
      <Icon name={themeIcons[theme ?? 'system']} size={18} />
    </Button>
  )
}

function AccountMenu({ user }: { user: SessionUser | null }) {
  const items = user
    ? [
        { name: 'Create post', href: '/create-post' },
        { name: 'Your posts', href: `/search?q=user:${user.username}` },
        { name: 'Settings', href: '/settings' },
        { name: 'Log out', href: '/logout' },
      ]
    : [
        { name: 'Log in', href: '/login' },
        { name: 'Register', href: '/register' },
      ]
  const { popover, item } = menu()
  return (
    <MenuTrigger>
      <Button aria-label={user ? `Account: ${user.username}` : 'Account'} className={railItem()}>
        <Icon name="user" />
      </Button>
      <Popover placement="right bottom" className={popover()}>
        <Menu aria-label="Account" className="outline-none">
          {items.map(i => (
            <MenuItem key={i.name} id={i.name} href={i.href} className={item()}>
              {i.name}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}
