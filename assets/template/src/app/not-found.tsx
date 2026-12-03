import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Global 404.
 *
 * This page is also what an authenticated non-admin sees when they request
 * /admin — the guard calls `notFound()` rather than `forbidden()`. Keep the copy
 * neutral: it must not read like "you are not allowed", because that would
 * confirm the route exists and is worth probing.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="text-muted-foreground font-mono text-xs tracking-widest">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">This page could not be found</h1>
      <p className="text-muted-foreground max-w-sm text-sm">
        The link may be broken, or the page may have moved. Check the address and try again.
      </p>
      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild>
          <Link href="/dashboard">Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
