-- ============================================================================
-- 0001_identity.sql — profiles and roles
--
-- Design notes that matter:
--
-- 1. `role` is NOT a column on `profiles`.
--    Users can UPDATE their own profile row. If the role lived there, a single
--    over-broad UPDATE policy would let any user make themselves an admin.
--    Privilege lives in `user_roles`, which has NO write policy at all — the
--    only way to write it is `public.admin_set_role()` in 0002.
--
-- 2. `private` schema holds helper functions.
--    PostgREST only exposes `public` (and `graphql_public`), so nothing in
--    `private` is callable over HTTP. It also keeps `has_role` out of the
--    generated TypeScript types.
--
-- 3. One role per user, enforced by the primary key on `user_id`.
-- ============================================================================

create schema if not exists private;

comment on schema private is
  'Internal helpers. Not exposed by PostgREST. Never reference from client code.';

revoke all on schema private from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('user', 'admin', 'super_admin');
  end if;
end $$;

comment on type public.app_role is
  'Application-wide role. super_admin exists so a platform operator can see across tenants; in non-SaaS projects it is simply never granted.';

-- ---------------------------------------------------------------------------
-- profiles — user-editable data only
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  -- Denormalised from auth.users. The `auth` schema is not exposed through
  -- PostgREST, so without this an admin user list can only show opaque UUIDs.
  -- Kept in sync by the trigger below; treat it as read-only in the app.
  email       text,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is
  'Public-facing user data. Deliberately contains NO privilege columns.';

-- ---------------------------------------------------------------------------
-- user_roles — privilege. Write-protected by omission of policies.
-- ---------------------------------------------------------------------------

create table if not exists public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null default 'user',
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users (id) on delete set null
);

comment on table public.user_roles is
  'Source of truth for authorization. No INSERT/UPDATE/DELETE policy exists on purpose: writes must go through public.admin_set_role().';

create index if not exists user_roles_role_idx on public.user_roles (role);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row
  execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Auth bootstrap: every new auth user gets a profile and a 'user' role.
--
-- SECURITY DEFINER is required because this runs in the context of the
-- `auth` schema's insert, where RLS on public tables would otherwise reject
-- the write. `set search_path = ''` prevents search-path injection.
--
-- The role assignment is hardcoded to 'user'. There is no email allow-list
-- here: bootstrapping the first admin is a deliberate manual step documented
-- in AGENTS.md §11, not an implicit trigger.
-- ---------------------------------------------------------------------------

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    ),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();
