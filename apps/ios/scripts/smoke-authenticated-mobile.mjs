import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createClient } from "@supabase/supabase-js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(appDir, "..");

loadEnvFile(path.join(repoRoot, ".env.local"));
loadEnvFile(path.join(repoRoot, ".env"));
loadEnvFile(path.join(appDir, ".env.local"));
loadEnvFile(path.join(appDir, ".env"));

const defaults = {
  apiUrl: "https://www.stockzeo.com",
  supabaseAnonKey: "sb_publishable_6H2OqhKPG9mFi7SXTDj7Ng_eSEzMLeS",
  supabaseUrl: "https://melrxkautgzrnjonhjuh.supabase.co",
};

const apiUrl = trimTrailingSlash(
  process.env.STOCKZEO_IOS_QA_API_URL ||
    process.env.EXPO_PUBLIC_STOCKZEO_API_URL ||
    process.env.EXPO_PUBLIC_STOCKZEO_WEB_URL ||
    defaults.apiUrl,
);
const supabaseUrl = trimTrailingSlash(
  process.env.STOCKZEO_IOS_QA_SUPABASE_URL ||
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    defaults.supabaseUrl,
);
const supabaseAnonKey =
  process.env.STOCKZEO_IOS_QA_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  defaults.supabaseAnonKey;
const email = process.env.STOCKZEO_IOS_QA_EMAIL;
const password = process.env.STOCKZEO_IOS_QA_PASSWORD;
const shouldRunSetup = process.env.STOCKZEO_IOS_QA_SKIP_SETUP !== "1";

const checks = [];

if (!email || !password) {
  console.error(
    [
      "Missing authenticated iOS QA credentials.",
      "Set STOCKZEO_IOS_QA_EMAIL and STOCKZEO_IOS_QA_PASSWORD, then rerun:",
      '  npm --prefix "apps/ios" run smoke:auth',
    ].join("\n"),
  );
  process.exit(2);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
});

try {
  await checkPublicJson("/api/mobile/support-docs", (data) => {
    expect(Array.isArray(data.groups), "support docs include groups");
    expect(
      Array.isArray(data.topLevel) && data.topLevel.some((doc) => typeof doc.path === "string"),
      "support docs include top-level browser paths",
    );
  });

  const { data: authData, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error(`Supabase sign-in failed: ${error.message}`);
  }

  const accessToken = authData.session?.access_token;
  const userId = authData.session?.user.id;

  expect(Boolean(accessToken), "Supabase returned an access token");
  expect(Boolean(userId), "Supabase returned a user id");

  if (!accessToken) {
    throw new Error("Cannot continue without a Supabase access token.");
  }

  if (shouldRunSetup) {
    await postAuthed("/api/mobile/auth/setup", accessToken, {}, (data) => {
      expect(data.status === "success", "mobile auth setup completed");
    });
  } else {
    checks.push({
      detail: "Skipped by STOCKZEO_IOS_QA_SKIP_SETUP=1",
      label: "mobile auth setup skipped",
      passed: true,
    });
  }

  const dashboard = await getAuthed("/api/mobile/dashboard", accessToken, (data) => {
    expect(data.user?.id === userId, "dashboard is scoped to signed-in user");
    expect(Boolean(data.account?.portfolio), "dashboard includes portfolio");
    expect(Array.isArray(data.account?.holdings), "dashboard includes holdings array");
    expect(Array.isArray(data.account?.trades), "dashboard includes trades array");
    expect(Array.isArray(data.history), "dashboard includes history array");
    expect(Array.isArray(data.dashboardMovers), "dashboard includes market movers array");
  });

  await getAuthed("/api/mobile/account", accessToken, (data) => {
    expect(data.user?.id === userId, "account is scoped to signed-in user");
    expect(Boolean(data.account?.portfolio), "account includes portfolio");
    expect(Array.isArray(data.history), "account includes history array");
    expect(Array.isArray(data.friendships), "account includes friendships array");
  });

  const challenges = await getAuthed("/api/mobile/challenges", accessToken, (data) => {
    expect(Array.isArray(data.categories), "challenges include categories");
    expect(Array.isArray(data.snapshots), "challenges include snapshots");
    expect(Array.isArray(data.achievements), "challenges include achievements");
  });

  const challengeSlug = challenges.snapshots
    ?.map((snapshot) => snapshot?.challenge?.slug)
    .find((slug) => typeof slug === "string" && slug.length);

  if (challengeSlug) {
    await getAuthed(`/api/mobile/challenges/${encodeURIComponent(challengeSlug)}`, accessToken, (data) => {
      expect(data.snapshot?.challenge?.slug === challengeSlug, "challenge detail matches requested slug");
      expect(Array.isArray(data.snapshot?.globalLeaderboard), "challenge detail includes leaderboard");
    });
  } else {
    checks.push({
      detail: "No challenge slug available in /api/mobile/challenges payload",
      label: "challenge detail smoke skipped",
      passed: true,
    });
  }

  await getAuthed("/api/mobile/friends", accessToken, (data) => {
    expect(data.userId === userId, "friends payload is scoped to signed-in user");
    expect(Array.isArray(data.friendships), "friends include friendships array");
    expect(Array.isArray(data.profiles), "friends include profiles array");
    expect(Array.isArray(data.trades), "friends include activity trades array");
  });

  await getAuthed("/api/mobile/achievements", accessToken, (data) => {
    expect(Array.isArray(data.achievements), "achievements include definitions array");
    expect(Array.isArray(data.earned), "achievements include earned array");
  });

  await getAuthed("/api/mobile/settings", accessToken, (data) => {
    expect(data.userEmail === authData.session?.user.email, "settings include signed-in user email");
    expect(typeof data.holdingsCount === "number", "settings include holdings count");
    expect(typeof data.tradesCount === "number", "settings include trades count");
  });

  await checkPublicJson("/api/market/trending", (data) => {
    expect(
      Array.isArray(data) || Array.isArray(data.stocks) || Array.isArray(data.spotlight),
      "trending stocks endpoint returns a list payload",
    );
  });

  await checkPublicJson("/api/market/search?q=AAPL", (data) => {
    expect(Array.isArray(data.results), "stock search returns results array");
  });

  await checkPublicJson("/api/market/stocks/AAPL?range=1m", (data) => {
    expect(Array.isArray(data.candles), "stock detail returns candles");
    expect(Boolean(data.profile), "stock detail returns profile");
    expect(Boolean(data.quote), "stock detail returns quote");
  });

  await supabase.auth.signOut();

  for (const check of checks) {
    console.log(`${check.passed ? "PASS" : "FAIL"} ${check.label}`);
    if (!check.passed && check.detail) {
      console.log(`  ${check.detail}`);
    }
  }

  const failed = checks.filter((check) => !check.passed);

  if (failed.length) {
    console.error(`\n${failed.length} authenticated mobile smoke checks failed.`);
    process.exit(1);
  }

  console.log(`\n${checks.length} authenticated mobile smoke checks passed against ${apiUrl}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

async function checkPublicJson(pathname, validate) {
  const data = await requestJson(pathname, {});
  validate(data);
  return data;
}

async function getAuthed(pathname, accessToken, validate) {
  const data = await requestJson(pathname, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  validate(data);
  return data;
}

async function postAuthed(pathname, accessToken, body, validate) {
  const data = await requestJson(pathname, {
    body: JSON.stringify(body),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    method: "POST",
  });
  validate(data);
  return data;
}

async function requestJson(pathname, init) {
  const url = `${apiUrl}${pathname}`;
  let response;

  try {
    response = await fetch(url, init);
  } catch (error) {
    throw new Error(
      `Could not reach ${url}. Check the deployed StockZeo API or set STOCKZEO_IOS_QA_API_URL for a local run. ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(`${url} did not return JSON. HTTP ${response.status}.`);
  }

  if (!response.ok) {
    throw new Error(`${url} failed with HTTP ${response.status}: ${data?.error ?? "Request failed."}`);
  }

  return data;
}

function expect(condition, label, detail = "") {
  checks.push({ detail, label, passed: Boolean(condition) });
}

function trimTrailingSlash(value) {
  return value.replace(/\/+$/, "");
}

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;

  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;

    const separatorIndex = trimmed.indexOf("=");
    const key = trimmed.slice(0, separatorIndex).trim();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();

    if (!key || process.env[key] !== undefined) continue;

    process.env[key] = unwrapEnvValue(rawValue);
  }
}

function unwrapEnvValue(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}
