import type { ReactNode } from 'react';
import type { Card } from '@/types';
import type { MapRow } from './layout';

export interface Place {
  left: number;
  top: number;
  width: number;
}

/** The parts of the map people press, which each view puts where it needs them. */
export interface Handles {
  /** A card that opens its page, or drags its column. */
  cardHandle: (card: Card, place: Place) => ReactNode;
  /** A category name. `top` is its middle. */
  categoryButton: (row: MapRow, place: Place) => ReactNode;
}
