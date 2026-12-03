import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

/**
 * Presentational stat tile.
 *
 * Takes a pre-formatted value rather than a number so that formatting happens
 * once, on the server, with a fixed locale — otherwise the server and client
 * can disagree about thousands separators and React reports a hydration
 * mismatch.
 */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <div className={cn("bg-card rounded-xl border p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          {hint ? <p className="text-muted-foreground mt-1 text-xs">{hint}</p> : null}
        </div>
        <span className="bg-secondary text-secondary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
          <Icon className="size-4" />
        </span>
      </div>
    </div>
  );
}
