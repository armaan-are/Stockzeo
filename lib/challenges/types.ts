export type ChallengeDefinition = {
  created_at: string | null;
  description: string | null;
  ends_at: string | null;
  id: number;
  is_active: boolean | null;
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
  created_at: string | null;
  id: number;
  price: number | null;
  quantity: number | null;
  side: string | null;
  symbol: string | null;
  total_amount: number | null;
  user_id: string | null;
};

export type ChallengeLeaderboardEntry = {
  displayName: string;
  gainLoss: number;
  gainLossPercent: number;
  rank: number;
  totalEquity: number;
  userId: string;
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
