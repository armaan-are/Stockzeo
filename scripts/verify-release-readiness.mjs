if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log("Skipping production release checks for a non-production Vercel build.");
  process.exit(0);
}

const REQUIRED_SECRETS = [
  "CHALLENGE_SETTLEMENT_SECRET",
  "FINNHUB_API_KEY",
  "GUEST_STATE_SIGNING_SECRET",
  "RESEND_API_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

const REQUIRED_PUBLIC_CONFIG = [
  "CAMPUS_VERIFY_FROM",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPPORT_EMAIL",
  "STOCKZEO_DEPLOYMENT_PLATFORM",
];

const failures = [];

for (const name of [...REQUIRED_SECRETS, ...REQUIRED_PUBLIC_CONFIG]) {
  if (!process.env[name]?.trim()) {
    failures.push(`${name} is missing.`);
  }
}

if (process.env.NEXT_PUBLIC_SITE_URL !== "https://www.stockzeo.com") {
  failures.push("NEXT_PUBLIC_SITE_URL must be https://www.stockzeo.com in production.");
}

if (process.env.MARKET_DATA_LICENSE_CONFIRMED !== "true") {
  failures.push(
    "MARKET_DATA_LICENSE_CONFIRMED=true is required after written display, caching, derived-data, and simulated-execution rights are confirmed.",
  );
}

if ((process.env.GUEST_STATE_SIGNING_SECRET?.trim().length ?? 0) < 32) {
  failures.push("GUEST_STATE_SIGNING_SECRET must contain at least 32 characters.");
}

if (
  process.env.STOCKZEO_DEPLOYMENT_PLATFORM &&
  !["cloudflare", "vercel"].includes(process.env.STOCKZEO_DEPLOYMENT_PLATFORM)
) {
  failures.push("STOCKZEO_DEPLOYMENT_PLATFORM must be cloudflare or vercel.");
}

if (process.env.STOCKZEO_DEPLOYMENT_PLATFORM === "vercel") {
  if (!process.env.CRON_SECRET?.trim()) {
    failures.push("CRON_SECRET is required for Vercel Cron authentication.");
  } else if (process.env.CRON_SECRET !== process.env.CHALLENGE_SETTLEMENT_SECRET) {
    failures.push(
      "CRON_SECRET and CHALLENGE_SETTLEMENT_SECRET must match on Vercel.",
    );
  }
}

if (process.env.NEXT_PUBLIC_FINNHUB_API_KEY) {
  failures.push("NEXT_PUBLIC_FINNHUB_API_KEY must not be set; use FINNHUB_API_KEY.");
}

if (failures.length) {
  console.error("StockZeo release verification failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("StockZeo release environment verification passed.");
}
