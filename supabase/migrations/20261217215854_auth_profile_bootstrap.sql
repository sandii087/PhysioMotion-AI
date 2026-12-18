-- Create a minimal profile and student role for each new Supabase Auth user.
-- The trigger stores no user-supplied metadata and uses an unexposed private schema.
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from PUBLIC, anon, authenticated, service_role;

create trigger physiomotion_on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();
