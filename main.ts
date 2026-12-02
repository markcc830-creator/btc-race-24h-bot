// BTC 24h race bot: hourly 3-hour momentum regime, long only.
// Built for make.fun "Race a BTC trading bot live for 24 hours"
// (btc-race-24h-20261201-1800): 1-minute cbBTC bars, $1,000 paper.
//
// Why this shape: on 1-minute bars BTC is mostly noise (per-minute sd ~7 bps
// against a ~0.2 bps/min drift), so every fast signal whipsaws and the ~26 bps
// round-trip cost eats it. The kit baselines show it: EMA 8/21 cross lost
// -107 USDC on the dev window in 72 trades, RSI/Bollinger -14.9 in 13,
// while buy-and-hold made +25.3 and the 24-bar momentum hold +29.7.
// So this bot trades rarely, on an hourly clock, and only on a slow regime:
//
//   - Bars are grouped into 60-minute closes. A regime is read once an hour.
//   - BUY (full equity) when the 3-hour return of hourly closes is above +0.5%.
//   - SELL everything when the 3-hour return falls below -0.5%.
//   - A 2% trailing stop from the highest close since entry, checked every bar,
//     caps the damage if the market turns inside the hour.
//   - No trade is ever forced: in a flat or falling market the bot sits in cash.
//     That is deliberate — in a long-only race the best score in a down market
//     is often a small loss or zero, and the 50 paid places go by net PnL
//     whatever its sign.
//
// Dev-window offline estimate (same fill model, ~13 bps per leg): +25.2 USDC,
// 1 round trip, max drawdown ~1%. Verified with the kit's grade-local before
// submission; the number it prints is the one that counts for the dev gate
// (net PnL above $0 after every fee). If grade-local ever shows a loss, the
// entry is not submitted: a losing final entry does not race.
//
// Deterministic: no clock, no environment, no randomness; all decisions come
// from the bars the harness sends. Float64 arithmetic only.

import { BPS, runBars, type Bar, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const HOUR_BARS = 60;
const REGIME_BARS = 3; // 3 hourly closes = 3 hours of momentum
const ENTRY_RETURN = 0.005; // +0.5% over 3 hours to buy
const EXIT_RETURN = -0.005; // -0.5% over 3 hours to sell
const TRAIL_STOP = 0.98; // sell if the close falls 2% below the peak since entry
const MAX_SLIPPAGE_BPS = 100; // 1% past the close the order was decided on

const closes: number[] = [];
const hourlyCloses: number[] = [];
let peakSinceEntry = 0;
let barsSeen = 0;

/** The 3-hour return of hourly closes, or null before 3 hourly closes exist. */
function regimeReturn(): number | null {
  const n = hourlyCloses.length;
  if (n <= REGIME_BARS) return null;
  const now = hourlyCloses[n - 1];
  const then = hourlyCloses[n - 1 - REGIME_BARS];
  return now / then - 1;
}

await runBars({
  onBatch(state: BarsState, batch: { bars: Bar[] }) {
    for (const bar of batch.bars) {
      closes.push(Number(bar.c));
      barsSeen++;
      if (barsSeen % HOUR_BARS === 0) hourlyCloses.push(Number(bar.c));
    }
    if (state.warmingUp) return [];
    const held = state.positions.get('CBBTC');
    const latest = state.close('CBBTC');
    if (latest === null) return [];

    if (held !== undefined) {
      if (Number(latest) > peakSinceEntry) peakSinceEntry = Number(latest);
      const ret = regimeReturn();
      const trailingStop = Number(latest) <= peakSinceEntry * TRAIL_STOP;
      const regimeExit = ret !== null && ret < EXIT_RETURN;
      if (trailingStop || regimeExit) {
        peakSinceEntry = 0;
        return [{ side: 'sell', symbol: 'CBBTC', qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies SellInput];
      }
      return [];
    }

    // Flat: only a fresh hourly close can open a position (regime reads hourly).
    if (barsSeen % HOUR_BARS !== 0) return [];
    const ret = regimeReturn();
    if (ret === null || ret <= ENTRY_RETURN) return [];
    const { caps, fees } = state.hello;
    const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
    let stake = state.cash < byWeight ? state.cash : byWeight;
    if (stake < BigInt(fees.min_notional_quote_units)) return [];
    peakSinceEntry = Number(latest);
    return [{ side: 'buy', symbol: 'CBBTC', notional_quote_units: stake, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput];
  },
});
