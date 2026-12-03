import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { APP_NAME } from "@/lib/site";

/**
 * Auth layout: brand panel on the left, form on the right.
 *
 * The panel is decorative, so it is hidden below `lg` rather than stacked —
 * on a phone the form is the only thing that matters, and a full-height navy
 * block above it just pushes the inputs below the fold.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="bg-primary text-primary-foreground relative hidden flex-col justify-between overflow-hidden p-10 lg:flex">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="bg-primary-foreground text-primary flex size-7 items-center justify-center rounded-md text-sm font-bold">
            {APP_NAME.slice(0, 1).toUpperCase()}
          </span>
          <span className="text-sm font-semibold tracking-tight">{APP_NAME}</span>
        </Link>

        <div className="max-w-sm">
          <ShieldCheck className="mb-5 size-7 opacity-70" />
          <p className="text-2xl leading-snug font-medium tracking-tight text-balance">
            Roles enforced at four layers, with the database as the last word.
          </p>
          <p className="text-primary-foreground/70 mt-4 text-sm">
            Admin routes return 404 to users who should not see them, admin components cannot be
            imported into user pages, and every table is protected by row-level security.
          </p>
        </div>

        <p className="text-primary-foreground/50 text-xs">
          Built with Next.js, shadcn/ui and Supabase.
        </p>
      </aside>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md text-sm font-bold">
              {APP_NAME.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-sm font-semibold tracking-tight">{APP_NAME}</span>
          </Link>

          {children}
        </div>
      </div>
    </div>
  );
}
