"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

type UserRole = "buyer" | "vendor" | "admin" | "sub_admin";

interface AuthState {
  user: User | null;
  role: UserRole | null;
  loading: boolean;
  isAdmin: boolean;
}

interface SignUpResult {
  isAdminSetup: boolean;
  needsEmailConfirmation?: boolean;
}

const ROLE_ROUTES: Record<UserRole, string> = {
  buyer: "/dashboard/buyer",
  vendor: "/dashboard/vendor",
  admin: "/dashboard/admin",
  sub_admin: "/dashboard/admin",
};

/** Only same-site paths may be used as a post-login destination. */
export function safePath(path: string | null | undefined): string | null {
  return path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\")
    ? path
    : null;
}

function isValidRole(role: unknown): role is UserRole {
  return (
    role === "buyer" ||
    role === "vendor" ||
    role === "admin" ||
    role === "sub_admin"
  );
}

export function useAuth() {
  const router = useRouter();
  const supabaseRef = useRef(createClient());

  const [state, setState] = useState<AuthState>({
    user: null,
    role: null,
    loading: true,
    isAdmin: false,
  });

  /*
   * Cache of roles already resolved for a user id.
   *
   * Auth events fire repeatedly (INITIAL_SESSION, SIGNED_IN,
   * TOKEN_REFRESHED, USER_UPDATED). Re-resolving the role on every
   * event momentarily sets loading=true and can transiently clear
   * the role, which caused pages guarded by `role !== "vendor"`
   * to bounce the user away mid-flow (the onboarding flicker).
   *
   * Roles are resolved once per session and never silently reset.
   */
  const roleCacheRef = useRef<Record<string, { role: UserRole }>>({});

  /*
   * Resolve the application role from public.users.
   *
   * The authenticated Supabase user ID is the only identifier
   * used to retrieve the role.
   */
  const resolveRole = useCallback(
    async (user: User): Promise<UserRole | null> => {
      const supabase = supabaseRef.current;

      /*
       * A role already resolved earlier in this session is reused
       * immediately — auth re-emitting events for the same user
       * must never downgrade or re-query an established role.
       */
      const cached = roleCacheRef.current[user.id];

      if (cached) {
        return cached.role;
      }

      /*
       * Profile creation and auth-session establishment can happen
       * very close together after signup.
       *
       * Retry instead of immediately treating a temporary missing
       * profile as an unknown role.
       */
      const delays = [0, 500, 1000, 1800, 2800];

      for (let attempt = 0; attempt < delays.length; attempt++) {
        if (delays[attempt] > 0) {
          await new Promise((resolve) =>
            setTimeout(resolve, delays[attempt])
          );
        }

        const {
          data: profileData,
          error,
        } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        /*
         * The generated Supabase Database type currently resolves
         * this table result to `never` in this project.
         *
         * Runtime data is still expected to be an object containing
         * the user's role, so narrow the result locally.
         */
        const profile = profileData as {
          role?: unknown;
        } | null;

        if (!error && isValidRole(profile?.role)) {
          roleCacheRef.current[user.id] = {
            role: profile.role,
          };

          return profile.role;
        }
      }

      return null;
    },
    []
  );

  /*
   * Update local authentication state from a Supabase user.
   */
  const loadUserState = useCallback(
    async (user: User | null) => {
      if (!user) {
        setState({
          user: null,
          role: null,
          loading: false,
          isAdmin: false,
        });

        return null;
      }

      setState((previous) => ({
        ...previous,
        user,
        loading: true,
      }));

      const role = await resolveRole(user);

      setState({
        user,
        role,
        loading: false,
        isAdmin: role === "admin" || role === "sub_admin",
      });

      return role;
    },
    [resolveRole]
  );

  /*
   * Initial authentication state.
   */
  useEffect(() => {
    const supabase = supabaseRef.current;

    let mounted = true;

    const initialize = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!mounted) return;

      await loadUserState(user);

      if (!mounted) return;
    };

    initialize();

    /*
     * Keep authentication state synchronized with Supabase.
     *
     * Rules that prevent the role from flapping:
     * - The same user re-emitting auth events (INITIAL_SESSION,
     *   SIGNED_IN, TOKEN_REFRESHED, USER_UPDATED) does NOT re-resolve
     *   or reset their already-established role.
     * - Auth events whose user doesn't match the current user are
     *   ignored rather than clearing local state.
     * - Only a user transition to null (genuine sign-out) clears the
     *   authenticated state.
     */
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        // Roles may change between sessions (e.g. vendor → admin).
        // Clear the cache so the next sign-in re-resolves truth.
        roleCacheRef.current = {};

        if (!mounted) return;

        loadUserState(null);

        return;
      }

      const incomingUser = session?.user ?? null;

      if (!incomingUser) {
        // Keep the current state — a random no-session event is not
        // a sign-out when a user is still resolved.
        return;
      }

      if (mounted) {
        loadUserState(incomingUser);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserState]);

  /*
   * Navigate to the correct dashboard for a role.
   */
  const redirectByRole = useCallback(
    (role: UserRole | null) => {
      if (!role) {
        router.replace("/account");
        return;
      }

      router.replace(ROLE_ROUTES[role]);
    },
    [router]
  );

  /*
   * Google authentication.
   */
  const signInWithGoogle = useCallback(async (accountType?: string, referralCode?: string) => {
    const supabase = supabaseRef.current;

    const current = new URLSearchParams(window.location.search);
    const params = new URLSearchParams({
      type: accountType || current.get("type") || "buyer",
    });
    const next = safePath(current.get("redirect"));
    if (next) params.set("next", next);
    if (referralCode) params.set("ref", referralCode);

    const redirectTo = `${window.location.origin}/api/auth/callback?${params}`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    if (error) throw error;
  }, []);

  /*
   * Check whether an email belongs to the admin allowlist.
   */
  const checkAdminAllowlist = useCallback(
    async (
      email: string
    ): Promise<{ detected: boolean; claimed: boolean }> => {
      try {
        const response = await fetch("/api/auth/check-allowlist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            identifier: email,
          }),
        });

        const data = await response.json();

        return {
          detected: Boolean(data.detected),
          claimed: Boolean(data.claimed),
        };
      } catch {
        return {
          detected: false,
          claimed: false,
        };
      }
    },
    []
  );

  /*
   * Email/password sign-in.
   */
  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const supabase = supabaseRef.current;

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      /*
       * Ask Supabase for the authoritative authenticated user.
       */
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("Session not established after sign-in");
    }

    if (roleCacheRef.current[user.id]) {
      delete roleCacheRef.current[user.id];
    }

      // Allowlisted co-founders become admins on any sign-in (best-effort).
      try {
        await fetch("/api/auth/promote", { method: "POST" });
        delete roleCacheRef.current[user.id];
      } catch {}

      /*
       * Resolve the role with retries.
       */
      const role = await resolveRole(user);

      /*
       * Update state before navigating.
       */
      setState({
        user,
        role,
        loading: false,
        isAdmin: role === "admin" || role === "sub_admin",
      });

      /*
       * Never send a user with an unknown role to the home page.
       * Send them to account so the application can recover/display
       * the appropriate state.
       */
      const next = safePath(
        new URLSearchParams(window.location.search).get("redirect")
      );

      if (next) router.replace(next);
      else redirectByRole(role);
    },
    [redirectByRole, resolveRole, router]
  );

  /*
   * Email/password signup.
   */
  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      role: string,
      referralCode?: string,
      fullName?: string
    ): Promise<SignUpResult> => {
      const supabase = supabaseRef.current;

      /*
       * Only buyer/vendor signup is allowed through the normal
       * public signup endpoint.
       */
      if (role !== "buyer" && role !== "vendor") {
        if (role === "admin" || role === "sub_admin") {
          return {
            isAdminSetup: true,
          };
        }

        throw new Error("Invalid account type");
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            role,
            full_name: fullName || undefined,
            referral_code: referralCode,
          },
          emailRedirectTo: `${window.location.origin}/api/auth/callback?type=${role}`,
        },
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Account creation did not return a user");
      }

      // Supabase returns a placeholder user with no identities for a taken email.
      if (data.user.identities?.length === 0) {
        throw new Error("That email already has an account. Sign in instead.");
      }

      /*
       * Create the corresponding public.users profile.
       */
      const response = await fetch("/api/auth/create-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: data.user.id,
          referralCode: referralCode || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to create user profile"
        );
      }

      // With email confirmation on there is no session until the link is opened.
      if (!data.session) {
        return { isAdminSetup: false, needsEmailConfirmation: true };
      }

      /*
       * Preserve the existing referral flow.
       */
      if (referralCode) {
        router.push(
          `/referral/welcome?ref=${encodeURIComponent(referralCode)}`
        );

        return {
          isAdminSetup: false,
        };
      }

      /*
       * Vendor onboarding remains separate from the vendor dashboard.
       * Buyers go directly to their dashboard.
       */
      if (role === "vendor") {
        router.push("/onboarding");
      } else {
        router.push("/dashboard/buyer");
      }

      return {
        isAdminSetup: false,
      };
    },
    [router]
  );

  /*
   * Phone OTP sign-in.
   */
  const signInWithPhone = useCallback(async (phone: string) => {
    const supabase = supabaseRef.current;

    const { error } = await supabase.auth.signInWithOtp({
      phone,
    });

    if (error) throw error;
  }, []);

  /*
   * Verify phone OTP and route using the actual application role.
   */
  const verifyPhoneOTP = useCallback(
    async (
      phone: string,
      token: string,
      referralCode?: string
    ) => {
      const supabase = supabaseRef.current;

      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token,
        type: "sms",
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("OTP verification did not return a user");
      }

      if (referralCode) {
        await supabase.auth.updateUser({
          data: {
            referral_code: referralCode,
          },
        });
      }

      try {
        await fetch("/api/auth/promote", { method: "POST" });
        delete roleCacheRef.current[data.user.id];
      } catch {}
      const role = await resolveRole(data.user);

      setState({
        user: data.user,
        role,
        loading: false,
        isAdmin: role === "admin" || role === "sub_admin",
      });

      redirectByRole(role);
    },
    [redirectByRole, resolveRole]
  );

  /*
   * Sign out.
   */
  const signOut = useCallback(async () => {
    const supabase = supabaseRef.current;

    await supabase.auth.signOut();

    /*
     * Roles may legitimately change between sessions — the cache
     * must never survive a sign-out.
     */
    roleCacheRef.current = {};

    setState({
      user: null,
      role: null,
      loading: false,
      isAdmin: false,
    });

    router.replace("/");
  }, [router]);

  return {
    ...state,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInWithPhone,
    verifyPhoneOTP,
    signOut,
    checkAdminAllowlist,
  };
}
