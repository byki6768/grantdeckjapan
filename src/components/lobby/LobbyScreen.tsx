"use client";

import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Reorder } from "framer-motion";
import { useCardOrder } from "@/hooks/useCardOrder";
import { useI18n } from "@/hooks/useI18n";
import type { ResolvedLayout } from "@/hooks/useResolvedLayoutMode";
import {
  getWalletCard,
  WALLET_CARDS,
  type WalletCardId,
} from "@/lib/lobby/walletCards";
import { paperSpring } from "@/lib/motion/presets";
import { useAppStore } from "@/store/useAppStore";
import { WalletCard } from "./WalletCard";

interface LobbyScreenProps {
  layout: ResolvedLayout;
}

function SortableDesktopCard({
  id,
  onOpen,
}: {
  id: WalletCardId;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const card = getWalletCard(id) ?? WALLET_CARDS.startup;
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <WalletCard card={card} onOpen={onOpen} />
    </div>
  );
}

export function LobbyScreen({ layout }: LobbyScreenProps) {
  const { t } = useI18n();
  const { cardOrder, reorder, resetOrder } = useCardOrder();
  const setSelectedCategory = useAppStore((s) => s.setSelectedCategory);
  const beginQuestFlow = useAppStore((s) => s.beginQuestFlow);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const openCard = (id: WalletCardId) => {
    // Every wallet card (including AI/gacha) enters the card-specific eligibility flow.
    setSelectedCategory(id);
    beginQuestFlow();
  };

  const useDesktopGrid = layout === "desktop";

  return (
    <section className="flex min-w-0 flex-col gap-4" data-testid="lobby-screen">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold break-words text-[var(--primary-ink)]">
            {t("lobby.title")}
          </h2>
          <p className="mt-1 text-sm break-words text-[var(--muted-ink)]">
            {t("lobby.subtitle")}
          </p>
        </div>
        <button
          type="button"
          className="min-h-11 shrink-0 self-start rounded-full border border-black/5 bg-white px-4 text-sm font-semibold text-[var(--primary-ink)] shadow-[0_10px_28px_rgba(30,41,59,0.06)] sm:self-auto"
          data-testid="reset-order"
          onClick={resetOrder}
        >
          {t("lobby.resetOrder")}
        </button>
      </div>

      {useDesktopGrid ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event: DragEndEvent) => {
            const { active, over } = event;
            if (!over || active.id === over.id) return;
            const oldIndex = cardOrder.indexOf(active.id as WalletCardId);
            const newIndex = cardOrder.indexOf(over.id as WalletCardId);
            reorder(arrayMove(cardOrder, oldIndex, newIndex));
          }}
        >
          <SortableContext items={cardOrder} strategy={rectSortingStrategy}>
            <div
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
              data-testid="lobby-desktop-grid"
            >
              {cardOrder.map((id) => (
                <SortableDesktopCard
                  key={id}
                  id={id}
                  onOpen={() => openCard(id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <Reorder.Group
          axis="y"
          values={cardOrder}
          onReorder={reorder}
          className={
            layout === "landscape" ? "flex min-w-0 flex-col gap-3" : "flex min-w-0 flex-col"
          }
          data-testid={
            layout === "landscape" ? "lobby-landscape-list" : "lobby-portrait-stack"
          }
        >
          {cardOrder.map((id, index) => (
            <Reorder.Item
              key={id}
              value={id}
              transition={paperSpring}
              className="list-none"
            >
              <WalletCard
                card={getWalletCard(id) ?? WALLET_CARDS.startup}
                stacked={layout === "portrait"}
                index={index}
                onOpen={() => openCard(id)}
              />
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}
    </section>
  );
}
