'use client';

import { useState } from 'react';
import { ArrowRight, LoaderCircle, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSearch } from '@/contexts/SearchContext';
import { cn } from '@/lib/utils';
import { usePreferences } from '@/store/usePreferences';
import QuickPicksDialog from './QuickPicksDialog';

export default function AskForm({ centered }: { centered: boolean }) {
  const quickPicks = usePreferences((s) => s.quickPicks);
  const [editing, setEditing] = useState(false);
  const { input, setInput, amount, setAmount, query, loading, search } = useSearch();

  const ask = (description: string, dollars: string) => {
    const value = Number(dollars);
    search({ description: description.trim(), amount: value > 0 ? value : undefined });
  };

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (input.trim()) ask(input, amount);
        }}
        className="flex flex-col gap-2 rounded-3xl border bg-surface p-2 shadow-lg shadow-black/5 transition-colors focus-within:border-highlight sm:flex-row sm:items-center"
      >
        <input
          aria-label="What are you buying?"
          placeholder="Dinner, a flight, new headphones…"
          className="h-14 min-w-0 shrink-0 rounded-2xl bg-transparent px-4 text-lg outline-none sm:flex-1 sm:shrink placeholder:text-muted"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={500}
          enterKeyHint="search"
        />
        <div className="flex items-center gap-2">
          <label className="flex h-14 min-w-0 flex-1 items-center gap-1 rounded-2xl px-4 text-lg text-muted transition-colors focus-within:bg-raised sm:w-36 sm:flex-none">
            $
            <input
              aria-label="Amount in dollars, optional"
              placeholder="Amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              className="w-full min-w-0 bg-transparent text-foreground outline-none [appearance:textfield] placeholder:text-muted [&::-webkit-inner-spin-button]:appearance-none"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={!input.trim()} className="h-14 rounded-2xl px-6 text-lg">
            Find my card
            {loading ? <LoaderCircle className="size-5 animate-spin" /> : <ArrowRight className="size-5" />}
          </Button>
        </div>
      </form>

      <div
        className={cn(
          '-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0',
          centered && 'sm:justify-center'
        )}
      >
        {quickPicks.map((pick) => {
          const text = pick.text.trim();
          const active = query?.description === text;
          if (!text) return null;
          return (
            <button
              key={pick.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setInput(text);
                setAmount(pick.amount);
                ask(text, pick.amount);
              }}
              className={cn(
                'h-10 shrink-0 rounded-full border px-4 transition duration-200 hover:-translate-y-0.5',
                active
                  ? 'border-transparent bg-foreground text-background'
                  : 'bg-surface text-muted hover:border-muted hover:text-foreground'
              )}
            >
              {text}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-muted transition-colors hover:bg-raised hover:text-foreground"
        >
          <Pencil className="size-4" /> Edit
        </button>
      </div>
      {editing && <QuickPicksDialog onClose={() => setEditing(false)} />}
    </div>
  );
}
