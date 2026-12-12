// The snow bets: who guessed when the first snow of the winter would fall.
// Pure functions only. The forecast numbers come from data/forecast.json, which the
// pipeline builds from ensemble forecasts (see pipeline/forecast.ts). Forecasts are
// used ONLY for the bets' outlook, never for a snow verdict.
import betsConfig from '../../config/bets.json';
import { ukMidnightUtc, addDays, daysBetween } from './ukTime';

export interface Bet {
  id: string;
  name: string;
  /** UK local date-time "YYYY-MM-DDTHH:MM", or null for the NO SNOW bet. */
  guess: string | null;
}

export interface ForecastDay {
  /** UK date */
  date: string;
  /** Model runs (ensemble members) covering this day. */
  runs: number;
  /** Runs with at least snowThresholdCm of snowfall during the day. */
  snowRuns: number;
  /** Mean of the members' daily minimum temperature, °C. */
  tMin: number | null;
  /** Mean of the members' daily maximum temperature, °C. */
  tMax: number | null;
}

export interface Forecast {
  schema: 1;
  generatedAt: string;
  source: string;
  location: { latitude: number; longitude: number };
  snowThresholdCm: number;
  days: ForecastDay[];
}

export type Outlook = 'likely' | 'unlikely' | 'not-looking-good';
export type BetState = 'waiting' | 'passed' | 'won' | 'lost';

export interface BetStatus {
  bet: Bet;
  state: BetState;
  outlook: Outlook | null;
  /** Factual summary built from the data. */
  facts: string;
  /** The comedic line. */
  quip: string;
  /** Days from today to the guess (negative once passed). */
  daysAway: number | null;
  /** Snow probability (0-1) on the exact day, if forecast-based. */
  probability: number | null;
  /** Chance of winning the bet (0-1), from the odds model. */
  winChance?: number | null;
  /** Badge tier, from the chance of winning. */
  tier?: Tier | null;
}

export type Tier = 'favourite' | 'contention' | 'long-shot';
export const TIER_TEXT: Record<Tier, string> = { favourite: 'FAVOURITE', contention: 'IN CONTENTION', 'long-shot': 'LONG SHOT' };
/** Below this chance of winning (and not the favourite) a bet is a long shot. */
export const CONTENTION_AT = 0.1;

/**
 * Badge each live bet by its chance of WINNING (not snow on the exact day):
 * the highest is the FAVOURITE, 10% or more is IN CONTENTION, under 10% a LONG SHOT.
 * The joke follows the tier so it agrees with the badge.
 */
export function applyWinOdds(statuses: BetStatus[], odds: Record<string, number> | null): BetStatus[] {
  if (!odds) return statuses;
  const live = statuses.filter((s) => s.state === 'waiting' || s.state === 'passed');
  const best = Math.max(...live.map((s) => odds[s.bet.id] ?? 0));
  return statuses.map((s) => {
    if (s.state !== 'waiting' && s.state !== 'passed') return s;
    const p = odds[s.bet.id] ?? 0;
    const tier: Tier = p === best && p > 0 ? 'favourite' : p >= CONTENTION_AT ? 'contention' : 'long-shot';
    const key: Outlook = tier === 'favourite' ? 'likely' : tier === 'contention' ? 'unlikely' : 'not-looking-good';
    return { ...s, winChance: p, tier, quip: s.state === 'passed' ? s.quip : quip(s.bet.id, key) };
  });
}

export const BETS: Bet[] = betsConfig.bets;
export const BET_RULE: string = betsConfig.rule;
export const NO_SNOW_DEADLINE: string = betsConfig.noSnowDeadline;

export const LIKELY_AT = 0.4;
export const UNLIKELY_AT = 0.1;

export function outlookFor(p: number): Outlook {
  return p >= LIKELY_AT ? 'likely' : p >= UNLIKELY_AT ? 'unlikely' : 'not-looking-good';
}

export const OUTLOOK_TEXT: Record<Outlook, string> = {
  likely: 'LIKELY',
  unlikely: 'UNLIKELY',
  'not-looking-good': 'NOT LOOKING GOOD',
};

/** UTC instant of a UK local "YYYY-MM-DDTHH:MM". */
export function guessInstant(guess: string): Date {
  const [d, hm] = guess.split('T');
  const [h, m] = hm.split(':').map(Number);
  return new Date(ukMidnightUtc(d).getTime() + (h * 60 + m) * 60000);
}

// Gentle, affectionate jokes, one per person per outlook. The numbers are added separately.
const QUIPS: Record<string, Record<Outlook | 'passed' | 'won' | 'lost', string>> = {
  div: {
    likely: 'Div has the camera rolling: "Here, at last, the snow returns to its natural habitat."',
    unlikely: "Div is filming the sky for a nature documentary. So far it's mostly a documentary about drizzle.",
    'not-looking-good': "Div could forge a snowflake out of iron faster than this forecast will produce one.",
    passed: "Div's date came and went. The footage is all pigeons.",
    won: 'DIV WINS. A triumph of the natural world, directed and produced by Div.',
    lost: 'Div is out. That one ends up on the cutting-room floor.',
  },
  haydn: {
    likely: 'Haydn says snow is just rain that has achieved enlightenment. The models agree, for once.',
    unlikely: "Haydn has a theory that snow is regulated by the Bank of England. The forecast is unregulated and unconvinced.",
    'not-looking-good': "Haydn is talking a lot of nonsense about this one. Lovable nonsense, but nonsense.",
    passed: "Haydn's date passed. He's already writing a song about it.",
    won: 'HAYDN WINS. The nonsense was right all along.',
    lost: 'Haydn is out, but has a 40-minute philosophical explanation of why that is fine.',
  },
  santi: {
    likely: 'Santi is lighting the barbecue anyway. Snowy asado: the dream.',
    unlikely: "Santi's odds are like Argentina without Messi: possible, but nobody's betting the Malbec on it.",
    'not-looking-good': "Not looking good, Santi. Even the dog knows it's going to be drizzle.",
    passed: "Santi's date passed. He has poured a Malbec and conceded, graciously, like the Falklands.",
    won: 'SANTI WINS. ¡Vamos! Asado and Malbec for everyone.',
    lost: 'Santi is out. The dog is still proud of him.',
  },
  david: {
    likely: 'David is waxing the skis and checking the wind turbines. Powder day incoming?',
    unlikely: "David has the guitar out for a sad song about the forecast's lack of snow.",
    'not-looking-good': "A 3am snow call, a mild forecast: David may as well go for a ride across Dartmoor.",
    passed: "David's 3am slot came and went. He was out on the bike anyway.",
    won: 'DAVID WINS. Skis on, guitar out, kudos accepted.',
    lost: 'David is out. Back on the road bike.',
  },
  sophie: {
    likely: "Sophie is dressed for a winter gala and, for once, the weather might match the outfit.",
    unlikely: "Sophie is asking the forecast how it feels about snow. It's being very guarded.",
    'not-looking-good': 'Sophie has seen this pattern before: big promises, then it flags and falls asleep early. Takes one to know one.',
    passed: "Sophie's date passed. She's being very glamorous about it.",
    won: 'SOPHIE WINS. The only true Londoner calls London weather. Naturally.',
    lost: 'Sophie is out, and has gone for a little nap.',
  },
  sam: {
    likely: 'Sam is covering the allotment leeks and saying, deadpan, "Great. Snow."',
    unlikely: "Sam's machine learning model says unlikely. Sam says it's overfitting to the drizzle.",
    'not-looking-good': "Not looking good. Sam is responding with a sad synth solo and a very dry remark.",
    passed: "Sam's date passed. Toon fans are used to disappointment.",
    won: 'SAM WINS. Howay! Leeks all round.',
    lost: 'Sam is out. "Great," he says. "Really great."',
  },
  rachel: {
    likely: 'Rachel is enjoying a pastry after a cold-water swim. No snow in sight. Perfect.',
    unlikely: "Rachel's diagnosis: a cold snap on the horizon. Monitoring closely, with a pastry.",
    'not-looking-good': 'Rachel has spotted snow in the forecast. Prescribing herself an emergency pastry.',
    passed: '',
    won: "RACHEL WINS. No snow all winter: Doctor's orders.",
    lost: 'Rachel is out. It snowed. She has gone for a very cold swim about it.',
  },
};

const GENERIC = QUIPS.sophie;

function quip(id: string, key: Outlook | 'passed' | 'won' | 'lost'): string {
  return (QUIPS[id] ?? GENERIC)[key];
}

const pct = (p: number) => `${Math.round(p * 100)}%`;
const shortDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export interface FirstSnow {
  date: string;
  localTime?: string | null;
}

export function evaluateBets(
  bets: Bet[],
  firstSnow: FirstSnow | null,
  forecast: Forecast | null,
  today: string,
  deadline: string = NO_SNOW_DEADLINE,
): BetStatus[] {
  const fc = new Map((forecast?.days ?? []).map((d) => [d.date, d]));
  const horizon = forecast?.days.length ? forecast.days[forecast.days.length - 1].date : null;

  // Settled: there has been snow this winter, or the NO SNOW deadline has passed.
  if (firstSnow) {
    const time = firstSnow.localTime && firstSnow.localTime !== '24:00' ? firstSnow.localTime : '00:00';
    const snowAt = guessInstant(`${firstSnow.date}T${time}`).getTime();
    const dated = bets.filter((b) => b.guess);
    const gaps = new Map(dated.map((b) => [b.id, Math.abs(guessInstant(b.guess!).getTime() - snowAt) / 3600000]));
    const best = Math.min(...gaps.values());
    return bets.map((bet) => {
      if (!bet.guess) {
        return { bet, state: 'lost', outlook: null, facts: `It snowed on ${firstSnow.date}.`, quip: quip(bet.id, 'lost'), daysAway: null, probability: null };
      }
      const gap = gaps.get(bet.id)!;
      const won = gap === best;
      const facts = gap < 48 ? `Missed by ${Math.round(gap)} hours.` : `Missed by ${Math.round(gap / 24)} days.`;
      return {
        bet,
        state: won ? 'won' : 'lost',
        outlook: null,
        facts: won ? `Closest guess: ${gap < 1 ? 'spot on' : facts.replace('Missed by', 'off by')}` : facts,
        quip: quip(bet.id, won ? 'won' : 'lost'),
        daysAway: daysBetween(today, bet.guess.slice(0, 10)),
        probability: null,
      };
    });
  }
  if (today > deadline) {
    return bets.map((bet) => ({
      bet,
      state: bet.guess ? 'lost' : 'won',
      outlook: null,
      facts: bet.guess ? 'No snow fell all winter.' : `No snow by ${deadline}.`,
      quip: quip(bet.id, bet.guess ? 'lost' : 'won'),
      daysAway: null,
      probability: null,
    }));
  }

  return bets.map((bet): BetStatus => {
    if (!bet.guess) {
      // NO SNOW: good news for Rachel is a snow-free forecast.
      const upcoming = (forecast?.days ?? []).filter((d) => d.date >= today && d.runs > 0);
      if (!upcoming.length) {
        return { bet, state: 'waiting', outlook: 'unlikely', facts: 'No forecast available right now.', quip: quip(bet.id, 'unlikely'), daysAway: null, probability: null };
      }
      const worst = upcoming.reduce((a, d) => (d.snowRuns / d.runs > a.snowRuns / a.runs ? d : a));
      const p = worst.snowRuns / worst.runs;
      const outlook: Outlook = p < UNLIKELY_AT ? 'likely' : p < LIKELY_AT ? 'unlikely' : 'not-looking-good';
      const facts =
        worst.snowRuns === 0
          ? `None of the forecast runs show snow in the next ${upcoming.length} days.`
          : `Highest snow chance in the next ${upcoming.length} days: ${pct(p)} on ${shortDate(worst.date)} (${worst.snowRuns} of ${worst.runs} runs).`;
      return { bet, state: 'waiting', outlook, facts, quip: quip(bet.id, outlook), daysAway: daysBetween(today, deadline), probability: p };
    }

    const date = bet.guess.slice(0, 10);
    const daysAway = daysBetween(today, date);
    if (date < today) {
      return {
        bet,
        state: 'passed',
        outlook: 'not-looking-good',
        facts: 'The date passed without snow. Still in with a shout if the first snow lands close to it.',
        quip: quip(bet.id, 'passed'),
        daysAway,
        probability: null,
      };
    }
    const day = fc.get(date);
    if (day && day.runs > 0) {
      const p = day.snowRuns / day.runs;
      const outlook = outlookFor(p);
      const temps = day.tMin !== null && day.tMax !== null ? ` Forecast ${Math.round(day.tMin)}°C to ${Math.round(day.tMax)}°C.` : '';
      return {
        bet,
        state: 'waiting',
        outlook,
        facts: `Snow on the exact day: ${pct(p)} (${day.snowRuns} of ${day.runs} forecast runs show some).${temps}`,
        quip: quip(bet.id, outlook),
        daysAway,
        probability: p,
      };
    }
    return {
      bet,
      state: 'waiting',
      outlook: 'unlikely',
      facts: `Snow on the exact day: beyond the forecast${horizon ? `, which currently runs to ${shortDate(horizon)}` : ''}.`,
      quip: quip(bet.id, 'unlikely'),
      daysAway,
      probability: null,
    };
  });
}

/** Dated bets still to come, soonest first. */
export function upcomingBets(statuses: BetStatus[], today: string, n = 3): BetStatus[] {
  return statuses
    .filter((s) => s.bet.guess && s.bet.guess.slice(0, 10) >= today && s.state === 'waiting')
    .sort((a, b) => a.bet.guess!.localeCompare(b.bet.guess!))
    .slice(0, n);
}

export function formatGuess(guess: string | null): string {
  if (!guess) return 'NO SNOW all winter';
  const [d, t] = guess.split('T');
  const dt = new Date(`${d}T12:00:00Z`);
  const day = dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${day}, ${t}`;
}

export { addDays };

// ---------------------------------------------------------------- winning windows & spotlight

export interface WinningWindow {
  bet: Bet;
  /** Start of the window (null = from the start of the season). */
  from: Date | null;
  /** End of the window (exclusive). */
  to: Date;
}

/**
 * With "nearest guess wins", each dated bet wins if the first snow falls between the
 * midpoints to its neighbours' guesses. The last window runs to the NO SNOW deadline.
 */
export function winningWindows(bets: Bet[], deadline: string = NO_SNOW_DEADLINE): WinningWindow[] {
  const dated = bets.filter((b) => b.guess).sort((a, b) => a.guess!.localeCompare(b.guess!));
  const t = dated.map((b) => guessInstant(b.guess!).getTime());
  const end = ukMidnightUtc(addDays(deadline, 1));
  return dated.map((bet, i) => ({
    bet,
    from: i === 0 ? null : new Date((t[i - 1] + t[i]) / 2),
    to: i === dated.length - 1 ? end : new Date((t[i] + t[i + 1]) / 2),
  }));
}

export type SpotlightMode = 'bet-day' | 'window' | 'winner';

export interface Spotlight {
  id: string;
  name: string;
  mode: SpotlightMode;
  /** Short caption under the avatar. */
  caption: string;
  /** Lines the avatar says, in rotation. */
  lines: string[];
  /** For 'window': when the winning window ends, e.g. "19 Dec, 07:00". */
  until?: string;
}

const BET_DAY_LINES: Record<string, string> = {
  div: "CAMERA'S ROLLING. SNOW, THIS IS YOUR CUE!",
  haydn: 'SNOW IS JUST RAIN THAT BELIEVES IN ITSELF. BELIEVE!',
  santi: "SNOW AND THE MALBEC'S ON ME",
  david: 'I SET A 3AM ALARM FOR THIS. SKIS ARE WAXED.',
  sophie: "I'VE STAYED AWAKE FOR THIS. MOSTLY.",
  sam: "IT'S MY DAY. I'M AS EXCITED AS I GET. (VERY MILDLY.)",
};
const WINDOW_LINES: Record<string, string> = {
  div: 'SNOW NOW: BEST NATURE FOOTAGE EVER',
  haydn: 'PHILOSOPHICALLY, IT IS ALREADY SNOWING',
  santi: 'ANY FLAKE NOW AND IT IS ASADO TIME',
  david: 'A FLAKE NOW AND I GO SKIING',
  sophie: 'SNOW NOW, DARLING. I HAVE THE OUTFIT.',
  sam: 'SNOW NOW AND I WIN. GREAT.',
};
const WIN_LINES: Record<string, string> = {
  div: "THAT'S A WRAP: I WIN!",
  haydn: 'THE NONSENSE WAS RIGHT!',
  santi: 'VAMOS! ASADO FOR EVERYONE',
  david: 'KUDOS ACCEPTED. TO THE SLOPES!',
  sophie: 'NAP FIRST, THEN THE AFTER-PARTY',
  sam: 'I WON. HOWAY.',
  rachel: "NOT ONE FLAKE. DOCTOR'S ORDERS.",
};

const shortWhen = (d: Date) => {
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }).toUpperCase();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' });
  return `${day} ${time}`;
};

/**
 * Who appears large on the game screen:
 *  - after the bet is settled: the winner, celebrating;
 *  - on a bet's own UK date: that person, praying for snow;
 *  - otherwise: whoever would win if the first snow fell right now.
 */
export function spotlightFor(statuses: BetStatus[], now: Date, today: string, bets: Bet[] = BETS): Spotlight | null {
  const winner = statuses.find((s) => s.state === 'won');
  if (winner) {
    return {
      id: winner.bet.id,
      name: winner.bet.name,
      mode: 'winner',
      caption: `${winner.bet.name.toUpperCase()}: WINNER!`,
      lines: ['I WON THE SNOW BET!', WIN_LINES[winner.bet.id] ?? 'CALLED IT!'],
    };
  }
  if (statuses.some((s) => s.state === 'lost')) return null;
  const onDay = bets.find((b) => b.guess && b.guess.slice(0, 10) === today);
  if (onDay) {
    const time = onDay.guess!.slice(11, 16);
    return {
      id: onDay.id,
      name: onDay.name,
      mode: 'bet-day',
      caption: `${onDay.name.toUpperCase()}'S BET DAY: ${time}`,
      lines: ['PLEASE SNOW, PLEASE SNOW, PLEEEEASE!', `IT'S MY DAY! ${time} IS THE MOMENT`, BET_DAY_LINES[onDay.id] ?? 'SNOW! NOW! PLEASE!'],
    };
  }
  const w = winningWindows(bets).find((x) => (!x.from || now >= x.from) && now < x.to);
  if (!w) return null;
  return {
    id: w.bet.id,
    name: w.bet.name,
    mode: 'window',
    caption: w.bet.name.toUpperCase(),
    until: `${w.to.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' })}, ${w.to.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' })}`,
    lines: ['SNOW NOW AND I WIN!', `MY WINNING WINDOW RUNS TO ${shortWhen(w.to)}`, WINDOW_LINES[w.bet.id] ?? 'SNOW NOW, PLEASE!'],
  };
}

/** "13d 21h 04m" style countdown to a bet's exact time. */
export function countdown(guess: string, now: Date): { text: string; past: boolean } {
  const ms = guessInstant(guess).getTime() - now.getTime();
  const past = ms < 0;
  const m = Math.floor(Math.abs(ms) / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  const text = `${d ? `${d}d ` : ''}${d || h ? `${h}h ` : ''}${String(mm).padStart(2, '0')}m`;
  return { text, past };
}
