--! Previous: -
--! Hash: sha1:efd0f169432d13edc29d1904e9f3fabdaa8eed70
--! Message: initial schema

--! split: 1-current.sql
create function tg__update_timestamps() returns trigger as $$
begin
  NEW.updated_at = (case
    when TG_OP = 'UPDATE' and OLD.updated_at >= NOW() then
      OLD.updated_at + interval '1 millisecond'
    else
      NOW()
  end);
  return NEW;
end;
$$ language plpgsql volatile;
comment on function tg__update_timestamps() is
  E'This trigger should be called on all tables with updated_at - it ensures that they cannot be manipulated and that updated_at will always be larger than the previous updated_at.';

create type role_type as enum ('admin', 'user');
create table users (
  user_id uuid primary key default gen_random_uuid(),
  username citext unique not null check (length(username) between 3 and 64),
  avatar_url text,
  role role_type not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger _100_timestamps
  before insert or update on users
  for each row
  execute procedure tg__update_timestamps();

/* A user may have more than one email address; this is useful when letting the
 * user change their email so that they can verify the new one before deleting
 * the old one, but is also generally useful as they might want to use
 * different emails to log in versus where to send notifications. Therefore we
 * track user emails in a separate table.
 */
create table user_emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  email citext not null check (email ~ '[^@]+@[^@]+\.[^@]+'),
  is_verified boolean not null default false,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Each user can only have an email once.
  constraint user_emails_user_id_email_key unique(user_id, email),
  -- An unverified email cannot be set as the primary email.
  constraint user_emails_must_be_verified_to_be_primary check(is_primary is false or is_verified is true)
);

create trigger _100_timestamps
  before insert or update on user_emails
  for each row
  execute procedure tg__update_timestamps();

/* The users table contains all the public information, but we need somewhere
 * to store private information. In fact, this data is so private that we don't
 * want the user themselves to be able to see it - things like the bcrypted
 * password hash, timestamps of recent login attempts (to allow us to
 * auto-protect user accounts that are under attack), etc.
 */
create table user_secrets (
  user_id uuid primary key references users on delete cascade,
  password_hash text,
  last_login_at timestamptz not null default now(),
  failed_password_attempts int not null default 0,
  first_failed_password_attempt timestamptz,
  reset_password_token text,
  reset_password_token_generated timestamptz,
  failed_reset_password_attempts int not null default 0,
  first_failed_reset_password_attempt timestamptz,
  delete_account_token text,
  delete_account_token_generated timestamptz
);

create unlogged table sessions (
  session_id uuid primary key default gen_random_uuid(),
  user_id uuid references users not null,
  expires timestamptz not null
);
create index on sessions (user_id);

/* pg_hashids declares id_encode volatile, but it is a pure function of its
 * arguments. Generated columns need an immutable function, so wrap it. Ids
 * already issued must never change, so neither must this encoding.
 */
create function post_id_encode(num bigint) returns text as $$
  select id_encode(num)
$$ language sql immutable strict;

create domain tag as citext check(length(value) between 1 and 64 and value ~ '^[^-, ][^, ]+$');
create table posts (
  post_id text primary key generated always as (post_id_encode(post_num_id)) stored,
  user_id uuid not null references users,
  post_num_id int generated always as identity (start 1000),
  title text check (length(title) between 1 and 140),
  body text check (length (body) between 1 and 2000),
  tags tag[] not null check(array_length(tags, 1) between 1 and 5),
  search tsvector not null generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(body, '')), 'B')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on posts (user_id);
create index on posts using gin (tags);
create index on posts (created_at desc);
create trigger _100_timestamps
  before insert or update on posts
  for each row
  execute procedure tg__update_timestamps();

create table posts_comments (
  comment_id uuid primary key default gen_random_uuid(),
  post_id text not null references posts on delete cascade,
  user_id uuid references users on delete set null,
  parent_id uuid references posts_comments on delete cascade,
  body text not null,
  search tsvector not null generated always as (to_tsvector('english', body)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on posts_comments (post_id);
create index on posts_comments (user_id);
create index on posts_comments (parent_id);
create index on posts_comments (created_at desc);

create trigger _100_timestamps
  before insert or update on posts_comments
  for each row
  execute procedure tg__update_timestamps();

create type vote_type as enum ('down', 'up');
create table comments_votes (
  comment_id uuid not null references posts_comments on delete cascade,
  user_id uuid not null references users,
  vote vote_type not null,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table posts_votes (
  post_id text not null references posts on delete cascade,
  user_id uuid not null references users,
  vote vote_type not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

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
  "currentUserVoted" vote_type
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
  rank float
);
--! EndIncluded types/search_results.sql
--! Included functions/change_password.sql
create or replace function change_password(
  user_id uuid,
  old_password text,
  new_password text,
  session_id uuid default null
) returns boolean as $$
declare
  v_user users;
  v_user_secret user_secrets;
begin
  -- Load their secrets
  select * into v_user_secret
    from user_secrets
    where user_secrets.user_id = change_password.user_id;

  if v_user_secret.password_hash != crypt(old_password, v_user_secret.password_hash) then
    raise exception 'Incorrect password' using errcode = 'CREDS';
  end if;

  -- perform assert_valid_password(new_password);

  -- Reset the password as requested
  update user_secrets
    set
      password_hash = crypt(new_password, gen_salt('bf'))
    where user_secrets.user_id = change_password.user_id;

  -- Revoke all other sessions
  if change_password.session_id is null then
    delete from sessions
      where sessions.user_id = change_password.user_id;
  else
    delete from sessions
      where sessions.user_id = change_password.user_id
      and sessions.session_id <> change_password.session_id;
  end if;

  /*
  -- Notify user their password was changed
  perform graphile_worker.add_job(
    'user__audit',
    json_build_object(
      'type', 'change_password',
      'user_id', change_password.user_id,
    )
  );
  */

  return true;
end;
$$ language plpgsql strict volatile;
--! EndIncluded functions/change_password.sql
--! Included functions/comment_count.sql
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
--! EndIncluded functions/comment_count.sql
--! Included functions/score_post.sql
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
--! EndIncluded functions/score_post.sql
--! Included functions/post_popularity.sql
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
--! EndIncluded functions/post_popularity.sql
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
--! EndIncluded functions/comment_tree.sql
--! Included functions/create_comment.sql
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
--! EndIncluded functions/create_comment.sql
--! Included functions/create_post.sql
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
--! EndIncluded functions/create_post.sql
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
--! EndIncluded functions/get_post_with_comments.sql
--! Included functions/login.sql
create or replace function login(
  username citext,
  password text
) returns uuid as $$
declare
  v_user users;
  v_user_secret user_secrets;
  v_login_attempt_window_duration interval = interval '5 minutes';
begin
  if username like '%@%' then
    -- It's an email
    select users.* into v_user
    from users
      inner join user_emails using (user_id)
    where user_emails.email = login.username
    order by
      user_emails.is_verified desc, -- Prefer verified email
      user_emails.created_at asc -- Failing that, prefer the first registered (unverified users _should_ verify before logging in)
    limit 1;
  else
    -- It's a username
    select users.* into v_user
    from users
    where users.username = login.username;
  end if;

  if (v_user is null) then
    return null;
  end if;

  -- Load their secrets
  select * into v_user_secret from user_secrets
  where user_secrets.user_id = v_user.user_id;

  -- Have there been too many login attempts?
  if (
    v_user_secret.first_failed_password_attempt is not null
  and
    v_user_secret.first_failed_password_attempt > NOW() - v_login_attempt_window_duration
  and
    v_user_secret.failed_password_attempts >= 3
  ) then
    raise exception 'User account locked - too many login attempts. Try again after 5 minutes.' using errcode = 'LOCKD';
  end if;

  -- Not too many login attempts, let's check the password.
  -- NOTE: `password_hash` could be null, this is fine since `NULL = NULL` is null, and null is falsy.
  if v_user_secret.password_hash = crypt(password, v_user_secret.password_hash) then
    -- Excellent - they're logged in! Let's reset the attempt tracking
    update user_secrets set
      failed_password_attempts = 0,
      first_failed_password_attempt = null, last_login_at = now()
    where user_id = v_user.user_id;

    return v_user.user_id;
  else
    -- Wrong password, bump all the attempt tracking figures
    update user_secrets
    set
      failed_password_attempts = (case when first_failed_password_attempt is null or first_failed_password_attempt < now() - v_login_attempt_window_duration then 1 else failed_password_attempts + 1 end),
      first_failed_password_attempt = (case when first_failed_password_attempt is null or first_failed_password_attempt < now() - v_login_attempt_window_duration then now() else first_failed_password_attempt end)
    where user_id = v_user.user_id;
    return null; -- Must not throw otherwise transaction will be aborted and attempts won't be recorded
  end if;
end;
$$ language plpgsql strict volatile;
--! EndIncluded functions/login.sql
--! Included functions/make_email_primary.sql
create or replace function make_email_primary(
  email_id uuid,
  user_id uuid
) returns user_emails as $$
declare
  v_user_email user_emails;
begin
  select * into v_user_email
  from user_emails
  where id = email_id
    and user_emails.user_id = make_email_primary.user_id;

  if v_user_email is null then
    raise exception 'That''s not your email' using errcode = 'DNIED';
    return null;
  end if;

  if v_user_email.is_verified is false then
    raise exception 'You may not make an unverified email primary' using errcode = 'VRFY1';
  end if;

  update user_emails
  set
    is_primary = false
  where user_emails.user_id = make_email_primary.user_id
    and is_primary is true
    and id <> email_id;

  update user_emails
  set
    is_primary = true
  where user_emails.user_id = make_email_primary.user_id
    and is_primary is not true
    and id = email_id
  returning * into v_user_email;

  return v_user_email;
end;
$$ language plpgsql strict volatile security definer set search_path to pg_catalog, public, pg_temp;
--! EndIncluded functions/make_email_primary.sql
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
--! EndIncluded functions/posts_with_tags.sql
--! Included functions/register.sql
create or replace function register(
  username citext,
  password text,
  email citext default null
) returns uuid as $$
declare
  v_user_id uuid;
begin
  if (select exists(select 1 from users u where u.username = register.username)) then
    return null;
  end if;

  insert into users (username)
    values (register.username)
    returning user_id into v_user_id;

  insert into user_secrets (user_id, password_hash)
    values (v_user_id, crypt(password, gen_salt('bf')));

  if register.email is not null then
    insert into user_emails (user_id, email)
      values (v_user_id, register.email);
  end if;

  return v_user_id;
end;
$$ language plpgsql volatile;
--! EndIncluded functions/register.sql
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
--! EndIncluded functions/top_posts.sql
--! Included functions/update_profile.sql
create or replace function update_profile(
  user_id uuid,
  patch jsonb,
  session_id uuid default null
) returns text[] as $$
declare
  v_messages text[];
begin
  if patch ->> 'username' is not null then
    update users set
      username = patch ->> 'username'
    where
      users.user_id = update_profile.user_id;
    if found then
      select v_messages || '{updated username}' into v_messages;
    end if;
  end if;

  if patch ->> 'avatarUrl' is not null then
    update users set
      avatar_url = patch ->> 'avatarUrl'
    where
      users.user_id = update_profile.user_id;
    if found then
      select v_messages || '{updated avatar}' into v_messages;
    end if;
  end if;

  if patch ->> 'oldPassword' is not null and patch ->> 'newPassword' is not null then
    perform change_password(
      update_profile.user_id,
      patch ->> 'oldPassword',
      patch ->> 'newPassword',
      session_id
    );

    if found then
      select v_messages || '{password changed}' into v_messages;
    end if;
  end if;

  if patch ->> 'new_email' is not null then
    insert into user_emails
      (update_profile.user_id, email)
    values
      ($1, $3)
    returning v_messages || '{added_email}' into v_messages;
  end if;

  return v_messages;
end;
$$ language plpgsql strict volatile;
--! EndIncluded functions/update_profile.sql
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
--! EndIncluded functions/users_posts.sql
--! Included views/top_tags.sql
drop view if exists top_tags cascade;
create or replace view top_tags as
  select
    unnest(tags) as tag,
    count(1) as count
  from posts
  group by tag
  order by count desc;
--! EndIncluded views/top_tags.sql
