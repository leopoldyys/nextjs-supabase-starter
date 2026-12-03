"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, navForRole } from "@/lib/nav";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/types/database";

/**
 * Role-filtered navigation.
 *
 * `navForRole` drops every item the role cannot see, and then drops sections
 * that became empty. A plain user's DOM therefore contains no `/admin` link at
 * all — this is a rendering decision, not a CSS trick, and not a security
 * boundary either (see AGENTS.md §7).
 *
 * `compact` renders icons only, for the collapsed desktop rail. Labels are
 * moved into `title` + `aria-label` so the items stay discoverable and
 * screen-reader accessible.
 */
export function SidebarNav({
  role,
  compact = false,
  onNavigate,
}: {
  role: AppRole;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const sections = navForRole(role);

  return (
    <nav className="flex flex-col gap-6" aria-label="Main">
      {sections.map((section, index) => (
        <div key={section.label ?? `section-${index}`} className="flex flex-col gap-1">
          {section.label && !compact ? (
            <p className="text-muted-foreground px-3 pb-1 text-xs font-medium tracking-wide uppercase">
              {section.label}
            </p>
          ) : null}

          {section.label && compact ? (
            <div className="bg-sidebar-border mx-2 mb-1 h-px" aria-hidden />
          ) : null}

          {section.items.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={compact ? item.label : undefined}
                aria-label={compact ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center rounded-md text-sm transition-colors",
                  "focus-visible:ring-ring/50 focus-visible:ring-2 focus-visible:outline-none",
                  compact ? "justify-center px-0 py-2" : "gap-2.5 px-3 py-2",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <item.icon className="size-4 shrink-0" />
                {compact ? null : <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
