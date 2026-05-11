# Stockzeo Brand Standards

Stockzeo should feel like a calm fintech trading desk, not a dense terminal.

## Visual Direction

- Background: deep navy `#0B1426`.
- Surfaces: translucent white layers or `#111827`.
- Primary action: emerald for positive money movement and buy actions.
- Risk action: red for sell/loss states.
- Accent: violet/indigo only for secondary navigation and time-range controls.
- Corners: compact, generally `9px` to `16px`.
- Typography: bold, direct labels with compact supporting metadata.

## Interaction Rules

- Keep portfolio-critical actions close to balances and order tickets.
- Search should support ticker and company-name flows.
- Trade controls must always show symbol, estimated price, estimated total, available cash, and owned shares.
- Any trading mutation must call a server API route; never calculate execution price in the browser.
- Market data failures should explain missing configuration or provider errors without breaking the shell.
- Main page content should use unboxed sections, dividers, and rows. Rounded corner boxes are reserved for right sidebar panels, repeated compact items, and action controls.

## Future Mobile Port

Keep business logic in server/API modules and shared TypeScript helpers. React Native screens later should call the same API contracts rather than duplicating trading validation.
