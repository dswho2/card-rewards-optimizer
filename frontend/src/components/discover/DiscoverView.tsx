'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import LoadError from '@/components/LoadError';
import { useCatalog } from '@/hooks/useCatalog';
import { useWallet } from '@/hooks/useWallet';
import { CATEGORIES } from '@/lib/cards';
import type { Card } from '@/types';
import Browse from './Browse';
import CardDetailsDialog from './CardDetailsDialog';
import Upgrades from './Upgrades';

export default function DiscoverView() {
  const requested = useSearchParams().get('category');
  const initialCategory = CATEGORIES.find((category) => category === requested) ?? null;
  const { cards: catalog, error, retry } = useCatalog();
  const { cards, isSample } = useWallet();
  const [opened, setOpened] = useState<Card | null>(null);

  if (error) return <LoadError message={error} onRetry={retry} />;

  return (
    <>
      <h1 className="text-4xl font-semibold tracking-tight">Discover</h1>

      {!catalog ? (
        <div aria-busy="true" className="mt-8 h-96 animate-pulse rounded-3xl bg-surface" />
      ) : (
        <>
          {!isSample && cards.length > 0 && (
            <section className="mt-10">
              <h2 className="text-2xl font-semibold tracking-tight">Where you could earn more</h2>
              <p className="mb-6 mt-2 text-muted">Cards you don&apos;t have that beat the ones you do.</p>
              <Upgrades catalog={catalog} onOpen={setOpened} />
            </section>
          )}

          <section id="browse" className="mt-14">
            <h2 className="mb-6 text-2xl font-semibold tracking-tight">All cards</h2>
            <Browse catalog={catalog} initialCategory={initialCategory} onOpen={setOpened} />
          </section>
        </>
      )}

      {opened && <CardDetailsDialog card={opened} onClose={() => setOpened(null)} />}
    </>
  );
}
