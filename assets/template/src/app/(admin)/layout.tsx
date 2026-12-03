import { cookies } from "next/headers";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requireRole } from "@/lib/auth/guard";
import { isSidebarCollapsed, SIDEBAR_COOKIE } from "@/lib/layout";

/**
 * Layout for the admin route group.
 *
 * Layer 2 of the authorization contract, and the authoritative role check for
 * everything rendered below `/admin`.
 *
 * `requireRole` throws `notFound()` rather than `forbidden()` for a signed-in
 * user with the wrong role. That is intentional: a 403 confirms the route
 * exists and tells a curious user exactly what to probe next. A 404 leaks
 * nothing.
 *
 * It does NOT protect Server Actions. Those are independently addressable POST
 * endpoints and must call `requireRole()` themselves — see (admin)/actions.ts.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("admin", "super_admin");
  const collapsed = isSidebarCollapsed((await cookies()).get(SIDEBAR_COOKIE)?.value);

  return (
    <DashboardShell
      role={user.role}
      defaultCollapsed={collapsed}
      user={{
        fullName: user.fullName,
        email: user.email,
        avatarUrl: user.avatarUrl,
        role: user.role,
      }}
    >
      {children}
    </DashboardShell>
  );
}
