-- drop-code drop function comment_tree
-- require types/comment_info.sql
-- require functions/score_post.sql
-- require functions/post_popularity.sql
create or replace function comment_tree(
  comment_id uuid,
  requested_by uuid default null,
  depth int default 0
) returns comment_info as $$
  select
    c.comment_id,
    c.post_id,
    body,
    u.username,
    score,
    depth + 1 as depth,
    c.created_at,
    c.updated_at,
    popularity,
    cv.vote,
    children
  from posts_comments c
    left join users u using(user_id)
    left join comments_votes cv on cv.comment_id = c.comment_id and requested_by = cv.user_id,
    lateral (
      select
        coalesce(sum(case vote
          when 'up' then 1
          when 'down' then -1
        end), 0) as score
      from comments_votes cv
      where cv.comment_id = c.comment_id
    ) as get_score,
    lateral post_popularity(score, c.created_at) as popularity,
    lateral (
      select coalesce(json_agg(comment_tree(comment_id, requested_by, depth + 1)), '[]') as children
      from posts_comments
      where parent_id = c.comment_id
    ) as get_children
  where
    c.comment_id = comment_tree.comment_id
$$ language sql stable;
