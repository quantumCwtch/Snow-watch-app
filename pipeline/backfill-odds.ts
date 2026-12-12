// One-off: rebuild data/odds-history.json from every committed data/forecast.json,
// computing the odds as they would have stood when each forecast was made.
// No snow has been recorded this winter at any of these times.
// Usage: tsx pipeline/backfill-odds.ts
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { computeOdds, appendOdds, type OddsHistory } from '../src/lib/odds';
import type { Forecast } from '../src/lib/bets';

const log = execFileSync('git', ['log', '--reverse', '--format=%H', '--', 'data/forecast.json'], { encoding: 'utf8' })
  .trim()
  .split('\n')
  .filter(Boolean);
let hist: OddsHistory | null = null;
for (const sha of log) {
  let f: Forecast;
  try {
    f = JSON.parse(execFileSync('git', ['show', `${sha}:data/forecast.json`], { encoding: 'utf8' }));
  } catch {
    continue;
  }
  const t = new Date(f.generatedAt);
  hist = appendOdds(hist, t, computeOdds({ now: t, forecast: f }));
}
await writeFile('data/odds-history.json', JSON.stringify(hist) + '\n');
console.log(`${hist?.points.length ?? 0} points from ${log.length} forecast commits; first ${hist?.points[0]?.t}, last ${hist?.points.at(-1)?.t}`);
