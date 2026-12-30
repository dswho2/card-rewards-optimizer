'use client';

import { useId, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import RedeemSelect from '@/components/ask/RedeemSelect';
import LoadError from '@/components/LoadError';
import { Button } from '@/components/ui/button';
import { usePoints } from '@/contexts/PointsContext';
import { useWallet } from '@/hooks/useWallet';
import { formatCents } from '@/lib/cards';
import { usePointSettings } from '@/store/usePointSettings';
import type { PointProgram } from '@/types';

const MAX_CENTS = 20;

interface CentsInputProps {
  label: string;
  settingKey: string;
  value: number;
  defaultValue: number;
}

function CentsInput({ label, settingKey, value, defaultValue }: CentsInputProps) {
  const id = useId();
  const setValue = usePointSettings((s) => s.setValue);
  // Null shows the saved value; text is kept while typing so "1." isn't rewritten
  const [draft, setDraft] = useState<string | null>(null);
  const changed = value !== defaultValue;

  const save = () => {
    if (draft === null) return;
    const cents = Number(draft);
    if (draft.trim() && cents >= 0 && cents <= MAX_CENTS) {
      setValue(settingKey, cents === defaultValue ? null : cents);
    }
    setDraft(null);
  };

  return (
    <div className="flex min-h-14 items-center gap-2 border-t">
      <label htmlFor={id} className="min-w-0 flex-1">{label}</label>
      {changed && (
        <button
          type="button"
          onClick={() => setValue(settingKey, null)}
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
          onChange={(event) => setDraft(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => event.key === 'Enter' && save()}
        />
        <span aria-hidden className="ml-1 text-muted">¢</span>
      </span>
    </div>
  );
}

function BankProgram({ program }: { program: PointProgram }) {
  const selected = program.options.find((option) => option.id === program.selected);

  return (
    <section className="rounded-3xl border bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-lg font-semibold">{program.name}</h3>
        <p className="text-3xl font-semibold tracking-tight">{formatCents(selected?.centsPerPoint ?? 1)}</p>
      </div>
      {program.options.length > 1 && (
        <div className="mt-4 flex flex-col gap-2">
          <RedeemSelect programId={program.id} label="I plan to use these for" />
          {selected?.partner && (
            <p className="text-sm text-muted">
              {selected.ratio === 1
                ? `Each point becomes 1 ${selected.label} point.`
                : `1,000 points become ${Math.round((selected.ratio ?? 1) * 1000).toLocaleString('en-US')} ${selected.label} points.`}
            </p>
          )}
        </div>
      )}
      <div className="mt-5">
        {program.options.filter((option) => !option.partner).map((option) => (
          <CentsInput
            key={option.id}
            label={option.label}
            settingKey={`${program.id}.${option.id}`}
            value={option.centsPerPoint}
            defaultValue={option.defaultCents ?? 1}
          />
        ))}
      </div>
    </section>
  );
}

export default function PointsView() {
  const { values, error, retry, settings } = usePoints();
  const { cards, isSample } = useWallet();
  const reset = usePointSettings((s) => s.reset);
  const changed = Object.keys(settings.redeem).length + Object.keys(settings.values).length > 0;

  if (!values) {
    return error
      ? <LoadError message={error} onRetry={retry} />
      : <div aria-busy="true" className="h-96 animate-pulse rounded-3xl bg-surface" />;
  }

  const earned = new Set(cards.map((card) => values.cards[card.id]?.program));
  // Programs the user earns come first
  const banks = values.programs
    .filter((program) => program.kind === 'bank')
    .sort((a, b) => Number(earned.has(b.id)) - Number(earned.has(a.id)));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight">What your points are worth</h1>
          <p className="mt-3 text-lg text-muted">
            A 4x card isn&apos;t always better than a 3x card. It depends on what you do with the points.
            Set that here, and every recommendation follows.
          </p>
        </div>
        {changed && (
          <Button variant="secondary" onClick={reset}>
            <RotateCcw className="size-4" /> Reset all
          </Button>
        )}
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}

      <h2 className="mb-5 mt-12 text-2xl font-semibold tracking-tight">Bank points</h2>
      <div className="grid items-start gap-5 md:grid-cols-2">
        {banks.map((program) => <BankProgram key={program.id} program={program} />)}
      </div>

      <h2 className="mt-14 text-2xl font-semibold tracking-tight">Airline and hotel points</h2>
      <p className="mb-5 mt-2 text-muted">
        Used for cards that earn them, and when you transfer bank points to them.
      </p>
      <div className="grid items-start gap-5 md:grid-cols-2">
        {(['airline', 'hotel'] as const).map((kind) => (
          <section key={kind} className="rounded-3xl border bg-surface p-5 sm:p-6">
            <h3 className="mb-3 text-lg font-semibold">{kind === 'airline' ? 'Airlines' : 'Hotels'}</h3>
            {values.programs.filter((program) => program.kind === kind).map((program) => (
              <CentsInput
                key={program.id}
                label={program.name}
                settingKey={`${program.id}.typical`}
                value={program.options[0].centsPerPoint}
                defaultValue={program.options[0].defaultCents ?? 1}
              />
            ))}
          </section>
        ))}
      </div>

      <p className="mt-8 max-w-2xl text-sm text-muted">
        Defaults are the lower of two published December 2026 valuations, from Upgraded Points and One Mile at a Time.
        Your changes are saved in this browser{isSample ? '.' : ', not in your account.'}
      </p>
    </>
  );
}
