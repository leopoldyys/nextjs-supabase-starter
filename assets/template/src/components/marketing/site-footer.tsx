import Link from "next/link";
import { APP_NAME } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="container-page flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded text-xs font-bold">
            {APP_NAME.slice(0, 1).toUpperCase()}
          </span>
          <span className="text-muted-foreground text-sm">
            {APP_NAME} · Built with Next.js and Supabase
          </span>
        </div>

        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-label="Footer">
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Create account
          </Link>
          <a
            href="/api/health"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Health
          </a>
        </nav>
      </div>
    </footer>
  );
}
