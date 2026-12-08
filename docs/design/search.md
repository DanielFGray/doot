# Search

doot's `/search` takes a GitHub-style query: free words plus `key:value`
filters. The stompbox `/search` module supplies the shared pieces; doot owns
everything that knows about posts and comments.

## Who owns what

| Piece | Owner |
|---|---|
| `search.text`, `search.vector_v1`, `search.query_v1` SQL functions | stompbox, linked into `migrations/fixtures` and included by a graphile-migrate migration |
| Free-word grammar: websearch syntax (`"phrase"`, `or`, `-word`) plus the last word as a prefix | stompbox SQL (`search.query_v1`); doot never parses free words |
| Tokenizer, `key:value` parser, notices, `suggest(query, cursor)` | stompbox TS module, driven by doot's key table below |
| Key table, SQL for each key, sorts, ranking, keyset cursor, result shape, UI | doot, on `@effect/sql-pg` |

The parser returns a typed query, one notice per bad token, and the leftover
free text. doot passes that text unchanged to `search.query_v1` and runs the
rest of the query; the page shows the notices.

## Key table

Each key declares a value type and a repeat rule. `-key:value` negates any
negatable key.

| Key | Value type | Values | Repeat | Negatable | Meaning |
|---|---|---|---|---|---|
| `tags` | list | tag names (suggested from the tags table) | all | yes | post has every listed tag; `tags:a,b` = `tags:a tags:b` |
| `user` | text | usernames (suggested) | any | yes | written by one of these users |
| `type` | choice | `post`, `comment` | any | yes | result kind; both when absent |
| `created` | date range | `>`, `>=`, `<`, `<=`, `a..b` | all | yes | creation date; repeats intersect |
| `before` | date | one date | all | no | shorthand for `created:<DATE` |
| `after` | date | one date | all | no | shorthand for `created:>DATE` |
| `score` | number range | `>`, `>=`, `<`, `<=`, `a..b`, exact | all | yes | vote score |
| `comments` | number range | as `score` | all | yes | comment count; `comments:0` = unanswered |
| `is` | choice | `mine`, `upvoted`, `downvoted`, `voted`, `saved` | all | yes | relation to the logged-in user; a notice when logged out |
| `has` | choice | `comments`, `tags` | all | yes | presence of comments or tags |
| `sort` | choice | `new`, `old`, `top`, `hot`, `relevance` | one | no | order; a second `sort:` is a notice |

`before`, `after` and `sort` need declaration features beyond the value types
and the all/any repeat rule: an alias that maps to another key with an
operator, a "one" repeat rule, and a per-key negatable flag. They are the
acceptance cases for those features in the stompbox parser.

## Sorts and ranking

- With free words and no `sort:`, order by `ts_rank` over the weighted vector:
  title A, tags B, body C.
- Otherwise the default is `sort:new`.
- `top` is the vote score and `hot` is `post_popularity`.
- Every sort pages by keyset, with the row id as the tie-breaker.
- Results highlight matching words with `ts_headline`.
- No typo correction, matching the shared module.

## Pages built on search

`/t/:tag` runs `tags:<tag>` and `/u/:name` runs `user:<name>`. Each shows a
header and the search box prefilled, so the reader can refine the query.
