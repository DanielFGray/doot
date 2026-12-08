# Related posts

The reading pane lists up to 5 posts under the open post that share tags with it.
Nothing renders when there are none.

## Ranking

`related_posts(of_post, max_results)` (fixture `migrations/fixtures/functions/related_posts.sql`):

- relevance of a candidate = sum over the tags it shares with the post of `ln(N / df)`.
  `N` is the number of posts; `df` is the number of posts carrying that tag. A rare
  shared tag counts more than a common one; a tag on every post counts zero.
- Candidates come from `tags && <the post's tags>`, which the GIN index on `posts.tags`
  serves. Pairs of posts are never compared.
- The post itself is excluded. Posts are hard-deleted, so a deleted post is simply not in
  the table and does not count in `N` or `df`.
- Candidates with relevance 0 are dropped. Order: relevance, then newest, then newest id.

## df and N: counted per request

`N` is one `count(*)` over `posts`. Each `df` is one `tags @> array[tag]` count through
the GIN index, for at most 5 tags (the tag limit per post). Nothing is stored.

Measured on a scratch table of 50,000 posts with skewed random tags (a post sharing
tags with about 850 others): about 18 ms, the GIN index used for both the candidate
scan and the `df` counts. `N` is a sequential scan, about 5 ms at that size.

Two things matter for that number:

- The weights and the post's tag array are `materialized` CTEs. Without them the planner
  re-counted `df` for every candidate row and skipped the GIN index: 100 s on the same data.
- A GIN index with a long pending list (right after a bulk insert, before vacuum) makes
  every scan slow. Autovacuum clears it in normal operation.

## When to switch to a tag-count table

Move to a `tag_counts(tag, df)` table, kept by an insert/update/delete trigger on `posts`
(plus a row for `N`), when the per-request counts show up in profiles: roughly when
`count(*)` over `posts` costs more than the rest of the query (low hundreds of thousands
of posts), or when popular tags make each `df` count slow. The function signature does not
change; only the `weights` CTE reads the table instead of counting.
