/* The look: the tiles, the colours, and the rules that hold them together.
 *
 * Most of a look can only be judged by eye. What can be tested is what would
 * quietly go wrong: a tile that says the wrong thing, the room display's
 * colours drifting from the app's, text too faint to read or bright enough to
 * glow, or an event declared over before its finals are played.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const look = require('../src/look.js');
const { eventFinished, displayBody, displayShell } = require('../src/display.js');

const SRC = path.join(__dirname, '..', 'src');
const css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');

/* ------------------------------------------------------------ the tiles */

test('each seat is a tile with its character, its letter and its name', () => {
  const drawn = new Set();
  [['E', 'East'], ['S', 'South'], ['W', 'West'], ['N', 'North']].forEach(([letter, name], i) => {
    const html = look.windTile(i);
    assert.match(html, new RegExp(`aria-label="${name}"`), 'a screen reader hears the wind');
    assert.match(html, new RegExp(`class="wl" aria-hidden="true">${letter}<`),
      'the letter stands beside it, for anyone who does not read the character');
    drawn.add(html.match(/ d="([^"]+)"/)[1]);
  });
  assert.equal(drawn.size, 4, 'four different characters, drawn as outlines');
  assert.equal(look.windTile(9), '', 'no seat, no tile');
});

test('a tile turns over as a table is played, then is ticked', () => {
  assert.doesNotMatch(look.stateTile('down'), /class="face"/);
  assert.match(look.stateTile('up'), /class="face"[^]*class="pin"/);
  assert.match(look.stateTile('done'), /class="face"[^]*class="tick"/);
});

test('the row of hanchan turns up qualifying and finals apart', () => {
  const up = (html) => (html.match(/<svg class="st up"/g) || []).length;
  const all = (html) => (html.match(/<svg class="st /g) || []).length;

  const mid = look.progressRow({ done: 2, planned: 4, finalsDone: 0, finals: 2 });
  assert.equal(all(mid), 6);
  assert.equal(up(mid), 2);
  assert.match(mid, /aria-label="2 of 6 hanchan complete"/);
  assert.match(mid, /<span class="gap"><\/span>/, 'the finals stand apart');

  // A hanchan more than planned adds a qualifying tile, not a final's.
  const extra = look.progressRow({ done: 5, planned: 4, finalsDone: 0, finals: 2 });
  const [qualifying] = extra.split('<span class="gap">');
  assert.equal(up(qualifying), 5);
  assert.equal(all(extra), 7);

  assert.equal(look.progressRow({ done: 0, planned: 0 }), '', 'nothing planned, nothing drawn');
  assert.equal(look.progressRow({ done: 0, planned: 40 }), '', 'too many to be worth drawing');
});

/* ---------------------------------------------------- is it over yet? */

const round = (phase, status = 'complete') => ({ phase, status });
const event = (rounds, cut = {}, plannedRounds = 4) => ({
  rounds, config: { plannedRounds, cut: { size: 4, rounds: 2, applied: false, ...cut } },
});

test('an event is not over before its finals are played', () => {
  const q = [1, 2, 3, 4].map(() => round('qualifying'));
  assert.equal(eventFinished(event([])), false, 'nothing played');
  assert.equal(eventFinished(event(q)), false, 'qualifying done, cut not made');
  assert.equal(eventFinished(event([...q, round('final')], { applied: true })), false,
    'one final of two');
  assert.equal(eventFinished(event([...q, round('final'), round('final', 'open')],
    { applied: true })), false, 'the last final still open');
  assert.equal(eventFinished(event([...q, round('final'), round('final')], { applied: true })), true);
});

test('an event with no cut is over when its planned hanchan are played', () => {
  const t = (n) => event(Array.from({ length: n }, () => round('qualifying')), { size: 0 });
  assert.equal(eventFinished(t(3)), false);
  assert.equal(eventFinished(t(4)), true);
  // Free play is not the event.
  const withFree = t(4);
  withFree.rounds.push(round('free_play', 'open'));
  assert.equal(eventFinished(withFree), true);
});

test('the projector crowns the champion only once the event is over', () => {
  const standings = [
    { rank: 1, name: 'Player 10', tournamentScore: '30.2', stage: 'final' },
    { rank: 2, name: 'Player 11', tournamentScore: '6.4', stage: 'final' },
    { rank: 3, name: 'Player 09', tournamentScore: '-10.4', stage: 'qualifying' },
  ];
  const q = [1, 2, 3, 4].map(() => round('qualifying'));
  const over = event([...q, round('final'), round('final')], { applied: true });
  const going = event([...q, round('final')], { applied: true });
  const shown = (t) => displayBody({ tournament: { name: 'Cup', ...t }, standings, mode: 'standings' });

  assert.match(shown(over), /<p class="champion">[^]*Player 10/);
  assert.doesNotMatch(shown(going), /class="champion"/);
  assert.match(shown(going), /<li class="below-cut">/, 'below the cut is quieter');
  assert.match(shown(going), /class="rk r1"/);
});

/* ------------------------------------------------------- the colours */

/* The tokens a block of CSS sets, with var(--x) aliases followed. */
function tokens(block) {
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)) out[m[1]] = m[2].toLowerCase();
  for (const m of block.matchAll(/--([\w-]+):\s*var\(--([\w-]+)\)/g)) out[m[1]] = `@${m[2]}`;
  return out;
}
/* The rule that starts with `selector`, resolved. */
function palette(source, selector, base = {}) {
  const at = source.indexOf(`${selector} {`);
  assert.ok(at >= 0, `no ${selector}`);
  const t = { ...base, ...tokens(source.slice(at, source.indexOf('}', at))) };
  for (const k of Object.keys(t)) if (String(t[k]).startsWith('@')) t[k] = t[t[k].slice(1)];
  return t;
}
const standard = palette(css, ':root');
function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('the room display has the app\'s colours', () => {
  // The display is a window of its own with its own copy of them.
  const shown = palette(displayShell('Cup'), ':root');
  const shared = Object.keys(shown).filter((k) => k in standard);
  assert.ok(shared.length >= 20, `only ${shared.length} names in common`);
  const differ = shared.filter((k) => shown[k] !== standard[k])
    .map((k) => `--${k}: display ${shown[k]}, app ${standard[k]}`);
  assert.deepEqual(differ, [], differ.join('; '));
});

test('every colour pair text stands on is readable', () => {
  // WCAG: 7 is AAA and 4.5 AA for text; 3 for shapes.
  const PAIRS = [
    ['text', 'bg', 7], ['text', 'surface', 7], ['text', 'surface-2', 7],
    // The outline of a field or a button.
    ['border-strong', 'bg', 3], ['border-strong', 'surface', 3], ['border-strong', 'surface-2', 3],
    ['muted', 'bg', 4.5], ['muted', 'surface', 4.5], ['muted', 'surface-2', 4.5],
    ['accent-text', 'accent', 4.5], ['accent', 'accent-soft', 4.5], ['jade', 'surface', 4.5],
    ['jade', 'accent-soft', 4.5], ['ok', 'ok-soft', 4.5], ['gold-text', 'surface', 4.5],
    ['warn', 'warn-soft', 4.5], ['accent-text', 'gold-text', 4.5],
    ['danger', 'danger-soft', 4.5], ['danger', 'surface', 4.5],
    ['tile-ink', 'tile-face', 7], ['tile-red', 'tile-face', 3], ['jade-deep', 'tile-face', 3],
  ];
  const failing = [];
  for (const [fg, bg, min] of PAIRS) {
    const r = contrast(standard[fg], standard[bg]);
    if (r < min) failing.push(`--${fg} on --${bg} is ${r.toFixed(2)}:1, needs ${min}`);
  }
  assert.deepEqual(failing, [], failing.join('; '));
});

test('nothing is bright enough to glow: off-white, never white on black', () => {
  // Bright enough for an LCD panel, and still well under the 21:1 of white on black.
  const r = contrast(standard.text, standard.bg);
  assert.ok(r >= 14 && r <= 16, `body text is ${r.toFixed(1)}:1`);
  assert.ok(luminance(standard.bg) > 0.005, 'the page is pure black, or near it');
  for (const [k, v] of Object.entries(standard)) {
    assert.ok(luminance(v) <= luminance(standard.text), `--${k} is brighter than the text`);
  }
});

test('the print views stay plain', () => {
  // Printed sheets are read on paper under bad light: black on white, letters
  // for the winds, nothing from the screen.
  const printing = fs.readFileSync(path.join(SRC, 'printing.js'), 'utf8');
  assert.doesNotMatch(printing, /RT\.look|require\('\.\/look/);
  assert.doesNotMatch(printing, /class="wt"|class="st /);
});

test('no text in the app is set smaller than 13 pixels', () => {
  const small = [...css.matchAll(/font-size: (\.\d+)rem/g)].filter((m) => Number(m[1]) * 16 < 13);
  assert.deepEqual(small.map((m) => m[0]), []);
  assert.ok(!/font-size: \d+px/.test(css), 'a size in px ignores the text size set in the browser');
});
