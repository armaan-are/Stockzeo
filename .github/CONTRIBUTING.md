# Contributing

Thanks for helping improve StockZeo.

1. Fork the repository and create a focused branch.
2. Copy `.env.example` to `.env.local`; never commit real credentials or user data.
3. Keep financial mutations server-controlled and preserve Supabase RLS boundaries.
4. Add tests for behavior and security-sensitive changes.
5. Run the project checks before opening a pull request:

```bash
npm run lint
npm test
npm run build
npm --prefix "apps/ios" run typecheck
npm run verify:ios-parity
```

Pull requests should explain the user-facing result, security implications, database migrations, and verification performed. Screenshots and fixtures must use fictional filler data.

By contributing, you agree that your contribution is licensed under AGPL-3.0.
