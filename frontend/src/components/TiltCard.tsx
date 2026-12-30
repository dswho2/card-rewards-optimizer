'use client';

import { useRef } from 'react';
import { cn } from '@/lib/utils';

const MAX_TILT = 12;

/** Leans its content toward the mouse. Writes CSS variables, so nothing re-renders. */
export default function TiltCard({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  const follow = (event: React.PointerEvent) => {
    const element = ref.current;
    if (!element || event.pointerType !== 'mouse') return;
    const box = element.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    element.dataset.active = '';
    element.style.setProperty('--ry', `${(x - 0.5) * MAX_TILT * 2}deg`);
    element.style.setProperty('--rx', `${(0.5 - y) * MAX_TILT * 2}deg`);
    element.style.setProperty('--mx', `${x * 100}%`);
    element.style.setProperty('--my', `${y * 100}%`);
  };

  const release = () => {
    const element = ref.current;
    if (!element) return;
    delete element.dataset.active;
    element.style.setProperty('--ry', '0deg');
    element.style.setProperty('--rx', '0deg');
  };

  return (
    <div ref={ref} className={cn('tilt', className)} onPointerMove={follow} onPointerLeave={release}>
      <div className="tilt-body">{children}</div>
    </div>
  );
}
