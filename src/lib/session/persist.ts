import type {
  AlarmPrefs,
  AuthKind,
  ExplorationItem,
  Lang,
  PassportEntry,
  UserSession,
  VaultState,
} from "@/store/useAppStore";
import type { WalletCardId } from "@/lib/lobby/walletCards";

/** Tab-scoped: survives refresh, clears when the browser tab/app closes. */
export const SESSION_STORAGE_KEY = "grantdeck.session.v1";
export const OAUTH_PENDING_KEY = "grantdeck.oauth.pending.v1";

export interface PendingOAuth {
  lang: Lang;
  selectedCategory: WalletCardId | null;
}

export function savePendingOAuth(data: PendingOAuth): void {
  try {
    window.sessionStorage.setItem(OAUTH_PENDING_KEY, JSON.stringify(data));
  } catch {
    /* callback params in the URL still trigger restoration */
  }
}

export function takePendingOAuth(): PendingOAuth | null {
  try {
    const raw = window.sessionStorage.getItem(OAUTH_PENDING_KEY);
    window.sessionStorage.removeItem(OAUTH_PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingOAuth) : null;
  } catch {
    return null;
  }
}

export interface PersistedSession {
  user: UserSession;
  xp: number;
  level: number;
  badges: string[];
  savedGrants: string[];
  passportEntries: PassportEntry[];
  explorationHistory: ExplorationItem[];
  vault: VaultState;
  alarmPrefs: AlarmPrefs;
  lang: Lang;
  cardOrder: WalletCardId[];
}

function isAuthKind(value: unknown): value is AuthKind {
  return value === "none" || value === "guest" || value === "member";
}

export function loadPersistedSession(): PersistedSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    if (!parsed.user || !isAuthKind(parsed.user.authKind)) return null;
    if (!isAuthenticated(parsed.user.authKind)) return null;
    const nickname = sessionDisplayName(parsed.user);
    if (!nickname) return null;
    return { ...parsed, user: { ...parsed.user, nickname } } as PersistedSession;
  } catch {
    return null;
  }
}

export function savePersistedSession(data: PersistedSession): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Quota pressure: keep the identity even if the activity logs do not fit.
    try {
      const compact: PersistedSession = {
        ...data,
        explorationHistory: [],
        passportEntries: [],
        vault: { founderBio: "", corporateInfo: "", resumeDocs: [] },
      };
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      /* private mode — session continues in memory only */
    }
  }
}

/** Nickname first, then the login ID, so a signed-in user always has a label. */
export function sessionDisplayName(user: UserSession): string | null {
  return (
    user.nickname?.trim() ||
    user.loginIdMasked?.trim() ||
    user.loginIdFull?.trim() ||
    null
  );
}

export function clearPersistedSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    /* ignore */
  }
}

export function isAuthenticated(authKind: AuthKind): boolean {
  return authKind === "guest" || authKind === "member";
}
