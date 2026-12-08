# UI shell

The site is a split view: a 64px icon rail, a list pane and a reading pane.
The visual source is the "C · Split view" artboard of the design canvas.

## Tokens

Colors are CSS variables in `app/tailwind.css`, exposed as Tailwind utilities
through `@theme`:

| Utility        | Role                                            |
| -------------- | ----------------------------------------------- |
| `canvas`       | page and reading pane background                |
| `rail`         | icon rail background                            |
| `pane`         | list pane, menus, inputs                        |
| `line`         | 1px borders (also the default border color)     |
| `ink`, `muted` | text, secondary text                            |
| `sel`          | selected row, active tab, hover tint            |
| `accent`       | teal `#0E7C86`, fills                           |
| `link`         | accent as text: `#0E7C86` light, `#3CC7D3` dark |

Type is Geist (`font-sans`) and Geist Mono (`font-mono`, scores), self-hosted
through `@fontsource-variable`. Radii: 8px for fields and rows, 10px for rail
items. The `primary-*` ramp is teal so older pages match the accent.

Components use tokens, not `dark:` classes. The few older pages that still use
`dark:` keep working because the `dark` variant follows the same rule as the tokens.

## Layout and breakpoints

- Root (`app/root.tsx`) renders the rail and an `<Outlet />`. At 1024px and up
  (`lg:`) the page is a fixed-height app and each pane scrolls on its own.
- `app/routes/split.tsx` is a layout route holding the list pane. Its loader returns
  the post list, sorted by `?sort=hot|new|top`. Its children render in the reading
  pane: `/` (a hint) and `/p/:post`. The list pane stays mounted when the child
  changes, so scroll, filter text and the keyboard cursor survive opening a post.
- Below 1024px the panes stack and show one at a time: the list on `/`, the post
  with a back link on `/p/:post`. The rail becomes a top bar.
- Other pages (login, settings, forms) render inside the `Layout` frame beside the rail.
- Tags and Saved rail items are disabled until those pages exist.

## Keyboard map

Active on the list pane, except while typing in a field or inside a menu or dialog.

| Key     | Action                                                                  |
| ------- | ----------------------------------------------------------------------- |
| `j`     | move the list cursor down (focuses the row)                             |
| `k`     | move the cursor up                                                      |
| `Enter` | open the row: a focused row follows its link; with no focus, the cursor row |

The cursor logic is `navReducer` and `keyIntent` in `app/utils/listNav.ts`.

## Theme and density

Both are cookies, written by the `/prefs` resource route and read in the root loader,
so the server renders the right choice on the first byte.

- `doot_theme`: `light` or `dark`. No cookie means follow `prefers-color-scheme`.
  The server sets `class="light"` or `class="dark"` on `<html>`. With neither class,
  a `prefers-color-scheme` media query in `tailwind.css` swaps the token values.
  No script runs, so nothing flashes. The rail button cycles light, dark, system.
- `doot_density`: `compact` or `cards` (adds a one-line body preview). Default `compact`.

The cookies last one year, `Path=/`, `SameSite=Lax`. While a change posts, `usePrefs()`
overlays it on the loader value so the UI flips at once. Parsing and serializing live
in `app/utils/prefs.ts`.

## Components

Interactive parts of the shell use react-aria-components: rail links and buttons,
the density `ToggleButtonGroup`, sort `Tabs`, the account `Menu` and `SearchField`.
A `RouterProvider` in the root makes their `href`s client-side navigations.
Styles use tailwind-variants (`tv`). Comment threads, forms and dialogs still use
Headless UI and the older styling.
