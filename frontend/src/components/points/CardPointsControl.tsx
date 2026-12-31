'use client';

import { usePoints } from '@/contexts/PointsContext';
import { formatCents } from '@/lib/cards';
import { usePointSettings } from '@/store/usePointSettings';
import CentsInput from './CentsInput';
import ProgramSelect from './ProgramSelect';

interface CardPointsControlProps {
  cardId: string;
  label: string;
  onChange?: () => void;
}

/** Sets what one card's points are worth. Until it is used, the card follows the Points page. */
export default function CardPointsControl({ cardId, label, onChange }: CardPointsControlProps) {
  const { values } = usePoints();
  const own = usePointSettings((s) => s.cards[cardId]);
  const setCard = usePointSettings((s) => s.setCard);

  const points = values?.cards[cardId];
  const program = values?.programs.find((p) => p.id === points?.program);
  if (!points || !program) return null;

  const usual = program.options.find((option) => option.id === program.selected);
  const choose = (option: string) => {
    if (option === '') setCard(cardId, null);
    else setCard(cardId, option === 'custom' ? { option, cents: points.centsPerPoint } : { option });
    onChange?.();
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <ProgramSelect
        program={program}
        label={label}
        value={own?.option ?? ''}
        onChange={choose}
        without={['custom', program.selected]}
      >
        {usual && <option value="">{usual.label}, {formatCents(usual.centsPerPoint)}</option>}
        {/* Still listed when chosen for this card, so the menu always shows what is set */}
        {usual && own?.option === usual.id && usual.id !== 'custom' && (
          <option value={usual.id}>{usual.label}, {formatCents(usual.centsPerPoint)}</option>
        )}
        <option value="custom">
          Your own value{own?.option === 'custom' ? `, ${formatCents(own.cents ?? 0)}` : ''}
        </option>
      </ProgramSelect>
      {own?.option === 'custom' && (
        <CentsInput
          label="Each point is worth"
          value={own.cents ?? 0}
          onChange={(cents) => {
            if (cents === null) return;
            setCard(cardId, { option: 'custom', cents });
            onChange?.();
          }}
          className="max-w-xs text-foreground"
        />
      )}
    </div>
  );
}
