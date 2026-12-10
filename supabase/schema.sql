-- Run this SQL in your Supabase Dashboard -> SQL Editor

create table if not exists public.access_requests (
  uid uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  info text not null check (char_length(info) between 1 and 500),
  photo_url text not null check (photo_url ~ '^/api/media/[a-zA-Z0-9_-]+/photo_[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$'),
  recording_url text not null check (recording_url ~ '^/api/media/[a-zA-Z0-9_-]+/recording_[a-zA-Z0-9_-]+\.(webm|mp4)$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.access_requests enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (auth.jwt() ->> 'email') = 'blankdweb@gmail.com'
    and coalesce((auth.jwt() -> 'user_metadata' ->> 'email_verified')::boolean, true),
    false
  );
$$;

create or replace function public.enforce_access_request_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.uid <> old.uid or new.email <> old.email or new.created_at <> old.created_at then
    raise exception 'Immutable fields cannot be modified';
  end if;

  new.updated_at := now();

  if not public.is_admin() then
    if old.status <> 'rejected' or new.status <> 'pending' or new.reviewed_by is not null then
      raise exception 'Only an admin can approve or deny access';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_access_request_update on public.access_requests;
create trigger trg_enforce_access_request_update
  before update on public.access_requests
  for each row
  execute function public.enforce_access_request_update();

drop policy if exists "Owner or admin can read access requests" on public.access_requests;
create policy "Owner or admin can read access requests"
  on public.access_requests
  for select
  to authenticated
  using (auth.uid() = uid or public.is_admin());

drop policy if exists "Owner can create pending access request" on public.access_requests;
create policy "Owner can create pending access request"
  on public.access_requests
  for insert
  to authenticated
  with check (
    auth.uid() = uid
    and email = (auth.jwt() ->> 'email')
    and status = 'pending'
    and reviewed_by is null
  );

drop policy if exists "Admin can review or rejected owner can resubmit" on public.access_requests;
create policy "Admin can review or rejected owner can resubmit"
  on public.access_requests
  for update
  to authenticated
  using (public.is_admin() or (auth.uid() = uid and status = 'rejected'))
  with check (
    public.is_admin()
    or (
      auth.uid() = uid
      and status = 'pending'
      and reviewed_by is null
    )
  );

drop policy if exists "Admin can delete access requests" on public.access_requests;
create policy "Admin can delete access requests"
  on public.access_requests
  for delete
  to authenticated
  using (public.is_admin());

alter publication supabase_realtime add table public.access_requests;
