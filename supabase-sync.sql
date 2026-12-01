-- WeeklyForkast: safe saving when several people use the same kitchen at once.
-- Run once in Supabase: SQL Editor > New query > paste all > Run. Safe to run more than once.
-- (Needs supabase-accounts.sql to have been run first.)
--
-- Every kitchen gets a version number that goes up with each save. The app saves with
-- wf_save_kitchen, which only writes if nobody else saved in the meantime; if someone
-- did, the app fetches their version, merges both sets of changes, and saves again.

alter table wf_households add column if not exists version bigint not null default 0;

-- Any change to a kitchen's data bumps its version (including saves from older app versions).
create or replace function wf_bump_version()
returns trigger
language plpgsql
as $$
begin
  if new.state is distinct from old.state then
    new.version := old.version + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists wf_households_bump_version on wf_households;
create trigger wf_households_bump_version
  before update on wf_households
  for each row execute function wf_bump_version();

-- Save only if the kitchen is still at the version this device last saw.
-- Returns the new version, or -1 if someone else saved first (the app then merges and retries).
create or replace function wf_save_kitchen(p_household uuid, p_state jsonb, p_version bigint)
returns bigint
language plpgsql security definer set search_path = public
as $$
declare v bigint;
begin
  if auth.uid() is null or not wf_is_member(p_household) then raise exception 'not a member of this household'; end if;
  update wf_households set state = p_state
  where id = p_household and version = p_version
  returning version into v;
  return coalesce(v, -1);
end;
$$;

revoke all on function wf_save_kitchen(uuid, jsonb, bigint) from public, anon;
grant execute on function wf_save_kitchen(uuid, jsonb, bigint) to authenticated;
