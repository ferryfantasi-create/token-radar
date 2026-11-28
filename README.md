# Token Radar — pre-token protocols ranked by implied value

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ferryfantasi-create/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ferryfantasi-create/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: 198 pre-token protocols from a sealed DefiLlama snapshot (14 Nov 2026), ranked by implied value under model **radar-2** — a log-scale size factor, full-weight seven-day momentum, and a lifecycle factor that peaks in the 90–730 day launch window. Every protocol gets a 7-step farm plan generated from its own record.

## The model (radar-2)

```
size      = 1 + log10(TVL / $5M) / log10(2000)          1.00–2.00
growth    = clamp(7-day change, −60%, +120%)
implied   = $100M × size × (1 + growth × 1.0) × lifecycle
```

Lifecycle: 0.80 at listing, ramping to a 1.15 peak over 90 days, held to day 730, decaying to 0.80 by day 1,825; unknown age scores 1.00. A flat $2.7B giant in its window scores about $210M, while a $50M protocol growing 120% in seven days scores about $330M — momentum can beat mass.

## Coverage

All 40 watchlist slugs, plus every other rankable pre-token protocol below the $50M floor — 198 rows in all. Rankable means: records no token, not a versioned pool, and not a wrapped, staked or bridged product of a token that already trades (the same product rule the watchlist uses). Live-token protocols are shown apart, with the market's own values, and never ranked.

## The dashboard

- **Board** — sortable and filterable by search, category, chain and minimum TVL; click a row for its detail view.
- **Detail** — key facts, model breakdown bars for each multiplier, and a 7-step farm plan with cost and time per step.
- **Live tokens** — the top 24 already-trading protocols by market cap, kept out of the ranking.
- **Model sandbox** — sliders for the constants re-rank the board live in the page.
- **Methodology** — the formula, the constants, the coverage rule and the sources.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
python3 -m http.server 8080 --directory out
# open http://localhost:8080/dashboard/
```

Static files only; the dashboard loads `data.js` from the same output directory and makes no network requests. Implied values are this radar's own claim from the snapshot — not a prediction that a token launches.
