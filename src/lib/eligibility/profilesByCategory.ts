import type {
  AiQuestIntent,
  ProfileTraits,
} from "@/store/useAppStore";
import type { WalletCardId } from "@/lib/lobby/walletCards";

export type TraitKey = keyof ProfileTraits;

export interface FlipOption {
  value: ProfileTraits[TraitKey];
  labelKey: string;
}

export interface EligibilityFlipDef {
  key: TraitKey;
  front: FlipOption;
  back: FlipOption;
}

export interface EligibilityProfileDef {
  titleKey: string;
  subtitleKey: string;
  flips: EligibilityFlipDef[];
}

/** Startup / business-owner flips — dedicated labels (not the legacy generic set). */
const STARTUP_FLIPS: EligibilityFlipDef[] = [
  {
    key: "entity",
    front: { value: "corporation", labelKey: "eligibility.startup.corp" },
    back: { value: "sole", labelKey: "eligibility.startup.sole" },
  },
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.startup.inJapan" },
    back: { value: "overseas", labelKey: "eligibility.startup.overseas" },
  },
  {
    key: "tenure",
    front: { value: "under3", labelKey: "eligibility.startup.early" },
    back: { value: "over3", labelKey: "eligibility.startup.later" },
  },
  {
    key: "scale",
    front: { value: "solo", labelKey: "eligibility.startup.solo" },
    back: { value: "team", labelKey: "eligibility.startup.team" },
  },
];

const IT_FLIPS: EligibilityFlipDef[] = [
  {
    key: "entity",
    front: { value: "corporation", labelKey: "eligibility.it.corp" },
    back: { value: "sole", labelKey: "eligibility.it.sole" },
  },
  {
    key: "tenure",
    front: { value: "under3", labelKey: "eligibility.it.earlyDx" },
    back: { value: "over3", labelKey: "eligibility.it.matureDx" },
  },
  {
    key: "scale",
    front: { value: "solo", labelKey: "eligibility.it.micro" },
    back: { value: "team", labelKey: "eligibility.it.sme" },
  },
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.it.domestic" },
    back: { value: "overseas", labelKey: "eligibility.it.crossBorder" },
  },
];

const FOREIGNER_FLIPS: EligibilityFlipDef[] = [
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.foreigner.inJapan" },
    back: { value: "overseas", labelKey: "eligibility.foreigner.entering" },
  },
  {
    key: "entity",
    front: { value: "corporation", labelKey: "eligibility.foreigner.corp" },
    back: { value: "sole", labelKey: "eligibility.foreigner.founder" },
  },
  {
    key: "tenure",
    front: { value: "under3", labelKey: "eligibility.foreigner.new" },
    back: { value: "over3", labelKey: "eligibility.foreigner.established" },
  },
  {
    key: "scale",
    front: { value: "solo", labelKey: "eligibility.foreigner.solo" },
    back: { value: "team", labelKey: "eligibility.foreigner.team" },
  },
];

const CONTEST_FLIPS: EligibilityFlipDef[] = [
  {
    key: "entity",
    front: { value: "corporation", labelKey: "eligibility.contest.corp" },
    back: { value: "sole", labelKey: "eligibility.contest.individual" },
  },
  {
    key: "scale",
    front: { value: "solo", labelKey: "eligibility.contest.soloPitch" },
    back: { value: "team", labelKey: "eligibility.contest.teamPitch" },
  },
  {
    key: "tenure",
    front: { value: "under3", labelKey: "eligibility.contest.seed" },
    back: { value: "over3", labelKey: "eligibility.contest.growth" },
  },
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.contest.local" },
    back: { value: "overseas", labelKey: "eligibility.contest.global" },
  },
];

const EMPLOYMENT_GRANT_FLIPS: EligibilityFlipDef[] = [
  {
    key: "entity",
    front: { value: "corporation", labelKey: "eligibility.hr.employer" },
    back: { value: "sole", labelKey: "eligibility.hr.smallBiz" },
  },
  {
    key: "scale",
    front: { value: "solo", labelKey: "eligibility.hr.fewHires" },
    back: { value: "team", labelKey: "eligibility.hr.manyHires" },
  },
  {
    key: "tenure",
    front: { value: "under3", labelKey: "eligibility.hr.youngFirm" },
    back: { value: "over3", labelKey: "eligibility.hr.established" },
  },
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.hr.domesticOffice" },
    back: { value: "overseas", labelKey: "eligibility.hr.overseasHq" },
  },
];

/** Job seeker path (구직). */
const JOB_SEEKER_FLIPS: EligibilityFlipDef[] = [
  {
    key: "workAuth",
    front: { value: "citizen", labelKey: "eligibility.jobs.citizen" },
    back: { value: "visa", labelKey: "eligibility.jobs.visa" },
  },
  {
    key: "roleMode",
    front: { value: "fulltime", labelKey: "eligibility.jobs.fulltime" },
    back: { value: "flexible", labelKey: "eligibility.jobs.flexible" },
  },
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.jobs.liveJapan" },
    back: { value: "overseas", labelKey: "eligibility.jobs.fromAbroad" },
  },
  {
    key: "tenure",
    front: { value: "under3", labelKey: "eligibility.jobs.junior" },
    back: { value: "over3", labelKey: "eligibility.jobs.senior" },
  },
];

/** Employer / 구인 path. */
const JOB_HIRING_FLIPS: EligibilityFlipDef[] = [
  {
    key: "laborSide",
    front: { value: "hiring", labelKey: "eligibility.jobs.hiringSide" },
    back: { value: "seeking", labelKey: "eligibility.jobs.seekingSide" },
  },
  {
    key: "entity",
    front: { value: "corporation", labelKey: "eligibility.jobs.orgCorp" },
    back: { value: "sole", labelKey: "eligibility.jobs.orgSole" },
  },
  {
    key: "scale",
    front: { value: "solo", labelKey: "eligibility.jobs.hireFew" },
    back: { value: "team", labelKey: "eligibility.jobs.hireMany" },
  },
  {
    key: "roleMode",
    front: { value: "fulltime", labelKey: "eligibility.jobs.postFulltime" },
    back: { value: "flexible", labelKey: "eligibility.jobs.postFlexible" },
  },
];

const JOBS_DEFAULT_FLIPS: EligibilityFlipDef[] = [
  {
    key: "laborSide",
    front: { value: "seeking", labelKey: "eligibility.jobs.seekingSide" },
    back: { value: "hiring", labelKey: "eligibility.jobs.hiringSide" },
  },
  {
    key: "workAuth",
    front: { value: "citizen", labelKey: "eligibility.jobs.citizen" },
    back: { value: "visa", labelKey: "eligibility.jobs.visa" },
  },
  {
    key: "roleMode",
    front: { value: "fulltime", labelKey: "eligibility.jobs.fulltime" },
    back: { value: "flexible", labelKey: "eligibility.jobs.flexible" },
  },
  {
    key: "residency",
    front: { value: "japan", labelKey: "eligibility.jobs.liveJapan" },
    back: { value: "overseas", labelKey: "eligibility.jobs.fromAbroad" },
  },
];

const BY_CARD: Partial<Record<WalletCardId, EligibilityProfileDef>> = {
  startup: {
    titleKey: "eligibility.profiles.startup.title",
    subtitleKey: "eligibility.profiles.startup.subtitle",
    flips: STARTUP_FLIPS,
  },
  it_dx: {
    titleKey: "eligibility.profiles.it_dx.title",
    subtitleKey: "eligibility.profiles.it_dx.subtitle",
    flips: IT_FLIPS,
  },
  foreigner: {
    titleKey: "eligibility.profiles.foreigner.title",
    subtitleKey: "eligibility.profiles.foreigner.subtitle",
    flips: FOREIGNER_FLIPS,
  },
  contest: {
    titleKey: "eligibility.profiles.contest.title",
    subtitleKey: "eligibility.profiles.contest.subtitle",
    flips: CONTEST_FLIPS,
  },
  employment: {
    titleKey: "eligibility.profiles.employment.title",
    subtitleKey: "eligibility.profiles.employment.subtitle",
    flips: EMPLOYMENT_GRANT_FLIPS,
  },
  jobs: {
    titleKey: "eligibility.profiles.jobs.title",
    subtitleKey: "eligibility.profiles.jobs.subtitle",
    flips: JOBS_DEFAULT_FLIPS,
  },
  tokyo_local: {
    titleKey: "eligibility.profiles.startup.title",
    subtitleKey: "eligibility.profiles.startup.subtitle",
    flips: STARTUP_FLIPS,
  },
};

const BY_AI_INTENT: Record<AiQuestIntent, EligibilityProfileDef> = {
  business: {
    titleKey: "eligibility.profiles.aiBusiness.title",
    subtitleKey: "eligibility.profiles.aiBusiness.subtitle",
    flips: STARTUP_FLIPS,
  },
  seeking: {
    titleKey: "eligibility.profiles.aiSeeking.title",
    subtitleKey: "eligibility.profiles.aiSeeking.subtitle",
    flips: JOB_SEEKER_FLIPS,
  },
  hiring: {
    titleKey: "eligibility.profiles.aiHiring.title",
    subtitleKey: "eligibility.profiles.aiHiring.subtitle",
    flips: JOB_HIRING_FLIPS,
  },
};

const FALLBACK_PROFILE: EligibilityProfileDef = {
  titleKey: "eligibility.profiles.startup.title",
  subtitleKey: "eligibility.profiles.startup.subtitle",
  flips: STARTUP_FLIPS,
};

export function resolveEligibilityProfile(
  category: WalletCardId | null,
  intent: AiQuestIntent | null,
): EligibilityProfileDef {
  if (category === "gacha") {
    if (intent) return BY_AI_INTENT[intent];
    // Intent step is shown instead; this is only a safe placeholder.
    return {
      titleKey: "eligibility.profiles.ai.title",
      subtitleKey: "eligibility.profiles.ai.subtitle",
      flips: STARTUP_FLIPS,
    };
  }
  if (category && BY_CARD[category]) return BY_CARD[category]!;
  return FALLBACK_PROFILE;
}

/** Map AI intent / jobs traits into the category used for quest matching. */
export function effectiveQuestCategory(
  category: WalletCardId | null,
  intent: AiQuestIntent | null,
): WalletCardId | null {
  if (category === "gacha") {
    if (intent === "seeking" || intent === "hiring") return "jobs";
    return null;
  }
  return category;
}
