--! Previous: sha1:497a2596abdeb928e8c2da02385587aba94bd354
--! Hash: sha1:a4cbece3c98c85d330c4ae2acfcda59c0549dea5
--! Message: unique-email

--! split: 1-current.sql
-- An email address belongs to one user, so login by email finds one account.
-- This index replaces unique (user_id, email), which it makes redundant.
create unique index if not exists user_emails_email_key on user_emails (email);
alter table user_emails drop constraint if exists user_emails_user_id_email_key;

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
    where user_emails.email = login.username;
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

-- Replaced by search_tags.
drop view if exists top_tags;
