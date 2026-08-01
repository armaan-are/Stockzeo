"use client";

import { useMemo, useState } from "react";

export type PerformanceChartPoint = {
  timestamp: number;
  value: number;
};

export type PerformanceChartRange =
  | "1d"
  | "5d"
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

type ChartPoint = PerformanceChartPoint & {
  x: number;
  y: number;
};

type ChartTimeDomain = {
  end: number;
  start: number;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
}

function formatHoverDate(timestamp: number) {
  return new Date(timestamp).toLocaleString("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZoneName: "short",
    year: "numeric",
  });
}

function formatTickLabel(
  timestamp: number,
  range: PerformanceChartRange,
  spanDays: number
) {
  const date = new Date(timestamp);

  if (range === "1d" || spanDays <= 2) {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  if (range === "5d") {
    return date.toLocaleString("en-US", {
      hour: "numeric",
      weekday: "short",
    });
  }

  if (range === "1w" || spanDays <= 14) {
    return date.toLocaleDateString("en-US", {
      weekday: "short",
    });
  }

  if (spanDays > 365 * 3 || ["2y", "5y", "10y"].includes(range)) {
    return date.toLocaleDateString("en-US", {
      year: "numeric",
    });
  }

  if (spanDays > 370 || range === "1y" || range === "all") {
    return date.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
  }

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
  });
}

function getTickIndexes(pointCount: number, range: PerformanceChartRange) {
  if (pointCount <= 1) {
    return [0];
  }

  const tickCount =
    range === "1d" || range === "5d" || range === "1w"
      ? 5
      : range === "all" || range === "10y" || range === "5y"
        ? 6
        : 4;
  const lastIndex = pointCount - 1;

  return Array.from({ length: tickCount }, (_, index) =>
    Math.round((index / (tickCount - 1)) * lastIndex)
  ).filter((index, position, indexes) => indexes.indexOf(index) === position);
}

function getChartModel(
  points: PerformanceChartPoint[],
  range: PerformanceChartRange,
  timeDomain?: ChartTimeDomain,
  compressTime = false,
  nativeMobileStyle = false
) {
  if (!points.length) {
    return {
      coordinates: [] as ChartPoint[],
      fillPath: "",
      linePath: "",
      xTicks: [] as { label: string; x: number }[],
      yTicks: [] as { label: string; y: number }[],
    };
  }

  const width = 720;
  const height = 260;
  const left = nativeMobileStyle ? 12 : 46;
  const right = nativeMobileStyle ? 12 : 62;
  const top = nativeMobileStyle ? 44 : 18;
  const bottom = nativeMobileStyle ? 30 : 42;
  const sortedPoints = [...points].sort((left, right) => left.timestamp - right.timestamp);
  const firstTimestamp = timeDomain?.start ?? sortedPoints[0]?.timestamp ?? Date.now();
  const lastTimestamp =
    timeDomain?.end ?? sortedPoints.at(-1)?.timestamp ?? firstTimestamp;
  const timestampSpread = Math.max(lastTimestamp - firstTimestamp, 1);
  const spanDays = Math.max(
    1,
    (lastTimestamp - firstTimestamp) / (24 * 60 * 60 * 1000)
  );
  const values = sortedPoints.map((point) => point.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const rawSpread = Math.max(rawMax - rawMin, Math.abs(rawMax) * 0.012, 100);
  const min =
    rawMin >= 0 ? Math.max(0, rawMin - rawSpread * 0.12) : rawMin - rawSpread * 0.12;
  const max = rawMax + rawSpread * 0.12;
  const spread = Math.max(max - min, 1);
  const usableWidth = width - left - right;
  const usableHeight = height - top - bottom;
  const coordinates = sortedPoints.map((point, index) => {
    const x = compressTime
      ? left + (index / Math.max(sortedPoints.length - 1, 1)) * usableWidth
      : left +
        (Math.min(Math.max(point.timestamp, firstTimestamp), lastTimestamp) -
          firstTimestamp) /
          timestampSpread *
          usableWidth;
    const y = top + (1 - (point.value - min) / spread) * usableHeight;

    return { ...point, x, y };
  });
  const baseY = height - bottom;
  const linePath = coordinates
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    )
    .join(" ");
  const fillPath = linePath
    ? `${linePath} L ${coordinates[coordinates.length - 1].x.toFixed(2)} ${baseY} L ${coordinates[0].x.toFixed(2)} ${baseY} Z`
    : "";
  const yValues = [max, min + spread * 0.66, min + spread * 0.33, min];
  const xTickPoints = compressTime
    ? getTickIndexes(sortedPoints.length, range).map((index) => ({
        timestamp: sortedPoints[index].timestamp,
        x: coordinates[index].x,
      }))
    : timeDomain
    ? Array.from({ length: 5 }, (_, index) =>
        ({
          timestamp: Math.round(firstTimestamp + (timestampSpread * index) / 4),
          x: left + (usableWidth * index) / 4,
        })
      )
    : getTickIndexes(sortedPoints.length, range).map((index) => ({
        timestamp: sortedPoints[index].timestamp,
        x:
          left +
          ((sortedPoints[index].timestamp - firstTimestamp) / timestampSpread) *
            usableWidth,
      }));

  return {
    coordinates,
    fillPath,
    linePath,
    xTicks: xTickPoints.map((point) => ({
      label: formatTickLabel(point.timestamp, range, spanDays),
      x: point.x,
    })),
    yTicks: nativeMobileStyle
      ? []
      : yValues.map((value) => ({
          label: formatCurrency(value),
          y: top + (1 - (value - min) / spread) * usableHeight,
        })),
  };
}

function getTickAnchor(index: number, total: number) {
  if (index === 0) {
    return "start";
  }

  if (index === total - 1) {
    return "end";
  }

  return "middle";
}

export default function PerformanceChart({
  ariaLabel,
  className = "mt-5 h-56 overflow-hidden",
  compressTime = false,
  fillColor = "#579EBF",
  gradientId,
  lineColor = "#579EBF",
  nativeMobileStyle = false,
  points,
  preserveAspectRatio = "xMidYMid meet",
  range,
  timeDomain,
}: {
  ariaLabel: string;
  className?: string;
  compressTime?: boolean;
  fillColor?: string;
  gradientId: string;
  lineColor?: string;
  nativeMobileStyle?: boolean;
  points: PerformanceChartPoint[];
  preserveAspectRatio?: string;
  range: PerformanceChartRange;
  timeDomain?: ChartTimeDomain;
}) {
  const [hoveredPoint, setHoveredPoint] = useState<ChartPoint | null>(null);
  const chart = useMemo(
    () => getChartModel(points, range, timeDomain, compressTime, nativeMobileStyle),
    [compressTime, nativeMobileStyle, points, range, timeDomain]
  );
  const summaryId = `${gradientId}-summary`;
  const sortedAccessiblePoints = useMemo(
    () => [...points].sort((left, right) => left.timestamp - right.timestamp),
    [points]
  );
  const firstPoint = sortedAccessiblePoints[0];
  const lastPoint = sortedAccessiblePoints.at(-1);

  function handlePointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (!chart.coordinates.length) {
      setHoveredPoint(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const viewBoxX = ((event.clientX - rect.left) / rect.width) * 720;
    const nearest = chart.coordinates.reduce((best, point) =>
      Math.abs(point.x - viewBoxX) < Math.abs(best.x - viewBoxX) ? point : best
    );

    setHoveredPoint(nearest);
  }

  function moveSelection(direction: -1 | 1) {
    if (!chart.coordinates.length) return;
    const currentIndex = hoveredPoint
      ? chart.coordinates.findIndex((point) => point.timestamp === hoveredPoint.timestamp)
      : direction > 0 ? -1 : chart.coordinates.length;
    setHoveredPoint(
      chart.coordinates[
        Math.min(chart.coordinates.length - 1, Math.max(0, currentIndex + direction))
      ]
    );
  }

  if (!points.length) {
    return (
      <div className={`${className} flex items-center justify-center`}>
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto h-px w-40 bg-white/12" />
          <p className="mt-4 text-xs font-bold text-[#AEB7C8]/70">
            History will appear here
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <svg
        aria-describedby={summaryId}
        aria-label={ariaLabel}
        className="h-full w-full"
        onBlur={() => setHoveredPoint(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            moveSelection(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}
        onPointerLeave={() => setHoveredPoint(null)}
        onPointerMove={handlePointerMove}
        preserveAspectRatio={preserveAspectRatio}
        role="img"
        tabIndex={0}
        viewBox="0 0 720 260"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop
              offset="0%"
              stopColor={fillColor}
              stopOpacity={nativeMobileStyle ? "0.22" : "0.34"}
            />
            <stop
              offset="70%"
              stopColor={fillColor}
              stopOpacity={nativeMobileStyle ? "0.045" : "0.08"}
            />
            <stop offset="100%" stopColor={fillColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        {chart.yTicks.map((tick) => (
          <line
            key={tick.label}
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="1"
            x1="46"
            x2="658"
            y1={tick.y}
            y2={tick.y}
          />
        ))}
        {chart.xTicks.map((tick) => (
          <line
            key={`grid-${tick.label}-${tick.x}`}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="1"
            x1={tick.x}
            x2={tick.x}
            y1="18"
            y2="218"
          />
        ))}
        <line
          stroke={nativeMobileStyle ? "transparent" : "rgba(255,255,255,0.22)"}
          strokeWidth="1"
          x1={nativeMobileStyle ? "12" : "46"}
          x2={nativeMobileStyle ? "708" : "658"}
          y1={nativeMobileStyle ? "230" : "218"}
          y2={nativeMobileStyle ? "230" : "218"}
        />
        {chart.fillPath ? <path d={chart.fillPath} fill={`url(#${gradientId})`} /> : null}
        {chart.yTicks.map((tick) => (
          <text
            fill="rgba(255,255,255,0.55)"
            fontSize="11"
            fontWeight="700"
            key={tick.label}
            textAnchor="end"
            x="710"
            y={tick.y + 4}
          >
            {tick.label}
          </text>
        ))}
        {chart.xTicks.map((tick, index) => (
          <text
            fill="rgba(255,255,255,0.5)"
            fontSize="11"
            fontWeight="700"
            key={`${tick.label}-${tick.x}`}
            textAnchor={getTickAnchor(index, chart.xTicks.length)}
            x={tick.x}
            y="250"
          >
            {tick.label}
          </text>
        ))}
        {chart.linePath ? (
          <path
            d={chart.linePath}
            fill="none"
            stroke={lineColor}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={nativeMobileStyle ? "3" : "3.5"}
          />
        ) : null}
        {hoveredPoint ? (
          <>
            {nativeMobileStyle ? (
              <rect
                fill="#0B1426"
                height="44"
                rx="10"
                width="150"
                x={Math.min(558, Math.max(12, hoveredPoint.x - 75))}
                y="0"
              />
            ) : null}
            <line
              stroke={lineColor}
              strokeOpacity="0.52"
              strokeWidth="1"
              x1={hoveredPoint.x}
              x2={hoveredPoint.x}
              y1="18"
              y2="218"
            />
            <circle
              cx={hoveredPoint.x}
              cy={hoveredPoint.y}
              fill="#0B1426"
              r="6"
              stroke={lineColor}
              strokeWidth="3"
            />
            <text
              fill="rgba(255,255,255,0.88)"
              fontSize="12"
              fontWeight="800"
              textAnchor="middle"
              x={Math.min(620, Math.max(92, hoveredPoint.x))}
              y={nativeMobileStyle ? "15" : "34"}
            >
              {formatHoverDate(hoveredPoint.timestamp)}
            </text>
            <text
              fill={lineColor}
              fontSize="13"
              fontWeight="900"
              textAnchor="middle"
              x={Math.min(620, Math.max(92, hoveredPoint.x))}
              y={nativeMobileStyle ? "35" : "52"}
            >
              {formatCurrency(hoveredPoint.value)}
            </text>
          </>
        ) : null}
      </svg>
      <p className="sr-only" id={summaryId}>
        {firstPoint && lastPoint
          ? `First value ${formatCurrency(firstPoint.value)} on ${formatHoverDate(firstPoint.timestamp)}. Last value ${formatCurrency(lastPoint.value)} on ${formatHoverDate(lastPoint.timestamp)}.`
          : "No chart data available."} Focus the chart and use the left and right arrow keys to inspect points.
      </p>
    </div>
  );
}
