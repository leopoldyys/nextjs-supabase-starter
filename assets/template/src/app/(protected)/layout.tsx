import { cookies } from "next/headers";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requireUser } from "@/lib/auth/guard";
import { isSidebarCollapsed, SIDEBAR_COOKIE } from "@/lib/layout";

/**
 * Layout for the user-facing dashboard.
 *
 * Layer 2 of the authorization contract. `requireUser()` runs here so that an
 * unauthenticated request is redirected even if `proxy.ts` is bypassed or
 * misconfigured — but note it guards *rendering*, not Server Actions. See the
 * warning in src/lib/auth/guard.ts.
 */
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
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
