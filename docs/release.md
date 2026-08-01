# Release Checklist

StockZeo is a paper-trading simulator. The web app is the only release target in this checklist; the iOS workspace is unreleased and must remain a development build until its separate device QA is complete.

## Open-source publication

- Publish a clean snapshot of the approved source tree rather than exposing legacy private Git history.
- Rotate every application, database, email, market-data, signing, hosting, and mobile-build credential first.
- Run `npm run verify:public`, both production dependency audits, and a full-history secret scanner such as Gitleaks.
- Exclude `.git`, local environment files, databases, dependency/build directories, signing material, provisioning profiles, and platform credentials.
- Enable private vulnerability reporting, secret scanning, push protection, and Dependabot alerts on the public repository.
- Compare the published tree with the approved release commit and inspect the first public commit before announcing it.

## Release environment

Start from `.env.example` and configure secrets in the hosting platform, never in Git.

- `NEXT_PUBLIC_SITE_URL=https://www.stockzeo.com`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `FINNHUB_API_KEY` (server only)
- `GUEST_STATE_SIGNING_SECRET` (server only; at least 32 random characters)
- `MARKET_DATA_LICENSE_CONFIRMED=true` only after written market-data rights are confirmed
- `RESEND_API_KEY` and `CAMPUS_VERIFY_FROM`
- `NEXT_PUBLIC_SUPPORT_EMAIL` and, optionally, `SUPPORT_EMAIL`
- `CHALLENGE_SETTLEMENT_SECRET` (optional; required only for an external challenge-settlement scheduler)
- `STOCKZEO_DEPLOYMENT_PLATFORM=vercel` or `cloudflare`

Do not configure `NEXT_PUBLIC_FINNHUB_API_KEY`. Run `npm run verify:release` manually against a fully configured production environment before launch. Vercel builds use the standard `npm run build` command so incomplete optional integrations do not block deployment.

## Market-data rights

Do not publicly launch market-data-backed features until the selected provider has granted the needed display, caching, redistribution/derived-data, and simulated-execution rights. Record the provider, effective date, permitted surfaces, attribution rules, and fallback plan. The release verifier intentionally blocks production until this is acknowledged.

## Supabase database and Auth

- For a new Supabase project, apply `supabase/bootstrap.sql` once, then link the project and apply every file in `supabase/migrations/` in timestamp order. Existing projects should apply only migrations they have not already recorded.
- Confirm the July 2026 financial-security migration is applied. Authenticated clients must have read-only access to portfolios, portfolio history, holdings, trades, contribution receipts, and user-achievement unlocks; mutations run through service-only RPCs.
- Confirm RLS is enabled on every public application table.
- Confirm market cache tables have no `anon` or `authenticated` policies.
- Seed `admin_roles` with the intended administrator's immutable Supabase Auth user ID. Do not authorize administrators by email.
- Configure Google OAuth and the canonical production callback.
- Keep Apple OAuth disabled until its provider setup and native device QA are complete.
- Configure Auth Site URL as `https://www.stockzeo.com`.
- Allow production redirects for `https://www.stockzeo.com/auth/callback` and the password-recovery callback.
- Allow local callbacks for both `localhost:3000` and `127.0.0.1:3000` during development only.
- Keep anonymous Auth disabled unless the gated iOS guest flow is deliberately enabled and tested.
- Set appropriate Supabase Auth email limits, bot protection/CAPTCHA, leaked-password protection, and MFA options for administrators.

Optional campus seed generation:

```sh
node scripts/generate-campus-domain-seed.mjs > /tmp/campus-domains.sql
```

Review the generated SQL before applying it.

## Scheduled challenge settlement

No scheduler is configured in this repository. If timed challenges need automatic settlement, invoke `/api/internal/challenges/settle` from an external scheduler and authenticate it with `Authorization: Bearer <CHALLENGE_SETTLEMENT_SECRET>`. This keeps Vercel Hobby deployments free of unsupported high-frequency cron jobs.

Verify an unauthorized request returns `401`, an over-limit request returns `429`, and an authorized request settles an expired test round exactly once.

## Web quality gate

Run:

```sh
npm run lint
npm test
npm run build
npm audit --omit=dev
```

Then verify on a production-like deployment:

- Signup rejects ages outside 13–120 and initializes one $1,000 virtual portfolio.
- Login, logout, Google OAuth, password reset, recent-auth gates, and global sign-out work.
- Duplicate trade and virtual-cash requests return the original receipt without applying twice.
- Guest portfolios remain in IndexedDB, guest orders use server-fetched prices, signed-state tampering is rejected, and one-time imports only accept untouched starter accounts.
- Buy/sell validation uses a server-fetched price and rejects insufficient virtual cash or shares.
- Added virtual cash is excluded from investment returns and appears in contribution history.
- A user cannot write directly to financial ledgers or read another user's private data.
- Pending friend requests and friend search responses never expose email addresses.
- Admin routes deny a normal user and accept only a seeded admin user ID.
- Challenge trades, settlement, badge awards, and leaderboards remain server-controlled.
- All destructive settings changes require a recent login and are rate-limited.
- Mobile navigation exposes Dashboard, Trade, Challenges, Friends, Achievements, and Account.
- Custom chart ranges, quote freshness/error states, execution receipts, full-position confirmations, onboarding activation, and transaction-history pagination work.
- Keyboard-only navigation, focus trapping, dialog dismissal, labels, chart summaries, reduced motion, and mobile widths are usable.
- `/support` displays the configured support address; send and receive a real test message.

## Domain, privacy, and observability

- Choose one production host. Point `www.stockzeo.com` at it and redirect every alternate host to the canonical origin.
- Confirm canonical, Open Graph, JSON-LD, manifest, robots, sitemap, OAuth callbacks, and support links all use `https://www.stockzeo.com`.
- Confirm privacy-safe funnel events arrive without emails, names, order values, or other user data.
- Track the remaining CSP migration explicitly: production currently needs `script-src 'unsafe-inline'` for Next hydration. Removing it requires route-by-route dynamic rendering with per-request nonces (and browser hydration QA), or a stable Turbopack-compatible SRI path; do not delete it from the policy without that work.
- Enable host logs and alerts for elevated `401`, `403`, `429`, and `5xx` rates without logging tokens, cookies, reset links, or credentials.
- Exercise backup/restore, key rotation, Supabase point-in-time recovery, and incident-response ownership.

## Unreleased iOS gate

Apple sign-in and guest mode default off through `EXPO_PUBLIC_ENABLE_APPLE_AUTH=false` and `EXPO_PUBLIC_ENABLE_GUEST_MODE=false`. Before any TestFlight or App Store release, complete `apps/ios/QA.md`, authenticated physical-device testing, OAuth/password-recovery callbacks, privacy labels, account-deletion review, store metadata, and the market-data-rights review above.
