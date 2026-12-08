--! Previous: sha1:efd0f169432d13edc29d1904e9f3fabdaa8eed70
--! Hash: sha1:94f76c1f48404965f2bf3c716ce57ae6408e0dea
--! Message: add saves

--! split: 1-current.sql
-- Saves: a user bookmarks a post or a comment. Modelled like votes, one table per
-- target, so each row has a real foreign key. A save goes with its user, post or
-- comment; a blanked comment (deleted with replies) keeps its saves.
create table posts_saves (
  post_id text not null references posts on delete cascade,
  user_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
-- The saved list: one user's saves, newest first.
create index on posts_saves (user_id, created_at desc);

create table comments_saves (
  comment_id uuid not null references posts_comments on delete cascade,
  user_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index on comments_saves (user_id, created_at desc);

-- The row types gain a `saved` column. Dropping a type drops the functions that
-- return it, so every one of them is created again below.
--! Included types/comment_info.sql
drop type if exists comment_info cascade;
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
  saved boolean,
  children json
);
--! EndIncluded types/comment_info.sql
--! Included types/post_info.sql
drop type if exists post_info cascade;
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
  "currentUserVoted" vote_type,
  saved boolean
);
--! EndIncluded types/post_info.sql
--! Included types/post_with_comments.sql
drop type if exists post_with_comments cascade;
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
  saved boolean,
  "commentCount" int,
  comments json
);
--! EndIncluded types/post_with_comments.sql
--! Included types/search_results.sql
drop type if exists search_results cascade;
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
  saved boolean,
  rank float
);
--! EndIncluded types/search_results.sql
--! Included functions/comment_tree.sql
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
    s.user_id is not null as saved,
    children
  from posts_comments c
    left join users u using(user_id)
    left join comments_votes cv on cv.comment_id = c.comment_id and requested_by = cv.user_id
    left join comments_saves s on s.comment_id = c.comment_id and requested_by = s.user_id,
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
--! EndIncluded functions/comment_tree.sql
--! Included functions/get_post_with_comments.sql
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
    s.user_id is not null as saved,
    comment_count,
    comments
  from
    posts p
    left join users u using (user_id)
    left join posts_votes pv on pv.post_id = p.post_id and requested_by = pv.user_id
    left join posts_saves s on s.post_id = p.post_id and requested_by = s.user_id,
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
--! EndIncluded functions/get_post_with_comments.sql
--! Included functions/new_posts.sql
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
    v.vote,
    s.user_id is not null as saved
  from
    posts p
    join users u using (user_id)
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id
    left join posts_saves s on s.post_id = p.post_id and requested_by = s.user_id,
    lateral score_post(p.post_id) as score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  order by
    p.created_at
$$ language sql stable;
--! EndIncluded functions/new_posts.sql
--! Included functions/posts_with_tags.sql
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
--! EndIncluded functions/posts_with_tags.sql
--! Included functions/saved_posts.sql
-- The posts a user saved, newest save first.
create or replace function saved_posts(
  requested_by uuid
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
    true as saved
  from
    posts_saves s
    join posts p on p.post_id = s.post_id
    join users u on u.user_id = p.user_id
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id,
    lateral score_post(p.post_id) score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  where
    s.user_id = requested_by
  order by
    s.created_at desc
$$ language sql stable;
--! EndIncluded functions/saved_posts.sql
--! Included functions/search_posts.sql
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
    s.user_id is not null as saved,
    ts_rank(search, q) as rank
  from posts p
    join users u using (user_id)
    left join posts_votes v on p.post_id = v.post_id and requested_by = v.user_id
    left join posts_saves s on s.post_id = p.post_id and requested_by = s.user_id,
    lateral websearch_to_tsquery(query) as q,
    lateral score_post(p.post_id) as points,
    lateral comment_count(p.post_id),
    lateral post_popularity(points, p.created_at, comment_count) as popularity
  where
    search @@ q
$$ language sql;
--! EndIncluded functions/search_posts.sql
--! Included functions/top_posts.sql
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
  order by
    popularity desc
$$ language sql stable;
--! EndIncluded functions/top_posts.sql
--! Included functions/users_posts.sql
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
    pv.vote,
    s.user_id is not null as saved
  from posts p
    join users u using(user_id)
    left join posts_votes pv on pv.post_id = p.post_id and requested_by = pv.user_id
    left join posts_saves s on s.post_id = p.post_id and requested_by = s.user_id,
    lateral score_post(p.post_id) as score,
    lateral comment_count(p.post_id),
    lateral post_popularity(score, p.created_at, comment_count) as popularity
  where
    u.username = users_posts.username
  order by
    p.created_at desc
$$ language sql stable;
--! EndIncluded functions/users_posts.sql
