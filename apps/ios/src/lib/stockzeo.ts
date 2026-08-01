import { createClient, type Session, type User } from "@supabase/supabase-js";
import { NativeModules } from "react-native";

import {
  appleAuthEnabled,
  guestModeEnabled,
  stockzeoApiUrl,
  supabaseAnonKey,
  supabaseUrl,
} from "../config";
import type {
  MobileAchievements,
  MobileChallenges,
  MobileDashboard,
  MobileDashboardPerformance,
  MobileFriends,
  MobileSettings,
  StockDetail,
  TrendingStock,
  MarketTrendingPayload,
  MarketSearchResult,
  FriendSearchResult,
  MobileAccount,
  MarketNewsItem,
  TradeExecution,
} from "./types";

const memoryStorage = new Map<string, string>();

async function getAsyncStorageModule() {
  if (!NativeModules.RNCAsyncStorage) {
    return null;
  }

  try {
    return (await import("@react-native-async-storage/async-storage")).default;
  } catch {
    return null;
  }
}

const stockzeoAuthStorage = {
  async getItem(key: string) {
    const asyncStorage = await getAsyncStorageModule();

    if (asyncStorage) {
      return asyncStorage.getItem(key);
    }

    return memoryStorage.get(key) ?? null;
  },
  async removeItem(key: string) {
    const asyncStorage = await getAsyncStorageModule();

    if (asyncStorage) {
      await asyncStorage.removeItem(key);
      return;
    }

    memoryStorage.delete(key);
  },
  async setItem(key: string, value: string) {
    const asyncStorage = await getAsyncStorageModule();

    if (asyncStorage) {
      await asyncStorage.setItem(key, value);
      return;
    }

    memoryStorage.set(key, value);
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: false,
    persistSession: true,
    storage: stockzeoAuthStorage,
  },
});

export const nativeAuthRedirectUrl = "stockzeo://auth/callback";

export const GUEST_ACCOUNT_REQUIRED_MESSAGE =
  "Create a free account to use this feature and save your progress.";

export function isAnonymousUser(user: User | null | undefined) {
  return user?.is_anonymous === true;
}

export function isAnonymousSession(session: Session | null | undefined) {
  return isAnonymousUser(session?.user);
}

export async function signInAnonymously() {
  if (!guestModeEnabled) {
    throw new Error("Guest mode is not enabled for this release.");
  }

  const { data, error } = await supabase.auth.signInAnonymously();

  if (error) {
    throw new Error(error.message);
  }

  if (!data.session?.access_token) {
    throw new Error("Guest session could not be created.");
  }

  await ensureMobileAuthSetup(data.session.access_token);
  return data.session;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (data.session?.access_token) {
    await ensureMobileAuthSetup(data.session.access_token);
  }
}

export async function ensureMobileAuthSetup(
  accessToken: string,
  profile: { age?: string; firstName?: string; lastName?: string } = {},
) {
  return postAuthed("/api/mobile/auth/setup", accessToken, profile);
}

export async function signUp({
  age,
  email,
  firstName,
  lastName,
  password,
}: {
  age: string;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}) {
  assertEligibleAge(age);

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    options: {
      data: {
        age: Number(age),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        role: "user",
      },
    },
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!data.session?.access_token) {
    return { message: "Check your email to finish creating your account." };
  }

  await ensureMobileAuthSetup(data.session.access_token, {
    age,
    firstName,
    lastName,
  });

  return { message: "Account created." };
}

export async function sendPasswordResetEmail(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${nativeAuthRedirectUrl}?flow=password-recovery`,
  });

  if (error) {
    throw new Error(error.message);
  }

  return { message: "Password reset email sent." };
}

export async function startOAuth(
  provider: "apple" | "google",
  options: { link?: boolean } = {},
) {
  if (provider === "apple" && !appleAuthEnabled) {
    throw new Error("Apple sign in is not enabled for this release.");
  }

  if (options.link) {
    const { data, error } = await supabase.auth.linkIdentity({
      options: {
        redirectTo: nativeAuthRedirectUrl,
        skipBrowserRedirect: true,
      },
      provider,
    });

    if (error || !data.url) {
      throw new Error(error?.message ?? "Could not link your account.");
    }

    return {
      redirectUrl: nativeAuthRedirectUrl,
      url: data.url,
    };
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    options: {
      redirectTo: nativeAuthRedirectUrl,
      skipBrowserRedirect: true,
    },
    provider,
  });

  if (error || !data.url) {
    throw new Error(error?.message ?? "Could not start OAuth sign in.");
  }

  return {
    redirectUrl: nativeAuthRedirectUrl,
    url: data.url,
  };
}

export async function completeOAuthFromUrl(
  url: string,
  profile: { age?: string; firstName?: string; lastName?: string } = {},
) {
  const data = await exchangeAuthCodeFromUrl(url, "OAuth callback");

  if (!data.session?.access_token) {
    throw new Error("OAuth sign in did not return a session.");
  }

  await ensureMobileAuthSetup(data.session.access_token, profile);

  return { message: "Signed in to StockZeo." };
}

export async function convertGuestWithEmail({
  age,
  email,
  firstName,
  lastName,
  password,
}: {
  age: string;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}) {
  assertEligibleAge(age);

  const { data, error } = await supabase.auth.updateUser({
    data: {
      age: Number(age),
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      role: "user",
    },
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    throw new Error("Guest account could not be upgraded.");
  }

  await ensureMobileAuthSetup(accessToken, {
    age,
    firstName,
    lastName,
  });

  return {
    message: data.user?.email
      ? "Account created. Your progress is saved."
      : "Check your email to confirm your account.",
  };
}

export async function completePasswordRecoveryFromUrl(url: string) {
  const data = await exchangeAuthCodeFromUrl(url, "Password reset callback");

  if (!data.session?.access_token) {
    throw new Error("Password reset link did not return a session.");
  }

  return {
    email: data.session.user.email ?? "",
    message: "Create a new password for your StockZeo account.",
  };
}

export async function updateRecoveredPassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw new Error(error.message);
  }

  await supabase.auth.signOut({ scope: "global" });

  return { message: "Password updated. Sign in with your new password." };
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function getMobileDashboard(accessToken: string) {
  return getAuthed<MobileDashboard>("/api/mobile/dashboard", accessToken);
}

export async function getMobileDashboardPerformance(accessToken: string, range: string) {
  return getAuthed<MobileDashboardPerformance>(
    `/api/mobile/dashboard-performance?range=${encodeURIComponent(range)}`,
    accessToken,
  );
}

export async function getMobileAccount(accessToken: string) {
  return getAuthed<MobileAccount>("/api/mobile/account", accessToken);
}

export async function getMobileChallenges(accessToken: string) {
  return getAuthed<MobileChallenges>("/api/mobile/challenges", accessToken);
}

export async function getMobileSettings(accessToken: string) {
  return getAuthed<MobileSettings>("/api/mobile/settings", accessToken);
}

export async function getMobileFriends(accessToken: string) {
  return getAuthed<MobileFriends>("/api/mobile/friends", accessToken);
}

export async function getMobileAchievements(accessToken: string) {
  return getAuthed<MobileAchievements>("/api/mobile/achievements", accessToken);
}

export async function updateMobileSettings(
  accessToken: string,
  body: Record<string, unknown>,
) {
  return postAuthed<{ message: string; status: "error" | "success" }>(
    "/api/mobile/settings",
    accessToken,
    body,
  );
}

export async function completeOnboarding(accessToken: string, startingCash = 1000) {
  return postAuthed<{ hasCompletedOnboarding: boolean }>(
    "/api/onboarding/complete",
    accessToken,
    { startingCash },
  );
}

export async function searchFriends(accessToken: string, query: string) {
  const response = await fetch(
    `${stockzeoApiUrl}/api/friends/search?q=${encodeURIComponent(query)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error ?? "Unable to search friends.");
  }

  return (data.results ?? []) as FriendSearchResult[];
}

export async function sendFriendRequest(accessToken: string, targetUserId: string) {
  return postAuthed("/api/friends/request", accessToken, { targetUserId });
}

export async function respondToFriendRequest(
  accessToken: string,
  friendshipId: number,
  status: "accepted" | "declined",
) {
  return postAuthed("/api/friends/respond", accessToken, { friendshipId, status });
}

export async function removeFriend(accessToken: string, friendshipId: number) {
  return postAuthed("/api/friends/remove", accessToken, { friendshipId });
}

export async function getTrendingStocks(): Promise<MarketTrendingPayload> {
  const response = await fetch(`${stockzeoApiUrl}/api/market/trending`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error ?? "Unable to load trending stocks.");
  }

  if (Array.isArray(data)) {
    return { rails: {}, spotlight: [], stocks: data as TrendingStock[] };
  }

  const rails = Array.isArray(data?.rails)
    ? data.rails.reduce(
        (groups: Record<string, TrendingStock[]>, rail: { name?: string; stocks?: TrendingStock[] }) => {
          const name = rail.name || "Market rail";
          groups[name] = Array.isArray(rail.stocks) ? rail.stocks : [];
          return groups;
        },
        {},
      )
    : data?.rails && typeof data.rails === "object"
      ? (data.rails as Record<string, TrendingStock[]>)
      : {};

  return {
    rails,
    spotlight: Array.isArray(data?.spotlight) ? data.spotlight : [],
    stocks: Array.isArray(data?.stocks) ? data.stocks : [],
  };
}

export async function getMarketNews() {
  const response = await fetch(`${stockzeoApiUrl}/api/market/news`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error ?? "Unable to load market news.");
  }

  return (data.news ?? []) as MarketNewsItem[];
}

export async function searchStocks(query: string) {
  const response = await fetch(
    `${stockzeoApiUrl}/api/market/search?q=${encodeURIComponent(query)}`,
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error ?? "Unable to search stocks.");
  }

  return (data.results ?? []) as MarketSearchResult[];
}

export async function getStockDetail(
  symbol: string,
  range = "6m",
  customRange?: { from: string; to: string },
) {
  const params = new URLSearchParams({ range });

  if (range === "custom" && customRange?.from && customRange.to) {
    params.set("from", customRange.from);
    params.set("to", customRange.to);
  }

  const response = await fetch(
    `${stockzeoApiUrl}/api/market/stocks/${encodeURIComponent(
      symbol,
    )}?${params.toString()}`,
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error ?? "Unable to load stock detail.");
  }

  return data as StockDetail;
}

export async function executeTrade({
  accessToken,
  dollarAmount,
  orderMode,
  quantity,
  side,
  symbol,
  clientOrderId = createRequestId("trade"),
}: {
  accessToken: string;
  dollarAmount?: number;
  orderMode: "dollars" | "shares";
  quantity?: number;
  side: "buy" | "sell";
  symbol: string;
  clientOrderId?: string;
}) {
  return postAuthed<{
    account: MobileDashboard["account"];
    execution: TradeExecution;
  }>("/api/trade", accessToken, {
    clientOrderId,
    dollarAmount,
    orderMode,
    quantity,
    side,
    symbol,
  });
}

export async function depositCash(
  accessToken: string,
  amount: number,
  requestId = createRequestId("cash"),
) {
  return postAuthed<{
    account: MobileDashboard["account"];
    message: string;
    contribution: {
      amount: number;
      id: number | string;
      replayed: boolean;
      requestId: string;
    };
  }>("/api/portfolio/deposit", accessToken, {
    amount,
    requestId,
  });
}

export async function joinChallenge(accessToken: string, slug: string) {
  return postAuthed(`/api/challenges/${slug}/join`, accessToken, {});
}

export async function leaveChallenge(accessToken: string, slug: string) {
  return postAuthed(`/api/challenges/${slug}/leave`, accessToken, {});
}

export async function executeChallengeTrade({
  accessToken,
  dollarAmount,
  orderMode,
  quantity,
  side,
  slug,
  symbol,
  clientOrderId = createRequestId("challenge-trade"),
}: {
  accessToken: string;
  dollarAmount?: number;
  orderMode: "dollars" | "shares";
  quantity?: number;
  side: "buy" | "sell";
  slug: string;
  symbol: string;
  clientOrderId?: string;
}) {
  return postAuthed<{
    execution: TradeExecution;
    snapshot: unknown;
  }>(`/api/challenges/${slug}/trade`, accessToken, {
    clientOrderId,
    dollarAmount,
    orderMode,
    quantity,
    side,
    symbol,
  });
}

async function getAuthed<T>(path: string, accessToken: string) {
  const response = await fetch(`${stockzeoApiUrl}${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const responseText = await response.text();
  let data: { error?: string } & Partial<T> = {};

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error(
      response.ok
        ? "StockZeo returned an invalid response."
        : `This mobile feature is not available on ${stockzeoApiUrl} yet.`,
    );
  }

  if (!response.ok) {
    throw new Error(data?.error ?? "Unable to load dashboard.");
  }

  return data as T;
}

async function postAuthed<T>(path: string, accessToken: string, body: unknown) {
  const response = await fetch(`${stockzeoApiUrl}${path}`, {
    body: JSON.stringify(body),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    method: "POST",
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error ?? "Request failed.");
  }

  return data as T;
}

async function exchangeAuthCodeFromUrl(url: string, label: string) {
  const parsed = new URL(url);
  const code = parsed.searchParams.get("code");
  const error = parsed.searchParams.get("error_description") || parsed.searchParams.get("error");

  if (error) {
    throw new Error(error);
  }

  if (!code) {
    throw new Error(`${label} did not include an authorization code.`);
  }

  const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    throw new Error(exchangeError.message);
  }

  return data;
}

function assertEligibleAge(value: string) {
  const age = Number(value);

  if (!Number.isInteger(age) || age < 13 || age > 120) {
    throw new Error("You must be between 13 and 120 to create an account.");
  }
}

function createRequestId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 12)}`;
}
