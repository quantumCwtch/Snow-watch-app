import { describe, it, expect } from 'vitest';
import { seasonStart, winterStatus, winterText, longDate } from '../src/lib/winter';
import type { SummaryDay, LatestSnapshot } from '../src/lib/types';
import { previewSnapshot } from '../src/pages/shared';

const sd = (date: string, verdict: SummaryDay['verdict'], firstSnowLocalTime: string | null = null): SummaryDay => ({
  date, verdict, possibleSnow: false, hailSeen: false, category: 'overcast', variant: 'normal',
  minTemperatureC: 0, maxTemperatureC: 3, completeness: 1, firstSnowLocalTime,
});

describe('this winter, so far', () => {
  it('season runs from 1 October', () => {
    expect(seasonStart('2026-12-03')).toBe('2026-10-01');
    expect(seasonStart('2027-03-15')).toBe('2026-10-01');
    expect(seasonStart('2027-10-01')).toBe('2027-10-01');
  });

  it('no snow yet', () => {
    const s = winterStatus([sd('2026-11-20', 'NO_SNOW'), sd('2026-11-21', 'SLEET'), sd('2026-11-22', 'UNCONFIRMED')], null, '2026-12-03');
    expect(s.snowed).toBe(false);
    expect(winterText(s)).toBe('No snow');
  });

  it('first snow of the season, with time', () => {
    const s = winterStatus([sd('2026-12-20', 'SNOW', '16:00'), sd('2027-01-08', 'SNOW', '07:00')], null, '2027-01-10');
    expect(s).toMatchObject({ snowed: true, date: '2026-12-20', localTime: '16:00' });
    expect(winterText(s)).toBe('First winter snow at 16:00 UK time on Sunday 20 December 2026');
  });

  it('snow from last season does not count', () => {
    expect(winterStatus([sd('2026-02-10', 'SNOW', '10:00')], null, '2026-12-03').snowed).toBe(false);
  });

  it("today's provisional snow counts, marked provisional", () => {
    const latest = previewSnapshot('snow', new Date('2027-01-15T12:00:00Z'))!.snapshot as LatestSnapshot;
    latest.today!.rule.triggers = [{ time: '2027-01-15T08:00:00Z', localTime: '08:00', code: 24, label: 'Light snow' }];
    const s = winterStatus([], latest, '2027-01-15');
    expect(winterText(s)).toBe('First winter snow at 08:00 UK time on Friday 15 January 2027 (today, provisional)');
  });

  it('formats dates in full', () => {
    expect(longDate('2026-12-03')).toBe('Thursday 3 December 2026');
  });
});
