import { Suspense } from 'react';
import type { Metadata } from 'next';
import DiscoverView from '@/components/discover/DiscoverView';

export const metadata: Metadata = { title: 'Discover cards' };

export default function DiscoverPage() {
  return (
    <Suspense>
      <DiscoverView />
    </Suspense>
  );
}
