import { apiRequest } from '@/lib/apiClient';
import { today } from '@/lib/cards';
import type { Card, CardSettings, PointSettings, PointValues, RecommendationResponse } from '@/types';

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

export interface RecommendationOptions {
  /** Leave out to let the server choose, using its cache. */
  detectionMethod?: DetectionMethod;
  /** Set when the user corrects the category. */
  category?: string;
  pointSettings?: PointSettings;
  cardSettings?: CardSettings;
}

export function getCardRecommendation(
  description: string,
  amount?: number,
  options: RecommendationOptions = {}
): Promise<RecommendationResponse> {
  return apiRequest<RecommendationResponse>('/api/recommend-card', {
    method: 'POST',
    body: { description, amount, date: today(), ...options },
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

export interface CardSuggestion {
  cardId: string;
  newRate: number;
}

export interface PortfolioGap {
  category: string;
  userCurrentRate: number;
  marketBestRate: number;
  recommendations: CardSuggestion[];
}

/** Categories where a card the user doesn't have would earn at least 1% more. Rates are percent back. */
export async function getPortfolioGaps(
  pointSettings: PointSettings,
  cardSettings: CardSettings
): Promise<PortfolioGap[]> {
  const { gaps } = await apiRequest<{ gaps: PortfolioGap[] }>('/api/cards/analyze-portfolio', {
    method: 'POST',
    body: { mode: 'auto', pointSettings, cardSettings },
    fallbackMessage: 'We couldn’t check your cards for upgrades. Please try again.',
  });
  return gaps;
}

export function getPointValues(pointSettings: PointSettings): Promise<PointValues> {
  return apiRequest<PointValues>('/api/point-values', {
    method: 'POST',
    body: { pointSettings },
    fallbackMessage: 'We couldn’t load what your points are worth. Please try again.',
  });
}
