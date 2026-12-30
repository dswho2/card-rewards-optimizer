'use client';

import { formatCents } from '@/lib/cards';
import type { PointOption, PointProgram } from '@/types';

interface ProgramSelectProps {
  program: PointProgram;
  label: string;
  value: string;
  onChange: (optionId: string) => void;
  /** Entries shown before the program's own options. */
  children?: React.ReactNode;
  /** Leaves out an option listed another way. */
  without?: string[];
}

/** Chooses what points will be used for, which sets what each is worth. */
export default function ProgramSelect({ program, label, value, onChange, children, without = [] }: ProgramSelectProps) {
  const options = program.options.filter((option) => !without.includes(option.id));
  const partners = options.filter((option) => option.partner);
  const show = (option: PointOption) => (
    <option key={option.id} value={option.id}>
      {option.label}, {formatCents(option.centsPerPoint)}
    </option>
  );

  return (
    <label className="flex flex-wrap items-center gap-x-3 gap-y-2 text-muted">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 max-w-full rounded-xl border bg-surface px-3 font-medium text-foreground transition-colors hover:border-muted"
      >
        {children}
        {options.filter((option) => !option.partner).map(show)}
        {partners.length > 0 && <optgroup label="Transfer to">{partners.map(show)}</optgroup>}
      </select>
    </label>
  );
}
