"use client";

import { useCallback } from "react";
import {
  DEFAULT_CARD_ORDER,
  type WalletCardId,
} from "@/lib/lobby/walletCards";
import { useAppStore } from "@/store/useAppStore";

export function useCardOrder() {
  const cardOrder = useAppStore((s) => s.cardOrder);
  const setCardOrder = useAppStore((s) => s.setCardOrder);
  const incrementReorderCount = useAppStore((s) => s.incrementReorderCount);
  const resetReorderCount = useAppStore((s) => s.resetReorderCount);

  const reorder = useCallback(
    (next: WalletCardId[]) => {
      const prev = useAppStore.getState().cardOrder;
      const changed =
        next.length === prev.length &&
        next.some((id, index) => id !== prev[index]);
      setCardOrder(next);
      if (changed) incrementReorderCount();
    },
    [incrementReorderCount, setCardOrder],
  );

  const resetOrder = useCallback(() => {
    setCardOrder([...DEFAULT_CARD_ORDER]);
    resetReorderCount();
  }, [resetReorderCount, setCardOrder]);

  return { cardOrder, reorder, resetOrder };
}
