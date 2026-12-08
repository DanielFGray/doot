-- drop-code drop function change_password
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


