// "This winter, so far": has there been a SNOW verdict yet this snow season?
// The snow season runs from 1 October to 30 September, so late snow in March or
// April still counts towards the winter that began the previous autumn.
import type { SummaryDay, LatestSnapshot } from './types';

export const SEASON_START_MONTH = 10; // October

/** First day (YYYY-MM-DD) of the snow season containing `date`. */
export function seasonStart(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return `${m >= SEASON_START_MONTH ? y : y - 1}-10-01`;
}

export interface WinterStatus {
  snowed: boolean;
  /** UK date of the first snow this season. */
  date?: string;
  /** UK local time (HH:MM) of the first snow report that day. */
  localTime?: string;
  /** True when the first snow is in today's provisional (not yet final) data. */
  provisional?: boolean;
  confirmedBy?: string | null;
  seasonStart: string;
}

export function winterStatus(days: SummaryDay[], latest: LatestSnapshot | null, today: string): WinterStatus {
  const start = seasonStart(today);
  const first = days
    .filter((d) => d.verdict === 'SNOW' && d.date >= start && d.date < today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (first) {
    return { snowed: true, date: first.date, localTime: first.firstSnowLocalTime ?? undefined, confirmedBy: first.confirmedBy ?? null, seasonStart: start };
  }
  const t = latest?.today;
  if (t && t.date >= start && t.verdict === 'SNOW') {
    return { snowed: true, date: t.date, localTime: t.rule.triggers.slice().sort((a, b) => a.time.localeCompare(b.time))[0]?.localTime, provisional: true, confirmedBy: t.rule.confirmedBy, seasonStart: start };
  }
  return { snowed: false, seasonStart: start };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function longDate(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** The text for the "This winter, so far" line. */
export function winterText(s: WinterStatus): string {
  if (!s.snowed || !s.date) return 'No snow';
  const time = s.localTime === '24:00' ? 'midnight' : s.localTime ? `${s.localTime} UK time` : 'an unrecorded time';
  return `First winter snow at ${time} on ${longDate(s.date)}${s.provisional ? ' (today, provisional)' : ''}`;
}
