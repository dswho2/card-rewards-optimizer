'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { Coins, Compass, Search, WalletCards } from 'lucide-react';
import { useSearch } from '@/contexts/SearchContext';
import { useAuthState } from '@/hooks/useAuthState';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import SignInDialog from './SignInDialog';
import ThemeToggle from './ThemeToggle';
import { Button } from './ui/button';

const TABS = [
  { href: '/', label: 'Ask', icon: Search },
  { href: '/cards', label: 'My cards', icon: WalletCards },
  { href: '/discover', label: 'Discover', icon: Compass },
  { href: '/points', label: 'Points', icon: Coins },
];

export default function Header() {
  const pathname = usePathname();
  const { isLoggedIn, mounted } = useAuthState();
  const logout = useAuthStore((s) => s.logout);
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const { signInOpen, openSignIn } = useUiStore();
  const { reset } = useSearch();

  const signOut = () => {
    logout();
    // Results name the user's cards, so they go with the session
    reset();
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" onClick={reset} className="text-lg font-semibold tracking-tight">
            CardRewards
          </Link>

          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex">
              {TABS.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative block rounded-full px-4 py-2 transition-colors',
                        active ? 'text-foreground' : 'text-muted hover:text-foreground'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="active-tab"
                          className="absolute inset-0 rounded-full bg-raised"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      <span className="relative">{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            {/* Keeps its space until we know, so nothing shifts */}
            <div className={cn('transition-opacity', !mounted && 'invisible opacity-0')}>
              {isLoggedIn ? (
                <Button variant="ghost" className="px-3" onClick={signOut}>Sign out</Button>
              ) : (
                <Button variant="secondary" className="px-4" onClick={openSignIn}>Sign in</Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <ul className="grid grid-cols-4">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-16 flex-col items-center justify-center gap-1 text-xs transition-colors',
                    active ? 'font-semibold text-highlight' : 'text-muted'
                  )}
                >
                  <Icon className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {(signInOpen || sessionExpired) && <SignInDialog />}
    </>
  );
}
