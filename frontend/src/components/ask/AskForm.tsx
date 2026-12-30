'use client';

import { ArrowRight, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSearch } from '@/contexts/SearchContext';
import { cn } from '@/lib/utils';

const EXAMPLES = [
  { label: 'Dinner', description: 'Dinner at a restaurant', amount: '84' },
  { label: 'Groceries', description: 'Groceries at Whole Foods', amount: '120' },
  { label: 'Flight', description: 'Flight to Los Angeles', amount: '410' },
  { label: 'Gas', description: 'Gas at Shell', amount: '55' },
  { label: 'Streaming', description: 'Netflix subscription', amount: '18' },
];

export default function AskForm() {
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

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {EXAMPLES.map((example) => {
          const active = query?.description === example.description;
          return (
            <button
              key={example.label}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setInput(example.description);
                setAmount(example.amount);
                ask(example.description, example.amount);
              }}
              className={cn(
                'h-10 shrink-0 rounded-full border px-4 transition duration-200 hover:-translate-y-0.5',
                active
                  ? 'border-transparent bg-foreground text-background'
                  : 'bg-surface text-muted hover:border-muted hover:text-foreground'
              )}
            >
              {example.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
