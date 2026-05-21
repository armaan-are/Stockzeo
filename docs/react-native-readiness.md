# React Native Readiness Notes

Stockzeo is not building native mobile in the MVP, but the web app should avoid choices that make a later React Native port painful.

## Shared Contracts

- Keep request/response shapes for trading, market data, challenges, achievements, auth setup, and admin operations documented and stable.
- Keep validation helpers in `lib/security`, `lib/trading`, `lib/market`, `lib/challenges`, and `lib/achievements` separate from web-only components.
- Treat Supabase Auth user ids as the only ownership identity across web and future mobile.

## Future Mobile Route Map

- `/dashboard` -> Dashboard tab
- `/trade` and `/trade/[symbol]` -> Trade tab and stock detail stack
- `/challenges` and `/challenges/[slug]` -> Challenges tab and detail stack
- `/account` -> Portfolio/account tab
- `/settings` -> Settings stack
- `/achievements` -> Achievements screen reachable from dashboard/account

## Auth Strategy

React Native should use Supabase mobile auth helpers, secure token storage, and the same OAuth providers. OAuth redirect URLs will need app-scheme/deep-link configuration in addition to the web `/auth/callback` URL.

## UI Parity

The mobile web bottom tab bar defines the first navigation model for native: Dashboard, Trade, Challenges, Account, and Settings. Native screens should share labels, icons, and route intent.

## Boundaries

Do not move browser-only code, React Server Components, Next route handlers, or Tailwind components into shared mobile packages. Share domain types and validation, not web rendering.

