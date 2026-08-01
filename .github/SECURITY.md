# Security Policy

## Reporting a vulnerability

Do not open a public issue for suspected vulnerabilities, credentials, private user data, or exploit details. Use GitHub's private vulnerability reporting for this repository. Include the affected surface, reproduction steps, impact, and any suggested mitigation.

Please allow maintainers time to investigate before disclosure. Good-faith research that avoids privacy violations, data destruction, service disruption, social engineering, and access beyond your own accounts is welcome.

## Supported code

Security fixes target the current default branch. Older commits, forks, local modifications, and unofficial deployments are not supported.

## Security boundaries

- Supabase Auth is the identity source; authorization uses immutable auth user IDs.
- User-owned database rows are protected by RLS.
- Financial writes run through authenticated, rate-limited server routes and service-only database functions.
- Clients never choose execution prices.
- Guest portfolios remain browser-local and are signed by the server before they can be imported.
- Secrets belong only in ignored local files or hosting-provider secret stores.

See [`docs/release.md`](../docs/release.md) before operating a public deployment.
