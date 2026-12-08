-- drop-code drop function search_posts
-- require types/search_results.sql
-- require functions/score_post.sql
-- require functions/comment_count.sql
-- require functions/post_popularity.sql
create or replace function search_posts(
  query text,
  requested_by uuid default null
) returns setof search_results as $$
  select
    p.post_id,
    ts_headline(title, q, 'StartSel = *, StopSel = *') as title,
    ts_headline(body, q, 'StartSel = *, StopSel = *') as body,
    username,
    tags,
    points,
    comment_count,
    p.created_at,
    p.updated_at,
    popularity,
    v.vote,
    ts_rank(search, q) as rank
  from posts p
    join users u using (user_id)
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id,
    lateral websearch_to_tsquery(query) as q,
    lateral score_post(p.post_id) as points,
    lateral comment_count(p.post_id),
    lateral post_popularity(points, p.created_at, comment_count) as popularity
  where
    search @@ q
$$ language sql;
