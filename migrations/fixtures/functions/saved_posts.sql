-- The posts a user saved, newest save first.
create or replace function saved_posts(
  requested_by uuid
) returns setof post_info as $$
  select
    p.post_id,
    title,
    body,
    username,
    tags,
    score,
    comment_count,
    p.created_at,
    p.updated_at,
    popularity,
    v.vote,
    true as saved
  from
    posts_saves s
    join posts p on p.post_id = s.post_id
    join users u on u.user_id = p.user_id
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id,
    lateral score_post(p.post_id) score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  where
    s.user_id = requested_by
  order by
    s.created_at desc
$$ language sql stable;
