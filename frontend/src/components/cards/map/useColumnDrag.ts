import { useCallback, useEffect, useRef, useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';

/** Pixels a press can wander and still be a click. */
const SLOP = 6;
const HOLD_MS = 280;
/** Dragging this close to the edge of a scrolling map scrolls it. */
const EDGE = 44;

interface Drag {
  id: string;
  order: string[];
  /** Where the column is, counted in columns. */
  at: number;
}

interface Options {
  order: string[];
  /** On-screen width of one column. */
  step: number;
  scroller: React.RefObject<HTMLElement | null>;
  onReorder: (order: string[]) => void;
}

/** Lets a card at the head of a column be dragged sideways, taking its column with it. */
export function useColumnDrag({ order, step, scroller, onReorder }: Options) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const live = useRef<Drag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const justDragged = useRef(false);

  useEffect(() => () => stop.current?.(), []);

  const show = (next: Drag | null) => {
    live.current = next;
    setDrag(next);
  };

  const onPointerDown = (event: React.PointerEvent, id: string) => {
    if (event.button !== 0 || !event.isPrimary || order.length < 2) return;
    justDragged.current = false;
    const { clientX: x, clientY: y, pointerType, pointerId } = event;
    const from = order.indexOf(id);
    const scrolled = scroller.current?.scrollLeft ?? 0;

    const begin = () => {
      justDragged.current = true;
      show({ id, order, at: from });
    };
    // A finger may be scrolling, so moving a card takes a short hold
    const hold = pointerType === 'mouse' ? undefined : setTimeout(begin, HOLD_MS);

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (!live.current) {
        if (Math.hypot(e.clientX - x, e.clientY - y) <= SLOP) return;
        if (pointerType !== 'mouse') return end();
        begin();
      }
      const area = scroller.current;
      if (area && area.scrollWidth > area.clientWidth) {
        const box = area.getBoundingClientRect();
        if (e.clientX < box.left + EDGE) area.scrollLeft -= 10;
        if (e.clientX > box.right - EDGE) area.scrollLeft += 10;
      }
      const moved = e.clientX - x + (area?.scrollLeft ?? 0) - scrolled;
      const at = Math.max(-0.3, Math.min(order.length - 0.7, from + moved / step));
      const to = Math.max(0, Math.min(order.length - 1, Math.round(at)));
      show({ id, at, order: arrayMove(order, from, to) });
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const result = live.current;
      end();
      if (result && result.order.some((other, index) => other !== order[index])) onReorder(result.order);
    };
    const still = (e: TouchEvent) => live.current && e.preventDefault();
    const end = () => {
      clearTimeout(hold);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchmove', still);
      stop.current = null;
      show(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('touchmove', still, { passive: false });
    stop.current = end;
  };

  const onKeyDown = (event: React.KeyboardEvent, id: string) => {
    const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const from = order.indexOf(id);
    if (!by || !order[from + by]) return;
    event.preventDefault();
    onReorder(arrayMove(order, from, from + by));
  };

  /** True for the click that ends a drag, which should not open the card. */
  const wasDrag = useCallback(() => {
    const dragged = justDragged.current;
    justDragged.current = false;
    return dragged;
  }, []);

  return { drag, onPointerDown, onKeyDown, wasDrag };
}
