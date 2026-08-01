const DEFAULT_API_URL = "https://www.stockzeo.com";
const DEFAULT_SUPABASE_URL = "https://melrxkautgzrnjonhjuh.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY =
  "sb_publishable_6H2OqhKPG9mFi7SXTDj7Ng_eSEzMLeS";

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

const configuredStockzeoApiUrl =
  process.env.EXPO_PUBLIC_STOCKZEO_API_URL ||
  process.env.EXPO_PUBLIC_STOCKZEO_WEB_URL ||
  DEFAULT_API_URL;

export const stockzeoApiUrl = trimTrailingSlash(
  configuredStockzeoApiUrl,
);
export const stockzeoApiSource =
  configuredStockzeoApiUrl === DEFAULT_API_URL ? "default" : "environment";
export const appleAuthEnabled =
  process.env.EXPO_PUBLIC_ENABLE_APPLE_AUTH === "true";
export const guestModeEnabled =
  process.env.EXPO_PUBLIC_ENABLE_GUEST_MODE === "true";
export const supabaseUrl = trimTrailingSlash(
  process.env.EXPO_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL,
);
export const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
