'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { formatPercent } from '@/lib/cards';
import { cn } from '@/lib/utils';
import type { Handles } from './handles';
import type { MapProps } from './layout';
import { createSkyline, keyOf } from './skylineScene';
import { barAt, barHeight, type Stage } from './stage';

interface SkylineProps extends MapProps, Handles {
  stage: Stage;
}

/**
 * The same map as a 3D bar chart on a slab. Height is the percent back, and the best card in each
 * category is in colour. Choosing a category or card lowers everything else out of its way.
 */
export default function Skyline({
  columns, rows, layout, pointed, max, stage, cardHandle, categoryButton,
}: SkylineProps) {
  const dark = useTheme().resolvedTheme !== 'light';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labels = useRef(new Map<string, HTMLSpanElement>());
  const scene = useRef<ReturnType<typeof createSkyline> | null>(null);
  const { cell, slab, width, height } = stage;

  useEffect(() => {
    const made = createSkyline(canvasRef.current!, (topOf) => {
      labels.current.forEach((label, key) => {
        const top = topOf(key);
        if (top) label.style.transform = `translate(${top.x}px, ${top.y}px) translate(-50%, -50%)`;
      });
    });
    scene.current = made;
    return () => {
      made.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => scene.current?.update({ columns, rows, pointed, max, stage, dark }));

  const everyRow = rows.map((_, row) => row);
  const standing = pointed && 'cardId' in pointed ? columns.filter(({ card }) => card.id === pointed.cardId) : columns;
  /** Whether a taller bar in front covers this one's number. */
  const covered = (row: number, cardId: string, at: number) => {
    const top = stage.project(stage.columnX(at), barHeight(rows[row].percents.get(cardId) ?? 0, max, stage), stage.rowZ(row));
    const front = barAt(top.x, top.y, everyRow, { columns: standing, rows, max, stage });
    return front !== null && (front.row !== row || front.cardId !== cardId);
  };
  const cardWidth = cell * 0.92;
  const nameWidth = layout.small ? 96 : 176;

  return (
    <>
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0" style={{ width, height }} />
      {rows.map((row, index) => columns.map(({ card, at }) => {
        const key = keyOf(row.category, card.id);
        const percent = row.percents.get(card.id) ?? 0;
        const wins = row.winners.includes(card.id);
        const active = pointed && ('category' in pointed ? pointed.category === row.category : pointed.cardId === card.id);
        const chosenRow = pointed && 'category' in pointed;
        const shown = (pointed ? active : wins) && (chosenRow || !covered(index, card.id, at));
        return (
          <span
            key={key}
            aria-hidden
            ref={(element) => {
              if (element) labels.current.set(key, element);
              return () => { labels.current.delete(key); };
            }}
            className={cn(
              'pointer-events-none absolute left-0 top-0 whitespace-nowrap font-semibold leading-none tracking-tight transition-opacity duration-200',
              shown ? 'opacity-100' : 'opacity-0'
            )}
            style={{ fontSize: Math.max(9, Math.min(15, cell * 0.25)), color: wins || !dark ? '#0b0c0f' : '#fff' }}
          >
            {cell < 44 ? Number(percent.toFixed(1)) : formatPercent(percent)}
          </span>
        );
      }))}
      {columns.map(({ card, at, dragged }) => {
        const spot = stage.project(stage.columnX(at), 0, stage.cardZ);
        return (
          <div
            key={card.id}
            className={cn('absolute left-0 top-0', dragged ? 'z-10' : 'transition-transform duration-300 ease-out')}
            style={{ transform: `translate(${spot.x}px, ${spot.y}px) ${stage.lie}` }}
          >
            {cardHandle(card, { left: -cardWidth / 2, top: -cardWidth / 1.586 / 2, width: cardWidth })}
          </div>
        );
      })}
      {rows.map((row, index) => {
        const edge = stage.project(slab.width / 2, 0, stage.rowZ(index));
        return categoryButton(row, { left: edge.x + 4, width: Math.min(nameWidth, width - edge.x - 4), top: edge.y });
      })}
    </>
  );
}
