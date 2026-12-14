-- The app assigns 'sub_admin', but the users.role check rejects it.
alter table public.users drop constraint if exists users_role_check;
alter table public.users add constraint users_role_check
  check (role is null or role in ('admin','sub_admin','buyer','vendor'));
