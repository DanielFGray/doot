create or replace function comment_count(
  post_id text
) returns int as $$
  select
    count(1)
  from
    posts_comments
  where
    post_id = comment_count.post_id
$$ language sql stable;
