import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Mail, ShieldCheck, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/guard";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/auth/roles";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

export default async function DashboardPage() {
  const user = await requireUser();
  const isStaff = user.role === "admin" || user.role === "super_admin";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome back{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          This is the user area. Everything here is scoped to your own account by row-level
          security.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="gap-3 py-5">
          <CardContent className="flex flex-col gap-1.5">
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Mail className="size-3.5" />
              Email
            </span>
            <span className="truncate text-sm font-medium">{user.email ?? "—"}</span>
          </CardContent>
        </Card>

        <Card className="gap-3 py-5">
          <CardContent className="flex flex-col gap-1.5">
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <CalendarDays className="size-3.5" />
              Member since
            </span>
            <span className="text-sm font-medium">{formatDate(user.createdAt)}</span>
          </CardContent>
        </Card>

        <Card className="gap-3 py-5">
          <CardContent className="flex flex-col gap-1.5">
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <ShieldCheck className="size-3.5" />
              Role
            </span>
            <Badge variant={isStaff ? "default" : "secondary"} className="w-fit">
              {ROLE_LABELS[user.role]}
            </Badge>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What this role can do</CardTitle>
          <CardDescription>{ROLE_DESCRIPTIONS[user.role]}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground text-sm">
            {isStaff
              ? "Your account also has access to the admin area, where you can review all users and change roles."
              : "The admin area is not available to your role. If you navigate to it directly, you will get a 404 — not a permission error, because the route deliberately does not confirm that it exists."}
          </p>

          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/settings">
                <UserRound className="size-4" />
                Edit profile
              </Link>
            </Button>

            {isStaff ? (
              <Button asChild size="sm">
                <Link href="/admin">
                  Open admin area
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
