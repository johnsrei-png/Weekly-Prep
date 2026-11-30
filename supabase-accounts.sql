-- WeeklyForkast accounts: real sign-in, wf_households with members, invites.
-- Run once in Supabase: SQL Editor > New query > paste all > Run. Safe to run more than once.
-- (Run supabase-setup.sql and supabase-security.sql first if you haven't.)
--
-- Households belong to their members. Row Level Security means a signed-in person
-- can only read or change wf_households they're a member of; everything else goes
-- through the wf_* functions below, which check membership themselves.

-- 0. Earlier setup this relies on (safe if supabase-security.sql was already run) -----
-- Per-household daily AI request counter.
create table if not exists ai_usage (
  code  text not null,
  day   date not null default current_date,
  calls int  not null default 0,
  primary key (code, day)
);
alter table ai_usage enable row level security;
revoke all on table ai_usage from anon, authenticated;

-- Close the old household-code table to the public key (kitchens are brought over from
-- it by wf_claim_code below, which doesn't need public access).
do $$
begin
  if to_regclass('public.meal_planner') is not null then
    execute 'drop policy if exists "anon can manage own device row" on meal_planner';
    execute 'alter table meal_planner enable row level security';
    execute 'revoke all on table meal_planner from anon, authenticated';
  end if;
end $$;

-- 1. Tables ------------------------------------------------------------------------
create table if not exists wf_households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Our kitchen',
  state       jsonb not null default '{}',
  invite_code text unique,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists wf_household_members (
  household_id uuid not null references wf_households(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index if not exists wf_household_members_user on wf_household_members(user_id);

alter table wf_households enable row level security;
alter table wf_household_members enable row level security;
revoke all on table wf_households from anon;
revoke all on table wf_household_members from anon;
grant select, update on table wf_households to authenticated;
grant select on table wf_household_members to authenticated;

-- 2. Membership check + policies ----------------------------------------------------
create or replace function wf_is_member(p_household uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from wf_household_members where household_id = p_household and user_id = auth.uid());
$$;

drop policy if exists "members read their wf_households" on wf_households;
create policy "members read their wf_households" on wf_households
  for select to authenticated using (wf_is_member(id));

drop policy if exists "members update their wf_households" on wf_households;
create policy "members update their wf_households" on wf_households
  for update to authenticated using (wf_is_member(id)) with check (wf_is_member(id));

drop policy if exists "members see who else is in their wf_households" on wf_household_members;
create policy "members see who else is in their wf_households" on wf_household_members
  for select to authenticated using (user_id = auth.uid() or wf_is_member(household_id));

-- Only the state, name and updated_at can be changed directly (not the invite code or owner).
revoke update on table wf_households from authenticated;
grant update (state, name, updated_at) on table wf_households to authenticated;

-- 3. Helpers -------------------------------------------------------------------------
-- Invite codes look like "K7QX-2MPA" (no look-alike characters).
create or replace function wf_new_code()
returns text
language plpgsql volatile set search_path = public
as $$
declare chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text := ''; i int;
begin
  for i in 1..8 loop
    c := c || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    if i = 4 then c := c || '-'; end if;
  end loop;
  return c;
end;
$$;

-- 4. Actions -------------------------------------------------------------------------
-- My wf_households (id, name, my role, member count), newest first.
create or replace function wf_my_households()
returns table (id uuid, name text, role text, members bigint, updated_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select h.id, h.name, m.role, (select count(*) from wf_household_members x where x.household_id = h.id), h.updated_at
  from wf_households h join wf_household_members m on m.household_id = h.id and m.user_id = auth.uid()
  order by h.updated_at desc;
$$;

-- Start a new kitchen (optionally with existing data). Returns its id.
create or replace function wf_create_household(p_name text default 'Our kitchen', p_state jsonb default '{}')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into wf_households (name, state, invite_code, created_by)
  values (coalesce(nullif(trim(p_name), ''), 'Our kitchen'), coalesce(p_state, '{}'), wf_new_code(), auth.uid())
  returning id into hid;
  insert into wf_household_members (household_id, user_id, role) values (hid, auth.uid(), 'owner');
  return hid;
end;
$$;

-- Bring over a kitchen from the old household-code system. Moves its data into a new
-- household owned by the caller and removes the old code row, so the code stops working.
-- Returns the new household id, or null if there's no kitchen under that code.
create or replace function wf_claim_code(p_code text, p_name text default 'Our kitchen')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare old_state jsonb; hid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select state into old_state from meal_planner where device_id = p_code for update;
  if not found then return null; end if;
  hid := wf_create_household(p_name, old_state);
  delete from meal_planner where device_id = p_code;
  update ai_usage set code = hid::text where code = p_code;
  return hid;
end;
$$;

-- Join a household with an invite code. Returns its id, or null if the code is wrong.
create or replace function wf_join(p_invite text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into hid from wf_households where invite_code = upper(trim(p_invite));
  if hid is null then return null; end if;
  insert into wf_household_members (household_id, user_id, role) values (hid, auth.uid(), 'member')
  on conflict (household_id, user_id) do nothing;
  return hid;
end;
$$;

-- The current invite code for a household (members only).
create or replace function wf_invite_code(p_household uuid)
returns text
language plpgsql stable security definer set search_path = public
as $$
begin
  if not wf_is_member(p_household) then return null; end if;
  return (select invite_code from wf_households where id = p_household);
end;
$$;

-- Replace the invite code (old one stops working). Members only.
create or replace function wf_new_invite(p_household uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare c text;
begin
  if not wf_is_member(p_household) then raise exception 'not a member'; end if;
  loop
    c := wf_new_code();
    exit when not exists (select 1 from wf_households where invite_code = c);
  end loop;
  update wf_households set invite_code = c where id = p_household;
  return c;
end;
$$;

-- Who's in a household (members only).
create or replace function wf_members(p_household uuid)
returns table (user_id uuid, email text, role text, joined_at timestamptz)
language sql stable security definer set search_path = public, auth
as $$
  select m.user_id, u.email::text, m.role, m.joined_at
  from wf_household_members m join auth.users u on u.id = m.user_id
  where m.household_id = p_household and wf_is_member(p_household)
  order by m.joined_at;
$$;

-- Leave a household. The last person to leave deletes it; if the owner leaves,
-- the longest-standing member becomes the owner.
create or replace function wf_leave(p_household uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare was_owner boolean;
begin
  delete from wf_household_members where household_id = p_household and user_id = auth.uid()
  returning role = 'owner' into was_owner;
  if not exists (select 1 from wf_household_members where household_id = p_household) then
    delete from wf_households where id = p_household;
  elsif was_owner then
    update wf_household_members set role = 'owner'
    where household_id = p_household
      and user_id = (select user_id from wf_household_members where household_id = p_household order by joined_at limit 1);
  end if;
end;
$$;

-- Remove someone from a household (owners only, not themselves).
create or replace function wf_remove_member(p_household uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from wf_household_members where household_id = p_household and user_id = auth.uid() and role = 'owner') then
    raise exception 'only the owner can remove people';
  end if;
  if p_user = auth.uid() then raise exception 'use leave instead'; end if;
  delete from wf_household_members where household_id = p_household and user_id = p_user;
end;
$$;

-- Delete my account: leave every household (deleting ones I'm alone in), then the account itself.
create or replace function wf_delete_account()
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  for h in select household_id from wf_household_members where user_id = auth.uid() loop
    perform wf_leave(h);
  end loop;
  delete from auth.users where id = auth.uid();
end;
$$;

-- AI request check for signed-in members (called by the Netlify functions with the
-- person's own sign-in token). Returns 'ok', 'limit' or 'unknown'.
create or replace function wf_use_ai_member(p_household uuid, p_limit int default 150)
returns text
language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  if auth.uid() is null or not wf_is_member(p_household) then return 'unknown'; end if;
  insert into ai_usage (code, day, calls) values (p_household::text, current_date, 1)
  on conflict (code, day) do update set calls = ai_usage.calls + 1
  returning calls into n;
  delete from ai_usage where day < current_date - 30;
  if n > p_limit then return 'limit'; end if;
  return 'ok';
end;
$$;

-- 5. Who can call what ---------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'wf_is_member(uuid)', 'wf_new_code()', 'wf_my_households()', 'wf_create_household(text, jsonb)',
    'wf_claim_code(text, text)', 'wf_join(text)', 'wf_invite_code(uuid)', 'wf_new_invite(uuid)',
    'wf_members(uuid)', 'wf_leave(uuid)', 'wf_remove_member(uuid, uuid)', 'wf_delete_account()',
    'wf_use_ai_member(uuid, int)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
