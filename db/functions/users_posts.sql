-- drop-code drop function users_posts
-- require types/post_info.sql
-- require functions/score_post.sql
-- require functions/comment_count.sql
-- require functions/post_popularity.sql
create or replace function users_posts(
  username text,
  requested_by uuid default null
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
    pv.vote
  from posts p
    join users u using(user_id)
    left join posts_votes pv on pv.post_id = p.post_id and requested_by = pv.user_id,
    lateral score_post(p.post_id) as score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  where
    u.username = users_posts.username
  order by
    p.created_at desc
$$ language sql stable;
