'use client';

import { flushSync } from 'react-dom';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    const next = resolvedTheme === 'light' ? 'dark' : 'light';
    if (!document.startViewTransition) {
      setTheme(next);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const root = document.documentElement;
    root.style.setProperty('--x', `${box.left + box.width / 2}px`);
    root.style.setProperty('--y', `${box.top + box.height / 2}px`);
    document.startViewTransition(() => {
      flushSync(() => setTheme(next));
      // next-themes sets the class in an effect, which can be too late for the snapshot
      root.classList.remove('light', 'dark');
      root.classList.add(next);
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between dark and light theme"
      className="grid size-11 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-foreground"
    >
      <Sun className="hidden size-5 dark:block" />
      <Moon className="size-5 dark:hidden" />
    </button>
  );
}
