import { getRequestUser } from "@/lib/auth/session-user";

export type AuthUser = {
  id: string;
  email: string | null;
  phone: string | null;
};

/**
 * Resolve the authenticated user from a bearer token.
 * Identity always comes from the Supabase session.
 */
export async function getBearerUser(
  request: Request
): Promise<AuthUser | null> {
  try {
    const user = await getRequestUser(request);
    if (!user) return null;

    return { id: user.id, email: user.email ?? null, phone: user.phone ?? null };
  } catch (error) {
    console.error("Request authentication error:", error);
    return null;
  }
}
