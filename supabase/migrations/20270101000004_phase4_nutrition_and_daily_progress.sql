-- =============================================================================
-- My 2027 / Photogravic — Phase 4 Migration: Nutrition Log & Daily Mind-Body Progress
-- File: supabase/migrations/20270101000004_phase4_nutrition_and_daily_progress.sql
--
-- Non-destructive & safe to re-run:
--   - Zero DROP TABLE / DROP COLUMN / TRUNCATE / DELETE statements
--   - Adds 3 normalized tables modeled on the handwritten personal journal:
--       1. nutrition_items      (Customizable daily nutrition & supplement checklist)
--       2. nutrition_logs       (Daily checkmarks + ad-hoc Breakfast/Lunch/Snacks/Dinner entries)
--       3. daily_progress_logs  (One row/day: Wake-up, Bedtime, Sleep, Deepwork, Study, Distance, Protein, Steps + 4 Elastic Habit pillars)
--   - Enforces strict per-user RLS (TO authenticated), revokes anon grants,
--     and validates cross-user ownership of nutrition_logs.item_id via SECURITY DEFINER helper.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. nutrition_items (Daily Nutrition & Supplement Checklist Definitions)
-- -----------------------------------------------------------------------------
create table if not exists public.nutrition_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  category text not null default 'Whole Food'
    check (category in ('Breakfast', 'Lunch', 'Snacks', 'Dinner', 'Whole Food', 'Drink', 'Supplement')),
  default_quantity text not null default '',
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_nutrition_items_user
  on public.nutrition_items (user_id, active desc, sort_order);

-- -----------------------------------------------------------------------------
-- 2. nutrition_logs (Checklist completions + meal/food entries per day)
-- -----------------------------------------------------------------------------
create table if not exists public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid references public.nutrition_items (id) on delete cascade,
  log_date date not null,
  meal_type text not null default 'General'
    check (meal_type in ('Breakfast', 'Lunch', 'Snacks', 'Dinner', 'Supplement', 'General')),
  food_name text not null check (char_length(trim(food_name)) > 0),
  quantity text not null default '',
  protein_grams numeric(6, 2) check (protein_grams is null or protein_grams >= 0),
  completed boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_nutrition_logs_user_date
  on public.nutrition_logs (user_id, log_date desc);

-- Prevent duplicate daily records for the same checklist item on the same date
create unique index if not exists uq_nutrition_logs_user_item_date
  on public.nutrition_logs (user_id, item_id, log_date)
  where item_id is not null;

-- -----------------------------------------------------------------------------
-- 3. daily_progress_logs (Mind–Body Progress Tracker + Elastic Habit Pillars)
--    Exactly one record per (user_id, log_date)
-- -----------------------------------------------------------------------------
create table if not exists public.daily_progress_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  wake_up_time time,
  bed_time time,
  sleep_hours numeric(4, 2) check (sleep_hours is null or (sleep_hours >= 0 and sleep_hours <= 24)),
  deepwork_sessions integer check (deepwork_sessions is null or deepwork_sessions >= 0),
  study_hours numeric(5, 2) check (study_hours is null or (study_hours >= 0 and study_hours <= 24)),
  track_distance_km numeric(6, 2) check (track_distance_km is null or track_distance_km >= 0),
  protein_intake_g numeric(6, 2) check (protein_intake_g is null or protein_intake_g >= 0),
  steps integer check (steps is null or steps >= 0),
  elastic_study text check (elastic_study is null or elastic_study in ('none', 'mini', 'plus', 'elite')),
  elastic_activity text check (elastic_activity is null or elastic_activity in ('none', 'mini', 'plus', 'elite')),
  elastic_diet text check (elastic_diet is null or elastic_diet in ('none', 'mini', 'plus', 'elite')),
  elastic_sleep text check (elastic_sleep is null or elastic_sleep in ('none', 'mini', 'plus', 'elite')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists idx_daily_progress_user_date
  on public.daily_progress_logs (user_id, log_date desc);

-- -----------------------------------------------------------------------------
-- 4. Ownership helper for cross-user FK safety on nutrition_logs.item_id
-- -----------------------------------------------------------------------------
create or replace function public.owns_nutrition_item(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.nutrition_items ni
    where ni.id = p_item_id
      and ni.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.owns_nutrition_item(uuid) from public, anon;
grant execute on function public.owns_nutrition_item(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. updated_at triggers, RLS enable, role grants & policies
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'nutrition_items',
    'daily_progress_logs'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl,
      tbl
    );

    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on table public.%I from anon', tbl);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', tbl);

    execute format('drop policy if exists %I on public.%I', tbl || '_select_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_insert_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_update_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_delete_own', tbl);

    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_select_own', tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      tbl || '_insert_own', tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl || '_update_own', tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_delete_own', tbl
    );
  end loop;
end;
$$;

-- nutrition_logs trigger, grants, and FK-checked RLS policies
drop trigger if exists trg_nutrition_logs_updated_at on public.nutrition_logs;
create trigger trg_nutrition_logs_updated_at
  before update on public.nutrition_logs
  for each row execute function public.set_updated_at();

alter table public.nutrition_logs enable row level security;
revoke all on table public.nutrition_logs from anon;
grant select, insert, update, delete on table public.nutrition_logs to authenticated;

drop policy if exists "nutrition_logs_select_own" on public.nutrition_logs;
drop policy if exists "nutrition_logs_insert_own" on public.nutrition_logs;
drop policy if exists "nutrition_logs_update_own" on public.nutrition_logs;
drop policy if exists "nutrition_logs_delete_own" on public.nutrition_logs;

create policy "nutrition_logs_select_own" on public.nutrition_logs
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "nutrition_logs_insert_own" on public.nutrition_logs
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (item_id is null or public.owns_nutrition_item(item_id))
  );

create policy "nutrition_logs_update_own" on public.nutrition_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (item_id is null or public.owns_nutrition_item(item_id))
  );

create policy "nutrition_logs_delete_own" on public.nutrition_logs
  for delete to authenticated using ((select auth.uid()) = user_id);
