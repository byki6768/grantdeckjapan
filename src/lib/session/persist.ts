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
    if (parsed.user.authKind === "none" || !parsed.user.nickname) return null;
    return parsed as PersistedSession;
  } catch {
    return null;
  }
}

export function savePersistedSession(data: PersistedSession): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* quota / private mode — session continues in memory only */
  }
}

export function clearPersistedSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function isAuthenticated(authKind: AuthKind): boolean {
  return authKind === "guest" || authKind === "member";
}
