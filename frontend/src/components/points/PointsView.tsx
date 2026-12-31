'use client';

import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import LoadError from '@/components/LoadError';
import { Button } from '@/components/ui/button';
import { usePoints } from '@/contexts/PointsContext';
import { useWallet } from '@/hooks/useWallet';
import { cardHref, formatCents, shortName } from '@/lib/cards';
import { usePointSettings } from '@/store/usePointSettings';
import type { PointProgram } from '@/types';
import CentsInput from './CentsInput';
import ProgramSelect from './ProgramSelect';

function BankProgram({ program }: { program: PointProgram }) {
  const redeemFor = usePointSettings((s) => s.redeemFor);
  const setValue = usePointSettings((s) => s.setValue);
  const selected = program.options.find((option) => option.id === program.selected);

  return (
    <section className="rounded-3xl border bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-lg font-semibold">{program.name}</h3>
        <p className="text-3xl font-semibold tracking-tight">{formatCents(selected?.centsPerPoint ?? 1)}</p>
      </div>
      {program.options.length > 1 && (
        <div className="mt-4 flex flex-col gap-2">
          <ProgramSelect
            program={program}
            label="I plan to use these for"
            value={program.selected}
            onChange={(option) => redeemFor(program.id, option)}
          />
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
        {program.options.filter((option) => option.defaultCents !== null || option.id === 'custom').map((option) => (
          <CentsInput
            key={option.id}
            label={option.label}
            value={option.centsPerPoint}
            defaultValue={option.defaultCents ?? undefined}
            onChange={(cents) => {
              setValue(`${program.id}.${option.id}`, cents);
              if (option.id === 'custom') redeemFor(program.id, 'custom');
            }}
            className="border-t"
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
  const setValue = usePointSettings((s) => s.setValue);
  const changed = [settings.redeem, settings.values, settings.cards].some((group) => Object.keys(group).length > 0);

  if (!values) {
    return error
      ? <LoadError message={error} onRetry={retry} />
      : <div aria-busy="true" className="h-96 animate-pulse rounded-3xl bg-surface" />;
  }

  const earned = new Set(cards.map((card) => values.cards[card.id]?.program));
  const ownValue = cards.filter((card) => settings.cards[card.id]);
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
      {ownValue.length > 0 && (
        <p className="mt-4 text-muted">
          Set on the card itself, so not affected here:{' '}
          {ownValue.map((card, index) => (
            <span key={card.id}>
              {index > 0 && ', '}
              <Link href={cardHref(card.id)} className="text-foreground underline underline-offset-4">
                {shortName(card.name)}
              </Link>
            </span>
          ))}
        </p>
      )}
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
                value={program.options[0].centsPerPoint}
                defaultValue={program.options[0].defaultCents ?? undefined}
                onChange={(cents) => setValue(`${program.id}.typical`, cents)}
                className="border-t"
              />
            ))}
          </section>
        ))}
      </div>

      <p className="mt-8 max-w-2xl text-sm text-muted">
        Airline and hotel defaults are the lower of two published December 2026 valuations, from Upgraded Points and
        One Mile at a Time, or The Points Guy for ANA. Bank points start at 1 cent, their value without transferring them.
        A bank&apos;s best value is the highest option in its own list.
        Your changes are saved in this browser{isSample ? '.' : ', not in your account.'}
      </p>
    </>
  );
}
