import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateAdmin } from "@/lib/auth/admin-auth";
import { clearSettingsCache } from "@/lib/platform-settings";
import { revalidatePath } from "next/cache";

// GET /api/admin/settings — Fetch all platform settings
export async function GET(request: Request) {
  try {
    const admin = await authenticateAdmin(request);
    if (admin?.role !== "admin") {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }
    const adminClient = createAdminClient();

    const { data, error } = await adminClient
      .from("platform_settings")
      .select("*")
      .order("key");

    if (error) {
      return NextResponse.json(
        { error: "Failed to fetch settings" },
        { status: 500 }
      );
    }

    // Convert to a map for easy consumption by the UI
    const settings: Record<string, unknown> = {};
    const settingsMeta: Record<string, { updated_at: string; updated_by: string | null }> = {};
    (data || []).forEach((s: Record<string, unknown>) => {
      const key = s.key as string;
      settings[key] = s.value;
      settingsMeta[key] = {
        updated_at: s.updated_at as string,
        updated_by: (s.updated_by as string) || null,
      };
    });

    return NextResponse.json({ success: true, settings, meta: settingsMeta });
  } catch (err) {
    console.error("Settings fetch error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/settings — Update a setting
export async function PATCH(request: Request) {
  try {
    const admin = await authenticateAdmin(request);
    if (admin?.role !== "admin") {
      return NextResponse.json({ error: "Only full admins can change platform settings" }, { status: 403 });
    }
    const body = await request.json();
    const { key, value } = body;
    const adminUserId = admin.id;

    if (!key || value === undefined) {
      return NextResponse.json(
        { error: "key and value are required" },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    // Get current value for audit
    const { data: current } = await (adminClient
      .from("platform_settings")
      .select("value")
      .eq("key", key)
      .single() as never) as unknown as { data: { value: unknown } | null };

    const { error } = await adminClient
      .from("platform_settings")
      .upsert(
        { key, value, updated_at: new Date().toISOString(), updated_by: adminUserId } as never,
        { onConflict: "key" }
      );

    if (error) {
      return NextResponse.json(
        { error: "Failed to update setting" },
        { status: 500 }
      );
    }

    clearSettingsCache();
    for (const path of ["/", "/pricing", "/faq"]) revalidatePath(path);

    // Audit log
    await adminClient.from("admin_audit_log").insert({
      admin_user_id: adminUserId,
      action: "platform_settings_updated",
      target_id: key,
      // Never copy keys and secrets into the audit log.
      old_value: /key|secret/i.test(key) ? { changed: true } : current?.value || null,
      new_value: /key|secret/i.test(key) ? { changed: true } : value,
    } as never);

    return NextResponse.json({
      success: true,
      message: `Setting "${key}" updated successfully`,
    });
  } catch (err) {
    console.error("Settings update error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
