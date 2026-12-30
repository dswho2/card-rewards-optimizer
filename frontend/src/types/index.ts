// src/types/index.ts

export type Category =
  | 'Grocery'
  | 'Dining'
  | 'Gas'
  | 'Travel'
  | 'Online'
  | 'Entertainment'
  | 'Transit'
  | 'Healthcare'
  | 'Utilities'
  | 'Insurance'
  | 'Other'
  | 'All';

export interface Reward {
  category: Category;
  multiplier: number;
  reward_type?: string;
  cap?: number | null;
  portal_only?: boolean;
  start_date?: string | null;
  end_date?: string | null;
  notes?: string;
}

export interface Card {
  id: string;
  name: string;
  image_url: string | null;
  rewards: Reward[];
  annual_fee: number;
  notes?: string;
  issuer?: string;
  network?: string;
  position?: number;
}

export interface CardPoints {
  /** Null for cards that earn cash back. */
  program: string | null;
  option: string;
  label: string;
  centsPerPoint: number;
}

export interface CardRecommendation {
  cardId: string;
  cardName: string;
  issuer: string;
  network?: string;
  annualFee: number;
  imageUrl?: string | null;
  effectiveRate: number;
  percentBack: number;
  /** Dollars back, or "0.00" if no amount was given. */
  rewardValue: string;
  reasoning: string;
  capStatus: {
    remaining: number | null;
    total: number | null;
    percentage: number;
  };
  category: string;
  multiplier: number;
  points: CardPoints;
  /** Set when booking through the issuer's travel site earns more. */
  portal: {
    name: string;
    effectiveRate: number;
    percentBack: number;
    rewardValue: string;
  } | null;
}

export interface RecommendationResponse {
  category: string;
  confidence: number;
  source: string;
  reasoning?: string;
  recommendations: CardRecommendation[];
  metadata: {
    description: string;
    amount: number;
    date: string;
    cardsAnalyzed: number;
  };
}

/** `redeem` maps a program to how its points are used; `values` maps "program.option" to cents. */
export interface PointSettings {
  redeem: Record<string, string>;
  values: Record<string, number>;
}

export interface PointOption {
  id: string;
  label: string;
  /** Set for transfers, whose value comes from the partner program. */
  partner: string | null;
  ratio: number | null;
  defaultCents: number | null;
  centsPerPoint: number;
}

export interface PointProgram {
  id: string;
  name: string;
  kind: 'bank' | 'airline' | 'hotel';
  selected: string;
  options: PointOption[];
}

export interface PointValues {
  programs: PointProgram[];
  cards: Record<string, CardPoints>;
  sampleCardIds: string[];
}
