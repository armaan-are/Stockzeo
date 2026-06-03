import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const iosRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(iosRoot, "..");

const checks = [];

function read(relativePath) {
  return readFileSync(join(repoRoot, relativePath), "utf8");
}

function hasFile(relativePath) {
  return existsSync(join(repoRoot, relativePath));
}

function addCheck(label, passed, detail = "") {
  checks.push({ detail, label, passed });
}

function rejectText(label, file, needle) {
  const content = read(file);
  addCheck(label, !content.includes(needle), `${file} should not include ${JSON.stringify(needle)}`);
}

const appSource = read("iOS App/src/App.tsx");
const apiSource = read("iOS App/src/lib/stockzeo.ts");
const authSmokeSource = read("iOS App/scripts/smoke-authenticated-mobile.mjs");
const simulatorSmokeSource = read("iOS App/scripts/smoke-simulator-login.mjs");
const qaSource = read("iOS App/QA.md");
const packageJson = JSON.parse(read("iOS App/package.json"));
const appJson = JSON.parse(read("iOS App/app.json"));
const easJson = JSON.parse(read("iOS App/eas.json"));
const splashPluginConfig = (appJson.expo?.plugins ?? []).find(
  (plugin) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
)?.[1];

addCheck(
  "Native app does not depend on react-native-webview",
  !Object.hasOwn(packageJson.dependencies ?? {}, "react-native-webview"),
  "Core screens should remain native; docs/news/OAuth use expo-web-browser.",
);
addCheck(
  "Native app uses a development client for phone testing",
  Object.hasOwn(packageJson.dependencies ?? {}, "expo-dev-client"),
  "Physical iPhone testing should use a StockZeo development build, not Expo Go.",
);
rejectText(
  "Native app does not import WebView",
  "iOS App/src/App.tsx",
  "react-native-webview",
);
rejectText(
  "Native app does not statically import Expo WebBrowser",
  "iOS App/src/App.tsx",
  "import * as WebBrowser",
);
rejectText(
  "Native app does not statically import Expo SystemUI",
  "iOS App/src/App.tsx",
  "import * as SystemUI",
);
rejectText(
  "Native app does not statically import Expo Symbols",
  "iOS App/src/App.tsx",
  "expo-symbols",
);
rejectText(
  "Native app does not statically import NetInfo",
  "iOS App/src/App.tsx",
  'import NetInfo from "@react-native-community/netinfo"',
);
rejectText(
  "Native auth does not statically import AsyncStorage",
  "iOS App/src/lib/stockzeo.ts",
  'import AsyncStorage from "@react-native-async-storage/async-storage"',
);
rejectText(
  "Native login does not prefill a personal email",
  "iOS App/src/App.tsx",
  "@icloud.com",
);
rejectText(
  "Native login does not prefill the prior development account",
  "iOS App/src/App.tsx",
  "aa220759",
);
rejectText(
  "Authenticated smoke test does not execute trades",
  "iOS App/scripts/smoke-authenticated-mobile.mjs",
  "/api/trade",
);
rejectText(
  "Authenticated smoke test does not deposit cash",
  "iOS App/scripts/smoke-authenticated-mobile.mjs",
  "/api/portfolio/deposit",
);
rejectText(
  "Authenticated smoke test does not delete accounts",
  "iOS App/scripts/smoke-authenticated-mobile.mjs",
  "delete-account",
);
addCheck(
  "Mobile admin route remains absent",
  !hasFile("app/api/mobile/admin/route.ts"),
  "Admin is not part of the iOS MVP parity surface.",
);
addCheck(
  "Native auth callback scheme is configured",
  appJson.expo?.scheme === "stockzeo" && appJson.expo?.ios?.usesAppleSignIn === true,
  "app.json should expose stockzeo:// callbacks and Apple sign-in entitlement intent.",
);
addCheck(
  "Expo app icon is bundled",
  appJson.expo?.icon === "./assets/icon.png" && hasFile("iOS App/assets/icon.png"),
  "app.json should point at the bundled StockZeo app icon.",
);
addCheck(
  "Expo splash screen uses bundled StockZeo artwork",
  splashPluginConfig?.image === "./assets/icon.png" &&
    splashPluginConfig?.backgroundColor === "#05070D",
  "expo-splash-screen plugin should use bundled artwork for launch.",
);
addCheck(
  "Native pixel icons use bundled assets",
  appSource.includes("const localPixelAssets") &&
    appSource.includes('localPixelAssets[path] ?? { uri: `${stockzeoApiUrl}${path}` }'),
  "PixelIcon should resolve known app chrome from local Metro assets.",
);
addCheck(
  "Authenticated mobile smoke script is exposed",
  packageJson.scripts?.["smoke:auth"] === "node scripts/smoke-authenticated-mobile.mjs",
  "npm --prefix \"iOS App\" run smoke:auth should run the authenticated QA harness.",
);
addCheck(
  "Development client LAN script is exposed",
  packageJson.scripts?.["dev:lan"] === "expo start --dev-client --host lan",
  "Physical iPhone Metro sessions should use the development client over LAN.",
);
addCheck(
  "Local iPhone device script is exposed",
  packageJson.scripts?.["ios:device"] === "expo run:ios --device",
  "Personal iPhone testing without EAS should use the local Xcode device path.",
);
addCheck(
  "Development iOS build script is exposed",
  packageJson.scripts?.["build:ios:dev"] ===
    "npx eas-cli build --platform ios --profile development",
  "Physical iPhone testing should have a dedicated EAS development build command.",
);
addCheck(
  "Simulator login smoke script is exposed",
  packageJson.scripts?.["smoke:simulator-login"] === "node scripts/smoke-simulator-login.mjs",
  "npm --prefix \"iOS App\" run smoke:simulator-login should capture simulator login evidence.",
);
addCheck(
  "Authenticated mobile smoke requires explicit credentials",
  authSmokeSource.includes("STOCKZEO_IOS_QA_EMAIL") &&
    authSmokeSource.includes("STOCKZEO_IOS_QA_PASSWORD"),
  "The smoke test should not embed or infer a personal QA account.",
);
addCheck(
  "Device QA checklist exists",
  hasFile("iOS App/QA.md"),
  "Completion needs simulator/device evidence beyond static parity checks.",
);
addCheck(
  "Simulator login smoke script exists",
  hasFile("iOS App/scripts/smoke-simulator-login.mjs"),
  "Simulator login evidence should be repeatable.",
);
addCheck(
  "EAS development profile builds a dev client",
  easJson.build?.development?.developmentClient === true &&
    easJson.build?.development?.distribution === "internal",
  "The physical iPhone profile should create an internal development client.",
);
addCheck(
  "EAS simulator profile builds a dev client",
  easJson.build?.simulator?.developmentClient === true &&
    easJson.build?.simulator?.ios?.simulator === true,
  "The simulator profile should create a simulator development client.",
);

[
  "iOS App/assets/icons/stockzeo-pixel/sidebar-home.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-home-selected.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-trade.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-trade-selected.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-challenges.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-challenges-selected.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-account.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-account-selected.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-settings.png",
  "iOS App/assets/icons/stockzeo-pixel/sidebar-settings-selected.png",
  "iOS App/assets/icons/stockzeo-pixel/action-add-cash.png",
  "iOS App/assets/icons/stockzeo-pixel/action-trade.png",
  "iOS App/assets/icons/stockzeo-pixel/action-withdraw.png",
  "iOS App/assets/icons/stockzeo-pixel/action-history.png",
  "iOS App/assets/icons/challenge-pixel/trophy.png",
  "iOS App/assets/icons/challenge-pixel/medal.png",
  "iOS App/assets/icons/challenge-pixel/lightning.png",
  "iOS App/assets/onboarding-icons/welcome-mark.png",
  "iOS App/assets/onboarding-icons/add-cash.png",
  "iOS App/assets/onboarding-icons/buy-stocks.png",
  "iOS App/assets/onboarding-icons/performance.png",
  "iOS App/assets/onboarding-icons/sell-stocks.png",
  "iOS App/assets/onboarding-icons/friends.png",
  "iOS App/assets/onboarding-icons/challenges.png",
  "iOS App/assets/onboarding-icons/ready.png",
].forEach((assetPath) => {
  addCheck(`Bundled asset exists: ${assetPath.replace("iOS App/assets/", "")}`, hasFile(assetPath), assetPath);
});

[
  ["Authentication screen", "function LoginScreen"],
  ["Password recovery screen", "function RecoveredPasswordScreen"],
  ["Dashboard screen", "function DashboardScreen"],
  ["Trade screen", "function TradeScreen"],
  ["Challenges screen", "function ChallengesScreen"],
  ["Account screen", "function AccountScreen"],
  ["Settings screen", "function SettingsScreen"],
  ["Friends native panel", "function FriendsFeaturePanel"],
  ["Achievements native panel", "function AchievementsFeaturePanel"],
  ["Onboarding modal", "function OnboardingFlowModal"],
  ["Add cash modal", "function AddCashModal"],
  ["Cash-out modal", "function CashOutModal"],
  ["Support browser modal", "function SupportBrowserModal"],
  ["Native stock chart", "function StockPriceChart"],
  ["Dashboard utility rail", "function DashboardUtilityRail"],
].forEach(([label, signature]) => {
  addCheck(`${label} is implemented`, appSource.includes(signature), signature);
});

[
  ["Dashboard Add Cash quick action", 'label="Add Cash"'],
  ["Dashboard Trade quick action", 'label="Trade"'],
  ["Dashboard Withdraw quick action", 'label="Withdraw"'],
  ["Dashboard History quick action", 'label="History"'],
  ["Dashboard History scroll behavior", "onScrollToActivity"],
  ["Dashboard Withdraw cash-out target", "setCashOutHolding(cashOutTarget)"],
].forEach(([label, signature]) => {
  addCheck(`${label} is wired`, appSource.includes(signature), signature);
});

[
  ["Home tab", 'key: "dashboard"'],
  ["Trade tab", 'key: "trade"'],
  ["Challenges tab", 'key: "challenges"'],
  ["Account tab", 'key: "account"'],
  ["Settings tab", 'key: "settings"'],
].forEach(([label, signature]) => {
  addCheck(`${label} is present`, appSource.includes(signature), signature);
});

[
  ["Mobile dashboard API route", "app/api/mobile/dashboard/route.ts"],
  ["Mobile account API route", "app/api/mobile/account/route.ts"],
  ["Mobile challenges API route", "app/api/mobile/challenges/route.ts"],
  ["Mobile challenge detail API route", "app/api/mobile/challenges/[slug]/route.ts"],
  ["Mobile friends API route", "app/api/mobile/friends/route.ts"],
  ["Mobile achievements API route", "app/api/mobile/achievements/route.ts"],
  ["Mobile settings API route", "app/api/mobile/settings/route.ts"],
  ["Mobile auth setup API route", "app/api/mobile/auth/setup/route.ts"],
  ["Mobile support docs API route", "app/api/mobile/support-docs/route.ts"],
].forEach(([label, relativePath]) => {
  addCheck(`${label} exists`, hasFile(relativePath), relativePath);
});

[
  ["QA checklist covers verify parity command", "npm run verify:ios-parity"],
  ["QA checklist covers authenticated smoke command", "run smoke:auth"],
  ["QA checklist covers simulator login smoke command", "run smoke:simulator-login"],
  ["QA checklist covers native login", "native login screen"],
  ["QA checklist covers Google OAuth", "Google OAuth"],
  ["QA checklist covers Apple OAuth", "Apple OAuth"],
  ["QA checklist covers password recovery", "Password recovery"],
  ["QA checklist covers dashboard tab", "Dashboard tab"],
  ["QA checklist covers trade tab", "Trade tab"],
  ["QA checklist covers stock detail", "Stock detail"],
  ["QA checklist covers market buy", "market buy executes"],
  ["QA checklist covers market sell", "market sell executes"],
  ["QA checklist covers challenges tab", "Challenges tab"],
  ["QA checklist covers account tab", "Account tab"],
  ["QA checklist covers settings tab", "Settings tab"],
  ["QA checklist covers support browser modal", "support browser modal"],
  ["QA checklist covers offline guards", "offline guards"],
  ["QA checklist covers screenshot evidence", "Attach screenshots"],
].forEach(([label, signature]) => {
  addCheck(label, qaSource.includes(signature), signature);
});

[
  ["Simulator smoke checks Metro URL", "STOCKZEO_IOS_METRO_URL"],
  ["Simulator smoke opens dev client URL", "simctl\", \"openurl"],
  ["Simulator smoke captures screenshot", "simctl\", \"io\", deviceId, \"screenshot"],
  ["Simulator smoke supports explicit simulator id", "STOCKZEO_IOS_SIMULATOR_ID"],
  ["Simulator smoke reports screenshot path", "Captured simulator screenshot"],
].forEach(([label, signature]) => {
  addCheck(label, simulatorSmokeSource.includes(signature), signature);
});

[
  ["Smoke covers mobile auth setup", "/api/mobile/auth/setup"],
  ["Smoke covers mobile dashboard", "/api/mobile/dashboard"],
  ["Smoke covers mobile account", "/api/mobile/account"],
  ["Smoke covers mobile challenges", "/api/mobile/challenges"],
  ["Smoke covers mobile challenge detail", "/api/mobile/challenges/${encodeURIComponent(challengeSlug)}"],
  ["Smoke covers mobile friends", "/api/mobile/friends"],
  ["Smoke covers mobile achievements", "/api/mobile/achievements"],
  ["Smoke covers mobile settings", "/api/mobile/settings"],
  ["Smoke covers support docs", "/api/mobile/support-docs"],
  ["Smoke covers market trending", "/api/market/trending"],
  ["Smoke covers stock search", "/api/market/search?q=AAPL"],
  ["Smoke covers stock detail", "/api/market/stocks/AAPL?range=1m"],
].forEach(([label, signature]) => {
  addCheck(label, authSmokeSource.includes(signature), signature);
});

[
  ["Dashboard payload helper", "getMobileDashboard"],
  ["Account payload helper", "getMobileAccount"],
  ["Challenges payload helper", "getMobileChallenges"],
  ["Challenge join helper", "joinChallenge"],
  ["Challenge leave helper", "leaveChallenge"],
  ["Challenge trade helper", "executeChallengeTrade"],
  ["Friends payload helper", "getMobileFriends"],
  ["Achievements payload helper", "getMobileAchievements"],
  ["Settings mutation helper", "updateMobileSettings"],
  ["Support docs helper", "getMobileSupportDocs"],
  ["Market trade helper", "executeTrade"],
  ["Deposit cash helper", "depositCash"],
  ["Password recovery helper", "completePasswordRecoveryFromUrl"],
  ["Recovered password update helper", "updateRecoveredPassword"],
  ["Native password recovery redirect", "flow=password-recovery"],
].forEach(([label, signature]) => {
  addCheck(`${label} is wired`, apiSource.includes(signature), signature);
});

[
  ["Support docs open through browser modal", "setSelectedSupportDoc(doc)"],
  ["Support modal opens browser helper", "openExternalUrl(`${stockzeoApiUrl}${doc.path}`)"],
  ["Market news opens externally", "openExternalUrl(item.url)"],
  ["OAuth uses browser helper", "openAuthUrl(url, redirectUrl)"],
  ["Browser helper falls back to Linking", "await Linking.openURL(url)"],
  ["SystemUI background helper is lazy", 'await import("expo-system-ui")'],
  ["SystemUI native module is checked before import", "NativeModules.ExpoSystemUI"],
  ["NetInfo connectivity helper is lazy", 'await import("@react-native-community/netinfo")'],
  ["NetInfo native module is checked before import", "NativeModules.RNCNetInfo"],
  ["OAuth callback can complete from deep links", "handleAuthCallbackUrl"],
  ["Password recovery uses native deep links", "Linking.addEventListener"],
  ["Password recovery callback is completed natively", "completePasswordRecoveryFromUrl"],
  ["Recovered password can be updated natively", "updateRecoveredPassword"],
  ["Offline guard state exists", "isOnline"],
  ["Password recovery offline guard text exists", "Password reset is unavailable while offline."],
  ["Trading offline guard text exists", "Trading is unavailable while offline."],
  ["Cash-out offline guard text exists", "Cash out is unavailable while offline."],
  ["Account deletion offline guard text exists", "Account deletion is unavailable while offline."],
].forEach(([label, signature]) => {
  addCheck(label, appSource.includes(signature), signature);
});

[
  ["AsyncStorage auth helper is lazy", 'await import("@react-native-async-storage/async-storage")'],
  ["AsyncStorage native module is checked before import", "NativeModules.RNCAsyncStorage"],
  ["Auth storage has memory fallback", "memoryStorage"],
].forEach(([label, signature]) => {
  addCheck(label, apiSource.includes(signature), signature);
});

const failed = checks.filter((check) => !check.passed);

for (const check of checks) {
  const prefix = check.passed ? "PASS" : "FAIL";
  console.log(`${prefix} ${check.label}`);
  if (!check.passed && check.detail) {
    console.log(`     ${check.detail}`);
  }
}

if (failed.length) {
  console.error(`\n${failed.length} parity check${failed.length === 1 ? "" : "s"} failed.`);
  process.exit(1);
}

console.log(`\n${checks.length} parity checks passed.`);
