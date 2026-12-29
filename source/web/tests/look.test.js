/* The look: the drawings, the colours, and the rules that hold them together.
 *
 * Most of a theme can only be judged by eye. What can be tested is what would
 * quietly go wrong: a seat drawn in the wrong colour, the room display's night
 * drifting from the app's, a colour pair that stops being readable, or an
 * event declared over before its finals are played.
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
  const seats = [['e', '東', 'E', 'East'], ['s', '南', 'S', 'South'],
    ['w', '西', 'W', 'West'], ['n', '北', 'N', 'North']];
  seats.forEach(([cls, ch, letter, name], i) => {
    const html = look.windTile(i);
    assert.match(html, new RegExp(`class="wt wt-${cls}"`));
    assert.match(html, new RegExp(`<b>${ch}</b><i>${letter}</i>`));
    assert.match(html, new RegExp(`aria-label="${name}"`), 'a screen reader hears the wind');
    assert.match(html, new RegExp(`class="wl" aria-hidden="true">${letter}<`),
      'the letter stands beside it, for anyone who does not read the character');
  });
  assert.equal(look.windTile(9), '', 'no seat, no tile');
});

test('each wind has the colour of its direction, and the tile shows it', () => {
  // The Four Symbols: Azure Dragon east, Vermilion Bird south, White Tiger
  // west, Black Tortoise north.
  const token = (name) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`, 'i'))[1].toLowerCase();
  assert.equal(token('east'), token('jade'), 'east is jade');
  assert.equal(token('south'), token('vermilion'), 'south is vermilion');
  assert.equal(token('north'), '#111111', 'north is ink');
  for (const k of ['e', 's', 'w', 'n']) {
    assert.match(look.LOOK_CSS, new RegExp(`\\.wt\\.wt-${k} \\{ --seat: var\\(--`));
  }
});

test('without a font for the characters, the tiles fall back to letters', () => {
  assert.match(look.LOOK_CSS, /html\.no-cjk \.wt b, html\.no-cjk \.seal b \{ display: none; \}/);
  assert.match(look.LOOK_CSS, /html\.no-cjk \.wt i, html\.no-cjk \.seal i \{ display: inline;/);
});

/* --------------------------------------------- lanterns, seals and coins */

test('the lantern row lights qualifying and finals apart', () => {
  const lit = (html) => (html.match(/<svg class="lantern lit"/g) || []).length;
  const all = (html) => (html.match(/<svg class="lantern/g) || []).length;

  const mid = look.lanternRow({ done: 2, planned: 4, finalsDone: 0, finals: 2 });
  assert.equal(all(mid), 6);
  assert.equal(lit(mid), 2);
  assert.match(mid, /aria-label="2 of 6 hanchan complete"/);
  assert.match(mid, /<span class="gap"><\/span>/, 'the finals stand apart');

  // A hanchan more than planned lights another qualifying lantern, not a final's.
  const extra = look.lanternRow({ done: 5, planned: 4, finalsDone: 0, finals: 2 });
  const [qualifying] = extra.split('<span class="gap">');
  assert.equal(lit(qualifying), 5);
  assert.equal(all(extra), 7);

  assert.equal(look.lanternRow({ done: 0, planned: 0 }), '', 'nothing planned, nothing drawn');
  assert.equal(look.lanternRow({ done: 0, planned: 40 }), '', 'too many to be worth drawing');
});

test('a seal is stamped for a checked table and for the champion', () => {
  assert.match(look.seal('done'), /<b>完<\/b>/);
  assert.match(look.seal('done'), /aria-hidden="true"/, 'the word beside it says verified');
  assert.match(look.seal('win'), /<b>勝<\/b>/);
  assert.match(look.seal('win'), /aria-label="Champion"/);
});

test('coins go to the top three only', () => {
  assert.match(look.coin(1), /coin c1/);
  assert.match(look.coin(3), /coin c3/);
  assert.equal(look.coin(4), '');
  assert.equal(look.coin(0), '');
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
  assert.match(shown(going), /<li class="mist">/, 'below the cut is in the mist');
  assert.match(shown(going), /coin c1/);
});

/* ------------------------------------------------------- the colours */

/* The tokens a block of CSS sets, with var(--x) aliases followed. */
function tokens(block) {
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)) out[m[1]] = m[2].toLowerCase();
  for (const m of block.matchAll(/--([\w-]+):\s*var\(--([\w-]+)\)/g)) out[m[1]] = `@${m[2]}`;
  return out;
}
const day = tokens(css.slice(css.indexOf(':root {'), css.indexOf(':root[data-theme="light"]')));
const darkAt = css.indexOf(':root[data-theme="dark"] {');
const night = { ...day, ...tokens(css.slice(darkAt, css.indexOf('}', darkAt))) };
for (const t of [day, night]) {
  for (const k of Object.keys(t)) if (String(t[k]).startsWith('@')) t[k] = t[t[k].slice(1)];
}

test('the room display\'s night is the app\'s night', () => {
  // The display is a window of its own with its own copy of the colours. A
  // tile, a seal or a coin must be the same on the projector as on the laptop.
  const shell = displayShell('Cup');
  const shown = tokens(shell.slice(shell.indexOf(':root {'), shell.indexOf('}', shell.indexOf(':root {'))));
  const shared = Object.keys(shown).filter((k) => k in night);
  assert.ok(shared.length >= 15, `only ${shared.length} names in common`);
  const differ = shared.filter((k) => shown[k] !== night[k])
    .map((k) => `--${k}: display ${shown[k]}, app ${night[k]}`);
  assert.deepEqual(differ, [], differ.join('; '));
  const cjk = (s) => s.match(/--cjk:([^;]+);/)[1].replace(/\s+/g, ' ').trim();
  assert.equal(cjk(shell), cjk(css), 'the same fonts for the characters');
});

test('every colour pair the theme puts text on is readable, by day and by night', () => {
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  // WCAG AA: 4.5 for text, 3 for large text (the tile characters) and shapes.
  const PAIRS = [
    ['text', 'bg', 7], ['text', 'surface-2', 7], ['muted', 'surface', 4.5],
    ['muted', 'surface-2', 4.5], ['accent-text', 'accent', 4.5], ['jade', 'surface', 4.5],
    ['ok', 'ok-soft', 4.5], ['jade-ink', 'jade', 4.5], ['gold-text', 'surface', 4.5],
    ['warn', 'warn-soft', 4.5], ['danger', 'danger-soft', 4.5], ['danger', 'surface', 4.5],
    ['seal-text', 'vermilion', 4.5], ['east', 'tile-face', 3], ['south', 'tile-face', 3],
    ['west', 'tile-face', 3], ['north', 'tile-face', 3], ['vermilion', 'bg', 3],
    ['text', 'surface', 7], ['muted', 'bg', 4.5], ['accent', 'accent-soft', 4.5],
    ['wood-text', 'wood', 7], ['wood-text', 'wood-2', 7], ['wood-muted', 'wood', 4.5],
    ['wood-muted', 'wood-2', 4.5], ['lantern', 'wood', 4.5], ['lantern', 'wood-2', 4.5],
  ];
  const failing = [];
  for (const [name, t] of [['day', day], ['night', night]]) {
    for (const [fg, bg, min] of PAIRS) {
      const r = ratio(t[fg], t[bg]);
      if (r < min) failing.push(`${name}: --${fg} on --${bg} is ${r.toFixed(2)}:1, needs ${min}`);
    }
  }
  assert.deepEqual(failing, [], failing.join('; '));
});

test('by day and by night, the two copies of the night palette agree', () => {
  // Night is written twice: for a system that asks for it, and for a choice.
  const at = css.indexOf(':root:not([data-theme="light"]) {');
  const asked = tokens(css.slice(at, css.indexOf('}', at)));
  const chosen = tokens(css.slice(darkAt, css.indexOf('}', darkAt)));
  assert.deepEqual(asked, chosen);
});

test('the print views stay plain', () => {
  // Printed sheets are read on paper under bad light: black on white, letters
  // for the winds, nothing from the screen theme.
  const printing = fs.readFileSync(path.join(SRC, 'printing.js'), 'utf8');
  assert.doesNotMatch(printing, /RT\.look|require\('\.\/look/);
  assert.doesNotMatch(printing, /class="wt |class="seal|class="coin/);
});
