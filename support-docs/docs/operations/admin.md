---
id: admin
title: Admin and Operations
---

The admin console is intentionally technical and separate from the normal app feel.

## Access

Admin access is controlled by the `admin_roles` table. For MVP, `aa220759@icloud.com` is seeded as an admin by the SQL script.

## Console capabilities

- Review users, portfolios, holdings, trades, watchlists, challenges, achievements, challenge trades, and audit logs.
- Inspect market API health.
- Prepare CRUD operations for achievements and challenge definitions.

## Safety

Admin checks happen server-side. Normal profile role text is not trusted for admin authorization.

