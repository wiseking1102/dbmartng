import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authenticateFullAdmin } from "@/lib/auth/admin-auth";

const slugify = (s: string) => s.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Categories and subcategories (parent_id). Admins only.
export async function GET(request: Request) {
  const admin = await authenticateFullAdmin(request);
  if (admin?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  const db = createAdminClient() as any;
  const [{ data, error }, { data: counts }] = await Promise.all([
    db.from("categories").select("*").order("sort_order").order("name"),
    db.from("vendor_profiles").select("category_id"),
  ]);
  if (error) return NextResponse.json({ error: "Could not load categories" }, { status: 500 });
  const used: Record<string, number> = {};
  for (const v of (counts as { category_id: string | null }[]) ?? []) if (v.category_id) used[v.category_id] = (used[v.category_id] ?? 0) + 1;
  return NextResponse.json({ data: (data as any[]).map((c) => ({ ...c, vendor_count: used[c.id] ?? 0 })) });
}

export async function POST(request: Request) {
  const admin = await authenticateFullAdmin(request);
  if (admin?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 80) : "";
  if (name.length < 2) return NextResponse.json({ error: "Name must be at least 2 characters" }, { status: 400 });
  const db = createAdminClient() as any;
  const row = {
    name,
    slug: slugify(name),
    type: b.type === "service" ? "service" : "goods",
    icon: typeof b.icon === "string" && b.icon ? b.icon.slice(0, 8) : null,
    parent_id: typeof b.parentId === "string" && b.parentId ? b.parentId : null,
    description: typeof b.description === "string" ? b.description.slice(0, 300) : null,
  };
  const { data, error } = await db.from("categories").insert(row).select().single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "A category with that name already exists" : "Could not create category" }, { status: error.code === "23505" ? 409 : 500 });
  await db.from("admin_audit_log").insert({ admin_user_id: admin.id, action: "category_created", target_id: data.id, new_value: row });
  return NextResponse.json({ success: true, data });
}

export async function PATCH(request: Request) {
  const admin = await authenticateFullAdmin(request);
  if (admin?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = typeof b.id === "string" ? b.id : "";
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const patch: Record<string, unknown> = {};
  if (typeof b.name === "string" && b.name.trim().length >= 2) patch.name = b.name.trim().slice(0, 80);
  if (typeof b.icon === "string") patch.icon = b.icon.slice(0, 8) || null;
  if (typeof b.is_active === "boolean") patch.is_active = b.is_active;
  if (typeof b.sort_order === "number") patch.sort_order = Math.trunc(b.sort_order);
  if (b.type === "goods" || b.type === "service") patch.type = b.type;
  if ("parentId" in b) {
    if (b.parentId === id) return NextResponse.json({ error: "A category cannot be its own parent" }, { status: 400 });
    patch.parent_id = typeof b.parentId === "string" && b.parentId ? b.parentId : null;
  }
  if (!Object.keys(patch).length) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  const db = createAdminClient() as any;
  const { error } = await db.from("categories").update(patch).eq("id", id);
  if (error) return NextResponse.json({ error: "Could not update category" }, { status: 500 });
  await db.from("admin_audit_log").insert({ admin_user_id: admin.id, action: "category_updated", target_id: id, new_value: patch });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const admin = await authenticateFullAdmin(request);
  if (admin?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = typeof b.id === "string" ? b.id : "";
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const db = createAdminClient() as any;
  const { count } = await db.from("vendor_profiles").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (count) return NextResponse.json({ error: `${count} vendor(s) use this category. Hide it instead.` }, { status: 409 });
  const { error } = await db.from("categories").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Could not delete category" }, { status: 500 });
  await db.from("admin_audit_log").insert({ admin_user_id: admin.id, action: "category_deleted", target_id: id });
  return NextResponse.json({ success: true });
}
