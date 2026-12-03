-- ============================================================================
-- 0002_policies.sql — role helpers, RLS policies, privileged role changes
--
-- Layer 4 of the four-layer authorization contract. Everything else
-- (proxy.ts, layout guards, import fencing) is UX and hygiene; THIS file is
-- the actual security boundary. A request that reaches PostgREST with a user
-- JWT is constrained only by what is below.
--
-- Rule: every table in `public` gets `enable row level security` AND at least
-- one policy. A table with RLS enabled and no policy is closed, which is safe
-- but usually a bug — so each one is deliberate and commented.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Role helpers
--
-- `security definer` + `stable` means these run once per statement as the
-- function owner (which bypasses RLS), so they can read `user_roles` without
-- recursing into its own policies. This is the standard fix for the
-- "infinite recursion detected in policy for relation" error.
-- ---------------------------------------------------------------------------

create or replace function private.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  );
$$;

create or replace function private.current_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.user_roles where user_id = auth.uid();
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role in ('admin', 'super_admin')
  );
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = 'super_admin'
  );
$$;

revoke all on function private.has_role(uuid, public.app_role) from public, anon;
revoke all on function private.current_role() from public, anon;
revoke all on function private.is_staff() from public, anon;
revoke all on function private.is_super_admin() from public, anon;

grant execute on function private.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function private.current_role() to authenticated, service_role;
grant execute on function private.is_staff() to authenticated, service_role;
grant execute on function private.is_super_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Privileged role mutation
--
-- The service-role key is NOT used in the request path. Instead this function
-- runs as its owner and re-checks the CALLER's own role, so a compromised
-- client cannot escalate by calling it directly.
--
-- Guards, in order:
--   1. must be authenticated
--   2. caller must be admin or super_admin
--   3. only a super_admin may grant super_admin
--   4. nobody may change their own role (prevents self-lockout and
--      self-promotion in one step)
--   5. the last remaining super_admin cannot be demoted
-- ---------------------------------------------------------------------------

create or replace function public.admin_set_role(_target uuid, _role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _actor      uuid := auth.uid();
  _actor_role public.app_role;
  _target_current public.app_role;
  _super_admins int;
begin
  if _actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select role into _actor_role from public.user_roles where user_id = _actor;

  if _actor_role is null or _actor_role not in ('admin', 'super_admin') then
    raise exception 'insufficient_privilege' using errcode = '42501';
  end if;

  if _role = 'super_admin' and _actor_role <> 'super_admin' then
    raise exception 'only a super_admin may grant super_admin' using errcode = '42501';
  end if;

  if _actor = _target then
    raise exception 'you cannot change your own role' using errcode = '22023';
  end if;

  select role into _target_current from public.user_roles where user_id = _target;
  if _target_current is null then
    raise exception 'target user has no role row' using errcode = 'P0002';
  end if;

  if _target_current = 'super_admin' and _role <> 'super_admin' then
    select count(*) into _super_admins
    from public.user_roles
    where role = 'super_admin';

    if _super_admins <= 1 then
      raise exception 'cannot demote the last super_admin' using errcode = '22023';
    end if;
  end if;

  update public.user_roles
     set role = _role,
         granted_at = now(),
         granted_by = _actor
   where user_id = _target;
end;
$$;

revoke all on function public.admin_set_role(uuid, public.app_role) from public, anon;
grant execute on function public.admin_set_role(uuid, public.app_role) to authenticated;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles: staff read all" on public.profiles;
create policy "profiles: staff read all"
  on public.profiles for select
  to authenticated
  using (private.is_staff());

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- No INSERT policy: rows are created by the SECURITY DEFINER trigger in 0001.
-- No DELETE policy: account deletion goes through auth.users cascade.

-- ---------------------------------------------------------------------------
-- user_roles
--
-- SELECT only. The absence of INSERT/UPDATE/DELETE policies is the whole
-- security design: even an admin cannot write this table directly, they must
-- call public.admin_set_role(), which enforces the guards above.
-- ---------------------------------------------------------------------------

alter table public.user_roles enable row level security;

drop policy if exists "user_roles: read own" on public.user_roles;
create policy "user_roles: read own"
  on public.user_roles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_roles: staff read all" on public.user_roles;
create policy "user_roles: staff read all"
  on public.user_roles for select
  to authenticated
  using (private.is_staff());

-- ---------------------------------------------------------------------------
-- Admin dashboard aggregates
--
-- The admin overview needs counts across all users. Doing that from the client
-- with an RLS-limited SELECT would only count what the admin can see, so this
-- view is defined with `security_invoker = false` and is itself guarded by a
-- policy-like check in the function body.
-- ---------------------------------------------------------------------------

create or replace function public.admin_stats()
returns table (
  total_users   bigint,
  total_admins  bigint,
  new_this_week bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.profiles),
    (select count(*) from public.user_roles where role in ('admin', 'super_admin')),
    (select count(*) from public.profiles where created_at > now() - interval '7 days')
  where private.is_staff();
$$;

revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;
