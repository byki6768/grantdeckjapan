/**
 * Unsplash free-tier politeness for GrantDeck.
 * Hard ceiling: never more than 45 API calls per rolling hour.
 * Prefer cache / gradients — this app optimizes for a 30-day corpus, not realtime photos.
 */
export const UNSPLASH_HOURLY_HARD_CAP = 45;

/** Stop before the provider's remaining counter gets dangerous. */
export const UNSPLASH_REMAINING_ABORT = 5;
