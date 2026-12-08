-- drop-code drop function register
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


