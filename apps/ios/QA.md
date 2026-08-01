# StockZeo iOS device QA checklist

Use this checklist before marking the iOS port complete. Keep screenshots, command output, test account email, API URL, simulator or device model, iOS version, and the date with the QA run notes.

## Preflight

- Run `npm run verify:ios-parity` from the repo root and keep the output.
- For physical iPhone QA, install the StockZeo development client instead of opening the project in Expo Go:

```sh
cd "apps/ios"
npm run build:ios:dev
npm run dev:lan
```

- Without a paid Apple Developer Program account, use local Xcode/free provisioning for personal device testing:

```sh
cd "apps/ios"
npm run ios:device
```

- Local free provisioning requires a Mac with Xcode, the iPhone connected by USB, iOS Developer Mode enabled, and a personal Apple ID/team selected if Xcode prompts for signing.
- If local device install fails with `No code signing certificates are available to use`, open `ios/Stockzeo.xcworkspace` in Xcode, add your Apple ID under `Settings` > `Accounts`, enable automatic signing for the `Stockzeo` target, select your personal team, and rerun `npm run ios:device`.
- If using a local web API from the iPhone, set `EXPO_PUBLIC_STOCKZEO_API_URL` to the Mac's LAN IP, not `127.0.0.1`.
- Run the authenticated API smoke with a real QA account:

```sh
STOCKZEO_IOS_QA_EMAIL="qa@example.com" \
STOCKZEO_IOS_QA_PASSWORD="password" \
npm --prefix "apps/ios" run smoke:auth
```

- Launch the installed iOS development client against the same API URL. The iOS app and smoke script default to `https://www.stockzeo.com`; set `EXPO_PUBLIC_STOCKZEO_API_URL` or `STOCKZEO_IOS_QA_API_URL` only when intentionally testing a local or alternate deployment.
- Run the simulator login smoke after Expo is running:

```sh
STOCKZEO_IOS_METRO_URL="http://127.0.0.1:8081" \
npm --prefix "apps/ios" run smoke:simulator-login
```

- Inspect the generated screenshot path and confirm the app reaches the native login screen without a redbox.

## Authentication

- Email login succeeds and lands on the native dashboard.
- Signup succeeds for a fresh QA account, including profile setup and first portfolio/history creation.
- Google OAuth returns through `stockzeo://auth/callback` and lands on the native dashboard.
- If `EXPO_PUBLIC_ENABLE_APPLE_AUTH=true`, Apple OAuth returns through `stockzeo://auth/callback` and lands on the native dashboard.
- If `EXPO_PUBLIC_ENABLE_GUEST_MODE=true`, an anonymous account can be converted without losing its virtual portfolio or trade history.
- Password reset email uses `stockzeo://auth/callback?flow=password-recovery`.
- Password recovery opens the native set-new-password screen, updates the password, signs out globally, and allows login with the new password.
- Sign out returns to the native login screen.

## Core Tabs

- Dashboard tab loads portfolio balance, history chart, holdings, recent trades, achievements, and market movers.
- Dashboard Add Virtual Cash opens the native modal and updates the portfolio after submit without changing investment returns.
- Dashboard Trade navigates to the native trade tab.
- Dashboard Sell Holdings opens the sell flow for an owned position.
- Dashboard History scrolls to recent activity.
- Trade tab loads search, account summary, holdings, recent trades, trending rails, movers, spotlight, sector rails, and news.
- Stock detail opens from search or rail, renders the native chart, custom date inputs, company profile, news, position summary, and order ticket.
- A small market buy executes through the server route and updates cash, holdings, trades, and portfolio history.
- A small market sell executes through the server route and updates cash, holdings, trades, realized gain/loss, and portfolio history.
- Challenges tab loads featured, active, categories, campus status, rules, detail, leaderboards, friends, holdings, trades, timeline, and rewards.
- Join, challenge trade, and leave work for a QA challenge where that is safe to do.
- Account tab loads overview, performance chart, detailed holdings, sell-position controls, transaction history, notes, friends, and achievements.
- Settings tab loads profile, account activity, email/password actions, campus verification, product tour, delete account modal, and support docs.
- Support opens `https://www.stockzeo.com/support` directly in `SFSafariViewController`, without a custom support popup.

## Guardrails

- Disable network access and confirm auth, trading, cash-out, add cash, challenges, friends, settings, onboarding, and delete-account actions show offline guards.
- Confirm core app screens are native React Native views, not WebView-hosted copies of the website.
- Confirm public docs, OAuth sessions, and market news are the only browser pop-ups.
- Confirm the QA account can only see its own portfolio, holdings, trades, friends, achievements, and settings data.

## Completion Evidence

- Attach screenshots for login, dashboard, trade, stock detail/order ticket, challenges, account, settings, support `SFSafariViewController`, and password recovery.
- Save command output for `npm run verify:ios-parity` and `npm --prefix "apps/ios" run smoke:auth`.
- Record any intentional skipped checks with the reason and follow-up owner.
