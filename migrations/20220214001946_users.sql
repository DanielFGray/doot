-- migrate:down
drop table sessions;
drop table user_emails;
drop table user_secrets;
drop table users;
drop type role_type;

-- migrate:up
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
