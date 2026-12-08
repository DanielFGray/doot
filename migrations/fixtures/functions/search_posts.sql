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
    s.user_id is not null as saved,
    ts_rank(search, q) as rank
  from posts p
    join users u using (user_id)
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id
    left join posts_saves s on s.post_id = p.post_id and requested_by = s.user_id,
    lateral websearch_to_tsquery(query) as q,
    lateral score_post(p.post_id) as points,
    lateral comment_count(p.post_id),
    lateral post_popularity(points, p.created_at, comment_count) as popularity
  where
    search @@ q
$$ language sql;
