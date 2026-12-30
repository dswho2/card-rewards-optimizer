'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import CardFan from '@/components/ask/CardFan';
import Glow from '@/components/Glow';
import LoadError from '@/components/LoadError';
import { Button } from '@/components/ui/button';
import { usePoints } from '@/contexts/PointsContext';
import { useCardActions } from '@/hooks/useCardActions';
import { useWallet } from '@/hooks/useWallet';
import { cardColor, pickCards } from '@/lib/cards';
import { useUiStore } from '@/store/useUiStore';
import AddCardDialog from './AddCardDialog';
import CoverageList from './CoverageList';
import EmptyWallet from './EmptyWallet';
import WalletGrid from './WalletGrid';

export default function CardsView() {
  const { cards, isSample, loading, error, refetchCards } = useWallet();
  const { centsPerPoint } = usePoints();
  const { remove, reorder } = useCardActions();
  const openSignIn = useUiStore((s) => s.openSignIn);
  const [adding, setAdding] = useState(false);
  // Pointing at a category lights up its card, and pointing at a card lights up its categories
  const [categoryCardId, setCategoryCardId] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);

  const picks = useMemo(() => pickCards(cards, centsPerPoint), [cards, centsPerPoint]);

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading your cards" className="grid gap-6 pt-20 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((n) => (
          <div key={n} className="aspect-[1.586] animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    );
  }

  if (isSample) {
    return (
      <div className="pt-6 text-center sm:pt-12">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">All your cards in one place</h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-muted">
          Sign in to save the cards you carry and see which one to use for each kind of purchase.
        </p>
        <Button className="mt-7" onClick={openSignIn}>Sign in</Button>
        <CardFan cards={cards} />
      </div>
    );
  }

  if (error && cards.length === 0) return <LoadError message={error} onRetry={refetchCards} />;
  if (cards.length === 0) return <EmptyWallet />;

  const fees = cards.reduce((sum, card) => sum + card.annual_fee, 0);
  const pointedCard = cards.find((card) => card.id === (categoryCardId ?? cardId)) ?? cards[0];

  return (
    <>
      <Glow color={cardColor(pointedCard.name)} />

      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">My cards</h1>
          <p className="mt-2 text-muted">
            {cards.length} {cards.length === 1 ? 'card' : 'cards'}
            {fees > 0 ? `, $${fees.toLocaleString('en-US')} a year in fees` : ', no annual fees'}
          </p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus className="size-5" /> Add a card
        </Button>
      </div>

      <WalletGrid
        cards={cards}
        highlightedId={categoryCardId}
        onRemove={remove}
        onReorder={reorder}
        onPoint={setCardId}
      />

      <section className="mt-16">
        <h2 className="text-2xl font-semibold tracking-tight">Which card to use</h2>
        <p className="mb-6 mt-2 text-muted">
          The most you can get back in each category, with points counted at your values.
        </p>
        <CoverageList
          picks={picks}
          pointedCardId={categoryCardId ?? cardId}
          onPoint={setCategoryCardId}
        />
      </section>

      {adding && <AddCardDialog onClose={() => setAdding(false)} />}
    </>
  );
}
