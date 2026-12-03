import type { ComponentType } from "react";
import { Building2, LayoutDashboard, Settings, ShieldCheck, UserRound, Users } from "lucide-react";
import { SAAS_ENABLED } from "@/lib/features";
import type { AppRole } from "@/types/database";

/**
 * Single source of truth for navigation.
 *
 * The sidebar is rendered once for every authenticated user; what changes is
 * which sections survive `navForRole()`. A plain user's nav tree contains no
 * reference to admin routes at all — the links are never rendered, not merely
 * hidden with CSS.
 *
 * Adding a route means adding an entry here. The admin pages and this file must
 * agree, or a role will see a link to a 404.
 *
 * Icon components are referenced here rather than passed down from a Server
 * Component, because component references cannot cross the server/client
 * boundary as props. This module is imported directly by the client shell.
 */

type IconComponent = ComponentType<{ className?: string }>;

export type NavItem = {
  label: string;
  href: string;
  icon: IconComponent;
  /** Roles that may see this item. Must match the guard on the page itself. */
  roles: AppRole[];
  /** Highlights only on an exact path match (used for index routes). */
  exact?: boolean;
};

export type NavSection = {
  label?: string;
  items: NavItem[];
};

const EVERYONE: AppRole[] = ["user", "admin", "super_admin"];
const STAFF: AppRole[] = ["admin", "super_admin"];

/**
 * Platform-wide tenant management.
 *
 * Only rendered when SAAS_ENABLED is true. In a non-SaaS project the scaffold
 * sets that flag to false and removes `app/(admin)/admin/organizations/`, so
 * this branch is dead code the bundler drops — it stays here rather than being
 * stripped so the file has one shape in both variants.
 */
const PLATFORM_SECTION: NavSection = {
  label: "Platform",
  items: [
    {
      label: "Organizations",
      href: "/admin/organizations",
      icon: Building2,
      roles: ["super_admin"],
    },
  ],
};

export const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        label: "Overview",
        href: "/dashboard",
        icon: LayoutDashboard,
        roles: EVERYONE,
        exact: true,
      },
      {
        label: "Account",
        href: "/dashboard/settings",
        icon: UserRound,
        roles: EVERYONE,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Admin home",
        href: "/admin",
        icon: ShieldCheck,
        roles: STAFF,
        exact: true,
      },
      {
        label: "Users",
        href: "/admin/users",
        icon: Users,
        roles: STAFF,
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: Settings,
        roles: STAFF,
      },
    ],
  },
  ...(SAAS_ENABLED ? [PLATFORM_SECTION] : []),
];

/** Sections this role can see, with empty sections dropped. */
export function navForRole(role: AppRole): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);
}

/** Is `href` the active route? Exact items match only themselves. */
export function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
