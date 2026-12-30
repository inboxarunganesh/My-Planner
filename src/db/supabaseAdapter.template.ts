/**
 * Future Cloud Integration Blueprint (GitHub -> Vercel -> Supabase)
 * -----------------------------------------------------------------
 * My 2027 runs 100% local-first on IndexedDB via Dexie.js right now.
 * When you are ready to sync across devices with Supabase:
 *
 * 1. Create a Supabase project and run the SQL schema below.
 * 2. Install `@supabase/supabase-js`.
 * 3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to Vercel env vars.
 * 4. Implement `PlannerRepository` (from ./repository.ts) backed by Supabase
 *    and swap `export const repo = supabaseRepository`.
 *
 * Suggested PostgreSQL Schema:
 *
 * create table categories (id text primary key, user_id uuid references auth.users, name text not null, color text not null, icon text not null, scope text not null, is_default boolean default false);
 * create table events (id text primary key, user_id uuid references auth.users, title text not null, description text, notes text, start_date date not null, end_date date not null, start_time text, end_time text, all_day boolean default false, category_id text, color text, priority text, recurrence text, recurrence_end_date date, location text, created_at timestamptz, updated_at timestamptz);
 * create table birthdays (id text primary key, user_id uuid references auth.users, name text not null, birth_date date not null, relationship text, photo_url text, notes text, reminder_days_before int default 7, created_at timestamptz);
 * create table reminders (id text primary key, user_id uuid references auth.users, title text not null, description text, due_date date not null, due_time text, type text, linked_id text, recurrence text, completed boolean default false, completed_at timestamptz, priority text, notify boolean default true, created_at timestamptz);
 * create table habits (id text primary key, user_id uuid references auth.users, name text not null, description text, icon text, color text, frequency text, target_days_per_week int, custom_days int[], target_value numeric, target_unit text, category text, archived boolean default false, sort_order int, created_at timestamptz);
 * create table habit_logs (id text primary key, user_id uuid references auth.users, habit_id text references habits(id) on delete cascade, date date not null, status text not null, value numeric, note text, updated_at timestamptz, unique(habit_id, date));
 * create table goals (id text primary key, user_id uuid references auth.users, title text not null, description text, category text, period text, parent_goal_id text, start_date date, target_date date, priority text, progress int, status text, milestones jsonb, notes text, color text, created_at timestamptz, updated_at timestamptz);
 * create table tasks (id text primary key, user_id uuid references auth.users, title text not null, description text, due_date date, due_time text, priority text, category_id text, tags text[], subtasks jsonb, status text, recurrence text, completed_at timestamptz, sort_order int, created_at timestamptz, updated_at timestamptz);
 * create table notes (id text primary key, user_id uuid references auth.users, title text not null, content text, plain_text text, type text, date date, folder text, tags text[], pinned boolean default false, mood text, reflection jsonb, created_at timestamptz, updated_at timestamptz);
 * create table transactions (id text primary key, user_id uuid references auth.users, type text not null, amount numeric not null, category text not null, description text, date date not null, payment_method text, notes text, created_at timestamptz);
 * create table budgets (id text primary key, user_id uuid references auth.users, month text not null, category text not null, limit_amount numeric not null, unique(month, category));
 * create table user_settings (user_id uuid primary key references auth.users, profile_name text, theme text, accent_color text, week_starts_on int, date_format text, time_format text, timezone text default 'Asia/Kolkata', currency text default 'INR', notifications_enabled boolean default true);
 *
 * Enable Row Level Security (RLS) on every table with:
 *   using (auth.uid() = user_id) with check (auth.uid() = user_id);
 */

export const SUPABASE_READY = false
