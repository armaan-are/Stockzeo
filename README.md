# StockZeo

StockZeo is an open-source paper-trading app for learning how stocks, orders, and portfolios work without risking real money. The repository includes the Next.js website, Supabase/PostgreSQL backend contract, and Expo-based iOS app.

[Website](https://www.stockzeo.com) · [Security](./.github/SECURITY.md) · [Contributing](./.github/CONTRIBUTING.md) · [AGPL-3.0](./LICENSE)

## Product

| Trading | Challenges |
| --- | --- |
| ![StockZeo guest stock order with illustrative market data](./public/marketing/stockzeo-guest-trade.png) | ![StockZeo challenges with illustrative competition data](./public/marketing/stockzeo-challenges.jpg) |

Screenshots show simulated portfolios. The browser-local guest chart bundles a fixed historical NVDA snapshot—minute bars for the latest 30-day window and hourly bars for three months—so opening the dashboard does not require a market-data request. StockZeo never executes real-money trades or provides investment advice.

- Open directly into a browser-local guest portfolio with $1,000 in virtual cash
- Search stocks and place server-priced simulated market orders
- Save guest progress to an account when ready
- Track holdings, performance, transaction history, challenges, and achievements
- Use the responsive web app or the Expo iOS client

## Stack

- Next.js 16, React 19, TypeScript, and Tailwind CSS
- Supabase Auth, PostgreSQL, RLS, and service-only financial RPCs
- IndexedDB for signed browser-local guest portfolios
- Expo and React Native for iOS

## Repository layout

- `src/app` — website pages and server API routes
- `src/components` — shared web interface components
- `src/lib` — domain logic, integrations, and security utilities
- `apps/ios` — Expo and React Native iOS client
- `supabase` — database bootstrap and migrations
- `tests`, `scripts`, `docs`, and `public` — tests, maintenance tooling, documentation, and static assets

## Run the website

```bash
npm ci
cp .env.example .env.local
openssl rand -base64 48 # use this for GUEST_STATE_SIGNING_SECRET
npm run dev
```

Configure the remaining values described in [`.env.example`](./.env.example), then open `http://localhost:3000`.

```bash
npm run lint
npm test
npm run build
```

Maintainers with redistribution rights can refresh the bundled guest snapshot with `npm run data:guest:refresh`. Review the generated coverage and checksum before committing it; attribution is recorded in [`THIRD_PARTY_NOTICES.md`](./docs/legal/THIRD_PARTY_NOTICES.md).

## Run the iOS app

```bash
cd apps/ios
npm ci
cp .env.example .env
npm run typecheck
npm run start
```

The iOS client shares StockZeo's authenticated API contract and includes native onboarding, portfolio, trading, challenges, friends, achievements, settings, and guarded guest-mode work. See [`apps/ios/README.md`](./apps/ios/README.md) and [`apps/ios/QA.md`](./apps/ios/QA.md).

## Responsible deployment

Never commit `.env` files or provider credentials. New Supabase projects start with [`supabase/bootstrap.sql`](./supabase/bootstrap.sql), followed by the timestamped migrations. Verify RLS and market-data usage rights before deployment. Run `npm run verify:public`; production and publication gates are in [`docs/release.md`](./docs/release.md).

StockZeo code is licensed under AGPL-3.0. The StockZeo name and brand assets are covered by [`TRADEMARKS.md`](./docs/legal/TRADEMARKS.md).
