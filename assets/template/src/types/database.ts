/**
 * Database types.
 *
 * Hand-maintained to match `supabase/migrations/*`. Regenerate from the live
 * schema once your project is linked:
 *
 *   pnpm db:types
 *
 * `pnpm typecheck` will not catch drift between this file and the migrations —
 * if a column is renamed in SQL, regenerate rather than hand-editing.
 *
 * Organization and membership types are present only in SaaS mode; the scaffold
 * removes them, along with their tables, when the project is created without
 * --saas.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type AppRole = "user" | "admin" | "super_admin";
/* saas:start */
export type OrgRole = "member" | "admin";
/* saas:end */

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          user_id: string;
          role: AppRole;
          granted_at: string;
          granted_by: string | null;
        };
        Insert: {
          user_id: string;
          role?: AppRole;
          granted_at?: string;
          granted_by?: string | null;
        };
        Update: {
          user_id?: string;
          role?: AppRole;
          granted_at?: string;
          granted_by?: string | null;
        };
        Relationships: [];
      };
      /* saas:start */
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      memberships: {
        Row: {
          org_id: string;
          user_id: string;
          role: OrgRole;
          created_at: string;
        };
        Insert: {
          org_id: string;
          user_id: string;
          role?: OrgRole;
          created_at?: string;
        };
        Update: {
          org_id?: string;
          user_id?: string;
          role?: OrgRole;
          created_at?: string;
        };
        Relationships: [];
      };
      /* saas:end */
    };
    Views: { [_ in never]: never };
    Functions: {
      admin_set_role: {
        Args: { _target: string; _role: AppRole };
        Returns: undefined;
      };
      admin_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          total_users: number;
          total_admins: number;
          new_this_week: number;
        }[];
      };
    };
    Enums: {
      app_role: AppRole;
      /* saas:start */
      org_role: OrgRole;
      /* saas:end */
    };
    CompositeTypes: { [_ in never]: never };
  };
};

/** Convenience aliases — prefer these over repeating `Database["public"][...]`. */
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type UserRoleRow = Database["public"]["Tables"]["user_roles"]["Row"];
/* saas:start */
export type Organization = Database["public"]["Tables"]["organizations"]["Row"];
export type Membership = Database["public"]["Tables"]["memberships"]["Row"];
/* saas:end */
