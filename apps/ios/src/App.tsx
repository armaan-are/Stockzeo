import "react-native-url-polyfill/auto";

import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Modal,
  NativeModules,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ImageSourcePropType } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import type { Session } from "@supabase/supabase-js";
import {
  appleAuthEnabled,
  guestModeEnabled,
  stockzeoApiSource,
  stockzeoApiUrl,
} from "./config";
import {
  clearPendingStartingCash,
  isMobileLaunchComplete,
  markGuestTradePromptShown,
  markMobileLaunchComplete,
  hasShownGuestTradePrompt,
  readPendingStartingCash,
  savePendingStartingCash,
} from "./lib/mobile-launch";
import {
  completeOnboarding,
  completeOAuthFromUrl,
  completePasswordRecoveryFromUrl,
  convertGuestWithEmail,
  ensureMobileAuthSetup,
  executeChallengeTrade,
  depositCash,
  executeTrade,
  getMarketNews,
  getMobileAccount,
  getMobileAchievements,
  getMobileChallenges,
  getMobileDashboard,
  getMobileDashboardPerformance,
  getMobileFriends,
  getMobileSettings,
  getStockDetail,
  getTrendingStocks,
  GUEST_ACCOUNT_REQUIRED_MESSAGE,
  isAnonymousSession,
  joinChallenge,
  leaveChallenge,
  removeFriend as removeFriendRequest,
  respondToFriendRequest,
  searchFriends,
  searchStocks,
  sendPasswordResetEmail,
  sendFriendRequest,
  signIn,
  signInAnonymously,
  signOut,
  signUp,
  startOAuth,
  supabase,
  updateRecoveredPassword,
  updateMobileSettings,
} from "./lib/stockzeo";
import type {
  ChallengeSnapshot,
  MarketNewsItem,
  MarketSearchResult,
  MobileAccount,
  MobileAchievements,
  MobileChallenges,
  MobileDashboard,
  MobileFriends,
  MobileSettings,
  FriendSearchResult,
  Profile,
  StockDetail,
  TradeExecution,
  TrendingStock,
} from "./lib/types";
import {
  MobileChart,
  normalizeChartPoints,
  type ChartPoint,
  type ChartRange,
} from "./components/MobileChart";

void SplashScreen.preventAutoHideAsync();

console.log(
  `[StockZeo iOS] API endpoint: ${stockzeoApiUrl} (${stockzeoApiSource})`,
);

type TabKey = "dashboard" | "trade" | "challenges" | "account" | "settings";
let cachedChallengesPayload:
  | { accessToken: string; payload: MobileChallenges }
  | null = null;
let cachedAccountPayload:
  | { accessToken: string; payload: MobileAccount }
  | null = null;

const tabs: {
  activeIcon: string;
  inactiveIcon: string;
  key: TabKey;
  label: string;
}[] = [
  {
    activeIcon: "/icons/stockzeo-pixel/sidebar-home-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-home.png",
    key: "dashboard",
    label: "Home",
  },
  {
    activeIcon: "/icons/stockzeo-pixel/sidebar-trade-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-trade.png",
    key: "trade",
    label: "Trade",
  },
  {
    activeIcon: "/icons/stockzeo-pixel/sidebar-challenges-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-challenges.png",
    key: "challenges",
    label: "Challenges",
  },
  {
    activeIcon: "/icons/stockzeo-pixel/sidebar-account-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-account.png",
    key: "account",
    label: "Account",
  },
  {
    activeIcon: "/icons/stockzeo-pixel/sidebar-settings-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-settings.png",
    key: "settings",
    label: "Settings",
  },
];

const dashboardRanges = [
  { label: "1D", value: "1d" },
  { label: "5D", value: "5d" },
  { label: "1W", value: "1w" },
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "1YR", value: "1y" },
  { label: "All", value: "all" },
  { label: "Custom", value: "custom" },
] as const;

type DashboardRange = (typeof dashboardRanges)[number]["value"];

const currency = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 2,
  style: "currency",
});

const wholeCurrency = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 0,
  style: "currency",
});

const compactCurrency = new Intl.NumberFormat("en-US", {
  currency: "USD",
  notation: "compact",
  style: "currency",
});

const localPixelAssets: Record<string, ImageSourcePropType> = {
  "/icons/challenge-pixel/bull.png": require("../assets/icons/challenge-pixel/bull.png"),
  "/icons/challenge-pixel/campus.png": require("../assets/icons/challenge-pixel/campus.png"),
  "/icons/challenge-pixel/coin-stack.png": require("../assets/icons/challenge-pixel/coin-stack.png"),
  "/icons/challenge-pixel/graduation.png": require("../assets/icons/challenge-pixel/graduation.png"),
  "/icons/challenge-pixel/lightning.png": require("../assets/icons/challenge-pixel/lightning.png"),
  "/icons/challenge-pixel/medal.png": require("../assets/icons/challenge-pixel/medal.png"),
  "/icons/challenge-pixel/profit-chart.png": require("../assets/icons/challenge-pixel/profit-chart.png"),
  "/icons/challenge-pixel/rocket.png": require("../assets/icons/challenge-pixel/rocket.png"),
  "/icons/challenge-pixel/shield.png": require("../assets/icons/challenge-pixel/shield.png"),
  "/icons/challenge-pixel/stopwatch.png": require("../assets/icons/challenge-pixel/stopwatch.png"),
  "/icons/challenge-pixel/trophy.png": require("../assets/icons/challenge-pixel/trophy.png"),
  "/icons/challenge-pixel/wallet.png": require("../assets/icons/challenge-pixel/wallet.png"),
  "/icons/stockzeo-pixel/action-add-cash.png": require("../assets/icons/stockzeo-pixel/action-add-cash.png"),
  "/icons/stockzeo-pixel/action-history.png": require("../assets/icons/stockzeo-pixel/action-history.png"),
  "/icons/stockzeo-pixel/action-trade.png": require("../assets/icons/stockzeo-pixel/action-trade.png"),
  "/icons/stockzeo-pixel/action-withdraw.png": require("../assets/icons/stockzeo-pixel/action-withdraw.png"),
  "/icons/stockzeo-pixel/context-balance.png": require("../assets/icons/stockzeo-pixel/context-balance.png"),
  "/icons/stockzeo-pixel/context-gain.png": require("../assets/icons/stockzeo-pixel/context-gain.png"),
  "/icons/stockzeo-pixel/context-loss.png": require("../assets/icons/stockzeo-pixel/context-loss.png"),
  "/icons/stockzeo-pixel/context-watchlist.png": require("../assets/icons/stockzeo-pixel/context-watchlist.png"),
  "/icons/stockzeo-pixel/rule-bankroll.png": require("../assets/icons/stockzeo-pixel/rule-bankroll.png"),
  "/icons/stockzeo-pixel/rule-no-deposits.png": require("../assets/icons/stockzeo-pixel/rule-no-deposits.png"),
  "/icons/stockzeo-pixel/rule-restrictions.png": require("../assets/icons/stockzeo-pixel/rule-restrictions.png"),
  "/icons/stockzeo-pixel/rule-trade-log.png": require("../assets/icons/stockzeo-pixel/rule-trade-log.png"),
  "/icons/stockzeo-pixel/sidebar-account-selected.png": require("../assets/icons/stockzeo-pixel/sidebar-account-selected.png"),
  "/icons/stockzeo-pixel/sidebar-account.png": require("../assets/icons/stockzeo-pixel/sidebar-account.png"),
  "/icons/stockzeo-pixel/sidebar-challenges-selected.png": require("../assets/icons/stockzeo-pixel/sidebar-challenges-selected.png"),
  "/icons/stockzeo-pixel/sidebar-challenges.png": require("../assets/icons/stockzeo-pixel/sidebar-challenges.png"),
  "/icons/stockzeo-pixel/sidebar-friends-selected.png": require("../assets/icons/stockzeo-pixel/sidebar-friends-selected.png"),
  "/icons/stockzeo-pixel/sidebar-friends.png": require("../assets/icons/stockzeo-pixel/sidebar-friends.png"),
  "/icons/stockzeo-pixel/sidebar-home-selected.png": require("../assets/icons/stockzeo-pixel/sidebar-home-selected.png"),
  "/icons/stockzeo-pixel/sidebar-home.png": require("../assets/icons/stockzeo-pixel/sidebar-home.png"),
  "/icons/stockzeo-pixel/sidebar-settings-selected.png": require("../assets/icons/stockzeo-pixel/sidebar-settings-selected.png"),
  "/icons/stockzeo-pixel/sidebar-settings.png": require("../assets/icons/stockzeo-pixel/sidebar-settings.png"),
  "/icons/stockzeo-pixel/sidebar-trade-selected.png": require("../assets/icons/stockzeo-pixel/sidebar-trade-selected.png"),
  "/icons/stockzeo-pixel/sidebar-trade.png": require("../assets/icons/stockzeo-pixel/sidebar-trade.png"),
  "/onboarding-icons/add-cash.png": require("../assets/onboarding-icons/add-cash.png"),
  "/onboarding-icons/buy-stocks.png": require("../assets/onboarding-icons/buy-stocks.png"),
  "/onboarding-icons/challenges.png": require("../assets/onboarding-icons/challenges.png"),
  "/onboarding-icons/friends.png": require("../assets/onboarding-icons/friends.png"),
  "/onboarding-icons/performance.png": require("../assets/onboarding-icons/performance.png"),
  "/onboarding-icons/ready.png": require("../assets/onboarding-icons/ready.png"),
  "/onboarding-icons/sell-stocks.png": require("../assets/onboarding-icons/sell-stocks.png"),
  "/onboarding-icons/welcome-mark.png": require("../assets/onboarding-icons/welcome-mark.png"),
};

type AuthSessionResult =
  | { type: "success"; url: string }
  | { type: string; url?: string };

async function getWebBrowserModule() {
  try {
    return await import("expo-web-browser");
  } catch {
    return null;
  }
}

async function openExternalUrl(url: string) {
  const webBrowser = await getWebBrowserModule();

  if (webBrowser?.openBrowserAsync) {
    await webBrowser.openBrowserAsync(url);
    return;
  }

  await Linking.openURL(url);
}

async function openAuthUrl(url: string, redirectUrl: string): Promise<AuthSessionResult> {
  const webBrowser = await getWebBrowserModule();

  if (webBrowser?.openAuthSessionAsync) {
    return webBrowser.openAuthSessionAsync(url, redirectUrl);
  }

  await Linking.openURL(url);

  return { type: "opened" };
}

async function setNativeBackgroundColor(color: string) {
  if (!NativeModules.ExpoSystemUI) {
    return;
  }

  try {
    const systemUI = await import("expo-system-ui");
    await systemUI.setBackgroundColorAsync(color);
  } catch {
    // Older development clients may not include ExpoSystemUI.
  }
}

type ConnectivityState = {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
};

async function getNetInfoModule() {
  if (!NativeModules.RNCNetInfo) {
    return null;
  }

  try {
    return await import("@react-native-community/netinfo");
  } catch {
    return null;
  }
}

function formatCurrency(value: unknown) {
  const numeric = Number(value ?? 0);
  return currency.format(Number.isFinite(numeric) ? numeric : 0);
}

function formatWholeCurrency(value: unknown) {
  const numeric = Number(value ?? 0);
  return wholeCurrency.format(Number.isFinite(numeric) ? numeric : 0);
}

function formatCompactCurrency(value: unknown) {
  const numeric = Number(value ?? 0);
  return compactCurrency.format(Number.isFinite(numeric) ? numeric : 0);
}

function formatPercent(value: unknown) {
  const numeric = Number(value ?? 0);
  const prefix = numeric > 0 ? "+" : "";
  return `${prefix}${numeric.toFixed(2)}%`;
}

function createClientRequestId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 12)}`;
}

function formatDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

function toMobileChartRange(range: string): ChartRange {
  const normalized = range.toLowerCase();

  if (normalized === "1d") return "1D";
  if (normalized === "5d") return "5D";
  if (normalized === "1w") return "1W";
  if (normalized === "1m") return "1M";
  if (normalized === "3m") return "3M";
  if (normalized === "6m") return "6M";
  if (normalized === "ytd") return "YTD";
  if (normalized === "1y") return "1Y";
  if (normalized === "2y") return "2Y";
  return "ALL";
}

function formatDisplayDate(value: unknown) {
  if (!value) return "Not set";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getHoldingValue(holding: { current_price?: unknown; quantity?: unknown }) {
  return Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0);
}

function getAccountRangeCutoff(range: AccountRange) {
  if (range === "all") return null;

  const date = new Date();

  if (range === "1m") {
    date.setMonth(date.getMonth() - 1);
  }

  if (range === "3m") {
    date.setMonth(date.getMonth() - 3);
  }

  if (range === "1y") {
    date.setFullYear(date.getFullYear() - 1);
  }

  return date.getTime();
}

function getAccountPerformancePoints(
  points: MobileAccount["history"],
  currentValue: number,
  range: AccountRange,
) {
  const cutoff = getAccountRangeCutoff(range);
  const parsed = normalizeChartPoints(
    [
    ...points
      .filter((point) => point.recorded_on)
      .map((point) => ({
        timestamp: new Date(`${point.recorded_on}T12:00:00`).getTime(),
        value: Number(point.cash_balance ?? 0) + Number(point.total_value ?? 0),
      })),
    {
      timestamp: Date.now(),
      value: currentValue,
    },
    ],
    (point) => point.timestamp,
    (point) => point.value,
  )
    .filter((point) => Number.isFinite(point.timestamp) && (!cutoff || point.timestamp >= cutoff))
    .sort((left, right) => left.timestamp - right.timestamp);

  return parsed.length ? parsed : [{ timestamp: Date.now(), value: currentValue }];
}

function getDashboardHistoryFallback(
  points: MobileDashboard["history"],
  currentValue: number,
  range: DashboardRange,
  customFrom: string,
  customTo: string,
) {
  const customFromTime = new Date(`${customFrom}T00:00:00`).getTime();
  const customToTime = new Date(`${customTo}T23:59:59`).getTime();
  const cutoff = (() => {
    if (range === "all" || range === "custom") return null;
    const date = new Date();
    if (range === "1d") date.setDate(date.getDate() - 1);
    if (range === "5d") date.setDate(date.getDate() - 5);
    if (range === "1w") date.setDate(date.getDate() - 7);
    if (range === "1m") date.setMonth(date.getMonth() - 1);
    if (range === "3m") date.setMonth(date.getMonth() - 3);
    if (range === "1y") date.setFullYear(date.getFullYear() - 1);
    return date.getTime();
  })();
  const fallback = normalizeChartPoints(
    [
      ...points.map((point) => ({
        timestamp: new Date(`${point.recorded_on}T12:00:00`).getTime(),
        value: Number(point.cash_balance ?? 0) + Number(point.total_value ?? 0),
      })),
      { timestamp: Date.now(), value: currentValue },
    ],
    (point) => point.timestamp,
    (point) => point.value,
  ).filter((point) => {
    if (range === "custom") {
      return point.timestamp >= customFromTime && point.timestamp <= customToTime;
    }

    return !cutoff || point.timestamp >= cutoff;
  });

  return fallback.length ? fallback : [{ timestamp: Date.now(), value: currentValue }];
}

async function buildMobileMarketPerformanceFallback(
  holdings: MobileDashboard["account"]["holdings"],
  trades: MobileDashboard["account"]["trades"],
  range: DashboardRange,
) {
  const symbols = holdings.map((holding) => holding.symbol.trim().toUpperCase()).filter(Boolean);
  const details = await Promise.all(
    symbols.map(async (symbol) => [symbol, await getStockDetail(symbol, range)] as const),
  );
  const candlesBySymbol = new Map(details.map(([symbol, detail]) => [symbol, detail.candles]));
  const timestamps = Array.from(
    new Set(details.flatMap(([, detail]) => detail.candles.map((candle) => candle.time * 1000))),
  ).sort((left, right) => left - right);

  function quantityAt(symbol: string, timestamp: number) {
    const holding = holdings.find((item) => item.symbol.trim().toUpperCase() === symbol);

    return Math.max(
      0,
      trades.reduce((quantity, trade) => {
        const tradeTime = trade.created_at ? new Date(trade.created_at).getTime() : 0;
        if (trade.symbol.trim().toUpperCase() !== symbol || !tradeTime || tradeTime <= timestamp) {
          return quantity;
        }

        const tradedQuantity = Number(trade.quantity ?? 0);
        return trade.side === "buy"
          ? quantity - tradedQuantity
          : quantity + tradedQuantity;
      }, Number(holding?.quantity ?? 0)),
    );
  }

  return timestamps.flatMap((timestamp) => {
    let totalValue = 0;
    let ownsSecurity = false;

    for (const symbol of symbols) {
      const quantity = quantityAt(symbol, timestamp);
      if (!quantity) continue;

      const candle = [...(candlesBySymbol.get(symbol) ?? [])]
        .reverse()
        .find((point) => point.time * 1000 <= timestamp);
      if (!candle) return [];

      ownsSecurity = true;
      totalValue += quantity * candle.close;
    }

    return ownsSecurity ? [{ timestamp, value: Number(totalValue.toFixed(2)) }] : [];
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [booting, setBooting] = useState(true);
  const [challengeTradeTarget, setChallengeTradeTarget] =
    useState<ChallengeSnapshot | null>(null);
  const [challengeSlug, setChallengeSlug] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<MobileDashboard | null>(null);
  const [dashboardError, setDashboardError] = useState("");
  const [authErrorNotice, setAuthErrorNotice] = useState("");
  const [authStatusNotice, setAuthStatusNotice] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState<{
    email: string;
    message: string;
  } | null>(null);
  const [pendingAccountHistoryScroll, setPendingAccountHistoryScroll] = useState(false);
  const [isChartScrubbing, setIsChartScrubbing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [tradeSymbol, setTradeSymbol] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [mobileLaunchChecked, setMobileLaunchChecked] = useState(false);
  const [mobileLaunchComplete, setMobileLaunchComplete] = useState(true);
  const [saveProgressOpen, setSaveProgressOpen] = useState(false);
  const [saveProgressReason, setSaveProgressReason] = useState("");
  const handledAuthUrlRef = useRef<string | null>(null);
  const finalizingLaunchRef = useRef(false);
  const pageTransition = useRef(new Animated.Value(1)).current;
  const shellScrollRef = useRef<ScrollView | null>(null);
  const setupAccessTokenRef = useRef<string | null>(null);
  const isGuest = isAnonymousSession(session);

  function requestSaveProgress(reason: string) {
    setSaveProgressReason(reason);
    setSaveProgressOpen(true);
  }

  useEffect(() => {
    void setNativeBackgroundColor("#0B1426");

    Promise.all([supabase.auth.getSession(), isMobileLaunchComplete()]).then(
      ([{ data }, launchComplete]) => {
        setSession(data.session);
        setMobileLaunchComplete(launchComplete);
        setMobileLaunchChecked(true);
        setBooting(false);
        void SplashScreen.hideAsync();
      },
    );

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.access_token || mobileLaunchComplete || finalizingLaunchRef.current) {
      return;
    }

    void (async () => {
      const startingCash = await readPendingStartingCash();
      if (!startingCash) return;

      finalizingLaunchRef.current = true;
      try {
        if (setupAccessTokenRef.current !== session.access_token) {
          await ensureMobileAuthSetup(session.access_token);
          setupAccessTokenRef.current = session.access_token;
        }
        await completeOnboarding(session.access_token, startingCash);
        await markMobileLaunchComplete();
        await clearPendingStartingCash();
        setMobileLaunchComplete(true);
        await loadDashboard(session);
      } catch (error) {
        setAuthErrorNotice(
          error instanceof Error ? error.message : "Unable to finish mobile setup.",
        );
      } finally {
        finalizingLaunchRef.current = false;
      }
    })();
  }, [mobileLaunchComplete, session?.access_token]);

  useEffect(() => {
    pageTransition.setValue(0);
    Animated.timing(pageTransition, {
      duration: 220,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [activeTab, pageTransition]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    function updateConnectivity(state: ConnectivityState) {
      setIsOnline(state.isConnected !== false && state.isInternetReachable !== false);
    }

    void getNetInfoModule().then((netInfo) => {
      if (!netInfo || cancelled) return;

      netInfo.default.fetch().then(updateConnectivity).catch(() => undefined);
      unsubscribe = netInfo.default.addEventListener(updateConnectivity);
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    async function handleAuthCallbackUrl(url: string | null) {
      if (!url || handledAuthUrlRef.current === url) return;

      let parsed: URL;

      try {
        parsed = new URL(url);
      } catch {
        return;
      }

      const isAuthCallback =
        parsed.protocol === "stockzeo:" &&
        parsed.hostname === "auth" &&
        parsed.pathname === "/callback";
      const isRecoveryFlow =
        parsed.searchParams.get("flow") === "password-recovery" ||
        parsed.searchParams.get("type") === "recovery" ||
        parsed.searchParams.get("next") === "/reset-password";

      if (!isAuthCallback || !parsed.searchParams.get("code")) return;

      handledAuthUrlRef.current = url;
      setAuthErrorNotice("");
      setAuthStatusNotice("");

      if (!isOnline) {
        setAuthErrorNotice(
          isRecoveryFlow
            ? "Password reset is unavailable while offline."
            : "Authentication is unavailable while offline.",
        );
        return;
      }

      try {
        if (isRecoveryFlow) {
          const recovery = await completePasswordRecoveryFromUrl(url);
          setPasswordRecovery(recovery);
          return;
        }

        const response = await completeOAuthFromUrl(url);
        setAuthStatusNotice(response.message);
      } catch (error) {
        setAuthErrorNotice(
          error instanceof Error
            ? error.message
            : isRecoveryFlow
              ? "Password reset link is invalid or expired. Request a new link."
              : "Could not finish OAuth sign in.",
        );
      }
    }

    void Linking.getInitialURL().then(handleAuthCallbackUrl);
    const subscription = Linking.addEventListener("url", ({ url }) => {
      void handleAuthCallbackUrl(url);
    });

    return () => subscription.remove();
  }, [isOnline]);

  const loadDashboard = async (currentSession = session) => {
    if (!currentSession?.access_token) return;

    setDashboardError("");

    try {
      if (setupAccessTokenRef.current !== currentSession.access_token) {
        await ensureMobileAuthSetup(currentSession.access_token);
        setupAccessTokenRef.current = currentSession.access_token;
      }
      const data = await getMobileDashboard(currentSession.access_token);
      setDashboard(data);
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : "Unable to load dashboard.",
      );
    }
  };

  useEffect(() => {
    if (session) {
      void loadDashboard(session);
    } else {
      setupAccessTokenRef.current = null;
      setDashboard(null);
      setActiveTab("dashboard");
    }
  }, [session?.access_token]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshNonce((value) => value + 1);
    setRefreshing(false);
  };

  const openTrade = (symbol?: string) => {
    setChallengeTradeTarget(null);
    setTradeSymbol(symbol?.trim().toUpperCase() || null);
    setActiveTab("trade");
  };

  const openAccountHistory = () => {
    setPendingAccountHistoryScroll(true);
    setActiveTab("account");
  };

  if (booting || !mobileLaunchChecked) {
    return (
      <AppFrame>
        <View style={styles.centerScreen}>
          <ActivityIndicator color="#5EE9B4" />
        </View>
      </AppFrame>
    );
  }

  if (passwordRecovery) {
    return (
      <AppFrame>
        <RecoveredPasswordScreen
          email={passwordRecovery.email}
          isOnline={isOnline}
          message={passwordRecovery.message}
          onCancel={() => {
            setPasswordRecovery(null);
            void signOut();
          }}
          onComplete={(notice) => {
            setPasswordRecovery(null);
            setAuthStatusNotice(notice);
          }}
        />
      </AppFrame>
    );
  }

  if (!session && !mobileLaunchComplete) {
    return (
      <AppFrame>
        <MobileFirstLaunchFlow
          isOnline={isOnline}
          onComplete={() => setMobileLaunchComplete(true)}
        />
      </AppFrame>
    );
  }

  if (!session) {
    return (
      <AppFrame>
        <LoginScreen
          errorNotice={authErrorNotice}
          isOnline={isOnline}
          notice={authStatusNotice}
          onExploreWithoutAccount={guestModeEnabled ? async () => {
            if (!isOnline) {
              setAuthErrorNotice("Authentication is unavailable while offline.");
              return;
            }

            try {
              const guestSession = await signInAnonymously();
              await completeOnboarding(guestSession.access_token);
              if (!(await isMobileLaunchComplete())) {
                await markMobileLaunchComplete();
              }
              setAuthErrorNotice("");
            } catch (error) {
              setAuthErrorNotice(
                error instanceof Error ? error.message : "Unable to start guest mode.",
              );
            }
          } : undefined}
        />
      </AppFrame>
    );
  }

  return (
    <AppFrame>
      <SaveProgressModal
        isGuest={isGuest}
        isOnline={isOnline}
        isOpen={saveProgressOpen}
        onClose={() => setSaveProgressOpen(false)}
        onComplete={() => {
          setSaveProgressOpen(false);
          void loadDashboard();
        }}
        reason={saveProgressReason}
      />
      <View style={styles.nativeShell}>
        <ScrollView
          ref={shellScrollRef}
          contentContainerStyle={styles.screenContent}
          scrollEnabled={!isChartScrubbing}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor="#5EE9B4"
              onRefresh={onRefresh}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {isGuest ? (
            <GuestProgressBanner onPress={() => requestSaveProgress("Save your portfolio and trades.")} />
          ) : null}
          <Animated.View
            style={{
              opacity: pageTransition,
              transform: [
                {
                  translateX: pageTransition.interpolate({
                    inputRange: [0, 1],
                    outputRange: [24, 0],
                  }),
                },
              ],
            }}
          >
            {activeTab === "dashboard" ? (
              <DashboardScreen
                accessToken={session.access_token}
                dashboard={dashboard}
                email={session.user.email ?? "Guest trader"}
                error={dashboardError}
                isGuest={isGuest}
                isOnline={isOnline}
                onAccountChange={() => void loadDashboard()}
                onChartScrubActiveChange={setIsChartScrubbing}
                onNavigateTrade={openTrade}
                onOpenAccountHistory={openAccountHistory}
                onOpenSettings={() => {
                  setActiveTab("settings");
                }}
              />
            ) : null}
            {activeTab === "trade" ? (
              <TradeScreen
                accessToken={session.access_token}
                challengeTarget={challengeTradeTarget}
                isGuest={isGuest}
                onClearChallenge={() => setChallengeTradeTarget(null)}
                dashboard={dashboard}
                initialSymbol={tradeSymbol}
                isOnline={isOnline}
                onGuestTradeComplete={() => {
                  void (async () => {
                    if (!(await hasShownGuestTradePrompt())) {
                      await markGuestTradePromptShown();
                      requestSaveProgress("Nice trade. Create a free account to keep your progress.");
                    }
                  })();
                }}
                onInitialSymbolHandled={() => setTradeSymbol(null)}
                onAccountChange={() => void loadDashboard()}
                onChartScrubActiveChange={setIsChartScrubbing}
                onRequestSaveProgress={requestSaveProgress}
              />
            ) : null}
            {activeTab === "challenges" ? (
              <ChallengesScreen
                accessToken={session.access_token}
                initialSlug={challengeSlug}
                isGuest={isGuest}
                isOnline={isOnline}
                onInitialSlugHandled={() => setChallengeSlug(null)}
                onRequestSaveProgress={requestSaveProgress}
                onTradeChallenge={(snapshot, symbol) => {
                  setChallengeTradeTarget(snapshot);
                  setTradeSymbol(symbol?.trim().toUpperCase() || null);
                  setActiveTab("trade");
                }}
                refreshNonce={refreshNonce}
              />
            ) : null}
            {activeTab === "account" ? (
              <AccountScreen
                accessToken={session.access_token}
                isGuest={isGuest}
                isOnline={isOnline}
                onChartScrubActiveChange={setIsChartScrubbing}
                onHistoryLayout={(y) => {
                  if (!pendingAccountHistoryScroll) return;
                  setPendingAccountHistoryScroll(false);
                  requestAnimationFrame(() => {
                    shellScrollRef.current?.scrollTo({
                      animated: true,
                      y: Math.max(0, y - 18),
                    });
                  });
                }}
                onOpenTrade={openTrade}
                onRequestSaveProgress={requestSaveProgress}
                refreshNonce={refreshNonce}
              />
            ) : null}
            {activeTab === "settings" ? (
              <SettingsScreen
                accessToken={session.access_token}
                email={session.user.email ?? ""}
                isGuest={isGuest}
                isOnline={isOnline}
                onRequestSaveProgress={requestSaveProgress}
              />
            ) : null}
          </Animated.View>
        </ScrollView>
        <NativeTabBar activeTab={activeTab} onChange={setActiveTab} />
      </View>
    </AppFrame>
  );
}

function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top"]} style={styles.root}>
        <StatusBar style="light" />
        {children}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function NativeTopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <View style={styles.nativeTopBar}>
      <View style={styles.nativeBrandLockup}>
        <Image
          resizeMode="contain"
          source={require("../assets/logo.png")}
          style={styles.nativeBrandLogoWide}
        />
      </View>
      <Pressable onPress={onOpenSettings} style={styles.nativeSettingsButton}>
        <PixelIcon path="/icons/stockzeo-pixel/sidebar-settings.png" size={22} />
      </Pressable>
    </View>
  );
}

function LoginScreen({
  errorNotice = "",
  isOnline,
  notice = "",
  onExploreWithoutAccount,
}: {
  errorNotice?: string;
  isOnline: boolean;
  notice?: string;
  onExploreWithoutAccount?: () => void | Promise<void>;
}) {
  const [mode, setMode] = useState<"login" | "reset" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState("");
  const [message, setMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (notice) setStatusMessage(notice);
  }, [notice]);

  useEffect(() => {
    if (errorNotice) setMessage(errorNotice);
  }, [errorNotice]);

  const passwordRequirements = [
    { label: "At least 10 characters", met: password.length >= 10 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /[0-9]/.test(password) },
    { label: "One symbol", met: /[^A-Za-z0-9]/.test(password) },
  ];
  const isSignupPasswordReady = passwordRequirements.every((requirement) => requirement.met);
  const signupAge = Number(age);
  const isSignupAgeReady =
    Number.isInteger(signupAge) && signupAge >= 13 && signupAge <= 120;
  const canSubmit =
    isOnline &&
    !submitting &&
    email.trim() &&
    (mode === "reset" ||
      (mode === "login" && password.trim()) ||
      (mode === "signup" &&
        firstName.trim() &&
        lastName.trim() &&
        isSignupAgeReady &&
        isSignupPasswordReady));

  async function submit() {
    if (!canSubmit) return;

    if (!isOnline) {
      setMessage("Authentication is unavailable while offline.");
      return;
    }

    setSubmitting(true);
    setMessage("");
    setStatusMessage("");

    try {
      if (mode === "login") {
        await signIn(email, password);
        return;
      }

      if (mode === "signup") {
        const response = await signUp({
          age,
          email,
          firstName,
          lastName,
          password,
        });
        setStatusMessage(response.message);
        return;
      }

      const response = await sendPasswordResetEmail(email);
      setStatusMessage(response.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to continue.");
    } finally {
      setSubmitting(false);
    }
  }

  async function runOAuth(provider: "apple" | "google") {
    if (!isOnline) {
      setMessage("Authentication is unavailable while offline.");
      return;
    }

    setSubmitting(true);
    setMessage("");
    setStatusMessage("");

    try {
      const { redirectUrl, url } = await startOAuth(provider);
      const result = await openAuthUrl(url, redirectUrl);

      if (result.type !== "success" || !result.url) {
        setStatusMessage(
          result.type === "opened"
            ? "Complete the provider prompt to finish signing in."
            : "OAuth sign in was cancelled.",
        );
        return;
      }

      const response = await completeOAuthFromUrl(result.url);
      setStatusMessage(response.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start OAuth sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  const title =
    mode === "signup"
      ? "Create account"
      : mode === "reset"
        ? "Reset password"
        : "Welcome back";
  const copy =
    mode === "signup"
      ? "Create your paper-trading account with the same profile fields as the website."
      : mode === "reset"
        ? "Enter your account email and follow the secure link sent to your inbox."
        : "Use your StockZeo credentials.";
  const openWebsitePath = (path: string) => {
    void openExternalUrl(`${stockzeoApiUrl}${path}`);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.loginScreen}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.loginHero}>
        <Text style={styles.brand}>StockZeo</Text>
        <View style={styles.publicLinkRow}>
          <Pressable onPress={() => openWebsitePath("/about")}>
            <Text style={styles.publicLinkText}>About</Text>
          </Pressable>
          <Pressable onPress={() => openWebsitePath("/support")}>
            <Text style={styles.publicLinkText}>Support</Text>
          </Pressable>
          <Pressable onPress={() => openWebsitePath("/support/trust/privacy-policy")}>
            <Text style={styles.publicLinkText}>Privacy</Text>
          </Pressable>
        </View>
        <Text style={styles.loginTitle}>
          Paper trading made <Text style={styles.mintText}>competitive.</Text>
        </Text>
        <Text style={styles.loginCopy}>
          Sign in to your StockZeo account and continue from the same portfolio,
          trades, and challenges.
        </Text>
        {__DEV__ ? (
          <Text style={styles.apiEndpointText}>Data endpoint: {stockzeoApiUrl}</Text>
        ) : null}
      </View>

      <View style={styles.loginCard}>
        <View style={styles.authModeGrid}>
          <Pressable
            onPress={() => setMode("login")}
            style={[styles.authModeButton, mode === "login" ? styles.authModeActive : null]}
          >
            <Text
              style={[
                styles.authModeText,
                mode === "login" ? styles.authModeTextActive : null,
              ]}
            >
              Login
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode("signup")}
            style={[
              styles.authModeButton,
              mode === "signup" ? styles.authModeActive : null,
            ]}
          >
            <Text
              style={[
                styles.authModeText,
                mode === "signup" ? styles.authModeTextActive : null,
              ]}
            >
              Create account
            </Text>
          </Pressable>
        </View>

        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardCopy}>{copy}</Text>
        {!isOnline ? (
          <Text style={styles.errorText}>Authentication is unavailable while offline.</Text>
        ) : null}

        {mode !== "reset" ? (
          <>
            <View style={styles.providerGrid}>
              <Pressable
                disabled={submitting || !isOnline}
                onPress={() => void runOAuth("google")}
                style={[styles.providerButton, !isOnline ? styles.disabled : null]}
              >
                <Text style={styles.providerText}>Google</Text>
              </Pressable>
              {appleAuthEnabled ? (
                <Pressable
                  disabled={submitting || !isOnline}
                  onPress={() => void runOAuth("apple")}
                  style={[styles.providerButton, !isOnline ? styles.disabled : null]}
                >
                  <Text style={styles.providerText}>Apple</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.authDivider}>
              <View style={styles.authDividerLine} />
              <Text style={styles.authDividerText}>or email</Text>
              <View style={styles.authDividerLine} />
            </View>
          </>
        ) : null}

        {mode === "signup" ? (
          <View style={styles.webMetricGrid}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>First name</Text>
              <TextInput
                autoComplete="given-name"
                onChangeText={setFirstName}
                placeholder="First name"
                placeholderTextColor="#667085"
                style={styles.input}
                textContentType="givenName"
                value={firstName}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Last name</Text>
              <TextInput
                autoComplete="family-name"
                onChangeText={setLastName}
                placeholder="Last name"
                placeholderTextColor="#667085"
                style={styles.input}
                textContentType="familyName"
                value={lastName}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Email</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor="#667085"
            style={styles.input}
            textContentType="username"
            value={email}
          />
        </View>

        {mode !== "reset" ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Password</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete={mode === "signup" ? "new-password" : "password"}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor="#667085"
              secureTextEntry
              style={styles.input}
              textContentType={mode === "signup" ? "newPassword" : "password"}
              value={password}
            />
          </View>
        ) : null}

        {mode === "signup" ? (
          <>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Age</Text>
              <TextInput
                keyboardType="number-pad"
                onChangeText={setAge}
                placeholder="Age"
                placeholderTextColor="#667085"
                style={styles.input}
                value={age}
              />
              <Text style={styles.modalHelp}>You must be between 13 and 120.</Text>
            </View>
            <View style={styles.passwordChecklist}>
              {passwordRequirements.map((requirement) => (
                <View key={requirement.label} style={styles.passwordRequirement}>
                  <Text
                    style={[
                      styles.passwordMark,
                      requirement.met ? styles.passwordMarkMet : null,
                    ]}
                  >
                    {requirement.met ? "OK" : "-"}
                  </Text>
                  <Text style={styles.passwordRequirementText}>{requirement.label}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {message ? <Text style={styles.errorText}>{message}</Text> : null}
        {statusMessage ? <Text style={styles.successText}>{statusMessage}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={!canSubmit}
          onPress={submit}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && canSubmit ? styles.pressed : null,
            !canSubmit ? styles.disabled : null,
          ]}
        >
          {submitting ? (
            <ActivityIndicator color="#07101F" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {mode === "signup"
                ? "Create account"
                : mode === "reset"
                  ? "Email reset link"
                  : "Sign in to StockZeo"}
            </Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            setMode(mode === "reset" ? "login" : "reset");
            setMessage("");
            setStatusMessage("");
          }}
        >
          <Text style={styles.authFooterLink}>
            {mode === "reset" ? "Back to sign in" : "Forgot password?"}
          </Text>
        </Pressable>

        {onExploreWithoutAccount && mode !== "reset" ? (
          <Pressable
            disabled={submitting || !isOnline}
            onPress={() => void onExploreWithoutAccount()}
            style={[styles.secondaryButton, !isOnline ? styles.disabled : null]}
          >
            <Text style={styles.secondaryButtonText}>Explore without an account</Text>
          </Pressable>
        ) : null}

        <View style={styles.authLegalRow}>
          <Text style={styles.authLegalText}>By continuing, you agree to the </Text>
          <Pressable onPress={() => openWebsitePath("/support/trust/terms-of-use")}>
            <Text style={styles.authLegalLink}>Terms</Text>
          </Pressable>
          <Text style={styles.authLegalText}> and </Text>
          <Pressable onPress={() => openWebsitePath("/support/trust/privacy-policy")}>
            <Text style={styles.authLegalLink}>Privacy Policy</Text>
          </Pressable>
          <Text style={styles.authLegalText}>.</Text>
        </View>
      </View>
    </ScrollView>
  );
}

function RecoveredPasswordScreen({
  email,
  isOnline,
  message,
  onCancel,
  onComplete,
}: {
  email: string;
  isOnline: boolean;
  message: string;
  onCancel: () => void;
  onComplete: (notice: string) => void;
}) {
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const passwordRequirements = [
    { label: "At least 10 characters", met: password.length >= 10 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /[0-9]/.test(password) },
    { label: "One symbol", met: /[^A-Za-z0-9]/.test(password) },
    {
      label: "Passwords match",
      met: Boolean(password) && password === confirmPassword,
    },
  ];
  const canSubmit =
    isOnline && !submitting && passwordRequirements.every((requirement) => requirement.met);

  async function submit() {
    if (!canSubmit) return;

    setError("");
    setSubmitting(true);

    try {
      const response = await updateRecoveredPassword(password);
      onComplete(response.message);
    } catch (updateError) {
      setError(
        updateError instanceof Error ? updateError.message : "Unable to update password.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.loginScreen}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.loginHero}>
        <Text style={styles.brand}>StockZeo</Text>
        <Text style={styles.loginTitle}>
          Create a new <Text style={styles.mintText}>password.</Text>
        </Text>
        <Text style={styles.loginCopy}>
          This recovery session was verified by Supabase. Set a new password to
          secure the account, then sign in again.
        </Text>
      </View>

      <View style={styles.loginCard}>
        <Text style={styles.cardTitle}>Reset password</Text>
        <Text style={styles.cardCopy}>{message}</Text>
        {email ? (
          <Text style={styles.authDividerText}>Resetting password for {email}.</Text>
        ) : null}
        {!isOnline ? (
          <Text style={styles.errorText}>Password reset is unavailable while offline.</Text>
        ) : null}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>New password</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="new-password"
            onChangeText={setPassword}
            placeholder="New password"
            placeholderTextColor="#667085"
            secureTextEntry
            style={styles.input}
            textContentType="newPassword"
            value={password}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Confirm password</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="new-password"
            onChangeText={setConfirmPassword}
            placeholder="Confirm new password"
            placeholderTextColor="#667085"
            secureTextEntry
            style={styles.input}
            textContentType="newPassword"
            value={confirmPassword}
          />
        </View>

        <View style={styles.passwordChecklist}>
          {passwordRequirements.map((requirement) => (
            <View key={requirement.label} style={styles.passwordRequirement}>
              <Text
                style={[
                  styles.passwordMark,
                  requirement.met ? styles.passwordMarkMet : null,
                ]}
              >
                {requirement.met ? "OK" : "-"}
              </Text>
              <Text style={styles.passwordRequirementText}>{requirement.label}</Text>
            </View>
          ))}
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={!canSubmit}
          onPress={submit}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && canSubmit ? styles.pressed : null,
            !canSubmit ? styles.disabled : null,
          ]}
        >
          {submitting ? (
            <ActivityIndicator color="#07101F" />
          ) : (
            <Text style={styles.primaryButtonText}>Set new password</Text>
          )}
        </Pressable>

        <Pressable disabled={submitting} onPress={onCancel}>
          <Text style={styles.authFooterLink}>Back to sign in</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function DashboardScreen({
  accessToken,
  dashboard,
  email,
  error,
  isGuest = false,
  isOnline,
  onAccountChange,
  onChartScrubActiveChange,
  onNavigateTrade,
  onOpenAccountHistory,
  onOpenSettings,
}: {
  accessToken: string;
  dashboard: MobileDashboard | null;
  email: string;
  error: string;
  isGuest?: boolean;
  isOnline: boolean;
  onAccountChange: () => void;
  onChartScrubActiveChange: (active: boolean) => void;
  onNavigateTrade: (symbol?: string) => void;
  onOpenAccountHistory: () => void;
  onOpenSettings: () => void;
}) {
  const portfolio = dashboard?.account.portfolio;
  const holdings = dashboard?.account.holdings ?? [];
  const trades = dashboard?.account.trades ?? [];
  const cash = Number(portfolio?.cash_balance ?? 0);
  const securitiesBalance = holdings.reduce(
    (total, holding) =>
      total + Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
    0,
  );
  const accountBalance = cash + securitiesBalance;
  const dailyChange = Number(portfolio?.daily_change_amount ?? 0);
  const dailyChangePercent = Number(portfolio?.daily_change_percent ?? 0);
  const firstName =
    dashboard?.profile?.["First Name"]?.trim() || email.split("@")[0] || "";
  const [actionMessage, setActionMessage] = useState("");
  const [cashOutHolding, setCashOutHolding] =
    useState<MobileDashboard["account"]["holdings"][number] | null>(null);
  const [isAddCashOpen, setIsAddCashOpen] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [dashboardPerformancePoints, setDashboardPerformancePoints] = useState<ChartPoint[]>([]);
  const [dashboardPerformanceError, setDashboardPerformanceError] = useState("");
  const [dashboardPerformanceLoading, setDashboardPerformanceLoading] = useState(true);
  const [selectedRange, setSelectedRange] = useState<DashboardRange>("1d");
  const [customFrom, setCustomFrom] = useState(() => {
    const date = new Date();
    date.setMonth(date.getMonth() - 1);
    return formatDateInput(date);
  });
  const [customTo, setCustomTo] = useState(() => formatDateInput(new Date()));
  const fallbackPerformancePoints = getDashboardHistoryFallback(
    dashboard?.history ?? [],
    accountBalance,
    selectedRange,
    customFrom,
    customTo,
  );
  const visibleDashboardPerformancePoints = dashboardPerformancePoints.length
    ? dashboardPerformancePoints
    : holdings.length
      ? []
      : fallbackPerformancePoints;
  const showOnboarding =
    !isGuest && dashboard?.profile?.has_completed_onboarding === false;
  useEffect(() => {
    if (showOnboarding) {
      setIsOnboardingOpen(true);
    }
  }, [showOnboarding]);

  useEffect(() => {
    let cancelled = false;

    setDashboardPerformancePoints([]);
    setDashboardPerformanceError("");
    setDashboardPerformanceLoading(true);
    getMobileDashboardPerformance(accessToken, selectedRange)
      .then((payload) => {
        if (cancelled) return;
        setDashboardPerformancePoints(
          normalizeChartPoints(
            payload.points,
            (point) => point.timestamp,
            (point) => point.total_value,
          ),
        );
        setDashboardPerformanceLoading(false);
      })
      .catch(async (performanceError) => {
        try {
          const fallback = await buildMobileMarketPerformanceFallback(
            holdings,
            trades,
            selectedRange,
          );
          if (!cancelled) {
            setDashboardPerformancePoints(fallback);
            setDashboardPerformanceError(fallback.length ? "" : "No market performance is available.");
          }
        } catch {
          if (!cancelled) {
            setDashboardPerformancePoints([]);
            setDashboardPerformanceError(
              performanceError instanceof Error
                ? performanceError.message
                : "Unable to load market performance.",
            );
          }
        } finally {
          if (!cancelled) setDashboardPerformanceLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, dashboard, selectedRange]);

  if (error) {
    return <Notice title="Unable to load account" body={error} />;
  }

  if (!dashboard) {
    return (
      <View style={styles.centerPanel}>
        <ActivityIndicator color="#5EE9B4" />
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <NativeTopBar onOpenSettings={onOpenSettings} />
      <View style={styles.webHeader}>
        <Text style={styles.webGreeting}>
          {getGreeting()}
          {firstName ? `, ${firstName}` : ""}
        </Text>
      </View>

      <OnboardingFlowModal
        accessToken={accessToken}
        canSkip={false}
        initialOpen={isOnboardingOpen}
        isOnline={isOnline}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={() => {
          setActionMessage("Welcome tour completed.");
          onAccountChange();
        }}
      />

      <View style={styles.webSection}>
        <MobileChart
          compact
          data={visibleDashboardPerformancePoints}
          onScrubActiveChange={onChartScrubActiveChange}
          positive
          range={toMobileChartRange(selectedRange)}
          websiteScale
        />
        {holdings.length && dashboardPerformanceLoading ? (
          <Text style={styles.chartStatusText}>Loading market performance...</Text>
        ) : null}
        {holdings.length && dashboardPerformanceError ? (
          <Text style={styles.chartStatusText}>{dashboardPerformanceError}</Text>
        ) : null}
        {selectedRange === "custom" ? (
          <View style={styles.customDateGrid}>
            <View style={styles.fieldGroup}>
              <Text style={styles.webMetricLabel}>From</Text>
              <TextInput
                onChangeText={setCustomFrom}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8D99AD"
                style={styles.input}
                value={customFrom}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.webMetricLabel}>To</Text>
              <TextInput
                onChangeText={setCustomTo}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8D99AD"
                style={styles.input}
                value={customTo}
              />
            </View>
          </View>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.dashboardRangeRail}>
            {dashboardRanges.map((range) => (
              <Pressable
                key={range.value}
                onPress={() => setSelectedRange(range.value)}
                style={[
                  styles.chartRangeSegment,
                  selectedRange === range.value ? styles.activeChartRangeSegment : null,
                ]}
              >
                <Text
                  style={[
                    styles.chartRangeText,
                    selectedRange === range.value ? styles.activeChartRangeText : null,
                  ]}
                >
                  {range.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>

      <View style={styles.webSection}>
        <View style={styles.balanceHeader}>
          <View style={styles.balanceCopy}>
            <Text style={styles.webTitle}>Securities Balance</Text>
            <Text style={styles.securitiesValue}>
              {formatCurrency(securitiesBalance)}
            </Text>
          </View>
          <View
            style={[
              styles.changeBadge,
              dailyChange >= 0 ? styles.gainBadge : styles.lossBadge,
            ]}
          >
            <PixelIcon
              path={
                dailyChange >= 0
                  ? "/icons/stockzeo-pixel/context-gain.png"
                  : "/icons/stockzeo-pixel/context-loss.png"
              }
              size={32}
            />
            <Text
              style={[
                styles.changeText,
                dailyChange >= 0 ? styles.positive : styles.negative,
              ]}
            >
              {dailyChange >= 0 ? "+" : ""}
              {formatCurrency(dailyChange)} {formatPercent(dailyChangePercent)}
            </Text>
          </View>
        </View>
        <View style={styles.webMetricGrid}>
          <WebMetric label="Cash" value={formatCurrency(cash)} />
          <WebMetric label="Total account" value={formatCurrency(accountBalance)} />
        </View>
      </View>

      <View style={styles.webSection}>
        <Text style={styles.webTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          <ActionTile
            icon="/icons/stockzeo-pixel/action-add-cash.png"
            label="Add Virtual Cash"
            onPress={() => setIsAddCashOpen(true)}
          />
          <ActionTile
            icon="/icons/stockzeo-pixel/action-trade.png"
            label="Trade"
            onPress={() => onNavigateTrade()}
          />
          <ActionTile
            icon="/icons/stockzeo-pixel/action-withdraw.png"
            label="Sell Holdings"
            onPress={() => setIsWithdrawOpen(true)}
          />
          <ActionTile
            icon="/icons/stockzeo-pixel/action-history.png"
            label="History"
            onPress={onOpenAccountHistory}
          />
        </View>
        {actionMessage ? <Text style={styles.messageText}>{actionMessage}</Text> : null}
      </View>

      <AddCashModal
        accessToken={accessToken}
        isOnline={isOnline}
        isOpen={isAddCashOpen}
        onClose={() => setIsAddCashOpen(false)}
        onComplete={() => {
          setActionMessage("Virtual cash added.");
          onAccountChange();
        }}
      />

      <PlainSection title="Holdings preview" meta={`${holdings.length} total`}>
        {holdings.length ? (
          holdings.slice(0, 4).map((holding) => {
            const symbol = holding.symbol?.toUpperCase() || "??";

            return (
              <View key={holding.id ?? symbol} style={styles.dashboardHoldingRow}>
                <Pressable
                  onPress={() => onNavigateTrade(symbol)}
                  style={styles.dashboardHoldingMain}
                >
                  <WebListRow
                    detail={holding.company_name || "No company name"}
                    label={symbol}
                    value={formatCurrency(
                      Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
                    )}
                  />
                </Pressable>
                <Pressable
                  onPress={() => setCashOutHolding(holding)}
                  style={styles.cashOutMutedPill}
                >
                  <Text style={styles.cashOutMutedText}>Sell</Text>
                </Pressable>
              </View>
            );
          })
        ) : (
          <EmptyState text="Bought stocks will appear here." />
        )}
      </PlainSection>

      <CashOutModal
        accessToken={accessToken}
        holding={cashOutHolding}
        isOnline={isOnline}
        onClose={() => setCashOutHolding(null)}
        onComplete={() => {
          setActionMessage(`Sold ${cashOutHolding?.symbol ?? "position"}.`);
          setCashOutHolding(null);
          onAccountChange();
        }}
      />

      <WithdrawModal
        accessToken={accessToken}
        holdings={holdings}
        isOnline={isOnline}
        isOpen={isWithdrawOpen}
        onClose={() => setIsWithdrawOpen(false)}
        onComplete={(symbol) => {
          setActionMessage(`Sold ${symbol}.`);
          setIsWithdrawOpen(false);
          onAccountChange();
        }}
      />

      <PlainSection title="Recent activity" meta="Latest trades">
        {trades.length ? (
          trades.slice(0, 4).map((trade) => (
            <Pressable
              key={trade.id}
              onPress={() => onNavigateTrade(trade.symbol)}
            >
              <WebListRow
                detail={`At ${formatCurrency(trade.price)}`}
                label={`${trade.side === "sell" ? "Sold" : "Bought"} ${Number(
                  trade.quantity,
                )} ${trade.symbol}`}
                value={`${trade.side === "sell" ? "+" : "-"}${formatCurrency(
                  trade.total_amount,
                )}`}
              />
            </Pressable>
          ))
        ) : (
          <EmptyState text="Trades will appear after your first order." />
        )}
      </PlainSection>

      <DashboardCollectiblesRail
        achievements={dashboard.achievements ?? []}
        userAchievements={dashboard.userAchievements ?? []}
      />
    </View>
  );
}

function TradeScreen({
  accessToken,
  challengeTarget,
  dashboard,
  initialSymbol,
  isGuest = false,
  isOnline,
  onClearChallenge,
  onGuestTradeComplete,
  onInitialSymbolHandled,
  onAccountChange,
  onChartScrubActiveChange,
  onRequestSaveProgress,
}: {
  accessToken: string;
  challengeTarget: ChallengeSnapshot | null;
  dashboard: MobileDashboard | null;
  initialSymbol: string | null;
  isGuest?: boolean;
  isOnline: boolean;
  onClearChallenge: () => void;
  onGuestTradeComplete?: () => void;
  onInitialSymbolHandled: () => void;
  onAccountChange: () => void;
  onChartScrubActiveChange: (active: boolean) => void;
  onRequestSaveProgress?: (reason: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MarketSearchResult[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [detail, setDetail] = useState<StockDetail | null>(null);
  const [trending, setTrending] = useState<TrendingStock[]>([]);
  const [spotlight, setSpotlight] = useState<TrendingStock[]>([]);
  const [stockRails, setStockRails] = useState<Record<string, TrendingStock[]>>({});
  const [marketNews, setMarketNews] = useState<MarketNewsItem[]>([]);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [orderMode, setOrderMode] = useState<"dollars" | "shares">("dollars");
  const [range, setRange] = useState<StockRange>("6m");
  const [scrubbedStockPoint, setScrubbedStockPoint] = useState<ChartPoint | null>(null);
  const [customFrom, setCustomFrom] = useState(() => {
    const date = new Date();
    date.setMonth(date.getMonth() - 6);
    return formatDateInput(date);
  });
  const [customTo, setCustomTo] = useState(() => formatDateInput(new Date()));
  const [amount, setAmount] = useState("100");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const clientOrderIdRef = useRef(createClientRequestId("trade"));
  const [cashOutHolding, setCashOutHolding] =
    useState<MobileDashboard["account"]["holdings"][number] | null>(null);

  useEffect(() => {
    clientOrderIdRef.current = createClientRequestId(
      challengeTarget?.challenge?.slug ? "challenge-trade" : "trade",
    );
  }, [amount, challengeTarget?.challenge?.slug, orderMode, selectedSymbol, side]);

  useEffect(() => {
    getTrendingStocks()
      .then((payload) => {
        setTrending(payload.stocks);
        setSpotlight(payload.spotlight);
        setStockRails(payload.rails);
      })
      .catch(() => {
        setTrending([]);
        setSpotlight([]);
        setStockRails({});
      });
    getMarketNews()
      .then((payload) => setMarketNews(Array.isArray(payload) ? payload : []))
      .catch(() => setMarketNews([]));
  }, []);

  useEffect(() => {
    const normalizedSymbol = initialSymbol?.trim().toUpperCase();

    if (!normalizedSymbol || normalizedSymbol === selectedSymbol) {
      return;
    }

    setSelectedSymbol(normalizedSymbol);
    setQuery("");
    setResults([]);
    onInitialSymbolHandled();
  }, [initialSymbol, onInitialSymbolHandled, selectedSymbol]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    const timeout = setTimeout(() => {
      searchStocks(query)
        .then((nextResults) => setResults(nextResults.slice(0, 7)))
        .catch(() => setResults([]));
    }, 250);

    return () => clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    if (!selectedSymbol) {
      setDetail(null);
      return;
    }

    getStockDetail(selectedSymbol, range, { from: customFrom, to: customTo })
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [customFrom, customTo, range, selectedSymbol]);

  async function submitTrade() {
    const numericAmount = Number(amount);

    if (!isOnline) {
      setMessage("Trading is unavailable while offline.");
      return;
    }

    if (!selectedSymbol || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setMessage("Enter an order amount greater than 0.");
      return;
    }

    if (isGuest && challengeTarget?.challenge?.slug) {
      onRequestSaveProgress?.(GUEST_ACCOUNT_REQUIRED_MESSAGE);
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      if (challengeTarget?.challenge?.slug) {
        const response = await executeChallengeTrade({
          accessToken,
          clientOrderId: clientOrderIdRef.current,
          dollarAmount: orderMode === "dollars" ? numericAmount : undefined,
          orderMode,
          quantity: orderMode === "shares" ? numericAmount : undefined,
          side,
          slug: challengeTarget.challenge.slug,
          symbol: selectedSymbol,
        });
        setMessage(formatExecutionReceipt(response.execution));
      } else {
        const response = await executeTrade({
          accessToken,
          clientOrderId: clientOrderIdRef.current,
          dollarAmount: orderMode === "dollars" ? numericAmount : undefined,
          orderMode,
          quantity: orderMode === "shares" ? numericAmount : undefined,
          side,
          symbol: selectedSymbol,
        });
        setMessage(formatExecutionReceipt(response.execution));
        clientOrderIdRef.current = createClientRequestId("trade");
        onAccountChange();
        if (isGuest) {
          onGuestTradeComplete?.();
        }
        return;
      }
      clientOrderIdRef.current = createClientRequestId("challenge-trade");
      onAccountChange();
      if (isGuest && !challengeTarget?.challenge?.slug) {
        onGuestTradeComplete?.();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Trade failed.");
    } finally {
      setBusy(false);
    }
  }

  const quote = detail?.quote;
  const stockChartPoints = normalizeChartPoints(
    detail?.candles ?? [],
    (candle) => candle.time * 1000,
    (candle) => candle.close,
  );
  const stockLatestPoint = stockChartPoints[stockChartPoints.length - 1];
  const stockFirstPoint = stockChartPoints[0];
  const displayedStockValue =
    scrubbedStockPoint?.value ?? quote?.currentPrice ?? stockLatestPoint?.value ?? 0;
  const displayedStockChange =
    scrubbedStockPoint && stockFirstPoint
      ? scrubbedStockPoint.value - stockFirstPoint.value
      : Number(quote?.change ?? 0);
  const displayedStockChangePercent =
    scrubbedStockPoint && stockFirstPoint?.value
      ? (displayedStockChange / stockFirstPoint.value) * 100
      : Number(quote?.changePercent ?? 0);
  const accountCash = challengeTarget?.account?.cash_balance ?? dashboard?.account.portfolio?.cash_balance;
  const accountTotal = challengeTarget?.account?.total_value ?? dashboard?.account.portfolio?.total_value;
  const challengePosition = challengeTarget?.holdings.find(
    (holding) => holding.symbol?.toUpperCase() === selectedSymbol?.toUpperCase(),
  );
  const standardPosition = dashboard?.account.holdings.find(
    (holding) => holding.symbol.toUpperCase() === selectedSymbol?.toUpperCase(),
  );
  const position = challengeTarget ? challengePosition : standardPosition;
  const positionQuantity = Number(position?.quantity ?? 0);
  const positionPrice = Number(
    "current_price" in (position ?? {}) ? position?.current_price ?? 0 : 0,
  );
  const positionValue = positionQuantity * positionPrice;
  const estimatedTotal = orderMode === "dollars" ? Number(amount || 0) : Number(amount || 0) * Number(quote?.currentPrice ?? 0);
  const estimatedShares =
    orderMode === "dollars" && Number(quote?.currentPrice ?? 0) > 0
      ? Number(amount || 0) / Number(quote?.currentPrice ?? 1)
      : Number(amount || 0);
  if (!selectedSymbol) {
    return (
      <View style={styles.stack}>
        <View style={styles.webSection}>
          <Text style={styles.tradePageTitle}>Trade stocks</Text>
          {challengeTarget?.challenge ? (
            <View style={styles.challengeModeBanner}>
              <View style={styles.rowMain}>
                <Text style={styles.rowLabel}>Challenge mode</Text>
                <Text style={styles.rowDetail}>
                  Trading with {challengeTarget.challenge.title || "challenge"} bankroll.
                </Text>
              </View>
              <Pressable onPress={onClearChallenge} style={styles.settingsActionButton}>
                <Text style={styles.settingsActionText}>Exit</Text>
              </Pressable>
            </View>
          ) : null}
          <View style={[styles.webSearch, styles.tradeSearch]}>
            <TextInput
              autoCapitalize="characters"
              onChangeText={setQuery}
              placeholder="Search stocks by ticker or company"
              placeholderTextColor="#8D99AD"
              style={styles.searchInput}
              value={query}
            />
          </View>
          {results.length ? (
            <View style={styles.searchResultsPanel}>
              {results.map((result) => (
                <Pressable
                  key={`${result.symbol}-${result.displaySymbol ?? ""}`}
                  onPress={() => {
                    setSelectedSymbol(result.symbol);
                    setQuery("");
                    setResults([]);
                  }}
                >
                  <WebListRow
                    detail={result.description || result.type || "Stock"}
                    label={result.displaySymbol || result.symbol}
                    value={result.type || "Open"}
                  />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.webSection}>
          <Text style={styles.webTitle}>Trending stocks</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalRail}
          >
            {(trending.length
              ? trending
              : [{ symbol: "NVDA" }, { symbol: "AAPL" }, { symbol: "MSFT" }, { symbol: "TSLA" }]
            )
              .slice(0, 8)
              .map((stock) => (
                <Pressable
                  key={`trend-${stock.symbol}`}
                  onPress={() => setSelectedSymbol(stock.symbol)}
                  style={styles.trendingCard}
                >
                  <View style={styles.trendingCardTop}>
                    <View style={styles.webLogo}>
                      <Text style={styles.webLogoText}>
                        {stock.symbol.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.changeText,
                        Number(stock.changePercent ?? 0) >= 0
                          ? styles.positive
                          : styles.negative,
                      ]}
                    >
                      {formatPercent(stock.changePercent)}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.trendingSymbol}>{stock.symbol}</Text>
                    <Text numberOfLines={1} style={styles.rowDetail}>
                      {stock.companyName || stock.name || stock.symbol}
                    </Text>
                  </View>
                  <Text style={styles.rowValue}>
                    {stock.price ? formatCurrency(stock.price) : "--"}
                  </Text>
                </Pressable>
              ))}
          </ScrollView>
        </View>

        <StockRail
          emptyText="Spotlight names are loading."
          meta="Fortune 500"
          onSelect={setSelectedSymbol}
          stocks={spotlight}
          title="Take a look at"
        />

        <View style={styles.webSection}>
          <View style={styles.plainSectionHeader}>
            <Text style={styles.webTitle}>Discover by sector</Text>
            <Text style={styles.plainMeta}>Curated rails</Text>
          </View>
          {Object.entries(stockRails).length ? (
            Object.entries(stockRails).map(([railName, stocks]) => (
              <StockRail
                compactTitle
                key={railName}
                onSelect={setSelectedSymbol}
                stocks={stocks}
                title={railName}
              />
            ))
          ) : (
            <EmptyState text="Sector rails are loading." />
          )}
        </View>

        <PlainSection title="Latest market news" meta="Market">
          {marketNews.length ? (
            marketNews.slice(0, 5).map((item, index) => (
              <Pressable
                key={`${item.headline ?? "news"}-${index}`}
                onPress={() => {
                  if (item.url) void openExternalUrl(item.url);
                }}
              >
                <WebListRow
                  detail={item.source || item.summary || "Market news"}
                  label={item.headline || "Market update"}
                  value={item.url ? "Open" : ""}
                />
              </Pressable>
            ))
          ) : (
            <EmptyState text="Market news will appear here when available." />
          )}
        </PlainSection>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {challengeTarget?.challenge ? (
        <View style={styles.challengeModeBanner}>
          <View style={styles.rowMain}>
            <Text style={styles.rowLabel}>Challenge mode</Text>
            <Text style={styles.rowDetail}>
              Trading with {challengeTarget.challenge.title || "challenge"} bankroll.
            </Text>
          </View>
          <Pressable onPress={onClearChallenge} style={styles.settingsActionButton}>
            <Text style={styles.settingsActionText}>Exit</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.webSection}>
        <View style={styles.tradeBackRow}>
          <Pressable onPress={() => setSelectedSymbol(null)} style={styles.iosBackButton}>
            <Text style={styles.iosBackText}>{"<"} Trade</Text>
          </Pressable>
          {challengeTarget?.challenge ? (
            <Pressable onPress={onClearChallenge} style={styles.backLink}>
              <Text style={styles.backLinkText}>Exit challenge mode</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.stockHeaderGroup}>
          <Text style={styles.tradePageTitle}>{selectedSymbol}</Text>
          <Text style={styles.stockCompanyName}>{detail?.profile.name || "Loading company"}</Text>
        </View>
        <Text style={styles.securitiesValue}>{formatCurrency(displayedStockValue)}</Text>
        <Text
          style={[
            styles.changeText,
            displayedStockChange >= 0 ? styles.positive : styles.negative,
          ]}
        >
          {displayedStockChange >= 0 ? "+" : ""}
          {formatCurrency(displayedStockChange)} {formatPercent(displayedStockChangePercent)}
        </Text>
      </View>

      <View style={styles.webSection}>
        <MobileChart
          data={stockChartPoints}
          onScrubActiveChange={onChartScrubActiveChange}
          onScrub={setScrubbedStockPoint}
          onScrubEnd={() => setScrubbedStockPoint(null)}
          range={toMobileChartRange(range)}
        />
        <ScrollView
          contentContainerStyle={styles.stockRangeRailContent}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.stockRangeRail}
        >
          {stockRanges.map((nextRange) => (
            <Pressable
              key={nextRange.value}
              onPress={() => setRange(nextRange.value)}
              style={[
                styles.chartRangeSegment,
                range === nextRange.value ? styles.activeChartRangeSegment : null,
              ]}
            >
              <Text
                style={[
                  styles.chartRangeText,
                  range === nextRange.value ? styles.activeChartRangeText : null,
                ]}
              >
                {nextRange.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        {range === "custom" ? (
          <View style={styles.customDateGrid}>
            <View style={styles.fieldGroup}>
              <Text style={styles.webMetricLabel}>From</Text>
              <TextInput
                onChangeText={setCustomFrom}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8D99AD"
                style={styles.input}
                value={customFrom}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.webMetricLabel}>To</Text>
              <TextInput
                onChangeText={setCustomTo}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8D99AD"
                style={styles.input}
                value={customTo}
              />
            </View>
          </View>
        ) : null}
        <View style={styles.webMetricGrid}>
          <WebMetric label="Open" value={formatCurrency(quote?.openPrice)} />
          <WebMetric label="Previous close" value={formatCurrency(quote?.previousClose)} />
        </View>
        <View style={styles.webMetricGrid}>
          <WebMetric label="Day high" value={formatCurrency(quote?.highPrice)} />
          <WebMetric label="Day low" value={formatCurrency(quote?.lowPrice)} />
        </View>
      </View>

      <View style={styles.webSection}>
        <Text style={styles.webTitle}>Order ticket</Text>
        <View style={styles.segmented}>
          {(["buy", "sell"] as const).map((nextSide) => (
            <Pressable
              key={nextSide}
              onPress={() => setSide(nextSide)}
              style={[styles.segment, side === nextSide ? styles.activeSegment : null]}
            >
              <Text
                style={[
                  styles.segmentText,
                  side === nextSide ? styles.activeSegmentText : null,
                ]}
              >
                {nextSide === "buy" ? "Buy" : "Sell"}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.segmented}>
          {(["dollars", "shares"] as const).map((nextMode) => (
            <Pressable
              key={nextMode}
              onPress={() => {
                setOrderMode(nextMode);
                setAmount(nextMode === "dollars" ? "100" : "1");
              }}
              style={[
                styles.segment,
                orderMode === nextMode ? styles.activeSegment : null,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  orderMode === nextMode ? styles.activeSegmentText : null,
                ]}
              >
                {nextMode === "dollars" ? "Dollars" : "Shares"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.webMetricLabel}>
          {orderMode === "dollars" ? "Amount" : "Shares"}
        </Text>
        <TextInput
          keyboardType="decimal-pad"
          onChangeText={setAmount}
          placeholder={orderMode === "dollars" ? "100" : "1"}
          placeholderTextColor="#8D99AD"
          style={styles.input}
          value={amount}
        />
        <View style={styles.infoList}>
          <SettingsInfoRow label="Symbol" value={selectedSymbol} />
          <SettingsInfoRow
            label="Available cash"
            value={formatCurrency(accountCash)}
          />
          <SettingsInfoRow
            label="Estimated price"
            value={formatCurrency(quote?.currentPrice)}
          />
          <SettingsInfoRow label="Estimated total" value={formatCurrency(estimatedTotal)} />
          <SettingsInfoRow label="Estimated shares" value={estimatedShares.toFixed(6)} />
          <SettingsInfoRow
            label="Owned"
            value={`${positionQuantity.toLocaleString()} shares`}
          />
        </View>
        {message ? <Text style={styles.messageText}>{message}</Text> : null}
        {!isOnline ? (
          <Text style={styles.messageText}>Trading is unavailable while offline.</Text>
        ) : null}
        <Pressable
          disabled={busy || !detail || !isOnline}
          onPress={submitTrade}
          style={[styles.primaryButton, busy || !detail || !isOnline ? styles.disabled : null]}
        >
          {busy ? (
            <ActivityIndicator color="#07101F" />
          ) : (
            <Text style={styles.primaryButtonText}>Place order</Text>
          )}
        </Pressable>
        {(detail?.warnings ?? []).length ? (
          <Text style={styles.messageText}>{detail!.warnings.join("\n")}</Text>
        ) : null}
      </View>

      <View style={styles.webSection}>
        <View style={styles.webSectionHeader}>
          <Text style={styles.webTitle}>Position</Text>
          {standardPosition && !challengeTarget ? (
            <Pressable
              onPress={() => setCashOutHolding(standardPosition)}
              style={styles.positionCashOutButton}
            >
              <Text style={styles.positionCashOutText}>Sell</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.infoList}>
          <SettingsInfoRow
            label="Portfolio"
            value={formatCurrency(accountTotal)}
          />
          <SettingsInfoRow
            label="Owned"
            value={`${positionQuantity.toLocaleString()} shares`}
          />
          <SettingsInfoRow
            label="Avg cost"
            value={formatCurrency(
              position && "average_cost" in position ? position.average_cost : 0,
            )}
          />
          <SettingsInfoRow label="Value" value={formatCurrency(positionValue)} />
        </View>
      </View>
      <View style={styles.webSection}>
        <Text style={styles.webTitle}>Company profile</Text>
        <View style={styles.infoList}>
          <SettingsInfoRow label="Exchange" value={detail?.profile.exchange || "--"} />
          <SettingsInfoRow
            label="Industry"
            value={detail?.profile.finnhubIndustry || "--"}
          />
          <SettingsInfoRow
            label="Market cap"
            value={
              detail?.profile.marketCapitalization
                ? formatCompactCurrency(detail.profile.marketCapitalization * 1000000)
                : "--"
            }
          />
          <SettingsInfoRow label="IPO" value={detail?.profile.ipo || "--"} />
          <SettingsInfoRow label="Currency" value={detail?.profile.currency || "--"} />
        </View>
      </View>

      <PlainSection title="Latest news" meta={selectedSymbol}>
        {(detail?.news ?? []).length ? (
          detail!.news.slice(0, 4).map((item, index) => (
            <Pressable
              key={`${item.id ?? item.headline ?? "news"}-${index}`}
              onPress={() => {
                if (item.url) void openExternalUrl(item.url);
              }}
            >
              <WebListRow
                detail={item.summary || "Market news"}
                label={item.headline || "Market update"}
                value={item.source || "Open"}
              />
            </Pressable>
          ))
        ) : (
          <EmptyState text="News will appear after market data loads." />
        )}
      </PlainSection>
      <CashOutModal
        accessToken={accessToken}
        holding={cashOutHolding}
        isOnline={isOnline}
        onClose={() => setCashOutHolding(null)}
        onComplete={() => {
          setCashOutHolding(null);
          onAccountChange();
        }}
      />
    </View>
  );
}

function formatExecutionReceipt(execution: TradeExecution) {
  const action = execution.side === "buy" ? "Bought" : "Sold";
  const replayNotice = execution.replayed ? " Existing order receipt." : "";

  return `${action} ${execution.quantity.toFixed(6)} ${execution.symbol} at ${formatCurrency(
    execution.price,
  )} for ${formatCurrency(execution.totalAmount)}. Receipt #${execution.id}.${replayNotice}`;
}

function StockRail({
  compactTitle = false,
  emptyText,
  meta,
  onSelect,
  stocks,
  title,
}: {
  compactTitle?: boolean;
  emptyText?: string;
  meta?: string;
  onSelect: (symbol: string) => void;
  stocks: TrendingStock[];
  title: string;
}) {
  return (
    <View style={compactTitle ? styles.stockRailGroup : styles.webSection}>
      <View style={styles.plainSectionHeader}>
        <Text style={compactTitle ? styles.stockRailTitle : styles.webTitle}>{title}</Text>
        {meta ? <Text style={styles.plainMeta}>{meta}</Text> : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.horizontalRail}
      >
        {stocks.map((stock) => {
          const price = stock.price ?? stock.currentPrice;
          const name = stock.companyName || stock.name || stock.symbol;

          return (
            <Pressable
              key={`${title}-${stock.symbol}`}
              onPress={() => onSelect(stock.symbol)}
              style={styles.trendingCard}
            >
              <View style={styles.trendingCardTop}>
                {stock.logo ? (
                  <Image source={{ uri: stock.logo }} style={styles.stockLogoImage} />
                ) : (
                  <View style={styles.webLogo}>
                    <Text style={styles.webLogoText}>
                      {stock.symbol.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                )}
                <Text
                  style={[
                    styles.changeText,
                    Number(stock.changePercent ?? 0) >= 0
                      ? styles.positive
                      : styles.negative,
                  ]}
                >
                  {formatPercent(stock.changePercent)}
                </Text>
              </View>
              <View>
                <Text style={styles.trendingSymbol}>{stock.symbol}</Text>
                <Text numberOfLines={1} style={styles.rowDetail}>
                  {name}
                </Text>
                {stock.sector ? (
                  <Text numberOfLines={1} style={styles.stockSectorText}>
                    {stock.sector}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.rowValue}>{price ? formatCurrency(price) : "--"}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {!stocks.length && emptyText ? <EmptyState text={emptyText} /> : null}
    </View>
  );
}

function ChallengesScreen({
  accessToken,
  initialSlug,
  isGuest = false,
  isOnline,
  onInitialSlugHandled,
  onRequestSaveProgress,
  onTradeChallenge,
  refreshNonce,
}: {
  accessToken: string;
  initialSlug: string | null;
  isGuest?: boolean;
  isOnline: boolean;
  onInitialSlugHandled: () => void;
  onRequestSaveProgress?: (reason: string) => void;
  onTradeChallenge: (snapshot: ChallengeSnapshot, symbol?: string) => void;
  refreshNonce: number;
}) {
  const [payload, setPayload] = useState<MobileChallenges | null>(null);
  const [selected, setSelected] = useState<ChallengeSnapshot | null>(null);
  const [challengeSubpage, setChallengeSubpage] =
    useState<"main" | "friends" | "campus">("main");
  const [friendQuery, setFriendQuery] = useState("");
  const [friendResults, setFriendResults] = useState<FriendSearchResult[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);

  const load = (force = false) => {
    if (
      !force &&
      cachedChallengesPayload?.accessToken === accessToken
    ) {
      setPayload(cachedChallengesPayload.payload);
      return Promise.resolve();
    }

    return getMobileChallenges(accessToken)
      .then((nextPayload) => {
        cachedChallengesPayload = { accessToken, payload: nextPayload };
        setPayload(nextPayload);
      })
      .catch((error) =>
        setMessage(error instanceof Error ? error.message : "Unable to load challenges."),
      );
  };

  useEffect(() => {
    void load();
  }, [accessToken]);

  useEffect(() => {
    if (refreshNonce > 0) {
      void load(true);
    }
  }, [refreshNonce]);

  useEffect(() => {
    const normalizedSlug = initialSlug?.trim();

    if (!normalizedSlug || !payload?.snapshots.length) {
      return;
    }

    const target = payload.snapshots.find(
      (snapshot) => snapshot.challenge?.slug === normalizedSlug,
    );

    if (target) {
      setSelected(target);
    }

    onInitialSlugHandled();
  }, [initialSlug, onInitialSlugHandled, payload?.snapshots]);

  useEffect(() => {
    if (friendQuery.trim().length < 2) {
      setFriendResults([]);
      return;
    }

    const timeout = setTimeout(() => {
      searchFriends(accessToken, friendQuery)
        .then((results) => setFriendResults(results.slice(0, 3)))
        .catch(() => setFriendResults([]));
    }, 250);

    return () => clearTimeout(timeout);
  }, [accessToken, friendQuery]);

  async function joinSelected() {
    const slug = selected?.challenge?.slug;
    if (!slug) return;

    if (isGuest) {
      onRequestSaveProgress?.(GUEST_ACCOUNT_REQUIRED_MESSAGE);
      return;
    }

    if (!isOnline) {
      setMessage("Challenge actions are unavailable while offline.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      await joinChallenge(accessToken, slug);
      await load(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to join challenge.");
    } finally {
      setBusy(false);
    }
  }

  async function leaveSelected() {
    const slug = selected?.challenge?.slug;
    if (!slug) return;

    if (!isOnline) {
      setMessage("Challenge actions are unavailable while offline.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      await leaveChallenge(accessToken, slug);
      await load(true);
      setMessage("Left challenge.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to leave challenge.");
    } finally {
      setBusy(false);
    }
  }

  async function requestChallengeFriend(targetUserId: string) {
    if (!isOnline) {
      setMessage("Friend requests are unavailable while offline.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      await sendFriendRequest(accessToken, targetUserId);
      setFriendQuery("");
      setFriendResults([]);
      await load(true);
      setMessage("Friend request sent.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send friend request.");
    } finally {
      setBusy(false);
    }
  }

  const snapshots = (payload?.snapshots ?? []).filter(
    (snapshot) => snapshot.challenge?.slug !== "etf-easy-mode",
  );
  const account = selected?.account;
  const featured = [
    ...snapshots.filter((snapshot) => snapshot.challenge?.featured),
    ...snapshots.filter((snapshot) => !snapshot.challenge?.featured),
  ].slice(0, 2);
  const active = snapshots.filter((snapshot) => snapshot.account);
  const snapshotsByChallengeId = new Map(
    snapshots
      .filter((snapshot) => snapshot.challenge?.id)
      .map((snapshot) => [snapshot.challenge!.id, snapshot]),
  );
  const browseRows = (payload?.categories ?? []).map((category) => ({
    ...category,
    snapshots: (payload?.categoryAssignments ?? [])
      .filter((assignment) => assignment.category_id === category.id)
      .map((assignment) =>
        assignment.challenge_id ? snapshotsByChallengeId.get(assignment.challenge_id) : null,
      )
      .filter((snapshot): snapshot is ChallengeSnapshot => Boolean(snapshot)),
  }));
  const unlockedAchievementIds = new Set(
    (payload?.userAchievements ?? [])
      .filter((achievement) => achievement.achievement_id !== null)
      .map((achievement) => achievement.achievement_id as number),
  );
  const recentUnlocked = (payload?.achievements ?? []).filter((achievement) =>
    unlockedAchievementIds.has(achievement.id),
  );
  const firstLeaderboard = featured[0]?.globalLeaderboard ?? snapshots[0]?.globalLeaderboard ?? [];
  const verifiedCampus = payload?.campus?.campus ?? null;
  const selectedEquity = Number(selected?.account?.total_value ?? 0);
  const selectedStartingCash = Number(
    account?.starting_cash ?? selected?.challenge?.starting_cash ?? 100,
  );
  const selectedCash = Number(account?.cash_balance ?? selectedStartingCash);
  const selectedRealized = Number(account?.realized_gain_loss ?? 0);
  const selectedTarget = Number(selected?.challenge?.objective_amount ?? 0);
  const selectedRemaining = Math.max(0, selectedTarget - selectedRealized);
  const selectedProgressPercent = selectedTarget
    ? Math.min(100, Math.max(0, (selectedRealized / selectedTarget) * 100))
    : 0;
  const selectedAllowedSymbols = selected?.challenge?.allowed_symbols ?? [];
  const bestFriend = selected?.friendsLeaderboard.find((entry) => !entry.isCurrentUser);

  if (challengeSubpage === "friends") {
    return (
      <View style={styles.stack}>
        <Pressable onPress={() => setChallengeSubpage("main")} style={styles.iosBackButton}>
          <Text style={styles.iosBackText}>{"<"} Challenges</Text>
        </Pressable>
        <View style={styles.webSection}>
          <Text style={styles.tradePageTitle}>Friend leaderboard</Text>
          <Text style={styles.cardCopy}>
            Compare challenge equity and rank movement with friends.
          </Text>
        </View>
        <PlainSection title="Top friends" meta="Challenge ranks">
          {(selected?.friendsLeaderboard ?? firstLeaderboard).slice(0, 12).map((entry) => (
            <WebListRow
              detail={`${formatPercent(entry.gainLossPercent)} gain`}
              key={`friend-page-${entry.rank}-${entry.displayName}`}
              label={`#${entry.rank} ${entry.displayName}`}
              value={entry.isCurrentUser ? "You" : formatCurrency(entry.totalEquity)}
            />
          ))}
          {!(selected?.friendsLeaderboard ?? firstLeaderboard).length ? (
            <EmptyState text="Friend ranks will appear after friends join." />
          ) : null}
        </PlainSection>
      </View>
    );
  }

  if (challengeSubpage === "campus") {
    return (
      <View style={styles.stack}>
        <Pressable onPress={() => setChallengeSubpage("main")} style={styles.iosBackButton}>
          <Text style={styles.iosBackText}>{"<"} Challenges</Text>
        </Pressable>
        <View style={styles.webSection}>
          <Text style={styles.tradePageTitle}>Campus</Text>
          <Text style={styles.cardCopy}>
            Verify a college email to unlock private campus competitions.
          </Text>
        </View>
        <PlainSection title="Campus access" meta={verifiedCampus ? "Verified" : "Locked"}>
          <WebListRow
            detail={verifiedCampus?.domain || "Use settings to verify a school email."}
            label={verifiedCampus?.name || "No campus verified"}
            value={verifiedCampus ? "Verified" : "Verify"}
          />
        </PlainSection>
        <View style={styles.webSection}>
          <Text style={styles.webTitle}>Campus challenges</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalRail}>
            {browseRows
              .find((category) => category.slug === "campus")
              ?.snapshots.map((snapshot) => (
                <ChallengeRailTile
                  key={`campus-page-${snapshot.challenge?.id ?? snapshot.challenge?.slug}`}
                  onPress={() => setSelected(snapshot)}
                  snapshot={snapshot}
                />
              ))}
          </ScrollView>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <View style={styles.webSection}>
        <Text style={styles.tradePageTitle}>Challenges</Text>
        <Text style={styles.cardCopy}>
          Compete in timed contests with separate bankrolls, leaderboards, and
          challenge-only trade logs.
        </Text>
        {isGuest ? (
          <View style={styles.guestInlineNotice}>
            <Text style={styles.guestInlineNoticeText}>
              Create a free account to join challenges and save your progress.
            </Text>
            <Pressable
              onPress={() => onRequestSaveProgress?.(GUEST_ACCOUNT_REQUIRED_MESSAGE)}
              style={styles.guestInlineNoticeButton}
            >
              <Text style={styles.guestInlineNoticeButtonText}>Create account</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.challengeQuickActions}>
          <Pressable
            onPress={() => setChallengeSubpage("friends")}
            style={styles.challengeQuickButton}
          >
            <Text style={styles.challengeQuickText}>Friend leaderboard</Text>
          </Pressable>
          <Pressable
            onPress={() => setChallengeSubpage("campus")}
            style={styles.challengeQuickButton}
          >
            <Text style={styles.challengeQuickText}>Campus</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.webSection}>
        <Text style={styles.webTitle}>Featured challenges</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalRail}
        >
          {featured.length ? (
            featured.map((snapshot) => (
              <ChallengeFeaturedCard
                key={snapshot.challenge?.id ?? snapshot.challenge?.slug}
                onPress={() => setSelected(snapshot)}
                snapshot={snapshot}
              />
            ))
          ) : (
            <EmptyState text="Featured challenges will appear here." />
          )}
        </ScrollView>
      </View>

      {active.length ? (
        <View style={styles.webSection}>
          <View style={styles.plainSectionHeader}>
            <Text style={styles.webTitle}>Active challenges</Text>
            <Text style={styles.plainMeta}>{active.length} running</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalRail}>
            {active.slice(0, 8).map((snapshot) => (
              <ChallengeActiveRow
                key={snapshot.challenge?.id ?? snapshot.challenge?.slug}
                onPress={() => setSelected(snapshot)}
                snapshot={snapshot}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.challengeBrowseStack}>
        {browseRows.length ? (
          browseRows.map((category) => {
            return (
              <View key={category.slug} style={styles.webSection}>
                <View style={styles.plainSectionHeader}>
                  <View style={styles.rowMain}>
                    <Text style={styles.webTitle}>
                      {category.title || formatChallengeLabel(category.slug)}
                    </Text>
                    {category.subtitle ? (
                      <Text style={styles.rowDetail}>{category.subtitle}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.plainMeta}>{category.snapshots.length} challenges</Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.horizontalRail}
                >
                  {category.snapshots.map((snapshot) => (
                    <ChallengeRailTile
                      key={`${category.slug}-${snapshot.challenge?.id ?? snapshot.challenge?.slug}`}
                      onPress={() => setSelected(snapshot)}
                      snapshot={snapshot}
                    />
                  ))}
                  {!category.snapshots.length ? (
                    <Text style={styles.emptyText}>
                      {category.slug === "campus" && !verifiedCampus
                        ? "Verify a campus email to enter private arenas."
                        : "No challenges published in this category."}
                    </Text>
                  ) : null}
                </ScrollView>
              </View>
            );
          })
        ) : (
          <PlainSection title="Available challenges" meta={`${snapshots.length} active`}>
            {snapshots.length ? (
              snapshots.map((snapshot) => (
                <Pressable key={snapshot.challenge?.id} onPress={() => setSelected(snapshot)}>
                  <WebListRow
                    detail={
                      snapshot.challenge?.subtitle ||
                      snapshot.challenge?.description ||
                      "Challenge"
                    }
                    label={snapshot.challenge?.title || "Challenge"}
                    value={snapshot.account ? "Joined" : "Join"}
                  />
                </Pressable>
              ))
            ) : (
              <EmptyState text="Challenges will appear here." />
            )}
          </PlainSection>
        )}
      </View>

      <View style={styles.challengeUtilityPanel}>
        <ChallengeUtilityBlock title="Campus verify">
          <WebListRow
            detail={verifiedCampus ? "Manage verification" : "Unlock private boards"}
            label="Campus verify"
            value={verifiedCampus ? "Verified" : "Verify"}
          />
        </ChallengeUtilityBlock>
        <ChallengeUtilityBlock title="Achievement streak">
          <View style={styles.ruleRow}>
            <PixelIcon path="/icons/challenge-pixel/lightning.png" size={36} />
            <View style={styles.rowMain}>
              <Text style={styles.securitiesMiniValue}>{recentUnlocked.length}</Text>
              <Text style={styles.rowDetail}>badges secured</Text>
            </View>
          </View>
          <View style={styles.challengeProgressTrack}>
            <View
              style={[
                styles.challengeProgressFill,
                {
                  width: `${Math.min(
                    100,
                    (recentUnlocked.length /
                      Math.max((payload?.achievements ?? []).length, 1)) *
                      100,
                  )}%`,
                },
              ]}
            />
          </View>
        </ChallengeUtilityBlock>
        <ChallengeUtilityBlock title="Recent badges">
          {(recentUnlocked.length ? recentUnlocked : payload?.achievements ?? [])
            .slice(0, 3)
            .map((achievement) => (
              <WebListRow
                detail={unlockedAchievementIds.has(achievement.id) ? "Unlocked" : "In progress"}
                key={achievement.id}
                label={achievement.name || "Achievement"}
                value=""
              />
            ))}
        </ChallengeUtilityBlock>
        <ChallengeUtilityBlock title="Mini leaderboard">
          {firstLeaderboard.length ? (
            firstLeaderboard.slice(0, 3).map((entry) => (
              <WebListRow
                detail={formatCurrency(entry.totalEquity)}
                key={`${entry.rank}-${entry.displayName}`}
                label={`#${entry.rank} ${entry.displayName}`}
                value={entry.isCurrentUser ? "You" : ""}
              />
            ))
          ) : (
            <EmptyState text="Challenge ranks will appear after players join." />
          )}
        </ChallengeUtilityBlock>
        <ChallengeUtilityBlock title="Friend rank movement">
          {bestFriend ? (
            <WebListRow
              detail={`${formatCurrency(
                Math.abs(selectedEquity - bestFriend.totalEquity),
              )} ${selectedEquity >= bestFriend.totalEquity ? "ahead" : "behind"}`}
              label={bestFriend.displayName}
              value={`#${bestFriend.rank}`}
            />
          ) : (
            <Text style={styles.cardCopy}>
              Add a friend to compare equity and rank movement in this challenge.
            </Text>
          )}
        </ChallengeUtilityBlock>
      </View>

      <ChallengeDetailModal
        account={account}
        busy={busy}
        isOnline={isOnline}
        isOpen={Boolean(selected)}
        message={message}
        onClose={() => {
          setSelected(null);
          setMessage("");
        }}
        onJoin={joinSelected}
        onLeave={() => setShowLeaveWarning(true)}
        onTrade={() => {
          if (selected) onTradeChallenge(selected);
        }}
        progress={selectedProgressPercent}
        selected={selected}
      />

      {selected ? (
        <View style={styles.webSection}>
          <View style={styles.tradeBreadcrumb}>
            <Text style={styles.tradeBreadcrumbMuted}>Dashboard</Text>
            <Text style={styles.tradeBreadcrumbDivider}>/</Text>
            <Text style={styles.tradeBreadcrumbMuted}>Challenges</Text>
            <Text style={styles.tradeBreadcrumbDivider}>/</Text>
            <Text style={styles.tradeBreadcrumbActive}>
              {selected.challenge?.title || "Challenge"}
            </Text>
          </View>
          <Text style={styles.challengeDetailTitle}>
            {/challenge$/i.test(selected.challenge?.title || "")
              ? selected.challenge?.title
              : `${selected.challenge?.title || "Challenge"} Challenge`}
          </Text>
          <Text style={styles.cardCopy}>{selected.challenge?.description}</Text>
          <View style={styles.webMetricGrid}>
            <WebMetric label="Cash" value={formatCurrency(account?.cash_balance)} />
            <WebMetric label="Equity" value={formatCurrency(account?.total_value)} />
          </View>
          <View style={styles.webMetricGrid}>
            <WebMetric
              label="Starting cash"
              value={formatCurrency(selected.challenge?.starting_cash)}
            />
            <WebMetric
              label="Objective"
              value={formatCurrency(selected.challenge?.objective_amount)}
            />
          </View>
          <View style={styles.webMetricGrid}>
            <WebMetric label="Difficulty" value={selected.challenge?.difficulty || "Open"} />
            <WebMetric label="Scope" value={selected.challenge?.scope || "Global"} />
          </View>
          <View style={styles.challengeProgressionPanel}>
            <View style={styles.challengeProgressionHeader}>
              <View style={styles.rowMain}>
                <Text style={styles.plainTitle}>Progression</Text>
                <Text style={styles.rowDetail}>
                  {selected.completed
                    ? "Complete. Reward collected."
                    : selected.progress || "Place eligible trades to begin."}
                </Text>
              </View>
              <Text style={styles.challengeProgressionPercent}>
                {selected.completed ? "100%" : `${Math.round(selectedProgressPercent)}%`}
              </Text>
            </View>
            <View style={styles.challengeProgressTrack}>
              <View
                style={[
                  styles.challengeProgressFill,
                  { width: `${selected.completed ? 100 : selectedProgressPercent}%` },
                ]}
              />
            </View>
            <View style={styles.challengeTagWrap}>
              <View style={styles.challengeTag}>
                <Text style={styles.challengeTagText}>
                  {formatCurrency(selectedStartingCash)} bankroll
                </Text>
              </View>
              <View style={styles.challengeTag}>
                <Text style={styles.challengeTagText}>Market orders only</Text>
              </View>
              <View style={styles.challengeTag}>
                <Text style={styles.challengeTagText}>Separate account</Text>
              </View>
              {selectedAllowedSymbols.slice(0, 5).map((symbol) => (
                <View key={symbol} style={styles.challengeTag}>
                  <Text style={styles.challengeTagText}>{symbol}</Text>
                </View>
              ))}
              {selectedAllowedSymbols.length > 5 ? (
                <View style={styles.challengeTag}>
                  <Text style={styles.challengeTagText}>
                    +{selectedAllowedSymbols.length - 5}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.webMetricGrid}>
              <WebMetric label="Cash" value={formatCurrency(selectedCash)} />
              <WebMetric label="Realized target" value={formatCurrency(selectedTarget)} />
            </View>
            <View style={styles.webMetricGrid}>
              <WebMetric label="Realized P/L" value={formatCurrency(selectedRealized)} />
              <WebMetric
                label="Remaining objective"
                value={selectedTarget ? formatCurrency(selectedRemaining) : "Climb board"}
              />
            </View>
          </View>
          {!isOnline ? (
            <Text style={styles.messageText}>Challenge actions are unavailable while offline.</Text>
          ) : null}
          <View style={styles.webMetricGrid}>
            <Pressable
              disabled={busy || Boolean(account) || !isOnline}
              onPress={joinSelected}
              style={[styles.primaryButton, busy || account || !isOnline ? styles.disabled : null]}
            >
              <Text style={styles.primaryButtonText}>
                {account ? "Joined" : "Join challenge"}
              </Text>
            </Pressable>
            <Pressable
              disabled={busy || !account || !isOnline}
              onPress={() => setShowLeaveWarning(true)}
              style={[styles.primaryButton, !account || busy || !isOnline ? styles.disabled : null]}
            >
              <Text style={styles.primaryButtonText}>Leave</Text>
            </Pressable>
          </View>
          <View style={styles.challengeRulesPanel}>
            <Text style={styles.plainTitle}>Challenge rules</Text>
            {challengeRules.map((rule) => (
              <View key={rule.title} style={styles.ruleRow}>
                <PixelIcon path={rule.icon} size={32} />
                <View style={styles.rowMain}>
                  <Text style={styles.rowLabel}>{rule.title}</Text>
                  <Text style={styles.rowDetail}>{rule.description}</Text>
                </View>
              </View>
            ))}
            <Pressable onPress={() => setShowRules(true)}>
              <Text style={styles.ruleLink}>Learn more about challenge rules -&gt;</Text>
            </Pressable>
          </View>
          {account ? (
            <View style={styles.challengeTradePanel}>
              <Text style={styles.plainTitle}>Challenge trading</Text>
              <Text style={styles.cardCopy}>
                Open the trade desk in challenge mode to search stocks, review quote
                details, and submit orders against this separate bankroll.
              </Text>
              <Pressable
                disabled={busy || !isOnline}
                onPress={() => onTradeChallenge(selected)}
                style={[styles.primaryButton, busy || !isOnline ? styles.disabled : null]}
              >
                <Text style={styles.primaryButtonText}>Trade challenge</Text>
              </Pressable>
            </View>
          ) : null}
          {message ? <Text style={styles.messageText}>{message}</Text> : null}
          <ChallengeRulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
          <LeaveChallengeModal
            busy={busy}
            isOpen={showLeaveWarning}
            onCancel={() => setShowLeaveWarning(false)}
            onLeave={() => {
              setShowLeaveWarning(false);
              void leaveSelected();
            }}
          />
        </View>
      ) : null}

      <PlainSection title="Leaderboard" meta="Top ranks">
        {(selected?.globalLeaderboard ?? []).slice(0, 5).map((entry) => (
          <WebListRow
            detail={`${formatPercent(entry.gainLossPercent)} gain`}
            key={`${entry.rank}-${entry.displayName}`}
            label={`#${entry.rank} ${entry.displayName}`}
            value={formatCurrency(entry.totalEquity)}
          />
        ))}
      </PlainSection>

      <PlainSection title="Friend comparison" meta="Challenge">
        {bestFriend ? (
          <WebListRow
            detail={`${formatCurrency(Math.abs(selectedEquity - bestFriend.totalEquity))} ${
              selectedEquity >= bestFriend.totalEquity ? "ahead" : "behind"
            }`}
            label={bestFriend.displayName}
            value={formatCurrency(bestFriend.totalEquity)}
          />
        ) : (
          <EmptyState text="Add a friend below to compare performance in this challenge." />
        )}
        {(selected?.friendsLeaderboard ?? []).slice(0, 4).map((entry) => (
          <WebListRow
            detail={`${formatPercent(entry.gainLossPercent)} gain`}
            key={`friend-rank-${entry.rank}-${entry.displayName}`}
            label={`#${entry.rank} ${entry.displayName}`}
            value={entry.isCurrentUser ? "You" : formatCurrency(entry.totalEquity)}
          />
        ))}
        <View style={styles.webSearch}>
          <Text style={styles.searchFallback}>S</Text>
          <TextInput
            autoCapitalize="none"
            onChangeText={setFriendQuery}
            placeholder="Find a trader"
            placeholderTextColor="#8D99AD"
            style={styles.searchInput}
            value={friendQuery}
          />
        </View>
        {friendResults.map((profile) => (
          <Pressable
            disabled={busy || !profile.auth_user_id || !isOnline}
            key={`challenge-friend-${profile.auth_user_id}`}
            onPress={() => void requestChallengeFriend(profile.auth_user_id)}
          >
            <WebListRow
              detail="Trader profile"
              label={getProfileDisplayName(profile)}
              value="Add"
            />
          </Pressable>
        ))}
        {(selected?.pendingFriendRequests ?? []).length ? (
          <Text style={styles.rowDetail}>
            {selected!.pendingFriendRequests.length} pending friend request
            {selected!.pendingFriendRequests.length === 1 ? "" : "s"}.
          </Text>
        ) : null}
      </PlainSection>

      <PlainSection title="Challenge holdings" meta="Position">
        {(selected?.holdings ?? []).length ? (
          selected!.holdings.map((holding) => (
            <Pressable
              key={holding.id}
              onPress={() => onTradeChallenge(selected!, holding.symbol ?? undefined)}
            >
              <WebListRow
                detail={`${Number(holding.quantity ?? 0).toFixed(2)} shares`}
                label={holding.symbol ?? "Symbol"}
                value={formatCurrency(
                  Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
                )}
              />
            </Pressable>
          ))
        ) : (
          <EmptyState text="Challenge holdings will appear here." />
        )}
      </PlainSection>

      <PlainSection title="Challenge trades" meta="Activity">
        {(selected?.trades ?? []).length ? (
          selected!.trades.map((trade) => (
            <Pressable
              key={trade.id}
              onPress={() => onTradeChallenge(selected!, trade.symbol ?? undefined)}
            >
              <WebListRow
                detail={`${Number(trade.quantity ?? 0).toLocaleString()} sh at ${formatCurrency(
                  trade.price,
                )}`}
                label={`${trade.side === "sell" ? "Sold" : "Bought"} ${
                  trade.symbol ?? "Symbol"
                }`}
                value={`${trade.side === "sell" ? "+" : "-"}${formatCurrency(
                  trade.total_amount,
                )}`}
              />
            </Pressable>
          ))
        ) : (
          <EmptyState text="Challenge trades will appear here." />
        )}
      </PlainSection>

      <PlainSection title="Progress timeline" meta={selected?.progress || "Timeline"}>
        {(selected?.progressEvents ?? []).length ? (
          selected!.progressEvents.slice(0, 5).map((event) => (
            <WebListRow
              detail={event.created_at || "Progress event"}
              key={event.id}
              label={
                event.event_type === "joined"
                  ? "Challenge entered"
                  : event.event_type === "completed"
                    ? "Objective completed"
                    : "Trade recorded"
              }
              value={
                typeof event.progress_percent === "number"
                  ? `${Math.round(event.progress_percent)}% / ${formatCurrency(event.equity)}`
                  : undefined
              }
            />
          ))
        ) : (
          <EmptyState text="Enter the challenge to start a progression timeline." />
        )}
      </PlainSection>

      <PlainSection title="Completion rewards" meta={selected?.completed ? "Collected" : "Locked"}>
        <View style={styles.rewardRow}>
          <PixelIcon path="/icons/challenge-pixel/medal.png" size={38} />
          <View style={styles.rowMain}>
            <Text style={styles.rowLabel}>
              {selected?.challenge?.title || "Challenge"} medal
            </Text>
            <Text style={styles.rowDetail}>Permanent collectible badge</Text>
          </View>
          <Text
            style={[
              styles.rewardStatus,
              selected?.completed ? styles.rewardStatusCollected : null,
            ]}
          >
            {selected?.completed ? "Collected" : "Locked"}
          </Text>
        </View>
      </PlainSection>
    </View>
  );
}

type AccountRange = "1m" | "3m" | "1y" | "all";

const accountRanges: { label: string; value: AccountRange }[] = [
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "1Y", value: "1y" },
  { label: "All", value: "all" },
];

type StockRange =
  | "1d"
  | "1w"
  | "1m"
  | "3m"
  | "6m"
  | "ytd"
  | "1y"
  | "2y"
  | "5y"
  | "10y"
  | "all"
  | "custom";

const stockRanges: { label: string; value: StockRange }[] = [
  { label: "1D", value: "1d" },
  { label: "1W", value: "1w" },
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "6M", value: "6m" },
  { label: "YTD", value: "ytd" },
  { label: "1Y", value: "1y" },
  { label: "2Y", value: "2y" },
  { label: "5Y", value: "5y" },
  { label: "10Y", value: "10y" },
  { label: "ALL", value: "all" },
  { label: "Custom", value: "custom" },
];

type OnboardingStep = {
  body: string;
  icon: string;
  label: string;
  title: string;
};

const onboardingSteps: OnboardingStep[] = [
  {
    body: "Start with virtual cash, buy and sell stocks, and learn how the market works without risking real money.",
    icon: "/onboarding-icons/welcome-mark.png",
    label: "Welcome",
    title: "Practice trading with fake money.",
  },
  {
    body: "This is your practice money. Use it to place paper trades.",
    icon: "/onboarding-icons/add-cash.png",
    label: "Add cash",
    title: "Add virtual cash.",
  },
  {
    body: "Search a ticker, choose how many shares, and place a paper trade.",
    icon: "/onboarding-icons/buy-stocks.png",
    label: "Buy stocks",
    title: "Buy your first stock.",
  },
  {
    body: "Your dashboard shows your virtual cash, holdings, and daily performance.",
    icon: "/onboarding-icons/performance.png",
    label: "Performance",
    title: "Watch your account move.",
  },
  {
    body: "When a stock moves, you can sell shares and turn the result back into virtual cash.",
    icon: "/onboarding-icons/sell-stocks.png",
    label: "Sell stocks",
    title: "Sell to lock in gains.",
  },
  {
    body: "Follow friends, compare progress, and see who is climbing.",
    icon: "/onboarding-icons/friends.png",
    label: "Friends",
    title: "Trade with friends.",
  },
  {
    body: "Compete in timed contests with separate virtual cash and leaderboards.",
    icon: "/onboarding-icons/challenges.png",
    label: "Challenges",
    title: "Join challenges.",
  },
  {
    body: "Your account is set up with virtual cash. Start exploring stocks, friends, and challenges.",
    icon: "/onboarding-icons/ready.png",
    label: "Ready",
    title: "You're ready.",
  },
];

const challengeRules = [
  {
    description: "Every challenge starts with the cash amount shown.",
    icon: "/icons/stockzeo-pixel/rule-bankroll.png",
    title: "Use starting bankroll",
  },
  {
    description: "You can only trade with challenge funds.",
    icon: "/icons/stockzeo-pixel/rule-no-deposits.png",
    title: "No outside deposits",
  },
  {
    description: "All trades are tracked and count toward your return.",
    icon: "/icons/stockzeo-pixel/rule-trade-log.png",
    title: "Trade log counts",
  },
  {
    description: "Challenge mode uses a restricted trading experience.",
    icon: "/icons/stockzeo-pixel/rule-restrictions.png",
    title: "UI restrictions",
  },
];

function AccountScreen({
  accessToken,
  isGuest = false,
  isOnline,
  onChartScrubActiveChange,
  onHistoryLayout,
  onOpenTrade,
  onRequestSaveProgress,
  refreshNonce,
}: {
  accessToken: string;
  isGuest?: boolean;
  isOnline: boolean;
  onChartScrubActiveChange: (active: boolean) => void;
  onHistoryLayout: (y: number) => void;
  onOpenTrade: (symbol: string) => void;
  onRequestSaveProgress?: (reason: string) => void;
  refreshNonce: number;
}) {
  const [accountPayload, setAccountPayload] = useState<MobileAccount | null>(null);
  const [accountRange, setAccountRange] = useState<AccountRange>("1m");
  const [scrubbedAccountPoint, setScrubbedAccountPoint] = useState<ChartPoint | null>(null);
  const [message, setMessage] = useState("");
  const [cashOutHolding, setCashOutHolding] = useState<MobileAccount["account"]["holdings"][number] | null>(null);
  const [showAllHoldings, setShowAllHoldings] = useState(false);
  const [showAllTrades, setShowAllTrades] = useState(false);

  const load = (force = false) => {
    if (!force && cachedAccountPayload?.accessToken === accessToken) {
      setAccountPayload(cachedAccountPayload.payload);
      setMessage("");
      return Promise.resolve();
    }

    return getMobileAccount(accessToken)
      .then((payload) => {
        cachedAccountPayload = { accessToken, payload };
        setAccountPayload(payload);
        setMessage("");
      })
      .catch((error) =>
        setMessage(error instanceof Error ? error.message : "Unable to load account."),
      );
  };

  useEffect(() => {
    void load();
  }, [accessToken]);

  useEffect(() => {
    if (refreshNonce > 0) {
      void load(true);
    }
  }, [refreshNonce]);

  if (message && !accountPayload) {
    return <Notice title="Unable to load account" body={message} />;
  }

  if (!accountPayload) {
    return (
      <View style={styles.centerPanel}>
        <ActivityIndicator color="#5EE9B4" />
      </View>
    );
  }

  const account = accountPayload.account;
  const portfolio = account.portfolio;
  const cash = Number(portfolio?.cash_balance ?? 0);
  const holdings = [...account.holdings].sort(
    (left, right) => getHoldingValue(right) - getHoldingValue(left),
  );
  const securitiesValue = holdings.reduce(
    (total, holding) => total + getHoldingValue(holding),
    0,
  );
  const totalAccount = cash + securitiesValue;
  const startingBalance = Number(portfolio?.starting_balance ?? totalAccount);
  const netContributions = Number(portfolio?.net_contributions ?? 0);
  const performancePoints = getAccountPerformancePoints(
    accountPayload.history,
    totalAccount,
    accountRange,
  );
  const displayedAccountValue = scrubbedAccountPoint?.value ?? totalAccount;
  const displayedNetContributions = scrubbedAccountPoint
    ? [...accountPayload.history]
        .filter((point) => {
          const timestamp = new Date(`${point.recorded_on}T12:00:00`).getTime();
          return Number.isFinite(timestamp) && timestamp <= scrubbedAccountPoint.timestamp;
        })
        .sort((left, right) => left.recorded_on.localeCompare(right.recorded_on))
        .at(-1)?.net_contributions ?? 0
    : netContributions;
  const displayedReturnBasis = startingBalance + Number(displayedNetContributions);
  const displayedAccountGain = displayedAccountValue - displayedReturnBasis;
  const displayedAccountPercent =
    displayedReturnBasis > 0 ? (displayedAccountGain / displayedReturnBasis) * 100 : 0;
  const profileName =
    [accountPayload.profile?.["First Name"], accountPayload.profile?.["Last Name"]]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(" ") ||
    accountPayload.profile?.email ||
    accountPayload.user.email ||
    "Trader";

  return (
    <View style={styles.stack}>
      <View style={styles.webSection}>
        <Text style={styles.tradePageTitle}>Account</Text>
        <Text style={styles.accountValue}>{formatCurrency(displayedAccountValue)}</Text>
        <Text style={styles.cardCopy}>
          {profileName} · {accountPayload.profile?.email || accountPayload.user.email}
        </Text>
        <Text
          style={[
            styles.accountGain,
            displayedAccountGain >= 0 ? styles.positive : styles.negative,
          ]}
        >
          {formatCurrency(displayedAccountGain)} {formatPercent(displayedAccountPercent)}
        </Text>
        <View style={styles.webMetricGrid}>
          <WebMetric label="Cash" value={formatCurrency(cash)} />
          <WebMetric label="Securities" value={formatCurrency(securitiesValue)} />
        </View>
        <View style={styles.webMetricGrid}>
          <WebMetric label="Starter balance" value={formatCurrency(startingBalance)} />
          <WebMetric label="Virtual cash added" value={formatCurrency(netContributions)} />
        </View>
        <View style={styles.webMetricGrid}>
          <WebMetric label="Realized" value={formatCurrency(portfolio?.realized_gain_loss)} />
          <WebMetric
            label="Unrealized"
            value={formatCurrency(portfolio?.unrealized_gain_loss)}
          />
        </View>
      </View>

      <View style={styles.webSection}>
        <View style={styles.webSectionHeader}>
          <View>
            <Text style={styles.webTitle}>Account performance</Text>
            <Text style={styles.refreshText}>
              Portfolio history with latest account value included.
            </Text>
          </View>
        </View>
        <View style={styles.chartRangeRow}>
          {accountRanges.map((range) => (
            <Pressable
              key={range.value}
              onPress={() => setAccountRange(range.value)}
              style={[
                styles.chartRangeSegment,
                accountRange === range.value ? styles.activeChartRangeSegment : null,
              ]}
            >
              <Text
                style={[
                  styles.chartRangeText,
                  accountRange === range.value ? styles.activeChartRangeText : null,
                ]}
              >
                {range.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <MobileChart
          data={performancePoints}
          onScrubActiveChange={onChartScrubActiveChange}
          onScrub={setScrubbedAccountPoint}
          onScrubEnd={() => setScrubbedAccountPoint(null)}
          range={toMobileChartRange(accountRange)}
        />
      </View>

      <PlainSection title="Detailed holdings" meta={`${holdings.length} positions`}>
        {holdings.length ? (
          holdings.slice(0, 5).map((holding) => {
            const symbol = holding.symbol?.toUpperCase() || "??";
            const value = getHoldingValue(holding);
            const allocation = securitiesValue > 0 ? (value / securitiesValue) * 100 : 0;
            const gain =
              (Number(holding.current_price ?? 0) - Number(holding.average_cost ?? 0)) *
              Number(holding.quantity ?? 0);

            return (
              <View key={`${holding.id ?? symbol}`} style={styles.holdingBlock}>
                <WebListRow
                  detail={holding.company_name || "No company name"}
                  label={symbol}
                  value={formatCurrency(value)}
                />
                <View style={styles.holdingMetaGrid}>
                  <WebMetric
                    label="Shares"
                    value={Number(holding.quantity ?? 0).toLocaleString()}
                  />
                  <WebMetric label="Gain" value={formatCurrency(gain)} />
                </View>
                <View style={styles.holdingActionRow}>
                  <Pressable
                    onPress={() => onOpenTrade(symbol)}
                    style={styles.cashOutPill}
                  >
                    <Text style={styles.cashOutPillText}>Trade</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setCashOutHolding(holding)}
                    style={styles.cashOutPill}
                  >
                    <Text style={styles.cashOutPillText}>Sell</Text>
                  </Pressable>
                </View>
                <View style={styles.allocationTrack}>
                  <View
                    style={[
                      styles.allocationFill,
                      { width: `${Math.min(100, Math.max(0, allocation))}%` },
                    ]}
                  />
                </View>
              </View>
            );
          })
        ) : (
          <EmptyState text="Bought stocks will appear here." />
        )}
        {holdings.length > 5 ? (
          <Pressable onPress={() => setShowAllHoldings(true)} style={styles.moreButton}>
            <Text style={styles.moreButtonText}>More holdings</Text>
          </Pressable>
        ) : null}
      </PlainSection>

      <RowsModal
        isOpen={showAllHoldings}
        onClose={() => setShowAllHoldings(false)}
        title="All holdings"
      >
        {holdings.map((holding) => {
          const symbol = holding.symbol?.toUpperCase() || "??";
          return (
            <Pressable
              key={`all-holding-${holding.id ?? symbol}`}
              onPress={() => {
                setShowAllHoldings(false);
                onOpenTrade(symbol);
              }}
            >
              <WebListRow
                detail={holding.company_name || "No company name"}
                label={symbol}
                value={formatCurrency(getHoldingValue(holding))}
              />
            </Pressable>
          );
        })}
      </RowsModal>

      <CashOutModal
        accessToken={accessToken}
        holding={cashOutHolding}
        isOnline={isOnline}
        onClose={() => setCashOutHolding(null)}
        onComplete={() => {
          setMessage(`Sold ${cashOutHolding?.symbol ?? "position"}.`);
          setCashOutHolding(null);
          void load(true);
        }}
      />

      <View
        onLayout={(event) => onHistoryLayout(event.nativeEvent.layout.y)}
        style={styles.stack}
      >
        <PlainSection title="Transaction history" meta={`${account.trades.length} trades`}>
          {account.trades.length ? (
            account.trades.slice(0, 5).map((trade) => (
              <Pressable
                key={trade.id}
                onPress={() => {
                  if (trade.symbol) onOpenTrade(trade.symbol);
                }}
              >
                <WebListRow
                  detail={`${Number(trade.quantity ?? 0).toLocaleString()} sh at ${formatCurrency(
                    trade.price,
                  )}`}
                  label={`${trade.side === "sell" ? "Sold" : "Bought"} ${trade.symbol}`}
                  value={`${trade.side === "sell" ? "+" : "-"}${formatCurrency(
                    trade.total_amount,
                  )}`}
                />
              </Pressable>
            ))
          ) : (
            <EmptyState text="Trades will appear here." />
          )}
          {account.trades.length > 5 ? (
            <Pressable onPress={() => setShowAllTrades(true)} style={styles.moreButton}>
              <Text style={styles.moreButtonText}>More transactions</Text>
            </Pressable>
          ) : null}
        </PlainSection>
      </View>

      <RowsModal
        isOpen={showAllTrades}
        onClose={() => setShowAllTrades(false)}
        title="All transactions"
      >
        {account.trades.map((trade) => (
          <Pressable
            key={`all-trade-${trade.id}`}
            onPress={() => {
              setShowAllTrades(false);
              if (trade.symbol) onOpenTrade(trade.symbol);
            }}
          >
            <WebListRow
              detail={`${Number(trade.quantity ?? 0).toLocaleString()} sh at ${formatCurrency(
                trade.price,
              )}`}
              label={`${trade.side === "sell" ? "Sold" : "Bought"} ${trade.symbol}`}
              value={`${trade.side === "sell" ? "+" : "-"}${formatCurrency(
                trade.total_amount,
              )}`}
            />
          </Pressable>
        ))}
      </RowsModal>

      <FriendsFeaturePanel
        accessToken={accessToken}
        isGuest={isGuest}
        isOnline={isOnline}
        onOpenTrade={onOpenTrade}
        onRequestSaveProgress={onRequestSaveProgress}
      />

      <AchievementsFeaturePanel accessToken={accessToken} />

      <PlainSection title="Account notes" meta="Profile">
        <SettingsInfoRow label="User id" value={accountPayload.user.id.slice(0, 8)} />
        <SettingsInfoRow
          label="Connections"
          value={accountPayload.friendships.length.toLocaleString()}
        />
        <SettingsInfoRow label="Holdings" value={account.holdings.length.toLocaleString()} />
        <SettingsInfoRow label="Trades" value={account.trades.length.toLocaleString()} />
      </PlainSection>
      {message ? <Text style={styles.messageText}>{message}</Text> : null}
    </View>
  );
}

function FriendsFeaturePanel({
  accessToken,
  isGuest = false,
  isOnline,
  onOpenTrade,
  onRequestSaveProgress,
}: {
  accessToken: string;
  isGuest?: boolean;
  isOnline: boolean;
  onOpenTrade: (symbol: string) => void;
  onRequestSaveProgress?: (reason: string) => void;
}) {
  const [payload, setPayload] = useState<MobileFriends | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FriendSearchResult[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [showAllFriends, setShowAllFriends] = useState(false);

  function load() {
    getMobileFriends(accessToken)
      .then(setPayload)
      .catch(() => setPayload(null));
  }

  useEffect(() => {
    load();
  }, [accessToken]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    const timeout = setTimeout(() => {
      searchFriends(accessToken, query)
        .then((nextResults) => setResults(nextResults.slice(0, 7)))
        .catch(() => setResults([]));
    }, 250);

    return () => clearTimeout(timeout);
  }, [accessToken, query]);

  async function run(action: () => Promise<unknown>, success: string) {
    if (!isOnline) {
      setNotice("Friend actions are unavailable while offline.");
      return;
    }

    setBusy(true);
    setNotice("");

    try {
      await action();
      setNotice(success);
      setQuery("");
      setResults([]);
      load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Friends update failed.");
    } finally {
      setBusy(false);
    }
  }

  const profileById = new Map(
    (payload?.profiles ?? [])
      .filter((profile) => profile.auth_user_id)
      .map((profile) => [profile.auth_user_id as string, profile]),
  );
  const accepted = (payload?.friendships ?? []).filter(
    (friendship) => friendship.status === "accepted",
  );
  const incoming = (payload?.friendships ?? []).filter(
    (friendship) =>
      friendship.status === "pending" && friendship.addressee_id === payload?.userId,
  );
  const outgoing = (payload?.friendships ?? []).filter(
    (friendship) =>
      friendship.status === "pending" && friendship.requester_id === payload?.userId,
  );
  const friendEntries = accepted.map((friendship) => {
    const friendId =
      friendship.requester_id === payload?.userId
        ? friendship.addressee_id
        : friendship.requester_id;

    return {
      addedAt: friendship.updated_at ?? friendship.created_at,
      friendId,
      friendship,
      profile: friendId ? profileById.get(friendId) : null,
    };
  });
  const activeFriendIds = new Set(friendEntries.map((entry) => entry.friendId));
  const friendTrades = (payload?.trades ?? []).filter((trade) =>
    trade.user_id ? activeFriendIds.has(trade.user_id) : false,
  );

  if (isGuest) {
    return (
      <View style={styles.webSection}>
        <Text style={styles.webTitle}>Friends</Text>
        <Text style={styles.cardCopy}>
          Create a free account to add friends, send requests, and compare progress.
        </Text>
        <Pressable
          onPress={() => onRequestSaveProgress?.(GUEST_ACCOUNT_REQUIRED_MESSAGE)}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Create account</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.webSection}>
      <View style={styles.webSectionHeader}>
        <View style={styles.rowMain}>
          <Text style={styles.webTitle}>Friends</Text>
          <Text style={styles.cardCopy}>
            Add friends, manage requests, and keep an eye on network trades.
          </Text>
        </View>
      </View>

      <View style={styles.webSearch}>
        <Text style={styles.searchFallback}>S</Text>
        <TextInput
          autoCapitalize="none"
          onChangeText={setQuery}
          placeholder="Search by name or email"
          placeholderTextColor="#8D99AD"
          style={styles.searchInput}
          value={query}
        />
      </View>

      {results.length ? (
        <View style={styles.searchResultsPanel}>
          {results.map((profile) => (
            <Pressable
              disabled={busy || !profile.auth_user_id || !isOnline}
              key={profile.auth_user_id}
              onPress={() =>
                void run(
                  () => sendFriendRequest(accessToken, profile.auth_user_id),
                  "Friend request sent.",
                )
              }
            >
              <WebListRow
                detail="Trader profile"
                label={getProfileDisplayName(profile)}
                value="Add"
              />
            </Pressable>
          ))}
        </View>
      ) : null}

      {notice ? <Text style={styles.messageText}>{notice}</Text> : null}
      {!isOnline ? (
        <Text style={styles.messageText}>Friend actions are unavailable while offline.</Text>
      ) : null}

      <PlainSection title="Friend activity" meta={`${friendTrades.length} trades`}>
        {friendTrades.slice(0, 5).map((trade) => {
          const profile = trade.user_id ? profileById.get(trade.user_id) : null;

          return (
            <Pressable
              key={`friend-trade-${trade.id}`}
              onPress={() => {
                if (trade.symbol) onOpenTrade(trade.symbol);
              }}
            >
              <WebListRow
                detail={`${formatShortDate(trade.created_at)} · ${
                  trade.side === "sell" ? "Sold" : "Bought"
                } ${Number(trade.quantity ?? 0).toLocaleString()} sh of ${trade.symbol}`}
                label={getProfileDisplayName(profile)}
                value={`${trade.side === "sell" ? "Sold" : "Bought"} ${formatCurrency(
                  trade.total_amount,
                )}`}
              />
            </Pressable>
          );
        })}
        {!friendTrades.length ? (
          <EmptyState text="Friend trades will appear after accepted friends place orders and the friend-trade RLS policy is installed." />
        ) : null}
        {friendTrades.length > 5 ? (
          <Pressable
            onPress={() => setShowAllActivity(true)}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>View all</Text>
          </Pressable>
        ) : null}
      </PlainSection>

      <PlainSection title="Friends list" meta={`${friendEntries.length} friends`}>
        {friendEntries.slice(0, 5).map((entry) => (
          <FriendRow
            key={entry.friendship.id}
            label={getProfileDisplayName(entry.profile)}
            disabled={busy || !isOnline}
            onRemove={() =>
              void run(
                () => removeFriendRequest(accessToken, entry.friendship.id),
                "Friend removed.",
              )
            }
            value={`Date Added: ${formatShortDate(entry.addedAt)}`}
          />
        ))}
        {!friendEntries.length ? <EmptyState text="No accepted friends yet." /> : null}
        {friendEntries.length > 5 ? (
          <Pressable onPress={() => setShowAllFriends(true)} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>View all</Text>
          </Pressable>
        ) : null}
      </PlainSection>

      <PlainSection title="Friend requests" meta={`${incoming.length} incoming`}>
        {incoming.map((request) => (
          <View key={request.id} style={styles.friendRequestCard}>
            <Text style={styles.rowLabel}>
              {getProfileDisplayName(
                request.requester_id ? profileById.get(request.requester_id) : null,
              )}
            </Text>
            <Text style={styles.rowDetail}>Incoming request</Text>
            <View style={styles.actionRow}>
              <Pressable
                disabled={busy || !isOnline}
                onPress={() =>
                  void run(
                    () => respondToFriendRequest(accessToken, request.id, "accepted"),
                    "Friend request accepted.",
                  )
                }
                style={styles.miniPrimaryButton}
              >
                <Text style={styles.miniPrimaryText}>Accept</Text>
              </Pressable>
              <Pressable
                disabled={busy || !isOnline}
                onPress={() =>
                  void run(
                    () => respondToFriendRequest(accessToken, request.id, "declined"),
                    "Request declined.",
                  )
                }
                style={styles.miniMutedButton}
              >
                <Text style={styles.secondaryButtonText}>Decline</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {!incoming.length ? <EmptyState text="No incoming requests." /> : null}
      </PlainSection>

      <PlainSection title="Sent requests" meta={`${outgoing.length} pending`}>
        {outgoing.map((request) => (
          <WebListRow
            detail="Pending"
            key={request.id}
            label={getProfileDisplayName(
              request.addressee_id ? profileById.get(request.addressee_id) : null,
            )}
          />
        ))}
        {!outgoing.length ? <EmptyState text="No sent requests." /> : null}
      </PlainSection>

      <RowsModal
        isOpen={showAllActivity}
        onClose={() => setShowAllActivity(false)}
        title="All friend activity"
      >
        {friendTrades.map((trade) => {
          const profile = trade.user_id ? profileById.get(trade.user_id) : null;

          return (
            <Pressable
              key={`all-friend-trade-${trade.id}`}
              onPress={() => {
                if (trade.symbol) {
                  setShowAllActivity(false);
                  onOpenTrade(trade.symbol);
                }
              }}
            >
              <WebListRow
                detail={`${formatShortDate(trade.created_at)} · ${
                  trade.side === "sell" ? "Sold" : "Bought"
                } ${Number(trade.quantity ?? 0).toLocaleString()} sh of ${trade.symbol}`}
                label={getProfileDisplayName(profile)}
                value={`${trade.side === "sell" ? "Sold" : "Bought"} ${formatCurrency(
                  trade.total_amount,
                )}`}
              />
            </Pressable>
          );
        })}
      </RowsModal>

      <RowsModal
        isOpen={showAllFriends}
        onClose={() => setShowAllFriends(false)}
        title="All friends"
      >
        {friendEntries.map((entry) => (
          <FriendRow
            key={`all-friend-${entry.friendship.id}`}
            label={getProfileDisplayName(entry.profile)}
            disabled={busy || !isOnline}
            onRemove={() =>
              void run(
                () => removeFriendRequest(accessToken, entry.friendship.id),
                "Friend removed.",
              )
            }
            value={`Date Added: ${formatShortDate(entry.addedAt)}`}
          />
        ))}
      </RowsModal>
    </View>
  );
}

function AchievementsFeaturePanel({ accessToken }: { accessToken: string }) {
  const [payload, setPayload] = useState<MobileAchievements | null>(null);
  const [showAllAchievements, setShowAllAchievements] = useState(false);
  const unlocked = new Map(
    (payload?.earned ?? [])
      .filter((item) => item.achievement_id !== null)
      .map((item) => [item.achievement_id as number, item.achieved_at]),
  );

  useEffect(() => {
    getMobileAchievements(accessToken)
      .then(setPayload)
      .catch(() => setPayload(null));
  }, [accessToken]);

  return (
    <PlainSection
      meta={`${unlocked.size}/${payload?.achievements.length ?? 0}`}
      title="Achievements"
    >
      {(payload?.achievements ?? []).slice(0, 5).map((achievement) => {
        const unlockedAt = unlocked.get(achievement.id);

        return (
          <View
            key={achievement.id}
            style={[
              styles.achievementRow,
              !unlockedAt ? styles.achievementRowLocked : null,
            ]}
          >
            <PixelIcon path={achievementIconPath(achievement.icon, achievement.slug)} size={36} />
            <View style={styles.rowMain}>
              <Text style={styles.rowLabel}>{achievement.name || "Achievement"}</Text>
              <Text style={styles.rowDetail}>
                {achievement.description ||
                  "Complete more account activity to unlock this."}
              </Text>
            </View>
            <Text style={styles.achievementStatus}>
              {unlockedAt
                ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}`
                : "Locked"}
            </Text>
          </View>
        );
      })}
      {payload && !payload.achievements.length ? (
        <EmptyState text="Run the MVP Supabase SQL script to seed achievements." />
      ) : null}
      {!payload ? <EmptyState text="Achievements are loading." /> : null}
      {(payload?.achievements.length ?? 0) > 5 ? (
        <Pressable onPress={() => setShowAllAchievements(true)} style={styles.moreButton}>
          <Text style={styles.moreButtonText}>More achievements</Text>
        </Pressable>
      ) : null}
      <RowsModal
        isOpen={showAllAchievements}
        onClose={() => setShowAllAchievements(false)}
        title="All achievements"
      >
        {(payload?.achievements ?? []).map((achievement) => {
          const unlockedAt = unlocked.get(achievement.id);

          return (
            <View
              key={`all-achievement-${achievement.id}`}
              style={[
                styles.achievementRow,
                !unlockedAt ? styles.achievementRowLocked : null,
              ]}
            >
              <PixelIcon path={achievementIconPath(achievement.icon, achievement.slug)} size={36} />
              <View style={styles.rowMain}>
                <Text style={styles.rowLabel}>{achievement.name || "Achievement"}</Text>
                <Text style={styles.rowDetail}>
                  {achievement.description ||
                    "Complete more account activity to unlock this."}
                </Text>
              </View>
              <Text style={styles.achievementStatus}>
                {unlockedAt
                  ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}`
                  : "Locked"}
              </Text>
            </View>
          );
        })}
      </RowsModal>
    </PlainSection>
  );
}

function FriendRow({
  disabled = false,
  label,
  onRemove,
  value,
}: {
  disabled?: boolean;
  label: string;
  onRemove: () => void;
  value: string;
}) {
  return (
    <View style={styles.friendRow}>
      <View style={styles.webLogo}>
        <Text style={styles.webLogoText}>{label.slice(0, 2).toUpperCase()}</Text>
      </View>
      <View style={styles.rowMain}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowDetail}>{value}</Text>
      </View>
      <Pressable disabled={disabled} onPress={onRemove} style={[styles.removeCircle, disabled ? styles.disabled : null]}>
        <Text style={styles.removeCircleText}>x</Text>
      </Pressable>
    </View>
  );
}

function RowsModal({
  children,
  isOpen,
  onClose,
  title,
}: {
  children: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  title: string;
}) {
  return (
    <Modal animationType="fade" transparent visible={isOpen}>
      <SafeAreaView style={styles.modalScrim}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Pressable onPress={onClose} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>x</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalRows}>{children}</ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function getProfileDisplayName(profile?: Profile | FriendSearchResult | null) {
  const fullName = [profile?.["First Name"], profile?.["Last Name"]]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return fullName || profile?.email || "Trader";
}

function formatShortDate(value?: string | null) {
  if (!value) {
    return "Unknown";
  }

  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function SettingsScreen({
  accessToken,
  email,
  isGuest = false,
  isOnline,
  onRequestSaveProgress,
}: {
  accessToken: string;
  email: string;
  isGuest?: boolean;
  isOnline: boolean;
  onRequestSaveProgress?: (reason: string) => void;
}) {
  const [settings, setSettings] = useState<MobileSettings | null>(null);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState("");
  const [newEmail, setNewEmail] = useState(email);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [campusEmail, setCampusEmail] = useState("");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const settingsPasswordRequirements = [
    { label: "At least 10 characters", met: newPassword.length >= 10 },
    { label: "One uppercase letter", met: /[A-Z]/.test(newPassword) },
    { label: "One lowercase letter", met: /[a-z]/.test(newPassword) },
    { label: "One number", met: /[0-9]/.test(newPassword) },
    { label: "One symbol", met: /[^A-Za-z0-9]/.test(newPassword) },
    {
      label: "Passwords match",
      met: Boolean(newPassword) && newPassword === confirmPassword,
    },
  ];
  const isSettingsPasswordReady = settingsPasswordRequirements.every(
    (requirement) => requirement.met,
  );

  useEffect(() => {
    getMobileSettings(accessToken)
      .then((nextSettings) => {
        setSettings(nextSettings);
        setFirstName(nextSettings.profile?.["First Name"] ?? "");
        setLastName(nextSettings.profile?.["Last Name"] ?? "");
        setAge(String(nextSettings.profile?.age ?? ""));
        setNewEmail(nextSettings.userEmail || email);
        setCampusEmail(nextSettings.campusStatus?.pendingEmail ?? "");
      })
      .catch(() => setSettings(null));
  }, [accessToken]);

  async function runSettingsAction(body: Record<string, unknown>) {
    if (!isOnline) {
      setSettingsMessage("Settings actions are unavailable while offline.");
      return;
    }

    try {
      const response = await updateMobileSettings(accessToken, body);
      setSettingsMessage(response.message);
      if (body.action === "delete-account") {
        await signOut();
        return;
      }
      const nextSettings = await getMobileSettings(accessToken);
      setSettings(nextSettings);
    } catch (error) {
      setSettingsMessage(
        error instanceof Error ? error.message : "Unable to update settings.",
      );
    }
  }

  return (
    <View style={styles.stack}>
      <View style={styles.webSection}>
        <Text style={styles.tradePageTitle}>Settings</Text>
        <Text style={styles.cardCopy}>{isGuest ? "Guest mode" : email}</Text>
        {!isOnline ? (
          <Text style={styles.messageText}>Settings actions are unavailable while offline.</Text>
        ) : null}
        {isGuest ? (
          <View style={styles.guestSettingsCard}>
            <Text style={styles.guestSettingsTitle}>Save your progress</Text>
            <Text style={styles.cardCopy}>
              Create a free account to keep your portfolio, trades, and achievements across devices.
            </Text>
            <Pressable
              onPress={() => onRequestSaveProgress?.("Create a free account to save your progress.")}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Create account</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable onPress={() => void signOut()} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>{isGuest ? "Leave guest mode" : "Logout"}</Text>
        </Pressable>
      </View>

      <PlainSection title="Account" meta="Security">
        <View style={styles.settingsRows}>
          <SettingsInfoRow
            label="Created"
            value={formatDisplayDate(settings?.accountCreatedAt)}
          />
          <SettingsInfoRow
            label="Last sign in"
            value={formatDisplayDate(settings?.lastSignInAt)}
          />
          <SettingsInfoRow
            label="Login methods"
            value={String(settings?.identitiesCount || 1)}
          />
        </View>
      </PlainSection>

      <PlainSection title="Activity" meta="Portfolio">
        <View style={styles.webMetricGrid}>
          <WebMetric
            label="Holdings"
            value={(settings?.holdingsCount ?? 0).toLocaleString()}
          />
          <WebMetric
            label="Trades"
            value={(settings?.tradesCount ?? 0).toLocaleString()}
          />
        </View>
      </PlainSection>

      {!isGuest ? (
      <>
      <View style={styles.webSection}>
        <View style={styles.settingsSectionHeader}>
          <Text style={styles.webTitle}>Personal details</Text>
          <Pressable
            onPress={() => setIsEditingProfile((value) => !value)}
            style={styles.settingsActionButton}
          >
            <Text style={styles.settingsActionText}>
              {isEditingProfile ? "Cancel" : "Update"}
            </Text>
          </Pressable>
        </View>
        {!isEditingProfile ? (
          <View style={styles.settingsRows}>
            <SettingsInfoRow
              label="Name"
              value={[firstName, lastName].filter(Boolean).join(" ") || "Trader"}
            />
            <SettingsInfoRow label="Email" value={settings?.userEmail || email || "Not set"} />
            <SettingsInfoRow label="Age" value={age ? String(age) : "Not set"} />
          </View>
        ) : (
          <View style={styles.settingsForm}>
        <View style={styles.webMetricGrid}>
          <TextInput
            onChangeText={setFirstName}
            placeholder="First name"
            placeholderTextColor="#8D99AD"
            style={styles.input}
            value={firstName}
          />
          <TextInput
            onChangeText={setLastName}
            placeholder="Last name"
            placeholderTextColor="#8D99AD"
            style={styles.input}
            value={lastName}
          />
        </View>
        <TextInput
          keyboardType="number-pad"
          onChangeText={setAge}
          placeholder="Age"
          placeholderTextColor="#8D99AD"
          style={styles.input}
          value={age}
        />
        <Pressable
          disabled={!isOnline}
          onPress={() =>
            void runSettingsAction({
              action: "profile",
              age,
              firstName,
              lastName,
            })
          }
          style={[styles.primaryButton, !isOnline ? styles.disabled : null]}
        >
          <Text style={styles.primaryButtonText}>Save profile</Text>
        </Pressable>
          </View>
        )}
      </View>

      <View style={styles.webSection}>
        <Text style={styles.webTitle}>Login and security</Text>
        <SettingsActionRow
          actionLabel={isEditingEmail ? "Cancel" : "Update"}
          label="Email address"
          onAction={() => setIsEditingEmail((value) => !value)}
          value={settings?.userEmail || email || "Not set"}
        />
        {isEditingEmail ? (
          <View style={styles.settingsForm}>
        <TextInput
          autoCapitalize="none"
          keyboardType="email-address"
          onChangeText={setNewEmail}
          placeholder="New email address"
          placeholderTextColor="#8D99AD"
          style={styles.input}
          value={newEmail}
        />
        <Pressable
          disabled={!isOnline}
          onPress={() =>
            void runSettingsAction({
              action: "email",
              email: newEmail,
            })
          }
          style={[styles.secondaryButton, !isOnline ? styles.disabled : null]}
        >
          <Text style={styles.secondaryButtonText}>Update email</Text>
        </Pressable>
          </View>
        ) : null}
        <SettingsActionRow
          actionLabel={isEditingPassword ? "Cancel" : "Update"}
          label="Password"
          onAction={() => setIsEditingPassword((value) => !value)}
          value="Use a reset link or update it from this device."
        />
        {isEditingPassword ? (
          <View style={styles.settingsForm}>
        <TextInput
          autoCapitalize="none"
          onChangeText={setNewPassword}
          placeholder="New password"
          placeholderTextColor="#8D99AD"
          secureTextEntry
          style={styles.input}
          value={newPassword}
        />
        <TextInput
          autoCapitalize="none"
          onChangeText={setConfirmPassword}
          placeholder="Confirm new password"
          placeholderTextColor="#8D99AD"
          secureTextEntry
          style={styles.input}
          value={confirmPassword}
        />
        <View style={styles.passwordChecklist}>
          {settingsPasswordRequirements.map((requirement) => (
            <View key={requirement.label} style={styles.passwordRequirement}>
              <Text
                style={[
                  styles.passwordMark,
                  requirement.met ? styles.passwordMarkMet : null,
                ]}
              >
                {requirement.met ? "OK" : "-"}
              </Text>
              <Text style={styles.passwordRequirementText}>{requirement.label}</Text>
            </View>
          ))}
        </View>
        <Pressable
          disabled={!isSettingsPasswordReady || !isOnline}
          onPress={() =>
            void runSettingsAction({
              action: "password",
              confirmPassword,
              password: newPassword,
            })
          }
          style={[styles.secondaryButton, !isSettingsPasswordReady || !isOnline ? styles.disabled : null]}
        >
          <Text style={styles.secondaryButtonText}>Update password</Text>
        </Pressable>
          </View>
        ) : null}
        <View style={styles.settingsResetRow}>
          <View style={styles.rowMain}>
            <Text style={styles.rowLabel}>Password reset</Text>
            <Text style={styles.rowDetail}>Send a reset link to your current email.</Text>
          </View>
          <Pressable
            disabled={!isOnline}
            onPress={() => void runSettingsAction({ action: "reset-password" })}
            style={[styles.settingsActionButton, !isOnline ? styles.disabled : null]}
          >
            <Text style={styles.settingsActionText}>Email reset link</Text>
          </Pressable>
        </View>
        {settingsMessage ? <Text style={styles.messageText}>{settingsMessage}</Text> : null}
      </View>

      <View style={styles.webSection}>
        <Text style={styles.webTitle}>Campus arena</Text>
        <Text style={styles.cardCopy}>
          Verify a school email to enter private campus leaderboards and live
          competitions.
        </Text>
        {settings?.campusStatus?.campus ? (
          <View style={styles.verifiedCampusCard}>
            <Text style={styles.verifiedCampusEyebrow}>Verified campus</Text>
            <Text style={styles.verifiedCampusTitle}>
              {settings.campusStatus.campus.name}
            </Text>
            <Text style={styles.rowDetail}>
              {settings.campusStatus.campus.domain} -{" "}
              {settings.campusStatus.verifiedEmail || "Verified email"}
            </Text>
          </View>
        ) : null}
        {settings?.campusStatus?.campus ? (
          <Text style={styles.cardCopy}>
            Need to switch schools? Verifying a new campus email confirms the
            switch and replaces current campus leaderboard access.
          </Text>
        ) : null}
        <TextInput
          autoCapitalize="none"
          keyboardType="email-address"
          onChangeText={setCampusEmail}
          placeholder={
            settings?.campusStatus?.campus
              ? "New school email address"
              : "you@university.edu"
          }
          placeholderTextColor="#8D99AD"
          style={styles.input}
          value={campusEmail}
        />
        {settings?.campusStatus?.pendingEmail ? (
          <Text style={styles.rowDetail}>
            Verification pending for {settings.campusStatus.pendingEmail}.
          </Text>
        ) : null}
        <Pressable
          disabled={!isOnline}
          onPress={() =>
            void runSettingsAction({
              action: "campus",
              campusEmail,
            })
          }
          style={[styles.secondaryButton, !isOnline ? styles.disabled : null]}
        >
          <Text style={styles.secondaryButtonText}>
            {settings?.campusStatus?.campus
              ? "Verify and switch campus"
              : "Verify campus email"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.settingsDangerSection}>
        <View style={styles.settingsSectionHeader}>
          <View style={styles.rowMain}>
          <Text style={styles.dangerTitle}>Delete account</Text>
          <Text style={styles.cardCopy}>
              Permanently remove your profile, portfolio, trades, campus access,
              achievements, and sign-in account.
          </Text>
          </View>
          <Pressable
            onPress={() => setIsDeleteModalOpen(true)}
            style={styles.dangerOutlineButton}
          >
            <Text style={styles.dangerOutlineText}>Delete account</Text>
          </Pressable>
        </View>
      </View>

      <DeleteAccountModal
        confirmation={deleteConfirmation}
        isOpen={isDeleteModalOpen}
        isOnline={isOnline}
        onChangeConfirmation={setDeleteConfirmation}
        onClose={() => {
          setDeleteConfirmation("");
          setIsDeleteModalOpen(false);
        }}
        onDelete={() =>
          void runSettingsAction({
            action: "delete-account",
            confirmation: deleteConfirmation,
          })
        }
      />
      </>
      ) : null}

      <View style={styles.webSection}>
        <View style={styles.settingsSectionHeader}>
          <View style={styles.rowMain}>
            <Text style={styles.webTitle}>Product tour</Text>
            <Text style={styles.cardCopy}>
              Relaunch the StockZeo walkthrough whenever you want a quick refresher.
            </Text>
          </View>
          <Pressable
            onPress={() => setIsOnboardingOpen(true)}
            style={styles.settingsActionButton}
          >
            <Text style={styles.settingsActionText}>Open onboarding</Text>
          </Pressable>
        </View>
      </View>

      <OnboardingFlowModal
        accessToken={accessToken}
        canSkip
        initialOpen={isOnboardingOpen}
        isOnline={isOnline}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={() => {
          setSettingsMessage("Welcome tour completed.");
          void getMobileSettings(accessToken).then(setSettings).catch(() => undefined);
        }}
      />

      <PlainSection title="Support" meta="Stockzeo.com">
        <Pressable
          onPress={() => void openExternalUrl(`${stockzeoApiUrl}/support`)}
          style={styles.moreButton}
        >
          <Text style={styles.moreButtonText}>Launch support</Text>
        </Pressable>
      </PlainSection>
    </View>
  );
}

function NativeTabBar({
  activeTab,
  onChange,
}: {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
}) {
  return (
    <SafeAreaView edges={["bottom"]} style={styles.tabSafeArea}>
      <View style={styles.tabBar}>
        {tabs.map((tab) => {
          const active = tab.key === activeTab;

          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              key={tab.key}
              onPress={() => onChange(tab.key)}
              style={[styles.tabItem, active ? styles.activeTabItem : null]}
            >
              <PixelIcon
                path={active ? tab.activeIcon : tab.inactiveIcon}
                size={32}
                style={active ? styles.activePixelIcon : styles.inactivePixelIcon}
              />
              <Text style={[styles.tabLabel, active ? styles.activeTabText : null]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function PixelIcon({
  path,
  size,
  style,
}: {
  path: string;
  size: number;
  style?: object;
}) {
  const source = localPixelAssets[path] ?? { uri: `${stockzeoApiUrl}${path}` };

  return (
    <Image
      source={source}
      style={[{ height: size, width: size }, style]}
    />
  );
}

function PlainSection({
  children,
  meta,
  title,
}: {
  children: React.ReactNode;
  meta?: string;
  title: string;
}) {
  return (
    <View style={styles.plainSection}>
      <View style={styles.plainSectionHeader}>
        <Text style={styles.plainTitle}>{title}</Text>
        {meta ? <Text style={styles.plainMeta}>{meta}</Text> : null}
      </View>
      <View style={styles.plainRows}>{children}</View>
    </View>
  );
}

function WebMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.webMetric}>
      <Text style={styles.webMetricLabel}>{label}</Text>
      <Text style={styles.webMetricValue}>{value}</Text>
    </View>
  );
}

function ActionTile({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={styles.actionTile}>
      <PixelIcon path={icon} size={48} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function formatChallengeLabel(value?: string | null) {
  return value
    ? value
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ")
    : "Beginner";
}

function getChallengeStats(snapshot: ChallengeSnapshot) {
  const challenge = snapshot.challenge;
  const bankroll = Number(challenge?.starting_cash ?? 100);
  const equity = Number(snapshot.account?.total_value ?? bankroll);
  const target = Number(challenge?.objective_amount ?? 0);
  const progress =
    target > 0 && snapshot.account
      ? Math.min(100, Math.max(0, ((equity - bankroll) / target) * 100))
      : snapshot.completed
        ? 100
        : 0;

  return { bankroll, equity, progress };
}

function getChallengeStatus(snapshot: ChallengeSnapshot) {
  if (snapshot.completed) return "Complete";
  if (snapshot.account) return "Active";
  return snapshot.challenge?.scope === "campus" ? "Locked" : "Open";
}

function ChallengeFeaturedCard({
  onPress,
  snapshot,
}: {
  onPress: () => void;
  snapshot: ChallengeSnapshot;
}) {
  const stats = getChallengeStats(snapshot);
  const challenge = snapshot.challenge;

  return (
    <Pressable onPress={onPress} style={styles.featuredChallengeCard}>
      <PixelIcon path={challengeIconPath(challenge)} size={48} />
      <View style={styles.rowMain}>
        <Text style={styles.challengeCardTitle}>{challenge?.title || "Challenge"}</Text>
        <Text numberOfLines={2} style={styles.cardCopy}>
          {challenge?.description || challenge?.subtitle || "Challenge"}
        </Text>
      </View>
      <View style={styles.challengeCardFooter}>
        <ChallengeProgress value={stats.progress} />
        <WebMetric label="Bankroll" value={formatCurrency(stats.bankroll)} />
        <WebMetric
          label="Players"
          value={(snapshot.globalLeaderboard.length || 0).toLocaleString()}
        />
      </View>
      <View style={styles.challengeEnterButton}>
        <Text style={styles.challengeEnterText}>
          {snapshot.account ? "Resume challenge" : "Enter challenge"}
        </Text>
      </View>
    </Pressable>
  );
}

function ChallengeRailTile({
  onPress,
  snapshot,
}: {
  onPress: () => void;
  snapshot: ChallengeSnapshot;
}) {
  const stats = getChallengeStats(snapshot);
  const challenge = snapshot.challenge;
  const status = getChallengeStatus(snapshot);
  const progressLabel = snapshot.account || snapshot.completed
    ? `${Math.round(snapshot.completed ? 100 : stats.progress)}%`
    : status;

  return (
    <Pressable onPress={onPress} style={styles.challengeRailTile}>
      <View style={styles.trendingCardTop}>
        <View style={styles.challengeIconBox}>
          <PixelIcon path={challengeIconPath(challenge)} size={44} />
        </View>
        <Text
          style={[
            styles.challengeStatusText,
            status === "Locked" ? styles.negative : styles.positive,
          ]}
        >
          {progressLabel}
        </Text>
      </View>
      <View>
        <Text numberOfLines={1} style={styles.challengeTileTitle}>
          {challenge?.title || "Challenge"}
        </Text>
        <Text numberOfLines={1} style={styles.rowDetail}>
          {challenge?.subtitle || "Challenge"}
        </Text>
        <Text style={styles.challengeCategoryText}>
          {formatChallengeLabel(challenge?.category)}
        </Text>
        <View style={styles.challengeTileFooter}>
          <Text style={styles.rowValue}>{formatCurrency(stats.bankroll)}</Text>
          <Text style={styles.challengeDifficultyText}>
            {formatChallengeLabel(challenge?.difficulty || "rookie")}
          </Text>
        </View>
      </View>
      <View style={styles.challengeProgressTrack}>
        <View
          style={[
            styles.challengeProgressFill,
            { width: `${Math.min(100, snapshot.completed ? 100 : stats.progress)}%` },
          ]}
        />
      </View>
    </Pressable>
  );
}

function ChallengeActiveRow({
  onPress,
  snapshot,
}: {
  onPress: () => void;
  snapshot: ChallengeSnapshot;
}) {
  const stats = getChallengeStats(snapshot);
  const rank = snapshot.globalLeaderboard.find((entry) => entry.isCurrentUser)?.rank;

  return (
    <Pressable onPress={onPress} style={styles.challengeActiveRow}>
      <View style={styles.ruleRow}>
        <PixelIcon path={challengeIconPath(snapshot.challenge)} size={36} />
        <View style={styles.rowMain}>
          <Text style={styles.rowLabel}>{snapshot.challenge?.title || "Challenge"}</Text>
          <Text style={styles.rowDetail}>{formatCurrency(stats.equity)} equity</Text>
        </View>
        <Text style={styles.positive}>{rank ? `#${rank}` : "Active"}</Text>
      </View>
      <ChallengeProgress value={stats.progress} />
    </Pressable>
  );
}

function ChallengeUtilityBlock({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) {
  return (
    <View style={styles.challengeUtilityBlock}>
      <Text style={styles.plainTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ChallengeProgress({ value }: { value: number }) {
  return (
    <View>
      <Text style={styles.challengeProgressText}>{Math.round(value)}%</Text>
      <View style={styles.challengeProgressTrack}>
        <View
          style={[
            styles.challengeProgressFill,
            { width: `${Math.min(100, Math.max(0, value))}%` },
          ]}
        />
      </View>
    </View>
  );
}

function ChallengeDetailModal({
  account,
  busy,
  isOnline,
  isOpen,
  message,
  onClose,
  onJoin,
  onLeave,
  onTrade,
  progress,
  selected,
}: {
  account: ChallengeSnapshot["account"] | undefined;
  busy: boolean;
  isOnline: boolean;
  isOpen: boolean;
  message: string;
  onClose: () => void;
  onJoin: () => void;
  onLeave: () => void;
  onTrade: () => void;
  progress: number;
  selected: ChallengeSnapshot | null;
}) {
  const challenge = selected?.challenge;
  const startingCash = Number(account?.starting_cash ?? challenge?.starting_cash ?? 100);
  const cash = Number(account?.cash_balance ?? startingCash);
  const equity = Number(account?.total_value ?? startingCash);

  return (
    <Modal animationType="none" onRequestClose={onClose} transparent visible={isOpen}>
      <Pressable onPress={onClose} style={styles.modalScrim}>
        <Pressable onPress={() => undefined} style={styles.challengeDetailModal}>
          <View style={styles.modalHeader}>
            <View style={styles.rowMain}>
              <Text style={styles.modalTitle}>
                {challenge?.title || "Challenge"}
              </Text>
              <Text style={styles.modalHelp}>
                {challenge?.description || "Review the challenge details and enter when ready."}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>x</Text>
            </Pressable>
          </View>
          <View style={styles.challengeProgressionPanel}>
            <View style={styles.challengeProgressionHeader}>
              <View style={styles.rowMain}>
                <Text style={styles.plainTitle}>Progression</Text>
                <Text style={styles.rowDetail}>
                  {selected?.completed
                    ? "Complete. Reward collected."
                    : selected?.progress || "Place eligible trades to begin."}
                </Text>
              </View>
              <Text style={styles.challengeProgressionPercent}>
                {selected?.completed ? "100%" : `${Math.round(progress)}%`}
              </Text>
            </View>
            <ChallengeProgress value={selected?.completed ? 100 : progress} />
          </View>
          <View style={styles.webMetricGrid}>
            <WebMetric label="Cash" value={formatCurrency(cash)} />
            <WebMetric label="Equity" value={formatCurrency(equity)} />
          </View>
          <View style={styles.webMetricGrid}>
            <WebMetric label="Starting cash" value={formatCurrency(startingCash)} />
            <WebMetric
              label="Objective"
              value={formatCurrency(challenge?.objective_amount)}
            />
          </View>
          {!isOnline ? (
            <Text style={styles.modalMessage}>Challenge actions are unavailable while offline.</Text>
          ) : null}
          {message ? <Text style={styles.modalMessage}>{message}</Text> : null}
          <View style={styles.modalActions}>
            <Pressable
              disabled={busy || Boolean(account) || !isOnline}
              onPress={onJoin}
              style={[
                styles.modalSubmit,
                busy || account || !isOnline ? styles.disabled : null,
              ]}
            >
              <Text style={styles.modalSubmitText}>
                {account ? "Joined" : "Join challenge"}
              </Text>
            </Pressable>
            {account ? (
              <Pressable
                disabled={busy || !isOnline}
                onPress={onTrade}
                style={[styles.modalSubmit, busy || !isOnline ? styles.disabled : null]}
              >
                <Text style={styles.modalSubmitText}>Trade challenge</Text>
              </Pressable>
            ) : null}
          </View>
          {account ? (
            <Pressable
              disabled={busy || !isOnline}
              onPress={onLeave}
              style={[styles.modalCancel, busy || !isOnline ? styles.disabled : null]}
            >
              <Text style={styles.modalCancelText}>Leave challenge</Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const challengeIconKeys = new Set([
  "bull",
  "campus",
  "coin-stack",
  "graduation",
  "lightning",
  "medal",
  "profit-chart",
  "rocket",
  "shield",
  "stopwatch",
  "trophy",
  "wallet",
]);

const exactChallengeIcons: Record<string, string> = {
  "balanced-basket": "wallet",
  "beat-spy-month": "bull",
  "biggest-loss-month": "shield",
  "blue-chip-trio": "trophy",
  "bounce-back": "shield",
  "budget-stock-cash-out": "coin-stack",
  "campus-beat-spy-month": "graduation",
  "campus-biggest-loss-month": "campus",
  "campus-highest-return-month": "trophy",
  "campus-most-profit-month": "campus",
  "campus-most-profit-today": "graduation",
  "clean-sheet": "shield",
  "close-it-green": "wallet",
  "etf-duo": "profit-chart",
  "etf-easy-mode": "shield",
  "first-green-exit": "profit-chart",
  "fractional-flip": "coin-stack",
  "green-hat-trick": "trophy",
  "highest-return-month": "rocket",
  "mega-cap-step": "bull",
  "most-profit-month": "trophy",
  "most-profit-today": "stopwatch",
  "one-ticker-wonder": "rocket",
  "road-trip-returns": "rocket",
  "steady-hands": "shield",
  "tech-pair": "profit-chart",
  "three-symbol-finish": "medal",
  "tiny-stack-climb": "coin-stack",
  "two-exit-sprint": "lightning",
};

function getChallengeIconKey(subject?: {
  category?: string | null;
  icon_key?: string | null;
  kind?: string | null;
  scope?: string | null;
  slug?: string | null;
} | null) {
  const iconKey = subject?.icon_key?.trim();
  if (iconKey && challengeIconKeys.has(iconKey)) return iconKey;
  if (subject?.slug && exactChallengeIcons[subject.slug]) return exactChallengeIcons[subject.slug];
  if (subject?.scope === "campus" || subject?.category === "campus") return "campus";
  if (subject?.category === "risk") return "shield";
  if (subject?.category === "speed") return "stopwatch";
  if (subject?.category === "profit") return "profit-chart";
  return subject?.kind === "competition" ? "trophy" : "wallet";
}

function challengeIconPath(subject?: Parameters<typeof getChallengeIconKey>[0]) {
  return `/icons/challenge-pixel/${getChallengeIconKey(subject)}.png`;
}

function achievementIconPath(icon?: string | null, slug?: string | null) {
  const key = (icon ?? "").toLowerCase();
  let normalized = "medal";

  if (challengeIconKeys.has(key)) normalized = key;
  else if (slug?.startsWith("goal-")) {
    normalized = getChallengeIconKey({ slug: slug.replace(/^goal-/, "") });
  } else if (key === "gl" || slug === "above-water") normalized = "profit-chart";
  else if (key === "ch" || key === "ct") normalized = "trophy";
  else if (key === "1t") normalized = "lightning";

  return `/icons/challenge-pixel/${normalized}.png`;
}

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/New_York",
    }).format(new Date()),
  );

  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

function DashboardCollectiblesRail({
  achievements,
  userAchievements,
}: {
  achievements: MobileDashboard["achievements"];
  userAchievements: MobileDashboard["userAchievements"];
}) {
  const unlockedAchievements = new Map(
    userAchievements
      .filter((achievement) => achievement.achievement_id !== null)
      .map((achievement) => [String(achievement.achievement_id), achievement.achieved_at]),
  );
  const achievementCount = unlockedAchievements.size;
  const achievementTotal = achievements.length || userAchievements.length;

  return (
    <View style={styles.dashboardUtilityPanel}>
      <PlainSection title="Collectibles" meta="Unlocked achievements">
        <View style={styles.plainSectionHeader}>
          <Text style={styles.rowDetail}>Unlocked achievements</Text>
          <Text style={styles.positive}>
            {achievementCount}/{achievementTotal || 0}
          </Text>
        </View>
        <View style={styles.challengeProgressTrack}>
          <View
            style={[
              styles.challengeProgressFill,
              {
                width: `${
                  achievementTotal
                    ? Math.min(100, (achievementCount / achievementTotal) * 100)
                    : 0
                }%`,
              },
            ]}
          />
        </View>
        {achievements.length ? (
          achievements.slice(0, 3).map((achievement) => {
            const unlockedAt = unlockedAchievements.get(String(achievement.id));

            return (
            <WebListRow
              detail={
                unlockedAt
                  ? new Date(unlockedAt).toLocaleDateString()
                  : "Progress toward next unlock"
              }
              key={achievement.id}
              label={achievement.name || "Achievement"}
              value=""
            />
            );
          })
        ) : userAchievements.length ? (
          userAchievements.slice(0, 3).map((achievement) => (
            <WebListRow
              detail={
                achievement.achieved_at
                  ? new Date(achievement.achieved_at).toLocaleDateString()
                  : "Unlocked"
              }
              key={`${achievement.achievement_id}-${achievement.achieved_at}`}
              label={achievement.achievements?.name || "Achievement"}
              value=""
            />
          ))
        ) : (
          <EmptyState text="No achievements unlocked yet." />
        )}
      </PlainSection>
    </View>
  );
}

const quickCashAmounts = [100, 250, 500, 1000];

function AddCashModal({
  accessToken,
  isOnline,
  isOpen,
  onClose,
  onComplete,
}: {
  accessToken: string;
  isOnline: boolean;
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [amount, setAmount] = useState("250");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const requestIdRef = useRef(createClientRequestId("cash"));
  const amountNumber = Number(amount);
  const canSubmit =
    isOnline &&
    !busy &&
    Number.isFinite(amountNumber) &&
    amountNumber > 0 &&
    amountNumber <= 1000000;

  useEffect(() => {
    requestIdRef.current = createClientRequestId("cash");
  }, [amount]);

  function closeModal() {
    if (!busy) {
      setMessage("");
      onClose();
    }
  }

  async function submitDeposit() {
    if (!isOnline) {
      setMessage("Adding cash is unavailable while offline.");
      return;
    }

    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      setMessage("Virtual cash amount must be greater than $0.");
      return;
    }

    if (amountNumber > 1000000) {
      setMessage("A single virtual cash addition is capped at $1,000,000.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const response = await depositCash(
        accessToken,
        amountNumber,
        requestIdRef.current,
      );
      setMessage(response.message ?? "Virtual cash added.");
      requestIdRef.current = createClientRequestId("cash");
      onComplete();
      setTimeout(() => {
        setMessage("");
        onClose();
      }, 700);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to add cash.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal animationType="none" onRequestClose={closeModal} transparent visible={isOpen}>
      <Pressable disabled={busy} onPress={closeModal} style={styles.modalScrim}>
        <Pressable onPress={() => undefined} style={styles.addCashModal}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Add virtual cash</Text>
              <Text style={styles.modalHelp}>Practice buying power only</Text>
            </View>
            <Pressable disabled={busy} onPress={closeModal} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>x</Text>
            </Pressable>
          </View>

          <View style={styles.quickCashGrid}>
            {quickCashAmounts.map((quickAmount) => {
              const active = amountNumber === quickAmount;
              return (
                <Pressable
                  key={quickAmount}
                  onPress={() => setAmount(String(quickAmount))}
                  style={[styles.quickCashButton, active ? styles.quickCashActive : null]}
                >
                  <Text
                    style={[
                      styles.quickCashText,
                      active ? styles.quickCashActiveText : null,
                    ]}
                  >
                    {formatWholeCurrency(quickAmount)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.modalLabel}>Virtual cash amount</Text>
          <TextInput
            keyboardType="decimal-pad"
            onChangeText={setAmount}
            placeholder="250"
            placeholderTextColor="#8D99AD"
            style={styles.modalInput}
            value={amount}
          />

          <Text style={styles.modalHelp}>
            Virtual cash has no monetary value. Contributions increase buying power and are
            excluded from investment-return calculations.
          </Text>
          {!isOnline ? (
            <Text style={styles.modalMessage}>Adding cash is unavailable while offline.</Text>
          ) : null}

          {message ? <Text style={styles.modalMessage}>{message}</Text> : null}

          <View style={styles.modalActions}>
            <Pressable disabled={busy} onPress={closeModal} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              disabled={!canSubmit}
              onPress={submitDeposit}
              style={[styles.modalSubmit, !canSubmit ? styles.disabled : null]}
            >
              <Text style={styles.modalSubmitText}>{busy ? "Adding..." : "Add Virtual Cash"}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function WithdrawModal({
  accessToken,
  holdings,
  isOnline,
  isOpen,
  onClose,
  onComplete,
}: {
  accessToken: string;
  holdings: MobileDashboard["account"]["holdings"];
  isOnline: boolean;
  isOpen: boolean;
  onClose: () => void;
  onComplete: (symbol: string) => void;
}) {
  const [busySymbol, setBusySymbol] = useState("");
  const [message, setMessage] = useState("");
  const [confirmation, setConfirmation] =
    useState<MobileDashboard["account"]["holdings"][number] | null>(null);
  const requestIdsRef = useRef(new Map<string, string>());
  const sortedHoldings = [...holdings].sort(
    (left, right) => getHoldingValue(right) - getHoldingValue(left),
  );

  function closeModal() {
    if (!busySymbol) {
      setMessage("");
      setConfirmation(null);
      onClose();
    }
  }

  async function cashOutAll(holding: MobileDashboard["account"]["holdings"][number]) {
    const symbol = holding.symbol?.trim().toUpperCase() ?? "";
    const quantity = Number(holding.quantity ?? 0);

    if (!isOnline) {
      setMessage("Selling holdings is unavailable while offline.");
      return;
    }

    if (!symbol || quantity <= 0) {
      setMessage("This holding cannot be cashed out.");
      return;
    }

    setBusySymbol(symbol);
    setMessage("");

    try {
      const clientOrderId =
        requestIdsRef.current.get(symbol) ?? createClientRequestId("sell-all");
      requestIdsRef.current.set(symbol, clientOrderId);
      const response = await executeTrade({
        accessToken,
        clientOrderId,
        orderMode: "shares",
        quantity,
        side: "sell",
        symbol,
      });
      requestIdsRef.current.delete(symbol);
      setMessage(formatExecutionReceipt(response.execution));
      setConfirmation(null);
      onComplete(symbol);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sell the holding.");
    } finally {
      setBusySymbol("");
    }
  }

  return (
    <Modal animationType="none" onRequestClose={closeModal} transparent visible={isOpen}>
      <Pressable disabled={Boolean(busySymbol)} onPress={closeModal} style={styles.modalScrim}>
        <Pressable onPress={() => undefined} style={styles.cashOutModal}>
          <View style={styles.modalHeader}>
            <View style={styles.rowMain}>
              <Text style={styles.modalTitle}>Sell holdings</Text>
              <Text style={styles.modalHelp}>Sell an entire holding at the current simulated market price.</Text>
            </View>
            <Pressable disabled={Boolean(busySymbol)} onPress={closeModal} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>x</Text>
            </Pressable>
          </View>
          {!isOnline ? (
            <Text style={styles.modalMessage}>Selling holdings is unavailable while offline.</Text>
          ) : null}
          <ScrollView style={styles.withdrawList}>
            {sortedHoldings.length ? (
              sortedHoldings.map((holding) => {
                const symbol = holding.symbol?.toUpperCase() || "Symbol";
                const quantity = Number(holding.quantity ?? 0);
                const value = getHoldingValue(holding);
                const busy = busySymbol === symbol;

                return (
                  <View key={`withdraw-${holding.id ?? symbol}`} style={styles.withdrawRow}>
                    <WebListRow
                      detail={`${quantity.toLocaleString()} shares`}
                      label={symbol}
                      value={formatCurrency(value)}
                    />
                    <Pressable
                      disabled={Boolean(busySymbol) || !isOnline}
                      onPress={() => setConfirmation(holding)}
                      style={[
                        styles.withdrawAllButton,
                        Boolean(busySymbol) || !isOnline ? styles.disabled : null,
                      ]}
                    >
                      <Text style={styles.withdrawAllText}>
                        {busy ? "Working..." : "Review sale"}
                      </Text>
                    </Pressable>
                  </View>
                );
              })
            ) : (
              <EmptyState text="Bought stocks will appear here." />
            )}
          </ScrollView>
          {confirmation ? (
            <View style={styles.passwordChecklist}>
              <Text style={styles.modalMessage}>
                Confirm selling all {Number(confirmation.quantity ?? 0).toLocaleString()} shares of {confirmation.symbol?.toUpperCase()} at the next simulated market price.
              </Text>
              <View style={styles.modalActions}>
                <Pressable
                  disabled={Boolean(busySymbol)}
                  onPress={() => setConfirmation(null)}
                  style={styles.modalCancel}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  disabled={Boolean(busySymbol) || !isOnline}
                  onPress={() => void cashOutAll(confirmation)}
                  style={styles.modalSubmit}
                >
                  <Text style={styles.modalSubmitText}>
                    {busySymbol ? "Selling..." : "Confirm Full Sale"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          {message ? <Text style={styles.modalMessage}>{message}</Text> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function CashOutModal({
  accessToken,
  holding,
  isOnline,
  onClose,
  onComplete,
}: {
  accessToken: string;
  holding: MobileAccount["account"]["holdings"][number] | null;
  isOnline: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [mode, setMode] = useState<"dollars" | "shares">("dollars");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const clientOrderIdRef = useRef(createClientRequestId("sell"));
  const symbol = holding?.symbol?.trim().toUpperCase() ?? "";
  const currentPrice = Number(holding?.current_price ?? 0);
  const maxShares = Number(holding?.quantity ?? 0);
  const maxValue = maxShares * currentPrice;
  const amountNumber = Number(amount);
  const estimatedShares =
    mode === "dollars" && currentPrice > 0 ? amountNumber / currentPrice : amountNumber;
  const canSubmit =
    Boolean(symbol) &&
    !busy &&
    isOnline &&
    Number.isFinite(amountNumber) &&
    amountNumber > 0 &&
    estimatedShares <= maxShares;

  useEffect(() => {
    if (holding) {
      setMode("dollars");
      setAmount("");
      setMessage("");
      setIsConfirmed(false);
    }
  }, [holding?.symbol]);

  useEffect(() => {
    clientOrderIdRef.current = createClientRequestId("sell");
    setIsConfirmed(false);
  }, [amount, holding?.symbol, mode]);

  async function runCashOut() {
    if (!holding) return;

    if (!isOnline) {
      setMessage("Selling is unavailable while offline.");
      return;
    }

    if (!canSubmit) return;

    if (!isConfirmed) {
      setIsConfirmed(true);
      setMessage(
        `Review this simulated sale of approximately ${estimatedShares.toFixed(6)} ${symbol} shares. Tap confirm to submit at the next executable price.`,
      );
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const response = await executeTrade({
        accessToken,
        clientOrderId: clientOrderIdRef.current,
        dollarAmount: mode === "dollars" ? amountNumber : undefined,
        orderMode: mode,
        quantity: mode === "shares" ? amountNumber : undefined,
        side: "sell",
        symbol,
      });
      setMessage(formatExecutionReceipt(response.execution));
      clientOrderIdRef.current = createClientRequestId("sell");
      setIsConfirmed(false);
      onComplete();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sell shares.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal animationType="none" onRequestClose={onClose} transparent visible={Boolean(holding)}>
      <Pressable disabled={busy} onPress={onClose} style={styles.modalScrim}>
        <Pressable onPress={() => undefined} style={styles.cashOutModal}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalLabel}>Sell position</Text>
              <Text style={styles.modalTitle}>{symbol}</Text>
            </View>
            <Pressable disabled={busy} onPress={onClose} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>x</Text>
            </Pressable>
          </View>

          <View style={styles.segmented}>
            {(["dollars", "shares"] as const).map((option) => (
              <Pressable
                key={option}
                onPress={() => setMode(option)}
                style={[styles.segment, mode === option ? styles.activeSegment : null]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    mode === option ? styles.activeSegmentText : null,
                  ]}
                >
                  {option === "dollars" ? "Dollars" : "Shares"}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.modalLabel}>
            {mode === "dollars" ? "Simulated sale amount" : "Shares to sell"}
          </Text>
          <TextInput
            keyboardType="decimal-pad"
            onChangeText={setAmount}
            placeholder={mode === "dollars" ? "0.00" : "0"}
            placeholderTextColor="#8D99AD"
            style={styles.modalInput}
            value={amount}
          />

          <View style={styles.cashOutRows}>
            <SettingsInfoRow label="Available value" value={formatCurrency(maxValue)} />
            <SettingsInfoRow label="Available shares" value={maxShares.toLocaleString()} />
            <SettingsInfoRow
              label="Estimated shares"
              value={Number(estimatedShares || 0).toFixed(6)}
            />
            <SettingsInfoRow label="Market price" value={formatCurrency(currentPrice)} />
          </View>

          <Pressable
            disabled={!canSubmit}
            onPress={runCashOut}
            style={[styles.modalSubmit, !canSubmit ? styles.disabled : null]}
          >
            <Text style={styles.modalSubmitText}>
              {busy ? "Working..." : isConfirmed ? "Confirm Sale" : "Review Sale"}
            </Text>
          </Pressable>
          {!isOnline ? (
            <Text style={styles.modalMessage}>Selling is unavailable while offline.</Text>
          ) : null}
          {message ? <Text style={styles.modalMessage}>{message}</Text> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function GuestProgressBanner({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.guestBanner}>
      <View style={styles.guestBannerCopy}>
        <Text style={styles.guestBannerTitle}>Guest mode</Text>
        <Text style={styles.guestBannerText}>Create a free account to save your progress.</Text>
      </View>
      <Text style={styles.guestBannerAction}>Save</Text>
    </Pressable>
  );
}

function SaveProgressModal({
  isGuest,
  isOnline,
  isOpen,
  onClose,
  onComplete,
  reason,
}: {
  isGuest: boolean;
  isOnline: boolean;
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  reason: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState("");
  const [message, setMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const passwordRequirements = [
    { label: "At least 10 characters", met: password.length >= 10 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /[0-9]/.test(password) },
    { label: "One symbol", met: /[^A-Za-z0-9]/.test(password) },
  ];
  const isPasswordReady = passwordRequirements.every((requirement) => requirement.met);
  const signupAge = Number(age);
  const isSignupAgeReady =
    Number.isInteger(signupAge) && signupAge >= 13 && signupAge <= 120;
  const canSubmit =
    isOnline &&
    !submitting &&
    email.trim() &&
    firstName.trim() &&
    lastName.trim() &&
    isSignupAgeReady &&
    isPasswordReady;

  useEffect(() => {
    if (!isOpen) {
      setMessage("");
      setStatusMessage("");
    }
  }, [isOpen]);

  if (!isGuest) {
    return null;
  }

  async function submitEmail() {
    if (!canSubmit) return;

    setSubmitting(true);
    setMessage("");
    setStatusMessage("");

    try {
      const response = await convertGuestWithEmail({
        age,
        email,
        firstName,
        lastName,
        password,
      });
      setStatusMessage(response.message);
      onComplete();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create account.");
    } finally {
      setSubmitting(false);
    }
  }

  async function runOAuth(provider: "apple" | "google") {
    if (!isOnline) {
      setMessage("Authentication is unavailable while offline.");
      return;
    }

    setSubmitting(true);
    setMessage("");
    setStatusMessage("");

    try {
      const { redirectUrl, url } = await startOAuth(provider, { link: true });
      const result = await openAuthUrl(url, redirectUrl);

      if (result.type !== "success" || !result.url) {
        setStatusMessage(
          result.type === "opened"
            ? "Complete the provider prompt to link your account."
            : "Account linking was cancelled.",
        );
        return;
      }

      await completeOAuthFromUrl(result.url);
      setStatusMessage("Account linked. Your progress is saved.");
      onComplete();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not link account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal animationType="fade" onRequestClose={onClose} visible={isOpen}>
      <SafeAreaProvider>
        <SafeAreaView edges={["top", "bottom"]} style={styles.onboardingRoot}>
          <ScrollView
            contentContainerStyle={styles.saveProgressBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.onboardingTitle}>Save your progress</Text>
            <Text style={styles.onboardingCopy}>{reason}</Text>
            {!isOnline ? (
              <Text style={styles.errorText}>Account creation is unavailable while offline.</Text>
            ) : null}
            <View style={styles.providerGrid}>
              <Pressable
                disabled={submitting || !isOnline}
                onPress={() => void runOAuth("google")}
                style={[styles.providerButton, !isOnline ? styles.disabled : null]}
              >
                <Text style={styles.providerText}>Google</Text>
              </Pressable>
              {appleAuthEnabled ? (
                <Pressable
                  disabled={submitting || !isOnline}
                  onPress={() => void runOAuth("apple")}
                  style={[styles.providerButton, !isOnline ? styles.disabled : null]}
                >
                  <Text style={styles.providerText}>Apple</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.webMetricGrid}>
              <TextInput
                onChangeText={setFirstName}
                placeholder="First name"
                placeholderTextColor="#8D99AD"
                style={styles.input}
                value={firstName}
              />
              <TextInput
                onChangeText={setLastName}
                placeholder="Last name"
                placeholderTextColor="#8D99AD"
                style={styles.input}
                value={lastName}
              />
            </View>
            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor="#8D99AD"
              style={styles.input}
              value={email}
            />
            <TextInput
              autoCapitalize="none"
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor="#8D99AD"
              secureTextEntry
              style={styles.input}
              value={password}
            />
            <TextInput
              keyboardType="number-pad"
              onChangeText={setAge}
              placeholder="Age"
              placeholderTextColor="#8D99AD"
              style={styles.input}
              value={age}
            />
            {message ? <Text style={styles.errorText}>{message}</Text> : null}
            {statusMessage ? <Text style={styles.successText}>{statusMessage}</Text> : null}
            <Pressable
              disabled={!canSubmit}
              onPress={() => void submitEmail()}
              style={[styles.primaryButton, !canSubmit ? styles.disabled : null]}
            >
              <Text style={styles.primaryButtonText}>
                {submitting ? "Saving..." : "Create account"}
              </Text>
            </Pressable>
            <Pressable disabled={submitting} onPress={onClose} style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>Not now</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function MobileFirstLaunchFlow({
  isOnline,
  onComplete,
}: {
  isOnline: boolean;
  onComplete: () => void;
}) {
  const accountGateIndex = onboardingSteps.length;
  const totalSteps = accountGateIndex + 1;
  const [activeIndex, setActiveIndex] = useState(0);
  const [fundingInput, setFundingInput] = useState("1000");
  const [overLimitMessage, setOverLimitMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState("");
  const isAccountGate = activeIndex === accountGateIndex;
  const activeStep = isAccountGate ? null : onboardingSteps[activeIndex];
  const isLastTourStep = activeIndex === accountGateIndex - 1;
  const progressPercent = ((activeIndex + 1) / totalSteps) * 100;
  const fundingAmount = Math.max(1, Math.min(1000, Math.round(Number(fundingInput) || 1000)));
  const passwordRequirements = [
    { label: "At least 10 characters", met: password.length >= 10 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /[0-9]/.test(password) },
    { label: "One symbol", met: /[^A-Za-z0-9]/.test(password) },
  ];
  const isSignupPasswordReady = passwordRequirements.every((requirement) => requirement.met);
  const signupAge = Number(age);
  const isSignupAgeReady =
    Number.isInteger(signupAge) && signupAge >= 13 && signupAge <= 120;
  const canCreateAccount =
    isOnline &&
    !saving &&
    email.trim() &&
    firstName.trim() &&
    lastName.trim() &&
    isSignupAgeReady &&
    isSignupPasswordReady;

  function setCashPreset(amount: number) {
    setFundingInput(String(amount));
    setOverLimitMessage("");
  }

  async function finishLaunch(accessToken: string) {
    await ensureMobileAuthSetup(accessToken);
    await completeOnboarding(accessToken, fundingAmount);
    await markMobileLaunchComplete();
    onComplete();
  }

  async function skipToGuest() {
    if (!isOnline) {
      setError("Onboarding updates are unavailable while offline.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const guestSession = await signInAnonymously();
      await finishLaunch(guestSession.access_token);
    } catch (launchError) {
      setError(
        launchError instanceof Error ? launchError.message : "Unable to start guest mode.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function createAccountWithEmail() {
    if (!canCreateAccount) return;

    setSaving(true);
    setError("");

    try {
      const response = await signUp({
        age,
        email,
        firstName,
        lastName,
        password,
      });

      const { data } = await supabase.auth.getSession();
      if (!data.session?.access_token) {
        setError(response.message);
        return;
      }

      await finishLaunch(data.session.access_token);
    } catch (launchError) {
      setError(
        launchError instanceof Error ? launchError.message : "Unable to create account.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function createAccountWithOAuth(provider: "apple" | "google") {
    if (!isOnline) {
      setError("Authentication is unavailable while offline.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const { redirectUrl, url } = await startOAuth(provider);
      const result = await openAuthUrl(url, redirectUrl);

      if (result.type !== "success" || !result.url) {
        setError(
          result.type === "opened"
            ? "Complete the provider prompt to finish creating your account."
            : "Account creation was cancelled.",
        );
        return;
      }

      await completeOAuthFromUrl(result.url);
      const { data } = await supabase.auth.getSession();

      if (!data.session?.access_token) {
        throw new Error("Account setup did not return a session.");
      }

      await finishLaunch(data.session.access_token);
    } catch (launchError) {
      setError(
        launchError instanceof Error ? launchError.message : "Could not finish account setup.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal animationType="fade" visible>
      <SafeAreaProvider>
        <SafeAreaView edges={["top", "bottom"]} style={styles.onboardingRoot}>
          <View style={styles.onboardingProgressTrack}>
            <View
              style={[styles.onboardingProgressFill, { width: `${progressPercent}%` }]}
            />
          </View>
          <Text style={styles.onboardingStepText}>
            Step {activeIndex + 1} of {totalSteps}
          </Text>

          {activeIndex > 0 ? (
            <View style={styles.onboardingHeader}>
              <Image
                resizeMode="contain"
                source={require("../assets/logo.png")}
                style={styles.onboardingLogo}
              />
              <View />
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.onboardingBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.onboardingBodyScroll}
          >
            {isAccountGate ? (
              <>
                <PixelIcon path="/onboarding-icons/ready.png" size={92} />
                <Text style={styles.onboardingTitle}>Create your account</Text>
                <Text style={styles.onboardingCopy}>
                  Save your portfolio, trades, and achievements across devices. Or skip for now and
                  explore first.
                </Text>
                <View style={styles.providerGrid}>
                  <Pressable
                    disabled={saving || !isOnline}
                    onPress={() => void createAccountWithOAuth("google")}
                    style={[styles.providerButton, !isOnline ? styles.disabled : null]}
                  >
                    <Text style={styles.providerText}>Google</Text>
                  </Pressable>
                  {appleAuthEnabled ? (
                    <Pressable
                      disabled={saving || !isOnline}
                      onPress={() => void createAccountWithOAuth("apple")}
                      style={[styles.providerButton, !isOnline ? styles.disabled : null]}
                    >
                      <Text style={styles.providerText}>Apple</Text>
                    </Pressable>
                  ) : null}
                </View>
                <View style={styles.webMetricGrid}>
                  <TextInput
                    onChangeText={setFirstName}
                    placeholder="First name"
                    placeholderTextColor="#8D99AD"
                    style={styles.input}
                    value={firstName}
                  />
                  <TextInput
                    onChangeText={setLastName}
                    placeholder="Last name"
                    placeholderTextColor="#8D99AD"
                    style={styles.input}
                    value={lastName}
                  />
                </View>
                <TextInput
                  autoCapitalize="none"
                  keyboardType="email-address"
                  onChangeText={setEmail}
                  placeholder="Email"
                  placeholderTextColor="#8D99AD"
                  style={styles.input}
                  value={email}
                />
                <TextInput
                  autoCapitalize="none"
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor="#8D99AD"
                  secureTextEntry
                  style={styles.input}
                  value={password}
                />
                <TextInput
                  keyboardType="number-pad"
                  onChangeText={setAge}
                  placeholder="Age"
                  placeholderTextColor="#8D99AD"
                  style={styles.input}
                  value={age}
                />
              </>
            ) : activeStep?.label === "Welcome" ? (
              <Image
                resizeMode="contain"
                source={require("../assets/logo.png")}
                style={styles.onboardingHeroLogo}
              />
            ) : (
              <PixelIcon path={activeStep?.icon ?? "/onboarding-icons/welcome-mark.png"} size={92} />
            )}

            {!isAccountGate ? (
              <>
                <Text style={styles.onboardingTitle}>{activeStep?.title}</Text>
                <Text style={styles.onboardingCopy}>{activeStep?.body}</Text>
              </>
            ) : null}

            {activeStep?.label === "Add cash" ? (
              <View style={styles.onboardingExample}>
                <Text style={styles.onboardingCashLabel}>Set starting cash</Text>
                <View style={styles.onboardingPresetRow}>
                  {[100, 250, 500, 1000].map((amount) => (
                    <Pressable
                      key={amount}
                      onPress={() => setCashPreset(amount)}
                      style={[
                        styles.onboardingPresetButton,
                        fundingAmount === amount ? styles.onboardingPresetActive : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.onboardingPresetText,
                          fundingAmount === amount ? styles.onboardingPresetTextActive : null,
                        ]}
                      >
                        {formatWholeCurrency(amount)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={[styles.modalHelp, overLimitMessage ? styles.warningText : null]}>
                  {overLimitMessage ||
                    `Add ${formatWholeCurrency(fundingAmount)} to your account. This is not real money.`}
                </Text>
              </View>
            ) : null}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.onboardingFooter}>
            <Pressable
              disabled={saving || activeIndex === 0}
              onPress={() => setActiveIndex((index) => Math.max(0, index - 1))}
              style={[styles.onboardingFooterButton, activeIndex === 0 ? styles.disabled : null]}
            >
              <Text style={styles.onboardingFooterText}>Back</Text>
            </Pressable>
            {isAccountGate ? (
              <>
                <Pressable
                  disabled={saving || !canCreateAccount}
                  onPress={() => void createAccountWithEmail()}
                  style={[
                    styles.onboardingPrimaryButton,
                    !canCreateAccount ? styles.disabled : null,
                  ]}
                >
                  <Text style={styles.onboardingPrimaryText}>
                    {saving ? "Saving..." : "Create account"}
                  </Text>
                </Pressable>
                {guestModeEnabled ? (
                  <Pressable
                    disabled={saving || !isOnline}
                    onPress={() => void skipToGuest()}
                    style={[styles.onboardingFooterButton, !isOnline ? styles.disabled : null]}
                  >
                    <Text style={styles.onboardingFooterText}>Skip for now</Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <Pressable
                disabled={saving || (isLastTourStep && !isOnline)}
                onPress={() => {
                  if (isLastTourStep) {
                    setActiveIndex(accountGateIndex);
                    return;
                  }
                  setActiveIndex((index) => Math.min(accountGateIndex - 1, index + 1));
                }}
                style={[
                  styles.onboardingPrimaryButton,
                  isLastTourStep && !isOnline ? styles.disabled : null,
                ]}
              >
                <Text style={styles.onboardingPrimaryText}>
                  {isLastTourStep ? "Continue" : "Continue"}
                </Text>
              </Pressable>
            )}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function OnboardingFlowModal({
  accessToken,
  canSkip,
  initialOpen,
  isOnline,
  onClose,
  onComplete,
}: {
  accessToken: string;
  canSkip: boolean;
  initialOpen: boolean;
  isOnline: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [fundingInput, setFundingInput] = useState("1000");
  const [overLimitMessage, setOverLimitMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const activeStep = onboardingSteps[activeIndex];
  const isLastStep = activeIndex === onboardingSteps.length - 1;
  const progressPercent = ((activeIndex + 1) / onboardingSteps.length) * 100;
  const fundingAmount = Math.max(1, Math.min(1000, Math.round(Number(fundingInput) || 1000)));

  function setCashPreset(amount: number) {
    setFundingInput(String(amount));
    setOverLimitMessage("");
  }

  async function finish() {
    if (!isOnline) {
      setError("Onboarding updates are unavailable while offline.");
      return;
    }

    const startingCash = fundingAmount;
    setSaving(true);
    setError("");

    try {
      await completeOnboarding(accessToken, startingCash);
      setActiveIndex(0);
      onComplete();
      onClose();
    } catch (completeError) {
      setError(
        completeError instanceof Error
          ? completeError.message
          : "Unable to update onboarding.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      animationType="fade"
      onRequestClose={() => {
        if (canSkip) onClose();
      }}
      visible={initialOpen}
    >
      <SafeAreaProvider>
        <SafeAreaView edges={["top", "bottom"]} style={styles.onboardingRoot}>
          <View style={styles.onboardingProgressTrack}>
            <View
              style={[
                styles.onboardingProgressFill,
                { width: `${progressPercent}%` },
              ]}
            />
          </View>
          <Text style={styles.onboardingStepText}>
            Step {activeIndex + 1} of {onboardingSteps.length}
          </Text>

          {activeIndex > 0 || canSkip ? (
            <View style={styles.onboardingHeader}>
              {activeIndex > 0 ? (
                <Image
                  resizeMode="contain"
                  source={require("../assets/logo.png")}
                  style={styles.onboardingLogo}
                />
              ) : (
                <View />
              )}
              {canSkip ? (
                <Pressable disabled={saving} onPress={onClose} style={styles.onboardingSkip}>
                  <Text style={styles.onboardingSkipText}>Close</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.onboardingBody}
            showsVerticalScrollIndicator={false}
            style={styles.onboardingBodyScroll}
          >
            {activeStep.label === "Welcome" ? (
              <Image
                resizeMode="contain"
                source={require("../assets/logo.png")}
                style={styles.onboardingHeroLogo}
              />
            ) : (
              <PixelIcon path={activeStep.icon} size={92} />
            )}
            <Text style={styles.onboardingTitle}>{activeStep.title}</Text>
            <Text style={styles.onboardingCopy}>{activeStep.body}</Text>

            {activeStep.label === "Add cash" ? (
              <View style={styles.onboardingExample}>
                <Text style={styles.onboardingCashLabel}>Set starting cash</Text>
                <View style={styles.onboardingPresetRow}>
                  {[100, 250, 500, 1000].map((amount) => (
                    <Pressable
                      key={amount}
                      onPress={() => setCashPreset(amount)}
                      style={[
                        styles.onboardingPresetButton,
                        fundingAmount === amount ? styles.onboardingPresetActive : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.onboardingPresetText,
                          fundingAmount === amount ? styles.onboardingPresetTextActive : null,
                        ]}
                      >
                        {formatWholeCurrency(amount)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={[styles.modalHelp, overLimitMessage ? styles.warningText : null]}>
                  {overLimitMessage ||
                    `Add ${formatWholeCurrency(fundingAmount)} to your account. This is not real money.`}
                </Text>
              </View>
            ) : null}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.onboardingFooter}>
            <Pressable
              disabled={saving || activeIndex === 0}
              onPress={() => setActiveIndex((index) => Math.max(0, index - 1))}
              style={[styles.onboardingFooterButton, activeIndex === 0 ? styles.disabled : null]}
            >
              <Text style={styles.onboardingFooterText}>Back</Text>
            </Pressable>
            <Pressable
              disabled={saving || (isLastStep && !isOnline)}
              onPress={() => {
                if (isLastStep) {
                  void finish();
                  return;
                }
                setActiveIndex((index) => Math.min(onboardingSteps.length - 1, index + 1));
              }}
              style={[
                styles.onboardingPrimaryButton,
                isLastStep && !isOnline ? styles.disabled : null,
              ]}
            >
              <Text style={styles.onboardingPrimaryText}>
                {saving ? "Saving..." : isLastStep ? "Start trading" : "Continue"}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function SettingsInfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.settingsInfoRow}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function SettingsActionRow({
  actionLabel,
  label,
  onAction,
  value,
}: {
  actionLabel: string;
  label: string;
  onAction: () => void;
  value: string;
}) {
  return (
    <View style={styles.settingsResetRow}>
      <View style={styles.rowMain}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowDetail}>{value}</Text>
      </View>
      <Pressable onPress={onAction} style={styles.settingsActionButton}>
        <Text style={styles.settingsActionText}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

function DeleteAccountModal({
  confirmation,
  isOpen,
  isOnline,
  onChangeConfirmation,
  onClose,
  onDelete,
}: {
  confirmation: string;
  isOpen: boolean;
  isOnline: boolean;
  onChangeConfirmation: (value: string) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={isOpen}>
      <View style={styles.modalScrim}>
        <View style={styles.deleteModal}>
          <Text style={styles.deleteModalTitle}>Delete account?</Text>
          <Text style={styles.modalHelp}>
            This cannot be undone. Your StockZeo auth account and all user-scoped
            app data will be deleted.
          </Text>
          {!isOnline ? (
            <Text style={styles.modalMessage}>Account deletion is unavailable while offline.</Text>
          ) : null}
          <Text style={styles.modalLabel}>Type "DELETE" to confirm</Text>
          <TextInput
            autoCapitalize="characters"
            autoComplete="off"
            onChangeText={onChangeConfirmation}
            placeholder="DELETE"
            placeholderTextColor="#8D99AD"
            style={styles.modalInput}
            value={confirmation}
          />
          <View style={styles.modalActions}>
            <Pressable onPress={onClose} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              disabled={confirmation !== "DELETE" || !isOnline}
              onPress={onDelete}
              style={[
                styles.deleteSubmit,
                confirmation !== "DELETE" || !isOnline ? styles.disabled : null,
              ]}
            >
              <Text style={styles.deleteSubmitText}>Delete permanently</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ChallengeRulesModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={isOpen}>
      <View style={styles.modalScrim}>
        <View style={styles.challengeRulesModal}>
          <View style={styles.modalHeader}>
            <View style={styles.rowMain}>
              <Text style={styles.modalTitle}>Challenge rules</Text>
              <Text style={styles.modalHelp}>
                Your challenge account is separate from your regular StockZeo portfolio.
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.modalClose}>
              <Text style={styles.modalCloseText}>x</Text>
            </Pressable>
          </View>
          <View style={styles.challengeRulesList}>
            {challengeRules.map((rule) => (
              <View key={`modal-${rule.title}`} style={styles.ruleRow}>
                <PixelIcon path={rule.icon} size={32} />
                <View style={styles.rowMain}>
                  <Text style={styles.rowLabel}>{rule.title}</Text>
                  <Text style={styles.rowDetail}>{rule.description}</Text>
                </View>
              </View>
            ))}
          </View>
          <Pressable onPress={onClose} style={styles.modalSubmit}>
            <Text style={styles.modalSubmitText}>Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function LeaveChallengeModal({
  busy,
  isOpen,
  onCancel,
  onLeave,
}: {
  busy: boolean;
  isOpen: boolean;
  onCancel: () => void;
  onLeave: () => void;
}) {
  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent visible={isOpen}>
      <View style={styles.modalScrim}>
        <View style={styles.leaveModal}>
          <Text style={styles.leaveModalTitle}>Leave challenge?</Text>
          <Text style={styles.modalHelp}>
            Your scoped balance, holdings, and timeline will be reset. Earned rewards
            remain.
          </Text>
          <View style={styles.modalActions}>
            <Pressable disabled={busy} onPress={onCancel} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
            <Pressable disabled={busy} onPress={onLeave} style={styles.leaveSubmit}>
              <Text style={styles.leaveSubmitText}>Leave</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function WebListRow({
  detail,
  label,
  value,
}: {
  detail?: string;
  label: string;
  value?: string;
}) {
  return (
    <View style={styles.webListRow}>
      <View style={styles.webLogo}>
        <Text style={styles.webLogoText}>{label.slice(0, 2).toUpperCase()}</Text>
      </View>
      <View style={styles.rowMain}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
    </View>
  );
}

function Section({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Metric({
  label,
  tone,
  value,
}: {
  label: string;
  tone?: "positive" | "negative";
  value: string;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text
        style={[
          styles.metricValue,
          tone === "positive" ? styles.positive : null,
          tone === "negative" ? styles.negative : null,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function MiniPanel({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.miniPanel}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.panelValue}>{value}</Text>
    </View>
  );
}

function ListRow({
  detail,
  label,
  value,
}: {
  detail?: string;
  label: string;
  value?: string;
}) {
  return (
    <View style={styles.listRow}>
      <View style={styles.rowIcon}>
        <Text style={styles.rowIconText}>{label.slice(0, 1)}</Text>
      </View>
      <View style={styles.rowMain}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
    </View>
  );
}

function EmptyState({ text }: { text: string }) {
  return <Text style={styles.emptyText}>{text}</Text>;
}

function Notice({ body, title }: { body: string; title: string }) {
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeTitle}>{title}</Text>
      <Text style={styles.cardCopy}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: "#0B1426",
    flex: 1,
  },
  nativeShell: {
    backgroundColor: "#0B1426",
    flex: 1,
  },
  nativeTopBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: -12,
    paddingBottom: 6,
    paddingHorizontal: 0,
    paddingTop: 4,
  },
  nativeBrandLockup: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  nativeBrandLogo: {
    borderRadius: 6,
    height: 24,
    width: 24,
  },
  nativeBrandLogoWide: {
    height: 39,
    width: 104,
  },
  nativeBrandText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  nativeSettingsButton: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  centerScreen: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  loginScreen: {
    flexGrow: 1,
    gap: 22,
    justifyContent: "center",
    padding: 20,
  },
  loginHero: {
    gap: 12,
  },
  brand: {
    color: "#5EE9B4",
    fontSize: 17,
    fontWeight: "800",
  },
  publicLinkRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  publicLinkText: {
    color: "rgba(255, 255, 255, 0.72)",
    fontSize: 13,
    fontWeight: "900",
  },
  loginTitle: {
    color: "#F7F2E8",
    fontSize: 39,
    fontWeight: "800",
    letterSpacing: 0,
    lineHeight: 44,
  },
  mintText: {
    color: "#5DCDA7",
    textDecorationLine: "underline",
  },
  loginCopy: {
    color: "#AEB7C8",
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 25,
  },
  apiEndpointText: {
    color: "rgba(255, 255, 255, 0.46)",
    fontSize: 11,
    fontWeight: "800",
  },
  loginCard: {
    backgroundColor: "#111827",
    borderColor: "#283345",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 14,
    padding: 18,
  },
  authModeGrid: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 8,
    flexDirection: "row",
    gap: 4,
    padding: 4,
  },
  authModeButton: {
    alignItems: "center",
    borderRadius: 6,
    flex: 1,
    minHeight: 40,
    justifyContent: "center",
  },
  authModeActive: {
    backgroundColor: "#FFFFFF",
  },
  authModeText: {
    color: "rgba(255, 255, 255, 0.66)",
    fontSize: 13,
    fontWeight: "900",
  },
  authModeTextActive: {
    color: "#07101F",
  },
  providerGrid: {
    flexDirection: "row",
    gap: 12,
  },
  providerButton: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    minHeight: 46,
    justifyContent: "center",
  },
  providerText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  authDivider: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  authDividerLine: {
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  authDividerText: {
    color: "rgba(255, 255, 255, 0.42)",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  cardTitle: {
    color: "#F8FAFC",
    fontSize: 22,
    fontWeight: "800",
  },
  cardCopy: {
    color: "#A9B4C7",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 21,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "800",
  },
  input: {
    backgroundColor: "#172033",
    borderColor: "#2E3B50",
    borderRadius: 8,
    borderWidth: 1,
    color: "#F8FAFC",
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  errorText: {
    color: "#FDA4AF",
    fontSize: 13,
    fontWeight: "700",
  },
  successText: {
    color: "#A7F3D0",
    fontSize: 13,
    fontWeight: "800",
  },
  passwordChecklist: {
    gap: 8,
  },
  passwordRequirement: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  passwordMark: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "900",
    width: 24,
  },
  passwordMarkMet: {
    color: "#5EE9B4",
  },
  passwordRequirementText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
  },
  authFooterLink: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
    textAlign: "center",
  },
  authLegalRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  authLegalText: {
    color: "rgba(255, 255, 255, 0.54)",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center",
  },
  authLegalLink: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 18,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: "#73E3B3",
    borderRadius: 8,
    minHeight: 52,
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#07101F",
    fontSize: 16,
    fontWeight: "900",
  },
  secondaryButton: {
    alignItems: "center",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 48,
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: "#E4E4E7",
    fontSize: 14,
    fontWeight: "900",
  },
  dangerZone: {
    borderColor: "rgba(251, 113, 133, 0.32)",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    padding: 14,
  },
  dangerTitle: {
    color: "#FDA4AF",
    fontSize: 16,
    fontWeight: "900",
  },
  dangerButton: {
    alignItems: "center",
    backgroundColor: "#FB7185",
    borderRadius: 8,
    minHeight: 48,
    justifyContent: "center",
  },
  dangerButtonText: {
    color: "#07101F",
    fontSize: 14,
    fontWeight: "900",
  },
  inlineActions: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 10,
  },
  smallButton: {
    backgroundColor: "#181D2D",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  smallButtonText: {
    color: "#5EE9B4",
    fontSize: 12,
    fontWeight: "900",
  },
  pressed: {
    opacity: 0.86,
  },
  disabled: {
    opacity: 0.55,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  eyebrow: {
    color: "#5EE9B4",
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  headerTitle: {
    color: "#F8FAFC",
    fontSize: 28,
    fontWeight: "800",
  },
  iconButton: {
    alignItems: "center",
    backgroundColor: "#111827",
    borderColor: "#283345",
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  iconFallbackGlyph: {
    color: "#8EE8C1",
    fontSize: 13,
    fontWeight: "900",
  },
  screenContent: {
    paddingBottom: 118,
    paddingHorizontal: 20,
  },
  webHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 16,
    justifyContent: "space-between",
    paddingTop: 8,
  },
  webGreeting: {
    color: "#FFFFFF",
    flex: 1,
    fontSize: 38,
    fontWeight: "600",
    letterSpacing: 0,
    lineHeight: 44,
  },
  logoutButton: {
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  logoutText: {
    color: "#E4E4E7",
    fontSize: 14,
    fontWeight: "700",
  },
  webSearch: {
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.2)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 16,
  },
  tradeSearch: {
    backgroundColor: "transparent",
    borderBottomColor: "rgba(255, 255, 255, 0.2)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "transparent",
    borderRadius: 0,
    minHeight: 54,
    paddingHorizontal: 0,
  },
  searchInput: {
    color: "#FFFFFF",
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    minHeight: 44,
  },
  webCard: {
    backgroundColor: "#191D2D",
    borderRadius: 16,
    overflow: "hidden",
    paddingHorizontal: 12,
  },
  searchResultsPanel: {
    backgroundColor: "#0B1426",
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 18,
  },
  horizontalRail: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  trendingCard: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    height: 186,
    justifyContent: "space-between",
    marginRight: 16,
    padding: 20,
    width: 198,
  },
  trendingCardTop: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  stockLogoImage: {
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    height: 40,
    width: 40,
  },
  stockRailGroup: {
    gap: 12,
  },
  stockRailTitle: {
    color: "#A1A1AA",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  stockSectorText: {
    color: "#D4D4D8",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
  },
  trendingSymbol: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
  },
  backLink: {
    alignSelf: "flex-start",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  backLinkText: {
    color: "#D4D4D8",
    fontSize: 12,
    fontWeight: "900",
  },
  iosBackButton: {
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  iosBackText: {
    color: "#73E3B3",
    fontSize: 17,
    fontWeight: "700",
  },
  tradeBackRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tradeBreadcrumb: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tradeBreadcrumbMuted: {
    color: "#71717A",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  tradeBreadcrumbDivider: {
    color: "#52525B",
    fontSize: 11,
    fontWeight: "900",
  },
  tradeBreadcrumbActive: {
    color: "#5EE9B4",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  tradeDetailTitle: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 0,
  },
  challengeDetailTitle: {
    color: "#FFFFFF",
    fontSize: 42,
    fontWeight: "700",
    letterSpacing: 0,
    lineHeight: 48,
  },
  challengeModeBanner: {
    alignItems: "center",
    backgroundColor: "rgba(94, 233, 180, 0.08)",
    borderColor: "rgba(94, 233, 180, 0.24)",
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    padding: 14,
  },
  webSection: {
    gap: 16,
    paddingVertical: 18,
  },
  webSectionHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  positionCashOutButton: {
    alignItems: "center",
    borderColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  positionCashOutText: {
    color: "#E4E4E7",
    fontSize: 13,
    fontWeight: "900",
  },
  webTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 0,
  },
  webEyebrow: {
    color: "#71717A",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
  stockHeroSymbol: {
    color: "#FFFFFF",
    fontSize: 52,
    fontWeight: "700",
    letterSpacing: 0,
    lineHeight: 58,
  },
  customDateGrid: {
    gap: 12,
  },
  infoList: {
    gap: 12,
  },
  tradePageTitle: {
    color: "#FFFFFF",
    fontSize: 52,
    fontWeight: "600",
    letterSpacing: 0,
    lineHeight: 58,
  },
  refreshText: {
    color: "#71717A",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },
  dashboardRangeRail: {
    backgroundColor: "transparent",
    borderRadius: 999,
    flexDirection: "row",
    gap: 4,
    paddingVertical: 2,
  },
  stockRangeRail: {
    backgroundColor: "transparent",
    borderRadius: 999,
    paddingVertical: 2,
  },
  stockRangeRailContent: {
    gap: 4,
  },
  chartRangeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chartRangeSegment: {
    alignItems: "center",
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    minHeight: 42,
    minWidth: 48,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  activeChartRangeSegment: {
    backgroundColor: "rgba(94,233,180,0.14)",
    borderColor: "rgba(94,233,180,0.42)",
  },
  chartRangeText: {
    color: "#7F8A9F",
    fontSize: 12,
    fontWeight: "800",
  },
  activeChartRangeText: {
    color: "#5EE9B4",
  },
  chartStatusText: {
    color: "#7F8A9F",
    fontSize: 11,
    fontWeight: "700",
    marginTop: -8,
  },
  rangeSegment: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  activeRangeSegment: {
    backgroundColor: "#5EE9B4",
  },
  rangeText: {
    color: "#A1A1AA",
    fontSize: 11,
    fontWeight: "800",
  },
  activeRangeText: {
    color: "#000000",
  },
  balanceHeader: {
    alignItems: "flex-start",
    gap: 16,
  },
  balanceCopy: {
    gap: 6,
  },
  securitiesValue: {
    color: "#5EE9B4",
    fontSize: 48,
    fontWeight: "600",
    letterSpacing: 0,
    lineHeight: 56,
  },
  securitiesMiniValue: {
    color: "#5EE9B4",
    fontSize: 24,
    fontWeight: "600",
  },
  stockCompanyName: {
    color: "#AEB7C8",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  stockHeaderGroup: {
    gap: 0,
  },
  accountValue: {
    color: "#1D8B6B",
    fontSize: 52,
    fontWeight: "600",
    letterSpacing: 0,
    lineHeight: 58,
  },
  accountGain: {
    fontSize: 20,
    fontWeight: "900",
  },
  dashboardHoldingRow: {
    alignItems: "center",
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 10,
  },
  dashboardHoldingMain: {
    flex: 1,
  },
  changeBadge: {
    alignItems: "center",
    borderRadius: 999,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  gainBadge: {
    backgroundColor: "rgba(94, 233, 180, 0.1)",
  },
  lossBadge: {
    backgroundColor: "rgba(248, 113, 113, 0.1)",
  },
  changeText: {
    fontSize: 14,
    fontWeight: "800",
  },
  webMetricGrid: {
    flexDirection: "row",
    gap: 12,
  },
  webMetric: {
    flex: 1,
  },
  webMetricLabel: {
    color: "#71717A",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  webMetricValue: {
    color: "#71717C",
    fontSize: 24,
    fontWeight: "900",
    marginTop: 8,
  },
  holdingBlock: {
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
    paddingVertical: 8,
  },
  holdingMetaGrid: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 52,
  },
  holdingActionRow: {
    alignSelf: "flex-end",
    flexDirection: "row",
    gap: 8,
  },
  cashOutPill: {
    alignSelf: "flex-end",
    backgroundColor: "#6EE7B7",
    borderRadius: 999,
    marginRight: 4,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  cashOutPillText: {
    color: "#07101F",
    fontSize: 12,
    fontWeight: "900",
  },
  cashOutMutedPill: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  cashOutMutedText: {
    color: "#D4D4D8",
    fontSize: 11,
    fontWeight: "900",
  },
  moreButton: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 48,
    justifyContent: "center",
    marginTop: 10,
  },
  moreButtonText: {
    color: "#E4E4E7",
    fontSize: 14,
    fontWeight: "900",
  },
  allocationTrack: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    height: 8,
    marginLeft: 52,
    overflow: "hidden",
  },
  allocationFill: {
    backgroundColor: "#579EBF",
    height: "100%",
  },
  featuredChallengeGrid: {
    gap: 16,
  },
  featuredChallengeCard: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
    minHeight: 248,
    padding: 20,
    width: 286,
  },
  challengeCardTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "600",
    letterSpacing: 0,
  },
  challengeCardFooter: {
    flexDirection: "row",
    gap: 12,
  },
  challengeEnterButton: {
    alignItems: "center",
    backgroundColor: "#5EE9B4",
    borderRadius: 8,
    minHeight: 42,
    justifyContent: "center",
  },
  challengeEnterText: {
    color: "#0B1426",
    fontSize: 12,
    fontWeight: "700",
  },
  challengeActiveRows: {
    borderTopColor: "rgba(255, 255, 255, 0.07)",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  challengeActiveRow: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
    marginRight: 14,
    padding: 16,
    width: 260,
  },
  challengeBrowseStack: {
    gap: 8,
  },
  challengeRailTile: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "space-between",
    marginRight: 12,
    minHeight: 190,
    padding: 16,
    width: 240,
  },
  challengeQuickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  challengeQuickButton: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  challengeQuickText: {
    color: "#E4E4E7",
    fontSize: 13,
    fontWeight: "900",
  },
  challengeIconBox: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 10,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  challengeStatusText: {
    fontSize: 14,
    fontWeight: "900",
  },
  challengeTileTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0,
  },
  challengeCategoryText: {
    color: "#E4E4E7",
    fontSize: 14,
    fontWeight: "900",
    marginTop: 16,
  },
  challengeTileFooter: {
    alignItems: "flex-end",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  challengeDifficultyText: {
    color: "#71717A",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  challengeProgressText: {
    color: "#D4D4D8",
    fontSize: 12,
    fontWeight: "700",
  },
  challengeProgressTrack: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 999,
    height: 5,
    marginTop: 6,
    overflow: "hidden",
    width: "100%",
  },
  challengeProgressFill: {
    backgroundColor: "#5EE9B4",
    borderRadius: 999,
    height: "100%",
  },
  challengeProgressionPanel: {
    gap: 14,
    paddingVertical: 6,
  },
  challengeProgressionHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 16,
    justifyContent: "space-between",
  },
  challengeProgressionPercent: {
    color: "#5EE9B4",
    fontSize: 22,
    fontWeight: "800",
  },
  challengeTagWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  challengeTag: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  challengeTagText: {
    color: "#D4D4D8",
    fontSize: 11,
    fontWeight: "800",
  },
  challengeUtilityPanel: {
    backgroundColor: "#191D2D",
    borderRadius: 16,
    padding: 20,
  },
  dashboardUtilityPanel: {
    gap: 12,
    marginTop: 2,
  },
  dashboardChallengeCard: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 16,
    gap: 12,
    padding: 12,
  },
  challengeUtilityBlock: {
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
    paddingVertical: 18,
  },
  rewardRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 13,
    paddingVertical: 6,
  },
  rewardStatus: {
    color: "#71717A",
    fontSize: 11,
    fontWeight: "900",
  },
  rewardStatusCollected: {
    color: "#5EE9B4",
  },
  challengeTradePanel: {
    backgroundColor: "rgba(255, 255, 255, 0.025)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    padding: 14,
  },
  challengeRulesPanel: {
    gap: 16,
    paddingTop: 8,
  },
  ruleRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 14,
  },
  ruleLink: {
    color: "#5EE9B4",
    fontSize: 14,
    fontWeight: "800",
  },
  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  actionTile: {
    aspectRatio: 1,
    backgroundColor: "#181D2D",
    borderRadius: 15,
    justifyContent: "space-between",
    padding: 16,
    width: "48%",
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  actionLabel: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 21,
  },
  modalScrim: {
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  addCashModal: {
    backgroundColor: "#10192D",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
    padding: 20,
    width: "100%",
  },
  cashOutModal: {
    backgroundColor: "#111A2D",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
    maxHeight: "84%",
    padding: 20,
    width: "100%",
  },
  cashOutRows: {
    gap: 0,
  },
  withdrawList: {
    maxHeight: 360,
  },
  withdrawRow: {
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
    paddingVertical: 12,
  },
  withdrawAllButton: {
    alignItems: "center",
    alignSelf: "flex-end",
    backgroundColor: "#73E3B3",
    borderRadius: 8,
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  withdrawAllText: {
    color: "#07101F",
    fontSize: 12,
    fontWeight: "900",
  },
  challengeDetailModal: {
    backgroundColor: "#111A2D",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
    maxHeight: "86%",
    padding: 20,
    width: "100%",
  },
  modalSheet: {
    backgroundColor: "#0B1426",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    maxHeight: "82%",
    padding: 20,
    width: "100%",
  },
  modalHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
  },
  modalEyebrow: {
    color: "#6EE7B7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
  modalTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 0,
  },
  modalClose: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 999,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  modalCloseText: {
    color: "#D4D4D8",
    fontSize: 18,
    fontWeight: "900",
  },
  modalRows: {
    paddingTop: 16,
  },
  friendRow: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderRadius: 14,
    flexDirection: "row",
    gap: 12,
    padding: 14,
  },
  achievementRow: {
    alignItems: "center",
    borderBottomColor: "rgba(255, 255, 255, 0.07)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    paddingVertical: 14,
  },
  achievementRowLocked: {
    opacity: 0.6,
  },
  achievementStatus: {
    color: "#5EE9B4",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    maxWidth: 96,
    textAlign: "right",
    textTransform: "uppercase",
  },
  friendRequestCard: {
    borderRadius: 12,
    paddingVertical: 8,
  },
  miniPrimaryButton: {
    backgroundColor: "#6EE7B7",
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  miniPrimaryText: {
    color: "#07101F",
    fontSize: 12,
    fontWeight: "900",
  },
  miniMutedButton: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  removeCircle: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 999,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  removeCircleText: {
    color: "#A1A1AA",
    fontSize: 16,
    fontWeight: "900",
  },
  quickCashGrid: {
    flexDirection: "row",
    gap: 12,
  },
  quickCashButton: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 12,
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
  },
  quickCashActive: {
    backgroundColor: "#6EE7B7",
  },
  quickCashText: {
    color: "#D4D4D8",
    fontSize: 13,
    fontWeight: "900",
  },
  quickCashActiveText: {
    color: "#000000",
  },
  modalLabel: {
    color: "#71717A",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  modalInput: {
    backgroundColor: "rgba(0, 0, 0, 0.2)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
    minHeight: 54,
    paddingHorizontal: 16,
  },
  modalHelp: {
    color: "#A1A1AA",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 21,
  },
  warningText: {
    color: "#FFCB77",
  },
  onboardingPresetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  onboardingPresetButton: {
    alignItems: "center",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    flexBasis: "47%",
    flexGrow: 1,
    justifyContent: "center",
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  onboardingPresetActive: {
    backgroundColor: "rgba(17, 185, 130, 0.1)",
    borderColor: "#11B982",
  },
  onboardingPresetText: {
    color: "#93A3BD",
    fontSize: 17,
    fontWeight: "800",
  },
  onboardingPresetTextActive: {
    color: "#FFFFFF",
  },
  modalMessage: {
    backgroundColor: "rgba(0, 0, 0, 0.2)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    color: "#E4E4E7",
    fontSize: 14,
    fontWeight: "800",
    padding: 14,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  modalCancel: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 14,
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
  },
  modalCancelText: {
    color: "#D4D4D8",
    fontSize: 14,
    fontWeight: "900",
  },
  modalSubmit: {
    alignItems: "center",
    backgroundColor: "#6EE7B7",
    borderRadius: 14,
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
  },
  modalSubmitText: {
    color: "#000000",
    fontSize: 14,
    fontWeight: "900",
  },
  settingsSectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    justifyContent: "space-between",
  },
  settingsActionButton: {
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  settingsActionText: {
    color: "#E4E4E7",
    fontSize: 12,
    fontWeight: "900",
  },
  settingsRows: {
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  settingsInfoRow: {
    alignItems: "center",
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 56,
    paddingVertical: 14,
  },
  settingsForm: {
    gap: 12,
  },
  verifiedCampusCard: {
    backgroundColor: "rgba(94, 233, 180, 0.06)",
    borderColor: "rgba(94, 233, 180, 0.2)",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
    padding: 16,
  },
  verifiedCampusEyebrow: {
    color: "#5EE9B4",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  verifiedCampusTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  settingsResetRow: {
    alignItems: "center",
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 14,
    justifyContent: "space-between",
    minHeight: 66,
    paddingVertical: 14,
  },
  settingsDangerSection: {
    borderTopColor: "rgba(252, 165, 165, 0.15)",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 18,
  },
  dangerOutlineButton: {
    borderColor: "rgba(252, 165, 165, 0.3)",
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  dangerOutlineText: {
    color: "#FEE2E2",
    fontSize: 12,
    fontWeight: "900",
  },
  deleteModal: {
    backgroundColor: "#111827",
    borderColor: "rgba(252, 165, 165, 0.2)",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
    padding: 24,
    width: "100%",
  },
  deleteModalTitle: {
    color: "#FEE2E2",
    fontSize: 24,
    fontWeight: "800",
  },
  deleteSubmit: {
    alignItems: "center",
    backgroundColor: "#FB7185",
    borderRadius: 14,
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
  },
  deleteSubmitText: {
    color: "#07101F",
    fontSize: 13,
    fontWeight: "900",
  },
  challengeRulesModal: {
    backgroundColor: "#0D1728",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 22,
    padding: 24,
    width: "100%",
  },
  challengeRulesList: {
    gap: 20,
  },
  leaveModal: {
    backgroundColor: "#0B1426",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
    padding: 24,
    width: "100%",
  },
  leaveModalTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "600",
  },
  leaveSubmit: {
    alignItems: "center",
    borderColor: "rgba(252, 165, 165, 0.4)",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
  },
  leaveSubmitText: {
    color: "#FCA5A5",
    fontSize: 14,
    fontWeight: "700",
  },
  onboardingRoot: {
    backgroundColor: "#0B1426",
    flex: 1,
    paddingBottom: 8,
    paddingTop: 8,
  },
  onboardingProgressTrack: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    height: 4,
  },
  onboardingProgressFill: {
    backgroundColor: "#11B982",
    height: "100%",
  },
  onboardingStepText: {
    color: "#72849F",
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  onboardingHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  onboardingBrand: {
    color: "#5EE9B4",
    fontSize: 22,
    fontWeight: "900",
  },
  onboardingLogo: {
    height: 34,
    width: 150,
  },
  onboardingHeroLogo: {
    height: 96,
    width: 240,
  },
  onboardingSkip: {
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  onboardingSkipText: {
    color: "#93A3BD",
    fontSize: 14,
    fontWeight: "600",
  },
  onboardingBodyScroll: {
    flex: 1,
  },
  onboardingBody: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  onboardingTitle: {
    color: "#F6F8FC",
    fontSize: 43,
    fontWeight: "600",
    letterSpacing: 0,
    lineHeight: 46,
    marginTop: 32,
  },
  onboardingCopy: {
    color: "#93A3BD",
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 28,
    marginTop: 20,
  },
  onboardingExample: {
    gap: 14,
    marginTop: 28,
  },
  onboardingCashLabel: {
    color: "#E2E8F0",
    fontSize: 16,
    fontWeight: "700",
  },
  onboardingFooter: {
    alignItems: "center",
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  onboardingFooterButton: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 14,
    flex: 1,
    minHeight: 50,
    justifyContent: "center",
  },
  onboardingFooterText: {
    color: "#CBD5E1",
    fontSize: 14,
    fontWeight: "900",
  },
  onboardingPrimaryButton: {
    alignItems: "center",
    backgroundColor: "#11B982",
    borderRadius: 14,
    flex: 1,
    minHeight: 50,
    justifyContent: "center",
  },
  onboardingPrimaryText: {
    color: "#07101F",
    fontSize: 14,
    fontWeight: "900",
  },
  saveProgressBody: {
    gap: 14,
    paddingBottom: 28,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  guestBanner: {
    alignItems: "center",
    backgroundColor: "rgba(94, 233, 180, 0.12)",
    borderColor: "rgba(94, 233, 180, 0.28)",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  guestBannerAction: {
    color: "#5EE9B4",
    fontSize: 14,
    fontWeight: "800",
  },
  guestBannerCopy: {
    flex: 1,
    gap: 2,
  },
  guestBannerText: {
    color: "#93A3BD",
    fontSize: 13,
    lineHeight: 18,
  },
  guestBannerTitle: {
    color: "#F6F8FC",
    fontSize: 14,
    fontWeight: "800",
  },
  guestSettingsCard: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    marginTop: 12,
    padding: 16,
  },
  guestSettingsTitle: {
    color: "#F6F8FC",
    fontSize: 18,
    fontWeight: "700",
  },
  guestInlineNotice: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    marginTop: 12,
    padding: 14,
  },
  guestInlineNoticeButton: {
    alignSelf: "flex-start",
    backgroundColor: "#11B982",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  guestInlineNoticeButtonText: {
    color: "#07101F",
    fontSize: 13,
    fontWeight: "800",
  },
  guestInlineNoticeText: {
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 20,
  },
  segmented: {
    backgroundColor: "rgba(0, 0, 0, 0.2)",
    borderRadius: 999,
    flexDirection: "row",
    gap: 4,
    padding: 4,
  },
  segment: {
    alignItems: "center",
    borderRadius: 999,
    flex: 1,
    paddingVertical: 10,
  },
  activeSegment: {
    backgroundColor: "#5EE9B4",
  },
  segmentText: {
    color: "#A1A1AA",
    fontSize: 13,
    fontWeight: "900",
  },
  activeSegmentText: {
    color: "#000000",
  },
  messageText: {
    color: "#5EE9B4",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19,
  },
  plainSection: {
    gap: 12,
    paddingVertical: 18,
  },
  plainSectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  plainTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
  },
  plainMeta: {
    color: "#579EBF",
    fontSize: 12,
    fontWeight: "700",
  },
  plainRows: {
    gap: 8,
  },
  webListRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 64,
    paddingVertical: 12,
  },
  webLogo: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  webLogoText: {
    color: "#000000",
    fontSize: 12,
    fontWeight: "900",
  },
  activePixelIcon: {
    opacity: 1,
  },
  inactivePixelIcon: {
    opacity: 0.78,
  },
  stack: {
    gap: 14,
  },
  heroCard: {
    backgroundColor: "#111827",
    borderColor: "#273247",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    padding: 18,
  },
  heroLabel: {
    color: "#AEB7C8",
    fontSize: 13,
    fontWeight: "800",
  },
  heroValue: {
    color: "#F8FAFC",
    fontSize: 39,
    fontWeight: "900",
    letterSpacing: 0,
  },
  metricRow: {
    flexDirection: "row",
    gap: 10,
  },
  metric: {
    backgroundColor: "#172033",
    borderRadius: 8,
    flex: 1,
    gap: 5,
    padding: 12,
  },
  metricLabel: {
    color: "#8D99AD",
    fontSize: 12,
    fontWeight: "800",
  },
  metricValue: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
  },
  positive: {
    color: "#5EE9B4",
  },
  negative: {
    color: "#FB7185",
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionHint: {
    color: "#5EE9B4",
    fontSize: 12,
    fontWeight: "900",
  },
  twoColumn: {
    flexDirection: "row",
    gap: 10,
  },
  miniPanel: {
    backgroundColor: "#111827",
    borderColor: "#273247",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    gap: 8,
    padding: 16,
  },
  panelValue: {
    color: "#F8FAFC",
    fontSize: 26,
    fontWeight: "900",
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "900",
  },
  sectionBody: {
    backgroundColor: "#111827",
    borderColor: "#273247",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  listRow: {
    alignItems: "center",
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    minHeight: 66,
    paddingHorizontal: 14,
  },
  rowIcon: {
    alignItems: "center",
    backgroundColor: "#172033",
    borderRadius: 8,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  rowIconText: {
    color: "#5EE9B4",
    fontSize: 16,
    fontWeight: "900",
  },
  rowMain: {
    flex: 1,
  },
  rowLabel: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "900",
  },
  rowDetail: {
    color: "#8D99AD",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3,
  },
  rowValue: {
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "900",
  },
  emptyText: {
    color: "#8D99AD",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 21,
    padding: 16,
  },
  searchPill: {
    alignItems: "center",
    backgroundColor: "#172033",
    borderColor: "#2E3B50",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  searchFallback: {
    color: "#8D99AD",
    fontSize: 13,
    fontWeight: "900",
  },
  searchText: {
    color: "#8D99AD",
    fontSize: 15,
    fontWeight: "800",
  },
  notice: {
    backgroundColor: "#111827",
    borderColor: "#FB7185",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
    padding: 16,
  },
  noticeTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "900",
  },
  centerPanel: {
    alignItems: "center",
    backgroundColor: "#111827",
    borderRadius: 8,
    minHeight: 180,
    justifyContent: "center",
  },
  tabSafeArea: {
    backgroundColor: "#141D2F",
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabBar: {
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  tabItem: {
    alignItems: "center",
    borderRadius: 8,
    flex: 1,
    gap: 3,
    minHeight: 58,
    justifyContent: "center",
  },
  activeTabItem: {
    backgroundColor: "rgba(255, 255, 255, 0.09)",
  },
  tabFallbackIcon: {
    color: "#8D99AD",
    fontSize: 14,
    fontWeight: "900",
  },
  tabLabel: {
    color: "#8D99AD",
    fontSize: 10,
    fontWeight: "900",
  },
  activeTabText: {
    color: "#5EE9B4",
  },
});
