import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck, UserPlus, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatCard } from "@/components/admin/stat-card";
import { requireRole } from "@/lib/auth/guard";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatNumber, initials } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHomePage() {
  const user = await requireRole("admin", "super_admin");
  const supabase = await createClient();

  const [statsResult, recentResult] = await Promise.all([
    supabase.rpc("admin_stats"),
    supabase
      .from("profiles")
      .select("id, email, full_name, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const stats = statsResult.data?.[0];
  const recent = recentResult.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Signed in as {ROLE_LABELS[user.role]}. Every query below is still filtered by row-level
            security — the guard only decides whether you get to see this page.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/admin/users">
            <Users className="size-4" />
            Manage users
          </Link>
        </Button>
      </div>

      {statsResult.error ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load statistics</AlertTitle>
          <AlertDescription>{statsResult.error.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total users"
          value={formatNumber(stats?.total_users ?? 0)}
          hint="Across all accounts"
          icon={Users}
        />
        <StatCard
          label="Administrators"
          value={formatNumber(stats?.total_admins ?? 0)}
          hint="admin and super_admin"
          icon={ShieldCheck}
        />
        <StatCard
          label="New this week"
          value={formatNumber(stats?.new_this_week ?? 0)}
          hint="Signups in the last 7 days"
          icon={UserPlus}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent signups</CardTitle>
          <CardDescription>The five most recently created accounts.</CardDescription>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-muted-foreground text-sm">No accounts yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="bg-secondary text-secondary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                          {initials(row.full_name, row.email)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {row.full_name || "Unnamed"}
                          </p>
                          <p className="text-muted-foreground truncate text-xs">{row.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDate(row.created_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="gap-3 py-5">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground text-sm">
            Roles are changed through a database function that re-checks your own role, not by
            writing to the table. You cannot change your own role, and the last super admin cannot
            be demoted.
          </p>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/admin/users">
              Review roles
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
