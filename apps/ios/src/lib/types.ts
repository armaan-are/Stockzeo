export type Portfolio = {
  cash_balance: number | string;
  daily_change_amount: number | string;
  daily_change_percent: number | string;
  realized_gain_loss: number | string;
  starting_balance: number | string;
  net_contributions?: number | string;
  total_value: number | string;
  unrealized_gain_loss: number | string;
};

export type Holding = {
  average_cost: number | string;
  company_name: string | null;
  current_price: number | string;
  daily_change_percent: number | string;
  id?: number | string;
  quantity: number | string;
  symbol: string;
};

export type Trade = {
  created_at?: string | null;
  id: number | string;
  price: number | string;
  quantity: number | string;
  side: "buy" | "sell";
  symbol: string;
  total_amount: number | string;
  user_id?: string | null;
};

export type HistoryPoint = {
  cash_balance: number | string;
  net_contributions?: number | string;
  recorded_on: string;
  total_value: number | string;
};

export type TradeExecution = {
  clientOrderId: string;
  id: number | string;
  price: number;
  quantity: number;
  replayed: boolean;
  side: "buy" | "sell";
  symbol: string;
  totalAmount: number;
};

export type Profile = {
  "First Name": string | null;
  "Last Name": string | null;
  age?: number | string | null;
  auth_user_id?: string | null;
  email: string | null;
  has_completed_onboarding?: boolean | null;
  role: string | null;
};

export type ChallengeAccount = {
  cash_balance: number | string;
  challenge_id?: number | string | null;
  challenges?: {
    icon_key?: string | null;
    id?: number | string | null;
    objective_amount?: number | string | null;
    slug?: string | null;
    title?: string | null;
  } | null;
  id: number | string;
  realized_gain_loss?: number | string | null;
  starting_cash?: number | string | null;
  total_value: number | string;
};

export type MobileDashboard = {
  account: {
    holdings: Holding[];
    portfolio: Portfolio | null;
    trades: Trade[];
  };
  achievements: Array<{
    description?: string | null;
    display_order?: number | string | null;
    icon?: string | null;
    id: number | string;
    name?: string | null;
    slug?: string | null;
  }>;
  challengeAccounts: ChallengeAccount[];
  challengeRanks: Array<{
    challenge_id: number | string | null;
    rank: number | string | null;
  }>;
  dashboardMovers: TrendingStock[];
  history: HistoryPoint[];
  profile: Profile | null;
  user: {
    email?: string;
    id: string;
    isAnonymous?: boolean;
  };
  userAchievements: Array<{
    achieved_at: string | null;
    achievement_id: number | string | null;
    achievements?: {
      description?: string | null;
      display_order?: number | string | null;
      icon?: string | null;
      id?: number | string | null;
      name?: string | null;
      slug?: string | null;
    } | null;
  }>;
};

export type MobileDashboardPerformance = {
  points: Array<{
    timestamp: number;
    total_value: number;
  }>;
};

export type MobileAccount = {
  account: MobileDashboard["account"];
  friendships: Array<{
    addressee_id: string | null;
    created_at?: string | null;
    id: number;
    requester_id: string | null;
    status: string | null;
    updated_at?: string | null;
  }>;
  history: HistoryPoint[];
  profile: Profile | null;
  user: {
    email?: string;
    id: string;
  };
};

export type MarketSearchResult = {
  description?: string;
  displaySymbol?: string;
  symbol: string;
  type?: string;
};

export type TrendingStock = {
  change?: number;
  changePercent?: number;
  companyName?: string;
  currentPrice?: number;
  exchange?: string;
  logo?: string;
  name?: string;
  price?: number;
  reason?: string;
  sector?: string;
  symbol: string;
};

export type MarketTrendingPayload = {
  rails: Record<string, TrendingStock[]>;
  spotlight: TrendingStock[];
  stocks: TrendingStock[];
};

export type StockDetail = {
  candles: Array<{
    close: number;
    high?: number;
    low?: number;
    open?: number;
    time: number;
    volume?: number;
  }>;
  news: Array<{
    datetime?: number;
    headline?: string;
    id?: number;
    source?: string;
    summary?: string;
    url?: string;
  }>;
  profile: {
    currency?: string;
    exchange?: string;
    finnhubIndustry?: string;
    ipo?: string;
    logo?: string;
    marketCapitalization?: number;
    name?: string;
    ticker?: string;
  };
  quote: {
    change?: number;
    changePercent?: number;
    currentPrice?: number;
    highPrice?: number;
    lowPrice?: number;
    openPrice?: number;
    previousClose?: number;
  };
  warnings: string[];
};

export type MarketNewsItem = {
  datetime?: number;
  headline?: string;
  id?: number;
  image?: string;
  source?: string;
  summary?: string;
  url?: string;
};

export type MobileCampusStatus = {
  campus: {
    domain: string;
    id: number;
    name: string;
  } | null;
  eligiblePrimaryEmail: boolean;
  pendingEmail: string | null;
  verifiedEmail: string | null;
};

export type MobileChallenges = {
  achievements: Array<{
    description: string | null;
    display_order: number | null;
    icon: string | null;
    id: number;
    name: string | null;
    slug: string | null;
  }>;
  campus: MobileCampusStatus | null;
  categories: ChallengeCategory[];
  categoryAssignments: ChallengeCategoryAssignment[];
  snapshots: ChallengeSnapshot[];
  userAchievements: Array<{
    achieved_at: string | null;
    achievement_id: number | null;
  }>;
};

export type ChallengeCategory = {
  id: number;
  slug: string;
  sort_order: number | null;
  subtitle: string | null;
  title: string | null;
};

export type ChallengeCategoryAssignment = {
  category_id: number | null;
  challenge_id: number | null;
  sort_order: number | null;
};

export type ChallengeSnapshot = {
  account: ChallengeAccount | null;
  challenge: ChallengeDefinition | null;
  completed: boolean;
  friends: FriendSearchResult[];
  friendships: ChallengeFriendship[];
  friendsLeaderboard: Array<ChallengeLeaderboardEntry>;
  globalLeaderboard: Array<ChallengeLeaderboardEntry>;
  holdings: ChallengeHolding[];
  pendingFriendRequests: ChallengeFriendship[];
  progress: string | null;
  progressEvents: Array<{
    created_at: string | null;
    equity: number | null;
    event_type: string | null;
    id: number;
    progress_percent: number | null;
  }>;
  round: {
    ends_at: string;
    starts_at: string;
    status: string;
  } | null;
  trades: ChallengeTrade[];
};

export type ChallengeFriendship = {
  addressee_id: string | null;
  created_at: string | null;
  id: number;
  requester_id: string | null;
  status: string | null;
  updated_at: string | null;
};

export type ChallengeDefinition = {
  allowed_symbols?: string[] | null;
  category: string | null;
  description: string | null;
  difficulty: string | null;
  ends_at: string | null;
  featured: boolean | null;
  icon_key: string | null;
  id: number;
  kind: string | null;
  objective_amount: number | null;
  scope: string | null;
  slug: string | null;
  starting_cash: number | null;
  subtitle: string | null;
  title: string | null;
};

export type ChallengeHolding = {
  company_name: string | null;
  current_price: number | null;
  daily_change_percent: number | null;
  id: number;
  quantity: number | null;
  symbol: string | null;
};

export type ChallengeTrade = {
  created_at: string | null;
  id: number;
  price: number | null;
  quantity: number | null;
  side: string | null;
  symbol: string | null;
  total_amount: number | null;
};

export type ChallengeLeaderboardEntry = {
  displayName: string;
  gainLoss: number;
  gainLossPercent: number;
  isCurrentUser: boolean;
  rank: number;
  totalEquity: number;
};

export type MobileSettings = {
  accountCreatedAt: string | null;
  campusStatus: MobileCampusStatus | null;
  holdingsCount: number;
  identitiesCount: number;
  isAnonymous?: boolean;
  lastSignInAt: string | null;
  profile: Profile | null;
  tradesCount: number;
  userEmail: string;
};

export type MobileFriends = {
  friendships: Array<{
    addressee_id: string | null;
    created_at?: string | null;
    id: number;
    requester_id: string | null;
    status: string | null;
    updated_at?: string | null;
  }>;
  profiles: Profile[];
  trades: Trade[];
  userId: string;
};

export type FriendSearchResult = {
  auth_user_id: string;
  email: string | null;
  "First Name": string | null;
  "Last Name": string | null;
};

export type MobileAchievements = {
  achievements: Array<{
    description: string | null;
    display_order: number | null;
    icon: string | null;
    id: number;
    name: string | null;
    slug: string | null;
  }>;
  earned: Array<{
    achieved_at: string | null;
    achievement_id: number | null;
  }>;
};
