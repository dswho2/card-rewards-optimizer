import { apiRequest } from '@/lib/apiClient';
import type { Card, RecommendationResponse } from '@/types';

export type ApiCard = Card;

export type DetectionMethod = 'keyword' | 'semantic' | 'openai';

export async function getUserCards(): Promise<Card[]> {
  const { cards } = await apiRequest<{ cards: Card[] }>('/api/user-cards', {
    fallbackMessage: 'We couldn’t load your cards. Please try again.',
  });
  return cards;
}

export async function saveUserCard(cardId: string): Promise<void> {
  await apiRequest('/api/user-cards', {
    method: 'POST',
    body: { card_id: cardId },
    fallbackMessage: 'We couldn’t add that card. Please try again.',
  });
}

export async function updateCardPositions(
  cardOrders: { cardId: string; position: number }[]
): Promise<void> {
  await apiRequest('/api/user-cards/reorder', {
    method: 'PUT',
    body: { cardOrders },
    fallbackMessage: 'We couldn’t save the new order. Please try again.',
  });
}

export async function removeUserCard(cardId: string): Promise<void> {
  await apiRequest(`/api/user-cards/${encodeURIComponent(cardId)}`, {
    method: 'DELETE',
    fallbackMessage: 'We couldn’t remove that card. Please try again.',
  });
}

/** Leave out `detectionMethod` to let the server choose, using its cache. */
export function getCardRecommendation(
  description: string,
  amount?: number,
  detectionMethod?: DetectionMethod
): Promise<RecommendationResponse> {
  return apiRequest<RecommendationResponse>('/api/recommend-card', {
    method: 'POST',
    body: { description, amount, date: new Date().toISOString(), detectionMethod },
    fallbackMessage: 'We couldn’t get a recommendation. Please try again.',
  });
}

export interface CardSearchParams {
  search?: string;
  annual_fee?: string;
  issuer?: string;
  network?: string;
  reward_category?: string;
  min_multiplier?: string;
}

export async function searchCards(params: CardSearchParams): Promise<Card[]> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }

  const { cards } = await apiRequest<{ cards?: Card[] }>(`/api/cards?${query}`, {
    fallbackMessage: 'We couldn’t load the cards. Please try again.',
  });
  return cards ?? [];
}

export interface PortfolioAnalysis {
  mode: 'auto' | 'category';
  category?: string;
  gaps?: unknown[];
  userCurrentCards?: unknown[];
  marketLeaders?: unknown[];
  analysis?: unknown;
  recommendations?: unknown[];
  summary?: unknown;
  analyzedAt: string;
}

export function analyzePortfolio(
  mode: 'auto' | 'category',
  category?: string
): Promise<PortfolioAnalysis> {
  return apiRequest<PortfolioAnalysis>('/api/cards/analyze-portfolio', {
    method: 'POST',
    body: { mode, category: mode === 'category' ? category : undefined },
    fallbackMessage: 'We couldn’t analyze your cards. Please try again.',
  });
}
