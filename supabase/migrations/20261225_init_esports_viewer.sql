-- Migration: init_esports_viewer_schema
-- Applied to Supabase project: esports-viewer (vrcbhdbcuunkafxsweaa)

create schema if not exists private;

-- 1. User profiles & notification preferences
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  notify_browser boolean not null default true,
  notify_minutes_before integer not null default 15
    check (notify_minutes_before >= 0 and notify_minutes_before <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Linked / followed esports teams per user
create table if not exists public.favorite_teams (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  team_id integer not null,
  team_name text not null,
  team_acronym text,
  team_logo text,
  team_color text,
  game_slug text,
  notify_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  constraint favorite_teams_user_team_unique unique (user_id, team_id)
);

-- 3. User notifications history (live alerts, upcoming reminders, results)
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  event_key text not null,
  match_id integer,
  team_id integer,
  title text not null,
  body text not null,
  type text not null check (type in ('live', 'upcoming', 'result', 'info')),
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint notifications_user_event_unique unique (user_id, event_key)
);

-- Performance indexes
create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id)
  where is_read = false;

-- Updated_at trigger helper
create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function private.set_updated_at();

-- Auto-create profile when a new user registers in auth.users
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, 'Jogador'), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

-- Explicit Data API grants
revoke all on public.profiles from anon;
revoke all on public.favorite_teams from anon;
revoke all on public.notifications from anon;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.favorite_teams to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.favorite_teams enable row level security;
alter table public.notifications enable row level security;

-- RLS Policies: profiles
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- RLS Policies: favorite_teams
create policy "favorite_teams_select_own"
  on public.favorite_teams for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "favorite_teams_insert_own"
  on public.favorite_teams for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "favorite_teams_update_own"
  on public.favorite_teams for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "favorite_teams_delete_own"
  on public.favorite_teams for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS Policies: notifications
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "notifications_insert_own"
  on public.notifications for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "notifications_delete_own"
  on public.notifications for delete
  to authenticated
  using ((select auth.uid()) = user_id);
