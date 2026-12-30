'use client';

import {
  DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GripVertical, X } from 'lucide-react';
import CardArt from '@/components/CardArt';
import TiltCard from '@/components/TiltCard';
import { useCardSettings } from '@/hooks/useCardSettings';
import { bonusRewards, cardHref, formatFee, formatRate, rewardInText, shortName } from '@/lib/cards';
import { cn } from '@/lib/utils';
import type { Card } from '@/types';

interface WalletCardProps {
  card: Card;
  dimmed: boolean;
  onRemove: (card: Card) => void;
  onPoint: (cardId: string | null) => void;
}

function WalletCard({ card, dimmed, onRemove, onPoint }: WalletCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id });
  const router = useRouter();
  const name = shortName(card.name);
  const rewards = bonusRewards(card, useCardSettings()).slice(0, 3);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('group relative', isDragging && 'z-10')}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(card.id)}
      onPointerLeave={() => onPoint(null)}
    >
      <div className={cn('transition duration-300', dimmed && 'opacity-30 saturate-50', isDragging && 'scale-105')}>
        {/* Click for details or drag to move. The name and handle below do the same for the keyboard. */}
        <div
          {...listeners}
          onClick={() => {
            onPoint(null);
            router.push(cardHref(card.id));
          }}
          className="cursor-pointer touch-manipulation select-none active:cursor-grabbing"
        >
          <TiltCard>
            <CardArt
              name={card.name}
              issuer={card.issuer}
              imageUrl={card.image_url}
              sizes="(min-width: 1024px) 340px, (min-width: 640px) 45vw, 90vw"
              className="shadow-[0_24px_48px_-20px_rgb(0_0_0/0.7)]"
            />
          </TiltCard>
        </div>
        <div className="mt-4 flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-semibold">
              <Link href={cardHref(card.id)} className="rounded underline-offset-4 hover:underline">{name}</Link>
            </h3>
            <p className="text-sm text-muted">{formatFee(card.annual_fee)}</p>
            <p className="mt-1 text-sm">
              {rewards.length > 0
                ? rewards
                    .map((r) => `${formatRate(r.multiplier)} ${rewardInText(card, r)}${r.portal_only ? ' via portal' : ''}`)
                    .join(', ')
                : 'Same rate everywhere'}
            </p>
          </div>
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Move ${name}`}
            className="grid size-11 cursor-grab touch-none place-items-center rounded-full text-muted transition hover:bg-raised hover:text-foreground active:cursor-grabbing"
          >
            <GripVertical className="size-5" />
          </button>
          <button
            type="button"
            aria-label={`Remove ${name}`}
            onClick={() => onRemove(card)}
            className="grid size-11 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-danger"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>
    </li>
  );
}

interface WalletGridProps {
  cards: Card[];
  /** When set, the other cards fade back. */
  highlightedId: string | null;
  onRemove: (card: Card) => void;
  onReorder: (cards: Card[]) => void;
  onPoint: (cardId: string | null) => void;
}

export default function WalletGrid({ cards, highlightedId, onRemove, onReorder, onPoint }: WalletGridProps) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short hold, so swiping over a card still scrolls the page
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = cards.findIndex((card) => card.id === active.id);
    const to = cards.findIndex((card) => card.id === over.id);
    onReorder(arrayMove(cards, from, to));
  };

  return (
    <DndContext id="wallet" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={cards.map((card) => card.id)} strategy={rectSortingStrategy}>
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <WalletCard
              key={card.id}
              card={card}
              dimmed={highlightedId !== null && highlightedId !== card.id}
              onRemove={onRemove}
              onPoint={onPoint}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
