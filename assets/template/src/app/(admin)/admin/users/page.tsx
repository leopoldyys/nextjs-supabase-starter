import type { Metadata } from "next";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RoleSelectForm } from "@/components/admin/role-select-form";
import { requireRole } from "@/lib/auth/guard";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { formatDate, initials } from "@/lib/utils";
import type { AppRole } from "@/types/database";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const actor = await requireRole("admin", "super_admin");
  const supabase = await createClient();

  // Two queries rather than a join: PostgREST can embed `user_roles` via the
  // FK on user_id, but the RLS staff policy already permits reading both
  // tables wholesale, so merging in memory is simpler and just as cheap at
  // this scale.
  const [profilesResult, rolesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("user_roles").select("user_id, role"),
  ]);

  const roleByUser = new Map<string, AppRole>(
    (rolesResult.data ?? []).map((row) => [row.user_id, row.role]),
  );

  const rows = (profilesResult.data ?? []).map((profile) => ({
    ...profile,
    role: roleByUser.get(profile.id) ?? ("user" as AppRole),
  }));

  const error = profilesResult.error ?? rolesResult.error;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Change a role and the database re-verifies that you are allowed to. Showing up to 200
          accounts.
        </p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load users</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All accounts</CardTitle>
          <CardDescription>
            Your own row is locked. The last super admin cannot be demoted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">No accounts yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Change role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="bg-secondary text-secondary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                          {initials(row.full_name, row.email)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {row.full_name || "Unnamed"}
                            {row.id === actor.id ? (
                              <span className="text-muted-foreground ml-1.5 text-xs">(you)</span>
                            ) : null}
                          </p>
                          <p className="text-muted-foreground truncate text-xs">{row.email}</p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-muted-foreground text-sm">
                      {formatDate(row.created_at)}
                    </TableCell>

                    <TableCell>
                      <Badge variant={row.role === "user" ? "secondary" : "default"}>
                        {ROLE_LABELS[row.role]}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex justify-end">
                        <RoleSelectForm
                          userId={row.id}
                          currentRole={row.role}
                          actorRole={actor.role}
                          isSelf={row.id === actor.id}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
