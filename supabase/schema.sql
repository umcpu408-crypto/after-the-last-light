-- AFTER THE LAST LIGHT: database schema
create extension if not exists pgcrypto;

create table if not exists public.capsules (
  id uuid primary key default gen_random_uuid(),
  author_email text not null,
  message text not null check (char_length(message) between 10 and 1200),
  reply text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  replied_at timestamptz,
  status text not null default 'waiting' check (status in ('waiting','claimed','replied'))
);

create index if not exists capsules_waiting_created_idx
on public.capsules (created_at)
where status = 'waiting';

alter table public.capsules enable row level security;
-- ไม่มี policy สำหรับ anon/authenticated: client อ่านหรือเขียนตารางตรง ๆ ไม่ได้
-- Edge Function ใช้ service role key ฝั่งเซิร์ฟเวอร์เท่านั้น

create or replace function public.claim_random_capsule()
returns table (capsule_id uuid, capsule_message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  selected_id uuid;
begin
  select c.id into selected_id
  from public.capsules c
  where c.status = 'waiting'
    and c.created_at < now() - interval '2 minutes'
  order by random()
  limit 1
  for update skip locked;

  if selected_id is null then
    return;
  end if;

  update public.capsules
  set status = 'claimed', claimed_at = now()
  where id = selected_id;

  return query
  select c.id, c.message from public.capsules c where c.id = selected_id;
end;
$$;

revoke all on function public.claim_random_capsule() from public;
grant execute on function public.claim_random_capsule() to service_role;