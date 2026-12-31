-- =============================================================================
-- My 2027 — Row Level Security (RLS) Policies & Triggers (Hardened)
-- File: supabase/migrations/20261231000002_rls_policies_and_triggers.sql
--
-- Security guarantees:
--   - No DROP TABLE / DROP COLUMN / TRUNCATE / DELETE statements anywhere
--   - DROP TRIGGER / DROP POLICY IF EXISTS only ensure safe idempotent re-runs
--   - Empty search_path ('') on all functions to prevent object shadowing
--   - EXECUTE on handle_new_user() revoked from public, anon, and authenticated
--   - RLS enabled on ALL 16 tables + table privileges revoked from anon
--   - Explicit TO authenticated SELECT, INSERT, UPDATE, DELETE policies
--   - Cross-user FK ownership checks on EVERY foreign-keyed table
--     (events, tasks, reminders, goals, habit_entries, goal_milestones, subtasks)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Shared updated_at trigger function
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'user_preferences',
    'categories',
    'events',
    'birthdays',
    'reminders',
    'habits',
    'habit_entries',
    'goals',
    'goal_milestones',
    'tasks',
    'subtasks',
    'notes',
    'journal_entries',
    'transactions',
    'budgets'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl,
      tbl
    );
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Auto-provision profile, preferences, and starter categories on signup
--    - SECURITY DEFINER with search_path = '' prevents schema shadowing
--    - EXECUTE revoked from public, anon, and authenticated (trigger-only)
--    - Display name trimmed and capped at 100 chars
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  initial_name text;
begin
  initial_name := pg_catalog.left(
    coalesce(
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(pg_catalog.split_part(coalesce(new.email, ''), '@', 1), ''),
      'User'
    ),
    100
  );

  insert into public.profiles (id, display_name, email)
  values (new.id, initial_name, new.email)
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, timezone, currency)
  values (new.id, 'Asia/Kolkata', 'INR')
  on conflict (user_id) do nothing;

  insert into public.categories (user_id, name, color, icon, scope, is_default)
  values
    (new.id, 'Personal',  '#2563EB', 'User',       'all', true),
    (new.id, 'Work',      '#0F766E', 'Briefcase',  'all', true),
    (new.id, 'Learning',  '#0284C7', 'BookOpen',   'all', true),
    (new.id, 'Health',    '#10B981', 'HeartPulse', 'all', true),
    (new.id, 'Family',    '#F59E0B', 'Users',      'all', true),
    (new.id, 'Finance',   '#059669', 'Wallet',     'all', true),
    (new.id, 'Social',    '#EC4899', 'Coffee',     'all', true),
    (new.id, 'Important', '#EF4444', 'Star',       'all', true)
  on conflict (user_id, name, scope) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. Enable RLS and lock down anon role grants on ALL 16 personal-data tables
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'user_preferences',
    'categories',
    'events',
    'birthdays',
    'reminders',
    'habits',
    'habit_entries',
    'goals',
    'goal_milestones',
    'tasks',
    'subtasks',
    'notes',
    'journal_entries',
    'transactions',
    'budgets'
  ]
  loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on table public.%I from anon', tbl);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', tbl);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. profiles policies (keyed by id = auth.uid())
-- -----------------------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

-- -----------------------------------------------------------------------------
-- 5. Direct user_id ownership policies (no external FKs)
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_preferences',
    'categories',
    'birthdays',
    'habits',
    'notes',
    'journal_entries',
    'transactions',
    'budgets'
  ]
  loop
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

-- -----------------------------------------------------------------------------
-- 6. Relational & child tables with cross-user FK ownership checks
-- -----------------------------------------------------------------------------

-- events (category_id must be null or owned by caller)
drop policy if exists "events_select_own" on public.events;
drop policy if exists "events_insert_own" on public.events;
drop policy if exists "events_update_own" on public.events;
drop policy if exists "events_delete_own" on public.events;

create policy "events_select_own" on public.events
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "events_insert_own" on public.events
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );
create policy "events_update_own" on public.events
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );
create policy "events_delete_own" on public.events
  for delete to authenticated using ((select auth.uid()) = user_id);

-- tasks (category_id must be null or owned by caller)
drop policy if exists "tasks_select_own" on public.tasks;
drop policy if exists "tasks_insert_own" on public.tasks;
drop policy if exists "tasks_update_own" on public.tasks;
drop policy if exists "tasks_delete_own" on public.tasks;

create policy "tasks_select_own" on public.tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "tasks_insert_own" on public.tasks
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );
create policy "tasks_update_own" on public.tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );
create policy "tasks_delete_own" on public.tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

-- reminders (linked_event_id & linked_birthday_id must be null or owned by caller)
drop policy if exists "reminders_select_own" on public.reminders;
drop policy if exists "reminders_insert_own" on public.reminders;
drop policy if exists "reminders_update_own" on public.reminders;
drop policy if exists "reminders_delete_own" on public.reminders;

create policy "reminders_select_own" on public.reminders
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "reminders_insert_own" on public.reminders
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (
      linked_event_id is null
      or exists (
        select 1 from public.events e
        where e.id = linked_event_id and e.user_id = (select auth.uid())
      )
    )
    and (
      linked_birthday_id is null
      or exists (
        select 1 from public.birthdays b
        where b.id = linked_birthday_id and b.user_id = (select auth.uid())
      )
    )
  );
create policy "reminders_update_own" on public.reminders
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      linked_event_id is null
      or exists (
        select 1 from public.events e
        where e.id = linked_event_id and e.user_id = (select auth.uid())
      )
    )
    and (
      linked_birthday_id is null
      or exists (
        select 1 from public.birthdays b
        where b.id = linked_birthday_id and b.user_id = (select auth.uid())
      )
    )
  );
create policy "reminders_delete_own" on public.reminders
  for delete to authenticated using ((select auth.uid()) = user_id);

-- goals (parent_goal_id must be null or owned by caller)
drop policy if exists "goals_select_own" on public.goals;
drop policy if exists "goals_insert_own" on public.goals;
drop policy if exists "goals_update_own" on public.goals;
drop policy if exists "goals_delete_own" on public.goals;

create policy "goals_select_own" on public.goals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "goals_insert_own" on public.goals
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (
      parent_goal_id is null
      or exists (
        select 1 from public.goals g
        where g.id = parent_goal_id and g.user_id = (select auth.uid())
      )
    )
  );
create policy "goals_update_own" on public.goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      parent_goal_id is null
      or exists (
        select 1 from public.goals g
        where g.id = parent_goal_id and g.user_id = (select auth.uid())
      )
    )
  );
create policy "goals_delete_own" on public.goals
  for delete to authenticated using ((select auth.uid()) = user_id);

-- habit_entries (habit_id must be owned by caller)
drop policy if exists "habit_entries_select_own" on public.habit_entries;
drop policy if exists "habit_entries_insert_own" on public.habit_entries;
drop policy if exists "habit_entries_update_own" on public.habit_entries;
drop policy if exists "habit_entries_delete_own" on public.habit_entries;

create policy "habit_entries_select_own" on public.habit_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "habit_entries_insert_own" on public.habit_entries
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = (select auth.uid())
    )
  );
create policy "habit_entries_update_own" on public.habit_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = (select auth.uid())
    )
  );
create policy "habit_entries_delete_own" on public.habit_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

-- goal_milestones (goal_id must be owned by caller)
drop policy if exists "goal_milestones_select_own" on public.goal_milestones;
drop policy if exists "goal_milestones_insert_own" on public.goal_milestones;
drop policy if exists "goal_milestones_update_own" on public.goal_milestones;
drop policy if exists "goal_milestones_delete_own" on public.goal_milestones;

create policy "goal_milestones_select_own" on public.goal_milestones
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "goal_milestones_insert_own" on public.goal_milestones
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
    )
  );
create policy "goal_milestones_update_own" on public.goal_milestones
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
    )
  );
create policy "goal_milestones_delete_own" on public.goal_milestones
  for delete to authenticated using ((select auth.uid()) = user_id);

-- subtasks (task_id must be owned by caller)
drop policy if exists "subtasks_select_own" on public.subtasks;
drop policy if exists "subtasks_insert_own" on public.subtasks;
drop policy if exists "subtasks_update_own" on public.subtasks;
drop policy if exists "subtasks_delete_own" on public.subtasks;

create policy "subtasks_select_own" on public.subtasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "subtasks_insert_own" on public.subtasks
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = (select auth.uid())
    )
  );
create policy "subtasks_update_own" on public.subtasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = (select auth.uid())
    )
  );
create policy "subtasks_delete_own" on public.subtasks
  for delete to authenticated using ((select auth.uid()) = user_id);
