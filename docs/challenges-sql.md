# Challenges And Campus Arenas Database

The current challenge schema is migration-backed. Apply the core schema first,
then run:

```text
supabase/migrations/20260526020000_challenges_campus_arenas.sql
```

This migration adds the 20 evergreen badge goals, global and campus competition
templates, timed rounds, realized P/L settlement fields, completion records,
and campus membership/verification tables.

## Security Contract

- Challenge accounts, holdings, trades, rounds, completions, earned badges,
  memberships, and verification records are written only through server routes
  using the service-role client.
- Authenticated clients may read their own challenge ledger rows and completion
  or membership state. The UI consumes server-built leaderboard DTOs.
- Public challenge catalog reads return only global definitions. Campus
  definitions and campus leaderboard data are resolved server-side after an
  active campus membership check.
- Verification links contain a random token; only its hash is stored and it is
  bound to the requesting signed-in user with a 30-minute expiration.

## Campus Name Seed

The migration includes a small maintained starter mapping and supports any
confirmed `.edu` email through an uppercase fallback label. To populate
official names from the MIT-licensed Hipo University Domains List, run:

```bash
node scripts/generate-campus-domain-seed.mjs > /tmp/campus-domains.sql
```

Review and apply the generated SQL in Supabase. Domains normalize to their
parent `.edu` domain, so `student@engineering.uconn.edu` joins `uconn.edu`.
Admins can maintain corrected names and aliases through
`POST /api/admin/campuses` with `domain`, `name`, and optional `aliases`.

## Live Settlement

Send an authenticated `POST` request to
`/api/internal/challenges/settle` every 15 minutes on weekdays after setting
`CHALLENGE_SETTLEMENT_SECRET`. The request must include:

```text
Authorization: Bearer <CHALLENGE_SETTLEMENT_SECRET>
```

The handler only settles expired rounds, liquidates open holdings at the
server-fetched regular-session price, records realized P/L, stores the SPY
proxy close for benchmark rounds, and initializes the next eligible round.
