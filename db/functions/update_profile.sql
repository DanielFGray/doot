-- drop-code drop function update_profile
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


