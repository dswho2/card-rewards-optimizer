'use client';

import { motion } from 'motion/react';
import EmptyWallet from '@/components/cards/EmptyWallet';
import { useSearch } from '@/contexts/SearchContext';
import { useCardActions } from '@/hooks/useCardActions';
import { useWallet } from '@/hooks/useWallet';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/store/useUiStore';
import AskForm from './AskForm';
import CardFan from './CardFan';
import Result from './Result';

export default function AskView() {
  const { result, error } = useSearch();
  const { cards, isSample, loading, error: walletError } = useWallet();
  const { reorder } = useCardActions();
  const openSignIn = useUiStore((s) => s.openSignIn);
  const hasResult = Boolean(result && result.recommendations.length > 0);
  const needsCards = !loading && !walletError && !isSample && cards.length === 0;

  return (
    <>
      <motion.div
        layout="position"
        transition={{ type: 'spring', stiffness: 220, damping: 28 }}
        className={cn('mx-auto', hasResult ? 'max-w-none' : 'max-w-3xl pt-6 sm:pt-14')}
      >
        <h1
          className={cn(
            'mb-6 font-semibold tracking-tight transition-[font-size] duration-300',
            hasResult ? 'text-2xl max-sm:sr-only' : 'text-center text-4xl sm:text-6xl'
          )}
        >
          What are you buying?
        </h1>
        <AskForm centered={!hasResult} />
        {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      </motion.div>

      {needsCards ? (
        <div className="mt-12"><EmptyWallet /></div>
      ) : hasResult && result ? (
        <div className="mt-8 sm:mt-12">
          {isSample && (
            <p className="mb-6 flex flex-wrap items-center gap-x-2 text-muted">
              These are sample cards.
              <button
                type="button"
                onClick={openSignIn}
                className="font-medium text-foreground underline underline-offset-4"
              >
                Sign in to use your own
              </button>
            </p>
          )}
          <Result key={`${result.metadata.description}-${result.category}`} result={result} />
        </div>
      ) : (
        <CardFan cards={cards} onReorder={isSample ? undefined : reorder} />
      )}
    </>
  );
}
