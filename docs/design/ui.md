# UI shell

The site is one feed column beside a 64px icon rail. Opening a post moves the
feed to the left edge and the thread fills the right. The visual source is the
"C2" board of the design canvas.

## Tokens

Colors are CSS variables in `app/tailwind.css`, exposed as Tailwind utilities
through `@theme`:

| Utility        | Role                                            |
| -------------- | ----------------------------------------------- |
| `canvas`       | page and thread background                      |
| `rail`         | icon rail background                            |
| `pane`         | feed column, menus, inputs                      |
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
  (`lg:`) the page is a fixed-height app and the feed and thread scroll on their own.
- `app/routes/split.tsx` is a layout route holding the feed. Its loader returns the
  post list, sorted by `?sort=hot|new|top`. Its children render the thread:
  `/` renders nothing and `/p/:post` renders the post. The layout itself is the
  `Split` component (`components/shell/Split.tsx`).
- `/saved` is a second layout route (`routes/saved.tsx`) over the same `Split` and
  `PostList`. Its loader needs a login (signed out, it redirects to `/login`) and returns
  the viewer's saved posts, newest save first, and saved comments. Its children reuse the
  home route modules under their own ids: `/saved` renders nothing and `/saved/p/:post`
  renders the post. The feed behaves as on `/`: centred alone, left edge with a thread
  open, same view transitions, density and keyboard map. The sort tabs are replaced by a
  "Saved" heading, because the order is the save order. Saved comments are listed in a
  section under the posts, each linking to its thread. Closing a thread, the "Feed" link
  and the row links keep the `/saved` prefix (`feedBase` in `utils/posts.ts`).
- There is one feed rendering: 520px wide at 1024px and up, with the search field,
  sort tabs and density switch at its top. On `/` it sits in the centre with empty
  sides. On `/p/:post` it sits at the left edge and the thread takes the rest.
  Width is the same in both places, so the move never reflows the feed.
- The feed section is always the first child of the layout, so it stays mounted
  across `/` and `/p/:post`. Scroll, filter text and the keyboard cursor survive.
- Below 1024px the feed is full width and always rendered. The thread is a fixed
  full-screen layer that slides in from the right. Because the page itself scrolls
  there, `ScrollRestoration` uses one key for `/` and `/p/:post` so the feed's
  scroll comes back when the thread closes.
- Other pages (login, settings, forms) render inside the `Layout` frame beside the rail.
- The Tags rail item is disabled until its page exists.

## Motion

Opening a thread from `/` and closing it back to `/` run as view transitions,
through React Router's `viewTransition` on the row links, the "← Feed" link and
`navigate(..., { viewTransition: true })`. This includes browser Back. The feed has
`view-transition-name: feed` and the thread has `thread`; the CSS is at the end of
`app/tailwind.css`.

- `feed`: the group moves between the centre and the left edge (0.38s).
- `thread`: slides in from the right (48px with a fade at 1024px and up, the full
  width below) and slides out again (0.22s).
- Choosing another post while one is open is a plain navigation: the thread swaps
  and the feed does not move.
- Under `prefers-reduced-motion: reduce` every view-transition animation is off.
- Browsers without the View Transitions API navigate without motion.

## Closing a thread

Escape, browser Back and the "← Feed" link all return to `/` and keep the `?sort=`.
Escape is ignored while a field, menu or dialog has focus, or when another handler
already used the key. The feed's scroll and cursor are kept because it never unmounts.

The thread is not reloaded when only `?sort=` changes (`shouldRevalidate` in
`routes/post.tsx`).

## Keyboard map

Active on the feed, except while typing in a field or inside a menu or dialog.

| Key     | Action                                                                  |
| ------- | ----------------------------------------------------------------------- |
| `j`     | move the list cursor down (focuses the row)                             |
| `k`     | move the cursor up                                                      |
| `Enter` | open the row: a focused row follows its link; with no focus, the cursor row |
| `Esc`   | close the open thread and return to the feed                            |

The cursor logic is `navReducer` and `keyIntent` in `app/utils/listNav.ts`.

Each feed row has an upvote button (the same `/api/vote` form as the thread), the title
and the comment count, the last two linking to the thread, and, for signed-in users, a
save toggle at the right.

## Saves

A user saves a post or a comment. The tables are `posts_saves` and `comments_saves`
(one per target, like the vote tables), keyed by target and user, with `created_at`
for the saved list's order. `Saves` (`server/saves.server.ts`) sets and clears a save,
and owns the saved-list queries (`posts`, `comments`) so a later `is:saved` search can
reuse them. The post and comment queries return `saved` for the viewer.

The toggle posts `id`, `type` and `saved` to `/api/save`. `useSave` and `SaveButton`
(`components/shell/SaveToggle.tsx`) overlay the value being posted on the loaded one, so
the control flips at once. The control is a react-aria `ToggleButton` labelled "Save" or
"Saved" with `aria-pressed`: an icon in feed rows, a labelled button in the reading
pane, and a text button ("Save" / "Saved") in each comment's action row. Signed-out
users see none.

## Action results and toasts

Every fetcher action under `/api` (save, vote, delete post, delete comment) returns one
`ActionResult` (`utils/actionResult.ts`): `{ ok: true, message? }`, or `{ ok: false, code,
message }` with `message` written for the user and `code` one of `signed-out`,
`not-found`, `unavailable`, `invalid`. `runAction` (`server/runtime.server.ts`) runs the
effect and maps only the expected typed errors (`NotSignedIn`, `PostNotFound`,
`CommentNotFound`, `DatabaseError`) to a failure result; anything else still throws to the
error boundary. The actions no longer redirect a signed-out user to `/login`: they answer
`signed-out`. A successful vote still redirects to the referring page, so it works without
JavaScript; only its failures return a result.

On the client, `useActionToast(fetcher, onOk?)` (`components/shell/Toasts.tsx`) decodes
the fetcher's data with `decodeActionResult` and queues a toast once per submission. It
fires when the action answers, before the loaders revalidate, because a deleted comment's
row (and its fetcher) is gone after revalidation. A success shows a toast only when it has
a message (the deletes do; save and vote show their state on the control). A `signed-out`
failure adds a "Log in" link back to the current page. The delete-post fetcher's `onOk`
leaves the post's page.

The toast region is a react-aria `ToastRegion` in the root layout, fed by one app-wide
queue (so a toast outlives the component that raised it). It is a labelled live region
announced to screen readers and does not take focus: F6 moves focus into it, Tab reaches a
toast and its Dismiss button. Errors stay 8s, confirmations 5s. The feed's key handler
ignores keys from inside `[role=alertdialog]`, which toasts are. `prefers-reduced-motion`
turns off the slide-in.

The optimistic rule for save and comment votes ("the pending form value overrides the
loaded value") lives in `utils/optimistic.ts`. After a failed post nothing is pending, so
the control shows the stored state again.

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
Styles use tailwind-variants (`tv`). Comment threads, the delete dialogs, forms and the
tag picker use react-aria-components too. Headless UI is no longer a dependency.

## Forms

Every form is an `AppForm` (`components/form.tsx`): a react-aria `Form` that submits
through React Router (`useSubmit`, or a fetcher passed as `submit`), so the page does not
reload. Without JavaScript it posts natively to its `action`. Inputs are `Field`s
(react-aria `TextField` with a label, hint and `FieldError`).

Actions report field problems as `{ fieldErrors: { [inputName]: message } }`, with 400 (or
409). `fieldErrorsOf` (`utils/formErrors.ts`) turns that into the `validationErrors` of the
`Form`, so each message shows under the input with the same `name`, with `aria-invalid` and
`aria-describedby` set by react-aria. `formError` is for problems that belong to no field
and renders as an alert. A login with wrong credentials is a `password` field error.
Passwords are never echoed back to the page.

## New post

There is one post form, `PostForm`. It is used by `/create-post` (the no-JS page),
`/edit-post` and the rail's dialog, and all of them post to the same actions.

- The rail's + button (signed in) opens a modal dialog over the feed (`NewPostDialog`). It
  posts to `/create-post` through a fetcher. Field errors come back into the dialog. A created
  post redirects to `/p/:id`; a route change while the dialog is open closes it, so the new
  post opens in the reading pane. Signed out, + is a link to `/create-post`, which sends the
  visitor to log in. The account menu still links to `/create-post`.
- Escape closes the dialog (its focus is inside `role=dialog`, so the feed's Escape handler
  ignores the key and the open thread stays). Focus returns to the + button. While the tag
  suggestions are open, the first Escape closes them.
- The body field has Write and Preview tabs; the textarea stays mounted so it always submits.

## Tag picker

`TagPicker` shows chosen tags as removable chips (`TagGroup`; Backspace or Delete on a focused
chip removes it) and a `ComboBox` that adds more. Suggestions come from `/api/tags?q=<input>`:
the most used tags starting with the typed text, with counts (all tags when empty). The picker
asks after a 200 ms pause in typing. The server side is `search_tags(prefix)`, which reads
candidates from an index on `known_tags` (a table a trigger keeps in step with `posts.tags`) and
counts posts through the GIN index on `posts.tags`. Enter or comma adds the typed text as a new tag; Enter on a highlighted
suggestion adds that one. The chips submit as the comma-separated `tags` field the actions
read. A server error for `tags` shows on the combo box until the list changes.

## Emails

What counts as a valid email is the `user_emails` check constraint, nothing else. The client
validator (`EMAIL_PATTERN` in `app/utils/validators.ts`) repeats its pattern only as a quick hint.
When the database refuses an address, `Users` reports `InvalidEmail`, and the register and
settings actions show it as an `email` or `newEmail` field error with status 400. Settings adds an
address through `update_profile`'s `newEmail` key. An address belongs to one account (a unique
index on `user_emails.email`, case-insensitive), so `login` by email finds one user; registering or
adding a taken address is a 409 field error, "That email is in use". Emails are never verified yet.

## Comment threads

`routes/post.tsx` renders the post (`PostArticle`), then a "N comments" section with a
sort control (Popular, Score, Newest) and `components/thread/Thread.tsx`.

- `flattenThread` (`utils/comments.ts`) walks the tree depth first, sorting each level,
  into one list. Each row sets its own `margin-left` of 20px per depth, capped at
  depth 6 so a deep chain still fits a 390px screen. A flat list makes the cap simple.
- Top-level comments have a 2px `link` rule on the left; replies have a `line` rule.
- Actions are a row of text buttons: Upvote, Reply, Save, then Edit and Delete for the author.
  Upvote is optimistic (`scoreAfterVote`). There is no downvote control. The
  `/api/vote` route still accepts one.
- Signed-in viewers get a Save toggle between Reply and Edit (`CommentSave`, on
  `useSave`), so it shows on every comment, not only the viewer's own.
- A deleted comment with replies is blanked by the database (`body = '[deleted]'`,
  no author). It shows "[deleted]", has no Edit or Delete, and keeps its replies.

Reply and edit are inline forms (`CommentForm`); only delete uses a dialog
(`ConfirmDialog`). Why:

- A reply is written while reading the comment it answers. A modal hides that comment
  and traps focus; an inline form keeps it in view.
- Inline needs no focus trap, so the thread's keyboard map and Escape handling still apply.
  Escape in the form cancels it and returns focus to the button that opened it.
- Delete is destructive and one question, so it is an alert dialog. Focus starts on
  Cancel and returns to the trigger on close. After a confirmed delete the comment
  may vanish, so focus then falls back to the page.
- The post-level "Comment" button in `PostArticle` opens the same form.

## Related posts

Under the post, above its comments, `RelatedPosts` lists up to 5 posts that share tags
(title and tags). A link keeps the feed prefix through `feedBase` and the `?sort=` search,
and swaps the open post in place without a view transition, like a feed row while a thread
is open. With no related posts the section is absent. Ranking and cost: `related.md`.
