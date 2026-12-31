-- =============================================================================
-- My 2027 — Initial PostgreSQL Schema Migration
-- File: supabase/migrations/20261231000001_initial_schema.sql
--
-- Notes:
--   - Uses UUID primary keys (gen_random_uuid())
--   - All personal tables reference auth.users(id) ON DELETE CASCADE
--   - Pure calendar dates use DATE; clock times use TIME; instants use TIMESTAMPTZ
--   - Preserves all existing My 2027 features (including budgets from Finance)
--   - Safe, non-destructive creation (CREATE TABLE IF NOT EXISTS)
-- =============================================================================

-- Uses built-in PostgreSQL 13+ gen_random_uuid() (no public extension needed)

-- -----------------------------------------------------------------------------
-- 1. profiles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'User',
  email text,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. user_preferences
-- -----------------------------------------------------------------------------
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  accent_color text not null default 'cobalt',
  week_starts_on smallint not null default 1 check (week_starts_on in (0, 1)),
  date_format text not null default 'DD MMM YYYY'
    check (date_format in ('DD MMM YYYY', 'MMM DD, YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD')),
  time_format text not null default '12h' check (time_format in ('12h', '24h')),
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  notifications_enabled boolean not null default true,
  sound_effects boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. categories
-- -----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  color text not null default '#2563EB',
  icon text not null default 'Star',
  scope text not null default 'all'
    check (scope in ('event', 'task', 'goal', 'expense', 'all')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name, scope)
);

create index if not exists idx_categories_user on public.categories (user_id);

-- -----------------------------------------------------------------------------
-- 4. events
-- -----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  notes text,
  start_date date not null,
  end_date date not null,
  start_time time,
  end_time time,
  all_day boolean not null default false,
  color text not null default '#2563EB',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  recurrence_end_date date,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_events_date_range check (end_date >= start_date),
  constraint chk_events_rec_end check (recurrence_end_date is null or recurrence_end_date >= start_date)
);

create index if not exists idx_events_user_start on public.events (user_id, start_date);
create index if not exists idx_events_user_category on public.events (user_id, category_id);

-- -----------------------------------------------------------------------------
-- 5. birthdays
-- -----------------------------------------------------------------------------
create table if not exists public.birthdays (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  birth_date date not null,
  relationship text not null default 'Friend',
  photo_url text,
  notes text,
  reminder_days_before integer not null default 7
    check (reminder_days_before >= 0 and reminder_days_before <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_birthdays_user_date on public.birthdays (user_id, birth_date);

-- -----------------------------------------------------------------------------
-- 6. reminders
-- -----------------------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  due_date date not null,
  due_time time,
  type text not null default 'personal'
    check (type in ('event', 'birthday', 'task', 'personal', 'custom')),
  linked_event_id uuid references public.events (id) on delete cascade,
  linked_birthday_id uuid references public.birthdays (id) on delete cascade,
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  completed boolean not null default false,
  completed_at timestamptz,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  notify boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reminders_user_due on public.reminders (user_id, completed, due_date);
create index if not exists idx_reminders_linked_event on public.reminders (linked_event_id) where linked_event_id is not null;
create index if not exists idx_reminders_linked_birthday on public.reminders (linked_birthday_id) where linked_birthday_id is not null;

-- -----------------------------------------------------------------------------
-- 7. habits
-- -----------------------------------------------------------------------------
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text not null default '',
  icon text not null default 'Flame',
  color text not null default '#10B981',
  frequency text not null default 'daily'
    check (frequency in ('daily', 'weekly', 'custom')),
  target_days_per_week smallint not null default 7
    check (target_days_per_week >= 1 and target_days_per_week <= 7),
  custom_days smallint[] not null default array[0, 1, 2, 3, 4, 5, 6]::smallint[]
    check (custom_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  target_value numeric(12, 2) check (target_value is null or target_value > 0),
  target_unit text,
  category text,
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_habits_user_order on public.habits (user_id, archived, sort_order);

-- -----------------------------------------------------------------------------
-- 8. habit_entries
-- -----------------------------------------------------------------------------
create table if not exists public.habit_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  entry_date date not null,
  status text not null check (status in ('completed', 'skipped', 'missed')),
  value numeric(12, 2),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, entry_date)
);

create index if not exists idx_habit_entries_user_date on public.habit_entries (user_id, entry_date);
create index if not exists idx_habit_entries_habit_date on public.habit_entries (habit_id, entry_date desc);

-- -----------------------------------------------------------------------------
-- 9. goals
-- -----------------------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  parent_goal_id uuid references public.goals (id) on delete set null,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  category text not null default 'Personal development',
  period text not null default 'yearly'
    check (period in ('yearly', 'quarterly', 'monthly', 'weekly')),
  start_date date not null,
  target_date date not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  progress smallint not null default 0 check (progress >= 0 and progress <= 100),
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  notes text not null default '',
  color text not null default '#2563EB',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_goals_date_range check (target_date >= start_date),
  constraint chk_goals_no_self_parent check (parent_goal_id is null or parent_goal_id <> id)
);

create index if not exists idx_goals_user_period on public.goals (user_id, period, status);
create index if not exists idx_goals_parent on public.goals (parent_goal_id) where parent_goal_id is not null;

-- -----------------------------------------------------------------------------
-- 10. goal_milestones
-- -----------------------------------------------------------------------------
create table if not exists public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  completed boolean not null default false,
  due_date date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_goal_milestones_goal on public.goal_milestones (goal_id, sort_order);
create index if not exists idx_goal_milestones_user on public.goal_milestones (user_id);

-- -----------------------------------------------------------------------------
-- 11. tasks
-- -----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  due_date date,
  due_time time,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  tags text[] not null default '{}'::text[],
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'completed')),
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_status_due on public.tasks (user_id, status, due_date);
create index if not exists idx_tasks_user_order on public.tasks (user_id, sort_order);
create index if not exists idx_tasks_user_category on public.tasks (user_id, category_id);

-- -----------------------------------------------------------------------------
-- 12. subtasks
-- -----------------------------------------------------------------------------
create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subtasks_task on public.subtasks (task_id, sort_order);
create index if not exists idx_subtasks_user on public.subtasks (user_id);

-- -----------------------------------------------------------------------------
-- 13. notes
-- -----------------------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Untitled Note',
  content text not null default '',
  plain_text text not null default '',
  note_date date not null default current_date,
  folder text not null default 'Quick Notes',
  tags text[] not null default '{}'::text[],
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notes_user_updated on public.notes (user_id, pinned desc, updated_at desc);
create index if not exists idx_notes_user_folder on public.notes (user_id, folder);

-- -----------------------------------------------------------------------------
-- 14. journal_entries
-- -----------------------------------------------------------------------------
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Daily Reflection',
  entry_date date not null,
  content text not null default '',
  plain_text text not null default '',
  folder text not null default 'Daily Journal',
  tags text[] not null default '{}'::text[],
  pinned boolean not null default false,
  mood text check (mood is null or mood in ('great', 'good', 'neutral', 'tired', 'stressed')),
  accomplished text not null default '',
  learned text not null default '',
  improve text not null default '',
  grateful text not null default '',
  tomorrow_focus text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_journal_user_date on public.journal_entries (user_id, entry_date desc);

-- -----------------------------------------------------------------------------
-- 15. transactions
-- -----------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount numeric(14, 2) not null check (amount > 0),
  category text not null check (char_length(trim(category)) > 0),
  description text not null default '',
  transaction_date date not null,
  payment_method text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_transactions_user_date on public.transactions (user_id, transaction_date desc);
create index if not exists idx_transactions_user_type_cat on public.transactions (user_id, type, category);

-- -----------------------------------------------------------------------------
-- 16. budgets (supports existing FinancePage monthly cap feature)
-- -----------------------------------------------------------------------------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  category text not null check (char_length(trim(category)) > 0),
  limit_amount numeric(14, 2) not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month, category)
);

create index if not exists idx_budgets_user_month on public.budgets (user_id, month);
