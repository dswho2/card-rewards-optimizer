import { useTheme } from 'next-themes';
import { formatPercent } from '@/lib/cards';
import { cn } from '@/lib/utils';
import { glowColor, type MapProps } from './layout';
import type { Handles } from './handles';

/** Space for the cards along the top. */
const topFor = (small: boolean) => (small ? 50 : 82);

export const lightsRowAt = (y: number, { rows, layout }: Pick<MapProps, 'rows' | 'layout'>) =>
  Math.floor((y - topFor(layout.small)) / ((layout.height - topFor(layout.small)) / rows.length));

/**
 * A string of lights hangs from each card. Size and brightness both follow the percent back on
 * one scale for the whole map, so a 5% light is never mistaken for a 2% one. Only the best card
 * in each category is switched on.
 */
export default function Lights({ columns, rows, layout, pointed, max, cardHandle, categoryButton }: MapProps & Handles) {
  const dark = useTheme().resolvedTheme !== 'light';
  const { small, left, height, columnWidth, artWidth } = layout;
  const top = topFor(small);
  const rowHeight = (height - top) / rows.length;
  const category = pointed && 'category' in pointed ? pointed.category : null;
  const cardId = pointed && 'cardId' in pointed ? pointed.cardId : null;
  const activeRow = rows.findIndex((row) => row.category === category);
  const beside = columnWidth >= 92;
  const biggest = Math.min(beside ? 46 : 38, columnWidth - 6);

  return (
    <>
      <div
        aria-hidden
        className={cn('pointer-events-none absolute inset-x-0 top-0 rounded-2xl bg-raised transition duration-200', activeRow < 0 && 'opacity-0')}
        style={{ height: rowHeight, transform: `translateY(${top + Math.max(0, activeRow) * rowHeight}px)` }}
      />
      {columns.map(({ card, at, dragged }) => {
        const color = glowColor(card.name, dark);
        return (
          <div
            key={card.id}
            className={cn('absolute left-0 top-0', dragged ? 'z-10' : 'transition-transform duration-300 ease-out')}
            style={{ width: columnWidth, transform: `translateX(${left + at * columnWidth}px)` }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 w-px -translate-x-1/2 transition-colors duration-200"
              style={{
                top: artWidth / 1.586 + 4,
                height: top + (rows.length - 0.5) * rowHeight - artWidth / 1.586 - 4,
                background: cardId === card.id ? color : 'var(--line)',
              }}
            />
            {rows.map((row, index) => {
              const percent = row.percents.get(card.id) ?? 0;
              const share = Math.min(1, percent / max);
              const wins = row.winners.includes(card.id);
              const active = index === activeRow || cardId === card.id;
              const quiet = pointed !== null && !active;
              const size = 5 + (biggest - 5) * share ** 1.25;
              const inside = !beside && size >= 27;
              const label = small ? String(Number(percent.toFixed(1))) : formatPercent(percent);
              return (
                <div
                  key={row.category}
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 grid place-items-center"
                  style={{ top: top + index * rowHeight, height: rowHeight }}
                >
                  <span
                    className="relative rounded-full transition-all duration-300"
                    style={{
                      width: size,
                      height: size,
                      background: `color-mix(in oklab, ${color} ${quiet ? 16 : active ? 60 : 34}%, var(--surface))`,
                    }}
                  >
                    {/* The light itself, faded in and out over the bulb */}
                    {wins && (
                      <span
                        className={cn('absolute inset-0 rounded-full transition-opacity duration-300', quiet && 'opacity-0')}
                        style={{
                          background: `radial-gradient(circle at 50% 42%, color-mix(in oklab, ${color}, white ${Math.round(25 + share * 60)}%), ${color} ${Math.round(45 + share * 20)}%)`,
                          boxShadow: `0 0 ${size * 0.35}px color-mix(in srgb, ${color}, transparent 25%), 0 0 ${size * 1.3}px color-mix(in srgb, ${color}, transparent ${Math.round(85 - share * 45)}%)`,
                        }}
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      'absolute whitespace-nowrap font-semibold leading-none transition-opacity duration-200',
                      !wins && 'text-muted',
                      (wins && !pointed) || active ? 'opacity-100' : 'opacity-0'
                    )}
                    style={{
                      fontSize: beside ? 13 + share * 5 : 11,
                      color: inside && wins && !quiet ? '#0b0c0f' : undefined,
                      ...(beside
                        ? { left: columnWidth / 2 + size / 2 + 8 }
                        : inside ? {} : { top: rowHeight / 2 + size / 2 + 3 }),
                    }}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
            {cardHandle(card, { width: artWidth, left: (columnWidth - artWidth) / 2, top: 2 })}
          </div>
        );
      })}
      <div
        className={cn('sticky left-0 z-20', layout.scrolls && 'bg-surface')}
        style={{ width: left - 8, height }}
      >
        {rows.map((row, index) => categoryButton(row, { left: 0, width: left - 8, top: top + (index + 0.5) * rowHeight }))}
      </div>
    </>
  );
}
