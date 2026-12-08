--! Previous: -
--! Hash: sha1:586504615b49e5f86d5bc2dedd728ab29b638ea8
--! Message: initial schema

create extension if not exists "citext";
create extension if not exists "pgcrypto";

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

/* Short public ids for posts: a Hashids encoding (https://hashids.org) of a
 * non-negative integer using the default alphabet, no salt and no minimum
 * length. Written in plpgsql so no extension is needed. Immutable, so it can
 * back a generated column. Ids already issued must never change, so this
 * function must never change either.
 */
create function id_encode(num bigint) returns text as $$
declare
  seps constant text := 'cfhistuCFHISTU';
  -- default Hashids alphabet without the separators (seps); its first four characters are guards
  alphabet text := 'abdegjklmnopqrvwxyzABDEGJKLMNOPQRVWXYZ1234567890';
  lottery text;
  buffer text;
  chars text[];
  salt text;
  i int;
  j int;
  v int := 0;
  p int := 0;
  n int;
  tmp text;
  result text := '';
begin
  if num is null or num < 0 then
    raise exception 'id_encode: % is not a non-negative integer', num;
  end if;
  alphabet := substr(alphabet, 5); -- drop guards ("abde")
  lottery := substr(alphabet, (num % 100)::int % length(alphabet) + 1, 1);

  -- consistent shuffle of the alphabet, salted by lottery || alphabet
  salt := substr(lottery || alphabet, 1, length(alphabet));
  chars := regexp_split_to_array(alphabet, '');
  i := length(alphabet) - 1;
  while i > 0 loop
    v := v % length(salt);
    n := ascii(substr(salt, v + 1, 1));
    p := p + n;
    j := (n + v + p) % i;
    tmp := chars[j + 1];
    chars[j + 1] := chars[i + 1];
    chars[i + 1] := tmp;
    i := i - 1;
    v := v + 1;
  end loop;
  alphabet := array_to_string(chars, '');

  n := length(alphabet);
  loop
    result := substr(alphabet, (num % n)::int + 1, 1) || result;
    num := num / n;
    exit when num = 0;
  end loop;
  return lottery || result;
end;
$$ language plpgsql immutable strict;

create domain tag as citext check(length(value) between 1 and 64 and value ~ '^[^-, ][^, ]+$');
create table posts (
  post_id text primary key generated always as (id_encode(post_num_id)) stored,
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
