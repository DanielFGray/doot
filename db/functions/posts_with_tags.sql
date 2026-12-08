-- drop-code drop function posts_with_tags
-- require types/post_info.sql
-- require functions/score_post.sql
-- require functions/comment_count.sql
-- require functions/post_popularity.sql
create or replace function posts_with_tags(
  tags tag[],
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
    v.vote
  from
    posts p
    join users u using (user_id)
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id,
    lateral score_post(p.post_id) score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  where
    tags && posts_with_tags.tags
$$ language sql stable;
