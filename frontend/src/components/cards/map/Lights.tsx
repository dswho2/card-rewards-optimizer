import { cardColor, formatPercent } from '@/lib/cards';
import { cn } from '@/lib/utils';
import type { Card } from '@/types';
import { ON_LIGHT, lightColor, strengthOf, type MapLayout, type MapRow, type Pointed } from './layout';

interface LightsProps {
  cards: Card[];
  rows: MapRow[];
  layout: MapLayout;
  pointed: Pointed;
  /** The percent shown at full size. */
  max: number;
}

/** Each card shines down its column. The more it pays, the bigger and brighter the light. */
export default function Lights({ cards, rows, layout, pointed, max }: LightsProps) {
  const { small, left, top, height, columnWidth, rowHeight, artWidth } = layout;
  const category = pointed && 'category' in pointed ? pointed.category : null;
  const cardId = pointed && 'cardId' in pointed ? pointed.cardId : null;
  const activeRow = rows.findIndex((row) => row.category === category);
  const beamWidth = Math.min(52, columnWidth * 0.62);
  const beamTop = artWidth / 1.586 + (small ? 9 : 14);
  const biggest = small ? 32 : 42;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div
        className={cn('absolute inset-x-0 rounded-2xl bg-raised transition duration-200', activeRow < 0 && 'opacity-0')}
        style={{ height: rowHeight, transform: `translateY(${top + Math.max(0, activeRow) * rowHeight}px)` }}
      />
      {cards.map((card, column) => {
        const color = lightColor(cardColor(card.name));
        const lit = cardId === card.id || rows[activeRow]?.winners.includes(card.id);
        return (
          <div
            key={card.id}
            className="absolute left-0 top-0 transition-transform duration-500 ease-out"
            style={{ width: columnWidth, transform: `translateX(${left + column * columnWidth}px)` }}
          >
            {/* Starts below the card, so it can never show over it */}
            <div
              className="absolute rounded-t-lg transition-opacity duration-200"
              style={{
                top: beamTop,
                height: height - beamTop,
                width: beamWidth,
                left: (columnWidth - beamWidth) / 2,
                background: `linear-gradient(${color}, transparent 92%)`,
                opacity: lit ? 0.34 : pointed ? 0.06 : 0.13,
              }}
            />
            {rows.map((row, index) => {
              const percent = row.percents.get(card.id) ?? 0;
              const strength = strengthOf(percent, max);
              const wins = row.winners.includes(card.id);
              const active = index === activeRow || cardId === card.id;
              const numbered = wins || active;
              const size = numbered ? biggest - (wins ? (1 - strength) * 6 : 6) : 7 + strength * (biggest - 16);
              return (
                <div
                  key={row.category}
                  className="absolute inset-x-0 grid place-items-center"
                  style={{ top: top + index * rowHeight, height: rowHeight }}
                >
                  <span
                    className="grid place-items-center rounded-full font-semibold transition-all duration-200"
                    style={{
                      width: size,
                      height: size,
                      fontSize: small ? 11 : 13,
                      color: wins ? ON_LIGHT : 'var(--foreground)',
                      background: wins
                        ? `radial-gradient(circle at 35% 30%, color-mix(in oklab, ${color}, white 35%), ${color} 65%)`
                        : `color-mix(in oklab, ${color} ${numbered ? 24 : 42 + strength * 40}%, var(--surface))`,
                      boxShadow: wins ? `0 0 26px 1px color-mix(in srgb, ${color}, transparent 45%)` : undefined,
                      opacity: pointed && !active ? 0.25 : 1,
                    }}
                  >
                    {numbered && (active || !pointed) && (small ? Number(percent.toFixed(1)) : formatPercent(percent))}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
