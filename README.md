[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/markcc830-creator/btc-race-24h-bot/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/markcc830-creator/btc-race-24h-bot/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

# BTC 24h race bot

Hourly 3-hour momentum regime bot for make.fun's "Race a BTC trading bot live
for 24 hours" (btc-race-24h-20261201-1800). See the bounty page:
https://make.fun/bounty/btc-race-24h-20261201-1800 — trades cbBTC on 1-minute bars
with $1,000 of paper money, long only.

Strategy: group bars into 60-minute closes; buy full equity when the 3-hour
return of hourly closes is above +0.5%, sell everything when it falls below
-0.5%, with a 2% trailing stop from the peak since entry checked every bar.
Trades rarely on purpose — 1-minute BTC is mostly noise and the ~26 bps
round-trip cost eats fast signals (the kit's EMA 8/21 baseline lost
-107 USDC on the dev window in 72 trades).

Run: `node /bot/main.ts` (Node 22, erasable TypeScript, standard library only).
The SDK shim in `vendor/` is a byte-identical copy of the kit's
`sdk/makefun-bars.ts`.
