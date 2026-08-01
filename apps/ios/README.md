# StockZeo iOS (unreleased)

This open-source Expo/React Native workspace is StockZeo's unreleased iOS app. It is a development build and is not available on the App Store or TestFlight.

The app is native React Native code that uses the mobile website as the visual reference. It shares the same Supabase identity source and mobile API contracts, but the UI is rendered with native views instead of embedding the site in a WebView.

## Run

For this app, use a StockZeo development build on a physical iPhone. Do not use Expo Go for SDK 56 phone testing; Expo Go is a fixed native shell and can reject projects when the installed Expo Go app does not match the project SDK/native runtime.

Build and install a development client:

```sh
npm run build:ios:dev
```

That EAS path needs Apple signing for a physical iPhone. If you do not have a paid Apple Developer Program account, try the local Xcode/free-provisioning path instead:

```sh
npm run ios:device
```

Local free provisioning requires a Mac with Xcode, your iPhone plugged in by USB, Developer Mode enabled on the iPhone, and your Apple ID selected as a personal team in Xcode if prompted. It is best for personal testing only; the app may need to be rebuilt/reinstalled periodically and it is not a team distribution/TestFlight path.

If `npm run ios:device` stops with `No code signing certificates are available to use`, open Xcode once and create the free signing identity:

1. Open `ios/Stockzeo.xcworkspace` in Xcode.
2. Go to Xcode `Settings` > `Accounts` and add your Apple ID.
3. Select the `Stockzeo` project, then the `Stockzeo` app target.
4. In `Signing & Capabilities`, enable `Automatically manage signing`.
5. Pick your personal Apple ID team.
6. Change the bundle identifier if Xcode says `com.stockzeo.ios` is unavailable.
7. Build once from Xcode or rerun `npm run ios:device`.

After the EAS build is installed on your iPhone, start Metro for the development client:

```sh
npm run dev:lan
```

Then scan the QR code with the iPhone Camera app or open it from the StockZeo development client. The app defaults to the production API at `https://www.stockzeo.com`. If you are using a local web API from your iPhone, `127.0.0.1` will not work because it points at the phone; set `EXPO_PUBLIC_STOCKZEO_API_URL` to your Mac's LAN IP address, for example `http://192.168.1.20:3000`, or use another deployed HTTPS URL.

For simulator-only local development:

```sh
EXPO_PUBLIC_STOCKZEO_API_URL=http://127.0.0.1:3000 npm run dev:localhost
```

The plain Expo server is still available when needed:

```sh
npm start
```

Create a local `.env` from `.env.example`. Apple sign-in and guest mode are intentionally disabled by default. Enable either feature only after its Supabase provider, redirect URLs, account-conversion behavior, and device QA are complete.

## App Shape

- `src/App.tsx` owns the native login, tab shell, dashboard, trade, challenges, account, and settings surfaces.
- `src/lib/stockzeo.ts` owns Supabase mobile auth and mobile API calls.
- `src/lib/types.ts` owns native-facing mobile API types.
- `src/config.ts` resolves the API URL from `EXPO_PUBLIC_STOCKZEO_API_URL` or `EXPO_PUBLIC_STOCKZEO_WEB_URL`, falling back to `https://www.stockzeo.com`.

## Parity Rules

- The mobile website remains the visual reference.
- Core iOS surfaces should be rendered with React Native views.
- Reuse the same Supabase Auth user and mobile API contracts as the web app.
- Trading must remain unavailable while offline until a native offline policy exists.

## Guest mode (release-gated)

When `EXPO_PUBLIC_ENABLE_GUEST_MODE=true`, first launch shows the mobile onboarding tour, then a final account-or-skip step. Skipping creates a Supabase anonymous session with a real server-side portfolio. Guests can paper trade immediately and are prompted to create an account to save progress. Friends and challenges require a registered account.

Before enabling guest mode in a distributable build, enable Supabase Auth anonymous sign-ins, add the mobile redirect URLs documented in `../../docs/release.md`, and complete authenticated device QA.

## Authenticated Smoke QA

Use this opt-in check after the web app is running locally or a deployed API URL is available:

```sh
STOCKZEO_IOS_QA_EMAIL="qa@example.com" \
STOCKZEO_IOS_QA_PASSWORD="password" \
npm run smoke:auth
```

The smoke script signs in with Supabase, runs the native login setup call, and validates the mobile API payloads used by dashboard, account, challenges, friends, achievements, settings, support docs, stock search, and stock detail. It defaults to `https://www.stockzeo.com`; set `STOCKZEO_IOS_QA_API_URL="http://127.0.0.1:3000"` when testing against a locally running web app. Set `STOCKZEO_IOS_QA_SKIP_SETUP=1` for already-initialized QA accounts when you do not want the setup upsert to run.

After Expo is running and a simulator is booted, capture the native login-screen smoke:

```sh
STOCKZEO_IOS_METRO_URL="http://127.0.0.1:8081" npm run smoke:simulator-login
```

Use `QA.md` for the simulator/device completion checklist. It covers OAuth callbacks, password recovery, native tab rendering, trade mutations, support `SFSafariViewController` behavior, offline guards, and screenshot evidence.
