import type { Metadata } from 'next';
import PointsView from '@/components/points/PointsView';

export const metadata: Metadata = { title: 'Points values' };

export default function PointsPage() {
  return <PointsView />;
}
