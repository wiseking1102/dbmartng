import { notify } from "@/lib/notify";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALL_PERMISSION_KEYS } from "@/lib/permissions";
import { authenticateFullAdmin } from "@/lib/auth/admin-auth";

// GET /api/admin/sub-admins — Fetch all sub-admins with user info and permissions
export async function GET(request: Request) {
  try {
    const caller = await authenticateFullAdmin(request);

    if (!caller) {
      return NextResponse.json(
        { error: "Admin authentication required" },
        { status: 401 }
      );
    }

    const adminClient = createAdminClient();

    const { data: subAdmins, error } = await adminClient
      .from("sub_admins")
      .select(`
        *,
        users!sub_admins_user_id_fkey(id, email, full_name, avatar_url, role, created_at),
        invited_by_user:users!sub_admins_invited_by_fkey(id, email, full_name),
        sub_admin_permissions(id, permission_key, granted)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Sub-admins fetch error:", error);
      return NextResponse.json(
        { error: "Failed to fetch sub-admins" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data: subAdmins });
  } catch (err) {
    console.error("Sub-admins fetch error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST /api/admin/sub-admins — Invite a new sub-admin
export async function POST(request: Request) {
  try {
    const caller = await authenticateFullAdmin(request);

    if (!caller) {
      return NextResponse.json(
        { error: "Admin authentication required" },
        { status: 401 }
      );
    }

    if (caller.role !== "admin") {
      return NextResponse.json(
        { error: "Only full admins can manage sub-admins" },
        { status: 403 }
      );
    }

    const raw = await request.json();
    const body = { ...raw, adminUserId: caller.id, createdBy: caller.id, invitedBy: caller.id };
    const { email, invitedBy, permissions } = body;
    // email: email of the user to promote to sub-admin (must exist in users table)
    // invitedBy: admin user id
    // permissions: array of permission keys to grant

    if (!email || !invitedBy) {
      return NextResponse.json(
        { error: "email and invitedBy are required" },
        { status: 400 }
      );
    }

    if (!permissions || !Array.isArray(permissions) || permissions.length === 0) {
      return NextResponse.json(
        { error: "At least one permission must be granted" },
        { status: 400 }
      );
    }

    // Validate permission keys against known definitions
    const invalidKeys = permissions.filter(
      (k: string) => !ALL_PERMISSION_KEYS.includes(k)
    );
    if (invalidKeys.length > 0) {
      return NextResponse.json(
        { error: `Invalid permission keys: ${invalidKeys.join(", ")}` },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    // Find the user by email
    const { data: existingUser } = await (adminClient
      .from("users")
      .select("id, email, role")
      .eq("email", email)
      .maybeSingle() as never) as unknown as { data: { id: string; email: string | null; role: string } | null };

    if (!existingUser) {
      return NextResponse.json(
        { error: "No user found with this email. The user must first sign up on the platform." },
        { status: 404 }
      );
    }

    // Check if already a sub-admin or admin
    if (existingUser.role === "admin") {
      return NextResponse.json(
        { error: "This user is already a full admin" },
        { status: 409 }
      );
    }

    // Check if already invited as sub-admin
    const { data: existingSubAdmin } = await (adminClient
      .from("sub_admins")
      .select("id, status, previous_role")
      .eq("user_id", (existingUser as unknown as { id: string }).id)
      .maybeSingle() as never) as unknown as { data: { id: string; status: string; previous_role: string | null } | null };

    if (existingSubAdmin) {
      if (existingSubAdmin.status === "revoked") {
        // Re-invite: restore the staff role, then require a fresh activation.
        const { error: roleRestoreError } = await adminClient
          .from("users")
          .update({ role: "sub_admin" } as never)
          .eq("id", existingUser.id);

        if (roleRestoreError) {
          console.error("Sub-admin role restore error:", roleRestoreError);
          return NextResponse.json({ error: "Failed to restore sub-admin access" }, { status: 500 });
        }

        const { data: updated, error: updateError } = await (adminClient
          .from("sub_admins")
          .update({ status: "invited" } as never)
          .eq("id", (existingSubAdmin as unknown as { id: string }).id)
          .select()
          .single() as never) as unknown as { data: { id: string } | null; error: any };

        if (updateError) {
          console.error("Sub-admin re-invite error:", updateError);
          await adminClient.from("users").update({ role: existingUser.role } as never).eq("id", existingUser.id);
          return NextResponse.json(
            { error: "Failed to re-invite sub-admin" },
            { status: 500 }
          );
        }

        // Replace permissions only after confirming old grants were removed.
        const { error: deletePermissionsError } = await adminClient
          .from("sub_admin_permissions")
          .delete()
          .eq("sub_admin_id", (existingSubAdmin as unknown as { id: string }).id);

        if (deletePermissionsError) {
          console.error("Sub-admin re-invite permission cleanup error:", deletePermissionsError);
          await adminClient.from("sub_admins").update({ status: "revoked" } as never).eq("id", existingSubAdmin.id);
          await adminClient.from("users").update({ role: existingUser.role } as never).eq("id", existingUser.id);
          return NextResponse.json({ error: "Could not safely replace this sub-admin's permissions" }, { status: 500 });
        }

        const permInserts = permissions.map((key: string) => ({
          sub_admin_id: (existingSubAdmin as unknown as { id: string }).id,
          permission_key: key,
          granted: true,
        }));

        const { error: permError } = await adminClient
          .from("sub_admin_permissions")
          .insert(permInserts as never);

        if (permError) {
          console.error("Sub-admin permissions insert error:", permError);
          await adminClient.from("sub_admin_permissions").delete().eq("sub_admin_id", existingSubAdmin.id);
          await adminClient.from("sub_admins").update({ status: "revoked" } as never).eq("id", existingSubAdmin.id);
          await adminClient.from("users").update({ role: existingUser.role } as never).eq("id", existingUser.id);
          return NextResponse.json({ error: "Could not save the new sub-admin permissions" }, { status: 500 });
        }

        // Audit log
        await adminClient.from("admin_audit_log").insert({
          admin_user_id: invitedBy,
          action: "sub_admin_reinvited",
          target_id: (updated as unknown as { id: string }).id,
          new_value: { status: "invited", permissions, user_email: email },
        } as never);

        await notify({
          userId: existingUser.id,
          type: "sub_admin_invited",
          title: "You've been invited as a DBMart sub-admin",
          body: "You now have staff access. Sign in and open the admin dashboard to start. Your menu shows only the areas you've been given permission for.",
          url: "/dashboard/admin",
          ctaLabel: "Open admin dashboard",
        });

        return NextResponse.json({
          success: true,
          message: "Sub-admin re-invited successfully",
          data: updated,
        });
      }

      return NextResponse.json(
        { error: `This user is already a sub-admin (status: ${existingSubAdmin.status})` },
        { status: 409 }
      );
    }

    // Update the user's role to sub_admin
    const { error: roleUpdateError } = await adminClient
      .from("users")
      .update({ role: "sub_admin" } as never)
      .eq("id", existingUser.id);

    if (roleUpdateError) {
      console.error("User role update error:", roleUpdateError);
      return NextResponse.json(
        { error: "Failed to update user role" },
        { status: 500 }
      );
    }

    // Create sub-admin record
    const { data: newSubAdmin, error: subAdminError } = await adminClient
      .from("sub_admins")
      .insert({
        user_id: existingUser.id,
        invited_by: invitedBy,
        status: "invited",
        previous_role: existingUser.role,
      } as never)
      .select()
      .single();

    if (subAdminError) {
      console.error("Sub-admin creation error:", subAdminError);
      // Rollback role change
      await adminClient
        .from("users")
        .update({ role: existingUser.role } as never)
        .eq("id", existingUser.id);
      return NextResponse.json(
        { error: "Failed to create sub-admin" },
        { status: 500 }
      );
    }

    // Grant permissions
    const permInserts = permissions.map((key: string) => ({
      sub_admin_id: (newSubAdmin as unknown as { id: string }).id,
      permission_key: key,
      granted: true,
    }));

    const { error: permError } = await adminClient
      .from("sub_admin_permissions")
      .insert(permInserts as never);

    if (permError) {
      console.error("Sub-admin permissions insert error:", permError);
      await adminClient.from("sub_admin_permissions").delete().eq("sub_admin_id", (newSubAdmin as unknown as { id: string }).id);
      await adminClient.from("sub_admins").delete().eq("id", (newSubAdmin as unknown as { id: string }).id);
      await adminClient.from("users").update({ role: existingUser.role } as never).eq("id", existingUser.id);
      return NextResponse.json({ error: "Failed to grant the requested permissions. No sub-admin access was created." }, { status: 500 });
    }

    // Audit log
    await adminClient.from("admin_audit_log").insert({
      admin_user_id: invitedBy,
      action: "sub_admin_invited",
      target_id: (newSubAdmin as unknown as { id: string }).id,
      new_value: { status: "invited", permissions, user_email: email },
    } as never);

    await notify({
      userId: existingUser.id,
      type: "sub_admin_invited",
      title: "You've been invited as a DBMart sub-admin",
      body: "You now have staff access. Sign in and open the admin dashboard to start. Your menu shows only the areas you've been given permission for.",
      url: "/dashboard/admin",
      ctaLabel: "Open admin dashboard",
    });

    return NextResponse.json({
      success: true,
      message: "Sub-admin invited successfully",
      data: newSubAdmin,
    });
  } catch (err) {
    console.error("Sub-admin invite error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/sub-admins — Update sub-admin status or permissions
export async function PATCH(request: Request) {
  try {
    const caller = await authenticateFullAdmin(request);

    if (!caller) {
      return NextResponse.json(
        { error: "Admin authentication required" },
        { status: 401 }
      );
    }


    if (caller.role !== "admin") {
      return NextResponse.json(
        { error: "Only full admins can manage sub-admins" },
        { status: 403 }
      );
    }

    const raw = await request.json();
    const body = { ...raw, adminUserId: caller.id, createdBy: caller.id, invitedBy: caller.id };
    const { subAdminId, action, adminUserId, permissions } = body;
    // action: "activate" | "revoke" | "update_permissions"
    // permissions: array of permission keys (for update_permissions action)

    if (!subAdminId || !action || !adminUserId) {
      return NextResponse.json(
        { error: "subAdminId, action, and adminUserId are required" },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    // Fetch current sub-admin for audit logging
    const { data: existing } = await adminClient
      .from("sub_admins")
      .select("*, users!sub_admins_user_id_fkey(id, email, role)")
      .eq("id", subAdminId)
      .single();

    if (!existing) {
      return NextResponse.json(
        { error: "Sub-admin not found" },
        { status: 404 }
      );
    }

    const subAdmin = existing as unknown as {
      id: string;
      user_id: string;
      status: string;
      previous_role: string | null;
      users: { id: string; email: string | null; role: string };
    };

    if (action === "activate") {
      if (subAdmin.status === "active") {
        return NextResponse.json(
          { error: "Sub-admin is already active" },
          { status: 409 }
        );
      }
      if (subAdmin.status !== "invited") {
        return NextResponse.json(
          { error: "Re-invite this sub-admin before activating the account" },
          { status: 409 }
        );
      }

      const { data, error } = await adminClient
        .from("sub_admins")
        .update({ status: "active" } as never)
        .eq("id", subAdminId)
        .select()
        .single();

      if (error) {
        console.error("Sub-admin activate error:", error);
        return NextResponse.json(
          { error: "Failed to activate sub-admin" },
          { status: 500 }
        );
      }

      // Audit log
      await adminClient.from("admin_audit_log").insert({
        admin_user_id: adminUserId,
        action: "sub_admin_activated",
        target_id: subAdminId,
        old_value: { status: subAdmin.status },
        new_value: { status: "active" },
      } as never);

      await notify({ userId: subAdmin.user_id, type: "sub_admin_activated", title: "Your sub-admin access is active", body: "An admin activated your staff access on DBMart.", url: "/dashboard/admin", ctaLabel: "Open admin dashboard" });

      return NextResponse.json({
        success: true,
        message: "Sub-admin activated",
        data,
      });
    }

    if (action === "revoke") {
      if (subAdmin.status === "revoked") {
        return NextResponse.json(
          { error: "Sub-admin is already revoked" },
          { status: 409 }
        );
      }

      const { data, error } = await adminClient
        .from("sub_admins")
        .update({ status: "revoked" } as never)
        .eq("id", subAdminId)
        .select()
        .single();

      if (error) {
        console.error("Sub-admin revoke error:", error);
        return NextResponse.json(
          { error: "Failed to revoke sub-admin" },
          { status: 500 }
        );
      }

      // Restore the exact account role captured when this staff record was created.
      // Older records without previous_role use vendor-profile presence as a fallback.
      let restoredRole = subAdmin.previous_role;
      if (restoredRole !== "vendor" && restoredRole !== "buyer") {
        const { data: vendorProfile, error: vendorProfileError } = await adminClient
          .from("vendor_profiles")
          .select("id")
          .eq("user_id", subAdmin.user_id)
          .maybeSingle();

        if (vendorProfileError) {
          console.error("Could not determine the revoked sub-admin's original role:", vendorProfileError);
        } else {
          restoredRole = vendorProfile ? "vendor" : "buyer";
        }
      }

      if (restoredRole === "vendor" || restoredRole === "buyer") {
        const { error: roleRestoreError } = await adminClient
          .from("users")
          .update({ role: restoredRole } as never)
          .eq("id", subAdmin.user_id);
        if (roleRestoreError) console.error("Sub-admin role restore error:", roleRestoreError);
      }

      // Audit log
      await adminClient.from("admin_audit_log").insert({
        admin_user_id: adminUserId,
        action: "sub_admin_revoked",
        target_id: subAdminId,
        old_value: { status: subAdmin.status },
        new_value: { status: "revoked" },
      } as never);

      await notify({ userId: subAdmin.user_id, type: "sub_admin_revoked", title: "Your sub-admin access was removed", body: "An admin removed your staff access on DBMart. Contact the admin team if you think this is a mistake.", tone: "alert" });

      return NextResponse.json({
        success: true,
        message: "Sub-admin revoked",
        data,
      });
    }

    if (action === "update_permissions") {
      if (!Array.isArray(permissions) || permissions.length === 0) {
        return NextResponse.json(
          { error: "At least one permission is required" },
          { status: 400 }
        );
      }

      const invalidPermissions = permissions.filter(
        (key: unknown) => typeof key !== "string" || !ALL_PERMISSION_KEYS.includes(key)
      );
      if (invalidPermissions.length) {
        return NextResponse.json({ error: "One or more permission keys are invalid" }, { status: 400 });
      }

      // Delete all existing permissions; do not continue if cleanup fails.
      const { error: deleteError } = await adminClient
        .from("sub_admin_permissions")
        .delete()
        .eq("sub_admin_id", subAdminId);
      if (deleteError) {
        console.error("Permissions cleanup error:", deleteError);
        return NextResponse.json({ error: "Could not clear the previous permissions" }, { status: 500 });
      }

      // Insert new permissions
      const permInserts = permissions.map((key: string) => ({
        sub_admin_id: subAdminId,
        permission_key: key,
        granted: true,
      }));

      const { error: permError } = await adminClient
        .from("sub_admin_permissions")
        .insert(permInserts as never);

      if (permError) {
        console.error("Permissions update error:", permError);
        await adminClient.from("sub_admin_permissions").delete().eq("sub_admin_id", subAdminId);
        return NextResponse.json(
          { error: "Failed to update permissions. Existing grants were cleared for safety; please retry." },
          { status: 500 }
        );
      }

      // Audit log
      await adminClient.from("admin_audit_log").insert({
        admin_user_id: adminUserId,
        action: "sub_admin_permissions_updated",
        target_id: subAdminId,
        new_value: { permissions },
      } as never);

      await notify({ userId: subAdmin.user_id, type: "sub_admin_permissions", title: "Your sub-admin permissions changed", body: "An admin updated what you can do in the DBMart admin dashboard.", url: "/dashboard/admin" });

      return NextResponse.json({
        success: true,
        message: "Permissions updated",
      });
    }

    return NextResponse.json(
      { error: "Invalid action. Use: activate, revoke, update_permissions" },
      { status: 400 }
    );
  } catch (err) {
    console.error("Sub-admin update error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
