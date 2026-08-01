import { awardAchievement } from "@/lib/achievements/engine";
import { requestError } from "@/lib/api/errors";
import { getCompanyProfile, getStockQuote } from "@/lib/market/finnhub";
import { getCompetitionWindow } from "@/lib/market/market-session";
import { toMoney, toPrice } from "@/lib/trading/account";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { evaluateGoalRule, type GoalRule } from "./goals";
import { PUBLIC_FRIEND_PROFILE_SELECT } from "@/lib/friends/public-profile";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeHolding,
  ChallengeLeaderboardEntry,
  ChallengeProgressEvent,
  ChallengeRound,
  ChallengeTrade,
  FriendProfile,
  Friendship,
} from "./types";

const definitionSelect =
  "id,slug,title,subtitle,description,starting_cash,starts_at,ends_at,is_active,created_at,kind,scope,cadence,scoring_mode,rules,allowed_symbols,achievement_slug,category,difficulty,featured,icon_key,objective_amount,sort_order";
const accountSelect =
  "id,challenge_id,round_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at";
const holdingSelect =
  "id,challenge_account_id,challenge_id,user_id,symbol,company_name,quantity,average_cost,current_price,daily_change_percent,updated_at";
const tradeSelect =
  "id,challenge_account_id,challenge_id,round_id,user_id,symbol,side,quantity,price,total_amount,realized_gain_loss,is_system_liquidation,created_at";

export type ChallengeSnapshot = {
  account: ChallengeAccount | null;
  challenge: ChallengeDefinition | null;
  completed: boolean;
  friends: FriendProfile[];
  friendships: Friendship[];
  friendsLeaderboard: ChallengeLeaderboardEntry[];
  globalLeaderboard: ChallengeLeaderboardEntry[];
  holdings: ChallengeHolding[];
  pendingFriendRequests: Friendship[];
  progressEvents: ChallengeProgressEvent[];
  progress: string | null;
  round: ChallengeRound | null;
  trades: ChallengeTrade[];
};

type CachedLeaderboardEntry = {
  gain_loss: number | null;
  gain_loss_percent: number | null;
  rank: number;
  total_equity: number | null;
  user_id: string;
};

export function formatDisplayName(profile?: FriendProfile) {
  const fullName = [profile?.["First Name"], profile?.["Last Name"]]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return fullName || "Trader";
}

export async function getChallengeBySlug(
  service: SupabaseClient,
  slug: string,
  campusId?: number | null
) {
  const { data, error } = await service
    .from("challenge_definitions")
    .select(definitionSelect)
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  const challenge = data as ChallengeDefinition | null;

  if (challenge?.scope === "campus" && !campusId) {
    return null;
  }

  return challenge;
}

export async function resolveChallengeRound({
  campusId,
  challenge,
  service,
}: {
  campusId?: number | null;
  challenge: ChallengeDefinition;
  service: SupabaseClient;
}) {
  if (challenge.kind !== "competition") {
    return null;
  }

  if (challenge.scope === "campus" && !campusId) {
    throw new Error("Verify a campus email to access this private competition.");
  }

  const roundCampusId = challenge.scope === "campus" ? campusId ?? null : null;
  const now = new Date().toISOString();
  let query = service
    .from("challenge_rounds")
    .select("id,challenge_id,campus_id,starts_at,ends_at,status,benchmark_start_price,benchmark_end_price")
    .eq("challenge_id", challenge.id)
    .eq("status", "active")
    .gt("ends_at", now)
    .order("starts_at", { ascending: false })
    .limit(1);
  query = roundCampusId
    ? query.eq("campus_id", roundCampusId)
    : query.is("campus_id", null);
  const { data: existing, error } = await query.maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (existing) {
    return existing as ChallengeRound;
  }

  const window = getCompetitionWindow(
    challenge.cadence === "daily" ? "daily" : "monthly"
  );
  const benchmark =
    challenge.scoring_mode === "benchmark_spy"
      ? await getStockQuote("SPY").then((quote) => toPrice(quote.currentPrice))
      : null;
  const { data, error: insertError } = await service
    .from("challenge_rounds")
    .insert({
      benchmark_start_price: benchmark,
      campus_id: roundCampusId,
      challenge_id: challenge.id,
      ends_at: window.endsAt,
      starts_at: window.startsAt,
      status: "active",
    })
    .select("id,challenge_id,campus_id,starts_at,ends_at,status,benchmark_start_price,benchmark_end_price")
    .single();

  if (insertError) {
    let duplicateQuery = service
      .from("challenge_rounds")
      .select("id,challenge_id,campus_id,starts_at,ends_at,status,benchmark_start_price,benchmark_end_price")
      .eq("challenge_id", challenge.id)
      .eq("starts_at", window.startsAt);
    duplicateQuery = roundCampusId
      ? duplicateQuery.eq("campus_id", roundCampusId)
      : duplicateQuery.is("campus_id", null);
    const { data: concurrentlyCreated } = await duplicateQuery.maybeSingle();
    if (concurrentlyCreated) {
      return concurrentlyCreated as ChallengeRound;
    }
    throw new Error(insertError.message);
  }

  return data as ChallengeRound;
}

export async function getChallengeSnapshot({
  campusId,
  challenge,
  service,
  session,
  userId,
}: {
  campusId?: number | null;
  challenge: ChallengeDefinition;
  service: SupabaseClient;
  session?: SupabaseClient;
  userId: string;
}): Promise<ChallengeSnapshot> {
  const round = await resolveChallengeRound({ campusId, challenge, service });
  let ownAccountQuery = service
    .from("challenge_accounts")
    .select(accountSelect)
    .eq("challenge_id", challenge.id)
    .eq("user_id", userId);
  ownAccountQuery = round
    ? ownAccountQuery.eq("round_id", round.id)
    : ownAccountQuery.is("round_id", null);
  let leaderboardQuery = service
    .from("challenge_accounts")
    .select(accountSelect)
    .eq("challenge_id", challenge.id)
    .limit(25);
  leaderboardQuery = round
    ? leaderboardQuery.eq("round_id", round.id)
    : leaderboardQuery.is("round_id", null);
  let cachedLeaderboardQuery = service
    .from("challenge_leaderboard_cache")
    .select("user_id,rank,total_equity,gain_loss,gain_loss_percent")
    .eq("challenge_id", challenge.id)
    .order("rank", { ascending: true })
    .limit(25);
  cachedLeaderboardQuery = round
    ? cachedLeaderboardQuery.eq("round_id", round.id)
    : cachedLeaderboardQuery.is("round_id", null);
  const [accountResult, friendshipsResult, completionResult] = await Promise.all([
    ownAccountQuery.maybeSingle(),
    session
      ? session
          .from("friendships")
          .select("id,requester_id,addressee_id,status,created_at,updated_at")
          .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
      : Promise.resolve({ data: [], error: null }),
    service
      .from("challenge_completions")
      .select("id")
      .eq("challenge_id", challenge.id)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (accountResult.error || friendshipsResult.error || completionResult.error) {
    throw new Error(
      accountResult.error?.message ||
        friendshipsResult.error?.message ||
        completionResult.error?.message ||
        "Challenge data unavailable."
    );
  }

  let account = accountResult.data as ChallengeAccount | null;
  let holdings: ChallengeHolding[] = [];
  let trades: ChallengeTrade[] = [];
  let progressEvents: ChallengeProgressEvent[] = [];

  if (account) {
    const [holdingsResult, tradesResult, eventsResult] = await Promise.all([
      service.from("challenge_holdings").select(holdingSelect).eq("challenge_account_id", account.id),
      service
        .from("challenge_trades")
        .select(tradeSelect)
        .eq("challenge_account_id", account.id)
        .order("created_at", { ascending: false })
        .limit(challenge.kind === "goal" ? 250 : 50),
      service
        .from("challenge_progress_events")
        .select("id,event_type,progress_percent,equity,created_at")
        .eq("challenge_account_id", account.id)
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    if (holdingsResult.error || tradesResult.error || eventsResult.error) {
      throw new Error(
        holdingsResult.error?.message ||
          tradesResult.error?.message ||
          eventsResult.error?.message
      );
    }

    holdings = (holdingsResult.data ?? []) as ChallengeHolding[];
    trades = (tradesResult.data ?? []) as ChallengeTrade[];
    progressEvents = (eventsResult.data ?? []) as ChallengeProgressEvent[];
    const refreshed = await refreshChallengeAccount({ account, holdings, service });
    account = refreshed.account;
    holdings = refreshed.holdings;
  }

  const [leaderboardResult, cachedLeaderboardResult] = await Promise.all([
    leaderboardQuery,
    cachedLeaderboardQuery,
  ]);

  if (leaderboardResult.error || cachedLeaderboardResult.error) {
    throw new Error(leaderboardResult.error?.message || cachedLeaderboardResult.error?.message);
  }

  const leaderboardAccounts = (leaderboardResult.data ?? []) as ChallengeAccount[];
  const cachedEntries = (cachedLeaderboardResult.data ?? []) as CachedLeaderboardEntry[];
  const friendships = (friendshipsResult.data ?? []) as Friendship[];
  const friendIds = getAcceptedFriendIds(friendships, userId);
  const profileIds = Array.from(
    new Set(
      (cachedEntries.length ? cachedEntries : leaderboardAccounts)
        .map((entry) => entry.user_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const profiles = await getProfiles(service, profileIds);
  const rankedLeaderboard = cachedEntries.length
    ? cachedEntries.map((entry) => ({
        displayName: formatDisplayName(profiles.get(entry.user_id)),
        gainLoss: Number(entry.gain_loss ?? 0),
        gainLossPercent: Number(entry.gain_loss_percent ?? 0),
        rank: entry.rank,
        totalEquity: Number(entry.total_equity ?? 0),
        userId: entry.user_id,
      }))
    : buildLeaderboard(leaderboardAccounts, profiles, challenge, round);
  const goalProgress =
    challenge.kind === "goal" && account
      ? evaluateGoalRule(
          (challenge.rules ?? {}) as GoalRule,
          trades,
          holdings.length
        )
      : null;

  return {
    account,
    challenge,
    completed: Boolean(completionResult.data),
    friends: friendIds
      .map((friendId) => profiles.get(friendId))
      .filter((profile): profile is FriendProfile => Boolean(profile)),
    friendships,
    friendsLeaderboard: toLeaderboardDto(
      rankedLeaderboard.filter(
        (entry) => entry.userId === userId || friendIds.includes(entry.userId)
      ),
      userId
    ),
    globalLeaderboard: toLeaderboardDto(rankedLeaderboard, userId),
    holdings,
    pendingFriendRequests: friendships.filter(
      (friendship) =>
        friendship.status === "pending" && friendship.addressee_id === userId
    ),
    progressEvents,
    progress: goalProgress?.description ?? null,
    round,
    trades,
  };
}

export async function joinChallenge({
  campusId,
  challenge,
  service,
  userId,
}: {
  campusId?: number | null;
  challenge: ChallengeDefinition;
  service: SupabaseClient;
  userId: string;
}) {
  const round = await resolveChallengeRound({ campusId, challenge, service });
  const startingCash = toMoney(Number(challenge.starting_cash ?? 100));
  let query = service
    .from("challenge_accounts")
    .select("id")
    .eq("challenge_id", challenge.id)
    .eq("user_id", userId);
  query = round ? query.eq("round_id", round.id) : query.is("round_id", null);
  const { data: existing } = await query.maybeSingle();

  if (existing) {
    return;
  }

  const { data: account, error } = await service
    .from("challenge_accounts")
    .insert({
      challenge_id: challenge.id,
      cash_balance: startingCash,
      round_id: round?.id ?? null,
      starting_cash: startingCash,
      total_value: startingCash,
      user_id: userId,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  const targetValue = Number(
    challenge.objective_amount ??
      ((challenge.rules?.minProfit as number | undefined) ?? 0)
  );
  const { error: progressError } = await service.from("challenge_progress").insert({
    challenge_account_id: account.id,
    challenge_id: challenge.id,
    round_id: round?.id ?? null,
    target_value: targetValue || null,
    user_id: userId,
  });
  if (progressError) throw new Error(progressError.message);
  await service.from("challenge_progress_events").insert({
    challenge_account_id: account.id,
    challenge_id: challenge.id,
    equity: startingCash,
    event_type: "joined",
    progress_percent: 0,
    user_id: userId,
  });
  await service.rpc("refresh_challenge_leaderboard_cache", {
    p_challenge_id: challenge.id,
    p_round_id: round?.id ?? null,
  });
}

export async function executeChallengeTrade({
  accountId,
  campusId,
  challenge,
  clientOrderId = randomUUID(),
  dollarAmount,
  isSystemLiquidation = false,
  orderMode,
  quantity,
  roundOverride,
  service,
  side,
  symbol,
  userId,
}: {
  accountId?: number;
  campusId?: number | null;
  challenge: ChallengeDefinition;
  clientOrderId?: string;
  dollarAmount: number;
  isSystemLiquidation?: boolean;
  orderMode: "dollars" | "shares";
  quantity: number;
  roundOverride?: ChallengeRound | null;
  service: SupabaseClient;
  side: "buy" | "sell";
  symbol: string;
  userId: string;
}) {
  const allowed = challenge.allowed_symbols?.map((item) => item.toUpperCase()) ?? [];

  if (allowed.length && !allowed.includes(symbol)) {
    throw requestError(
      `This challenge only permits: ${allowed.join(", ")}.`,
      400,
      "symbol_not_allowed"
    );
  }

  const round =
    roundOverride === undefined
      ? await resolveChallengeRound({ campusId, challenge, service })
      : roundOverride;

  let accountQuery = service
    .from("challenge_accounts")
    .select(accountSelect)
    .eq("challenge_id", challenge.id)
    .eq("user_id", userId);
  accountQuery = accountId
    ? accountQuery.eq("id", accountId)
    : round
      ? accountQuery.eq("round_id", round.id)
      : accountQuery.is("round_id", null);
  const { data: accountData, error: accountError } = await accountQuery.maybeSingle();

  if (accountError) {
    throw new Error(accountError.message);
  }

  const account = accountData as ChallengeAccount | null;

  if (!account) {
    throw requestError(
      "Join this challenge before trading.",
      409,
      "challenge_account_required"
    );
  }

  const requestedAmount =
    orderMode === "dollars" ? toMoney(dollarAmount) : getQuantity(quantity);

  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    throw requestError(
      "Provide shares or a dollar amount greater than 0.",
      400,
      "invalid_order_amount"
    );
  }

  const requestFingerprint = createHash("sha256")
    .update(`${symbol}|${side}|${orderMode}|${requestedAmount}`)
    .digest("hex");
  const { data: existingTrade, error: existingTradeError } = await service
    .from("challenge_trades")
    .select(
      "id,client_order_id,request_fingerprint,symbol,side,quantity,price,total_amount"
    )
    .eq("challenge_account_id", account.id)
    .eq("client_order_id", clientOrderId)
    .maybeSingle();

  if (existingTradeError) {
    throw new Error(existingTradeError.message);
  }

  if (existingTrade) {
    if (existingTrade.request_fingerprint !== requestFingerprint) {
      throw requestError(
        "This client order id was already used for a different challenge order.",
        409,
        "client_order_id_reused"
      );
    }

    return {
      clientOrderId: existingTrade.client_order_id ?? clientOrderId,
      id: Number(existingTrade.id),
      price: Number(existingTrade.price),
      quantity: Number(existingTrade.quantity),
      replayed: true,
      side: existingTrade.side as "buy" | "sell",
      symbol: existingTrade.symbol ?? symbol,
      totalAmount: Number(existingTrade.total_amount),
    };
  }

  if (round && !isSystemLiquidation && new Date(round.ends_at) <= new Date()) {
    throw requestError(
      "This competition round has ended.",
      409,
      "challenge_round_ended"
    );
  }
  if (round && !isSystemLiquidation && new Date(round.starts_at) > new Date()) {
    throw requestError(
      "This competition round has not opened yet.",
      409,
      "challenge_round_not_open"
    );
  }

  const [quote, profileResult] = await Promise.all([
    getStockQuote(symbol),
    getCompanyProfile(symbol).then((profile) => ({ profile }), () => ({ profile: null })),
  ]);

  const price = toPrice(quote.currentPrice);
  const tradeQuantity =
    orderMode === "dollars" ? getQuantity(requestedAmount / price) : requestedAmount;
  const totalAmount = toMoney(tradeQuantity * price);

  if (price <= 0 || tradeQuantity <= 0) {
    throw requestError(
      "The order amount is too small to execute at the current market price.",
      400,
      "invalid_order_amount"
    );
  }

  const { data: tradeData, error: tradeError } = await service.rpc("execute_challenge_market_trade", {
    p_account_id: account.id,
    p_challenge_id: challenge.id,
    p_client_order_id: clientOrderId,
    p_company_name: profileResult.profile?.name ?? symbol,
    p_daily_change_percent: Number(quote.changePercent.toFixed(4)),
    p_is_system_liquidation: isSystemLiquidation,
    p_price: price,
    p_quantity: tradeQuantity,
    p_request_fingerprint: requestFingerprint,
    p_round_id: round?.id ?? null,
    p_side: side,
    p_symbol: symbol,
    p_user_id: userId,
  });

  if (tradeError) throwChallengeTradeRpcError(tradeError.message);

  if (side === "sell" && challenge.kind === "goal") {
    await evaluateAndAwardGoal({ account, challenge, service, userId });
  }

  const execution = (tradeData ?? {}) as {
    client_order_id?: string;
    price?: number;
    quantity?: number;
    replayed?: boolean;
    side?: "buy" | "sell";
    symbol?: string;
    total_amount?: number;
    trade_id?: number;
  };

  return {
    clientOrderId: execution.client_order_id ?? clientOrderId,
    id: Number(execution.trade_id ?? 0),
    price: Number(execution.price ?? price),
    quantity: Number(execution.quantity ?? tradeQuantity),
    replayed: Boolean(execution.replayed),
    side: execution.side ?? side,
    symbol: execution.symbol ?? symbol,
    totalAmount: Number(execution.total_amount ?? totalAmount),
  };
}

function throwChallengeTradeRpcError(message: string): never {
  if (message.includes("does not have enough cash")) {
    throw requestError(
      "This challenge account does not have enough cash.",
      409,
      "insufficient_funds"
    );
  }

  if (message.includes("does not own enough shares")) {
    throw requestError(
      "This challenge account does not own enough shares.",
      409,
      "insufficient_shares"
    );
  }

  if (message.includes("client order id was already used")) {
    throw requestError(
      "This client order id was already used for a different challenge order.",
      409,
      "client_order_id_reused"
    );
  }

  if (message.includes("Invalid challenge market order")) {
    throw requestError("This market order is invalid.", 400, "invalid_order");
  }

  throw new Error(message);
}

export async function settleChallengeAccount({
  account,
  challenge,
  round,
  service,
}: {
  account: ChallengeAccount;
  challenge: ChallengeDefinition;
  round: ChallengeRound;
  service: SupabaseClient;
}) {
  const { data } = await service
    .from("challenge_holdings")
    .select(holdingSelect)
    .eq("challenge_account_id", account.id);

  for (const holding of (data ?? []) as ChallengeHolding[]) {
    if (Number(holding.quantity ?? 0) > 0 && holding.symbol) {
      await executeChallengeTrade({
        accountId: account.id,
        challenge,
        isSystemLiquidation: true,
        dollarAmount: 0,
        orderMode: "shares",
        quantity: Number(holding.quantity),
        roundOverride: round,
        service,
        side: "sell",
        symbol: holding.symbol.toUpperCase(),
        userId: account.user_id as string,
      });
    }
  }
}

async function evaluateAndAwardGoal({
  account,
  challenge,
  service,
  userId,
}: {
  account: ChallengeAccount;
  challenge: ChallengeDefinition;
  service: SupabaseClient;
  userId: string;
}) {
  const [tradesResult, holdingsResult, accountResult] = await Promise.all([
    service.from("challenge_trades").select(tradeSelect).eq("challenge_account_id", account.id),
    service.from("challenge_holdings").select("id").eq("challenge_account_id", account.id),
    service.from("challenge_accounts").select("total_value").eq("id", account.id).single(),
  ]);
  const progress = evaluateGoalRule(
    (challenge.rules ?? {}) as GoalRule,
    (tradesResult.data ?? []) as ChallengeTrade[],
    holdingsResult.data?.length ?? 0
  );

  if (!progress.completed) {
    return;
  }

  if (accountResult.error) throw new Error(accountResult.error.message);
  const { data: completionRows, error: completionError } = await service
    .from("challenge_completions")
    .upsert(
      { challenge_id: challenge.id, user_id: userId },
      { onConflict: "challenge_id,user_id", ignoreDuplicates: true }
    )
    .select("id");
  if (completionError) throw new Error(completionError.message);
  if (!completionRows?.length) return;
  await service
    .from("challenge_progress")
    .update({ progress_percent: 100, status: "complete", updated_at: new Date().toISOString() })
    .eq("challenge_account_id", account.id);
  await service.from("challenge_progress_events").insert({
    challenge_account_id: account.id,
    challenge_id: challenge.id,
    equity: Number(accountResult.data?.total_value ?? account.starting_cash ?? 0),
    event_type: "completed",
    progress_percent: 100,
    user_id: userId,
  });

  if (challenge.achievement_slug) {
    await awardAchievement(service, userId, challenge.achievement_slug);
  }
}

async function refreshChallengeAccount({
  account,
  holdings,
  service,
}: {
  account: ChallengeAccount;
  holdings: ChallengeHolding[];
  service: SupabaseClient;
}) {
  const quoteResults = await Promise.allSettled(
    holdings.map(async (holding) => [
      holding.id,
      await getStockQuote(holding.symbol?.toUpperCase() ?? ""),
    ] as const)
  );
  const quoteMap = new Map(
    quoteResults.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []))
  );
  const refreshedHoldings = holdings.map((holding) => {
    const quote = quoteMap.get(holding.id);
    return quote
      ? {
          ...holding,
          current_price: toPrice(quote.currentPrice),
          daily_change_percent: Number(quote.changePercent.toFixed(4)),
        }
      : holding;
  });

  await Promise.all(
    refreshedHoldings
      .filter((holding) => quoteMap.has(holding.id))
      .map((holding) =>
        service
          .from("challenge_holdings")
          .update({
            current_price: holding.current_price,
            daily_change_percent: holding.daily_change_percent,
            updated_at: new Date().toISOString(),
          })
          .eq("id", holding.id)
      )
  );

  return {
    account: await recalculateChallengeAccount({
      account,
      holdings: refreshedHoldings,
      service,
    }),
    holdings: refreshedHoldings,
  };
}

async function recalculateChallengeAccount({
  account,
  holdings,
  service,
}: {
  account: ChallengeAccount;
  holdings?: ChallengeHolding[];
  service: SupabaseClient;
}) {
  const currentHoldings =
    holdings ??
    (((await service
      .from("challenge_holdings")
      .select(holdingSelect)
      .eq("challenge_account_id", account.id)).data as ChallengeHolding[] | null) ??
      []);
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
  const totalValue = toMoney(Number(account.cash_balance ?? 0) + holdingsValue);
  const { data, error } = await service
    .from("challenge_accounts")
    .update({
      cash_balance: toMoney(Number(account.cash_balance ?? 0)),
      realized_gain_loss: toMoney(Number(account.realized_gain_loss ?? 0)),
      total_value: totalValue,
      unrealized_gain_loss: toMoney(unrealizedGainLoss),
      updated_at: new Date().toISOString(),
    })
    .eq("id", account.id)
    .select(accountSelect)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as ChallengeAccount;
}

async function getProfiles(service: SupabaseClient, userIds: string[]) {
  if (!userIds.length) return new Map<string, FriendProfile>();
  const { data, error } = await service
    .from("users")
    .select(PUBLIC_FRIEND_PROFILE_SELECT)
    .in("auth_user_id", userIds);
  if (error) throw new Error(error.message);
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

export function buildLeaderboard(
  accounts: ChallengeAccount[],
  profiles: Map<string, FriendProfile>,
  challenge: ChallengeDefinition,
  round: ChallengeRound | null
) {
  const benchmarkReturn =
    round?.benchmark_start_price && round.benchmark_end_price
      ? ((round.benchmark_end_price - round.benchmark_start_price) /
          round.benchmark_start_price) *
        100
      : 0;
  const entries = accounts.map((account) => {
    const startingCash = Number(account.starting_cash ?? 100);
    const equityGain = Number(account.total_value ?? startingCash) - startingCash;
    const realized = Number(account.realized_gain_loss ?? 0);
    const gainLoss = challenge.kind === "competition" ? realized : equityGain;
    const gainLossPercent = startingCash > 0 ? (gainLoss / startingCash) * 100 : 0;
    const score =
      challenge.scoring_mode === "benchmark_spy"
        ? gainLossPercent - benchmarkReturn
        : challenge.scoring_mode === "realized_return"
          ? gainLossPercent
          : gainLoss;

    return {
      displayName: formatDisplayName(
        account.user_id ? profiles.get(account.user_id) : undefined
      ),
      gainLoss: toMoney(gainLoss),
      gainLossPercent: Number(gainLossPercent.toFixed(2)),
      rank: 0,
      score,
      totalEquity: Number(account.total_value ?? startingCash),
      userId: account.user_id ?? "",
    };
  });
  const ascending = challenge.scoring_mode === "realized_loss";

  return entries
    .sort((left, right) => (ascending ? left.score - right.score : right.score - left.score))
    .map((entry, index) => ({
      displayName: entry.displayName,
      gainLoss: entry.gainLoss,
      gainLossPercent: entry.gainLossPercent,
      rank: index + 1,
      totalEquity: entry.totalEquity,
      userId: entry.userId,
    }));
}

function toLeaderboardDto(
  entries: ReturnType<typeof buildLeaderboard>,
  currentUserId: string
): ChallengeLeaderboardEntry[] {
  return entries.map((entry) => ({
    displayName: entry.displayName,
    gainLoss: entry.gainLoss,
    gainLossPercent: entry.gainLossPercent,
    isCurrentUser: entry.userId === currentUserId,
    rank: entry.rank,
    totalEquity: entry.totalEquity,
  }));
}

function getQuantity(quantity: number) {
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) return 0;
  return Number(quantity.toFixed(6));
}
