# Case study — Lastro

*[Leia em português](case-study.pt-BR.md)*

**Role:** product, UX and engineering, end to end · **Period:** Oct 2026 – today, 150+ releases · **Users:** a real
family, every day

## The problem

The family's money lived in five places: the bank app, credit-card SMS, a brokerage, a crypto exchange and long chats
with an AI that produced excellent monthly dashboards — as HTML files nobody opened on a phone. The questions that
mattered day to day ("how much can we still spend this month?", "will next month be tight?", "where should this month's
investment go?") needed a laptop and twenty minutes.

## Goals

- Answer "how much can we still spend?" in one glance, on the phone, for both adults.
- Log a card purchase in seconds, ideally straight from the bank SMS.
- Keep the AI as the analyst — without ever depending on it for arithmetic.
- Zero running cost, zero servers to maintain, and **no third party able to read the data**.

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| **Start with the AI's dashboard as the calculation engine** (hidden iframe), **then move it into the app** (v13) | Shipping in weeks first, then one tested engine and data-only files | Two engines to compare before switching → 33,569 values side by side, 0 different |
| **The app audits its own numbers** | Eight wrong numbers in one month had the same cause: nobody added them up again | A second calculation to maintain for each piece of advice |
| **GitHub as an encrypted database** | Free, versioned, auditable, already has an API | One commit per sync → batched in a 3-second queue, cash flow + portfolio in a single commit |
| **Client-side encryption + fingerprint-sealed key (WebAuthn PRF)** | Nothing readable on servers or on the device | PRF support varies → three protection modes chosen automatically |
| **Empty push notifications** | The push service never sees content | The phone has to download and decrypt to write the text |
| **Pure functions for every financial action** | Exact undo, easy tests, auditable trail | More code than mutating state in place |
| **No framework, no build** | Fast to load, nothing to upgrade, long-lived | Hand-written components, charts and `.xlsx` writer |
| **MCP connector for the AI (opt-in)** | Removes download/attach friction | The key lives on the server while on → revocable, field allowlist, dry run |

## What shipped

- A "Today" briefing that answers "what is truly free to spend?" — what is left until the card bill closes, after bills and the plan's investments.
- Two-tap logging from the "+" or from the bank SMS (several at once, with duplicate detection and remembered categories).
- Credit card item by item, budgets with 80%/100% alerts, subscriptions review, a real Excel export.
- Portfolio with live estimate, goals, dividends, liquidity ladder, fixed-income switch simulator and an investment plan
  checked against the month's safe surplus.
- Tools to act ("More"): live on the salary alone, where to put the surplus, "what if", card limit before each purchase.
- Overdue bills first, plan steps that tick themselves when the bill is paid, goals that already count in the projection.
- Month selector: correct closed months, plan future ones.
- Guided monthly closing with the AI, then an MCP connector so the AI reads and writes directly.

## Product principles that came from real use

1. **Always ask for the scope.** Editing or removing something that repeats asks "this month only / this and next /
   only next". Removing a subscription once silently removed it from the future — never again.
2. **Full control, never locked.** Past, present and future are editable; unusual cases warn instead of blocking.
3. **No new steps.** Features fit into what the family already does (logging, monthly closing) — no extra chats.
4. **Every control that looks like it changes data does change it**; simulations are labeled as such.

## Quality

400+ Playwright regression checks, 68 end-to-end checks across two simulated phones with the real Worker, 100+ unit test
files, a screen sweeper that flags `undefined/NaN`, horizontal overflow, empty cards and anything glued to its neighbour —
run by CI on every pull request with a fictitious family, and by hand with real months before the big releases. A built-in diagnostics screen (no values) turned "it doesn't work" reports into fixable bugs.

## Lessons

- **Borrow first, own later.** Wrapping the AI's dashboard got the app into daily use in weeks. Once the app was patching
  that code to get its own numbers right, it was time to own it — and by then real months existed to prove nothing changed.
- **Encrypting the content is not enough.** Commit titles used to say what had been logged, in plain text, next to files
  nobody could read. Metadata needs the same care as data.
- **Real data finds what fixtures miss.** Several bugs (an expired token silently stopping sync, category names drifting
  between the app and the AI, a dividend counted twice) only appeared with real months — the test suite now calibrates
  itself from the data it is given.
- **Security can be invisible.** Fingerprint-sealed keys and empty pushes cost the family zero extra taps.
