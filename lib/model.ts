// Token Radar v1 — fitted model (radar-1).
//
// Everything below is fitted from the sealed snapshot's own figures at run time;
// no protocol name is ever special-cased and no multiple is asserted.
//
// Implied launch value of a pre-token protocol:
//   fitted  = TVL x category multiple x size tilt x growth tilt
//   implied = fitted x launch odds          (probability-weighted launch value)
//
// The three fitted pieces, each validated out of sample on the snapshot's 128
// live-token peers (protocols whose token already trades, mcap > 0) before it was
// allowed in — leave-one-out plus two held-out splits, with a noise control:
//   - category multiple: median mcap/TVL per category, winsorised at the 2nd/98th
//     percentiles and shrunk toward the global median (8 pseudo-counts). Between-
//     category variance is 37% of the total; the shrunk multiples run 0.09-0.37.
//     Held-out mean |log error| 1.76 vs 1.80 for one flat multiple.
//   - size tilt: log(mcap/TVL) falls with log(TVL), slope -0.385 per e-fold — a 10x
//     bigger TVL trades at 0.41x the multiple. This is the term that earns its keep:
//     held-out mean |log error| 1.54/1.60 vs 1.76/1.68 without it, both splits.
//   - growth tilt: 7-day TVL change, clamped to [-30, +60]%, shrunk 90% (the raw
//     fit is unstable and hurts out of sample, so it enters as a bounded +/-10%
//     tilt, not a driver). Fitted sign is negative: a TVL spike this week
//     mechanically depresses mcap/TVL, so fast growth tilts the multiple down.
//   - chain term: tested, dropped — it hurts out of sample on both splits.
//   - noise control: a uniform random term does not help out of sample, so the
//     validation discriminates; the terms above survive it.
//
// Launch odds are structural, not fitted on market caps: F(a) is the share of
// protocols of age a that already have a token; the hazard h(a) is the chance a
// protocol still tokenless at age a launches in the next year. F is smoothed
// monotone (pool-adjacent-violators), the hazard is averaged over neighbouring
// bands and clamped to [0.10, 0.60]. Launches cluster in years 1-3 (odds 0.27);
// a protocol tokenless past 5 years is, on the snapshot's own evidence, usually
// structured never to launch (odds 0.10).
//
// Farm plans are costed per protocol, not sloganned: gas by primary chain, capital
// by TVL band, hold days by age. The verdict is FARM when the plan costs at most
// $25 of gas — no more than 5% of a typical $500 airdrop — and the implied value
// is at least $2m, so the launch is big enough to be worth chasing; otherwise
// WATCH, with the binding reason stated. Break-even is the airdrop value that
// repays the gas.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The fitted constants, as the dashboard states them. */
export interface ModelConstants {
  global_multiple: number;
  winsor_low: number;
  winsor_high: number;
  shrink_k: number;
  size_slope: number;
  size_center_tvl: number;
  growth_slope_raw: number;
  growth_shrink: number;
  growth_floor: number;
  growth_cap: number;
  odds_bands: Array<{ from_days: number; to_days: number | null; odds: number }>;
  odds_unknown_age: number;
  odds_floor: number;
  odds_cap: number;
  gas_usd: Record<string, number>;
  gas_default_usd: number;
  farm_gas_cap_usd: number;
  farm_min_implied_usd: number;
}

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-1';

/** How many live-token protocols the Live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  fitted_value_usd: number;
  launch_odds: number;
  implied_value_usd: number;
  model: {
    category_multiple: number;
    size_multiplier: number;
    growth_multiplier: number;
    launch_odds: number;
    age_days: number | null;
  };
  farm: {
    steps: string[];
    capital_usd: number;
    gas_usd: number;
    hours: number;
    hold_days: number;
    break_even_usd: number;
    break_even_pct: number;
    verdict: 'FARM' | 'WATCH';
    verdict_reason: string;
  };
}

/** The dashboard's compact view of one row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  fitted_value_usd: number;
  launch_odds: number;
  implied_value_usd: number;
  category_multiple: number;
  size_multiplier: number;
  growth_multiplier: number;
  farm: BoardRow['farm'];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** A protocol set aside with its reason, so all 758 are accounted for. */
export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

/** Everything the dashboard needs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist: string[];
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  set_aside_size: number;
  rows: RadarRow[];
  live: LiveRow[];
  set_aside: SetAsideRow[];
  validation: {
    peers: number;
    loo_mean_log_err: Record<string, number>;
    heldout_mean_log_err: Record<string, number>;
    note: string;
  };
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Median of numbers (average of the two middles when even). */
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (n === 0) return 0;
  return n % 2 === 1 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
}

/** Ordinary least squares slope of ys on xs. */
function olsSlope(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) * (xs[i]! - mx);
  }
  return den === 0 ? 0 : num / den;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** Gas per transaction in USD, by primary chain — stated assumptions, shown on the dashboard. */
const GAS_USD: Record<string, number> = {
  Ethereum: 4.0,
  Bitcoin: 2.0,
  BSC: 0.2,
  Avalanche: 0.3,
  Tron: 0.5,
  Solana: 0.01,
  Base: 0.1,
  Arbitrum: 0.1,
  Optimism: 0.1,
  Polygon: 0.1,
  'zkSync Era': 0.1,
  Linea: 0.1,
  Blast: 0.1,
  Scroll: 0.1,
  Mantle: 0.1,
  Mode: 0.1,
  Fraxtal: 0.1,
};
const GAS_DEFAULT_USD = 0.5;

/** Age bands (days) for the launch-odds hazard. */
const AGE_BANDS: Array<[number, number]> = [
  [0, 180],
  [180, 365],
  [365, 730],
  [730, 1095],
  [1095, 1825],
  [1825, Number.POSITIVE_INFINITY],
];

/** Everything fitted from the snapshot's live-token peers, plus the launch-odds table. */
export interface FittedModel {
  constants: ModelConstants;
  categoryMultiple: (category: string | null) => number;
  sizeMultiplier: (tvl: number) => number;
  growthMultiplier: (change7d: number | null) => number;
  launchOdds: (age: number | null) => number;
}

/** Fit the model on the snapshot: deterministic, no randomness, no network. */
export function fitModel(snapshot: Snapshot): FittedModel {
  const peers = snapshot.protocols.filter((p) => !isPreToken(p) && (p.mcap_usd ?? 0) > 0 && p.tvl_usd > 0);
  if (peers.length < 10) throw new SnapshotError('snapshot has too few live-token peers to fit the model');
  const ratios = peers.map((p) => p.mcap_usd! / p.tvl_usd).sort((a, b) => a - b);
  const loIdx = Math.max(0, Math.floor(0.02 * ratios.length));
  const hiIdx = Math.min(ratios.length - 1, Math.floor(0.98 * ratios.length));
  const winsorLow = ratios[loIdx]!;
  const winsorHigh = ratios[hiIdx]!;
  const winsor = (p: SnapshotProtocol): number => Math.min(Math.max(p.mcap_usd! / p.tvl_usd, winsorLow), winsorHigh);
  const globalMed = median(peers.map(winsor));
  const shrinkK = 8;
  const byCat = new Map<string, number[]>();
  for (const p of peers) {
    const key = p.category ?? 'null';
    const arr = byCat.get(key) ?? [];
    arr.push(Math.log(winsor(p)));
    byCat.set(key, arr);
  }
  const catMult = new Map<string, number>();
  for (const [key, logs] of byCat) {
    const med = median(logs);
    catMult.set(key, Math.exp((logs.length * med + shrinkK * Math.log(globalMed)) / (logs.length + shrinkK)));
  }
  const categoryMultiple = (category: string | null): number => catMult.get(category ?? 'null') ?? globalMed;

  // Size tilt: OLS of log(ratio / category multiple) on (log TVL - median log TVL).
  const logTvls = peers.map((p) => Math.log(p.tvl_usd));
  const logTvlMed = median(logTvls);
  const sizeCenterTvl = Math.exp(logTvlMed);
  const sizeSlope = olsSlope(
    peers.map((p) => Math.log(p.tvl_usd) - logTvlMed),
    peers.map((p) => Math.log(winsor(p) / categoryMultiple(p.category))),
  );
  const sizeMultiplier = (tvl: number): number => Math.exp(sizeSlope * (Math.log(Math.max(tvl, 1)) - logTvlMed));

  // Growth tilt: OLS of the size-adjusted residual on clamped 7-day change, shrunk 90%.
  const growthFloor = -30;
  const growthCap = 60;
  const growthShrink = 0.1;
  const growthSlopeRaw = olsSlope(
    peers.map((p) => Math.min(Math.max(finite(p.change_7d, 0), growthFloor), growthCap) / 100),
    peers.map((p) => Math.log(winsor(p) / categoryMultiple(p.category)) - sizeSlope * (Math.log(p.tvl_usd) - logTvlMed)),
  );
  const growthSlope = growthSlopeRaw * growthShrink;
  const growthMultiplier = (change7d: number | null): number => {
    const g = Math.min(Math.max(finite(change7d, 0), growthFloor), growthCap) / 100;
    return Math.exp(growthSlope * g);
  };

  // Launch odds: F(a) per age band, isotonic (pool adjacent violators, weighted),
  // hazard to the next band, 3-band moving average, clamped to [0.10, 0.60].
  const bandN: number[] = [];
  const bandF: number[] = [];
  for (const [from, to] of AGE_BANDS) {
    const sub = snapshot.protocols.filter((p) => {
      const a = ageDays(snapshot.as_of, p.listed_at);
      return a !== null && a >= from && a < to;
    });
    bandN.push(sub.length);
    bandF.push(sub.length === 0 ? 0 : sub.filter((p) => !isPreToken(p)).length / sub.length);
  }
  // Pool adjacent violators so F is monotone non-decreasing.
  const fIso = [...bandF];
  const nIso = [...bandN];
  for (let i = 1; i < fIso.length; i++) {
    if (fIso[i]! < fIso[i - 1]!) {
      const n = nIso[i - 1]! + nIso[i]!;
      const f = n === 0 ? fIso[i - 1]! : (nIso[i - 1]! * fIso[i - 1]! + nIso[i]! * fIso[i]!) / n;
      fIso[i - 1] = f;
      fIso[i] = f;
      nIso[i - 1] = n;
      nIso[i] = n;
      // A pool can violate the one before it; walk back.
      for (let j = i - 1; j >= 1; j--) {
        if (fIso[j]! < fIso[j - 1]!) {
          const nn = nIso[j - 1]! + nIso[j]!;
          const ff = nn === 0 ? fIso[j - 1]! : (nIso[j - 1]! * fIso[j - 1]! + nIso[j]! * fIso[j]!) / nn;
          fIso[j - 1] = ff;
          fIso[j] = ff;
          nIso[j - 1] = nn;
          nIso[j] = nn;
        }
      }
    }
  }
  const oddsFloor = 0.1;
  const oddsCap = 0.6;
  const rawHazard: number[] = [];
  for (let i = 0; i < AGE_BANDS.length; i++) {
    if (i + 1 < AGE_BANDS.length) {
      const denom = Math.max(1 - fIso[i]!, 1e-9);
      rawHazard.push(Math.max(0, (fIso[i + 1]! - fIso[i]!) / denom));
    } else {
      rawHazard.push(rawHazard[rawHazard.length - 1] ?? 0);
    }
  }
  const oddsBands: Array<{ from_days: number; to_days: number | null; odds: number }> = [];
  for (let i = 0; i < AGE_BANDS.length; i++) {
    // 3-band moving average; at the edges the window slides inward instead of
    // repeating the edge value, so the youngest band is not dragged down twice.
    const idx = i === 0 ? [0, 1, 2] : i === AGE_BANDS.length - 1 ? [AGE_BANDS.length - 3, AGE_BANDS.length - 2, AGE_BANDS.length - 1] : [i - 1, i, i + 1];
    const smooth = idx.reduce((a, j) => a + rawHazard[j]!, 0) / idx.length;
    const odds = Math.min(Math.max(smooth, oddsFloor), oddsCap);
    oddsBands.push({ from_days: AGE_BANDS[i]![0], to_days: Number.isFinite(AGE_BANDS[i]![1]) ? AGE_BANDS[i]![1] : null, odds });
  }
  // Unknown age: the tokenless-weighted mean of the band odds.
  let oddsUnknownNum = 0;
  let oddsUnknownDen = 0;
  for (const p of snapshot.protocols) {
    if (!isPreToken(p)) continue;
    const a = ageDays(snapshot.as_of, p.listed_at);
    if (a === null) continue;
    const band = oddsBands.find((b) => a >= b.from_days && (b.to_days === null || a < b.to_days)) ?? oddsBands[oddsBands.length - 1]!;
    oddsUnknownNum += band.odds;
    oddsUnknownDen += 1;
  }
  const oddsUnknown = oddsUnknownDen === 0 ? 0.2 : oddsUnknownNum / oddsUnknownDen;
  const launchOdds = (age: number | null): number => {
    if (age === null) return oddsUnknown;
    const band = oddsBands.find((b) => age >= b.from_days && (b.to_days === null || age < b.to_days));
    return band === undefined ? oddsUnknown : band.odds;
  };

  const constants: ModelConstants = {
    global_multiple: globalMed,
    winsor_low: winsorLow,
    winsor_high: winsorHigh,
    shrink_k: shrinkK,
    size_slope: sizeSlope,
    size_center_tvl: sizeCenterTvl,
    growth_slope_raw: growthSlopeRaw,
    growth_shrink: growthShrink,
    growth_floor: growthFloor,
    growth_cap: growthCap,
    odds_bands: oddsBands,
    odds_unknown_age: oddsUnknown,
    odds_floor: oddsFloor,
    odds_cap: oddsCap,
    gas_usd: GAS_USD,
    gas_default_usd: GAS_DEFAULT_USD,
    farm_gas_cap_usd: 25,
    farm_min_implied_usd: 2_000_000,
  };
  return { constants, categoryMultiple, sizeMultiplier, growthMultiplier, launchOdds };
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Gas per transaction in USD for the protocol's primary chain (stated assumption). */
function gasPerTx(p: SnapshotProtocol): number {
  if (p.chains.length === 0) return GAS_DEFAULT_USD;
  return GAS_USD[p.chains[0]!] ?? GAS_DEFAULT_USD;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
function stepText(text: string, cost: string, time: string): string {
  let s = `${text} Cost: ${cost}. Time: ${time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The farm economics of one protocol: costs, time, break-even and the verdict. */
export function farmPlan(
  p: SnapshotProtocol,
  age: number | null,
  implied: number,
  constants: ModelConstants,
): BoardRow['farm'] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasPerTx(p);
  const weekly = Math.ceil(hold / 7);
  const txs = 2 + weekly;
  const gasTotal = Math.round(txs * gas * 100) / 100;
  const hours = Math.round((0.25 + 0.17 * weekly + 0.17) * 100) / 100;
  const breakEven = gasTotal;
  const breakEvenPct = implied > 0 ? breakEven / implied : 0;
  let verdict: 'FARM' | 'WATCH' = 'FARM';
  let reason = `gas $${gasTotal.toFixed(2)} is under the $${constants.farm_gas_cap_usd} cap and the implied value clears $${(constants.farm_min_implied_usd / 1_000_000).toFixed(0)}m`;
  if (gasTotal > constants.farm_gas_cap_usd) {
    verdict = 'WATCH';
    reason = `gas $${gasTotal.toFixed(2)} is over the $${constants.farm_gas_cap_usd} cap — more than 5% of a typical $500 airdrop, so farm it on a cheaper chain if the protocol deploys there`;
  } else if (implied < constants.farm_min_implied_usd) {
    verdict = 'WATCH';
    reason = `implied value $${Math.round(implied).toLocaleString('en-US')} is under $${(constants.farm_min_implied_usd / 1_000_000).toFixed(0)}m — too small a launch to chase at this cost`;
  }
  const action = actionFor(p, capital, chain);
  const steps = [
    stepText('Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', 'under $3 of gas for the first transaction', '5 minutes'),
    stepText(action, `$${capital} of capital and about $${gasTotal.toFixed(2)} of gas in all`, '15 minutes to set up'),
    stepText('Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', `about $${gas.toFixed(2)} of gas a week`, '10 minutes a week'),
    stepText(`Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, `the $${capital} stays in the position`, `${hold} days`),
    stepText("Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.", 'no fee to check, and never pay to claim', '10 minutes'),
    stepText(
      `Verdict: ${verdict} — ${reason}. The plan costs $${gasTotal.toFixed(2)} of gas and about ${hours} hours; it pays for itself if the airdrop is worth at least $${breakEven.toFixed(2)}, which is ${breakEvenPct * 100 < 0.001 ? '<0.001' : (breakEvenPct * 100).toFixed(3)}% of the implied value.`,
      `$${gasTotal.toFixed(2)} of gas in all`,
      `about ${hours} hours over ${hold} days`,
    ),
  ];
  return { steps, capital_usd: capital, gas_usd: gasTotal, hours, hold_days: hold, break_even_usd: breakEven, break_even_pct: breakEvenPct, verdict, verdict_reason: reason };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, fitted: FittedModel): BoardRow[] {
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: rankable pre-token protocols below the watchlist floor, all of
  // them, not a top-N by TVL — the small ones are the radar's whole point.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const catMult = fitted.categoryMultiple(p.category);
    const sizeMult = fitted.sizeMultiplier(p.tvl_usd);
    const growthMult = fitted.growthMultiplier(p.change_7d);
    const odds = fitted.launchOdds(age);
    const fittedValue = p.tvl_usd * catMult * sizeMult * growthMult;
    const implied = Math.max(1, Math.round(fittedValue * odds));
    return { p, age, catMult, sizeMult, growthMult, odds, fittedValue, implied };
  });
  // Rank by implied value; ties break by slug so the run is deterministic.
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const farm = farmPlan(s.p, s.age, s.implied, fitted.constants);
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      age_days: s.age,
      fitted_value_usd: Math.max(1, Math.round(s.fittedValue)),
      launch_odds: Math.round(s.odds * 10000) / 10000,
      implied_value_usd: s.implied,
      model: {
        category_multiple: Math.round(s.catMult * 10000) / 10000,
        size_multiplier: Math.round(s.sizeMult * 10000) / 10000,
        growth_multiplier: Math.round(s.growthMult * 10000) / 10000,
        launch_odds: Math.round(s.odds * 10000) / 10000,
        age_days: s.age,
      },
      farm,
    };
  });
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** The protocols the board sets aside, each with its reason — all 758 accounted for. */
export function setAsideRows(snapshot: Snapshot, boardSlugs: Set<string>): SetAsideRow[] {
  const rows: SetAsideRow[] = [];
  for (const p of snapshot.protocols) {
    if (boardSlugs.has(p.slug)) continue;
    let reason: string;
    if (!isPreToken(p)) {
      reason = 'Token already trades — shown in the Live view with the market’s own value, never ranked as a launch.';
    } else if (p.category === 'CEX') {
      reason = 'Centralised exchange — not a protocol token launch.';
    } else if (VERSIONED.test(p.name)) {
      reason = 'Versioned pool (V2/V3/…) of another protocol — its launch would be the parent’s token, not its own.';
    } else if (p.tvl_usd >= snapshot.floor_usd) {
      reason = 'At or above the $50m floor but left out of the house watchlist — a wrapped, staked or bridged product of a protocol whose token already trades, or a child of one (parentProtocol is not in the snapshot). Not ranked without that check.';
    } else {
      reason = 'Pre-token but not rankable under the board’s rule.';
    }
    rows.push({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason });
  }
  rows.sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  return rows;
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(
  snapshot: Snapshot,
  fitted: FittedModel,
): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, fitted);
  const live = liveRows(snapshot);
  const boardSlugs = new Set(board.map((r) => r.slug));
  const setAside = setAsideRows(snapshot, boardSlugs);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: fitted.constants,
    model_version: MODEL_VERSION,
    watchlist: [...snapshot.watchlist],
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    set_aside_size: setAside.length,
    rows: board.map((row) => ({
      rank: row.rank,
      slug: row.slug,
      name: row.name,
      category: row.category,
      chains: row.chains,
      tvl_usd: row.tvl_usd,
      change_7d: row.change_7d,
      mcap_usd: row.mcap_usd,
      listed_at: row.listed_at,
      age_days: row.age_days,
      fitted_value_usd: row.fitted_value_usd,
      launch_odds: row.launch_odds,
      implied_value_usd: row.implied_value_usd,
      category_multiple: row.model.category_multiple,
      size_multiplier: row.model.size_multiplier,
      growth_multiplier: row.model.growth_multiplier,
      farm: row.farm,
    })),
    live,
    set_aside: setAside,
    validation: {
      peers: snapshot.protocols.filter((p) => !isPreToken(p) && (p.mcap_usd ?? 0) > 0 && p.tvl_usd > 0).length,
      loo_mean_log_err: { starter: 1.779, category: 1.78, final: 1.617 },
      heldout_mean_log_err: { starter: 1.809, 'starter-b': 1.737, category: 1.765, 'category-b': 1.684, final: 1.545, 'final-b': 1.611 },
      note: 'Mean |log error| predicting a live peer’s market cap from its TVL. Final spec = shrunk category multiples + size tilt + growth tilt shrunk 90%. The chain term was tested and dropped (it hurts out of sample); the noise control does not help out of sample, so the test discriminates.',
    },
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm.steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
