# MVP Deployment Checklist

## Environment

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `FINNHUB_API_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server secret only; never expose to client code)
- `RESEND_API_KEY` (server secret for secondary campus email verification)
- `CAMPUS_VERIFY_FROM` (verified Resend sender address)
- `CHALLENGE_SETTLEMENT_SECRET` (server secret for scheduled settlement calls)

## Supabase

- Run `docs/supabase-mvp.sql`.
- Run `supabase/migrations/20260526020000_challenges_campus_arenas.sql`.
- Optionally generate the full `.edu` campus name mapping with
  `node scripts/generate-campus-domain-seed.mjs > /tmp/campus-domains.sql`,
  review it, and apply it in Supabase.
- Confirm RLS is enabled on every public app table.
- Confirm `market_data_cache`, `market_price_candles`, and `market_candle_coverage` have no `anon` or `authenticated` policies and their service-role refresh/coverage functions are installed.
- Confirm `aa220759@icloud.com` exists in `admin_roles`.
- Configure Google OAuth provider.
- Configure Apple OAuth provider.
- Add production redirect URL: `/auth/callback`.
- Add password reset redirect URL: `/auth/callback?next=/reset-password`.
- Schedule a weekday Cloudflare Cron HTTP call every 15 minutes to
  `POST /api/internal/challenges/settle` with
  `Authorization: Bearer <CHALLENGE_SETTLEMENT_SECRET>`.

## Main App

- Run `npm run lint`.
- Run `npm run build`.
- Test signup, login, logout, password reset, Google sign-in, and Apple sign-in.
- Test buy and sell validation.
- Test the 20 challenge goal completions, allowed-symbol restrictions, and
  earned badge state.
- Test global competition rounds and private campus boards with a verified
  `.edu` account and a secondary verification link.
- Test settlement after a market deadline, including forced sells and SPY
  benchmark ranking.
- Test admin access with the seeded admin email and denial for a regular user.
- Test mobile widths for bottom navigation, dashboard chart, trade discovery, and challenges.

## Support Docs

- From `support-docs/`, install dependencies.
- Run `npm run build`.
- Deploy Docusaurus independently for MVP.
- Update the main app `/support` page or hosting config with the deployed docs URL.
