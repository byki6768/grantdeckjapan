"use client";

import { create } from "zustand";
import type { PrefectureCode } from "@/lib/areas/types";
import type { DeadlineFilter, MockGrant } from "@/lib/grants/mockGrants";
import {
  DEFAULT_CARD_ORDER,
  getWalletCard,
  sanitizeCardOrder,
  type WalletCardId,
} from "@/lib/lobby/walletCards";
import {
  hasOAuthCallbackParams,
  maskLoginId,
  nicknameFromAuthUser,
  readOAuthUser,
  signOutAuthProvider,
} from "@/lib/auth/mockAuth";
import { createSessionId } from "@/lib/session/id";
import {
  clearPersistedSession,
  isAuthenticated,
  loadPersistedSession,
  savePendingOAuth,
  savePersistedSession,
  sessionDisplayName,
  takePendingOAuth,
  type PersistedSession,
} from "@/lib/session/persist";

export type Lang = "ja" | "en" | "ko";
export type LayoutMode = "auto" | "portrait" | "landscape" | "desktop";

export type ScreenId =
  | "intro"
  | "lobby"
  | "login"
  | "signup"
  | "guestGate"
  | "eligibilityFlip"
  | "readinessDial"
  | "aiLoading"
  | "swipeDeck"
  | "grantReport"
  | "jobs"
  | "myInfoGate"
  | "myInfo"
  | "myPage"
  | "grantPassport"
  | "badges"
  | "systemStatus"
  | "animationLab";

export type AuthKind = "none" | "guest" | "member";

export interface UserSession {
  id: string | null;
  nickname: string | null;
  authKind: AuthKind;
  loginIdMasked: string | null;
  loginIdFull: string | null;
}

export interface ProfileTraits {
  entity: "corporation" | "sole";
  residency: "japan" | "overseas";
  tenure: "under3" | "over3";
  scale: "solo" | "team";
  /** Job seeker work authorization. */
  workAuth: "citizen" | "visa";
  /** Full-time/contract vs intern/part-time/temp. */
  roleMode: "fulltime" | "flexible";
  /** Seeking a job vs posting/hiring. */
  laborSide: "seeking" | "hiring";
}

export type AiQuestIntent = "hiring" | "seeking" | "business";

export interface PassportEntry {
  grantId: string;
  tornAt: string;
  stampLabel: string;
  xpAwarded: number;
  checklist: Array<{ id: string; label: string; done: boolean }>;
  deadlineAt: string;
  titleJa: string;
  titleEn: string;
  titleKo: string;
}

export interface ExplorationItem {
  id: string;
  label: string;
  kind: "grant" | "agency" | "company";
  at: string;
}

export interface VaultState {
  founderBio: string;
  corporateInfo: string;
  resumeDocs: Array<{ id: string; name: string; type: string }>;
}

export interface AlarmPrefs {
  d7: boolean;
  d3: boolean;
  d1: boolean;
  h3: boolean;
}

export interface ToastState {
  id: number;
  message: string;
}

export interface RewardBoxState {
  open: boolean;
  badge: string | null;
}

export interface AppState {
  lang: Lang;
  layoutMode: LayoutMode;
  screen: ScreenId;
  soundEnabled: boolean;
  user: UserSession;
  xp: number;
  level: number;
  badges: string[];
  savedGrants: string[];
  reorderCount: number;
  menuTapCount: number;
  cardOrder: WalletCardId[];
  selectedCategory: WalletCardId | null;
  selectedGrantId: string | null;
  /** Set on AI (gacha) card before eligibility flips. */
  aiQuestIntent: AiQuestIntent | null;
  profileTraits: ProfileTraits;
  readiness: number;
  deadlineFilter: DeadlineFilter;
  nationwide: boolean;
  /** Wave-1 Kanto prefecture when not nationwide. */
  prefectureCode: PrefectureCode | null;
  /** FK into shared hub `tokyo_areas.code` (city/ward). */
  tokyoAreaCode: string | null;
  deckGrants: MockGrant[];
  passportEntries: PassportEntry[];
  explorationHistory: ExplorationItem[];
  vault: VaultState;
  alarmPrefs: AlarmPrefs;
  logoutOpen: boolean;
  memberLockOpen: boolean;
  gachaOpen: boolean;
  rewardBox: RewardBoxState;
  toast: ToastState | null;
  cycleLang: () => void;
  setLang: (lang: Lang) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  setScreen: (screen: ScreenId) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setUser: (user: Partial<UserSession>) => void;
  clearSession: () => void;
  /** Skip guestGate when already guest/member; otherwise open the gate. */
  beginQuestFlow: () => void;
  setXp: (xp: number) => void;
  addXp: (amount: number) => void;
  setLevel: (level: number) => void;
  addBadge: (badge: string) => void;
  unlockBadgeWithReward: (badge: string) => void;
  toggleSavedGrant: (grantId: string) => void;
  incrementReorderCount: () => void;
  resetReorderCount: () => void;
  registerMenuTap: () => void;
  setCardOrder: (order: WalletCardId[]) => void;
  setSelectedCategory: (id: WalletCardId | null) => void;
  setSelectedGrantId: (id: string | null) => void;
  setAiQuestIntent: (intent: AiQuestIntent | null) => void;
  setProfileTraits: (traits: Partial<ProfileTraits>) => void;
  setReadiness: (value: number) => void;
  setDeadlineFilter: (filter: DeadlineFilter) => void;
  setNationwide: (value: boolean) => void;
  setPrefectureCode: (code: PrefectureCode | null) => void;
  setTokyoAreaCode: (code: string | null) => void;
  setDeckGrants: (grants: MockGrant[]) => void;
  addPassportEntry: (entry: PassportEntry) => void;
  removePassportEntry: (grantId: string) => void;
  togglePassportChecklist: (grantId: string, itemId: string) => void;
  pushExploration: (item: Omit<ExplorationItem, "id" | "at">) => void;
  setVault: (partial: Partial<VaultState>) => void;
  setAlarmPrefs: (partial: Partial<AlarmPrefs>) => void;
  setLogoutOpen: (open: boolean) => void;
  setMemberLockOpen: (open: boolean) => void;
  setGachaOpen: (open: boolean) => void;
  setRewardBox: (box: Partial<RewardBoxState>) => void;
  showToast: (message: string) => void;
  clearToast: () => void;
}

const LANG_CYCLE: Lang[] = ["ja", "en", "ko"];

const initialUser: UserSession = {
  id: null,
  nickname: null,
  authKind: "none",
  loginIdMasked: null,
  loginIdFull: null,
};

const initialTraits: ProfileTraits = {
  entity: "sole",
  residency: "japan",
  tenure: "under3",
  scale: "solo",
  workAuth: "citizen",
  roleMode: "fulltime",
  laborSide: "seeking",
};

const TRAITS_KEY = "grantdeck.profile_traits";

const initialExploration: ExplorationItem[] = [
  {
    id: "exp-jetro",
    label: "JETRO",
    kind: "agency",
    at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: "exp-meti",
    label: "METI / ミラサポplus",
    kind: "agency",
    at: new Date(Date.now() - 86400000).toISOString(),
  },
];

const initialVault: VaultState = {
  founderBio: "",
  corporateInfo: "",
  resumeDocs: [],
};

function loadTraits(): ProfileTraits {
  if (typeof window === "undefined") return initialTraits;
  try {
    const raw = window.localStorage.getItem(TRAITS_KEY);
    if (!raw) return initialTraits;
    return { ...initialTraits, ...JSON.parse(raw) };
  } catch {
    return initialTraits;
  }
}

function snapshotSession(state: AppState): PersistedSession {
  return {
    user: state.user,
    xp: state.xp,
    level: state.level,
    badges: state.badges,
    savedGrants: state.savedGrants,
    passportEntries: state.passportEntries,
    explorationHistory: state.explorationHistory,
    vault: state.vault,
    alarmPrefs: state.alarmPrefs,
    lang: state.lang,
    cardOrder: state.cardOrder,
  };
}

/** Bumped on logout so an in-flight OAuth restore cannot sign the user back in. */
let sessionEpoch = 0;

export const useAppStore = create<AppState>((set, get) => ({
  lang: "ja",
  layoutMode: "auto",
  screen: "intro",
  soundEnabled: false,
  user: initialUser,
  xp: 0,
  level: 1,
  badges: [],
  savedGrants: [],
  reorderCount: 0,
  menuTapCount: 0,
  cardOrder: [...DEFAULT_CARD_ORDER],
  selectedCategory: null,
  selectedGrantId: null,
  aiQuestIntent: null,
  profileTraits: initialTraits,
  readiness: 40,
  deadlineFilter: "ai",
  nationwide: true,
  prefectureCode: null,
  tokyoAreaCode: null,
  deckGrants: [],
  passportEntries: [],
  explorationHistory: initialExploration,
  vault: initialVault,
  alarmPrefs: { d7: true, d3: true, d1: true, h3: true },
  logoutOpen: false,
  memberLockOpen: false,
  gachaOpen: false,
  rewardBox: { open: false, badge: null },
  toast: null,

  cycleLang: () => {
    const current = get().lang;
    const next = LANG_CYCLE[(LANG_CYCLE.indexOf(current) + 1) % LANG_CYCLE.length];
    set({ lang: next });
  },

  setLang: (lang) => set({ lang }),
  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setScreen: (screen) => set({ screen }),
  setSoundEnabled: (soundEnabled) => set({ soundEnabled }),

  setUser: (partial) => {
    const user = { ...get().user, ...partial };
    if (isAuthenticated(user.authKind)) {
      user.nickname = sessionDisplayName(user) ?? "Founder";
    }
    set({ user });
    if (isAuthenticated(user.authKind)) savePersistedSession(snapshotSession(get()));
  },

  clearSession: () => {
    sessionEpoch += 1;
    clearPersistedSession();
    void signOutAuthProvider();
    set({
      user: initialUser,
      xp: 0,
      level: 1,
      badges: [],
      savedGrants: [],
      passportEntries: [],
      explorationHistory: initialExploration,
      vault: initialVault,
      logoutOpen: false,
      memberLockOpen: false,
      gachaOpen: false,
      selectedCategory: null,
      selectedGrantId: null,
      deckGrants: [],
      screen: "login",
    });
  },

  beginQuestFlow: () => {
    const { user, selectedCategory } = get();
    if (!selectedCategory) {
      set({ aiQuestIntent: null, screen: "lobby" });
      return;
    }
    // Reset AI intent whenever a card quest starts so the 2nd run never reuses step-1.
    if (isAuthenticated(user.authKind)) {
      set({ aiQuestIntent: null, screen: "eligibilityFlip" });
      return;
    }
    set({ aiQuestIntent: null, screen: "guestGate" });
  },

  setXp: (xp) => set({ xp, level: Math.max(1, Math.floor(xp / 500) + 1) }),
  addXp: (amount) => {
    const xp = get().xp + amount;
    set({ xp, level: Math.max(1, Math.floor(xp / 500) + 1) });
  },
  setLevel: (level) => set({ level }),

  addBadge: (badge) =>
    set((state) =>
      state.badges.includes(badge)
        ? state
        : { badges: [...state.badges, badge] },
    ),

  unlockBadgeWithReward: (badge) => {
    const state = get();
    if (state.badges.includes(badge)) return;
    set({
      badges: [...state.badges, badge],
      rewardBox: { open: true, badge },
    });
  },

  toggleSavedGrant: (grantId) =>
    set((state) => ({
      savedGrants: state.savedGrants.includes(grantId)
        ? state.savedGrants.filter((id) => id !== grantId)
        : [...state.savedGrants, grantId],
    })),

  incrementReorderCount: () => {
    const next = get().reorderCount + 1;
    set({ reorderCount: next });
    if (next >= 3) get().unlockBadgeWithReward("Neat Organizer");
  },

  resetReorderCount: () => set({ reorderCount: 0 }),

  registerMenuTap: () => {
    const next = get().menuTapCount + 1;
    set({ menuTapCount: next });
    if (next >= 5) {
      get().unlockBadgeWithReward("Curious Founder");
      set({ menuTapCount: 0 });
    }
  },

  setCardOrder: (cardOrder) => set({ cardOrder }),
  setSelectedCategory: (selectedCategory) =>
    set({ selectedCategory, aiQuestIntent: null }),
  setSelectedGrantId: (selectedGrantId) => set({ selectedGrantId }),
  setAiQuestIntent: (aiQuestIntent) => set({ aiQuestIntent }),

  setProfileTraits: (partial) => {
    const next = { ...get().profileTraits, ...partial };
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TRAITS_KEY, JSON.stringify(next));
    }
    set({ profileTraits: next });
  },

  setReadiness: (readiness) => set({ readiness }),
  setDeadlineFilter: (deadlineFilter) => set({ deadlineFilter }),
  setNationwide: (nationwide) =>
    set(
      nationwide
        ? { nationwide: true, prefectureCode: null, tokyoAreaCode: null }
        : { nationwide: false },
    ),
  setPrefectureCode: (prefectureCode) =>
    set({ prefectureCode, tokyoAreaCode: null, nationwide: false }),
  setTokyoAreaCode: (tokyoAreaCode) => set({ tokyoAreaCode, nationwide: false }),
  setDeckGrants: (deckGrants) => set({ deckGrants }),

  addPassportEntry: (entry) =>
    set((state) => {
      if (state.passportEntries.some((item) => item.grantId === entry.grantId)) {
        return state;
      }
      return { passportEntries: [entry, ...state.passportEntries] };
    }),

  removePassportEntry: (grantId) =>
    set((state) => ({
      passportEntries: state.passportEntries.filter(
        (entry) => entry.grantId !== grantId,
      ),
    })),

  togglePassportChecklist: (grantId, itemId) =>
    set((state) => ({
      passportEntries: state.passportEntries.map((entry) =>
        entry.grantId !== grantId
          ? entry
          : {
              ...entry,
              checklist: entry.checklist.map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item,
              ),
            },
      ),
    })),

  pushExploration: (item) =>
    set((state) => ({
      explorationHistory: [
        {
          id: createSessionId(),
          at: new Date().toISOString(),
          ...item,
        },
        ...state.explorationHistory,
      ].slice(0, 40),
    })),

  setVault: (partial) =>
    set((state) => ({ vault: { ...state.vault, ...partial } })),

  setAlarmPrefs: (partial) =>
    set((state) => ({ alarmPrefs: { ...state.alarmPrefs, ...partial } })),

  setLogoutOpen: (logoutOpen) => set({ logoutOpen }),
  setMemberLockOpen: (memberLockOpen) => set({ memberLockOpen }),
  setGachaOpen: (gachaOpen) => set({ gachaOpen }),
  setRewardBox: (box) =>
    set((state) => ({ rewardBox: { ...state.rewardBox, ...box } })),

  showToast: (message) => set({ toast: { id: Date.now(), message } }),
  clearToast: () => set({ toast: null }),
}));

export function hydrateProfileTraits() {
  useAppStore.setState({ profileTraits: loadTraits() });
}

/** Restore guest/member session from sessionStorage (tab lifetime). */
export function hydrateAppSession(): boolean {
  const data = loadPersistedSession();
  if (!data || !isAuthenticated(data.user.authKind)) return false;
  const current = useAppStore.getState();
  useAppStore.setState({
    user: { ...initialUser, ...data.user },
    xp: data.xp ?? 0,
    level: data.level ?? 1,
    badges: data.badges ?? [],
    savedGrants: data.savedGrants ?? [],
    passportEntries: data.passportEntries ?? [],
    explorationHistory: data.explorationHistory ?? initialExploration,
    vault: { ...initialVault, ...data.vault },
    alarmPrefs: { ...current.alarmPrefs, ...data.alarmPrefs },
    lang: LANG_CYCLE.includes(data.lang) ? data.lang : current.lang,
    cardOrder: data.cardOrder?.length
      ? sanitizeCardOrder(data.cardOrder)
      : [...DEFAULT_CARD_ORDER],
    screen: "lobby",
    logoutOpen: false,
    memberLockOpen: false,
    gachaOpen: false,
    rewardBox: { open: false, badge: null },
    toast: null,
  });
  return true;
}

/** Keep nickname / XP / passport / exploration logs alive until logout or tab close. */
export function bindSessionPersistence(): () => void {
  const persist = (state: AppState) => {
    if (!isAuthenticated(state.user.authKind)) return;
    savePersistedSession(snapshotSession(state));
  };
  const flush = () => persist(useAppStore.getState());
  const unsubscribe = useAppStore.subscribe(persist);
  window.addEventListener("pagehide", flush);
  return () => {
    unsubscribe();
    window.removeEventListener("pagehide", flush);
  };
}

export function rememberOAuthRedirect() {
  const { lang, selectedCategory } = useAppStore.getState();
  savePendingOAuth({ lang, selectedCategory });
}

let oauthRestore: Promise<void> | null = null;

/** Turn a returning Google OAuth redirect into the app's member session. */
export function completeOAuthRedirect(): Promise<void> {
  if (oauthRestore) return oauthRestore;
  const pending = takePendingOAuth();
  if (!pending && !hasOAuthCallbackParams()) return Promise.resolve();

  const epoch = sessionEpoch;
  const startUserId = useAppStore.getState().user.id;
  const category =
    pending?.selectedCategory && getWalletCard(pending.selectedCategory)
      ? pending.selectedCategory
      : null;
  if (pending && LANG_CYCLE.includes(pending.lang)) {
    useAppStore.setState({ lang: pending.lang });
  }

  oauthRestore = readOAuthUser().then((authUser) => {
    const state = useAppStore.getState();
    if (epoch !== sessionEpoch || state.user.id !== startUserId) return;
    if (!authUser) {
      if (!isAuthenticated(state.user.authKind)) {
        useAppStore.setState({ selectedCategory: category, screen: "login" });
      }
      return;
    }

    const loginId = authUser.email ?? authUser.phone ?? authUser.id;
    const nickname =
      nicknameFromAuthUser(authUser) ||
      (state.user.authKind === "guest" ? state.user.nickname : null) ||
      loginId.split("@")[0] ||
      "Founder";
    state.setUser({
      id: authUser.id,
      authKind: "member",
      nickname,
      loginIdMasked: maskLoginId(loginId),
      loginIdFull: loginId,
    });
    useAppStore.setState({
      selectedCategory: category,
      aiQuestIntent: null,
      screen: category ? "eligibilityFlip" : "lobby",
    });
    void fetch("/api/auth/sync-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: authUser.id,
        nickname: nickname.slice(0, 64),
        identifier: loginId,
        isGuest: false,
      }),
    }).catch(() => {
      /* local session already set */
    });
  });
  return oauthRestore;
}
