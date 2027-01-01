<p align="center"><img src="docs/img/capa-en.png" alt="Lastro — a family's cash flow, credit card and investments in one app, explained by AI and encrypted end to end" width="100%"></p>

<p align="center">
  <a href="https://bebernos.github.io/Lastro-Business/"><b>▶ Try the live demo</b></a> ·
  <a href="README.pt-BR.md">Leia em português</a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="docs/case-study.md">Case study</a>
</p>

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-15.7-FFB08A?style=flat-square">
  <img alt="tests" src="https://img.shields.io/badge/tests-400%2B%20regression%20%2B%2068%20e2e-FFB08A?style=flat-square">
  <img alt="dependencies" src="https://img.shields.io/badge/dependencies-0-FFB08A?style=flat-square">
  <img alt="encryption" src="https://img.shields.io/badge/encryption-AES--256--GCM-FFB08A?style=flat-square">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-offline--first-FFB08A?style=flat-square">
</p>

# Lastro

**Lastro is a mobile-first personal finance app (PWA) that puts a family's bank account, credit card and investment portfolio
in one place. The app closes each month and does the math itself; an AI analyst (Claude) reviews it and writes the analyses; end-to-end encryption means no server ever sees a
number.**

It was built for a real family and has been used every day since October 2026. The owner logs card purchases in two taps
(or by pasting the bank's SMS), the rest of the family follows everything on their own phones, and at the turn of the month
the app closes the books on its own, and the AI reviews them, checks the investment plan and writes the analyses.

**At a glance**
- **150+ releases** with release notes, used daily since Oct 2026
- **~20,000 lines, zero dependencies** — plain JavaScript, no framework, no build step
- **400+ regression and 68 end-to-end checks** (Playwright) and 100+ unit-test files, run on every pull request
- **AES-256-GCM on the phone**, key sealed by the fingerprint (WebAuthn PRF) — GitHub and Cloudflare only see ciphertext

> The live demo runs with a **fictitious family** (Marina, Rafael, Theo and Mia the cat) generated on the fly, with dates
> that always follow today's calendar. Nothing leaves your browser.

## See it in action

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/img/tour.gif" width="300" alt="Tour of the five tabs: Today, Month, Net worth, Plan and More, opening a number to see the why"></td>
    <td align="center" width="50%"><img src="docs/img/lancar.gif" width="300" alt="Logging a card purchase: the free-to-spend number drops right away"></td>
  </tr>
  <tr>
    <td align="center"><b>The five tabs</b><br><sub>Today → the why behind the number → Month (account and card) → Net worth (each class against its target) → Plan (decisions) → More (tools)</sub></td>
    <td align="center"><b>Logging a purchase</b><br><sub>＋ → Card → amount and category → saved. "Free to spend" drops from R$ 2,926 to R$ 2,871 on the spot, then syncs, encrypted, to the family.</sub></td>
  </tr>
</table>

## What it does

<p align="center"><img src="docs/img/abas-en.png" alt="The five tabs: Today, Month, Net worth, Plan and More" width="100%"></p>

- **Today** — a morning briefing. The big number is what is *truly* free to spend until the card bill closes (after bills
  and the plan's investments are set aside), a one-line read of the month, up to three things to do today, the pace of
  discretionary spending against the line that ends at the limit, and the next days — overdue bills first.
- **Month** — bank account and card together. The balance day by day, which flags overdraft days before they happen (and
  suggests moving the card's due date when that is the cause), what is still to come (one-tap *paid*), what has already gone
  through and the next 12 months; and every card bill, past, open and future, by day, category or store.
- **Net worth** — where the money is, each class against its target, what changed this month as a waterfall
  (redemptions, contributions, market), what the portfolio is worth *today* from live public quotes, the projection with
  milestones you can toggle, dividends, goals and the twice-a-year fund tax (*come-cotas*) reminder.
- **Plan** — the monthly review (savings rate, net worth, months of reserve, card usage, spending pace), where the surplus
  goes and whether it fits next month's cash, goals as "pots" (one that pays from the account already shows up in the
  projection), plan steps on a timeline (Now · This week · Later) — paying the bill ticks the step — and what is worth a look.
- **Summary · Details** — Net worth and Plan have a switch at the top: the summary to decide, the details to dig.
- **More** — tools to act: a target so the salary alone pays the month (and where to cut), where to put the surplus
  according to the strategy (or where to redeem from), a "what if" that redoes the projection instantly (new job, no bonus,
  invest more), last month's recap with a single action, the year in review, and a card goal that steps down month by month from your
  real average to the healthy limit — the ＋ shows it before each purchase. It also follows a home purchase from contract to
  mortgage, and the yearly income tax: what is missing, what is due, and every form ready to copy.
- **Logging** — two taps from the ＋, or paste one or several bank SMS at once (installments, refunds and duplicates are
  recognised). Anything that repeats asks *from when* the change applies; everything can be undone.
- **Two phones, one truth** — the owner publishes; the family phone gets an empty push ("3 new entries") and decrypts locally.
- **Made for the thumb, and for the big screen** — slide sideways on a chart to read every point, or over the month's number to
  change month. On a computer the chart and the lists fill the whole window, from 960 px to ultrawide.

### Every number explains itself

<p align="center"><img src="docs/img/detalhes-en.png" alt="Drawers: spending pace, one day of the month, the details of the card bill and an asset class against its target" width="100%"></p>

Tap any number and a drawer opens with the math behind it — no new screen, no jargon.

## How it works

<p align="center"><img src="docs/img/arquitetura-en.png" alt="Architecture: the PWA, the calculation engine, GitHub, the Cloudflare Worker, Claude and public market data" width="100%"></p>

Lastro is built around one split — **the AI writes the data, the app does the math** — and one hard rule: **no server may see
financial data**. Everything else follows from those two.

- **On the device** — plain JavaScript (ES modules), no framework. Every financial action is a pure function `JSON → JSON`
  (log a purchase, mark as paid, invest, redeem) that keeps the totals consistent, leaves an audit trail and stores the
  encrypted previous state for an exact undo.
- **The engine** — one pure function inside the app (`app/motor.js`) turns the month's JSON into every number on screen:
  balance day by day, the next 12 months, the next 5 years, alerts. It used to be code shipped inside the AI's monthly HTML
  dashboard and run in a hidden iframe; v13 brought it home after comparing 33,000 values against the old one, with zero
  differences. The AI now sends only data, and data the engine cannot compute is refused on arrival.
- **It checks itself** — the app redoes its own math another way (does the card bill match its categories? is the salary in
  every future month right? would the advice to invest overdraw the account?) and says so when something does not add up.
- **Encryption** — data is encrypted on the phone with AES-256-GCM (key from PBKDF2-SHA256, 600k iterations); on the owner's
  phone the key is sealed by the fingerprint through the WebAuthn PRF extension.
- **Storage & edge** — a private GitHub repository is the database: cash flow and portfolio go out together in one commit
  through the Git Data API, batched in a 3-second queue, under a neutral title that says nothing about what changed. A Cloudflare Worker with a Durable Object watches the published
  files, sends empty push notifications, caches public market quotes and hosts the MCP server.
- **The AI loop** — the month turns by itself in the app; the AI gets one request: review the closed month and write the portfolio
  analysis. Day to day, Claude reads
  a summary or whole fields and writes analyses and plans through the MCP connector — always with a dry run first and the
  user's go-ahead.

### The flow

<p align="center"><img src="docs/img/fluxo-en.png" alt="A purchase end to end: log, recalculate, encrypt and batch, store, notify, decrypt and show" width="100%"></p>

### Design decisions

| Decision | Why |
|---|---|
| **The AI writes data, the app computes** | One engine, versioned and tested with the app; a new month never brings new code. |
| **The app audits its own numbers** | A wrong total is caught by a second calculation, not by the family. |
| **GitHub as an encrypted database** | Free, versioned and auditable; one commit per sync. |
| **Fingerprint-sealed key (WebAuthn PRF)** | Nothing readable on servers — or stored on the device. |
| **Empty push notifications** | The push service never sees content; the phone decrypts and writes the text. |
| **One question per screen** | Five tabs, each answering one thing; every number opens a drawer with the why. |
| **One design system, written down** | "Régua": every screen is one number, one sentence, one chart, up to three facts, then lists; no boxes, a single accent colour, a fixed set of sizes and colours, and a test that rejects anything outside the rule. See [DESIGN.md](DESIGN.md). |
| **The user is always in control** | Past, present and future are editable; unusual things get a warning, never a lock. |

Deep dive: [docs/architecture.md](docs/architecture.md).

## Security

<p align="center"><img src="docs/img/seguranca-en.png" alt="Security model: on the phone, in transit and on servers, and the one opt-in exception" width="100%"></p>

Financial data is encrypted on the phone before it ever leaves it; GitHub and Cloudflare only see ciphertext, and push
notifications carry no content. On the owner's phone the key is sealed by the fingerprint, so nothing readable is stored on
the device, and the app locks itself after one minute away. The one opt-in exception — the AI connector — and the full
threat model are in [SECURITY.md](SECURITY.md).

## Engineering highlights

- **Zero dependencies.** ~20,000 lines of plain JavaScript, CSS and HTML — including a hand-written `.xlsx` writer, SVG
  charts and a Web Push (VAPID/ES256) sender.
- **Serverless on free tiers.** A static app plus one Cloudflare Worker with a Durable Object (SQLite) for push
  subscriptions, the quote cache and the MCP server. GitHub is the database.
- **Tested like a product.** 400+ Playwright regression checks, 68 end-to-end checks (the owner logs and publishes, the
  family phone receives, both match), 100+ unit-test files, all run by CI with a fictitious family, plus a pixel-by-pixel before/after screenshot comparison for
  visual refactors.
- **Pure functions for every financial operation** (`JSON → JSON`), so undo is exact and every change is auditable.
- **Offline-first PWA** — service worker cache, share target (receives files and SMS text), app shortcuts, installable on
  iPhone, Android and desktop.
- **Accessibility and motion care** — 44 px touch targets (measured by the tests with real touch events), text ≥ 12 px, contrast ≥ 4.5:1, `prefers-reduced-motion`, labels on icon buttons.

<p align="center"><img src="docs/img/computador-en.png" alt="The same app on a desktop" width="100%"></p>

## Tech stack

JavaScript (ES2023, no framework) · HTML/CSS · Service Worker · Web Crypto (AES-GCM, PBKDF2, HKDF) · WebAuthn PRF ·
Web Push (VAPID) · IndexedDB · Cloudflare Workers + Durable Objects · GitHub API (Git Data) · Model Context Protocol (MCP) ·
Claude · Playwright · Node.js

## Read more

- [Case study](docs/case-study.md) — the problem, the decisions and what came out of them.
- [Architecture](docs/architecture.md) — data flow, the calculation engine, sync and the MCP connector.
- [Security](SECURITY.md) — threat model and how each layer works.
- [Design](DESIGN.md) — the design system.

## The suite

| | |
|---|---|
| [**Lastro**](https://github.com/BeBernos/Lastro-Business) | Family finance hub — cash flow, credit card and investments, encrypted end to end |
| [**Mesa**](https://github.com/BeBernos/Mesa-Business) | Family nutrition plan, planned by AI |
| [**Pulse**](https://github.com/BeBernos/Pulse-Business) | Strength training with AI-built programs and 2D/3D exercise animations |
| [**Cesta**](https://github.com/BeBernos/Cesta-Business) | Grocery price research, shopping route and receipt audit |

## About

Designed and built by **Bruno Bernos** — product, UX and engineering — working with Claude Code as a pair programmer.
Contact: [github.com/BeBernos](https://github.com/BeBernos).

## License

Copyright © 2026 Bruno Bernos. **All rights reserved.** The source is published for evaluation only; no permission is
granted to use, copy, modify or distribute it. See [LICENSE](LICENSE). For commercial interest, get in touch.
