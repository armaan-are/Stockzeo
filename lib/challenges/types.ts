export type ChallengeDefinition = {
  achievement_slug: string | null;
  allowed_symbols: string[] | null;
  cadence: "none" | "daily" | "monthly" | null;
  category: "beginner" | "profit" | "risk" | "campus" | "speed" | null;
  created_at: string | null;
  description: string | null;
  difficulty: "rookie" | "skilled" | "elite" | null;
  ends_at: string | null;
  featured: boolean | null;
  icon_key: string | null;
  id: number;
  is_active: boolean | null;
  kind: "goal" | "competition" | null;
  objective_amount: number | null;
  rules: Record<string, unknown> | null;
  scope: "global" | "campus" | null;
  scoring_mode: string | null;
  sort_order: number | null;
  starting_cash: number | null;
  starts_at: string | null;
  subtitle: string | null;
  title: string | null;
  slug: string | null;
};

export type ChallengeAccount = {
  cash_balance: number | null;
  challenge_id: number | null;
  created_at: string | null;
  id: number;
  realized_gain_loss: number | null;
  round_id: number | null;
  starting_cash: number | null;
  total_value: number | null;
  unrealized_gain_loss: number | null;
  updated_at: string | null;
  user_id: string | null;
};

export type ChallengeHolding = {
  average_cost: number | null;
  challenge_account_id: number | null;
  challenge_id: number | null;
  company_name: string | null;
  current_price: number | null;
  daily_change_percent: number | null;
  id: number;
  quantity: number | null;
  symbol: string | null;
  updated_at: string | null;
  user_id: string | null;
};

export type ChallengeTrade = {
  challenge_account_id: number | null;
  challenge_id: number | null;
  round_id: number | null;
  created_at: string | null;
  id: number;
  is_system_liquidation: boolean | null;
  price: number | null;
  quantity: number | null;
  side: string | null;
  symbol: string | null;
  total_amount: number | null;
  realized_gain_loss: number | null;
  user_id: string | null;
};

export type ChallengeProgressEvent = {
  created_at: string | null;
  equity: number | null;
  event_type: "joined" | "trade" | "completed" | null;
  id: number;
  progress_percent: number | null;
};

export type ChallengeLeaderboardEntry = {
  displayName: string;
  gainLoss: number;
  gainLossPercent: number;
  isCurrentUser: boolean;
  rank: number;
  totalEquity: number;
};

export type ChallengeRound = {
  benchmark_end_price: number | null;
  benchmark_start_price: number | null;
  campus_id: number | null;
  challenge_id: number;
  ends_at: string;
  id: number;
  starts_at: string;
  status: "active" | "settling" | "settled";
};

export type FriendProfile = {
  auth_user_id: string | null;
  email: string | null;
  "First Name": string | null;
  "Last Name": string | null;
};

export type Friendship = {
  addressee_id: string | null;
  created_at: string | null;
  id: number;
  requester_id: string | null;
  status: string | null;
  updated_at: string | null;
};
