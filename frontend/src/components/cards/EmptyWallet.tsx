'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AddCardDialog from './AddCardDialog';

export default function EmptyWallet() {
  const [adding, setAdding] = useState(false);

  return (
    <div className="mx-auto max-w-xl rounded-3xl border border-dashed p-10 text-center">
      <h2 className="text-2xl font-semibold tracking-tight">Add the cards you carry</h2>
      <p className="mx-auto mt-3 max-w-sm text-muted">
        We&apos;ll use them to tell you which one to pay with. No card numbers needed.
      </p>
      <Button className="mt-6" onClick={() => setAdding(true)}>
        <Plus className="size-5" /> Add a card
      </Button>
      {adding && <AddCardDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
