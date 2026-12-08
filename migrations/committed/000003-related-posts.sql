--! Previous: sha1:94f76c1f48404965f2bf3c716ce57ae6408e0dea
--! Hash: sha1:a6925f57fe12386602b0b267f2c60d58ac8e75fa
--! Message: related-posts

--! split: 1-current.sql
--! Included functions/related_posts.sql
-- Posts that share tags with `of_post`, rarest shared tags counting most.
-- relevance = sum over shared tags of ln(N / df): N is the number of posts, df the number
-- carrying that tag. Candidates come from `tags && tags of of_post` (GIN index), so the
-- cost follows the post's tags, not the table. Computed per call; see docs/design/related.md.
drop function if exists related_posts(text, int);
create function related_posts(
  of_post text,
  max_results int default 5
) returns table (
  "postId" text,
  title text,
  tags tag[],
  "createdAt" timestamptz,
  relevance float8
) as $$
  -- `materialized` keeps the tag arrays and weights as one-off values, so the planner
  -- probes the GIN index with them instead of re-counting per candidate row.
  with me as materialized (
    select p.tags from posts p where p.post_id = of_post
  ),
  total as (
    select count(*)::float8 as n from posts
  ),
  weights as materialized (
    select t.tag, ln(total.n / (select count(*) from posts q where q.tags @> array[t.tag])) as w
    from unnest((select tags from me)) as t(tag), total
  )
  select c.post_id, c.title, c.tags, c.created_at, sum(weights.w)
  from posts c
  cross join lateral unnest(c.tags) as ct(tag)
  join weights on weights.tag = ct.tag
  where c.tags && (select tags from me) and c.post_id <> of_post
  group by c.post_id, c.post_num_id, c.title, c.tags, c.created_at
  having sum(weights.w) > 0
  order by sum(weights.w) desc, c.created_at desc, c.post_num_id desc
  limit max_results
$$ language sql stable;
--! EndIncluded functions/related_posts.sql
