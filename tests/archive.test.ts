import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSynop, decodeRRR, synopToHourly, parseIemCsv } from '../pipeline/archive';
import { mergeHourly } from '../pipeline/build';
import { obs } from './helpers';

const FIX = join(__dirname, 'fixtures/archive');

describe('SYNOP archive (real St James\'s Park reports from Ogimet, 18 Nov 2026)', () => {
  it('decodes temperature and 1-hour precipitation', () => {
    expect(parseSynop('AAXX 1800/ 03770 06/// ///// 10091 20071 60001 333 60005==')).toEqual({ temperatureC: 9.1, precip1hMm: 0 });
    expect(parseSynop('AAXX 1800/ 03770 06/// ///// 11012 21020 333 69915==')).toEqual({ temperatureC: -1.2, precip1hMm: 0.1 });
    expect(decodeRRR('990')).toBe(0);
    expect(decodeRRR('995')).toBe(0.5);
    expect(decodeRRR('003')).toBe(3);
  });

  it('builds hourly records keyed by the hour they start, and checks the station', () => {
    const lines = readFileSync(join(FIX, 'ogimet-03770-2026-11-18.txt'), 'utf8').split('\n').filter(Boolean);
    const hourly = synopToHourly(lines);
    expect(hourly[0]).toMatchObject({ time: '2026-11-18T00:00:00Z', temperatureC: 9.1, weatherCode: null, sources: ['synop-archive'] });
    expect(hourly.length).toBeGreaterThan(40);
    expect(synopToHourly(lines.map((l) => l.replace(/03770/g, '03772')))).toHaveLength(0);
  });

  it('archive hours only fill gaps in live data', () => {
    const live = [obs('2026-11-18T00:00:00Z', { temperatureC: 5, sources: ['aws'] })];
    const arch = [obs('2026-11-18T00:00:00Z', { temperatureC: 9, sources: ['synop-archive'] }), obs('2026-11-18T01:00:00Z', { temperatureC: 9, sources: ['synop-archive'] })];
    const m = mergeHourly([], live, arch);
    expect(m.map((h) => [h.time.slice(11, 13), h.temperatureC, h.sources[0]])).toEqual([['00', 5, 'aws'], ['01', 9, 'synop-archive']]);
  });
});

describe('METAR archive (real IEM data, 18 Nov 2026)', () => {
  it('parses London City, Heathrow and Northolt reports', () => {
    const { reports, raw } = parseIemCsv(readFileSync(join(FIX, 'iem-london-2026-11-18.csv'), 'utf8'));
    expect(new Set(reports.map((r) => r.stationId))).toEqual(new Set(['london-city', 'heathrow', 'northolt']));
    expect(reports[0].time).toBe('2026-11-18T00:20:00Z');
    expect(reports.every((r) => r.wx !== undefined)).toBe(true);
    expect(raw.every((m) => m.rawOb.startsWith('METAR EGLC'))).toBe(true);
  });

  it('ignores rows whose report is for a different airport', () => {
    const csv = 'station,valid,metar\nEGLC,2026-11-18 00:20,EGLL 180020Z AUTO 24013KT 9999 -SN 01/00 Q0982\n';
    expect(parseIemCsv(csv).reports).toHaveLength(0);
  });
});
