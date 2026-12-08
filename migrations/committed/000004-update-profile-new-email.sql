--! Previous: sha1:a6925f57fe12386602b0b267f2c60d58ac8e75fa
--! Hash: sha1:ed91a7fcb85b515afd6feed8c47e57d628b3fe73
--! Message: update-profile-new-email

--! split: 1-current.sql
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

  if patch ->> 'newEmail' is not null then
    insert into user_emails
      (user_id, email)
    values
      (update_profile.user_id, patch ->> 'newEmail');
    v_messages := v_messages || '{added email}';
  end if;

  return v_messages;
end;
$$ language plpgsql strict volatile;
--! EndIncluded functions/update_profile.sql
