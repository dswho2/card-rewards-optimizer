'use client';

import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'motion/react';

interface AnimatedNumberProps {
  value: number;
  format: (value: number) => string;
}

/** Counts from the previous value to the new one. Screen readers get only the new one. */
export default function AnimatedNumber({ value, format }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const still = useReducedMotion();

  useEffect(() => {
    const write = (n: number) => {
      shown.current = n;
      if (ref.current) ref.current.textContent = format(n);
    };
    if (still) {
      write(value);
      return;
    }
    const controls = animate(shown.current, value, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: write,
    });
    return () => controls.stop();
  }, [value, format, still]);

  return (
    <>
      <span ref={ref} aria-hidden>{format(0)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
