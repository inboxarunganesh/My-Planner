-- =============================================================================
-- My 2027 — Phase 3 Migration: Fix Goals RLS Recursion + New Feature Tables
-- File: supabase/migrations/20261231000003_phase3_features_and_goal_rls_fix.sql
--
-- Non-destructive & safe to re-run:
--   - Zero DROP TABLE / DROP COLUMN / TRUNCATE / DELETE statements
--   - Fixes PostgreSQL 42P17 ("infinite recursion detected in policy for
--     relation 'goals'") WITHOUT disabling RLS or weakening isolation
--   - Adds tables for:
--       1. vision_items       (Vision Board)
--       2. countdowns         (Countdown Tracker)
--       3. weekly_reflections (Sunday Weekly Reflection)
--       4. user_achievements  (Achievement System unlock records)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. FIX: Goals RLS Infinite Recursion (ERROR 42P17)
--    Root cause: goals_insert_own and goals_update_own previously contained
--    `EXISTS (SELECT 1 FROM public.goals ...)` inside a policy ON public.goals.
--    PostgreSQL raises 42P17 even when parent_goal_id IS NULL.
--
--    Fix: Use a minimal SECURITY DEFINER ownership helper locked to
--    search_path = '' that checks ONLY whether p_goal_id belongs to auth.uid().
-- -----------------------------------------------------------------------------
create or replace function public.owns_goal(p_goal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.goals g
    where g.id = p_goal_id
      and g.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.owns_goal(uuid) from public, anon;
grant execute on function public.owns_goal(uuid) to authenticated;

drop policy if exists "goals_insert_own" on public.goals;
drop policy if exists "goals_update_own" on public.goals;

create policy "goals_insert_own" on public.goals
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (
      parent_goal_id is null
      or (parent_goal_id <> id and public.owns_goal(parent_goal_id))
    )
  );

create policy "goals_update_own" on public.goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      parent_goal_id is null
      or (parent_goal_id <> id and public.owns_goal(parent_goal_id))
    )
  );

-- -----------------------------------------------------------------------------
-- 2. vision_items (Vision Board)
-- -----------------------------------------------------------------------------
create table if not exists public.vision_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  category text not null default 'Career'
    check (category in ('Career', 'Finance', 'Travel', 'Health', 'Personal', 'Relationships', 'Lifestyle', 'Learning')),
  image_url text,
  target_date date,
  color text not null default '#163832',
  why_statement text not null default '',
  pinned boolean not null default false,
  achieved boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vision_items_user on public.vision_items (user_id, pinned desc, sort_order);

-- -----------------------------------------------------------------------------
-- 3. countdowns (Countdown Tracker)
-- -----------------------------------------------------------------------------
create table if not exists public.countdowns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  category text not null default 'Milestone'
    check (category in ('Milestone', 'Interview', 'Exam', 'Birthday', 'Deadline', 'Travel', 'Personal')),
  start_date date not null default current_date,
  target_date date not null,
  target_time time,
  color text not null default '#163832',
  icon text not null default 'Clock',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_countdowns_user_target on public.countdowns (user_id, target_date);

-- -----------------------------------------------------------------------------
-- 4. weekly_reflections (Sunday Weekly Reflection)
-- -----------------------------------------------------------------------------
create table if not exists public.weekly_reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  week_end date not null,
  wins text not null default '',
  missed_habits_note text not null default '',
  lessons text not null default '',
  next_week_plan text not null default '',
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_weekly_ref_range check (week_end >= week_start),
  unique (user_id, week_start)
);

create index if not exists idx_weekly_ref_user_week on public.weekly_reflections (user_id, week_start desc);

-- -----------------------------------------------------------------------------
-- 5. user_achievements (Achievement System unlock history)
-- -----------------------------------------------------------------------------
create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  badge_key text not null check (char_length(trim(badge_key)) > 0),
  unlocked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, badge_key)
);

create index if not exists idx_user_achievements_user on public.user_achievements (user_id);

-- -----------------------------------------------------------------------------
-- 6. updated_at triggers, RLS enable, role grants & policies for new tables
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'vision_items',
    'countdowns',
    'weekly_reflections',
    'user_achievements'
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
