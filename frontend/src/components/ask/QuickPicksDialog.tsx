'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import SortableList from '@/components/ui/SortableList';
import { Button } from '@/components/ui/button';
import { DEFAULT_QUICK_PICKS, usePreferences } from '@/store/usePreferences';

const MAX_PICKS = 12;

const IDEAS = [
  'Dinner', 'Groceries', 'Flight', 'Hotel', 'Gas', 'Streaming', 'Coffee', 'Uber', 'Amazon', 'Whole Foods',
  'Drugstore', 'Concert tickets', 'Rental car', 'Phone bill',
];

const inputClass = 'h-11 min-w-0 rounded-xl border bg-background px-3 outline-none transition-colors focus:border-highlight';

/** Changes are kept as they are made. A pick left blank is dropped on closing. */
export default function QuickPicksDialog({ onClose }: { onClose: () => void }) {
  const picks = usePreferences((s) => s.quickPicks);
  const setPicks = usePreferences((s) => s.setQuickPicks);
  const [newId, setNewId] = useState<string | null>(null);

  const unused = IDEAS.filter((idea) => !picks.some((pick) => pick.text.trim().toLowerCase() === idea.toLowerCase()));
  const full = picks.length >= MAX_PICKS;

  const add = (text: string) => {
    const id = crypto.randomUUID();
    setPicks([...picks, { id, text }]);
    if (!text) setNewId(id);
  };
  const edit = (id: string, text: string) =>
    setPicks(picks.map((pick) => (pick.id === id ? { id, text } : pick)));
  const close = () => {
    setPicks(picks.filter((pick) => pick.text.trim()));
    onClose();
  };

  return (
    <Modal title="Quick picks" onClose={close} className="max-w-lg">
      <div className="-mx-6 modal-scroll px-6 pb-1">
        <p className="mb-5 text-muted">The buttons under the search box. Drag to reorder.</p>

        {picks.length > 0 ? (
          <SortableList
            id="quick-picks"
            items={picks}
            keyOf={(pick) => pick.id}
            nameOf={(pick) => pick.text || 'new quick pick'}
            onReorder={setPicks}
          >
            {(pick) => (
              <>
                <input
                  aria-label="What you’re buying"
                  placeholder="What you’re buying"
                  className={`${inputClass} flex-1`}
                  value={pick.text}
                  maxLength={60}
                  autoFocus={pick.id === newId}
                  onChange={(event) => edit(pick.id, event.target.value)}
                />
                <button
                  type="button"
                  aria-label={`Remove ${pick.text || 'quick pick'}`}
                  onClick={() => setPicks(picks.filter((other) => other.id !== pick.id))}
                  className="grid h-11 w-9 shrink-0 place-items-center rounded-xl text-muted transition hover:text-danger"
                >
                  <X className="size-5" />
                </button>
              </>
            )}
          </SortableList>
        ) : (
          <p className="rounded-2xl border border-dashed p-6 text-center text-muted">No quick picks. Add one below.</p>
        )}

        <h3 className="mb-3 mt-6 font-semibold">Add</h3>
        {full ? (
          <p className="text-muted">That&apos;s the most you can have. Remove one to add another.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unused.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => add(idea)}
                className="h-10 rounded-full border px-4 text-muted transition-colors hover:border-highlight hover:text-foreground"
              >
                {idea}
              </button>
            ))}
            <button
              type="button"
              onClick={() => add('')}
              className="flex h-10 items-center gap-1.5 rounded-full bg-raised px-4 font-medium transition-colors hover:bg-line"
            >
              <Plus className="size-4" /> Your own
            </button>
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-between gap-3">
        <Button variant="ghost" className="-ml-3 px-3" onClick={() => setPicks(DEFAULT_QUICK_PICKS)}>Reset</Button>
        <Button onClick={close}>Done</Button>
      </div>
    </Modal>
  );
}
