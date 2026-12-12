import { describe, it, expect } from 'vitest';
import { evaluateBets, outlookFor, upcomingBets, guessInstant, BETS, type Forecast } from '../src/lib/bets';
import { accumulate, toDays } from '../pipeline/forecast';

const fc = (days: Array<[string, number, number]>): Forecast => ({
  schema: 1, generatedAt: '2026-12-03T08:00:00Z', source: 'test', location: { latitude: 0, longitude: 0 }, snowThresholdCm: 0.1,
  days: days.map(([date, snowRuns, runs]) => ({ date, runs, snowRuns, tMin: 1, tMax: 5 })),
});

describe('snow bets', () => {
  it('has the seven bets, with Rachel on NO SNOW', () => {
    expect(BETS.map((b) => b.name)).toEqual(['Div', 'Haydn', 'Santi', 'David', 'Sophie', 'Sam', 'Rachel']);
    expect(BETS.find((b) => b.name === 'Rachel')!.guess).toBeNull();
    expect(guessInstant('2027-01-11T03:00').toISOString()).toBe('2027-01-11T03:00:00.000Z'); // GMT
  });

  it('outlook thresholds', () => {
    expect(outlookFor(0.5)).toBe('likely');
    expect(outlookFor(0.4)).toBe('likely');
    expect(outlookFor(0.2)).toBe('unlikely');
    expect(outlookFor(0.04)).toBe('not-looking-good');
  });

  it('uses the forecast for bets in range, climatology beyond it', () => {
    const s = evaluateBets(BETS, null, fc([['2026-12-17', 2, 51]]), '2026-12-03');
    const div = s.find((x) => x.bet.id === 'div')!;
    expect(div).toMatchObject({ state: 'waiting', outlook: 'not-looking-good', daysAway: 14 });
    expect(div.facts).toContain('2 of 51');
    const david = s.find((x) => x.bet.id === 'david')!;
    expect(david.outlook).toBe('unlikely');
    expect(david.facts).toContain('beyond the forecast');
  });

  it('Rachel is happy when no run shows snow, nervous when many do', () => {
    const calm = evaluateBets(BETS, null, fc([['2026-12-04', 0, 69], ['2026-12-05', 0, 69]]), '2026-12-03').find((x) => !x.bet.guess)!;
    expect(calm.outlook).toBe('likely');
    const snowy = evaluateBets(BETS, null, fc([['2026-12-04', 40, 69]]), '2026-12-03').find((x) => !x.bet.guess)!;
    expect(snowy.outlook).toBe('not-looking-good');
  });

  it('closest guess to the first snow wins; Rachel loses', () => {
    const s = evaluateBets(BETS, { date: '2026-12-22', localTime: '15:00' }, null, '2026-12-23');
    expect(s.filter((x) => x.state === 'won').map((x) => x.bet.name)).toEqual(['Haydn']);
    expect(s.find((x) => !x.bet.guess)!.state).toBe('lost');
  });

  it('Rachel wins if no snow by the deadline', () => {
    const s = evaluateBets(BETS, null, null, '2027-05-01');
    expect(s.filter((x) => x.state === 'won').map((x) => x.bet.name)).toEqual(['Rachel']);
  });

  it('passed dates stay in contention but are flagged', () => {
    const s = evaluateBets(BETS, null, null, '2026-12-20');
    expect(s.find((x) => x.bet.id === 'div')!.state).toBe('passed');
    expect(upcomingBets(s, '2026-12-20').map((x) => x.bet.name)).toEqual(['Haydn', 'Santi', 'David']);
  });
});

describe('ensemble forecast aggregation', () => {
  it('counts runs with snow per day and ignores partial days', () => {
    const times = Array.from({ length: 48 }, (_, i) => `2026-12-${i < 24 ? '17' : '18'}T${String(i % 24).padStart(2, '0')}:00`);
    const body = {
      hourly: {
        time: [...times, '2026-12-19T00:00'],
        snowfall: [...times.map((_, i) => (i === 5 ? 0.3 : 0)), 0],
        temperature_2m: [...times.map(() => 1), 1],
        snowfall_member01: [...times.map(() => 0), 0],
        temperature_2m_member01: [...times.map(() => 3), 3],
      },
    };
    const acc = new Map();
    accumulate(body, acc);
    const days = toDays(acc);
    expect(days.map((d) => [d.date, d.snowRuns, d.runs])).toEqual([['2026-12-17', 1, 2], ['2026-12-18', 0, 2]]);
  });
});

import { winningWindows, spotlightFor, countdown } from '../src/lib/bets';

describe('winning windows and spotlight', () => {
  it('splits the winter at the midpoints between guesses', () => {
    const w = winningWindows(BETS);
    expect(w.map((x) => x.bet.name)).toEqual(['Div', 'Haydn', 'Santi', 'David', 'Sophie', 'Sam']);
    expect(w[0].from).toBeNull();
    expect(w[0].to.toISOString()).toBe('2026-12-19T07:00:00.000Z'); // between 17 Dec 06:00 and 21 Dec 08:00
    expect(w[1].to.toISOString()).toBe('2026-12-25T19:30:00.000Z');
    expect(w[5].to.toISOString()).toBe('2027-04-30T23:00:00.000Z'); // UK midnight ending 30 April (BST)
  });

  it('shows the window holder, then the bet-day prayer, then the winner', () => {
    const waiting = evaluateBets(BETS, null, null, '2026-12-03');
    expect(spotlightFor(waiting, new Date('2026-12-03T10:00Z'), '2026-12-03')).toMatchObject({ id: 'div', mode: 'window', caption: 'DIV' });
    expect(spotlightFor(waiting, new Date('2026-12-20T10:00Z'), '2026-12-20')).toMatchObject({ id: 'haydn', mode: 'window' });
    const day = spotlightFor(evaluateBets(BETS, null, null, '2026-12-21'), new Date('2026-12-21T05:00Z'), '2026-12-21')!;
    expect(day).toMatchObject({ id: 'haydn', mode: 'bet-day', caption: "HAYDN'S BET DAY: 08:00" });
    expect(day.lines[0]).toBe('PLEASE SNOW, PLEASE SNOW, PLEEEEASE!');
    const won = evaluateBets(BETS, { date: '2027-01-12', localTime: '09:00' }, null, '2027-01-12');
    expect(spotlightFor(won, new Date('2027-01-12T10:00Z'), '2027-01-12')).toMatchObject({ id: 'david', mode: 'winner', caption: 'DAVID: WINNER!' });
  });

  it('counts down to the exact bet time', () => {
    expect(countdown('2026-12-17T06:00', new Date('2026-12-03T08:56:00Z'))).toEqual({ text: '13d 21h 04m', past: false });
    expect(countdown('2026-12-17T06:00', new Date('2026-12-17T07:30:00Z')).past).toBe(true);
  });
});

import { applyWinOdds } from '../src/lib/bets';

describe('badges follow the chance of winning', () => {
  it('favourite, in contention and long shot', () => {
    const odds = { div: 0.07, haydn: 0.3, santi: 0.11, david: 0.09, sophie: 0.05, sam: 0.27, rachel: 0.11 };
    const s = applyWinOdds(evaluateBets(BETS, null, fc([['2026-12-21', 4, 51]]), '2026-12-12'), odds);
    const by = (id: string) => s.find((x) => x.bet.id === id)!;
    expect(by('haydn')).toMatchObject({ tier: 'favourite', winChance: 0.3 });
    expect(by('haydn').facts).toContain('Snow on the exact day: 8%');
    expect(by('sam').tier).toBe('contention');
    expect(by('rachel').tier).toBe('contention');
    expect(by('div').tier).toBe('long-shot');
  });
});
