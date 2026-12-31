import type { MapProps, Pointed, Column, MapRow } from './layout';

/** Share of a square a bar fills. The rest is the gap to its neighbours. */
export const FILL = 0.84;
/** Slab in front of the bars for the cards, and around the rest, in squares. */
const APRON = 0.82;
const EDGE = 0.16;

export interface Point {
  x: number;
  y: number;
}

/**
 * Where everything in the 3D chart stands. World units are screen pixels, with the middle of the
 * slab at the origin: x runs along the cards, y up, and z from the back row to the front.
 */
export interface Stage {
  width: number;
  height: number;
  /** How far the chart is turned. */
  turn: number;
  pitch: number;
  /** Where the origin is on screen. */
  origin: Point;
  /** Side of one square. */
  cell: number;
  /** Height of the tallest bar. */
  tall: number;
  slab: { width: number; depth: number; thickness: number; centre: number };
  columnX: (at: number) => number;
  rowZ: (row: number) => number;
  /** Middle of the cards lying in front. */
  cardZ: number;
  project: (x: number, y: number, z: number) => Point;
  /** CSS that lays a flat element on the ground, for the part of a transform after its position. */
  lie: string;
  /** Sideways movement on screen from one column to the next. */
  step: number;
}

export function stageFor(available: number, room: number, columns: number, rows: number): Stage {
  const small = available < 600;
  // Phones look down more steeply, which spreads the rows out for a finger
  const pitch = ((small ? 54 : 38) * Math.PI) / 180;
  const rise = small ? 1.9 : 1.5;
  const turn = ((small ? 17 : 30) * Math.PI) / 180;
  // Names go on the right, where no bar can rise in front of them. The back rows need the room.
  const names = small ? 70 : 128;
  const [cos, sin, down] = [Math.cos(turn), Math.sin(turn), Math.sin(pitch)];
  const across = columns + EDGE * 2;
  const deep = rows + APRON + EDGE * 2;
  // Everything grows with the square, so find the largest one that fits
  const wide = across * cos + deep * sin;
  const high = (across * sin + deep * cos) * down + rise * Math.cos(pitch) + 0.3;
  const cell = Math.max(small ? 23 : 30, Math.min((available - names - (small ? 4 : 24)) / wide, (room - 12) / high, 76));
  const width = Math.max(available, wide * cell + names + 4);
  const tall = cell * rise;
  const height = Math.min(room, high * cell + 24);
  const slab = { width: across * cell, depth: deep * cell, thickness: cell * 0.26, centre: 0 };
  const spare = width - names - wide * cell;
  const origin = {
    x: spare / 2 + (deep * cell * sin + across * cell * cos) / 2,
    y: (height - high * cell) / 2 + tall * Math.cos(pitch) + ((across * sin + deep * cos) * down * cell) / 2,
  };
  const back = -slab.depth / 2 + EDGE * cell;
  return {
    width, height, turn, pitch, origin, cell, tall, slab,
    columnX: (at) => (at - (columns - 1) / 2) * cell,
    rowZ: (row) => back + (row + 0.5) * cell,
    cardZ: back + (rows + APRON / 2 + 0.05) * cell,
    project: (x, y, z) => ({
      x: origin.x + x * cos - z * sin,
      y: origin.y + (x * sin + z * cos) * down - y * Math.cos(pitch),
    }),
    lie: `matrix(${cos}, ${sin * down}, ${-sin}, ${cos * down}, 0, 0)`,
    step: cell * cos,
  };
}

/** A bar that has stepped aside is a tile. */
export const TILE = 0.05;
export const barHeight = (percent: number, max: number, stage: Stage) =>
  Math.max(TILE * stage.cell, (percent / max) * stage.tall);

interface Scene {
  columns: Column[];
  rows: MapRow[];
  max: MapProps['max'];
  stage: Stage;
}

export interface Cell {
  row: number;
  cardId: string;
}

/**
 * The bar nearest the viewer at a point on screen, out of the rows given, at full height.
 * Works from where bars are headed, so it holds still while they move.
 */
export function barAt(x: number, y: number, among: number[], { columns, rows, max, stage }: Scene): Cell | null {
  const { turn, pitch, origin, cell } = stage;
  // Every point on the sight line is this ground point plus t times the way to the viewer
  const a = x - origin.x;
  const b = (y - origin.y) / Math.sin(pitch);
  const gx = a * Math.cos(turn) + b * Math.sin(turn);
  const gz = -a * Math.sin(turn) + b * Math.cos(turn);
  const way = [Math.cos(pitch) * Math.sin(turn), Math.sin(pitch), Math.cos(pitch) * Math.cos(turn)];
  const half = (cell * FILL) / 2;
  let nearest = -Infinity;
  let found: Cell | null = null;
  among.forEach((row) => columns.forEach(({ card, at }) => {
    const height = barHeight(rows[row].percents.get(card.id) ?? 0, max, stage);
    const cx = stage.columnX(at);
    const cz = stage.rowZ(row);
    const x1 = (cx - half - gx) / way[0];
    const x2 = (cx + half - gx) / way[0];
    const z1 = (cz - half - gz) / way[2];
    const z2 = (cz + half - gz) / way[2];
    const enter = Math.max(x1, z1, 0);
    const leave = Math.min(x2, z2, height / way[1]);
    if (enter <= leave && leave > nearest) {
      nearest = leave;
      found = { row, cardId: card.id };
    }
  }));
  return found;
}

/** The category at a point on screen, or -1. A chosen category's bars come first, so it holds steady. */
export function stageRowAt(x: number, y: number, pointed: Pointed, scene: Scene): number {
  const { rows, stage } = scene;
  const chosen = rows.findIndex((row) => pointed && 'category' in pointed && row.category === pointed.category);
  const bar = barAt(x, y, chosen >= 0 ? [chosen] : rows.map((_, row) => row), scene);
  if (bar) return bar.row;
  const a = x - stage.origin.x;
  const b = (y - stage.origin.y) / Math.sin(stage.pitch);
  const gx = a * Math.cos(stage.turn) + b * Math.sin(stage.turn);
  const gz = -a * Math.sin(stage.turn) + b * Math.cos(stage.turn);
  const ground = Math.abs(gx) > stage.slab.width / 2
    ? -1
    : rows.findIndex((_, row) => Math.abs(gz - stage.rowZ(row)) <= stage.cell / 2);
  // Off the slab, a lowered bar may be about to rise here, so answer for it now
  return ground < 0 && chosen >= 0 ? stageRowAt(x, y, null, scene) : ground;
}
