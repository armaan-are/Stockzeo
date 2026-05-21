---
id: privacy-security
title: Privacy and Security
---

Stockzeo uses Supabase Auth as the identity source and PostgreSQL row-level security for user-owned app rows.

## Security model

- App tables use `auth.users.id` for ownership.
- RLS policies restrict users to their own rows.
- Trading logic runs on the server.
- Same-origin checks protect mutation routes.
- Rate limits reduce abusive traffic.

## Personal data

Profile rows store basic account details such as email, first name, last name, and age. Do not store sensitive financial information in Stockzeo.

