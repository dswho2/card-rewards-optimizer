'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, SlidersHorizontal } from 'lucide-react';
import CardFan from '@/components/ask/CardFan';
import Glow from '@/components/Glow';
import LoadError from '@/components/LoadError';
import { Button } from '@/components/ui/button';
import { usePoints } from '@/contexts/PointsContext';
import { useCardActions } from '@/hooks/useCardActions';
import { useCardSettings } from '@/hooks/useCardSettings';
import { useWallet } from '@/hooks/useWallet';
import { cardColor, pickCards } from '@/lib/cards';
import { allCategories, usePreferences } from '@/store/usePreferences';
import { useUiStore } from '@/store/useUiStore';
import AddCardDialog from './AddCardDialog';
import BonusSettings from './BonusSettings';
import CardView from './CardView';
import CategoriesDialog from './CategoriesDialog';
import CoverageList from './CoverageList';
import EmptyWallet from './EmptyWallet';
import WalletGrid from './WalletGrid';

export default function CardsView() {
  const { cards, isSample, loading, error, refetchCards } = useWallet();
  const { centsPerPoint } = usePoints();
  const { remove, reorder } = useCardActions();
  const openSignIn = useUiStore((s) => s.openSignIn);
  const [adding, setAdding] = useState(false);
  const [editingCategories, setEditingCategories] = useState(false);
  const openedId = useSearchParams().get('card');
  // Pointing at a category lights up its card, and pointing at a card lights up its categories
  const [category, setCategory] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);

  const settings = useCardSettings();
  const order = usePreferences((s) => s.categoryOrder);
  const hidden = usePreferences((s) => s.hiddenCategories);
  const picks = useMemo(() => {
    const categories = allCategories(order).filter((name) => !hidden.includes(name));
    return pickCards(cards, categories, settings, centsPerPoint);
  }, [cards, order, hidden, settings, centsPerPoint]);
  const categoryCardId = picks.find((pick) => pick.category === category)?.card.id ?? null;

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading your cards" className="grid gap-6 pt-20 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((n) => (
          <div key={n} className="aspect-[1.586] animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    );
  }

  const opened = cards.find((card) => card.id === openedId);
  if (opened) {
    return <CardView card={opened} cards={cards} picks={picks} onRemove={isSample ? undefined : remove} />;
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
            {cards.length > 1 && '. Click one for details, or drag to reorder.'}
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

      <BonusSettings cards={cards} />

      <section className="mt-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Which card to use</h2>
            <p className="mt-2 text-muted">
              The most you can get back in each category, with points counted at your values.
            </p>
          </div>
          <Button variant="secondary" onClick={() => setEditingCategories(true)}>
            <SlidersHorizontal className="size-4" /> Edit categories
          </Button>
        </div>
        {picks.length > 0 ? (
          <CoverageList picks={picks} pointed={category} pointedCardId={cardId} onPoint={setCategory} />
        ) : (
          <p className="rounded-3xl border border-dashed p-8 text-center text-muted">Every category is hidden.</p>
        )}
      </section>

      {adding && <AddCardDialog onClose={() => setAdding(false)} />}
      {editingCategories && <CategoriesDialog onClose={() => setEditingCategories(false)} />}
    </>
  );
}
