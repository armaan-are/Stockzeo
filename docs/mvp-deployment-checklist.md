# MVP Deployment Checklist

## Environment

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `FINNHUB_API_KEY`

## Supabase

- Run `docs/supabase-mvp.sql`.
- Confirm RLS is enabled on every public app table.
- Confirm `aa220759@icloud.com` exists in `admin_roles`.
- Configure Google OAuth provider.
- Configure Apple OAuth provider.
- Add production redirect URL: `/auth/callback`.
- Add password reset redirect URL: `/auth/callback?next=/reset-password`.

## Main App

- Run `npm run lint`.
- Run `npm run build`.
- Test signup, login, logout, password reset, Google sign-in, and Apple sign-in.
- Test buy and sell validation.
- Test admin access with the seeded admin email and denial for a regular user.
- Test mobile widths for bottom navigation, dashboard chart, trade discovery, and challenges.

## Support Docs

- From `support-docs/`, install dependencies.
- Run `npm run build`.
- Deploy Docusaurus independently for MVP.
- Update the main app `/support` page or hosting config with the deployed docs URL.

