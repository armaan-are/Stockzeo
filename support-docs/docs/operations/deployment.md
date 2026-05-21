---
id: deployment
title: Deployment Checklist
---

## Main app

- Run the MVP Supabase SQL script.
- Set `NEXT_PUBLIC_SUPABASE_URL`.
- Set `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Set `FINNHUB_API_KEY`.
- Set `NEXT_PUBLIC_SITE_URL`.
- Configure Google and Apple OAuth redirect URLs.
- Run `npm run lint`.
- Run `npm run build`.

## Support docs

From `support-docs/`, install dependencies and run:

```bash
npm run build
```

Deploy the generated Docusaurus site independently for MVP. Later, configure hosting rewrites if you want the docs served under the main app `/support` path.

