// "Who's winning?" chart: each person's probability of winning the snow bet over time.
// SVG line chart, one fixed colour per person (validated palette, dark surface),
// legend chips with avatars and current odds, crosshair tooltip, keyboard stepping,
// and a table view.
import type { OddsHistory } from '../lib/odds';
import { BETS } from '../lib/bets';
import { avatarCanvas } from '../game/avatars';
import { el } from './shared';

/** Fixed per-person colours (reference categorical palette, dark-mode steps). */
export const PERSON_COLOUR: Record<string, string> = {
  div: '#338ced',
  haydn: '#e76624',
  santi: '#00a888',
  david: '#d28e05',
  sophie: '#e24d8b',
  sam: '#0aac23',
  rachel: '#9887ef',
};

const SVG = 'http://www.w3.org/2000/svg';
const C = { grid: '#333c57', text: '#c9d4e0', strong: '#f4f4f4', surface: '#1a1c2c' };

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const fmtTime = (t: number) =>
  new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' });
const fmtDay = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });

export function renderOddsChart(host: HTMLElement, hist: OddsHistory) {
  draw(host, hist);
  let w = host.clientWidth;
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (host.clientWidth !== w) {
        w = host.clientWidth;
        draw(host, hist);
      }
    }, 150);
  });
}

function draw(host: HTMLElement, hist: OddsHistory) {
  host.replaceChildren();
  const pts = hist.points.map((p) => ({ t: Date.parse(p.t), odds: p.odds })).filter((p) => !Number.isNaN(p.t));
  if (!pts.length) {
    host.append(el('p', {}, 'No odds recorded yet.'));
    return;
  }
  const people = BETS.map((b) => b.id).filter((id) => pts.some((p) => id in p.odds));
  const nameOf = (id: string) => BETS.find((b) => b.id === id)?.name ?? id;
  const last = pts[pts.length - 1];

  // Legend chips: avatar, current odds and name, sorted by current odds (colours stay fixed per person).
  const chips = el('ul', { className: 'odds-legend' });
  for (const id of [...people].sort((a, b) => (last.odds[b] ?? 0) - (last.odds[a] ?? 0))) {
    const sw = el('span', { className: 'odds-swatch' });
    sw.style.background = PERSON_COLOUR[id] ?? C.text;
    chips.append(el('li', {}, avatarCanvas(id, 28, `${nameOf(id)}`), sw, el('strong', {}, pct(last.odds[id] ?? 0)), ` ${nameOf(id)}`));
  }

  // Geometry: drawn at the real width so text stays 11px.
  const W = Math.round(Math.max(300, Math.min(900, host.clientWidth || 640)));
  const H = 260;
  const left = 8;
  const right = 40;
  const top = 12;
  const bottom = 28;
  const t0 = pts[0].t;
  const t1 = Math.max(last.t, t0 + 3600000);
  const maxV = Math.max(...pts.flatMap((p) => people.map((id) => p.odds[id] ?? 0)));
  const yMax = Math.min(1, Math.max(0.4, Math.ceil((maxV + 0.02) * 10) / 10));
  const x = (t: number) => left + ((t - t0) / (t1 - t0)) * (W - left - right);
  const y = (v: number) => top + (1 - v / yMax) * (H - top - bottom);

  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-labelledby': 'odds-title odds-desc', tabindex: 0 });
  root.style.display = 'block';
  root.append(
    svg('title', { id: 'odds-title' }, 'Chance of winning the snow bet, over time'),
    svg('desc', { id: 'odds-desc' }, `Latest: ${people.map((id) => `${nameOf(id)} ${pct(last.odds[id] ?? 0)}`).join(', ')}. A table of the same data follows. Use the left and right arrow keys to step through time.`),
  );

  // Grid and y labels on the right (recessive).
  const step = yMax > 0.6 ? 0.2 : 0.1;
  for (let v = 0; v <= yMax + 1e-9; v += step) {
    root.append(svg('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), stroke: C.grid, 'stroke-width': 1, 'stroke-dasharray': v === 0 ? '' : '2 4' }));
    root.append(svg('text', { x: W - right + 6, y: y(v) + 4, fill: C.text, 'font-size': 11 }, pct(v)));
  }
  // X labels: a few dates.
  const days = Math.max(1, Math.round((t1 - t0) / 86400000));
  const every = Math.max(1, Math.ceil(days / Math.max(2, Math.floor((W - left - right) / 70))));
  for (let d = 0; d <= days; d += every) {
    const t = t0 + d * 86400000;
    if (t > t1) break;
    root.append(svg('text', { x: x(t), y: H - 8, fill: C.text, 'font-size': 11, 'text-anchor': d === 0 ? 'start' : 'middle' }, fmtDay(t)));
  }

  // Lines (2px), then end dots with a surface ring.
  for (const id of people) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.odds[id] ?? 0).toFixed(1)}`).join(' ');
    root.append(svg('path', { d, fill: 'none', stroke: PERSON_COLOUR[id] ?? C.text, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  }
  for (const id of people) {
    root.append(svg('circle', { cx: x(last.t), cy: y(last.odds[id] ?? 0), r: 4, fill: PERSON_COLOUR[id] ?? C.text, stroke: C.surface, 'stroke-width': 2 }));
  }

  // Crosshair + tooltip.
  const cross = svg('line', { x1: 0, x2: 0, y1: top, y2: H - bottom, stroke: C.text, 'stroke-width': 1, visibility: 'hidden' });
  root.append(cross);
  const dots = people.map((id) => {
    const c = svg('circle', { r: 4, fill: PERSON_COLOUR[id] ?? C.text, stroke: C.surface, 'stroke-width': 2, visibility: 'hidden' });
    root.append(c);
    return c;
  });
  const wrap = el('div', { className: 'odds-chart' });
  const tip = el('div', { className: 'odds-tip' });
  tip.hidden = true;
  const show = (i: number) => {
    const p = pts[i];
    cross.setAttribute('x1', String(x(p.t)));
    cross.setAttribute('x2', String(x(p.t)));
    cross.setAttribute('visibility', 'visible');
    people.forEach((id, k) => {
      dots[k].setAttribute('cx', String(x(p.t)));
      dots[k].setAttribute('cy', String(y(p.odds[id] ?? 0)));
      dots[k].setAttribute('visibility', 'visible');
    });
    const rows = [...people].sort((a, b) => (p.odds[b] ?? 0) - (p.odds[a] ?? 0)).map((id) => {
      const sw = el('span', { className: 'odds-swatch' });
      sw.style.background = PERSON_COLOUR[id] ?? C.text;
      return el('div', {}, sw, `${nameOf(id)} `, el('strong', {}, pct(p.odds[id] ?? 0)));
    });
    tip.replaceChildren(el('div', { className: 'small' }, fmtTime(p.t)), ...rows);
    tip.hidden = false;
    const px = (x(p.t) / W) * 100;
    tip.style.left = px > 60 ? '' : `${px + 2}%`;
    tip.style.right = px > 60 ? `${100 - px + 2}%` : '';
  };
  const hide = () => {
    cross.setAttribute('visibility', 'hidden');
    dots.forEach((d) => d.setAttribute('visibility', 'hidden'));
    tip.hidden = true;
  };
  const nearest = (clientX: number) => {
    const r = root.getBoundingClientRect();
    const t = t0 + ((clientX - r.left - left) / (W - left - right)) * (t1 - t0);
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.t - t) < Math.abs(pts[best].t - t)) best = i;
    });
    return best;
  };
  let cur = pts.length - 1;
  root.addEventListener('pointermove', (e) => show((cur = nearest((e as PointerEvent).clientX))));
  root.addEventListener('pointerdown', (e) => show((cur = nearest((e as PointerEvent).clientX))));
  root.addEventListener('pointerleave', hide);
  root.addEventListener('focus', () => show(cur));
  root.addEventListener('blur', hide);
  root.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      cur = Math.max(0, Math.min(pts.length - 1, cur + (k === 'ArrowLeft' ? -1 : 1)));
      show(cur);
    }
  });
  wrap.append(root, tip);

  // Table view: the last reading of each day.
  const byDay = new Map<string, (typeof pts)[number]>();
  for (const p of pts) byDay.set(fmtDay(p.t), p);
  const table = el('table', {});
  table.append(el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Date'), ...people.map((id) => el('th', { scope: 'col' }, nameOf(id))))));
  const tb = el('tbody', {});
  for (const [day, p] of [...byDay.entries()].reverse()) {
    tb.append(el('tr', {}, el('td', {}, day), ...people.map((id) => el('td', {}, pct(p.odds[id] ?? 0)))));
  }
  table.append(tb);
  const scroll = el('div', { className: 'table-scroll' }, table);
  const details = el('details', {}, el('summary', {}, 'Show the odds as a table'), scroll);

  const age = (Date.now() - last.t) / 3600000;
  const note = el(
    'p',
    { className: 'small' },
    `How this is worked out: with nearest guess wins, each person wins if the first snow of the winter falls in their window (halfway between their guess and the neighbouring guesses); Rachel wins if there is none by 30 April. ` +
      `For the next ~15 days the chance of snow each day comes from the ensemble forecasts; after that, from when the first snow arrived in each of the last 30 winters at London's airports (3 of them had none). ` +
      `Updated ${age < 1 ? 'less than an hour' : `${Math.round(age)} hour${Math.round(age) === 1 ? '' : 's'}`} ago.`,
  );

  host.append(chips, wrap, note, details);
}
