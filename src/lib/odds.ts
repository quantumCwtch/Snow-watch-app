// Who is most likely to win the snow bet? Properly calculated probabilities.
//
// With "nearest guess wins", each dated bet wins if the FIRST snow of the winter falls
// inside its winning window (midpoints to the neighbouring guesses), and the NO SNOW bet
// wins if there is none by the deadline. So:
//
//   P(person wins) = P(first snow falls in their window | no snow so far)
//   P(Rachel wins) = P(no snow before the deadline ends | no snow so far)
//
// The chance of first snow in each future hour comes from a hazard model:
//  - Days covered by the ensemble forecast (about 15 days): the share of forecast runs
//    showing snow that day, with a small floor so "0 of 69 runs" is not treated as
//    impossible: p = (snowRuns + 0.5) / (runs + 1), spread evenly over the day's hours.
//  - Beyond the forecast: 30 winters of first-snow dates near central London
//    (config/snow-climatology.json), smoothed with a 7-day Gaussian kernel, giving the
//    conditional chance of first snow in each hour given none so far. Winters with no
//    snow at all keep their share, which is what gives Rachel her odds.
import clim from '../../config/snow-climatology.json';
import { BETS, NO_SNOW_DEADLINE, winningWindows, type Bet, type Forecast } from './bets';
import { ukMidnightUtc, ukDateOf, addDays } from './ukTime';

export const KERNEL_DAYS = 7;
const HOUR = 3600000;
const DAY = 86400000;

export interface Climatology {
  winters: Array<{ season: string; firstSnow: string | null }>;
}

/** UTC instant of a UK local "YYYY-MM-DDTHH:MM". */
function ukInstant(local: string): number {
  const [d, hm] = local.split('T');
  const [h, m] = hm.split(':').map(Number);
  return ukMidnightUtc(d).getTime() + (h * 60 + m) * 60000;
}

/** Days since 1 October of the winter that `local` belongs to. */
function seasonDay(local: string): number {
  const y = Number(local.slice(0, 4));
  const m = Number(local.slice(5, 7));
  const startYear = m >= 10 ? y : y - 1;
  return (ukInstant(local) - ukMidnightUtc(`${startYear}-10-01`).getTime()) / DAY;
}

// Standard normal CDF (Abramowitz-Stegun 7.1.26 via erf), accurate to ~1e-7.
function phi(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z / Math.SQRT2));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Climatological survival: P(no first snow before season-day x). */
export function makeSurvival(c: Climatology = clim, kernelDays = KERNEL_DAYS): (x: number) => number {
  const days = c.winters.filter((w) => w.firstSnow).map((w) => seasonDay(w.firstSnow!));
  const none = c.winters.length - days.length;
  const n = c.winters.length;
  return (x: number) => (none + days.reduce((s, d) => s + (1 - phi((x - d) / kernelDays)), 0)) / n;
}

export interface OddsInput {
  now: Date;
  forecast: Forecast | null;
  /** First snow already observed this winter (then the bet is settled). */
  firstSnow?: { date: string; localTime?: string | null } | null;
  bets?: Bet[];
  deadline?: string;
  climatology?: Climatology;
}

export type Odds = Record<string, number>;

export function computeOdds(input: OddsInput): Odds {
  const bets = input.bets ?? BETS;
  const deadline = input.deadline ?? NO_SNOW_DEADLINE;
  const noSnow = bets.find((b) => !b.guess);
  const out: Odds = Object.fromEntries(bets.map((b) => [b.id, 0]));
  const windows = winningWindows(bets, deadline);
  const end = ukMidnightUtc(addDays(deadline, 1)).getTime();
  const now = input.now.getTime();

  // Settled cases.
  if (input.firstSnow) {
    const t = input.firstSnow.localTime && input.firstSnow.localTime !== '24:00' ? input.firstSnow.localTime : '00:00';
    const at = ukInstant(`${input.firstSnow.date}T${t}`);
    const w = windows.find((x) => (!x.from || at >= x.from.getTime()) && at < x.to.getTime());
    if (w) out[w.bet.id] = 1;
    return out;
  }
  if (now >= end) {
    if (noSnow) out[noSnow.id] = 1;
    return out;
  }

  const survival = makeSurvival(input.climatology ?? clim);
  const fc = new Map((input.forecast?.days ?? []).map((d) => [d.date, d]));
  const today = ukDateOf(input.now);

  let alive = 1; // P(no snow yet), relative to now
  // Season-day of "now" for the climatology (the winter the deadline belongs to).
  const seasonStart = ukMidnightUtc(`${Number(deadline.slice(0, 4)) - 1}-10-01`).getTime();
  const holderAt = (t: number) => windows.find((x) => (!x.from || t >= x.from.getTime()) && t < x.to.getTime());

  for (let t = now; t < end; t += HOUR) {
    const step = Math.min(HOUR, end - t);
    const date = ukDateOf(new Date(t));
    const f = date >= today ? fc.get(date) : undefined;
    let h: number;
    if (f && f.runs > 0) {
      const pDay = (f.snowRuns + 0.5) / (f.runs + 1);
      h = 1 - Math.pow(1 - pDay, step / DAY);
    } else {
      const x0 = (t - seasonStart) / DAY;
      const x1 = (t + step - seasonStart) / DAY;
      const s0 = survival(x0);
      h = s0 > 0 ? Math.max(0, 1 - survival(x1) / s0) : 0;
    }
    const p = alive * h;
    const w = holderAt(t + step / 2);
    if (w) out[w.bet.id] += p;
    alive -= p;
  }
  if (noSnow) out[noSnow.id] += alive;

  const total = Object.values(out).reduce((s, v) => s + v, 0);
  for (const k of Object.keys(out)) out[k] = Math.round((out[k] / total) * 10000) / 10000;
  return out;
}

export interface OddsHistory {
  schema: 1;
  method: string;
  points: Array<{ t: string; odds: Odds }>;
}

export const ODDS_METHOD =
  'P(first snow falls in each winning window | no snow so far). Ensemble forecast for the next ~15 days; ' +
  'beyond that, 30 winters of first-snow dates near central London, smoothed with a 7-day kernel.';

/** Append a point, keeping at most one point per hour (the latest wins). */
export function appendOdds(h: OddsHistory | null, t: Date, odds: Odds): OddsHistory {
  const points = [...(h?.points ?? [])];
  const last = points.at(-1);
  if (last && t.getTime() - Date.parse(last.t) < 50 * 60000) points.pop();
  points.push({ t: t.toISOString(), odds });
  return { schema: 1, method: ODDS_METHOD, points };
}
