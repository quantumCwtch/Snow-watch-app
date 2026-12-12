import { Stage } from '../game/stage';
import { planScene, describePlan } from '../game/scene';
import { decideIntro, dataAgeHours, STALE_AFTER_HOURS, type Intro } from '../game/flow';
import { playFanfare, playNearMiss, soundEnabled } from '../game/audio';
import { isNight } from '../lib/sun';
import { config } from '../lib/config';
import { ukDateOf, ukTimeOf } from '../lib/ukTime';
import { codeLabel } from '../lib/config';
import type { LatestSnapshot, SceneCategory, SceneVariant, SummaryDay } from '../lib/types';
import { winterStatus, winterText } from '../lib/winter';
import { loadBets, renderUpcoming } from './betsView';
import { renderOddsChart } from './oddsChart';
import type { OddsHistory } from '../lib/odds';
import { BETS, evaluateBets, spotlightFor, guessInstant, type Spotlight } from '../lib/bets';
import {
  loadLatest, loadSummary, loadJson, prefersReducedMotion, setupSoundToggle, fmtTemp, fmtWind, fmtObsTime, verdictLabel,
  previewParam, previewSnapshot, PREVIEW_SCENES, BASE,
} from './shared';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>('screen');
const stage = new Stage(canvas, $<HTMLButtonElement>('start'), prefersReducedMotion());
const soundBtn = $<HTMLButtonElement>('sound');
setupSoundToggle(soundBtn);

let currentScreen: string | null = null;
soundBtn.addEventListener('click', () => {
  if (!soundEnabled()) return;
  if (currentScreen === 'snow-day') playFanfare();
  else if (currentScreen === 'sleet' || currentScreen === 'hail') playNearMiss();
});

async function main() {
  const now = new Date();
  const params = new URLSearchParams(location.search);
  const previewId = previewParam();
  let latest: LatestSnapshot | null = null;
  let category: SceneCategory = 'unknown';
  let variant: SceneVariant = 'normal';
  const preview = previewId !== null;
  // A spotlight preview uses real data but must still carry the PREVIEW watermark.
  const watermark = preview || params.has('spotlight');
  if (!preview && params.has('spotlight')) {
    $('preview-banner').hidden = false;
    $('preview-banner').textContent = 'PREVIEW of a bet spotlight. The weather data is real; the spotlight is simulated.';
  }

  if (preview) {
    const p = previewSnapshot(previewId!, now);
    $('preview-banner').hidden = false;
    if (!p) {
      $('preview-banner').textContent = `Unknown preview "${previewId}". Try one of: ${PREVIEW_SCENES.map((s) => s.id).join(', ')}.`;
      return;
    }
    latest = p.snapshot;
    category = p.category;
    variant = p.variant;
  } else {
    try {
      latest = await loadLatest();
      category = latest.today?.scene.category ?? 'unknown';
      variant = latest.today?.scene.variant ?? 'normal';
    } catch {
      latest = null;
    }
  }

  fillPanels(latest, preview);
  void fillWinter(latest, preview, now);
  loadJson<OddsHistory>('data/odds-history.json')
    .then((h) => renderOddsChart($('odds'), h))
    .catch(() => ($('odds').textContent = 'The odds could not be loaded.'));

  const intro: Intro = latest
    ? decideIntro(latest)
    : { screen: 'signal-lost', date: '', blocking: true, snowScene: false };
  if (intro.snowScene) {
    category = 'snow';
    variant = 'normal';
  }

  const date = latest?.today?.date ?? ukDateOf(now);
  const plan = planScene(date, category, variant);
  const nightParam = params.get('night');
  const night = nightParam !== null ? nightParam !== '0' : isNight(now, config.site.latitude, config.site.longitude);
  const obs = latest?.latestObservation ?? null;
  const hud = obs
    ? {
        temperature: fmtTemp(obs.temperatureC),
        condition: latest?.today?.scene.label ?? '',
        time: ukTimeOf(new Date(obs.time)),
      }
    : null;

  $('scene-summary').textContent =
    `${night ? 'Night-time' : 'Daytime'} scene for ${date}: ${latest?.today?.scene.label ?? 'conditions unknown'}. ` +
    'The seven millennials are:';
  const list = $('scene-list');
  list.replaceChildren(...describePlan(plan).map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  canvas.setAttribute(
    'aria-label',
    `Pixel-art Trafalgar Square, ${night ? 'at night' : 'by day'}, showing ${latest?.today?.scene.label.toLowerCase() ?? 'unknown weather'}. Details are listed below.`,
  );

  const showScene = () => {
    currentScreen = null;
    stage.showScene(plan, night, hud, watermark, null, preview ? undefined : 'BET SPOTLIGHT PREVIEW - REAL WEATHER');
  };

  const dismissKey = `snow-watch:dismissed:${intro.screen}:${intro.date}`;
  let dismissed = false;
  try {
    dismissed = !preview && sessionStorage.getItem(dismissKey) === '1';
  } catch {
    /* ignore */
  }

  if (intro.screen && !dismissed) {
    currentScreen = intro.screen;
    stage.showSpecial(
      intro.screen,
      {
        date: intro.date,
        snowCount: latest?.snowDaysRecorded ?? 0,
        message: latest?.statusMessage,
        note: intro.note,
        preview,
      },
      intro.blocking
        ? null
        : () => {
            try {
              if (!preview) sessionStorage.setItem(dismissKey, '1');
            } catch {
              /* ignore */
            }
            showScene();
          },
    );
    if (intro.screen === 'snow-day') playFanfare();
    $('v-detail').textContent = screenAnnouncement(intro);
  } else {
    showScene();
  }
}

function screenAnnouncement(intro: Intro): string {
  switch (intro.screen) {
    case 'snow-day':
      return intro.note
        ? `SNOW DAY SNOW DAY SNOW DAY! Snow was reported by a nearby snow sensor while St James's Park recorded cold precipitation (${intro.date}).`
        : `SNOW DAY SNOW DAY SNOW DAY! Snow was observed at St James's Park (${intro.date}).`;
    case 'sleet':
      return `So close. It was sleet (${intro.date}).`;
    case 'hail':
      return `Hail is not snow. Nice try, sky (${intro.date}).`;
    case 'unconfirmed':
      return intro.note
        ? `Unconfirmed (${intro.date}): snow was seen at a nearby station but not confirmed in central London.`
        : `Unconfirmed (${intro.date}): snow could not be ruled out for some hours. No snow day is declared without proof.`;
    case 'possible-snow':
      return `Possible snow, awaiting confirmation (${intro.date}): precipitation fell at 2 °C or below, but no weather code confirms snow.`;
    case 'signal-lost':
      return 'SIGNAL LOST: observations are late or missing. The page will not guess.';
    case 'station-mismatch':
      return 'WRONG STATION: the station identity check failed, so no verdict has been published.';
    default:
      return '';
  }
}

/** "This winter, so far": bold red "No snow" until the first SNOW verdict, then green. */
async function fillWinter(latest: LatestSnapshot | null, preview: boolean, now: Date) {
  const dd = $('v-winter');
  const today = latest?.today?.date ?? ukDateOf(now);
  let days: SummaryDay[] = [];
  if (!preview) {
    try {
      days = (await loadSummary()).days;
    } catch {
      dd.className = 'winter-line';
      dd.textContent = 'Unknown: the history could not be loaded.';
      return;
    }
  }
  // The bets panel uses the same history.
  loadBets(days, latest, today)
    .then((data) => {
      const sp = spotlightOverride() ?? (preview ? null : spotlightFor(data.statuses, now, today));
      stage.setSpotlight(sp);
      renderUpcoming($('bets-upcoming'), data, today, sp);
    })
    .catch((e) => {
      console.error(e);
      $('bets-upcoming').textContent = 'The bets could not be loaded.';
    });
  let status = winterStatus(days, latest, today);
  if (preview && status.snowed && !status.localTime) status = { ...status, localTime: '09:00' };
  dd.className = `winter-line ${status.snowed ? 'winter-snow' : 'winter-none'}`;
  dd.textContent = winterText(status) + (preview && status.snowed ? ' (sample)' : '');
}

function fillPanels(latest: LatestSnapshot | null, preview: boolean) {
  if (!latest) {
    $('v-yesterday').textContent = 'Unknown: data could not be loaded.';
    $('v-today').textContent = 'Unknown: data could not be loaded.';
    $('h-status').textContent = 'SIGNAL LOST: data/latest.json could not be loaded.';
    return;
  }
  const y = latest.yesterday;
  const yd = $('v-yesterday');
  yd.replaceChildren();
  if (y) {
    const span = Object.assign(document.createElement('span'), {
      className: `verdict-${y.verdict}`,
      textContent: verdictLabel(y.verdict, y.possibleSnow, y.hailSeen, y.confirmedBy ?? null, y.nearbySnow ?? false),
    });
    yd.append(`${y.date}: `, span);
    if (y.dayFile && !preview) {
      yd.append(' ');
      yd.append(Object.assign(document.createElement('a'), { href: `${BASE}${y.dayFile}`, textContent: 'Raw observations (JSON)' }));
    }
  } else yd.textContent = 'Not yet finalised.';

  const t = latest.today;
  const td = $('v-today');
  td.replaceChildren();
  if (t) {
    const c = t.completeness;
    td.append(
      Object.assign(document.createElement('span'), {
        className: `verdict-${t.verdict}`,
        textContent: verdictLabel(t.verdict, t.rule.possibleSnow, t.rule.hailSeen, t.rule.confirmedBy, t.rule.nearbySnowHours.length > 0),
      }),
      ` (${c.hoursReceived} of ${c.hoursExpected} hours received, ${c.hoursWithCode} with a weather code; provisional)`,
    );
  } else td.textContent = 'No observations yet today.';

  const o = latest.latestObservation;
  $('h-temp').textContent = o ? fmtTemp(o.temperatureC) : '--';
  $('h-wind').textContent = fmtWind(o);
  $('h-cond').textContent = o
    ? `${latest.today?.scene.label ?? '--'}${o.weatherCode !== null ? ` (latest code ${o.weatherCode}: ${codeLabel(o.weatherCode)})` : ' (no weather code reported)'}`
    : '--';
  $('h-station').textContent = `${latest.station.name} (WMO ${latest.station.wmoId}), about 600 m from Trafalgar Square`;
  $('h-time').textContent = fmtObsTime(o?.time);
  const age = dataAgeHours(latest);
  const ageText = !Number.isFinite(age) ? 'unknown' : age < 1 ? `${Math.max(1, Math.round(age * 60))} minute${Math.max(1, Math.round(age * 60)) === 1 ? '' : 's'} ago` : `${Math.round(age)} hour${Math.round(age) === 1 ? '' : 's'} ago`;
  const stale = age > STALE_AFTER_HOURS ? ' SIGNAL LOST: this data is out of date, so treat it with caution.' : '';
  $('h-status').textContent = `${latest.status.replace('_', ' ')}: ${latest.statusMessage} Last updated ${ageText}.${stale}`;
}

void main();

/** Preview switch: ?spotlight=<id>[&mode=bet-day|window|winner] (shown with the PREVIEW watermark). */
function spotlightOverride(): Spotlight | null {
  const q = new URLSearchParams(location.search);
  const id = q.get('spotlight');
  const bet = BETS.find((b) => b.id === id);
  if (!bet) return null;
  const mode = q.get('mode') ?? (bet.guess ? 'bet-day' : 'winner');
  if (mode === 'winner') {
    const first = bet.guess ? { date: bet.guess.slice(0, 10), localTime: bet.guess.slice(11, 16) } : null;
    const today = first ? first.date : '2027-05-01';
    return spotlightFor(evaluateBets(BETS, first, null, today), new Date(), today);
  }
  if (!bet.guess) return null;
  const at = guessInstant(bet.guess);
  const date = bet.guess.slice(0, 10);
  const dayBefore = new Date(at.getTime() - 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  return mode === 'window'
    ? spotlightFor(evaluateBets(BETS, null, null, dayBefore), at, dayBefore)
    : spotlightFor(evaluateBets(BETS, null, null, date), at, date);
}
