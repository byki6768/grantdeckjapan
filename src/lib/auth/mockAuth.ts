import type { User } from "@supabase/supabase-js";
import { createSessionId } from "@/lib/session/id";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function nicknameFromAuthUser(user: User | null | undefined): string | null {
  const meta = user?.user_metadata ?? {};
  for (const key of ["nickname", "full_name", "name"]) {
    const value = meta[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 64);
  }
  return null;
}

export async function signOutAuthProvider(): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) return;
  try {
    const { data } = await client.auth.getSession();
    if (data.session) await client.auth.signOut({ scope: "local" });
  } catch {
    /* local app session is already cleared */
  }
}

export function hasOAuthCallbackParams(): boolean {
  if (typeof window === "undefined") return false;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  return (
    hash.has("access_token") ||
    hash.has("error_description") ||
    query.has("code") ||
    query.has("error_description")
  );
}

export async function readOAuthUser(): Promise<User | null> {
  const client = getSupabaseBrowserClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session?.user ?? null;
  } catch {
    return null;
  } finally {
    if (hasOAuthCallbackParams()) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }
}

export function maskLoginId(value: string) {
  if (value.includes("@")) {
    const [name, domain] = value.split("@");
    const safe = name.slice(0, 2) + "***";
    return `${safe}@${domain}`;
  }
  if (value.length <= 4) return "***";
  return `${value.slice(0, 3)}****${value.slice(-2)}`;
}

export function isPhoneId(value: string) {
  return /^[+0-9][0-9\-()\s]{7,}$/.test(value.trim());
}

export function isEmailId(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Phone is ID-only (no SMS). Map to a stable synthetic email for Auth APIs. */
export function toAuthEmail(identifier: string) {
  const trimmed = identifier.trim();
  if (isEmailId(trimmed)) return trimmed.toLowerCase();
  const digits = trimmed.replace(/[^\d+]/g, "");
  return `${digits.replace("+", "plus")}@phone.grantdeck.local`;
}

export async function mockOrSupabasePasswordSignIn(
  identifier: string,
  password: string,
) {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      ok: true as const,
      mode: "mock" as const,
      userId: createSessionId(),
    };
  }

  const email = toAuthEmail(identifier);
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    // Mock-first: keep local UX unblocked when credentials are not in Auth yet.
    await signOutAuthProvider();
    return {
      ok: true as const,
      mode: "mock-fallback" as const,
      userId: createSessionId(),
      message: error.message,
    };
  }
  return {
    ok: true as const,
    mode: "supabase" as const,
    userId: data.user?.id ?? createSessionId(),
    nickname: nicknameFromAuthUser(data.user),
  };
}

export async function mockOrSupabaseSignUp(
  identifier: string,
  password: string,
  nickname?: string,
) {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      ok: true as const,
      mode: "mock" as const,
      userId: createSessionId(),
    };
  }

  const email = toAuthEmail(identifier);
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: nickname ? { data: { nickname } } : undefined,
  });
  if (error) {
    // Dev-friendly fallback when email confirmation / duplicate blocks local flow.
    await signOutAuthProvider();
    return {
      ok: true as const,
      mode: "mock-fallback" as const,
      userId: createSessionId(),
      message: error.message,
    };
  }
  return {
    ok: true as const,
    mode: "supabase" as const,
    userId: data.user?.id ?? createSessionId(),
  };
}

export async function mockOrSupabaseGoogle(beforeRedirect?: () => void) {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      ok: true as const,
      mode: "mock" as const,
      userId: createSessionId(),
    };
  }

  await signOutAuthProvider();
  beforeRedirect?.();
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo:
        typeof window !== "undefined"
          ? `${window.location.origin}/`
          : undefined,
    },
  });

  if (error) {
    return {
      ok: true as const,
      mode: "mock-fallback" as const,
      userId: createSessionId(),
      message: error.message,
    };
  }

  return { ok: true as const, mode: "oauth-redirect" as const };
}
