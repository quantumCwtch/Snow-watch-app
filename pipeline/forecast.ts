// Ensemble snow forecasts for the bets (never used for a snow verdict).
// Source: Open-Meteo ensemble API (https://open-meteo.com/en/docs/ensemble-api), free,
// no key, data under CC BY 4.0. Two ensembles are pooled:
//   - ukmo_global_ensemble_20km: the Met Office MOGREPS-G ensemble (18 runs, ~10 days)
//   - ecmwf_ifs025: the ECMWF ensemble (51 runs, 15 days)
// For each UK day, a run "shows snow" if its snowfall that day totals at least
// SNOW_THRESHOLD_CM. Probability = runs showing snow / runs covering the day.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from '../src/lib/config';
import type { Forecast, ForecastDay } from '../src/lib/bets';
import { fetchWithRetry } from './http';

export const MODELS = ['ukmo_global_ensemble_20km', 'ecmwf_ifs025'] as const;
export const SNOW_THRESHOLD_CM = 0.1;

interface Acc {
  runs: number;
  snowRuns: number;
  mins: number[];
  maxs: number[];
}

/** Fold one Open-Meteo ensemble response (timezone Europe/London) into per-day totals. */
export function accumulate(body: unknown, acc: Map<string, Acc>): void {
  const h = (body as { hourly?: Record<string, Array<number | null> | string[]> }).hourly;
  if (!h || !Array.isArray(h.time)) throw new Error('Open-Meteo: no hourly data');
  const times = h.time as string[];
  const snowKeys = Object.keys(h).filter((k) => k === 'snowfall' || k.startsWith('snowfall_member'));
  for (const sk of snowKeys) {
    const tk = sk.replace('snowfall', 'temperature_2m');
    const snow = h[sk] as Array<number | null>;
    const temp = (h[tk] ?? []) as Array<number | null>;
    const perDay = new Map<string, { snow: number; n: number; min: number; max: number }>();
    times.forEach((t, i) => {
      const v = snow[i];
      if (v === null || v === undefined) return;
      const d = t.slice(0, 10);
      const e = perDay.get(d) ?? { snow: 0, n: 0, min: Infinity, max: -Infinity };
      e.snow += v;
      e.n++;
      const tv = temp[i];
      if (typeof tv === 'number') {
        e.min = Math.min(e.min, tv);
        e.max = Math.max(e.max, tv);
      }
      perDay.set(d, e);
    });
    for (const [d, e] of perDay) {
      if (e.n < 20) continue; // only count a run for days it fully covers
      const a = acc.get(d) ?? { runs: 0, snowRuns: 0, mins: [], maxs: [] };
      a.runs++;
      if (e.snow >= SNOW_THRESHOLD_CM) a.snowRuns++;
      if (Number.isFinite(e.min)) a.mins.push(e.min);
      if (Number.isFinite(e.max)) a.maxs.push(e.max);
      acc.set(d, a);
    }
  }
}

export function toDays(acc: Map<string, Acc>): ForecastDay[] {
  const mean = (a: number[]) => (a.length ? Math.round((a.reduce((s, v) => s + v, 0) / a.length) * 10) / 10 : null);
  return [...acc.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, a]) => ({ date, runs: a.runs, snowRuns: a.snowRuns, tMin: mean(a.mins), tMax: mean(a.maxs) }));
}

export async function buildForecast(now: Date): Promise<Forecast> {
  const { latitude, longitude } = config.station;
  const acc = new Map<string, Acc>();
  const used: string[] = [];
  const errors: string[] = [];
  for (const model of MODELS) {
    const url =
      `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${latitude}&longitude=${longitude}` +
      `&hourly=snowfall,temperature_2m&models=${model}&forecast_days=16&timezone=Europe%2FLondon`;
    try {
      const res = await fetchWithRetry(url);
      accumulate(await res.json(), acc);
      used.push(model);
    } catch (e) {
      errors.push(`${model}: ${(e as Error).message}`);
    }
  }
  if (!used.length) throw new Error(`No forecast models available (${errors.join('; ')})`);
  return {
    schema: 1,
    generatedAt: now.toISOString(),
    source: `Open-Meteo ensemble API: ${used.join(', ')} (CC BY 4.0)`,
    location: { latitude, longitude },
    snowThresholdCm: SNOW_THRESHOLD_CM,
    days: toDays(acc),
  };
}

export async function writeForecast(dataDir: string, now: Date): Promise<string> {
  const f = await buildForecast(now);
  await writeFile(join(dataDir, 'forecast.json'), JSON.stringify(f, null, 1) + '\n', 'utf8');
  return f.source;
}
