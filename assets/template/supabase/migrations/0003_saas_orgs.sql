-- ============================================================================
-- 0003_saas_orgs.sql — multi-tenancy (SaaS mode only)
--
-- This file is REMOVED by the scaffold when --saas is not passed. Everything
-- here assumes organizations exist; the non-SaaS template has no tenant
-- concept at all and its RLS policies never mention org_id.
--
-- Two-level authorization from here on:
--   app_role   = what you are platform-wide   (user | admin | super_admin)
--   org_role   = what you are inside a tenant (member | admin)
-- A user can be a plain `user` platform-wide and an `admin` of their own org.
-- ============================================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'org_role') then
    create type public.org_role as enum ('member', 'admin');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  slug       text not null unique
             check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memberships (
  org_id     uuid not null references public.organizations (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.org_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create index if not exists memberships_user_idx on public.memberships (user_id);

drop trigger if exists organizations_touch_updated_at on public.organizations;
create trigger organizations_touch_updated_at
  before update on public.organizations
  for each row
  execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Tenant helpers (SECURITY DEFINER, so they do not recurse into memberships'
-- own policies when called from a memberships policy).
-- ---------------------------------------------------------------------------

create or replace function private.is_org_member(_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships
    where org_id = _org_id and user_id = auth.uid()
  );
$$;

create or replace function private.is_org_admin(_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships
    where org_id = _org_id and user_id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function private.is_org_member(uuid) from public, anon;
revoke all on function private.is_org_admin(uuid) from public, anon;
grant execute on function private.is_org_member(uuid) to authenticated, service_role;
grant execute on function private.is_org_admin(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Creator becomes org admin, atomically with the insert.
-- ---------------------------------------------------------------------------

create or replace function private.handle_new_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.memberships (org_id, user_id, role)
    values (new.id, new.created_by, 'admin')
    on conflict (org_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_organization_created on public.organizations;
create trigger on_organization_created
  after insert on public.organizations
  for each row
  execute function private.handle_new_organization();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;

drop policy if exists "organizations: member read" on public.organizations;
create policy "organizations: member read"
  on public.organizations for select
  to authenticated
  using (private.is_org_member(id) or private.is_staff());

drop policy if exists "organizations: authenticated create" on public.organizations;
create policy "organizations: authenticated create"
  on public.organizations for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "organizations: org admin update" on public.organizations;
create policy "organizations: org admin update"
  on public.organizations for update
  to authenticated
  using (private.is_org_admin(id) or private.is_staff())
  with check (private.is_org_admin(id) or private.is_staff());

drop policy if exists "organizations: org admin delete" on public.organizations;
create policy "organizations: org admin delete"
  on public.organizations for delete
  to authenticated
  using (private.is_org_admin(id) or private.is_super_admin());

-- memberships: you can see the roster of orgs you belong to, and nothing else.
drop policy if exists "memberships: member read" on public.memberships;
create policy "memberships: member read"
  on public.memberships for select
  to authenticated
  using (private.is_org_member(org_id) or private.is_staff());

drop policy if exists "memberships: org admin insert" on public.memberships;
create policy "memberships: org admin insert"
  on public.memberships for insert
  to authenticated
  with check (private.is_org_admin(org_id) or private.is_staff());

drop policy if exists "memberships: org admin update" on public.memberships;
create policy "memberships: org admin update"
  on public.memberships for update
  to authenticated
  using (private.is_org_admin(org_id) or private.is_staff())
  with check (private.is_org_admin(org_id) or private.is_staff());

drop policy if exists "memberships: org admin delete" on public.memberships;
create policy "memberships: org admin delete"
  on public.memberships for delete
  to authenticated
  using (private.is_org_admin(org_id) or private.is_staff());

comment on table public.organizations is
  'Tenant boundary. Every tenant-scoped table must carry org_id and filter on private.is_org_member().';
