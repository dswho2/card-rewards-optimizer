// src/types/index.ts

export interface Reward {
  /** A purchase category, "All", or a store the rate is limited to, such as "United". */
  category: string;
  multiplier: number;
  /** "rotating" has to be activated each quarter. "choice" is one of several to pick from.
   *  "partner" is a limited offer with one company. */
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
  /** A card to hold alongside this one to get points instead of cash. */
  pointsWith?: string;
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
  /** Set when activating this quarter's rotating categories would earn more. */
  rotating: {
    quarter: string;
    /** The last day to activate, as YYYY-MM-DD. */
    activateBy: string | null;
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

/** `activated` lists rotating quarters as "cardId:start date". `choices` maps a card to its chosen category. */
export interface CardSettings {
  activated: string[];
  choices: Record<string, string>;
}

/** `redeem` maps a program to how its points are used; `values` maps "program.option" to cents. */
export interface PointSettings {
  redeem: Record<string, string>;
  values: Record<string, number>;
  /** One card's own choice, which wins over its program's. `cents` goes with "custom". */
  cards: Record<string, CardPointChoice>;
}

export interface CardPointChoice {
  option: string;
  cents?: number;
}

export interface PointOption {
  id: string;
  label: string;
  /** Set for transfers, whose value comes from the partner program. */
  partner: string | null;
  ratio: number | null;
  /** Null when worked out from the other options. */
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
