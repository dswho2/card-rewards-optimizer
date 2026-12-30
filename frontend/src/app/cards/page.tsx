import type { Metadata } from 'next';
import CardsView from '@/components/cards/CardsView';

export const metadata: Metadata = { title: 'My cards' };

export default function CardsPage() {
  return <CardsView />;
}
