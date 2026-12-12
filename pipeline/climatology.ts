// One-off: build the first-snow climatology used by the bet odds.
// For each winter (1 October to 30 April), find the first UK-local hour in which
// Heathrow (EGLL), London City (EGLC) or Northolt (EGWU) reported falling snow
// (SN/SG/SHSN etc., not sleet or blowing snow) at an airport temperature of 1 °C or
// below, SUSTAINED: another such report (any of the three) within an hour.
// This approximates the app's rule (nearby snow + precipitation at St James's Park at
// 2 °C or below): central London runs about 1 °C warmer than the airports, and a
// sustained report stands in for measurable precipitation in the park. St James's
// Park's own hourly history is not available far enough back to apply the rule exactly.
// Source: Iowa Environmental Mesonet METAR archive.
// Usage: tsx pipeline/climatology.ts [firstWinterStartYear] [lastWinterStartYear]
import { writeFile } from 'node:fs/promises';
import { fetchWithRetry } from './http';
import { metarWeather, parseWxGroups } from '../src/lib/presentWeather';
import { ukDateOf, ukTimeOf } from '../src/lib/ukTime';

const STATIONS = ['EGLL', 'EGLC', 'EGWU'];
const from = Number(process.argv[2] ?? 1996);
const to = Number(process.argv[3] ?? 2025);
const MAX_TEMP = 1.0;
const SUSTAIN_MS = 3600000;

interface Winter {
  season: string;
  /** UK local "YYYY-MM-DDTHH:MM" of the first snow report, or null if none by 30 April. */
  firstSnow: string | null;
  snowDays: number;
  reports: number;
}

const winters: Winter[] = [];
const rawAll: Array<{ season: string; raw: Array<[string, string, number]> }> = [];
for (let y = from; y <= to; y++) {
  const q = new URLSearchParams();
  for (const s of STATIONS) q.append('station', s);
  q.set('data', 'metar');
  q.append('data', 'tmpc');
  Object.entries({ year1: y, month1: 10, day1: 1, year2: y + 1, month2: 5, day2: 1 }).forEach(([k, v]) => q.set(k, String(v)));
  q.set('tz', 'Etc/UTC');
  q.set('format', 'onlycomma');
  q.set('latlon', 'no');
  q.set('missing', 'empty');
  q.set('direct', 'no');
  q.append('report_type', '3');
  q.append('report_type', '4');
  const res = await fetchWithRetry(`https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?${q.toString()}`);
  const lines = (await res.text()).split(/\r?\n/).filter(Boolean);
  const h = lines[0].split(',');
  const iT = h.indexOf('valid');
  const iTmp = h.indexOf('tmpc');
  const iM = h.indexOf('metar');
  const raw: Array<[string, string, number]> = [];
  const snowHours = new Set<string>();
  const snowDates = new Set<string>();
  const cands: Array<{ t: Date; date: string }> = [];
  let reports = 0;
  for (const line of lines.slice(1)) {
    const c = line.split(',');
    const metar = c.slice(iM).join(',').trim();
    if (!metar) continue;
    reports++;
    const body = metar.replace(/^(METAR|SPECI)\s+/, '').replace(/^COR\s+/, '');
    const flags = parseWxGroups(metarWeather(`METAR ${body}`));
    const temp = c[iTmp] === '' ? null : Number(c[iTmp]);
    if (!flags.snow || temp === null || temp > MAX_TEMP) continue;
    const t = new Date(c[iT].replace(' ', 'T') + ':00Z');
    raw.push([t.toISOString(), c[h.indexOf('station')], temp]);
    const date = ukDateOf(t);
    if (date < `${y}-10-01` || date > `${y + 1}-04-30`) continue;
    cands.push({ t, date });
  }
  cands.sort((x, y) => x.t.getTime() - y.t.getTime());
  for (const c of cands) {
    const sustained = cands.some((o) => o !== c && Math.abs(o.t.getTime() - c.t.getTime()) <= SUSTAIN_MS);
    if (!sustained) continue;
    snowHours.add(`${c.date}T${ukTimeOf(c.t).slice(0, 2)}:00`);
    snowDates.add(c.date);
  }
  const first = [...snowHours].sort()[0] ?? null;
  rawAll.push({ season: `${y}`, raw });
  winters.push({ season: `${y}-${String((y + 1) % 100).padStart(2, '0')}`, firstSnow: first, snowDays: snowDates.size, reports });
  console.log(`${y}-${y + 1}: first snow ${first ?? 'none'}, ${snowDates.size} snow days, ${reports} reports`);
}

if (process.env.RAW_OUT) await writeFile(process.env.RAW_OUT, JSON.stringify(rawAll));
await writeFile(
  'config/snow-climatology.json',
  JSON.stringify(
    {
      $comment:
        "First snow of each winter near central London: the first UK-local hour in which Heathrow, London City or Northolt reported sustained falling snow (two reports within an hour) at 1 °C or below, approximating the app's St James's Park rule. Built by pipeline/climatology.ts from the Iowa Environmental Mesonet METAR archive. Used only for the bet odds.",
      stations: STATIONS,
      maxTemperatureC: MAX_TEMP,
      sustainedWithinMinutes: SUSTAIN_MS / 60000,
      seasonStart: '10-01',
      seasonEnd: '04-30',
      builtAt: new Date().toISOString(),
      winters,
    },
    null,
    1,
  ) + '\n',
);
