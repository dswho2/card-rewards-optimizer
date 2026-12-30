'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useTheme } from 'next-themes';
import { formatPercent } from '@/lib/cards';
import { cn } from '@/lib/utils';
import type { Handles } from './handles';
import type { MapProps } from './layout';
import { createSkyline, keyOf, skylineRowAt, stageFor } from './skylineScene';

interface SkylineProps extends MapProps, Handles {
  /** Set here so the map can ask which row is under the pointer. */
  rowAtRef: React.RefObject<((x: number, y: number) => number) | null>;
}

/**
 * The same map as a lit city. Height is the percent back, and only the best card in each
 * category is switched on. Choosing a category or card lowers everything else to the ground.
 */
export default function Skyline({
  columns, rows, layout, pointed, max, cardHandle, categoryButton, rowAtRef,
}: SkylineProps) {
  const dark = useTheme().resolvedTheme !== 'light';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labels = useRef(new Map<string, HTMLSpanElement>());
  const scene = useRef<ReturnType<typeof createSkyline> | null>(null);
  const { width, height, left, small, columnWidth, artWidth } = layout;
  const stage = useMemo(
    () => stageFor({ height, left, small, columnWidth, artWidth }, rows.length),
    [height, left, small, columnWidth, artWidth, rows.length]
  );
  const activeRow = rows.findIndex((row) => pointed && 'category' in pointed && pointed.category === row.category);
  /** Numbers go next to towers, or on top of them where columns are narrow. */
  const beside = columnWidth >= 92;

  useEffect(() => {
    const made = createSkyline(canvasRef.current!, (placeOf) => {
      labels.current.forEach((label, key) => {
        const place = placeOf(key);
        // On top of the tower. Those beside one stay level with the category name.
        if (place) label.style.transform = `translate(${place.x}px, ${label.dataset.y ?? place.top}px)`;
      });
    });
    scene.current = made;
    return () => {
      made.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.update({ columns, rows, layout, pointed, max, stage, dark });
    rowAtRef.current = (x, y) => skylineRowAt(x, y, { columns, rows, pointed, max, stage });
  });

  return (
    <>
      <div
        aria-hidden
        className={cn('pointer-events-none absolute inset-x-0 top-0 rounded-2xl bg-raised transition duration-200', activeRow < 0 && 'opacity-0')}
        style={{
          height: stage.rowHeight,
          transform: `translateY(${stage.rowY(Math.max(0, activeRow)) - stage.rowHeight / 2}px)`,
        }}
      />
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0" style={{ width, height }} />
      {rows.map((row, index) => columns.map(({ card }) => {
        const key = keyOf(row.category, card.id);
        const percent = row.percents.get(card.id) ?? 0;
        const wins = row.winners.includes(card.id);
        const active = pointed && ('category' in pointed ? pointed.category === row.category : pointed.cardId === card.id);
        return (
          <span
            key={key}
            aria-hidden
            data-y={beside ? stage.rowY(index) : undefined}
            ref={(element) => {
              if (element) labels.current.set(key, element);
              return () => { labels.current.delete(key); };
            }}
            className={cn(
              'pointer-events-none absolute left-0 top-0 whitespace-nowrap font-semibold leading-none transition-opacity duration-200',
              beside && !wins && 'text-muted',
              active || (wins && !pointed) ? 'opacity-100' : 'opacity-0'
            )}
          >
            <span
              className={cn('absolute -translate-y-1/2', !beside && '-translate-x-1/2')}
              style={{
                left: beside ? stage.radius + 8 : 0,
                fontSize: beside ? 13 + (percent / max) * 5 : 11,
                color: !beside && wins ? '#0b0c0f' : undefined,
              }}
            >
              {small ? Number(percent.toFixed(1)) : formatPercent(percent)}
            </span>
          </span>
        );
      }))}
      {columns.map(({ card, at, dragged }) => (
        <div
          key={card.id}
          className={cn('absolute left-0 top-0', dragged ? 'z-10' : 'transition-transform duration-300 ease-out')}
          style={{ transform: `translateX(${stage.columnX(at) - artWidth / 2}px)` }}
        >
          {cardHandle(card, { left: 0, top: 2, width: artWidth })}
        </div>
      ))}
      <div className={cn('sticky left-0 z-20', layout.scrolls && 'bg-surface')} style={{ width: left - 8, height }}>
        {rows.map((row, index) => categoryButton(row, { left: 0, width: left - 8, top: stage.rowY(index) }))}
      </div>
    </>
  );
}
