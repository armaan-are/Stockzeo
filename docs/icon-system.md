# Stockzeo Icon System

The UI icon family is true-alpha pixel-art PNG artwork designed on a `16 x 16` grid. It follows the generated pixel-art concept in [`previews/stockzeo-pixel-concept.png`](./previews/stockzeo-pixel-concept.png) and uses `image-rendering: pixelated` in the application. Sidebar and contextual icons are displayed at `32px`; dashboard action icons are displayed at `48px`.

## Palette

| Role | Color | Use |
| --- | --- | --- |
| Default navigation | `#8491A8` | Inactive sidebar and quiet supporting icons |
| Selected / positive | `#75C9AA` | Selected navigation, cash in, gains |
| Trade / discovery | `#6FA9C2` | Trade and market exploration actions |
| Funds out | `#C0A779` | Withdrawal without implying a negative result |
| History / decline | `#BB8991` | Historical activity and negative movement |

## Current Placements

| Icon | Placement |
| --- | --- |
| `sidebar-home(-selected).png` | Desktop sidebar and mobile nav: Home |
| `sidebar-trade(-selected).png` | Desktop sidebar and mobile nav: Trade |
| `sidebar-challenges(-selected).png` | Desktop sidebar and mobile nav: Challenges |
| `sidebar-friends(-selected).png` | Desktop sidebar: Friends |
| `sidebar-account(-selected).png` | Desktop sidebar and mobile nav: Account |
| `sidebar-settings(-selected).png` | Desktop sidebar and mobile nav: Settings |
| `sidebar-admin(-selected).png` | Conditional admin sidebar entry |
| `action-add-cash.png` | Dashboard Quick Actions: Add Cash card |
| `action-trade.png` | Dashboard Quick Actions: Trade card |
| `action-withdraw.png` | Dashboard Quick Actions: Withdraw card |
| `action-history.png` | Dashboard Quick Actions: History card and Recent activity heading |
| `context-balance.png` | Dashboard Securities Balance heading |
| `context-gain.png` / `context-loss.png` | Dashboard daily movement pill |
| `rule-bankroll.png` | Challenge rules: starting bankroll |
| `rule-no-deposits.png` | Challenge rules: no outside deposits |
| `rule-trade-log.png` | Challenge rules: tracked trades |
| `rule-restrictions.png` | Challenge rules: restricted experience |

## Proposed Placements

| Icon | Placement idea |
| --- | --- |
| `context-balance.png` | Prefix for account balance in the fund-account dialog |
| `context-watchlist.png` | Save/unsave control on a future asset detail watchlist action |
| `context-gain.png` | Winning challenge rows |
| `context-loss.png` | Order risk feedback |
| `sidebar-challenges-selected.png` | Unlocked achievement toast; the cup silhouette links achievements to competition |

Preview: [`previews/stockzeo-icon-set.svg`](./previews/stockzeo-icon-set.svg)

## Challenge Collectibles

The challenges rebuild adds true-alpha `32 x 32` mission and achievement
sprites under `public/icons/challenge-pixel/`. These icons use one positive
accent, `#5EE9B4`, with navy outlines and off-white details. UI code loads
the compact named motifs through `components/challenge-icon.tsx`.

| Motif | Use |
| --- | --- |
| `wallet`, `coin-stack`, `profit-chart` | Beginner and profit objectives |
| `shield`, `stopwatch`, `lightning` | Risk and timed missions |
| `campus`, `graduation` | Campus verification and competition |
| `trophy`, `medal`, `bull`, `rocket` | Ranked missions, rewards, and milestones |
