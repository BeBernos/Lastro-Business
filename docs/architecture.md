# Architecture

*[Leia em português](architecture.pt-BR.md)*

![Architecture](img/arquitetura-en.png)

![A purchase, end to end](img/fluxo-en.png)

## Constraints that shaped it

1. **No backend to maintain** and no monthly bill — one person builds and runs it.
2. **No server may see financial data** (see [SECURITY.md](../SECURITY.md)).
3. **The analysis is done by an AI** (Claude), but **the math is not**: numbers come from tested code, never from a model.
4. **Two phones** must always show the same numbers, including offline.

## Components

| Piece | Where | Role |
|---|---|---|
| PWA (`app/`) | Static files on Cloudflare | All UI, data entry, encryption, sync, offline cache |
| Engine (`app/motor.js`) | Inside the PWA | Month's JSON → every number on screen (pure function) |
| Encrypted store | Private GitHub repo (`data/*.enc`) | Source of truth, versioned by Git; the old change log lives in its own encrypted archive |
| Worker (`worker/`) | Cloudflare Workers + Durable Object (SQLite) | Push fan-out, quote cache, read-only API relays, MCP server |
| Claude | claude.ai Project + MCP connector | Monthly closing, plan reviews, analyses |

## The engine

`rodarMotor(data)` (`app/motor.js`) is one pure function: the month's JSON goes in; the month's totals, the balance day by
day, the next 12 months, the next 5 years and the alerts come out. Screens only read the result; none of them redoes a
projection. The same function runs in the browser, in Node tests and inside the Worker's validation.

**It was not always like this.** Until v12 the engine was the AI's own monthly dashboard: a self-contained HTML file (code
plus data) loaded in a hidden iframe, whose functions the app called. That was the right start — one source of truth and no
rewriting — but it aged badly: the app had to patch the dashboard's source text to fix projections, every file carried a
full copy of the code, and a month with a different dashboard could change the math. v13 moved the engine into the app after
running both side by side over real and fictitious months: **33,569 values compared, 0 different**. Those numbers are now
golden tests, and the AI's file carries data only (`<script type="application/json" id="cashflow-data">`).

## The app checks its own math

- **At the door** (`errosDosDados` in `app/parcial.js`): every way data can enter — a tap, an imported file, the AI connector
  — goes through one validator. It refuses only what the change itself broke, and data the engine cannot compute.
- **On screen** (`conferirNumeros` in `app/conferencia.js`): the app redoes key results by another path — bill × categories,
  salary in each projected month, asset classes × portfolio total, "invest this much" × the lowest future balance — and warns
  when they disagree.

## Writing data: pure functions

Every user action is a pure function `JSON → JSON` (`app/lancamentos.js`, `app/investimentos.js`): log a card purchase
(with installments, refunds, subscriptions, next-bill cycle), mark paid, edit with a scope ("this month only / this and
next / only next"), invest, redeem, dividends. Each keeps the totals consistent (bill = sum of categories,
scheduled vs. free spending), leaves an audit trail and stores the encrypted previous state for **exact undo**.
Cash flow and portfolio are kept in sync by `sincronizar(before, after, portfolio)`: a contribution in the cash flow moves
the asset (quantity, average price) in the portfolio.

## Sync

- Actions queue for 3 seconds, then publish **cash flow and portfolio in a single commit** through the Git Data API
  (ref → tree → commit → ref update, one retry on conflict). The commit title is always the same neutral sentence: the
  content is encrypted, so the title must not tell what changed.
- The change log of closed months — half of the file, read by nobody day to day — moves to a separate encrypted archive:
  first the archive is stored, only then the entries leave the monthly file. The AI can still read it on request.
- Network failure → automatic retries (30 s … 10 min) and a discreet "waiting to send" bar; problems only the user can
  fix (expired token) show a fixed notice with **Fix**.
- A cron in the Worker checks the published files every minute; on change it sends an **empty Web Push** to subscribed
  phones. The receiving phone downloads, decrypts and writes "Marina logged 3 entries" locally.
- The day-before bill reminder uses the same empty push: the phone tells the Worker only **which days** have a bill, never the
  name or the amount, and writes the text itself.

## Live estimate

`/cotacoes` in the Worker fetches B3 quotes, CDI/PTAX from the Central Bank of Brazil and crypto prices, caching in the
Durable Object (15 min during trading hours). The app sends only tickers and the reference date and computes
"today's estimate" on the device: official value × variation since the position date.

## The AI loop

- **Monthly closing**: on the 1st the app closes the month and opens the next one by itself (`app/virada.js`, a pure function, one undo).
  If something was left open, it asks once, with the list. The AI then reviews the closed month and drafts corrections the owner applies.
- **Day to day**: with the **MCP connector** on, Claude reads a summary or whole fields (`ler_resumo`, `ler_dados`) and
  writes analyses, plan and allocation targets (`gravar`, with a dry run first). The Worker decrypts, merges with the same
  partial-merge code the app uses (`app/parcial.js`), re-encrypts and commits. Anything else it wants to change (a value, a
  bill, the month-end closing) is stored as a draft that only takes effect when the owner taps **Apply** in the app.

## Demo mode

`app/modo.js` exports a single flag. In this public build it is `true`: the app skips the lock screen, generates a
fictitious family relative to today's date (`app/demo/gerar.js`), and never publishes.
Everything else is the same code the family uses.

## Testing

- **Unit** (Node, 100+ files): pure functions; the engine is pinned by golden values taken from the one it replaced.
- **Regression** (Playwright, 400+ checks): every tab, drawer and sheet, phone and desktop (dark only), no horizontal scroll,
  no `undefined/NaN` on screen.
- **End to end** (68 checks): runs the real Worker with `wrangler dev`, a fake GitHub that understands the Git Data API
  and a fake push service validating VAPID JWTs; the owner logs, publishes, closes and reopens the app, and the second
  phone receives the push and must show identical numbers.
