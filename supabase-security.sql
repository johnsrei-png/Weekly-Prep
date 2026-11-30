-- WeeklyForkast security update. Run once in Supabase: SQL Editor > New query > paste all > Run.
-- Safe to run more than once.
--
-- What it does:
--   1. Closes the meal_planner table to the public key, so nobody can list or download
--      every household's data. The app can only reach a row by knowing its exact code.
--   2. Adds the three functions the app uses instead: wf_load, wf_save, wf_move.
--   3. Adds wf_use_ai, which the Netlify functions call to check that a household code
--      is real and to count AI requests per household per day.

-- 1. Lock the table --------------------------------------------------------------
drop policy if exists "anon can manage own device row" on meal_planner;
alter table meal_planner enable row level security;
revoke all on table meal_planner from anon, authenticated;

-- Per-household daily AI request counter (only reachable through wf_use_ai).
create table if not exists ai_usage (
  code  text not null,
  day   date not null default current_date,
  calls int  not null default 0,
  primary key (code, day)
);
alter table ai_usage enable row level security;
revoke all on table ai_usage from anon, authenticated;

-- 2. App functions ---------------------------------------------------------------
-- Load one household's saved state (null if the code has never been used).
create or replace function wf_load(p_code text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select state from meal_planner where device_id = p_code;
$$;

-- Save one household's state (creates the row the first time).
create or replace function wf_save(p_code text, p_state jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_code is null or length(p_code) < 3 or length(p_code) > 100 then
    raise exception 'invalid household code';
  end if;
  insert into meal_planner (device_id, state, updated_at)
  values (p_code, p_state, now())
  on conflict (device_id) do update set state = excluded.state, updated_at = now();
end;
$$;

-- Move a household's data to a new, stronger code. Returns 'ok', 'taken', 'short' or 'missing'.
create or replace function wf_move(p_old text, p_new text)
returns text
language plpgsql security definer set search_path = public
as $$
begin
  if p_new is null or length(p_new) < 12 or length(p_new) > 100 then return 'short'; end if;
  if exists (select 1 from meal_planner where device_id = p_new) then return 'taken'; end if;
  update meal_planner set device_id = p_new, updated_at = now() where device_id = p_old;
  if not found then return 'missing'; end if;
  update ai_usage set code = p_new where code = p_old;
  return 'ok';
end;
$$;

-- 3. AI request check, called by the Netlify functions -----------------------------
-- Returns 'ok', 'limit' (over today's limit) or 'unknown' (no such household).
create or replace function wf_use_ai(p_code text, p_limit int default 150)
returns text
language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  if p_code is null or not exists (select 1 from meal_planner where device_id = p_code) then
    return 'unknown';
  end if;
  insert into ai_usage (code, day, calls) values (p_code, current_date, 1)
  on conflict (code, day) do update set calls = ai_usage.calls + 1
  returning calls into n;
  delete from ai_usage where day < current_date - 30;   -- keep the table small
  if n > p_limit then return 'limit'; end if;
  return 'ok';
end;
$$;

revoke all on function wf_load(text)           from public;
revoke all on function wf_save(text, jsonb)    from public;
revoke all on function wf_move(text, text)     from public;
revoke all on function wf_use_ai(text, int)    from public;
grant execute on function wf_load(text)        to anon;
grant execute on function wf_save(text, jsonb) to anon;
grant execute on function wf_move(text, text)  to anon;
grant execute on function wf_use_ai(text, int) to anon;
