# Token Radar — a pre-token radar built from the snapshot itself

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/yangshaoqiang/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/yangshaoqiang/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A ranked board of 226 pre-token DeFi protocols, each with an **implied value in USD**
fitted from the snapshot's own live-token peers — no hard-coded watchlist order, no
external data, no live lookups. The board answers three questions a farmer actually
asks: *how much is this launch worth if it happens, how likely is it to happen, and
is it worth farming right now?*

## How it works

1. **Fit** — from the 128 live-token protocols in the snapshot, fit
   `log(mcap/TVL)` on category multiples (shrunk toward the global median,
   winsorised at the 2nd/98th percentiles), a size tilt (log TVL, slope −0.385 —
   10× TVL ⇒ ×0.41 multiple), and a growth tilt (7-day TVL change, shrunk 90%).
   Held-out error (mean |log error|): **1.54 / 1.60** on two splits, vs 1.80 / 1.74
   for the starter formula — a real, out-of-sample improvement, not a fit to the
   training data.
2. **Launch odds** — a separate hazard model by protocol age: the share of
   protocols that already have a token, by age band, smoothed and clamped to
   [0.10, 0.60]. Young protocols launch less often than old ones (0.14 under a
   year, 0.27 at 1–3 years, 0.18 past 3 years). The odds multiply the fitted
   value, they never enter the mcap regression.
3. **Farm plan** — every row gets a costed plan: gas per transaction by primary
   chain (Ethereum $4, Solana $0.01, L2s $0.10), capital by TVL band ($50–$250),
   hold days by age (30–60 days), and a verdict. **FARM** means gas ≤ $25 (no more
   than 5% of a typical $500 airdrop) and implied value ≥ $2m; otherwise **WATCH**,
   with the binding reason stated on the row.

## The board

226 rows: the full 40-protocol watchlist plus 186 pre-token protocols below the
$50m floor that are rankable (no CEX, no versioned/v2/v3 entries). The 92
pre-token protocols above the floor that are not on the watchlist, and all 416
live-token protocols, are listed in the dashboard's **Set aside** and **Live**
views with the reason each was excluded — every one of the 758 snapshot
protocols has an account.

Top of the board (implied value): Steakhouse Financial $38.4m, Gauntlet
$26.6m, USDD $14.9m, Veda $11.3m. The dashboard sorts, filters and searches the
whole board; every protocol has a detail page with its fitted value, launch
odds, farm plan and the snapshot numbers behind them.

## Run it

```bash
node main.ts --input ../token-radar-01-kit/input/snapshot.json
# writes out/board.json, out/data.js, out/dashboard and out/screenshots
```

Node ≥ 22. No dependencies, no network, no clock — two runs produce byte-identical
output. `main.ts` refuses to run if the board fails the format checks (226 rows,
ranks 1..N, implied value non-increasing with rank, every watchlist slug present,
farm steps 20–600 characters).

## Files

- `main.ts` — entry point: read snapshot → fit → build board → write outputs
- `lib/model.ts` — the fit, the odds table, the board builder, the farm plans
- `dashboard/` — the offline dashboard (Board / Live / Set aside / Method)
- `screenshots/` — board, detail and filtered views of the dashboard
- `vendor/makefun-board.ts` — make.fun board library, copied verbatim from the kit

## What this is not

Not investment advice, not a token recommendation, and not a promise that any
protocol will launch. Implied values are fitted estimates from a snapshot taken
2026-11-14; the model is honest about its error (about ±1.6 in log terms, i.e.
roughly a 5× band) and the dashboard's Method page shows the fit, the odds
table and every assumption.
