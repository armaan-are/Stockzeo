import { useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Line,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

export type ChartPoint = {
  timestamp: number;
  value: number;
};

export type ChartRange =
  | "1D"
  | "5D"
  | "1W"
  | "1M"
  | "3M"
  | "6M"
  | "YTD"
  | "1Y"
  | "2Y"
  | "ALL";

type MobileChartProps = {
  compact?: boolean;
  data: ChartPoint[];
  height?: number;
  onScrubActiveChange?: (active: boolean) => void;
  onScrub?: (point: ChartPoint) => void;
  onScrubEnd?: () => void;
  positive?: boolean;
  range: ChartRange;
  websiteScale?: boolean;
};

type PositionedPoint = ChartPoint & {
  x: number;
  y: number;
};

const MINT = "#5EE9B4";
const RED = "#FB7185";
const PAGE = "#0B1426";

export function normalizeChartPoints<T>(
  rows: T[],
  getTimestamp: (row: T) => number,
  getValue: (row: T) => number,
) {
  const byTimestamp = new Map<number, ChartPoint>();

  rows.forEach((row) => {
    const timestamp = getTimestamp(row);
    const value = getValue(row);

    if (Number.isFinite(timestamp) && Number.isFinite(value)) {
      byTimestamp.set(timestamp, { timestamp, value });
    }
  });

  return [...byTimestamp.values()].sort(
    (left, right) => left.timestamp - right.timestamp,
  );
}

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: value >= 1000 ? 0 : 2,
    style: "currency",
  }).format(value);
}

function formatDate(timestamp: number, range: ChartRange) {
  const date = new Date(timestamp);

  if (range === "1D") {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  if (range === "5D") {
    return date.toLocaleString("en-US", {
      hour: "numeric",
      weekday: "short",
    });
  }

  if (range === "1W") {
    return date.toLocaleDateString("en-US", {
      hour: "numeric",
      month: "short",
      weekday: "short",
    });
  }

  if (range === "1M" || range === "3M" || range === "6M" || range === "YTD") {
    return date.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
    });
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function getWebsiteTickIndexes(pointCount: number, range: ChartRange) {
  if (pointCount <= 1) return [0];

  const tickCount =
    range === "1D" || range === "5D" || range === "1W"
      ? 5
      : range === "ALL"
        ? 6
        : 4;
  const lastIndex = pointCount - 1;

  return Array.from({ length: tickCount }, (_, index) =>
    Math.round((index / (tickCount - 1)) * lastIndex),
  ).filter((index, position, indexes) => indexes.indexOf(index) === position);
}

function formatReadoutDate(timestamp: number, range: ChartRange) {
  const date = new Date(timestamp);

  if (range === "1D" || range === "1W") {
    return date.toLocaleString("en-US", {
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      month: "short",
    });
  }

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function createLinePath(points: PositionedPoint[]) {
  if (!points.length) return "";

  return points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`,
    )
    .join(" ");
}

export function MobileChart({
  compact = false,
  data,
  height = compact ? 176 : 250,
  onScrubActiveChange,
  onScrub,
  onScrubEnd,
  positive,
  range,
  websiteScale = false,
}: MobileChartProps) {
  const [width, setWidth] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointsRef = useRef<PositionedPoint[]>([]);
  const onScrubRef = useRef(onScrub);
  const onScrubActiveChangeRef = useRef(onScrubActiveChange);
  const onScrubEndRef = useRef(onScrubEnd);
  const selectedIndexRef = useRef<number | null>(null);
  const scrubbingRef = useRef(false);
  const touchStartRef = useRef({ x: 0, y: 0 });

  onScrubRef.current = onScrub;
  onScrubActiveChangeRef.current = onScrubActiveChange;
  onScrubEndRef.current = onScrubEnd;
  selectedIndexRef.current = selectedIndex;

  useEffect(() => {
    return () => {
      if (endTimerRef.current) clearTimeout(endTimerRef.current);
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      onScrubActiveChangeRef.current?.(false);
    };
  }, []);

  const clean = normalizeChartPoints(data, (point) => point.timestamp, (point) => point.value);
  const isPositive =
    positive ??
    (clean.length < 2
      ? true
      : clean[clean.length - 1].value >= clean[0].value);
  const color = isPositive ? MINT : RED;
  const chartHeight = Math.max(height, compact ? 150 : 210);
  const top = 44;
  const bottom = compact ? 22 : 30;
  const left = compact ? 10 : 12;
  const right = compact ? 10 : 12;
  const usableWidth = Math.max(width - left - right, 1);
  const usableHeight = chartHeight - top - bottom;
  const values = clean.map((point) => point.value);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 1;
  const visualSpread = Math.max(
    rawMax - rawMin,
    Math.abs(rawMax) * 0.012,
    websiteScale ? 100 : 1,
  );
  const domainPadding = websiteScale ? 0.12 : 0.16;
  const min =
    websiteScale && rawMin >= 0
      ? Math.max(0, rawMin - visualSpread * domainPadding)
      : rawMin - visualSpread * domainPadding;
  const max = rawMax + visualSpread * domainPadding;
  const spread = Math.max(max - min, 1);
  const positioned = clean.map((point, index) => ({
    ...point,
    x:
      clean.length === 1
        ? left + usableWidth / 2
        : left + (index / (clean.length - 1)) * usableWidth,
    y: top + (1 - (point.value - min) / spread) * usableHeight,
  }));
  pointsRef.current = positioned;

  const linePath = createLinePath(positioned);
  const baseY = chartHeight - bottom;
  const fillPath = positioned.length
    ? `${linePath} L ${positioned[positioned.length - 1].x.toFixed(2)} ${baseY} L ${positioned[0].x.toFixed(2)} ${baseY} Z`
    : "";
  const selected =
    selectedIndex === null ? positioned[positioned.length - 1] : positioned[selectedIndex];
  const bottomLabels =
    positioned.length > 2
      ? websiteScale
        ? getWebsiteTickIndexes(positioned.length, range).map(
            (index) => positioned[index],
          )
        : compact
          ? []
          : [
              positioned[0],
              positioned[Math.floor((positioned.length - 1) / 2)],
              positioned[positioned.length - 1],
            ]
      : [];

  function selectNearest(locationX: number) {
    if (!pointsRef.current.length) return;

    const firstX = pointsRef.current[0].x;
    const lastX = pointsRef.current[pointsRef.current.length - 1].x;
    const touchWidth = Math.max(lastX - firstX, 1);
    const nextIndex =
      pointsRef.current.length === 1
        ? 0
        : Math.round(
            ((Math.max(firstX, Math.min(locationX, lastX)) - firstX) /
              touchWidth) *
              (pointsRef.current.length - 1),
          );
    const nextPoint = pointsRef.current[nextIndex];

    if (selectedIndexRef.current !== nextIndex) {
      selectedIndexRef.current = nextIndex;
      setSelectedIndex(nextIndex);
      void Haptics.selectionAsync().catch(() => undefined);
      onScrubRef.current?.({
        timestamp: nextPoint.timestamp,
        value: nextPoint.value,
      });
    }
  }

  function finishTouch() {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;

    if (!scrubbingRef.current) return;

    scrubbingRef.current = false;
    onScrubActiveChangeRef.current?.(false);
    onScrubEndRef.current?.();
    endTimerRef.current = setTimeout(() => setSelectedIndex(null), 120);
  }

  function handleTouchStart(event: GestureResponderEvent) {
    if (endTimerRef.current) clearTimeout(endTimerRef.current);
    touchStartRef.current = {
      x: event.nativeEvent.locationX,
      y: event.nativeEvent.locationY,
    };
    holdTimerRef.current = setTimeout(() => {
      scrubbingRef.current = true;
      onScrubActiveChangeRef.current?.(true);
      selectNearest(touchStartRef.current.x);
    }, 100);
  }

  function handleTouchMove(event: GestureResponderEvent) {
    if (scrubbingRef.current) {
      selectNearest(event.nativeEvent.locationX);
      return;
    }

    const horizontalDistance = Math.abs(
      event.nativeEvent.locationX - touchStartRef.current.x,
    );
    const verticalDistance = Math.abs(
      event.nativeEvent.locationY - touchStartRef.current.y,
    );

    if (horizontalDistance > 10 || verticalDistance > 10) {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }

  function handleLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  if (!clean.length) {
    return (
      <View style={[styles.card, compact ? styles.compactCard : null]}>
        <View style={[styles.empty, { height: chartHeight }]}>
          <View style={styles.emptyLine} />
          <Text style={styles.emptyText}>History will appear here</Text>
        </View>
      </View>
    );
  }

  const bubbleWidth = 142;
  const bubbleX = selected
    ? Math.max(left, Math.min(selected.x - bubbleWidth / 2, width - right - bubbleWidth))
    : left;

  return (
    <View style={[styles.card, compact ? styles.compactCard : null]}>
      <View
        onLayout={handleLayout}
        onTouchCancel={finishTouch}
        onTouchEnd={finishTouch}
        onTouchMove={handleTouchMove}
        onTouchStart={handleTouchStart}
        style={{ height: chartHeight, width: "100%" }}
      >
        {width > 0 ? (
          <Svg height={chartHeight} width={width}>
            <Defs>
              <LinearGradient id={`chartFill-${isPositive ? "gain" : "loss"}`} x1="0" x2="0" y1="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity="0.22" />
                <Stop offset="0.72" stopColor={color} stopOpacity="0.045" />
                <Stop offset="1" stopColor={color} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {fillPath ? (
              <Path d={fillPath} fill={`url(#chartFill-${isPositive ? "gain" : "loss"})`} />
            ) : null}
            <Path
              d={linePath}
              fill="none"
              stroke={color}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={compact ? 2.5 : 3}
            />
            {positioned.length === 1 ? (
              <Circle
                cx={positioned[0].x}
                cy={positioned[0].y}
                fill={PAGE}
                r="5"
                stroke={color}
                strokeWidth="3"
              />
            ) : null}
            {bottomLabels.map((point, index) => (
              <SvgText
                fill="rgba(174,183,200,0.52)"
                fontSize="9"
                fontWeight="700"
                key={`date-${point.timestamp}-${index}`}
                textAnchor={index === 0 ? "start" : index === bottomLabels.length - 1 ? "end" : "middle"}
                x={point.x}
                y={chartHeight - 5}
              >
                {formatDate(point.timestamp, range)}
              </SvgText>
            ))}
            {selectedIndex !== null && selected ? (
              <>
                <Line
                  stroke={color}
                  strokeOpacity="0.62"
                  strokeWidth="1"
                  x1={selected.x}
                  x2={selected.x}
                  y1={40}
                  y2={baseY}
                />
                <Circle
                  cx={selected.x}
                  cy={selected.y}
                  fill={PAGE}
                  r="6"
                  stroke={color}
                  strokeWidth="3"
                />
                <Rect
                  fill={PAGE}
                  height="44"
                  rx="10"
                  width={bubbleWidth}
                  x={bubbleX}
                  y="0"
                />
                <SvgText
                  fill="rgba(174,183,200,0.78)"
                  fontSize="11"
                  fontWeight="700"
                  textAnchor="middle"
                  x={bubbleX + bubbleWidth / 2}
                  y="15"
                >
                  {formatReadoutDate(selected.timestamp, range)}
                </SvgText>
                <SvgText
                  fill={color}
                  fontSize="15"
                  fontWeight="800"
                  textAnchor="middle"
                  x={bubbleX + bubbleWidth / 2}
                  y="35"
                >
                  {formatPrice(selected.value)}
                </SvgText>
              </>
            ) : null}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "transparent",
    borderColor: "transparent",
    borderRadius: 0,
    borderWidth: 0,
    marginHorizontal: -12,
    overflow: "hidden",
    paddingBottom: 8,
    paddingHorizontal: 0,
    paddingTop: 14,
  },
  compactCard: {
    paddingTop: 10,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
  },
  emptyLine: {
    backgroundColor: "rgba(174,183,200,0.16)",
    borderRadius: 99,
    height: 2,
    marginBottom: 14,
    width: "66%",
  },
  emptyText: {
    color: "#717C90",
    fontSize: 12,
    fontWeight: "700",
  },
});
