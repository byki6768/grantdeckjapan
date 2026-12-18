import type { TopicKey } from "@/lib/areas/types";
import type { WalletCardId } from "@/lib/lobby/walletCards";

/** Lobby card → topic keys used for grant / job matching. */
export const CARD_TOPICS: Partial<Record<WalletCardId, TopicKey[]>> = {
  jobs: ["hiring", "business"],
  startup: ["support", "subsidy", "business"],
  it_dx: ["support", "subsidy", "business"],
  foreigner: ["support", "investment", "business"],
  tokyo_local: ["support", "business", "investment", "hiring"],
  contest: ["contest", "investment"],
  employment: ["hiring", "support"],
};

export function topicsForCard(card: WalletCardId | null): TopicKey[] {
  if (!card || card === "gacha") return [];
  return CARD_TOPICS[card] ?? [];
}
