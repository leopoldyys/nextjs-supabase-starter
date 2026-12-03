import Link from "next/link";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/site";

/**
 * Marketing header.
 *
 * Always renders the signed-out state. Checking the session here would make
 * the homepage dynamic on every request for a purely cosmetic difference, and
 * would defeat static rendering of the one page that should be cacheable.
 * A signed-in visitor can still reach the dashboard from the URL or the
 * auth pages, which do redirect them.
 */
export function SiteHeader() {
  return (
    <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md text-sm font-bold">
            {APP_NAME.slice(0, 1).toUpperCase()}
          </span>
          <span className="text-sm font-semibold tracking-tight">{APP_NAME}</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Sections">
          <Link
            href="#features"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Features
          </Link>
          <Link
            href="#access"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Access control
          </Link>
          <Link
            href="#deploy"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Deploy
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
