-- drop-code drop function create_post
create or replace function create_post(
  title text,
  body text,
  tags tag[],
  user_id uuid
) returns text as $$
  with create_post as (
    insert into posts
      (title, body, tags, user_id)
    values
      (create_post.title, create_post.body, create_post.tags, create_post.user_id)
    returning post_id
  ),
  self_vote as (
    insert into posts_votes
      (vote, user_id, post_id)
    values
      ('up', create_post.user_id, (select post_id from create_post))
  )
  select post_id from create_post
$$ language sql volatile;
