import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guard";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/auth/roles";
import type { AppRole } from "@/types/database";

export const metadata: Metadata = { title: "Admin settings" };

const ROLES: AppRole[] = ["user", "admin", "super_admin"];

const MATRIX: { capability: string; roles: AppRole[] }[] = [
  { capability: "View own dashboard and profile", roles: ["user", "admin", "super_admin"] },
  { capability: "Edit own profile", roles: ["user", "admin", "super_admin"] },
  { capability: "View all users", roles: ["admin", "super_admin"] },
  { capability: "Grant or revoke the admin role", roles: ["admin", "super_admin"] },
  { capability: "Grant or revoke the super admin role", roles: ["super_admin"] },
  { capability: "View organizations across tenants", roles: ["super_admin"] },
];

export default async function AdminSettingsPage() {
  await requireRole("admin", "super_admin");

  const buildTarget = process.env.BUILD_TARGET ?? "vercel";

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Reference for how access is structured in this project. Changes to roles belong in the
          migrations, not here.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Role definitions</CardTitle>
          <CardDescription>One role per user, stored in a write-protected table.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {ROLES.map((role) => (
            <div key={role} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Badge variant={role === "user" ? "secondary" : "default"}>
                  {ROLE_LABELS[role]}
                </Badge>
                <code className="text-muted-foreground font-mono text-xs">{role}</code>
              </div>
              <p className="text-muted-foreground text-sm">{ROLE_DESCRIPTIONS[role]}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Capability matrix</CardTitle>
          <CardDescription>
            Enforced by row-level security. The guards are for navigation, not enforcement.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Capability</TableHead>
                {ROLES.map((role) => (
                  <TableHead key={role} className="text-center">
                    {ROLE_LABELS[role]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {MATRIX.map((row) => (
                <TableRow key={row.capability}>
                  <TableCell className="whitespace-normal">{row.capability}</TableCell>
                  {ROLES.map((role) => (
                    <TableCell key={role} className="text-center">
                      {row.roles.includes(role) ? (
                        <span className="text-success text-sm font-medium">Yes</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Build target</CardTitle>
          <CardDescription>Read from the BUILD_TARGET environment variable.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="text-muted-foreground">Current target</span>
            <code className="bg-muted rounded px-2 py-1 font-mono text-xs">{buildTarget}</code>
          </div>
          <Separator />
          <p className="text-muted-foreground text-xs">
            Only image optimisation and this banner differ between targets. If you find a third
            difference, it belongs in the documented list in next.config.ts — not as another
            conditional.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
