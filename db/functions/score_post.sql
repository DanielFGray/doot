-- drop-code drop function score_post
create or replace function score_post(
  post_id text
) returns int as $$
  select
    coalesce(sum(
      case vote
        when 'up' then 1
        when 'down' then -1
      end
    ), 0) as score
  from
    posts_votes v
  where
    v.post_id = score_post.post_id
$$ language sql stable;
