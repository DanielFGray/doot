-- drop-code drop function create_comment
create or replace function create_comment(
  post_id text,
  body text,
  user_id uuid,
  parent_id uuid
) returns uuid as $$
  with create_comment as (
    insert into posts_comments (post_id, parent_id, body, user_id)
    values (create_comment.post_id, create_comment.parent_id, create_comment.body, create_comment.user_id)
    returning comment_id
  )
  insert into comments_votes (vote, user_id, comment_id)
  values ('up', create_comment.user_id, (select comment_id from create_comment))
  returning comment_id
$$ language sql volatile;
