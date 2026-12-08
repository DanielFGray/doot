-- migrate:down
drop function if exists get_post_with_comments;
drop function if exists comment_tree;
drop type if exists comment_info;
drop type if exists post_with_comments;
drop view if exists top_tags;
drop function if exists users_posts;
drop function if exists search_posts;
drop type if exists search_results;
drop function if exists posts_with_tags;
drop function if exists top_posts;
drop function if exists new_posts;
drop type if exists post_info;
drop function if exists comment_count;
drop function if exists post_popularity;
drop function if exists score_post;
drop function if exists create_comment;
drop function if exists create_post;

-- migrate:up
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

create or replace function post_popularity(
  score bigint,
  created_at timestamptz,
  comments int default 0
) returns float as $$
  -- https://medium.com/hacking-and-gonzo/how-hacker-news-ranking-algorithm-works-1d9b0cf2c08d
  select
    (1.2 * comments + score + 1) /
    pow((extract(epoch from (now() - created_at)) / 3600) + 2, 1.8)
$$ language sql stable;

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

create type post_info as (
  "postId" text,
  title text,
  body text,
  username citext,
  tags tag[],
  score int,
  "commentCount" int,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  popularity float,
  "currentUserVoted" vote_type
);

create or replace function new_posts(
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
    lateral score_post(p.post_id) as score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  order by
    p.created_at
$$ language sql stable;

create or replace function top_posts(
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
  order by
    popularity desc
$$ language sql stable;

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

create type search_results as (
  "postId" text,
  title text,
  body text,
  username citext,
  tags tag[],
  score int,
  "commentCount" int,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  popularity float,
  "currentUserVoted" vote_type,
  rank float
);

create or replace function search_posts(
  query text,
  requested_by uuid default null
) returns setof search_results as $$
  select
    p.post_id,
    ts_headline(title, q, 'StartSel = *, StopSel = *') as title,
    ts_headline(body, q, 'StartSel = *, StopSel = *') as body,
    username,
    tags,
    points,
    comment_count,
    p.created_at,
    p.updated_at,
    popularity,
    v.vote,
    ts_rank(search, q) as rank
  from posts p
    join users u using (user_id)
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id,
    lateral websearch_to_tsquery(query) as q,
    lateral score_post(p.post_id) as points,
    lateral comment_count(p.post_id),
    lateral post_popularity(points, p.created_at, comment_count) as popularity
  where
    search @@ q
$$ language sql;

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

create or replace view top_tags as
  select
    unnest(tags) as tag,
    count(1) as count
  from posts
  group by tag
  order by count desc;

create type post_with_comments as (
  "postId" text,
  tags tag[],
  title text,
  body text,
  username citext,
  score int,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  "currentUserVoted" vote_type,
  "commentCount" int,
  comments json
);

create type comment_info as (
  "commentId" uuid,
  "postId" text,
  body text,
  username citext,
  score int,
  depth int,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  popularity float,
  "currentUserVoted" vote_type,
  children json
);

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

