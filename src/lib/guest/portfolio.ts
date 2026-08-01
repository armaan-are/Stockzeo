import { NVDA_DEMO_SNAPSHOT } from "./generated/nvda-demo-snapshot.ts";

export const GUEST_STATE_VERSION = 3 as const;
export const GUEST_STARTING_CASH = 1000;
export const MAX_GUEST_HOLDINGS = 50;
export const MAX_GUEST_TRADES = 100;
export const MAX_GUEST_HISTORY_POINTS = 366;
export const MAX_GUEST_ORDER_VALUE = 1_000_000;

export type GuestTradeSide = "buy" | "sell";

export type GuestHolding = {
  averageCost: number;
  companyName: string;
  currentPrice: number;
  dailyChangePercent: number;
  quantity: number;
  symbol: string;
};

export type GuestTrade = {
  clientOrderId: string;
  createdAt: string;
  orderMode: "dollars" | "shares";
  price: number;
  quantity: number;
  requestedAmount: number;
  side: GuestTradeSide;
  symbol: string;
  totalAmount: number;
};

export type GuestHistoryPoint = {
  cashBalance: number;
  recordedOn: string;
  totalValue: number;
};

export type GuestPortfolioState = {
  cashBalance: number;
  createdAt: string;
  guestId: string;
  history: GuestHistoryPoint[];
  holdings: GuestHolding[];
  realizedGainLoss: number;
  sequence: number;
  startingBalance: number;
  trades: GuestTrade[];
  updatedAt: string;
  version: typeof GUEST_STATE_VERSION;
};

export type GuestOrder = {
  clientOrderId: string;
  companyName: string;
  dailyChangePercent: number;
  orderMode: "dollars" | "shares";
  requestedAmount: number;
  side: GuestTradeSide;
  symbol: string;
};

export type GuestQuote = {
  price: number;
  symbol: string;
};

export type GuestExecution = {
  clientOrderId: string;
  price: number;
  quantity: number;
  replayed: boolean;
  side: GuestTradeSide;
  symbol: string;
  totalAmount: number;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SYMBOL_PATTERN = /^[A-Z][A-Z0-9.-]{0,9}$/;
const CLIENT_ORDER_ID_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function createGuestPortfolio(
  guestId: string,
  now = new Date()
): GuestPortfolioState {
  if (!UUID_PATTERN.test(guestId)) {
    throw new Error("Guest id is invalid.");
  }

  const purchaseDate = new Date(NVDA_DEMO_SNAPSHOT.purchaseAt);
  const purchasePrice = NVDA_DEMO_SNAPSHOT.purchasePrice;
  const currentPrice = NVDA_DEMO_SNAPSHOT.latestPrice;
  const quantity = 4;
  const investedAmount = roundMoney(purchasePrice * quantity);
  const cashBalance = roundMoney(GUEST_STARTING_CASH - investedAmount);
  const history = NVDA_DEMO_SNAPSHOT.dailyCloses.map(([recordedOn, price]) => ({
    cashBalance,
    recordedOn,
    totalValue: roundMoney(cashBalance + quantity * price),
  }));
  const priorPrice = NVDA_DEMO_SNAPSHOT.dailyCloses.at(-2)?.[1] ?? currentPrice;
  const dailyChangePercent = roundPercent(
    ((currentPrice - priorPrice) / priorPrice) * 100
  );
  const state: GuestPortfolioState = {
    cashBalance,
    createdAt: purchaseDate.toISOString(),
    guestId,
    history,
    holdings: [
      {
        averageCost: purchasePrice,
        companyName: "NVIDIA Corporation",
        currentPrice,
        dailyChangePercent,
        quantity,
        symbol: "NVDA",
      },
    ],
    realizedGainLoss: 0,
    sequence: 1,
    startingBalance: GUEST_STARTING_CASH,
    trades: [
      {
        clientOrderId: "stockzeo-demo-nvda",
        createdAt: purchaseDate.toISOString(),
        orderMode: "dollars",
        price: purchasePrice,
        quantity,
        requestedAmount: investedAmount,
        side: "buy",
        symbol: "NVDA",
        totalAmount: investedAmount,
      },
    ],
    updatedAt: now.toISOString(),
    version: GUEST_STATE_VERSION,
  };

  return normalizeGuestPortfolio(state);
}

export function executeGuestMarketOrder(
  state: GuestPortfolioState,
  order: GuestOrder,
  quote: GuestQuote,
  now = new Date()
): { execution: GuestExecution; state: GuestPortfolioState } {
  const current = normalizeGuestPortfolio(state);
  const symbol = normalizeSymbol(order.symbol);
  const quoteSymbol = normalizeSymbol(quote.symbol);
  const clientOrderId = order.clientOrderId.trim();

  if (!symbol || quoteSymbol !== symbol) {
    throw new Error("Unable to verify the requested stock symbol.");
  }

  if (!CLIENT_ORDER_ID_PATTERN.test(clientOrderId)) {
    throw new Error("Client order id is invalid.");
  }

  const replay = getGuestOrderReplay(current, order);
  if (replay) return { execution: replay, state: current };

  const price = roundPrice(quote.price);

  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("Current market price is unavailable.");
  }

  const quantity = getOrderQuantity(order, price);
  const totalAmount = roundMoney(quantity * price);

  if (quantity <= 0 || totalAmount <= 0 || totalAmount > MAX_GUEST_ORDER_VALUE) {
    throw new Error("Order amount is outside the supported range.");
  }

  const holdings = current.holdings.map((holding) => ({ ...holding }));
  const holdingIndex = holdings.findIndex((holding) => holding.symbol === symbol);
  const existingHolding = holdingIndex >= 0 ? holdings[holdingIndex] : undefined;
  let cashBalance = current.cashBalance;
  let realizedGainLoss = current.realizedGainLoss;

  if (order.side === "buy") {
    if (cashBalance < totalAmount) {
      throw new Error("Insufficient virtual cash for this order.");
    }

    if (!existingHolding && holdings.length >= MAX_GUEST_HOLDINGS) {
      throw new Error(`Guest portfolios support up to ${MAX_GUEST_HOLDINGS} holdings.`);
    }

    const existingQuantity = existingHolding?.quantity ?? 0;
    const nextQuantity = roundShares(existingQuantity + quantity);
    const costBasis = existingQuantity * (existingHolding?.averageCost ?? 0);
    const nextHolding: GuestHolding = {
      averageCost: roundPrice((costBasis + totalAmount) / nextQuantity),
      companyName: sanitizeCompanyName(order.companyName, symbol),
      currentPrice: price,
      dailyChangePercent: roundPercent(order.dailyChangePercent),
      quantity: nextQuantity,
      symbol,
    };

    if (holdingIndex >= 0) holdings[holdingIndex] = nextHolding;
    else holdings.push(nextHolding);
    cashBalance = roundMoney(cashBalance - totalAmount);
  } else {
    if (!existingHolding || existingHolding.quantity < quantity) {
      throw new Error("Insufficient share ownership for this sale.");
    }

    const nextQuantity = roundShares(existingHolding.quantity - quantity);
    const realizedDelta = roundMoney(
      (price - existingHolding.averageCost) * quantity
    );

    if (nextQuantity <= 0) holdings.splice(holdingIndex, 1);
    else {
      holdings[holdingIndex] = {
        ...existingHolding,
        currentPrice: price,
        dailyChangePercent: roundPercent(order.dailyChangePercent),
        quantity: nextQuantity,
      };
    }

    cashBalance = roundMoney(cashBalance + totalAmount);
    realizedGainLoss = roundMoney(realizedGainLoss + realizedDelta);
  }

  holdings.sort((left, right) => left.symbol.localeCompare(right.symbol));
  const trade: GuestTrade = {
    clientOrderId,
    createdAt: now.toISOString(),
    orderMode: order.orderMode,
    price,
    quantity,
    requestedAmount: getRequestedAmount(order),
    side: order.side,
    symbol,
    totalAmount,
  };
  const nextState = withDailyHistory(
    {
      ...current,
      cashBalance,
      holdings,
      realizedGainLoss,
      sequence: current.sequence + 1,
      trades: [trade, ...current.trades].slice(0, MAX_GUEST_TRADES),
      updatedAt: now.toISOString(),
    },
    now
  );

  return {
    execution: {
      clientOrderId,
      price,
      quantity,
      replayed: false,
      side: order.side,
      symbol,
      totalAmount,
    },
    state: nextState,
  };
}

export function getGuestOrderReplay(
  state: GuestPortfolioState,
  order: GuestOrder
): GuestExecution | null {
  const current = normalizeGuestPortfolio(state);
  const symbol = normalizeSymbol(order.symbol);
  const clientOrderId = order.clientOrderId.trim();

  if (!symbol || !CLIENT_ORDER_ID_PATTERN.test(clientOrderId)) {
    throw new Error("Guest order is invalid.");
  }

  const existingTrade = current.trades.find(
    (trade) => trade.clientOrderId === clientOrderId
  );
  if (!existingTrade) return null;

  const requestedAmount = getRequestedAmount(order);
  if (
    !requestedAmount ||
    existingTrade.symbol !== symbol ||
    existingTrade.side !== order.side ||
    existingTrade.orderMode !== order.orderMode ||
    Math.abs(existingTrade.requestedAmount - requestedAmount) > 0.000001
  ) {
    throw new Error("This client order id was already used for another order.");
  }

  return {
    clientOrderId,
    price: existingTrade.price,
    quantity: existingTrade.quantity,
    replayed: true,
    side: existingTrade.side,
    symbol: existingTrade.symbol,
    totalAmount: existingTrade.totalAmount,
  };
}

export function getGuestPortfolioMetrics(state: GuestPortfolioState) {
  const holdingsValue = roundMoney(
    state.holdings.reduce(
      (total, holding) => total + holding.quantity * holding.currentPrice,
      0
    )
  );
  const unrealizedGainLoss = roundMoney(
    state.holdings.reduce(
      (total, holding) =>
        total + holding.quantity * (holding.currentPrice - holding.averageCost),
      0
    )
  );

  return {
    accountValue: roundMoney(state.cashBalance + holdingsValue),
    holdingsValue,
    unrealizedGainLoss,
  };
}

export function normalizeGuestPortfolio(value: unknown): GuestPortfolioState {
  if (!value || typeof value !== "object") {
    throw new Error("Guest portfolio is invalid.");
  }

  const source = value as Partial<GuestPortfolioState>;

  if (
    source.version !== GUEST_STATE_VERSION ||
    typeof source.guestId !== "string" ||
    !UUID_PATTERN.test(source.guestId) ||
    !Number.isInteger(source.sequence) ||
    Number(source.sequence) < 0 ||
    Number(source.sequence) > 100_000 ||
    source.startingBalance !== GUEST_STARTING_CASH ||
    !isMoney(source.cashBalance, 0, 2_000_000) ||
    !isMoney(source.realizedGainLoss, -2_000_000, 2_000_000) ||
    !isIsoTimestamp(source.createdAt) ||
    !isIsoTimestamp(source.updatedAt) ||
    !Array.isArray(source.holdings) ||
    source.holdings.length > MAX_GUEST_HOLDINGS ||
    !Array.isArray(source.trades) ||
    source.trades.length > MAX_GUEST_TRADES ||
    !Array.isArray(source.history) ||
    source.history.length > MAX_GUEST_HISTORY_POINTS
  ) {
    throw new Error("Guest portfolio is invalid.");
  }

  const holdings = source.holdings.map(normalizeHolding);
  const symbols = new Set(holdings.map((holding) => holding.symbol));
  const trades = source.trades.map(normalizeTrade);
  const orderIds = new Set(trades.map((trade) => trade.clientOrderId));
  const history = source.history.map(normalizeHistoryPoint);
  const historyDates = new Set(history.map((point) => point.recordedOn));

  if (
    symbols.size !== holdings.length ||
    orderIds.size !== trades.length ||
    historyDates.size !== history.length
  ) {
    throw new Error("Guest portfolio contains duplicate records.");
  }

  return {
    cashBalance: roundMoney(source.cashBalance),
    createdAt: source.createdAt,
    guestId: source.guestId,
    history,
    holdings,
    realizedGainLoss: roundMoney(source.realizedGainLoss),
    sequence: Number(source.sequence),
    startingBalance: GUEST_STARTING_CASH,
    trades,
    updatedAt: source.updatedAt,
    version: GUEST_STATE_VERSION,
  };
}

function getOrderQuantity(order: GuestOrder, price: number) {
  const requestedAmount = getRequestedAmount(order);

  if (!requestedAmount) return 0;

  return roundShares(
    order.orderMode === "dollars" ? requestedAmount / price : requestedAmount
  );
}

function getRequestedAmount(order: GuestOrder) {
  const requestedAmount = Number(order.requestedAmount);

  if (
    !Number.isFinite(requestedAmount) ||
    requestedAmount <= 0 ||
    requestedAmount > MAX_GUEST_ORDER_VALUE
  ) {
    return 0;
  }

  return order.orderMode === "dollars"
    ? roundMoney(requestedAmount)
    : roundShares(requestedAmount);
}

function withDailyHistory(
  state: GuestPortfolioState,
  now: Date
): GuestPortfolioState {
  const { accountValue } = getGuestPortfolioMetrics(state);
  const recordedOn = now.toISOString().slice(0, 10);
  const history = state.history.filter((point) => point.recordedOn !== recordedOn);
  history.push({
    cashBalance: state.cashBalance,
    recordedOn,
    totalValue: accountValue,
  });
  history.sort((left, right) => left.recordedOn.localeCompare(right.recordedOn));

  return {
    ...state,
    history: history.slice(-MAX_GUEST_HISTORY_POINTS),
  };
}

function normalizeHolding(value: unknown): GuestHolding {
  if (!value || typeof value !== "object") throw new Error("Guest holding is invalid.");
  const holding = value as Partial<GuestHolding>;
  const symbol = normalizeSymbol(holding.symbol);

  if (
    !symbol ||
    !isNumber(holding.quantity, 0.000001, 1_000_000) ||
    !isNumber(holding.averageCost, 0.0001, 1_000_000) ||
    !isNumber(holding.currentPrice, 0.0001, 1_000_000) ||
    !isNumber(holding.dailyChangePercent, -1000, 1000)
  ) {
    throw new Error("Guest holding is invalid.");
  }

  return {
    averageCost: roundPrice(holding.averageCost),
    companyName: sanitizeCompanyName(holding.companyName, symbol),
    currentPrice: roundPrice(holding.currentPrice),
    dailyChangePercent: roundPercent(holding.dailyChangePercent),
    quantity: roundShares(holding.quantity),
    symbol,
  };
}

function normalizeTrade(value: unknown): GuestTrade {
  if (!value || typeof value !== "object") throw new Error("Guest trade is invalid.");
  const trade = value as Partial<GuestTrade>;
  const symbol = normalizeSymbol(trade.symbol);

  if (
    !symbol ||
    (trade.side !== "buy" && trade.side !== "sell") ||
    (trade.orderMode !== "dollars" && trade.orderMode !== "shares") ||
    typeof trade.clientOrderId !== "string" ||
    !CLIENT_ORDER_ID_PATTERN.test(trade.clientOrderId) ||
    !isIsoTimestamp(trade.createdAt) ||
    !isNumber(trade.quantity, 0.000001, 1_000_000) ||
    !isNumber(trade.requestedAmount, 0.000001, MAX_GUEST_ORDER_VALUE) ||
    !isNumber(trade.price, 0.0001, 1_000_000) ||
    !isMoney(trade.totalAmount, 0.01, MAX_GUEST_ORDER_VALUE)
  ) {
    throw new Error("Guest trade is invalid.");
  }

  return {
    clientOrderId: trade.clientOrderId,
    createdAt: trade.createdAt,
    orderMode: trade.orderMode,
    price: roundPrice(trade.price),
    quantity: roundShares(trade.quantity),
    requestedAmount:
      trade.orderMode === "dollars"
        ? roundMoney(trade.requestedAmount)
        : roundShares(trade.requestedAmount),
    side: trade.side,
    symbol,
    totalAmount: roundMoney(trade.totalAmount),
  };
}

function normalizeHistoryPoint(value: unknown): GuestHistoryPoint {
  if (!value || typeof value !== "object") throw new Error("Guest history is invalid.");
  const point = value as Partial<GuestHistoryPoint>;

  if (
    typeof point.recordedOn !== "string" ||
    !ISO_DATE_PATTERN.test(point.recordedOn) ||
    !isMoney(point.cashBalance, 0, 2_000_000) ||
    !isMoney(point.totalValue, 0, 4_000_000)
  ) {
    throw new Error("Guest history is invalid.");
  }

  return {
    cashBalance: roundMoney(point.cashBalance),
    recordedOn: point.recordedOn,
    totalValue: roundMoney(point.totalValue),
  };
}

function normalizeSymbol(value: unknown) {
  if (typeof value !== "string") return "";
  const symbol = value.trim().toUpperCase();
  return SYMBOL_PATTERN.test(symbol) ? symbol : "";
}

function sanitizeCompanyName(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const normalized = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
  return normalized || fallback;
}

function isIsoTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 40 &&
    Number.isFinite(Date.parse(value))
  );
}

function isMoney(value: unknown, min: number, max: number): value is number {
  return isNumber(value, min, max);
}

function isNumber(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

function roundPrice(value: number) {
  return Number(value.toFixed(4));
}

function roundShares(value: number) {
  return Number(value.toFixed(6));
}

function roundPercent(value: number) {
  return Number(Number(value || 0).toFixed(4));
}
