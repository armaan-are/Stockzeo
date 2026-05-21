---
id: oauth
title: Google and Apple Sign-In
---

Stockzeo supports Google and Apple OAuth through Supabase Auth.

## Expected behavior

Choose Google or Apple on the homepage. Supabase redirects you to the provider, then returns you to `/auth/callback`. Stockzeo exchanges the code for a session and creates missing app rows.

## Deployment checklist

- Enable Google and Apple providers in Supabase.
- Add the production site URL to Supabase redirect allowlist.
- Add `/auth/callback` as a redirect URI for both providers.
- Set `NEXT_PUBLIC_SITE_URL` in production.

## Common issues

If OAuth returns to the homepage with an error, check provider credentials, redirect URLs, and Supabase Auth logs.

