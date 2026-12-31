'use client';

import CardArt from '@/components/CardArt';
import Switch from '@/components/ui/Switch';
import {
  categoryLabel, choicesFor, chosenCategory, formatDay, formatRate, quartersFor, shortName, today, type Quarter,
} from '@/lib/cards';
import { usePreferences } from '@/store/usePreferences';
import { useCardSettings } from '@/hooks/useCardSettings';
import type { Card } from '@/types';

const SHOWN_QUARTERS = 2;

function activationText({ activation }: Quarter, activated: boolean): string {
  if (activated) return 'Activated';
  if (!activation) return 'Activate with your bank';
  const day = formatDay(activation.date);
  if (activation.kind === 'from') {
    return activation.date > today() ? `Activation opens ${day}` : 'Activate with your bank';
  }
  return activation.date < today() ? `Activation closed ${day}` : `Activate with your bank by ${day}`;
}

interface BonusSettingsProps {
  cards: Card[];
  /** For the page about one card, which already shows its picture and name. */
  single?: boolean;
}

/** For cards whose bonus depends on the user: rotating quarters, and choose-your-own categories. */
export default function BonusSettings({ cards, single = false }: BonusSettingsProps) {
  const settings = useCardSettings();
  const toggleActivated = usePreferences((s) => s.toggleActivated);
  const choose = usePreferences((s) => s.choose);

  const adjustable = cards.filter((card) => quartersFor(card).length > 0 || choicesFor(card).length > 0);
  if (adjustable.length === 0) return null;

  return (
    <section className={single ? 'mt-4' : 'mt-16'}>
      {!single && (
        <>
          <h2 className="text-2xl font-semibold tracking-tight">Changing bonuses</h2>
          <p className="mb-6 mt-2 text-muted">
            These cards depend on what you&apos;ve activated or chosen with the bank. Keep this the same as your account.
          </p>
        </>
      )}
      <ul className="flex flex-col gap-3">
        {adjustable.map((card) => {
          const name = shortName(card.name);
          const choices = choicesFor(card);
          const choice = card.rewards.find((r) => r.reward_type === 'choice');
          return (
            <li key={card.id} className="rounded-3xl border bg-surface p-5">
              <div className="flex flex-wrap items-center gap-4">
                {!single && (
                  <CardArt name={card.name} imageUrl={card.image_url} small sizes="80px" className="w-16 shrink-0" />
                )}
                <h3 className="flex-1 text-lg font-semibold">
                  {!single ? name : choice ? 'Your bonus category' : 'Quarterly bonuses'}
                </h3>
                {choice && (
                  <label className="flex items-center gap-3 text-muted max-sm:w-full">
                    {formatRate(choice.multiplier)} on
                    <select
                      value={chosenCategory(card, settings)}
                      onChange={(event) => choose(card.id, event.target.value)}
                      className="h-11 rounded-xl border bg-background px-3 font-medium text-foreground transition-colors hover:border-muted max-sm:flex-1"
                    >
                      {choices.map((category) => (
                        <option key={category} value={category}>
                          {category === 'Travel' ? 'Travel' : categoryLabel(category)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {quartersFor(card).slice(0, SHOWN_QUARTERS).map((quarter) => {
                const activated = settings.activated.includes(quarter.key);
                return (
                  <div key={quarter.key} className="mt-4 flex items-center gap-4 border-t pt-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-muted">
                        {quarter.current ? `Now, until ${formatDay(quarter.end)}` : `From ${formatDay(quarter.start)}`}
                      </p>
                      <p className="mt-0.5 font-medium">
                        {quarter.rewards
                          .map((r) => `${formatRate(r.multiplier)} ${categoryLabel(r.category).toLowerCase()}`)
                          .join(', ')}
                      </p>
                      <p className="mt-0.5 text-sm text-muted">{activationText(quarter, activated)}</p>
                    </div>
                    <Switch
                      checked={activated}
                      onChange={() => toggleActivated(quarter.key)}
                      label={`${name} activated ${quarter.current ? 'this quarter' : `from ${formatDay(quarter.start)}`}`}
                    />
                  </div>
                );
              })}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
