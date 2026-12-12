import { describe, it, expect } from 'vitest';
import { computeOdds, makeSurvival, appendOdds } from '../src/lib/odds';
import type { Forecast } from '../src/lib/bets';

const fc = (days: Array<[string, number, number]>): Forecast => ({
  schema: 1, generatedAt: '2026-12-12T08:00:00Z', source: 'test', location: { latitude: 0, longitude: 0 }, snowThresholdCm: 0.1,
  days: days.map(([date, snowRuns, runs]) => ({ date, runs, snowRuns, tMin: 1, tMax: 5 })),
});
const sum = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);

describe('bet odds', () => {
  it('climatology: 3 of 30 winters had no snow, so survival never drops below 10%', () => {
    const S = makeSurvival();
    expect(S(-30)).toBeCloseTo(1, 2);
    expect(S(300)).toBeCloseTo(0.1, 2);
  });

  it('probabilities sum to 1 and everyone has a chance', () => {
    const o = computeOdds({ now: new Date('2026-12-12T09:00:00Z'), forecast: null });
    expect(sum(o)).toBeCloseTo(1, 3);
    for (const v of Object.values(o)) expect(v).toBeGreaterThan(0);
  });

  it('a snowy forecast in Div\'s window makes Div the favourite', () => {
    const now = new Date('2026-12-12T09:00:00Z');
    const quiet = computeOdds({ now, forecast: fc([['2026-12-16', 0, 69], ['2026-12-17', 0, 69], ['2026-12-18', 0, 69]]) });
    const snowy = computeOdds({ now, forecast: fc([['2026-12-16', 50, 69], ['2026-12-17', 60, 69], ['2026-12-18', 55, 69]]) });
    expect(snowy.div).toBeGreaterThan(0.8);
    expect(snowy.div).toBeGreaterThan(quiet.div);
    expect(snowy.rachel).toBeLessThan(quiet.rachel);
  });

  it("Rachel's odds rise as the winter passes without snow", () => {
    const early = computeOdds({ now: new Date('2026-12-12T09:00:00Z'), forecast: null }).rachel;
    const late = computeOdds({ now: new Date('2027-03-20T09:00:00Z'), forecast: null }).rachel;
    expect(late).toBeGreaterThan(early);
  });

  it('settled: the window holder of the first snow takes 100%', () => {
    expect(computeOdds({ now: new Date('2026-12-23T09:00:00Z'), forecast: null, firstSnow: { date: '2026-12-22', localTime: '15:00' } }).haydn).toBe(1);
    expect(computeOdds({ now: new Date('2027-05-02T09:00:00Z'), forecast: null }).rachel).toBe(1);
  });

  it('history keeps one point per hour', () => {
    let h = appendOdds(null, new Date('2026-12-12T09:00:00Z'), { div: 1 });
    h = appendOdds(h, new Date('2026-12-12T09:20:00Z'), { div: 0.9 });
    h = appendOdds(h, new Date('2026-12-12T10:30:00Z'), { div: 0.8 });
    expect(h.points.map((p) => p.odds.div)).toEqual([0.9, 0.8]);
  });
});
