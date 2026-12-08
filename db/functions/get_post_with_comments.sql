-- drop-code drop function get_post_with_comments
-- require types/post_with_comments.sql
-- require functions/score_post.sql
-- require functions/comment_count.sql
-- require functions/comment_tree.sql
create or replace function get_post_with_comments(
  post_id text,
  requested_by uuid default null
) returns setof post_with_comments as $$
  select
    p.post_id,
    tags,
    title,
    p.body,
    username,
    score,
    p.created_at,
    p.updated_at,
    pv.vote,
    comment_count,
    comments
  from
    posts p
    left join users u using (user_id)
    left join posts_votes pv on pv.post_id = p.post_id and requested_by = pv.user_id,
    lateral score_post(p.post_id) as score,
    lateral comment_count(p.post_id),
    lateral (
      select coalesce(json_agg(comment_tree(comment_id, requested_by)), '[]') as comments
      from posts_comments
      where parent_id is null and post_id = p.post_id
    ) as get_comments
  where
    p.post_id = get_post_with_comments.post_id
$$ language sql stable;
