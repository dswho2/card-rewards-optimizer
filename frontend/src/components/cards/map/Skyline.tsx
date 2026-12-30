import { motion } from 'motion/react';
import { cardColor, formatPercent } from '@/lib/cards';
import type { Card } from '@/types';
import { ON_LIGHT, floorFor, lightColor, strengthOf, type MapLayout, type MapRow, type Pointed } from './layout';

interface SkylineProps {
  cards: Card[];
  rows: MapRow[];
  layout: MapLayout;
  pointed: Pointed;
  max: number;
}

/** Space left around each tower: part of a row in front and behind. */
const INSET = 0.17;
/** Height of a tower lying low, as a share of the tallest. */
const SUNK = 0.03;

const shape = (...points: [number, number][]) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;

function towerAt(layout: MapLayout, rows: number, column: number, row: number, height: number) {
  const floor = floorFor(layout, rows);
  const half = Math.min(30, layout.columnWidth * 0.36) / layout.columnWidth;
  const back = row + INSET;
  const front = row + 1 - INSET;
  const at = (side: number, depth: number, up: number): [number, number] => [
    floor.x(column + side, depth),
    floor.y(depth) - up * floor.scaleAt(depth),
  ];
  // Seen from the middle, so a tower shows whichever side faces the middle
  const inner = floor.x(column, front) < floor.middle ? half : -half;
  return {
    front: shape(at(-half, front, 0), at(half, front, 0), at(half, front, height), at(-half, front, height)),
    side: shape(at(inner, front, 0), at(inner, back, 0), at(inner, back, height), at(inner, front, height)),
    roof: shape(at(-half, front, height), at(half, front, height), at(half, back, height), at(-half, back, height)),
    label: {
      x: floor.x(column, row + 0.5),
      y: (at(0, front, height)[1] + at(0, back, height)[1]) / 2,
    },
    box: { x1: at(-half, front, 0)[0], x2: at(half, front, 0)[0], y1: at(0, back, height)[1], y2: at(0, front, 0)[1] },
  };
}

const heightOf = (percent: number, max: number, layout: MapLayout) => (percent / max) * layout.towerHeight;

/**
 * The row under the pointer. Only standing towers can be in the way: the chosen row's, or the
 * winners when no row is chosen.
 */
export function skylineRowAt(
  x: number, y: number, chosen: number, { cards, rows, layout, max }: Omit<SkylineProps, 'pointed'>
): number {
  const rowsToTry = chosen >= 0 ? [chosen] : rows.map((_, row) => row).reverse();
  for (const row of rowsToTry) {
    const hit = cards.some((card, column) => {
      if (chosen < 0 && !rows[row].winners.includes(card.id)) return false;
      const height = heightOf(rows[row].percents.get(card.id) ?? 0, max, layout);
      const { box } = towerAt(layout, rows.length, column, row, height);
      return x >= box.x1 && x <= box.x2 && y >= box.y1 && y <= box.y2;
    });
    if (hit) return row;
  }
  const floor = floorFor(layout, rows.length);
  return rows.findIndex((_, row) => y >= floor.y(row) && y < floor.y(row + 1));
}

/**
 * The same map standing up. Only the best card in each category stands at first, so no tower is
 * lost behind another. Pointing at a category or card raises all of its towers and lowers the rest.
 */
export default function Skyline({ cards, rows, layout, pointed, max }: SkylineProps) {
  const { small, width, height, columnWidth } = layout;
  const floor = floorFor(layout, rows.length);
  const category = pointed && 'category' in pointed ? pointed.category : null;
  const cardId = pointed && 'cardId' in pointed ? pointed.cardId : null;
  const activeRow = rows.findIndex((row) => row.category === category);
  const last = cards.length - 0.5;
  const quad = (x1: number, x2: number, r1: number, r2: number) =>
    shape(
      [floor.x(x1, r1), floor.y(r1)], [floor.x(x2, r1), floor.y(r1)],
      [floor.x(x2, r2), floor.y(r2)], [floor.x(x1, r2), floor.y(r2)]
    );
  const street = Math.min(30, columnWidth * 0.36) / columnWidth;

  return (
    <svg aria-hidden width={width} height={height} className="pointer-events-none absolute inset-0 overflow-visible">
      <defs>
        {cards.map((card) => (
          <linearGradient key={card.id} id={`street-${card.id}`} x1="0" x2="0" y1="0" y2="1">
            <stop style={{ stopColor: lightColor(cardColor(card.name)) }} />
            <stop offset="1" style={{ stopColor: lightColor(cardColor(card.name)) }} stopOpacity="0.15" />
          </linearGradient>
        ))}
      </defs>
      {rows.map((row, index) => (
        <path
          key={row.category}
          d={quad(-0.5, last, index + 0.04, index + 0.96)}
          className="fill-raised transition-opacity duration-200"
          opacity={index === activeRow ? 1 : 0.35}
        />
      ))}
      {cards.map((card, column) => (
        <motion.path
          key={card.id}
          initial={false}
          animate={{
            d: quad(column - street, column + street, 0, rows.length),
            opacity: cardId === card.id ? 0.3 : 0.1,
          }}
          fill={`url(#street-${card.id})`}
        />
      ))}
      {rows.map((row, index) =>
        cards.map((card, column) => {
          const color = lightColor(cardColor(card.name));
          const percent = row.percents.get(card.id) ?? 0;
          const wins = row.winners.includes(card.id);
          const active = index === activeRow || cardId === card.id;
          const sunk = pointed ? !active : !wins;
          const tower = towerAt(
            layout, rows.length, column, index,
            sunk ? SUNK * layout.towerHeight : heightOf(percent, max, layout)
          );
          const flat = towerAt(layout, rows.length, column, index, 0);
          const strength = sunk ? 14 + (pointed ? 0 : strengthOf(percent, max) * 40) : wins ? 100 : 62;
          const base = `color-mix(in oklab, ${color} ${strength}%, var(--surface))`;
          const numbered = !sunk;
          const transition = {
            type: 'spring' as const, stiffness: 260, damping: 30,
            delay: pointed ? 0 : index * 0.012,
          };
          return (
            <g key={`${row.category}-${card.id}`} className="[&>path]:transition-[fill] [&>path]:duration-200">
              <motion.path
                initial={{ d: flat.side }} animate={{ d: tower.side }} transition={transition}
                style={{ fill: `color-mix(in oklab, ${base}, black ${sunk ? 12 : 48}%)` }}
              />
              <motion.path
                initial={{ d: flat.front }} animate={{ d: tower.front }} transition={transition}
                style={{ fill: `color-mix(in oklab, ${base}, black ${sunk ? 8 : 28}%)` }}
              />
              <motion.path
                initial={{ d: flat.roof }} animate={{ d: tower.roof }} transition={transition}
                style={{ fill: base }}
              />
              <motion.text
                initial={{ x: flat.label.x, y: flat.label.y, opacity: 0 }}
                animate={{ x: tower.label.x, y: tower.label.y, opacity: numbered ? 1 : 0 }}
                transition={transition}
                textAnchor="middle" dominantBaseline="central"
                fontSize={small ? 10.5 : 13} fontWeight={600}
                fill={wins ? ON_LIGHT : 'var(--foreground)'}
              >
                {small ? Number(percent.toFixed(1)) : formatPercent(percent)}
              </motion.text>
            </g>
          );
        })
      )}
    </svg>
  );
}
