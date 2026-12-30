'use client';

import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import CardArt from '@/components/CardArt';
import LoadError from '@/components/LoadError';
import Modal from '@/components/ui/Modal';
import { fieldClass } from '@/components/ui/field';
import { useUser } from '@/contexts/UserContext';
import { useCardActions } from '@/hooks/useCardActions';
import { useCatalog } from '@/hooks/useCatalog';
import { formatFee, matchesSearch, shortName } from '@/lib/cards';

/** Stays open so several cards can be added in a row. */
export default function AddCardDialog({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const { cards: catalog, error, retry } = useCatalog();
  const { cards: owned } = useUser();
  const { add, addingId } = useCardActions();

  const matches = (catalog ?? []).filter((card) => matchesSearch(card, text));

  return (
    <Modal title="Add a card" onClose={onClose} className="max-w-xl">
      <input
        type="search"
        data-autofocus
        aria-label="Search cards"
        placeholder="Search by card or bank"
        className={fieldClass}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="-mx-3 mt-4 h-[26rem] overflow-y-auto">
        {error && <LoadError message={error} onRetry={retry} />}
        {catalog && matches.length === 0 && (
          <p className="p-6 text-center text-muted">No card matches “{text}”.</p>
        )}
        <ul>
          {matches.map((card) => {
            const isOwned = owned.some((c) => c.id === card.id);
            return (
              <li key={card.id}>
                <button
                  type="button"
                  disabled={isOwned || addingId !== null}
                  onClick={() => add(card)}
                  className="group flex w-full items-center gap-4 rounded-2xl p-3 text-left transition-colors enabled:hover:bg-raised"
                >
                  <CardArt name={card.name} imageUrl={card.image_url} small sizes="80px" className="w-20 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{shortName(card.name)}</span>
                    <span className="block text-sm text-muted">{card.issuer}, {formatFee(card.annual_fee)}</span>
                  </span>
                  {isOwned ? (
                    <span className="flex items-center gap-1 text-sm text-muted"><Check className="size-4" /> Added</span>
                  ) : (
                    <Plus className="size-5 text-muted transition group-hover:rotate-90 group-hover:text-foreground" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}
