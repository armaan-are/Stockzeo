# Challenges And Campus Arenas Database

The current challenge schema is migration-backed. For a new project, apply
`supabase/bootstrap.sql` first,
then run:

```text
supabase/migrations/20260526020000_challenges_campus_arenas.sql
supabase/migrations/20260526030000_challenge_progression_platform.sql
supabase/migrations/20260712000000_core_financial_security.sql
```

This migration adds the 20 evergreen badge goals, global and campus competition
templates, timed rounds, realized P/L settlement fields, completion records,
and campus membership/verification tables.

The progression migration adds compact discovery metadata (`category`,
`difficulty`, `icon_key`, `featured`, `sort_order`, and `objective_amount`),
achievement rarity, progress/event records, cached rankings, and the atomic
challenge market-order database function. It seeds five browse categories with
ten ordered assignments each, including ten private campus arena templates.

## Apply Migrations

For a linked Supabase project:

```bash
supabase db push
```

For an environment that applies SQL manually, run the migration files in the
order shown above in the Supabase SQL editor. The new function is server-only:
only `service_role` receives execute permission.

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
- Authenticated users may read only their own `challenge_progress`,
  `challenge_progress_events`, and cached rank row. Server responses compose
  any public/friend leaderboard view after authorization.

## Schema And Indexes

New relational tables:

- `challenge_progress`: one current progress row per challenge account.
- `challenge_progress_events`: append-only mission timeline entries for joins,
  trades, and completion.
- `challenge_leaderboard_cache`: computed rank rows refreshed after joins and
  orders, keyed separately for evergreen missions and timed rounds.
- `challenge_categories` and `challenge_category_assignments`: normalized
  ordered browse rails, allowing a mission to appear in more than one track.

The migration installs indexes for category browsing, rank-source scans,
current user progress, progression timeline reads, and ranked cache lookup:
`challenge_definitions_discovery_idx`, `challenge_accounts_rank_idx`,
`challenge_progress_user_status_idx`, `challenge_progress_events_timeline_idx`,
`challenge_leaderboard_lookup_idx`, and `challenge_category_assignment_order_idx`,
plus unique goal/round cache keys.

## API Contract

- `POST /api/challenges/:slug/join` initializes the account and its progress
  timeline and returns a `snapshot`.
- `POST /api/challenges/:slug/trade` continues accepting `symbol`, `side`,
  `orderMode`, `quantity` or `dollarAmount`; clients should also send a stable
  `clientOrderId` for safe retries. It executes persisted challenge state
  through `execute_challenge_market_trade(...)` and returns an execution
  receipt with `id`, `clientOrderId`, and `replayed`.
- Challenge snapshots now include `progressEvents` and definitions include
  discovery/icon fields used by the compact UI.

The API still fetches the executable quote on the server. The Postgres
function recomputes the order total from that server-verified quote, then locks the challenge account while
changing holding quantity, cash, trade ledger, progress event, and ranking
cache together in one transaction. A repeated `clientOrderId` returns the
original execution without duplicating any of those writes.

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
Each system liquidation uses the same atomic trade function and consequently
refreshes progression and cached ranks.

Example Vercel Cron schedule:

```json
{
  "crons": [
    { "path": "/api/internal/challenges/settle", "schedule": "*/15 13-22 * * 1-5" }
  ]
}
```

Configure the cron caller to attach
`Authorization: Bearer <CHALLENGE_SETTLEMENT_SECRET>`. On Vercel, set
`CRON_SECRET` and `CHALLENGE_SETTLEMENT_SECRET` to the same value so scheduled
invocations satisfy this check. The endpoint is safe to invoke outside market
hours because it only claims expired active rounds.

## Performance Notes

- The browsing page refreshes full snapshots only for featured or joined
  missions; category tiles remain catalogue reads.
- Rank ordering is cached after account entry and each atomic challenge order,
  avoiding repeated full leaderboard calculations on dashboard loads.
- Timeline reads are capped and indexed by account and newest event.
