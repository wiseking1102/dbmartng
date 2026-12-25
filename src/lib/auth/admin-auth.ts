import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestUser } from "@/lib/auth/session-user";

type AdminUser = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: "admin" | "sub_admin";
};

export async function authenticateAdmin(
  request: Request,
  requiredPermission?: string
): Promise<AdminUser | null> {
  try {
    const supabase = createAdminClient() as any;
    const user = await getRequestUser(request);

    if (!user) {
      return null;
    }

    const {
      data: profileData,
      error: profileError,
    } = await supabase
      .from("users")
      .select("role, full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profileData) {
      return null;
    }

    const role = profileData.role as string | null;

    if (role !== "admin" && role !== "sub_admin") {
      return null;
    }

    if (role === "sub_admin") {
      const { data: activeStaff, error: staffError } = await supabase
        .from("sub_admins")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .maybeSingle();

      if (staffError || !activeStaff) return null;
    }

    if (requiredPermission && role !== "admin") {
      const { data: permitted } = await supabase
        .from("sub_admin_permissions")
        .select(
          "id, granted, sub_admins!inner(user_id, status)"
        )
        .eq("permission_key", requiredPermission)
        .eq("granted", true)
        .eq("sub_admins.user_id", user.id)
        .eq("sub_admins.status", "active")
        .limit(1);

      const rows =
        (permitted as unknown as { id: string }[] | null) || [];

      if (rows.length === 0) {
        return null;
      }
    }

    return {
      id: user.id,
      email: user.email ?? null,
      full_name: profileData.full_name ?? null,
      role: role as "admin" | "sub_admin",
    };
  } catch (error) {
    console.error("Admin authentication error:", error);
    return null;
  }
}

/** Full-admin gate for sensitive platform-wide controls. */
export async function authenticateFullAdmin(request: Request): Promise<AdminUser | null> {
  const admin = await authenticateAdmin(request);
  return admin?.role === "admin" ? admin : null;
}
