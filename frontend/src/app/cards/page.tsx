import type { Metadata } from 'next';
import { Suspense } from 'react';
import CardsView from '@/components/cards/CardsView';

export const metadata: Metadata = { title: 'My cards' };

export default function CardsPage() {
  // Which card is open comes from the address, which isn't known until the page loads
  return (
    <Suspense>
      <CardsView />
    </Suspense>
  );
}
