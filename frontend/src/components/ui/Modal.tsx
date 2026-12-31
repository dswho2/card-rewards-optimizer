'use client';

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

/**
 * Keeps the page behind a dialog still. Hiding its scrollbar would do that too, but makes
 * the whole page jump sideways.
 */
function keepPageStill(event: Event) {
  if (event instanceof WheelEvent && event.ctrlKey) return; // zooming
  if (window.TouchEvent && event instanceof TouchEvent && event.touches.length > 1) return;
  if (event instanceof KeyboardEvent && !SCROLL_KEYS.includes(event.key)) return;

  const target = event.target as HTMLElement;
  if (event instanceof KeyboardEvent && target.closest('input, select, textarea')) return;
  const scroller = target.closest('.modal-scroll');
  if (!scroller || scroller.scrollHeight <= scroller.clientHeight) event.preventDefault();
}

/** A native dialog: the browser keeps focus inside, closes on Escape and returns focus after. */
export default function Modal({ title, onClose, children, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
    const events = ['wheel', 'touchmove', 'keydown'];
    events.forEach((name) => dialog.addEventListener(name, keepPageStill, { passive: false }));
    return () => {
      events.forEach((name) => dialog.removeEventListener(name, keepPageStill));
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        // Only the backdrop: everything visible is inside the inner div
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        'modal m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-3xl border bg-surface p-0 text-foreground shadow-2xl',
        className
      )}
    >
      <div className="flex max-h-[85dvh] flex-col p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-2xl font-semibold tracking-tight">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
