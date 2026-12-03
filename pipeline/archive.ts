// Back-fill sources for days older than the live sources keep (the Met Office AWS
// bucket holds about a week, DataHub 48 hours, aviationweather.gov about 15 days).
// Used ONLY to fill hours that the live sources no longer hold, and labelled in each
// day file's `sources`.
//
//  - St James's Park SYNOP reports (WMO 03770) from the Ogimet archive of WMO GTS
//    messages (https://www.ogimet.com/cgi-bin/getsynop). The station is automatic, so
//    its SYNOPs carry temperature (group 1sTTT) and hourly precipitation (section 3
//    group 6RRR5) but no present weather. Format checked against real reports, Dec 2026:
//      AAXX 1800/ 03770 06/// ///// 10091 20071 60001 333 60005==
//  - METAR reports for London City (EGLC), Heathrow (EGLL) and Northolt (EGWU) from the
//    Iowa Environmental Mesonet ASOS/METAR archive
//    (https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py).
import type { HourlyObs, NearbyReport } from '../src/lib/types';
import { metarWeather } from '../src/lib/presentWeather';
import { fetchWithRetry } from './http';

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;

/** WMO code table 3590: RRR precipitation amount in mm. */
export function decodeRRR(rrr: string): number | null {
  if (!/^\d{3}$/.test(rrr)) return null;
  const n = Number(rrr);
  if (n === 990) return 0; // trace
  if (n >= 991) return (n - 990) / 10; // 0.1 to 0.9 mm
  if (n === 989) return 989;
  return n; // 000 = 0 mm, 001-988 = whole mm
}

/** Parse one SYNOP (FM 12) message for temperature and 1-hour precipitation. */
export function parseSynop(report: string): { temperatureC: number | null; precip1hMm: number | null } {
  const body = report.replace(/=+\s*$/, '').trim().split(/\s+/);
  const i = body.indexOf('AAXX');
  if (i < 0) return { temperatureC: null, precip1hMm: null };
  // AAXX YYGGi IIiii iRiXhVV Nddff ...section 1 groups... 333 ...section 3...
  const s3 = body.indexOf('333', i + 5);
  const sec1 = body.slice(i + 5, s3 < 0 ? undefined : s3);
  const sec3 = s3 < 0 ? [] : body.slice(s3 + 1).filter((g) => !/^(555|444)$/.test(g));
  let temperatureC: number | null = null;
  for (const g of sec1) {
    const m = /^1([01])(\d{3})$/.exec(g);
    if (m) {
      temperatureC = (m[1] === '1' ? -1 : 1) * (Number(m[2]) / 10);
      break;
    }
  }
  let precip1hMm: number | null = null;
  for (const g of sec3) {
    const m = /^6(\d{3})5$/.exec(g); // tR = 5: period of 1 hour
    if (m) {
      precip1hMm = decodeRRR(m[1]);
      break;
    }
  }
  return { temperatureC, precip1hMm };
}

/**
 * Hourly St James's Park observations from archived SYNOPs, keyed like the AWS data
 * (by the hour they START): temperature from the report at HH:00, precipitation from
 * the 1-hour total in the report at HH+1:00.
 */
export function synopToHourly(lines: string[], wmoId = '03770'): HourlyObs[] {
  const temps = new Map<number, number | null>();
  const precip = new Map<number, number | null>();
  for (const line of lines) {
    const c = line.split(',');
    if (c.length < 7 || c[0] !== wmoId) continue;
    const report = c.slice(6).join(',');
    if (!report.includes(` ${wmoId} `)) continue; // the message itself must name the station
    const t = Date.UTC(+c[1], +c[2] - 1, +c[3], +c[4], +c[5]);
    if (Number.isNaN(t) || +c[5] !== 0) continue;
    const p = parseSynop(report);
    temps.set(t, p.temperatureC);
    precip.set(t - 3600000, p.precip1hMm);
  }
  const hours = [...new Set([...temps.keys(), ...precip.keys()])].sort((a, b) => a - b);
  return hours
    .filter((h) => temps.get(h) !== undefined)
    .map((h) => ({
      time: new Date(h).toISOString().replace('.000Z', 'Z'),
      weatherCode: null,
      temperatureC: temps.get(h) ?? null,
      minTemperatureC: minOf(temps.get(h), temps.get(h + 3600000)),
      maxTemperatureC: maxOf(temps.get(h), temps.get(h + 3600000)),
      visibilityM: null,
      windSpeedMs: null,
      windGustMs: null,
      windDirection: null,
      humidityPct: null,
      mslpHpa: null,
      precipMm: precip.get(h) ?? null,
      sources: ['synop-archive'],
    }));
}

const minOf = (a?: number | null, b?: number | null) => {
  const v = [a, b].filter((x): x is number => typeof x === 'number');
  return v.length ? Math.min(...v) : null;
};
const maxOf = (a?: number | null, b?: number | null) => {
  const v = [a, b].filter((x): x is number => typeof x === 'number');
  return v.length ? Math.max(...v) : null;
};

export async function fetchSynopArchive(start: Date, end: Date): Promise<{ hourly: HourlyObs[]; lines: string[] }> {
  const url = `https://www.ogimet.com/cgi-bin/getsynop?block=03770&begin=${stamp(start)}&end=${stamp(new Date(end.getTime() + 3600000))}`;
  const res = await fetchWithRetry(url);
  const lines = (await res.text()).split(/\r?\n/).filter((l) => l.startsWith('03770,'));
  return { hourly: synopToHourly(lines), lines };
}

// ---------------------------------------------------------------- METAR archive

export const ARCHIVE_METAR_STATIONS: Record<string, { id: string; name: string }> = {
  EGLC: { id: 'london-city', name: 'London City Airport' },
  EGLL: { id: 'heathrow', name: 'Heathrow' },
  EGWU: { id: 'northolt', name: 'Northolt' },
};

/** Parse the IEM "onlycomma" CSV (station,valid,metar). Rows for other stations are ignored. */
export function parseIemCsv(text: string): { reports: NearbyReport[]; raw: Array<{ time: string; rawOb: string }> } {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const header = lines[0]?.split(',') ?? [];
  const iSt = header.indexOf('station');
  const iT = header.indexOf('valid');
  const iM = header.indexOf('metar');
  const reports: NearbyReport[] = [];
  const raw: Array<{ time: string; rawOb: string }> = [];
  if (iSt < 0 || iT < 0 || iM < 0) return { reports, raw };
  for (const line of lines.slice(1)) {
    const c = line.split(',');
    const st = ARCHIVE_METAR_STATIONS[c[iSt]];
    if (!st) continue;
    const metar = c.slice(iM).join(',').trim();
    // The report must itself be for this airport.
    const body = metar.replace(/^(METAR|SPECI)\s+/, '').replace(/^COR\s+/, '');
    if (!body.startsWith(`${c[iSt]} `)) continue;
    const t = Date.parse(c[iT].replace(' ', 'T') + ':00Z');
    if (Number.isNaN(t)) continue;
    const time = new Date(t).toISOString().replace('.000Z', 'Z');
    reports.push({ stationId: st.id, stationName: st.name, time, wx: metarWeather(`METAR ${body}`) });
    if (c[iSt] === 'EGLC') raw.push({ time, rawOb: `METAR ${body}` });
  }
  return { reports, raw };
}

export async function fetchMetarArchive(start: Date, end: Date) {
  const s = new Date(start.getTime() - 3600000);
  const e = new Date(end.getTime() + 2 * 3600000);
  const q = new URLSearchParams();
  for (const id of Object.keys(ARCHIVE_METAR_STATIONS)) q.append('station', id);
  q.set('data', 'metar');
  q.set('year1', String(s.getUTCFullYear()));
  q.set('month1', String(s.getUTCMonth() + 1));
  q.set('day1', String(s.getUTCDate()));
  const e2 = new Date(e.getTime() + 86400000); // the end date is exclusive
  q.set('year2', String(e2.getUTCFullYear()));
  q.set('month2', String(e2.getUTCMonth() + 1));
  q.set('day2', String(e2.getUTCDate()));
  q.set('tz', 'Etc/UTC');
  q.set('format', 'onlycomma');
  q.set('latlon', 'no');
  q.set('missing', 'empty');
  q.set('direct', 'no');
  q.append('report_type', '3');
  q.append('report_type', '4');
  const res = await fetchWithRetry(`https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?${q.toString()}`);
  const parsed = parseIemCsv(await res.text());
  const inRange = (t: string) => Date.parse(t) >= s.getTime() && Date.parse(t) < e.getTime();
  return { reports: parsed.reports.filter((r) => inRange(r.time)), raw: parsed.raw.filter((r) => inRange(r.time)) };
}
