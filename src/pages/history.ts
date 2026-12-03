// History log: the last N finalised days as two small SVG charts that share a date
// axis (temperature range, and rainfall: two measures, so two charts, never a dual
// axis), a verdict row, a hover/focus tooltip and a table for screen readers.
import type { SummaryDay, Verdict } from '../lib/types';
import { addDays } from '../lib/ukTime';

const SVG = 'http://www.w3.org/2000/svg';
const C = {
  temp: '#73eff7', // single series: identity via the chart title, no legend needed
  rain: '#8fb8ff',
  grid: '#333c57',
  axis: '#566c86',
  text: '#c9d4e0',
  strong: '#f4f4f4',
  freeze: '#ffcd75',
  surface: '#1a1c2c',
};

const VERDICT_MARK: Record<Verdict, { sym: string; label: string }> = {
  SNOW: { sym: '❄', label: 'Snow' },
  SLEET: { sym: 'S', label: 'Sleet' },
  UNCONFIRMED: { sym: '?', label: 'Unconfirmed' },
  NO_SNOW: { sym: '–', label: 'No snow' },
  NO_DATA: { sym: '×', label: 'No data' },
};

const SOURCE_TEXT: Record<string, string> = {
  datahub: 'Met Office DataHub',
  aws: 'Met Office AWS archive',
  'synop-archive': 'St James\'s Park SYNOP reports (Ogimet archive)',
};

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

const WEEKDAY = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const dayLabel = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  return { wd: WEEKDAY[d.getUTCDay()], dom: String(d.getUTCDate()) };
};
const fmt = (n: number | null | undefined, unit: string) => (n === null || n === undefined ? 'n/a' : `${n.toFixed(1)}${unit}`);

/** The last `n` calendar days up to and including `lastDate`, with gaps as null. */
export function lastNDays(days: SummaryDay[], lastDate: string, n: number): Array<{ date: string; day: SummaryDay | null }> {
  const by = new Map(days.map((d) => [d.date, d]));
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(lastDate, i - (n - 1));
    return { date, day: by.get(date) ?? null };
  });
}

function niceRange(min: number, max: number, step: number): [number, number] {
  return [Math.floor(min / step) * step, Math.ceil(max / step) * step];
}

/** Draws the history log and redraws it at the new width when the window resizes. */
export function renderHistory(host: HTMLElement, days: SummaryDay[], n = 14) {
  draw(host, days, n);
  let lastWidth = host.clientWidth;
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (host.clientWidth !== lastWidth) {
        lastWidth = host.clientWidth;
        draw(host, days, n);
      }
    }, 150);
  });
}

function draw(host: HTMLElement, days: SummaryDay[], n: number) {
  host.replaceChildren();
  if (!days.length) {
    host.append(Object.assign(document.createElement('p'), { textContent: 'No finalised days yet.' }));
    return;
  }
  const last = days[days.length - 1].date;
  const cols = lastNDays(days, last, n);

  // Drawn at the real width (no scaling), so text stays 11px on phones.
  const W = Math.round(Math.max(300, Math.min(720, host.clientWidth || 640)));
  const left = 36;
  const right = 8;
  const slot = (W - left - right) / n;
  const barW = Math.min(18, slot * 0.55);
  const x = (i: number) => left + slot * i + slot / 2;

  // --- temperature panel geometry
  const temps = cols.flatMap((c) => [c.day?.minTemperatureC, c.day?.maxTemperatureC]).filter((t): t is number => typeof t === 'number');
  const [tLo, tHi] = niceRange(Math.min(0, ...temps), Math.max(5, ...temps), 5);
  const T_TOP = 28;
  const T_H = 150;
  const ty = (t: number) => T_TOP + T_H - ((t - tLo) / (tHi - tLo)) * T_H;

  // --- rain panel geometry
  const rains = cols.map((c) => c.day?.totalPrecipMm).filter((r): r is number => typeof r === 'number');
  const [, rHi] = niceRange(0, Math.max(5, ...rains), 5);
  const R_TOP = T_TOP + T_H + 46;
  const R_H = 90;
  const ry = (r: number) => R_TOP + R_H - (r / rHi) * R_H;

  const V_Y = R_TOP + R_H + 18; // date labels
  const H = V_Y + 44;

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-labelledby': 'hist-title hist-desc' });
  root.style.display = 'block';
  const counts = cols.reduce<Record<string, number>>((a, c) => {
    const v = c.day?.verdict ?? 'NO_DATA';
    a[v] = (a[v] ?? 0) + 1;
    return a;
  }, {});
  root.append(
    svg('title', { id: 'hist-title' }, `St James's Park, last ${n} days to ${last}`),
    svg('desc', { id: 'hist-desc' }, `Daily temperature range and rainfall. Verdicts: ${Object.entries(counts).map(([k, v]) => `${v} ${VERDICT_MARK[k as Verdict].label.toLowerCase()}`).join(', ')}. A table of the same data follows.`),
  );

  const panelTitle = (y: number, text: string) => root.append(svg('text', { x: left, y, fill: C.strong, 'font-size': 13, 'font-weight': 700 }, text));
  const yAxis = (ticks: number[], yf: (v: number) => number, unit: string) => {
    for (const v of ticks) {
      root.append(svg('line', { x1: left, x2: W - right, y1: yf(v), y2: yf(v), stroke: C.grid, 'stroke-width': 1 }));
      root.append(svg('text', { x: left - 6, y: yf(v) + 4, fill: C.text, 'font-size': 11, 'text-anchor': 'end' }, `${v}${unit}`));
    }
  };

  // Temperature panel
  panelTitle(16, 'Temperature range (°C)');
  const tTicks: number[] = [];
  for (let v = tLo; v <= tHi; v += 5) tTicks.push(v);
  yAxis(tTicks, ty, '°');
  // 0 °C reference: the line that matters for snow
  {
    root.append(svg('line', { x1: left, x2: W - right, y1: ty(0), y2: ty(0), stroke: C.freeze, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
    root.append(svg('text', { x: W - right, y: ty(0) - 4, fill: C.freeze, 'font-size': 11, 'text-anchor': 'end' }, 'freezing'));
  }
  cols.forEach((c, i) => {
    const d = c.day;
    if (!d || d.minTemperatureC === null || d.maxTemperatureC === null) return;
    const y1 = ty(d.maxTemperatureC);
    const y2 = ty(d.minTemperatureC);
    root.append(svg('rect', { x: x(i) - barW / 2, y: y1, width: barW, height: Math.max(2, y2 - y1), rx: 4, fill: C.temp }));
  });

  // Rain panel
  panelTitle(R_TOP - 14, 'Rainfall (mm)');
  const rTicks: number[] = [];
  for (let v = 0; v <= rHi; v += rHi > 20 ? 10 : 5) rTicks.push(v);
  yAxis(rTicks, ry, '');
  cols.forEach((c, i) => {
    const r = c.day?.totalPrecipMm;
    if (typeof r !== 'number' || r <= 0) return;
    const top = ry(r);
    const h = R_TOP + R_H - top;
    // 4px rounded data-end, square at the baseline
    root.append(svg('path', {
      d: `M${x(i) - barW / 2},${R_TOP + R_H} V${top + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, barW / 2)},-${Math.min(4, h)} H${x(i) + barW / 2 - Math.min(4, barW / 2)} q${Math.min(4, barW / 2)},0 ${Math.min(4, barW / 2)},${Math.min(4, h)} V${R_TOP + R_H} Z`,
      fill: C.rain,
    }));
  });

  // Date labels and verdict marks
  cols.forEach((c, i) => {
    const { wd, dom } = dayLabel(c.date);
    root.append(svg('text', { x: x(i), y: V_Y, fill: C.text, 'font-size': 11, 'text-anchor': 'middle' }, wd));
    root.append(svg('text', { x: x(i), y: V_Y + 13, fill: C.text, 'font-size': 11, 'text-anchor': 'middle' }, dom));
    const v = c.day?.verdict ?? 'NO_DATA';
    root.append(svg('text', { x: x(i), y: V_Y + 30, fill: v === 'SNOW' ? C.temp : C.strong, 'font-size': 13, 'font-weight': 700, 'text-anchor': 'middle' }, VERDICT_MARK[v].sym));
  });

  // Hover / focus layer: one hit column per day, wider than the marks.
  const wrap = document.createElement('div');
  wrap.className = 'history-chart';
  // Details line under the chart (never covers the bars; works for taps on phones).
  const tip = document.createElement('div');
  tip.className = 'history-tip';
  tip.setAttribute('aria-live', 'polite');
  const idle = 'Hover over, tap or tab to a day to see its details.';
  tip.textContent = idle;
  const highlight = svg('rect', { x: 0, y: T_TOP - 4, width: slot, height: V_Y + 36 - T_TOP, fill: '#ffffff', 'fill-opacity': 0.06, visibility: 'hidden' });
  root.append(highlight);
  cols.forEach((c, i) => {
    const d = c.day;
    const lines = d
      ? [
          `${c.date}: ${VERDICT_MARK[d.verdict].label}`,
          `Temperature ${fmt(d.minTemperatureC, '°C')} to ${fmt(d.maxTemperatureC, '°C')}`,
          `Rainfall ${fmt(d.totalPrecipMm, ' mm')}`,
          `Data: ${(d.sources ?? []).map((s) => SOURCE_TEXT[s] ?? s).join(' + ') || 'none'}`,
        ]
      : [`${c.date}: no record`];
    const hit = svg('rect', { x: left + slot * i, y: T_TOP - 4, width: slot, height: V_Y + 36 - T_TOP, fill: 'transparent', tabindex: 0, 'aria-label': lines.join('. ') });
    hit.style.cursor = d ? 'pointer' : 'default';
    const show = () => {
      highlight.setAttribute('x', String(left + slot * i));
      highlight.setAttribute('visibility', 'visible');
      tip.replaceChildren(...lines.map((l, k) => Object.assign(document.createElement(k ? 'div' : 'strong'), { textContent: l })));
    };
    const hide = () => {
      highlight.setAttribute('visibility', 'hidden');
      tip.textContent = idle;
    };
    hit.addEventListener('mouseenter', show);
    hit.addEventListener('focus', show);
    hit.addEventListener('mouseleave', hide);
    hit.addEventListener('blur', hide);
    if (d) {
      const go = () => location.assign(`archive.html?date=${c.date}`);
      // Mouse/keyboard: click opens the day. Touch: first tap shows details, second opens.
      let armed = false;
      hit.addEventListener('pointerdown', (e) => {
        if ((e as PointerEvent).pointerType === 'touch' && !armed) {
          e.preventDefault();
          show();
          armed = true;
          setTimeout(() => (armed = false), 4000);
        } else go();
      });
      hit.addEventListener('keydown', (e) => {
        if ((e as KeyboardEvent).key === 'Enter') go();
      });
    }
    root.append(hit);
  });
  wrap.append(root, tip);

  // Key for the verdict row
  const key = document.createElement('p');
  key.className = 'small';
  key.textContent = `Verdict row: ${Object.values(VERDICT_MARK).map((m) => `${m.sym} ${m.label.toLowerCase()}`).join(' · ')}. Click a day (or tap it twice) to open it in Level select.`;

  // Table view (same data)
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Show the same data as a table';
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th scope="col">Date</th><th scope="col">Verdict</th><th scope="col">Min</th><th scope="col">Max</th><th scope="col">Rainfall</th><th scope="col">Data</th></tr></thead>';
  const tb = document.createElement('tbody');
  for (const c of [...cols].reverse()) {
    const tr = document.createElement('tr');
    const d = c.day;
    const cells = [
      c.date,
      d ? VERDICT_MARK[d.verdict].label : 'No record',
      fmt(d?.minTemperatureC, '°C'),
      fmt(d?.maxTemperatureC, '°C'),
      fmt(d?.totalPrecipMm, ' mm'),
      d ? (d.sources ?? []).map((s) => SOURCE_TEXT[s] ?? s).join(' + ') || 'none' : '',
    ];
    cells.forEach((t, k) => {
      const td = document.createElement('td');
      if (k === 0 && d) td.append(Object.assign(document.createElement('a'), { href: `archive.html?date=${c.date}`, textContent: t }));
      else td.textContent = t;
      tr.append(td);
    });
    tb.append(tr);
  }
  table.append(tb);
  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';
  scroll.append(table);
  details.append(summary, scroll);

  host.append(wrap, key, details);
}
