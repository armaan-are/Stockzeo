import { getCompanyProfile, getStockQuote } from "@/lib/market/finnhub";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toMoney, toPrice } from "@/lib/trading/account";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeHolding,
  ChallengeLeaderboardEntry,
  ChallengeTrade,
  FriendProfile,
  Friendship,
} from "./types";

export type ChallengeSnapshot = {
  account: ChallengeAccount | null;
  challenge: ChallengeDefinition | null;
  friends: FriendProfile[];
  friendships: Friendship[];
  friendsLeaderboard: ChallengeLeaderboardEntry[];
  globalLeaderboard: ChallengeLeaderboardEntry[];
  holdings: ChallengeHolding[];
  pendingFriendRequests: Friendship[];
  trades: ChallengeTrade[];
};

export function formatDisplayName(profile?: FriendProfile) {
  const fullName = [profile?.["First Name"], profile?.["Last Name"]]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return fullName || profile?.email || "Trader";
}

export async function getChallengeBySlug(
  supabase: SupabaseClient,
  slug: string
) {
  const { data, error } = await supabase
    .from("challenge_definitions")
    .select(
      "id,slug,title,subtitle,description,starting_cash,starts_at,ends_at,is_active,created_at"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data as ChallengeDefinition | null;
}

export async function getChallengeSnapshot({
  challenge,
  supabase,
  userId,
}: {
  challenge: ChallengeDefinition;
  supabase: SupabaseClient;
  userId: string;
}): Promise<ChallengeSnapshot> {
  const [
    accountResult,
    holdingsResult,
    tradesResult,
    leaderboardResult,
    friendshipsResult,
  ] = await Promise.all([
    supabase
      .from("challenge_accounts")
      .select(
        "id,challenge_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at"
      )
      .eq("challenge_id", challenge.id)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("challenge_holdings")
      .select(
        "id,challenge_account_id,challenge_id,user_id,symbol,company_name,quantity,average_cost,current_price,daily_change_percent,updated_at"
      )
      .eq("challenge_id", challenge.id)
      .eq("user_id", userId)
      .order("symbol", { ascending: true }),
    supabase
      .from("challenge_trades")
      .select(
        "id,challenge_account_id,challenge_id,user_id,symbol,side,quantity,price,total_amount,created_at"
      )
      .eq("challenge_id", challenge.id)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("challenge_accounts")
      .select(
        "id,challenge_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at"
      )
      .eq("challenge_id", challenge.id)
      .order("total_value", { ascending: false })
      .limit(25),
    supabase
      .from("friendships")
      .select("id,requester_id,addressee_id,status,created_at,updated_at")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
  ]);

  const firstError = [
    accountResult.error,
    holdingsResult.error,
    tradesResult.error,
    leaderboardResult.error,
    friendshipsResult.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(firstError.message);
  }

  let account = accountResult.data as ChallengeAccount | null;
  let holdings = (holdingsResult.data ?? []) as ChallengeHolding[];

  if (account) {
    const refreshed = await refreshChallengeAccount({
      account,
      holdings,
      supabase,
    });
    account = refreshed.account;
    holdings = refreshed.holdings;
  }

  const leaderboardAccounts = (leaderboardResult.data ??
    []) as ChallengeAccount[];
  const friendships = (friendshipsResult.data ?? []) as Friendship[];
  const friendIds = getAcceptedFriendIds(friendships, userId);
  const profileIds = Array.from(
    new Set([
      userId,
      ...friendIds,
      ...leaderboardAccounts
        .map((entry) => entry.user_id)
        .filter((id): id is string => Boolean(id)),
    ])
  );
  const profiles = await getProfiles(supabase, profileIds);
  const globalLeaderboard = buildLeaderboard(leaderboardAccounts, profiles);
  const friendsLeaderboard = globalLeaderboard.filter(
    (entry) => entry.userId === userId || friendIds.includes(entry.userId)
  );

  return {
    account,
    challenge,
    friends: friendIds
      .map((friendId) => profiles.get(friendId))
      .filter((profile): profile is FriendProfile => Boolean(profile)),
    friendships,
    friendsLeaderboard,
    globalLeaderboard,
    holdings,
    pendingFriendRequests: friendships.filter(
      (friendship) =>
        friendship.status === "pending" && friendship.addressee_id === userId
    ),
    trades: (tradesResult.data ?? []) as ChallengeTrade[],
  };
}

export async function joinChallenge({
  challenge,
  supabase,
  userId,
}: {
  challenge: ChallengeDefinition;
  supabase: SupabaseClient;
  userId: string;
}) {
  const startingCash = toMoney(Number(challenge.starting_cash ?? 100));
  const { error } = await supabase.from("challenge_accounts").upsert(
    {
      challenge_id: challenge.id,
      cash_balance: startingCash,
      starting_cash: startingCash,
      total_value: startingCash,
      user_id: userId,
    },
    { onConflict: "challenge_id,user_id" }
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function executeChallengeTrade({
  challenge,
  dollarAmount,
  orderMode,
  quantity,
  side,
  supabase,
  symbol,
  userId,
}: {
  challenge: ChallengeDefinition;
  dollarAmount: number;
  orderMode: "dollars" | "shares";
  quantity: number;
  side: "buy" | "sell";
  supabase: SupabaseClient;
  symbol: string;
  userId: string;
}) {
  const { data: accountData, error: accountError } = await supabase
    .from("challenge_accounts")
    .select(
      "id,challenge_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at"
    )
    .eq("challenge_id", challenge.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (accountError) {
    throw new Error(accountError.message);
  }

  const account = accountData as ChallengeAccount | null;

  if (!account) {
    throw new Error("Join this challenge before trading.");
  }

  const [quote, profileResult, holdingsResult] = await Promise.all([
    getStockQuote(symbol),
    getCompanyProfile(symbol).then(
      (profile) => ({ profile }),
      () => ({ profile: null })
    ),
    supabase
      .from("challenge_holdings")
      .select(
        "id,challenge_account_id,challenge_id,user_id,symbol,company_name,quantity,average_cost,current_price,daily_change_percent,updated_at"
      )
      .eq("challenge_account_id", account.id),
  ]);

  if (holdingsResult.error) {
    throw new Error(holdingsResult.error.message);
  }

  const price = toPrice(quote.currentPrice);
  const tradeQuantity =
    orderMode === "dollars" ? getQuantity(dollarAmount / price) : getQuantity(quantity);
  const totalAmount = toMoney(tradeQuantity * price);
  const holdings = (holdingsResult.data ?? []) as ChallengeHolding[];
  const existingHolding = holdings.find(
    (holding) => holding.symbol?.toUpperCase() === symbol
  );
  const cashBalance = Number(account.cash_balance ?? 0);

  if (price <= 0) {
    throw new Error("Current market price is unavailable.");
  }

  if (tradeQuantity <= 0) {
    throw new Error("Enter a positive dollar amount or share quantity.");
  }

  if (side === "buy" && cashBalance < totalAmount) {
    throw new Error("This challenge account does not have enough cash.");
  }

  if (side === "sell" && Number(existingHolding?.quantity ?? 0) < tradeQuantity) {
    throw new Error("This challenge account does not own enough shares.");
  }

  if (side === "buy") {
    await upsertChallengeHolding({
      account,
      dailyChangePercent: quote.changePercent,
      existingHolding,
      price,
      profileName: profileResult.profile?.name,
      quantity: tradeQuantity,
      supabase,
      symbol,
      userId,
    });
  } else {
    await reduceChallengeHolding({
      dailyChangePercent: quote.changePercent,
      existingHolding,
      price,
      quantity: tradeQuantity,
      supabase,
    });
  }

  const updatedCash =
    side === "buy"
      ? toMoney(cashBalance - totalAmount)
      : toMoney(cashBalance + totalAmount);
  const realizedDelta =
    side === "sell"
      ? toMoney(
          (price - Number(existingHolding?.average_cost ?? price)) * tradeQuantity
        )
      : 0;

  const { error: tradeError } = await supabase.from("challenge_trades").insert({
    challenge_account_id: account.id,
    challenge_id: challenge.id,
    price,
    quantity: tradeQuantity,
    side,
    symbol,
    total_amount: totalAmount,
    user_id: userId,
  });

  if (tradeError) {
    throw new Error(tradeError.message);
  }

  await recalculateChallengeAccount({
    account: {
      ...account,
      cash_balance: updatedCash,
      realized_gain_loss: toMoney(Number(account.realized_gain_loss ?? 0) + realizedDelta),
    },
    supabase,
  });

  return { price, quantity: tradeQuantity, side, symbol, totalAmount };
}

async function refreshChallengeAccount({
  account,
  holdings,
  supabase,
}: {
  account: ChallengeAccount;
  holdings: ChallengeHolding[];
  supabase: SupabaseClient;
}) {
  const quoteResults = await Promise.allSettled(
    holdings.map(async (holding) => {
      const symbol = holding.symbol?.toUpperCase() ?? "";
      return [holding.id, await getStockQuote(symbol)] as const;
    })
  );
  const quoteMap = new Map(
    quoteResults.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : []
    )
  );
  const refreshedHoldings = holdings.map((holding) => {
    const quote = quoteMap.get(holding.id);

    if (!quote) {
      return holding;
    }

    return {
      ...holding,
      current_price: toPrice(quote.currentPrice),
      daily_change_percent: Number(quote.changePercent.toFixed(4)),
    };
  });

  await Promise.all(
    refreshedHoldings
      .filter((holding) => quoteMap.has(holding.id))
      .map((holding) =>
        supabase
          .from("challenge_holdings")
          .update({
            current_price: holding.current_price,
            daily_change_percent: holding.daily_change_percent,
            updated_at: new Date().toISOString(),
          })
          .eq("id", holding.id)
      )
  );

  const updatedAccount = await recalculateChallengeAccount({
    account,
    holdings: refreshedHoldings,
    supabase,
  });

  return { account: updatedAccount, holdings: refreshedHoldings };
}

async function recalculateChallengeAccount({
  account,
  holdings,
  supabase,
}: {
  account: ChallengeAccount;
  holdings?: ChallengeHolding[];
  supabase: SupabaseClient;
}) {
  const currentHoldings =
    holdings ??
    ((await supabase
      .from("challenge_holdings")
      .select(
        "id,challenge_account_id,challenge_id,user_id,symbol,company_name,quantity,average_cost,current_price,daily_change_percent,updated_at"
      )
      .eq("challenge_account_id", account.id)).data as ChallengeHolding[] | null) ??
    [];
  const holdingsValue = currentHoldings.reduce(
    (total, holding) =>
      total + Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
    0
  );
  const unrealizedGainLoss = currentHoldings.reduce(
    (total, holding) =>
      total +
      (Number(holding.current_price ?? 0) - Number(holding.average_cost ?? 0)) *
        Number(holding.quantity ?? 0),
    0
  );
  const totalEquity = toMoney(Number(account.cash_balance ?? 0) + holdingsValue);
  const { data, error } = await supabase
    .from("challenge_accounts")
    .update({
      cash_balance: toMoney(Number(account.cash_balance ?? 0)),
      realized_gain_loss: toMoney(Number(account.realized_gain_loss ?? 0)),
      total_value: totalEquity,
      unrealized_gain_loss: toMoney(unrealizedGainLoss),
      updated_at: new Date().toISOString(),
    })
    .eq("id", account.id)
    .select(
      "id,challenge_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at"
    )
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as ChallengeAccount;
}

async function upsertChallengeHolding({
  account,
  dailyChangePercent,
  existingHolding,
  price,
  profileName,
  quantity,
  supabase,
  symbol,
  userId,
}: {
  account: ChallengeAccount;
  dailyChangePercent: number;
  existingHolding?: ChallengeHolding;
  price: number;
  profileName?: string;
  quantity: number;
  supabase: SupabaseClient;
  symbol: string;
  userId: string;
}) {
  const existingQuantity = Number(existingHolding?.quantity ?? 0);
  const existingAverage = Number(existingHolding?.average_cost ?? 0);
  const nextQuantity = Number((existingQuantity + quantity).toFixed(6));
  const averageCost = toPrice(
    existingQuantity > 0
      ? (existingQuantity * existingAverage + quantity * price) / nextQuantity
      : price
  );

  if (existingHolding) {
    const { error } = await supabase
      .from("challenge_holdings")
      .update({
        average_cost: averageCost,
        company_name: profileName || existingHolding.company_name,
        current_price: price,
        daily_change_percent: dailyChangePercent,
        quantity: nextQuantity,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingHolding.id);

    if (error) {
      throw new Error(error.message);
    }

    return;
  }

  const { error } = await supabase.from("challenge_holdings").insert({
    average_cost: averageCost,
    challenge_account_id: account.id,
    challenge_id: account.challenge_id,
    company_name: profileName || symbol,
    current_price: price,
    daily_change_percent: dailyChangePercent,
    quantity: nextQuantity,
    symbol,
    user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

async function reduceChallengeHolding({
  dailyChangePercent,
  existingHolding,
  price,
  quantity,
  supabase,
}: {
  dailyChangePercent: number;
  existingHolding?: ChallengeHolding;
  price: number;
  quantity: number;
  supabase: SupabaseClient;
}) {
  if (!existingHolding) {
    throw new Error("No challenge holding exists for this symbol.");
  }

  const nextQuantity = Number(
    (Number(existingHolding.quantity ?? 0) - quantity).toFixed(6)
  );

  if (nextQuantity <= 0) {
    const { error } = await supabase
      .from("challenge_holdings")
      .delete()
      .eq("id", existingHolding.id);

    if (error) {
      throw new Error(error.message);
    }

    return;
  }

  const { error } = await supabase
    .from("challenge_holdings")
    .update({
      current_price: price,
      daily_change_percent: dailyChangePercent,
      quantity: nextQuantity,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existingHolding.id);

  if (error) {
    throw new Error(error.message);
  }
}

async function getProfiles(supabase: SupabaseClient, userIds: string[]) {
  if (!userIds.length) {
    return new Map<string, FriendProfile>();
  }

  const { data, error } = await supabase
    .from("friend_profiles")
    .select('auth_user_id,email,"First Name","Last Name"')
    .in("auth_user_id", userIds);

  if (error) {
    throw new Error(error.message);
  }

  return new Map(
    ((data ?? []) as FriendProfile[])
      .filter((profile) => profile.auth_user_id)
      .map((profile) => [profile.auth_user_id as string, profile])
  );
}

function getAcceptedFriendIds(friendships: Friendship[], userId: string) {
  return friendships
    .filter((friendship) => friendship.status === "accepted")
    .map((friendship) =>
      friendship.requester_id === userId
        ? friendship.addressee_id
        : friendship.requester_id
    )
    .filter((id): id is string => Boolean(id));
}

function buildLeaderboard(
  accounts: ChallengeAccount[],
  profiles: Map<string, FriendProfile>
) {
  return accounts
    .map((account) => {
      const startingCash = Number(account.starting_cash ?? 100);
      const totalEquity = Number(account.total_value ?? startingCash);
      const gainLoss = toMoney(totalEquity - startingCash);

      return {
        displayName: formatDisplayName(
          account.user_id ? profiles.get(account.user_id) : undefined
        ),
        gainLoss,
        gainLossPercent:
          startingCash > 0 ? Number(((gainLoss / startingCash) * 100).toFixed(2)) : 0,
        rank: 0,
        totalEquity,
        userId: account.user_id ?? "",
      };
    })
    .sort((left, right) => right.totalEquity - left.totalEquity)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

function getQuantity(quantity: number) {
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) {
    return 0;
  }

  return Number(quantity.toFixed(6));
}
