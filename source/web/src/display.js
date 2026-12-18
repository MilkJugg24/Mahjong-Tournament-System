/* The room display: the round clock, and the seating or standings, for a projector.
 *
 * The organiser keeps the laptop for entering scores. This opens in a new tab,
 * dragged onto the projector or a big screen, or out into a window of its own,
 * and the room reads it: where am I sitting, how long is left, how do the
 * standings look.
 *
 * clockReading() turns a round's clock into numbers, and displayBody() turns
 * the tournament's state into HTML; both are pure. fitToScreen() is the one
 * function here that touches a page: it sets the text as large as the screen
 * allows. ui.js owns the tab: it writes displayShell() once, puts
 * displayBody() in it on every change, fits it, and refreshes the clock every
 * second.
 *
 * The clock is stored on the round as { minutes, startedAt, elapsedMs }:
 * startedAt is set while it runs, and elapsedMs holds the time banked by
 * earlier runs, so pausing and resuming lose nothing.
 */
(function () {
'use strict';

/* The ARA calls the time remaining at these minutes into a 90-minute hanchan. */
const CALLS = [30, 45, 60, 75];

/* When the clock turns amber: the last call before time, 15 minutes out. */
const WARN_MS = 15 * 60 * 1000;

/* The drawings -- wind tiles, coins, seals, lanterns -- and their CSS, shared
 * with the app. */
const look = (typeof require === 'function') ? require('./look.js') : window.RT.look;

/**
 * Whether the event is over: every hanchan played, and the finals too where
 * there is a cut. The champion is then the top of the overall standings.
 */
function eventFinished(t) {
  if (!t) return false;
  const rounds = (t.rounds || []).filter((r) => r.phase !== 'free_play');
  if (!rounds.length || rounds.some((r) => r.status !== 'complete')) return false;
  const cfg = t.config || {};
  const cut = cfg.cut || {};
  if (Number(cut.size) > 0) {
    if (!cut.applied) return false;
    return rounds.filter((r) => r.phase === 'final').length >= (Number(cut.rounds) || 1);
  }
  return rounds.length >= (Number(cfg.plannedRounds) || Infinity);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/** A round's clock as numbers, at `nowMs`. A missing clock reads as unstarted. */
function clockReading(clock, nowMs, { defaultMinutes = 90 } = {}) {
  const c = clock || { minutes: defaultMinutes, startedAt: null, elapsedMs: 0 };
  const durationMs = Math.max(0, Number(c.minutes) || 0) * 60000;
  const since = c.startedAt ? Math.max(0, nowMs - Date.parse(c.startedAt)) : 0;
  const elapsedMs = Math.max(0, Number(c.elapsedMs) || 0) + since;
  const remainingMs = durationMs - elapsedMs;
  const passed = CALLS.filter((m) => elapsedMs >= m * 60000);
  return {
    running: Boolean(c.startedAt),
    started: Boolean(c.startedAt) || elapsedMs > 0,
    durationMs,
    elapsedMs,
    remainingMs,
    over: durationMs > 0 && remainingMs <= 0,
    warn: remainingMs > 0 && remainingMs <= WARN_MS,
    lastCall: passed.length ? passed[passed.length - 1] : null,
  };
}

/** Milliseconds as m:ss, never negative: time up reads 0:00. */
function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** The line under the clock: what to say to the room, if anything. */
function clockNote(reading) {
  if (!reading) return '';
  if (reading.over) return 'Time. Finish the hand in play; no new hands.';
  if (!reading.started) return 'Not started';
  if (!reading.running) return 'Paused';
  return '';
}

/**
 * The time left as a disc that empties clockwise from twelve, as a clock hand
 * moves: a second way to read the clock at a glance, from anywhere in a room.
 *
 * One circle drawn with a stroke as wide as its own diameter fills the disc;
 * its dash is the time left, started where the elapsed time ends.
 */
function pieHtml(reading) {
  const frac = reading.durationMs > 0
    ? Math.max(0, Math.min(1, reading.remainingMs / reading.durationMs))
    : 0;
  const r = 7.5;
  const c = 2 * Math.PI * r;
  const left = (frac * c).toFixed(3);
  const gone = ((1 - frac) * c).toFixed(3);
  return '<svg class="pie" viewBox="0 0 32 32" aria-hidden="true">'
    + '<circle class="disc" cx="16" cy="16" r="15"/>'
    + `<circle class="left" cx="16" cy="16" r="${r}" stroke-width="15"`
    + ` stroke-dasharray="${left} ${c.toFixed(3)}" stroke-dashoffset="-${gone}"`
    + ' transform="rotate(-90 16 16)"/>'
    + callMarks(reading)
    + '</svg>';
}

/**
 * A short gold mark on the pie's rim at each of the ARA's calls -- 30, 45, 60
 * and 75 minutes into a 90-minute hanchan -- so the room can see the next one
 * coming. A call already made is dimmed. Marks past the end of a shorter
 * clock are left off.
 */
function callMarks(reading) {
  if (!(reading.durationMs > 0)) return '';
  return CALLS.filter((m) => m * 60000 < reading.durationMs).map((m) => {
    const turn = (m * 60000) / reading.durationMs;
    const a = turn * 2 * Math.PI - Math.PI / 2;
    const at = (radius) => [16 + radius * Math.cos(a), 16 + radius * Math.sin(a)]
      .map((v) => v.toFixed(2));
    const [x1, y1] = at(12.2);
    const [x2, y2] = at(15.6);
    const past = reading.elapsedMs >= m * 60000 ? ' past' : '';
    return `<line class="call${past}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');
}

/**
 * The time, each digit in a cell of its own, one digit wide.
 *
 * Measured, not assumed: in Segoe UI at this weight a 1 is a fifth narrower
 * than a 0 and a 4 a little wider, and asking for tabular figures changed
 * nothing. So the time changed width nearly every second, and everything
 * lined up against it -- the colon, the pie -- shuffled from side to side.
 */
function timeHtml(ms) {
  return formatClock(ms).replace(/\d/g, (d) => `<span class="dg">${d}</span>`);
}

/** The clock's own markup: refreshed every second on its own. */
function clockHtml(reading) {
  if (!reading) return '';
  const cls = reading.over ? 'over' : (reading.warn ? 'warn' : '');
  const note = clockNote(reading);
  return `<div class="clockline ${cls}"><div class="time">${timeHtml(reading.remainingMs)}</div>`
    + `${pieHtml(reading)}</div>`
    + (note ? `<div class="note">${esc(note)}</div>` : '');
}

const MODES = [['seating', 'Seating'], ['standings', 'Standings'], ['clock', 'Clock only']];

/**
 * A small tab at the top centre of the display that drops down the three
 * views, so the display can be switched from the display itself as well as
 * from the round page. It is quiet until pointed at, so it does not distract
 * the room. ui.js hears the choice.
 */
function modeMenu(mode) {
  return '<details class="modepick"><summary aria-label="Choose what the display shows">'
    + '&#9662;</summary><div class="menu">'
    + MODES.map(([m, label]) => `<button type="button" data-dmode="${m}"`
      + `${m === mode ? ' class="on" aria-current="true"' : ''}>${label}</button>`).join('')
    + '</div></details>';
}

/**
 * The round table by table, as the room is laid out, each in seat order.
 *
 * A sub -- a sit-in, or someone standing in for a withdrawn finalist -- is
 * shown in its own colour and tagged, so the table knows one of its four is
 * playing unranked. Underneath: who is sitting out, and which subs are free.
 */
function seatingBody(round, sitInsOut) {
  const standIns = new Set((round.substitutes || []).map((p) => p.playerId));
  let anySub = false;
  const blocks = round.tables.map((table) => {
    const seats = [...table.seats].sort((a, b) => a.seatIndex - b.seatIndex).map((seat) => {
      if (!seat.name) {
        return `<li class="empty"><span class="w">${look.windTile(seat.seatIndex)}</span>`
          + '<span class="nm">&mdash;</span></li>';
      }
      const sub = Boolean(seat.sitIn) || standIns.has(seat.playerId);
      anySub = anySub || sub;
      return `<li${sub ? ' class="sub"' : ''}><span class="w">${look.windTile(seat.seatIndex)}</span>`
        + `<span class="nm">${esc(seat.name)}</span>${sub ? '<span class="tag">sub</span>' : ''}</li>`;
    }).join('');
    return `<section class="tbl${table.freePlay ? ' free' : ''}">`
      + `<h3>Table ${table.tableNumber}${table.freePlay ? ' <small>free play</small>' : ''}</h3>`
      + `<ol>${seats}</ol></section>`;
  }).join('');

  const byes = (round.byes || []).map((b) => esc(b.name));
  const idle = sitInsOut.map((p) => esc(p.name || p));
  const below = (byes.length ? `<p><span class="label">Sitting out</span> ${byes.join(', ')}</p>` : '')
    + (idle.length ? `<p class="subs"><span class="label">Subs not playing</span> ${idle.join(', ')}</p>` : '')
    + (anySub ? '<p class="legend"><span class="tag">sub</span> plays the seat, but is not ranked</p>' : '');
  return `<div class="tablegrid">${blocks}</div>${below ? `<div class="below">${below}</div>` : ''}`;
}

function standingsBody(standings, precision, { finished = false } = {}) {
  const fmt = (v) => {
    const n = Number(v);
    const s = n.toFixed(precision);
    return n > 0 ? `+${s}` : s;
  };
  const anyFinal = standings.some((s) => s.stage === 'final');
  const items = standings.map((s, i) => {
    const cut = s.stage === 'qualifying' && i > 0 && standings[i - 1].stage === 'final';
    const mist = anyFinal && s.stage === 'qualifying';
    return (cut ? '<li class="cutline">did not make the cut</li>' : '')
      + `<li${mist ? ' class="mist"' : ''}><span class="rk">${look.coin(s.rank)}${s.rank}`
      + `${s.needsCoinToss ? '*' : ''}</span>`
      + `<span class="nm">${esc(s.name)}</span>`
      + `<span class="sc">${esc(fmt(s.tournamentScore))}</span></li>`;
  }).join('');
  const winner = finished && standings.length
    ? `<p class="champion">${look.seal('win')}<span class="who">${esc(standings[0].name)}</span>`
      + '<span class="what">champion</span></p>'
    : '';
  return `${winner}<ol class="standings">${items}</ol>`;
}

/* Lanterns rising behind the standings once there is a champion. Outside
 * <main>, so fitToScreen() sizes the text without them. */
function skyHtml() {
  return `<div class="sky" aria-hidden="true">${Array.from({ length: 9 }, () => look.lantern(true)).join('')}</div>`;
}

/**
 * Everything in the tab except its styles.
 *
 *   mode       'seating'   the clock, and the round table by table
 *              'standings' the clock, and the event's standings
 *              'clock'     the clock alone, as large as it will go
 *   sitInsOut  sit-ins playing no seat this round, listed under the tables
 */
function displayBody({
  tournament, round = null, standings = [], reading = null, mode = 'seating',
  precision = 1, sitInsOut = [],
}) {
  const title = round ? round.label : 'Between rounds';
  const clock = round ? `<div id="clock" class="clock">${clockHtml(reading)}</div>` : '';
  if (mode === 'clock') {
    return modeMenu(mode)
      + `<main class="only-clock"><h1>${esc(tournament.name)} &middot; ${esc(title)}</h1>`
      + `${clock || '<p class="idle">No round is open.</p>'}</main>`;
  }
  let content;
  const finished = mode === 'standings' && standings.length > 0 && eventFinished(tournament);
  if (mode === 'standings') {
    content = standings.length
      ? standingsBody(standings, precision, { finished })
      : '<p class="idle">Standings appear once a table has been scored.</p>';
  } else {
    content = round ? seatingBody(round, sitInsOut) : '<p class="idle">No round is open.</p>';
  }
  const heading = mode === 'standings' ? 'Standings' : 'Seating';
  return modeMenu(mode) + `<header><div><h1>${esc(tournament.name)}</h1>`
    + `<h2>${esc(title)} &middot; ${heading}</h2></div>${clock}</header>`
    + `<main class="${esc(mode)}">${content}</main>`
    + (finished ? skyHtml() : '');
}

/* Every size is in em, from the one font size fitToScreen() sets on the page,
 * so the whole display grows and shrinks together. The clock-only view sizes
 * itself to the screen instead. */
const CSS = `
/* The night palette: white on black, as the app's own night is. The shared
   names match style.css's dark values -- a test holds them together. */
:root { color-scheme: dark;
  --bg: #000000; --surface: #0b0b0b; --surface-2: #171717; --text: #f2f2f2; --muted: #a3a3a3;
  --line: #2a2a2a; --border-strong: #4a4a4a; --sub: #4cc596;
  --gold: #e3b24c; --gold-text: #e9bd5f; --vermilion: #c23a2e; --seal-text: #fff8ec;
  --danger: #ff8f8a;
  --tile-face: #ece5d3; --tile-edge: #b9b09a;
  --east: #157557; --south: #c23a2e; --west: #586574; --west-back: #aab3bd; --north: #111111;
  --serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
  --cjk: "Hiragino Mincho ProN", "Songti TC", "Songti SC", STSong, SimSun, MingLiU, PMingLiU,
    "Noto Serif CJK TC", "Noto Serif CJK SC", "Source Han Serif", "Microsoft JhengHei",
    "Microsoft YaHei", "PingFang TC", "WenQuanYi Zen Hei", serif; }
* { box-sizing: border-box; }
/* No scrollbars: nobody scrolls a projector, and one appearing while the text
   is being sized would narrow the page and throw the measurement. Hidden on
   the root only: the body still overflows, so the overflow can be measured. */
html { font-size: 2vw; overflow: hidden; }
html, body { margin: 0; height: 100%; }
body { background: var(--bg); color: var(--text); padding: .9em 1.3em;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
/* A lattice along the header's foot, inside its own padding: two rails and
   the rungs between, as in the app. */
header { display: flex; justify-content: space-between; align-items: flex-start; gap: 1.5em;
  border-bottom: 1px solid var(--line); padding-bottom: .65em; margin-bottom: .8em;
  background:
    linear-gradient(var(--border-strong), var(--border-strong)) left bottom .06em / 100% 1px no-repeat,
    repeating-linear-gradient(90deg, var(--border-strong) 0 1px, transparent 1px .5em)
      left bottom .12em / 100% .16em no-repeat,
    linear-gradient(var(--border-strong), var(--border-strong)) left bottom .3em / 100% 1px no-repeat; }
h1 { margin: 0; font-size: 1.5em; line-height: 1.15; font-family: var(--serif); }
h2 { margin: .15em 0 0; font-size: 1.05em; font-weight: 500; color: var(--muted); }
.clock { text-align: right; }
.clockline { display: inline-flex; align-items: baseline; gap: .35em; }
.clockline.warn { color: var(--gold-text); }
.clockline.over { color: var(--danger); }
.clock .time { font-size: 3.2em; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
/* A digit's cell is the width of a 0, whatever the digit, so the time is the
   same width from one second to the next. */
.time .dg { display: inline-block; width: 1ch; text-align: center; }
.clock .note { font-size: .8em; color: var(--muted); margin-top: .25em; }
/* The pie is centred on the digits, not on the line they sit in, which has
   room below for descenders that digits do not have. It stands on the
   baseline, then drops half its height less half the digits' height: the
   time is 3.2em, so its digits are 3.2cap tall. Where cap is not known,
   digits are taken to be .7em, as in most interface fonts. */
.pie { --pie: 2.5em; width: var(--pie); height: var(--pie); flex: none;
  position: relative; top: calc(var(--pie) / 2 - 1.12em); }
@supports (top: 1cap) { .pie { top: calc(var(--pie) / 2 - 1.6cap); } }
.pie .disc { fill: rgba(255,255,255,.07); stroke: currentColor; stroke-opacity: .45; stroke-width: 1; }
.pie .left { fill: none; stroke: currentColor; }
.pie .call { stroke: var(--gold); stroke-width: 1.6; stroke-linecap: round; }
.pie .call.past { stroke-opacity: .35; }

.modepick { position: fixed; top: 0; left: 50%; transform: translateX(-50%); z-index: 5;
  text-align: center; font-size: .75em; }
.modepick summary { list-style: none; cursor: pointer; color: var(--muted); opacity: .35;
  padding: .05em 1.1em .2em; border: 1px solid var(--line); border-top: 0;
  border-radius: 0 0 .5em .5em; background: var(--surface); transition: opacity .2s; }
.modepick summary::-webkit-details-marker { display: none; }
.modepick:hover summary, .modepick[open] summary, .modepick summary:focus-visible { opacity: 1; }
.modepick .menu { display: flex; flex-direction: column; gap: .2em; margin-top: .3em; padding: .35em;
  background: var(--surface); border: 1px solid var(--line); border-radius: .5em; }
.modepick button { font: inherit; color: var(--text); background: transparent; border: 0;
  border-radius: .35em; padding: .35em 1.2em; cursor: pointer; text-align: left; white-space: nowrap; }
.modepick button:hover { background: var(--surface-2); }
.modepick button.on { background: var(--text); color: var(--bg); }

.tablegrid { display: grid; gap: .7em; grid-template-columns: repeat(auto-fill, minmax(10.5em, 1fr)); }
.tbl { border: 1px solid var(--line); border-radius: .4em; padding: .45em .6em .35em; background: var(--surface); }
.tbl h3 { margin: 0 0 .25em; font-size: 1.05em; font-family: var(--serif); }
.tbl h3 small { font-weight: 400; font-size: .7em; color: var(--muted); }
.tbl.free { border-style: dashed; background: transparent; }
.tbl ol { list-style: none; margin: 0; padding: 0; }
.tbl li { display: flex; gap: .45em; align-items: center; padding: .1em 0; }
.tbl .w { flex: none; display: inline-flex; font-size: .78em; }
.tbl .nm { flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tbl li.sub .nm { color: var(--sub); }
.tag { flex: none; font-size: .62em; font-weight: 700; text-transform: uppercase; letter-spacing: .06em;
  color: #000; background: var(--sub); border-radius: .3em; padding: .1em .35em; }
.below { margin-top: .8em; display: grid; gap: .3em; }
.below p { margin: 0; }
.below .label { color: var(--muted); font-size: .8em; text-transform: uppercase; letter-spacing: .05em;
  margin-right: .5em; }
.below .subs { color: var(--sub); }
.below .legend { font-size: .75em; color: var(--muted); }
.below .legend .tag { margin-right: .4em; }

.standings { list-style: none; margin: 0; padding: 0; columns: 14em; column-gap: 1.6em; }
.standings li { display: flex; gap: .6em; align-items: baseline; break-inside: avoid;
  padding: .12em 0; border-bottom: 1px solid var(--line); }
.standings .rk { width: 2.7em; flex: none; color: var(--muted); font-variant-numeric: tabular-nums;
  white-space: nowrap; }
.standings li.mist { opacity: .55; }
.champion { display: flex; align-items: center; gap: .5em; margin: 0 0 .5em; font-size: 1.5em;
  font-family: var(--serif); }
.champion .seal.win { margin: 0 .1em 0 0; font-size: 1em; }
.champion .who { white-space: nowrap; }
.champion .what { color: var(--gold-text); font-size: .6em; text-transform: uppercase; letter-spacing: .12em; }

/* The sky: lanterns rising behind the standings, slowly, once a champion is
   crowned. Behind everything, and gone for anyone who asked for no motion. */
.sky { position: fixed; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; }
.sky .lantern { position: absolute; bottom: -3em; width: 1.6em; height: 2em; opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  .sky .lantern { animation: rise 14s linear infinite; }
}
@media (prefers-reduced-motion: reduce) { .sky { display: none; } }
@keyframes rise {
  0% { transform: translate(0, 0); opacity: 0; }
  10% { opacity: .55; }
  70% { opacity: .45; }
  100% { transform: translate(2.5em, -115vh); opacity: 0; }
}
.sky .lantern:nth-child(1) { left: 6%; animation-delay: 0s; }
.sky .lantern:nth-child(2) { left: 17%; animation-delay: 5s; width: 1.2em; height: 1.5em; }
.sky .lantern:nth-child(3) { left: 29%; animation-delay: 2s; }
.sky .lantern:nth-child(4) { left: 41%; animation-delay: 8.5s; width: 1.1em; height: 1.4em; }
.sky .lantern:nth-child(5) { left: 53%; animation-delay: 3.5s; }
.sky .lantern:nth-child(6) { left: 64%; animation-delay: 10s; width: 1.3em; height: 1.6em; }
.sky .lantern:nth-child(7) { left: 75%; animation-delay: 6.5s; }
.sky .lantern:nth-child(8) { left: 86%; animation-delay: 1s; width: 1.2em; height: 1.5em; }
.sky .lantern:nth-child(9) { left: 94%; animation-delay: 12s; }
.standings .nm { flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.standings .sc { font-weight: 700; font-variant-numeric: tabular-nums; }
.standings li.cutline { color: var(--muted); font-size: .7em; border-bottom: 0; padding-top: .6em; }

.only-clock { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.only-clock h1 { font-size: 2.4vw; color: var(--muted); font-weight: 500; }
.only-clock .clock { text-align: center; }
/* Sized through the line, not the time and pie apart, so the time is still
   3.2em of it (24vw) and the pie still centres on its digits. */
.only-clock .clockline { font-size: 7.5vw; gap: .4em; }
.only-clock .pie { --pie: 2.25em; }
.only-clock .clock .note { font-size: 2.6vw; }
.idle { font-size: 1.2em; color: var(--muted); }
${look.LOOK_CSS}`;

/** The tab's document, written once. displayBody() fills its body. */
function displayShell(title) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">'
    + `<title>${esc(title)} &middot; room display</title><style>${CSS}</style></head>`
    + '<body></body></html>';
}

/**
 * Set the display's text as large as the screen allows, and no larger.
 *
 * A twelve-player event can be read from the back of the hall; a hundred
 * players still fit without scrolling, since nobody scrolls a projector.
 * Tries sizes by halving the range: the largest that leaves nothing off the
 * screen wins, down to a floor below which it would be unreadable anyway.
 */
function fitToScreen(win, { min = 11 } = {}) {
  const root = win && win.document && win.document.documentElement;
  if (!root || !win.innerWidth || !win.innerHeight) return null;
  const top = Math.max(min, Math.round(Math.min(win.innerWidth / 30, win.innerHeight / 14)));
  // Fits when everything in the body ends inside the screen. Measured from the
  // elements themselves, which a hidden overflow cannot hide.
  const fits = (px) => {
    root.style.fontSize = `${px}px`;
    let bottom = 0;
    let right = 0;
    for (const el of win.document.body.querySelectorAll('header, main, main *')) {
      const r = el.getBoundingClientRect();
      if (r.bottom > bottom) bottom = r.bottom;
      if (r.right > right) right = r.right;
    }
    return bottom <= win.innerHeight + 1 && right <= win.innerWidth + 1;
  };
  if (fits(top)) return top;
  let lo = min;
  let hi = top;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid)) lo = mid; else hi = mid;
  }
  // Columns reflow as the text changes, so a bigger size is not always a
  // taller page and the halving can land just wrong. Step down until it fits.
  while (lo > min && !fits(lo)) lo -= 1;
  fits(lo);
  return lo;
}

const API = {
  CALLS, MODES, clockReading, formatClock, clockNote, clockHtml, pieHtml, displayBody,
  displayShell, fitToScreen, eventFinished,
};

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') {
  window.RT = window.RT || {};
  window.RT.display = API;
}
}());
