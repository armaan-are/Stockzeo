# Stockzeo iOS parity verification

This file tracks the native iOS app against the StockZeo web experience. The goal is feature parity through native React Native screens, with browser pop-ups only for external/public docs, auth sessions, and market news.

## Native surface coverage

| Web surface | Native status | Evidence |
| --- | --- | --- |
| Authentication | Native login, signup, reset-link request, recovery-link callback, set-new-password screen, Google OAuth, Apple OAuth, first-launch onboarding with account-or-skip gate, guest mode via Supabase anonymous auth, save-progress prompts | `src/App.tsx` `LoginScreen`, `MobileFirstLaunchFlow`, `SaveProgressModal`, `RecoveredPasswordScreen`, `src/lib/stockzeo.ts` auth helpers, `src/lib/mobile-launch.ts`, `app.json` `scheme` and `usesAppleSignIn` |
| Dashboard | Native performance chart, balances, wired quick actions, holdings, trades, utility rail | `src/App.tsx` `DashboardScreen`, `DashboardUtilityRail` |
| Dashboard market movers | Native `Today movers` rail using the mobile dashboard payload | `app/api/mobile/dashboard/route.ts`, `src/lib/types.ts` `dashboardMovers`, `DashboardUtilityRail` |
| Trade discovery | Native search, account summary, holdings, recent trades, trending, movers, spotlight, sector rails, news | `src/App.tsx` `TradeScreen`, `StockRail` |
| Stock detail | Native hero, range chart, custom date inputs, metrics, profile, news, order ticket, position, cash-out | `src/App.tsx` `TradeScreen`, `StockPriceChart`, `CashOutModal` |
| Trading engine | Native buy/sell and challenge trade submissions through server routes | `src/lib/stockzeo.ts` `executeTrade`, `executeChallengeTrade` |
| Challenges | Native featured, active, category rails, detail, join/leave, rules, challenge trade mode, leaderboards, friends, holdings, trades, timeline, rewards | `src/App.tsx` `ChallengesScreen` |
| Account | Native account overview, performance, detailed holdings, cash-out, transaction history, notes | `src/App.tsx` `AccountScreen` |
| Friends | Native friend search, requests, accepted friends, remove, activity, all-rows modals | `src/App.tsx` `FriendsFeaturePanel` |
| Achievements | Native badge list with web-compatible icon normalization | `src/App.tsx` `AchievementsFeaturePanel`, `achievementIconPath` |
| Settings | Native profile, email, password, reset, campus, product tour, delete account, account/activity side panels | `src/App.tsx` `SettingsScreen` |
| Support docs | Native settings opens the website `/support` page directly in `SFSafariViewController`, with a Linking fallback | `src/App.tsx` `SettingsScreen`, `openExternalUrl` |
| Native assets | StockZeo app icon, launch artwork, sidebar/action/challenge/onboarding pixel art are bundled with the Expo app | `assets/`, `app.json`, `src/App.tsx` `localPixelAssets` |
| Native-only guardrails | Offline blocks for auth, trading, cash-out, add cash, challenges, friends, settings, onboarding, delete account | `src/App.tsx` `isOnline` flow |

## Required verification commands

Physical iPhone testing uses a StockZeo development client, not Expo Go:

```sh
cd "iOS App"
npm run build:ios:dev
npm run dev:lan
```

Scan the QR code into the installed StockZeo development client. The app defaults to `https://www.stockzeo.com`. If the API is local, use the Mac's LAN IP in `EXPO_PUBLIC_STOCKZEO_API_URL`; `127.0.0.1` points at the iPhone.

Run this from the repo root for the full iOS parity gate:

```sh
npm run verify:ios-parity
```

That command runs the native iOS parity/export check, root Next lint, the root Node test suite, and then the root Next production build so shared route logic and mobile API routes are verified together.

For a focused native-only check, run this from `iOS App/`:

```sh
npm run verify:parity
```

That script runs a native parity audit, typecheck, Expo doctor, and an iOS export to `/tmp/stockzeo-ios-export`.
The parity audit checks that the app keeps core screens native, does not depend on WebView, keeps mobile admin out of the iOS surface, exposes the expected native tabs/screens, wires the mobile API helpers, bundles the native app artwork/pixel icons, opens support in `SFSafariViewController`, preserves browser handling for OAuth and market news, and keeps the password recovery callback plus set-new-password flow native.

For authenticated runtime API parity, start the web app or point at a deployed API, then run this from the repo root:

```sh
STOCKZEO_IOS_QA_EMAIL="qa@example.com" \
STOCKZEO_IOS_QA_PASSWORD="password" \
npm --prefix "iOS App" run smoke:auth
```

That command signs in through Supabase, runs the same mobile account setup call used by native login, and validates the authenticated mobile dashboard, account, challenges, challenge detail when available, friends, achievements, settings, support-docs, and market-data payloads consumed by the iOS screens. It defaults to `https://www.stockzeo.com`; set `STOCKZEO_IOS_QA_API_URL="http://127.0.0.1:3000"` when testing against a local web app. Set `STOCKZEO_IOS_QA_SKIP_SETUP=1` only when the QA account is already initialized and the setup upsert should be skipped.

For repeatable simulator login-screen evidence after Expo is running:

```sh
STOCKZEO_IOS_METRO_URL="http://127.0.0.1:8081" \
npm --prefix "iOS App" run smoke:simulator-login
```

Before marking the iOS port complete, run the simulator/device checklist in `QA.md`. It covers the remaining runtime-only evidence: OAuth callbacks, password recovery, tab rendering, trade mutations, support `SFSafariViewController` behavior, offline guards, and screenshot capture.

For root Next/mobile API changes only, run from the repo root:

```sh
npm run build
```

## Current non-completion notes

- Runtime QA with a real logged-in user and Supabase data is still required before marking the full port complete. The opt-in `npm --prefix "iOS App" run smoke:auth` command covers authenticated mobile API payloads when QA credentials are provided, `npm --prefix "iOS App" run smoke:simulator-login` captures login-screen simulator evidence when Expo is running, and `QA.md` defines the simulator/device evidence still needed.
- Simulator smoke QA on the installed development client now reaches the native StockZeo login screen. The app previously crashed on optional native modules before rendering; `src/App.tsx` now loads `expo-web-browser`, `expo-system-ui`, and NetInfo lazily with safe fallbacks, avoids static `expo-symbols` usage, and `src/lib/stockzeo.ts` lazily loads AsyncStorage with an in-memory fallback for older dev clients.
- OAuth and password recovery require matching Supabase redirect URL configuration for `stockzeo://auth/callback` and `stockzeo://auth/callback?flow=password-recovery`.
- `SFSafariViewController` intentionally handles public docs, while browser sessions handle news and OAuth. Core app surfaces should not use WebView. The browser module is loaded lazily with a `Linking.openURL` fallback so older dev clients can still boot the native app.
- The root Next build may warn about the existing deprecated `middleware` file convention; that warning is outside the iOS parity surface unless deployment work scopes it in.
