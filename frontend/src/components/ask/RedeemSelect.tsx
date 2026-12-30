'use client';

import { usePoints } from '@/contexts/PointsContext';
import { formatCents } from '@/lib/cards';
import { usePointSettings } from '@/store/usePointSettings';

interface RedeemSelectProps {
  programId: string;
  label: string;
  onChange?: () => void;
}

/** Chooses what a program's points will be used for, which sets what each is worth. */
export default function RedeemSelect({ programId, label, onChange }: RedeemSelectProps) {
  const { values } = usePoints();
  const redeemFor = usePointSettings((s) => s.redeemFor);
  const program = values?.programs.find((p) => p.id === programId);

  if (!program || program.options.length < 2) return null;

  const direct = program.options.filter((option) => !option.partner);
  const partners = program.options.filter((option) => option.partner);

  return (
    <label className="flex flex-wrap items-center gap-x-3 gap-y-2 text-muted">
      {label}
      <select
        value={program.selected}
        onChange={(event) => {
          redeemFor(programId, event.target.value);
          onChange?.();
        }}
        className="h-11 max-w-full rounded-xl border bg-surface px-3 font-medium text-foreground transition-colors hover:border-muted"
      >
        {direct.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}, {formatCents(option.centsPerPoint)}
          </option>
        ))}
        {partners.length > 0 && (
          <optgroup label="Transfer to">
            {partners.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}, {formatCents(option.centsPerPoint)}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}
