# MVP Deployment Checklist

## Environment

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` (`https://www.stockzeo.com` for the canonical production site)
- `FINNHUB_API_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server secret only; never expose to client code)
- `RESEND_API_KEY` (server secret for secondary campus email verification)
- `CAMPUS_VERIFY_FROM` (verified Resend sender address)
- `CHALLENGE_SETTLEMENT_SECRET` (server secret for scheduled settlement calls)

## Supabase

- Run `docs/supabase-mvp.sql`.
- Run `supabase/migrations/20260526020000_challenges_campus_arenas.sql`.
- Run `supabase/migrations/20260618000000_password_reset_request_expiry.sql`
  so password reset links are app-enforced to expire after 30 minutes.
- Optionally generate the full `.edu` campus name mapping with
  `node scripts/generate-campus-domain-seed.mjs > /tmp/campus-domains.sql`,
  review it, and apply it in Supabase.
- Confirm RLS is enabled on every public app table.
- Confirm `market_data_cache`, `market_price_candles`, and `market_candle_coverage` have no `anon` or `authenticated` policies and their service-role refresh/coverage functions are installed.
- Confirm `aa220759@icloud.com` exists in `admin_roles`.
- Configure Google OAuth provider.
- Apple OAuth is paused in the UI and server action, but keep the saved
  provider code/config notes available for when it is re-enabled.
- Add the current public site URL to Supabase Auth Site URL and redirect allow list:
  `https://www.stockzeo.com`.
- Add local development redirect URLs:
  `http://localhost:3000/auth/callback`,
  `http://localhost:3000/auth/callback?next=/reset-password`,
  `http://127.0.0.1:3000/auth/callback`, and
  `http://127.0.0.1:3000/auth/callback?next=/reset-password`.
- Add production redirect URLs:
  `https://www.stockzeo.com/auth/callback` and
  `https://www.stockzeo.com/auth/callback?next=/reset-password`.
- Enable Supabase Auth anonymous sign-ins for iOS guest mode.
- Add iOS mobile redirect URLs:
  `stockzeo://auth/callback` and
  `stockzeo://auth/callback?flow=password-recovery`.
- Keep any temporary preview redirect URLs only while they are actively needed,
  and remove stale preview domains after the canonical production URLs work.
- Schedule a weekday Cloudflare Cron HTTP call every 15 minutes to
  `POST /api/internal/challenges/settle` with
  `Authorization: Bearer <CHALLENGE_SETTLEMENT_SECRET>`.

## Main App

- Run `npm run lint`.
- Run `npm run build`.
- Test signup, login, logout, password reset, and Google sign-in.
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

- Confirm `/support` and several linked articles render from the main app.
- Support content is included in the main app build; no separate docs deployment or docs URL is required.
