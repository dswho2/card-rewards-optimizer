import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from '@/components/theme-provider';
import { UserProvider } from '@/contexts/UserContext';
import { PointsProvider } from '@/contexts/PointsContext';
import { SearchProvider } from '@/contexts/SearchContext';
import Header from '@/components/Header';
import Toaster from '@/components/Toaster';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });

export const metadata: Metadata = {
  title: { default: 'CardRewards', template: '%s | CardRewards' },
  description: 'Say what you’re buying and see which of your cards earns the most.',
};

export const viewport: Viewport = {
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geist.variable} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="card-rewards-theme">
          <MotionConfig reducedMotion="user">
            <UserProvider>
              <PointsProvider>
                <SearchProvider>
                  <Header />
                  <main className="relative mx-auto max-w-6xl px-4 pb-32 pt-8 sm:px-6 sm:pt-12 md:pb-20">
                    {children}
                  </main>
                  <Toaster />
                </SearchProvider>
              </PointsProvider>
            </UserProvider>
          </MotionConfig>
        </ThemeProvider>
      </body>
    </html>
  );
}
