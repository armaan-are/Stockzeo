const MARKET_TIME_ZONE = "America/New_York";
const DAY_MS = 24 * 60 * 60 * 1000;

type MarketDateParts = {
  day: number;
  hour: number;
  minute: number;
  month: number;
  year: number;
};

export type MarketSessionStatus = {
  closedReason: "after-hours" | "holiday" | "weekend" | null;
  holidayName: string | null;
  isOpen: boolean;
};

export function getMarketSessionStatus(timestamp = Date.now()): MarketSessionStatus {
  const parts = getMarketClockParts(timestamp);
  const marketDate = toMarketDate(parts);
  const holidayName = getMarketHolidayName(marketDate);
  const isWeekend = isWeekendDate(marketDate);
  const duringHours =
    (parts.hour > 9 || (parts.hour === 9 && parts.minute >= 30)) &&
    parts.hour < 16;

  if (holidayName) {
    return { closedReason: "holiday", holidayName, isOpen: false };
  }

  if (isWeekend) {
    return { closedReason: "weekend", holidayName: null, isOpen: false };
  }

  return {
    closedReason: duringHours ? null : "after-hours",
    holidayName: null,
    isOpen: duringHours,
  };
}

export function getLatestRegularMarketTimestamp(timestampSeconds: number) {
  const timestamp = timestampSeconds * 1000;
  const parts = getMarketClockParts(timestamp);
  const marketDate = toMarketDate(parts);
  const beforeOpen = parts.hour < 9 || (parts.hour === 9 && parts.minute < 30);

  if (!isTradingDate(marketDate) || beforeOpen) {
    return getMarketCloseSeconds(getPreviousTradingDate(marketDate));
  }

  if (parts.hour >= 16) {
    return getMarketCloseSeconds(marketDate);
  }

  return timestampSeconds;
}

export function getMarketClosureNotice(fromTimestamp: number, toTimestamp: number) {
  const start = toMarketDate(getMarketClockParts(fromTimestamp));
  const end = toMarketDate(getMarketClockParts(toTimestamp));
  const holidays = new Set<string>();
  let includesWeekend = false;

  for (let date = start; date <= end; date += DAY_MS) {
    const holidayName = getMarketHolidayName(date);

    if (holidayName) {
      holidays.add(holidayName);
    } else if (isWeekendDate(date)) {
      includesWeekend = true;
    }
  }

  const closures = [
    includesWeekend ? "weekends" : null,
    ...Array.from(holidays),
  ].filter((item): item is string => item !== null);

  if (!closures.length) {
    return null;
  }

  return `Markets are closed during ${formatList(closures)}. Closed periods are shown as a flat line.`;
}

function getMarketClockParts(timestamp: number): MarketDateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    hour: "numeric",
    hourCycle: "h23",
    minute: "numeric",
    month: "numeric",
    timeZone: MARKET_TIME_ZONE,
    year: "numeric",
  }).formatToParts(new Date(timestamp));
  const findPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    day: findPart("day"),
    hour: findPart("hour"),
    minute: findPart("minute"),
    month: findPart("month"),
    year: findPart("year"),
  };
}

function toMarketDate(parts: Pick<MarketDateParts, "day" | "month" | "year">) {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function isWeekendDate(marketDate: number) {
  return [0, 6].includes(new Date(marketDate).getUTCDay());
}

function isTradingDate(marketDate: number) {
  return !isWeekendDate(marketDate) && !getMarketHolidayName(marketDate);
}

function getPreviousTradingDate(marketDate: number) {
  let previousDate = marketDate - DAY_MS;

  while (!isTradingDate(previousDate)) {
    previousDate -= DAY_MS;
  }

  return previousDate;
}

function getMarketCloseSeconds(marketDate: number) {
  const date = new Date(marketDate);
  const assumedUtcClose = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    16
  );
  const localAtAssumedClose = getMarketClockParts(assumedUtcClose);
  const localCloseAsUtc = Date.UTC(
    localAtAssumedClose.year,
    localAtAssumedClose.month - 1,
    localAtAssumedClose.day,
    localAtAssumedClose.hour,
    localAtAssumedClose.minute
  );

  return Math.floor(
    (assumedUtcClose + (assumedUtcClose - localCloseAsUtc)) / 1000
  );
}

function getMarketHolidayName(marketDate: number) {
  const year = new Date(marketDate).getUTCFullYear();

  for (const relevantYear of [year - 1, year, year + 1]) {
    for (const [date, name] of getMarketHolidays(relevantYear)) {
      if (date === marketDate) {
        return name;
      }
    }
  }

  return null;
}

function getMarketHolidays(year: number) {
  const holidays = new Map<number, string>();
  addObservedHoliday(holidays, Date.UTC(year, 0, 1), "New Year's Day");
  holidays.set(getNthWeekday(year, 0, 1, 3), "Martin Luther King Jr. Day");
  holidays.set(getNthWeekday(year, 1, 1, 3), "Presidents Day");
  holidays.set(getGoodFriday(year), "Good Friday");
  holidays.set(getLastWeekday(year, 4, 1), "Memorial Day");
  addObservedHoliday(holidays, Date.UTC(year, 5, 19), "Juneteenth");
  addObservedHoliday(holidays, Date.UTC(year, 6, 4), "Independence Day");
  holidays.set(getNthWeekday(year, 8, 1, 1), "Labor Day");
  holidays.set(getNthWeekday(year, 10, 4, 4), "Thanksgiving Day");
  addObservedHoliday(holidays, Date.UTC(year, 11, 25), "Christmas Day");

  return holidays;
}

function addObservedHoliday(
  holidays: Map<number, string>,
  marketDate: number,
  name: string
) {
  const weekday = new Date(marketDate).getUTCDay();
  const observedDate =
    weekday === 6
      ? marketDate - DAY_MS
      : weekday === 0
        ? marketDate + DAY_MS
        : marketDate;

  holidays.set(observedDate, name);
}

function getNthWeekday(year: number, month: number, weekday: number, occurrence: number) {
  const first = Date.UTC(year, month, 1);
  const firstWeekday = new Date(first).getUTCDay();
  const offset = (weekday - firstWeekday + 7) % 7;

  return first + (offset + (occurrence - 1) * 7) * DAY_MS;
}

function getLastWeekday(year: number, month: number, weekday: number) {
  const finalDay = Date.UTC(year, month + 1, 0);
  const finalWeekday = new Date(finalDay).getUTCDay();
  const offset = (finalWeekday - weekday + 7) % 7;

  return finalDay - offset * DAY_MS;
}

function getGoodFriday(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return Date.UTC(year, month - 1, day) - 2 * DAY_MS;
}

function formatList(items: string[]) {
  if (items.length === 1) {
    return items[0];
  }

  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }

  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}
