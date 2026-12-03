// Rendering for the snow bets: the full table (High scores page) and the
// "Upcoming bet dates to watch" panel (title screen).
import {
  BETS, BET_RULE, NO_SNOW_DEADLINE, OUTLOOK_TEXT, evaluateBets, upcomingBets, formatGuess, countdown,
  type BetStatus, type Forecast, type Spotlight,
} from '../lib/bets';
import { winterStatus, longDate } from '../lib/winter';
import type { LatestSnapshot, SummaryDay } from '../lib/types';
import { avatarCanvas } from '../game/avatars';
import { loadJson, el } from './shared';

export interface BetsData {
  statuses: BetStatus[];
  forecast: Forecast | null;
  firstSnowProvisional: boolean;
}

export async function loadBets(days: SummaryDay[], latest: LatestSnapshot | null, today: string): Promise<BetsData> {
  let forecast: Forecast | null = null;
  try {
    forecast = await loadJson<Forecast>('data/forecast.json');
  } catch {
    forecast = null;
  }
  const w = winterStatus(days, latest, today);
  const first = w.snowed && w.date ? { date: w.date, localTime: w.localTime } : null;
  return { statuses: evaluateBets(BETS, first, forecast, today), forecast, firstSnowProvisional: Boolean(w.provisional) };
}

function badge(s: BetStatus): HTMLElement {
  if (s.state === 'won') return el('span', { className: 'bet-badge bet-won' }, 'WINNER');
  if (s.state === 'lost') return el('span', { className: 'bet-badge bet-lost' }, 'OUT');
  if (!s.outlook) return el('span', { className: 'bet-badge' }, '');
  return el('span', { className: `bet-badge bet-${s.outlook}` }, OUTLOOK_TEXT[s.outlook]);
}

function when(s: BetStatus): string {
  if (!s.bet.guess) return `NO SNOW (until ${longDate(NO_SNOW_DEADLINE)})`;
  const d = s.daysAway;
  const rel = d === null ? '' : d === 0 ? ' (today)' : d === 1 ? ' (tomorrow)' : d > 0 ? ` (in ${d} days)` : ` (${-d} days ago)`;
  return `${formatGuess(s.bet.guess)}${rel}`;
}

function countdownSpan(guess: string): HTMLElement {
  const span = document.createElement('span');
  span.dataset.guess = guess;
  return span;
}

function card(s: BetStatus, size: number): HTMLElement {
  return el(
    'li',
    { className: `bet-card bet-state-${s.state}` },
    avatarCanvas(s.bet.id, size, `Pixel-art avatar of ${s.bet.name}`),
    el(
      'div',
      { className: 'bet-body' },
      el('div', { className: 'bet-head' }, el('strong', {}, s.bet.name), ' ', badge(s)),
      el('div', { className: 'bet-when' }, when(s)),
      s.bet.guess && s.state === 'waiting' ? el('div', { className: 'bet-countdown' }, countdownSpan(s.bet.guess)) : '',
      el('div', { className: 'bet-quip' }, s.quip),
      el('div', { className: 'bet-facts small' }, s.facts),
    ),
  );
}

function forecastNote(f: Forecast | null): HTMLElement {
  if (!f) return el('p', { className: 'small' }, 'Forecast unavailable right now, so outlooks are based on how rare snow is in central London.');
  const age = (Date.now() - Date.parse(f.generatedAt)) / 3600000;
  const ageText = age < 1 ? 'less than an hour ago' : `${Math.round(age)} hour${Math.round(age) === 1 ? '' : 's'} ago`;
  return el(
    'p',
    { className: 'small' },
    `Outlook: LIKELY = at least 40% of forecast runs show snow that day; UNLIKELY = 10 to 39%; NOT LOOKING GOOD = under 10%. ` +
      `For Rachel it's the other way round. Forecast updated ${ageText}. ${f.source}. Forecasts are only used for the bets, never for a snow verdict.`,
  );
}

/** Live countdowns to each bet's exact time, updated every 30 seconds. */
let ticking = 0;
function tickCountdowns() {
  const now = new Date();
  document.querySelectorAll<HTMLElement>('[data-guess]').forEach((e) => {
    const c = countdown(e.dataset.guess!, now);
    const sameDay = e.dataset.guess!.slice(0, 10) === new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
    e.textContent = c.past
      ? sameDay ? 'The moment has passed, but the day is still on: come on, snow!' : 'Time passed.'
      : `${sameDay ? 'TODAY! ' : ''}Countdown: ${c.text}`;
  });
  if (!ticking) ticking = window.setInterval(tickCountdowns, 30000);
}

function spotlightBanner(sp: Spotlight | null): HTMLElement | string {
  if (!sp) return '';
  if (sp.mode === 'bet-day') {
    return el('p', { className: 'bet-banner' }, `TODAY IS ${sp.name.toUpperCase()}'S BET DAY! ${sp.caption.split(': ')[1] ?? ''} is the moment. Please snow, please snow, pleeeease.`);
  }
  if (sp.mode === 'window') {
    return el('p', { className: 'bet-window' }, `If it snows right now, ${sp.name} wins. ${sp.name}'s winning window runs until ${sp.until ?? 'the next guess'}.`);
  }
  return el('p', { className: 'bet-banner' }, `${sp.name} wins the snow bet!`);
}

/** Title screen: the next three bet dates, plus Rachel's NO SNOW bet. */
export function renderUpcoming(host: HTMLElement, data: BetsData, today: string, spotlight: Spotlight | null = null) {
  const settled = data.statuses.some((s) => s.state === 'won');
  const list = el('ul', { className: 'bet-list' });
  if (settled) {
    for (const s of data.statuses.filter((x) => x.state === 'won')) list.append(card(s, 96));
    host.replaceChildren(
      spotlightBanner(spotlight),
      el('p', {}, data.firstSnowProvisional ? 'Provisional result (today\'s snow is not yet final):' : 'The bet is settled:'),
      list,
      el('p', { className: 'small' }, el('a', { href: 'scores.html#bets-h' }, 'See every bet')),
    );
    return;
  }
  const next = upcomingBets(data.statuses, today, 3);
  for (const s of next) list.append(card(s, 96));
  const rachel = data.statuses.find((s) => !s.bet.guess);
  if (rachel) list.append(card(rachel, 96));
  host.replaceChildren(
    spotlightBanner(spotlight),
    next.length ? list : el('p', {}, 'No bet dates left to come.'),
    forecastNote(data.forecast),
    el('p', { className: 'small' }, el('a', { href: 'scores.html#bets-h' }, 'See all seven bets and the rules')),
  );
  tickCountdowns();
}

/** High scores page: every bet. */
export function renderBetsTable(host: HTMLElement, data: BetsData) {
  const list = el('ul', { className: 'bet-list' });
  const order = [...data.statuses].sort((a, b) => (a.bet.guess ?? '9999').localeCompare(b.bet.guess ?? '9999'));
  for (const s of order) list.append(card(s, 112));
  host.replaceChildren(el('p', {}, `Rule: ${BET_RULE}`), list, forecastNote(data.forecast));
  tickCountdowns();
}
