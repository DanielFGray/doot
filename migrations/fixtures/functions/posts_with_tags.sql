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
    v.vote,
    s.user_id is not null as saved
  from
    posts p
    join users u using (user_id)
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id
    left join posts_saves s on s.post_id = p.post_id and requested_by = s.user_id,
    lateral score_post(p.post_id) score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  where
    tags && posts_with_tags.tags
$$ language sql stable;
