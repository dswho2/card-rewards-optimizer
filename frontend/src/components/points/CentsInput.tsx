'use client';

import { useId, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { formatCents } from '@/lib/cards';
import { cn } from '@/lib/utils';

const MAX_CENTS = 20;

interface CentsInputProps {
  label: string;
  value: number;
  /** Shows a reset button when the value differs. */
  defaultValue?: number;
  /** `null` goes back to the default. */
  onChange: (cents: number | null) => void;
  className?: string;
}

export default function CentsInput({ label, value, defaultValue, onChange, className }: CentsInputProps) {
  const id = useId();
  // Null shows the saved value; text is kept while typing so "1." isn't rewritten
  const [draft, setDraft] = useState<string | null>(null);
  const changed = defaultValue !== undefined && value !== defaultValue;

  const change = (text: string) => {
    setDraft(text);
    const cents = Number(text);
    if (text.trim() && cents >= 0 && cents <= MAX_CENTS) onChange(cents === defaultValue ? null : cents);
  };

  return (
    <div className={cn('flex min-h-14 items-center gap-2', className)}>
      <label htmlFor={id} className="min-w-0 flex-1">{label}</label>
      {changed && (
        <button
          type="button"
          onClick={() => {
            setDraft(null);
            onChange(null);
          }}
          aria-label={`Reset ${label} to ${formatCents(defaultValue)}`}
          title={`Default is ${formatCents(defaultValue)}`}
          className="grid size-11 place-items-center rounded-full text-muted transition hover:-rotate-45 hover:text-foreground"
        >
          <RotateCcw className="size-4" />
        </button>
      )}
      <span className="flex h-11 w-24 items-center rounded-xl border bg-background px-3 transition-colors focus-within:border-highlight hover:border-muted">
        <input
          id={id}
          inputMode="decimal"
          className={`w-full min-w-0 bg-transparent text-right outline-none ${changed ? 'font-semibold text-highlight' : ''}`}
          value={draft ?? String(value)}
          onChange={(event) => change(event.target.value)}
          onBlur={() => setDraft(null)}
        />
        <span aria-hidden className="ml-1 text-muted">¢</span>
      </span>
    </div>
  );
}
