import { getSupabaseBrowserClient } from "@/lib/supabase/client";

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
      userId: crypto.randomUUID(),
    };
  }

  const email = toAuthEmail(identifier);
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    // Mock-first: keep local UX unblocked when credentials are not in Auth yet.
    return {
      ok: true as const,
      mode: "mock-fallback" as const,
      userId: crypto.randomUUID(),
      message: error.message,
    };
  }
  return {
    ok: true as const,
    mode: "supabase" as const,
    userId: data.user?.id ?? crypto.randomUUID(),
  };
}

export async function mockOrSupabaseSignUp(
  identifier: string,
  password: string,
) {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      ok: true as const,
      mode: "mock" as const,
      userId: crypto.randomUUID(),
    };
  }

  const email = toAuthEmail(identifier);
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) {
    // Dev-friendly fallback when email confirmation / duplicate blocks local flow.
    return {
      ok: true as const,
      mode: "mock-fallback" as const,
      userId: crypto.randomUUID(),
      message: error.message,
    };
  }
  return {
    ok: true as const,
    mode: "supabase" as const,
    userId: data.user?.id ?? crypto.randomUUID(),
  };
}

export async function mockOrSupabaseGoogle() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      ok: true as const,
      mode: "mock" as const,
      userId: crypto.randomUUID(),
    };
  }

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
      userId: crypto.randomUUID(),
      message: error.message,
    };
  }

  return { ok: true as const, mode: "oauth-redirect" as const };
}
