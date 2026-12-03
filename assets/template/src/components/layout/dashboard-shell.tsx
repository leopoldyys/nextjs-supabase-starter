"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu, type UserMenuProps } from "@/components/layout/user-menu";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { SIDEBAR_COOKIE, SIDEBAR_COOKIE_MAX_AGE } from "@/lib/layout";
import { APP_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/types/database";

/**
 * The one shell used by BOTH the user dashboard and the admin area.
 *
 * This is deliberate, and it is the template demonstrating its own component
 * reuse rule: there is no `AdminShell`. The only difference between the two
 * areas is the `role` prop, which changes the nav tree and the badge. See
 * AGENTS.md §8 (Component Registry).
 *
 * Collapse state is a prop, not local state read in an effect. The server
 * layout reads the cookie and passes `defaultCollapsed`, so the first paint is
 * already correct — no layout shift, and no setState-in-effect.
 */

export type DashboardShellProps = {
  role: AppRole;
  user: UserMenuProps;
  defaultCollapsed?: boolean;
  children: React.ReactNode;
};

export function DashboardShell({
  role,
  user,
  defaultCollapsed = false,
  children,
}: DashboardShellProps) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`;
  }

  return (
    <div className="bg-background min-h-dvh">
      {/* ---------- desktop sidebar ---------- */}
      <aside
        className={cn(
          "bg-sidebar text-sidebar-foreground fixed inset-y-0 left-0 z-30 hidden flex-col border-r transition-[width] duration-200 lg:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <SidebarHeader collapsed={collapsed} />

        <div className="flex-1 overflow-y-auto px-2 py-4">
          <SidebarNav role={role} compact={collapsed} />
        </div>

        <div className="border-sidebar-border border-t p-3">
          <div
            className={cn("flex items-center", collapsed ? "justify-center" : "justify-between")}
          >
            {collapsed ? null : (
              <Badge variant="secondary" className="text-xs">
                {ROLE_LABELS[role]}
              </Badge>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </Button>
          </div>
        </div>
      </aside>

      {/* ---------- mobile drawer ----------
          One Root, opened programmatically from the header button. Splitting
          the Trigger into a second Root would leave it controlling a dialog
          that has no content, which is the classic Radix mistake. */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarHeader collapsed={false} />
          <div className="px-2 py-4">
            <SidebarNav role={role} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      {/* ---------- content ---------- */}
      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-16" : "lg:pl-64",
        )}
      >
        <header className="bg-background/85 sticky top-0 z-20 flex h-14 items-center gap-2 border-b px-4 backdrop-blur">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </Button>

          <div className="flex-1" />
          <ThemeToggle />
          <UserMenu {...user} />
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

function SidebarHeader({ collapsed }: { collapsed: boolean }) {
  return (
    <div
      className={cn(
        "border-sidebar-border flex h-14 shrink-0 items-center border-b",
        collapsed ? "justify-center px-2" : "gap-2.5 px-4",
      )}
    >
      <Link href="/dashboard" className="flex items-center gap-2.5">
        <span className="bg-sidebar-primary text-sidebar-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-md text-sm font-bold">
          {APP_NAME.slice(0, 1).toUpperCase()}
        </span>
        {collapsed ? null : (
          <span className="truncate text-sm font-semibold tracking-tight">{APP_NAME}</span>
        )}
      </Link>
    </div>
  );
}
