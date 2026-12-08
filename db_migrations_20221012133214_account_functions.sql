-- migrate:down
drop function if exists make_email_primary;

-- migrate:up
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
