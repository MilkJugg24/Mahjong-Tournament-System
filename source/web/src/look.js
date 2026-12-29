/* The drawings: wind tiles, lanterns, seals, coins and the taiji.
 *
 * Small pieces of markup and inline SVG, drawn from scratch for this program,
 * shared by the app (ui.js) and the room display (display.js), with the CSS
 * that draws them. The CSS lives here rather than in style.css because the
 * room display is a window of its own with its own styles: ui.js puts LOOK_CSS
 * into the page when it starts, and display.js puts it into the display's, so
 * a tile is drawn by the same rules in both.
 *
 * Colours come from custom properties the page defines -- style.css for the
 * app, display.js for the room display -- so the same tile works by day and by
 * night. Nothing here moves unless the reader's system allows motion.
 */
(function () {
'use strict';

const WIND_KEYS = ['E', 'S', 'W', 'N'];
const WIND_NAMES = { E: 'East', S: 'South', W: 'West', N: 'North' };
const WIND_CHARS = { E: '東', S: '南', W: '西', N: '北' };

/**
 * A seat's wind as a mahjong tile, in the seat's colour.
 *
 * The letter stands beside the tile, for anyone who does not read the
 * character. Where the computer has no font for the character (see
 * hasCjkFont) the tile shows the letter itself, and the one beside it goes.
 * Screen readers get the wind's name.
 */
function windTile(seatIndex) {
  const k = WIND_KEYS[seatIndex];
  if (!k) return '';
  return `<span class="wt wt-${k.toLowerCase()}" role="img" aria-label="${WIND_NAMES[k]}"`
    + ` title="${WIND_NAMES[k]}"><b>${WIND_CHARS[k]}</b><i>${k}</i></span>`
    + `<span class="wl" aria-hidden="true">${k}</span>`;
}

/** A paper lantern, unlit or lit. Always beside words that say the same. */
function lantern(lit = false) {
  return `<svg class="lantern${lit ? ' lit' : ''}" viewBox="0 0 16 20" aria-hidden="true">`
    + '<rect class="cap" x="5" y="1" width="6" height="2" rx=".6"/>'
    + '<ellipse class="body" cx="8" cy="9.6" rx="6" ry="6"/>'
    + '<path d="M8 3.6v12M5.2 4.4c-1.7 3-1.7 7.4 0 10.4M10.8 4.4c1.7 3 1.7 7.4 0 10.4"/>'
    + '<rect class="cap" x="5" y="15.4" width="6" height="1.8" rx=".6"/>'
    + '<path d="M8 17.2V19.6"/></svg>';
}

/* A seal's character, and what to show where there is no font for it. */
const SEALS = {
  done: { ch: '完', alt: '✓', name: '' }, // complete: a result checked
  win: { ch: '勝', alt: '★', name: 'Champion' }, // victory
};

/** A vermilion seal, stamped. 'done' for a checked result, 'win' for the champion. */
function seal(kind = 'done') {
  const s = SEALS[kind] || SEALS.done;
  const label = s.name ? ` role="img" aria-label="${s.name}" title="${s.name}"` : ' aria-hidden="true"';
  return `<span class="seal ${kind}"${label}><b>${s.ch}</b><i>${s.alt}</i></span>`;
}

/** A gold, silver or bronze cash coin for places one to three; nothing below. */
function coin(rank) {
  return rank >= 1 && rank <= 3 ? `<span class="coin c${rank}" aria-hidden="true"></span>` : '';
}

/**
 * The event's hanchan as a row of lanterns, lit as each is completed, with the
 * finals after a small gap.
 *
 * Qualifying and finals are counted apart, so an event that plays a hanchan
 * more than it planned lights an extra qualifying lantern rather than one of
 * the finals'. Empty when there is nothing sensible to draw.
 */
function lanternRow({
  done = 0, planned = 0, finalsDone = 0, finals = 0,
} = {}) {
  const q = Math.max(planned, done);
  const f = Math.max(finals, finalsDone);
  if (q + f === 0 || q + f > 30) return '';
  const lit = (n, of) => Array.from({ length: of }, (_, i) => lantern(i < n)).join('');
  return `<span class="lanterns" role="img" aria-label="${done + finalsDone} of ${planned + finals}`
    + ` hanchan complete">${lit(done, q)}${f ? `<span class="gap"></span>${lit(finalsDone, f)}` : ''}`
    + '</span>';
}

/**
 * Yin and yang, for score entry's check that the four scores balance.
 *
 * The ink half is the right half of the circle, plus the lower small circle,
 * less the upper one; the dots are the opposite colour in each small circle.
 * The ring is drawn last so its colour shows all the way round.
 */
const TAIJI = '<svg class="taiji" viewBox="-12 -12 24 24" aria-hidden="true">'
  + '<circle class="paper" r="11"/>'
  + '<path class="ink" d="M0 -11A11 11 0 0 1 0 11A5.5 5.5 0 0 1 0 0A5.5 5.5 0 0 0 0 -11Z"/>'
  + '<circle class="paper" cy="5.5" r="1.9"/>'
  + '<circle class="ink" cy="-5.5" r="1.9"/>'
  + '<circle class="ring" r="11"/></svg>';

/**
 * Whether this computer has a font that can draw the wind characters.
 *
 * A character no font can draw comes out as the missing-glyph box. Draw a
 * character that no font has, and the wind characters, and compare the
 * pixels: if the winds look exactly like the missing one, they are missing
 * too, and the tiles should show letters.
 */
function hasCjkFont(doc) {
  try {
    const canvas = doc.createElement('canvas');
    canvas.width = 40;
    canvas.height = 40;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return true;
    const draw = (ch) => {
      ctx.clearRect(0, 0, 40, 40);
      ctx.font = '32px sans-serif';
      ctx.fillText(ch, 2, 32);
      return ctx.getImageData(0, 0, 40, 40).data.join(',');
    };
    const missing = draw('\u0378'); // unassigned: no font has it
    return ['東', '北'].every((ch) => draw(ch) !== missing);
  } catch {
    return true;
  }
}

/* The drawings' own rules. Sizes are in em, so each scales with the text it
 * sits in: a tile in a table card and a tile on a projector are the same tile. */
const LOOK_CSS = `
.wt { --seat: var(--north); --back: var(--north);
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 1.32em; height: 1.62em; margin-bottom: .18em;
  font-family: var(--cjk); font-weight: 700; font-size: .95em; line-height: 1;
  color: var(--seat); background: var(--tile-face);
  border: 1px solid var(--tile-edge); border-radius: .2em;
  box-shadow: 0 .17em 0 -.01em var(--back), 0 .22em .32em rgba(0, 0, 0, .25); }
.wt.wt-e { --seat: var(--east); --back: var(--east); }
.wt.wt-s { --seat: var(--south); --back: var(--south); }
.wt.wt-w { --seat: var(--west); --back: var(--west-back); }
.wt.wt-n { --seat: var(--north); --back: var(--north); }
.wl { flex: none; width: 1em; margin-left: .4em; text-align: center; font-weight: 600; font-size: .85em;
  color: var(--muted); }
html.no-cjk .wl { display: none; }
.wt b, .seal b { font-weight: 700; }
.wt i, .seal i { display: none; font-style: normal; }
html.no-cjk .wt b, html.no-cjk .seal b { display: none; }
html.no-cjk .wt i, html.no-cjk .seal i { display: inline; font-family: var(--serif); }

.lantern { width: .95em; height: 1.2em; flex: none; vertical-align: -.22em;
  fill: none; stroke: currentColor; stroke-width: 1.1; stroke-linecap: round; }
.lantern .cap { fill: currentColor; stroke: none; }
.lantern.lit { color: var(--gold-text); }
.lantern.lit .body { fill: var(--gold); }
.lanterns { display: inline-flex; align-items: flex-end; gap: .22em; vertical-align: middle;
  color: var(--border-strong); }
.lanterns .lantern { width: .78em; height: 1em; }
.lanterns .gap { width: .45em; }

.seal { display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 1.5em; height: 1.5em;
  font-family: var(--cjk); font-size: .9em; line-height: 1;
  color: var(--seal-text); background: var(--vermilion);
  border-radius: .16em; transform: rotate(-5deg);
  box-shadow: inset 0 0 0 .1em var(--vermilion), inset 0 0 0 .17em var(--seal-text); }
.seal.win { font-size: 1em; margin-left: .45em; vertical-align: -.25em; }

.coin { --coin: #d4a72c;
  display: inline-block; position: relative; width: .95em; height: .95em;
  margin-right: .4em; vertical-align: -.13em; border-radius: 50%; background: var(--coin);
  box-shadow: inset 0 0 0 .08em rgba(0, 0, 0, .22), inset 0 .1em 0 rgba(255, 255, 255, .35); }
.coin::after { content: ''; position: absolute; inset: 32%;
  background: var(--surface); box-shadow: 0 0 0 .05em rgba(0, 0, 0, .3); }
.coin.c2 { --coin: #b6bdc5; }
.coin.c3 { --coin: #b47a42; }

.taiji { width: 1.7em; height: 1.7em; flex: none; transform: rotate(var(--tilt, 0deg)); }
.taiji .paper { fill: var(--surface); }
.taiji .ink { fill: var(--text); }
.taiji .ring { fill: none; stroke: var(--text); stroke-width: 1; }

@media (prefers-reduced-motion: no-preference) {
  .lantern.lit { filter: drop-shadow(0 0 2px var(--gold)); }
  .taiji { transition: transform .55s cubic-bezier(.3, 1.35, .5, 1); }
}
`;

const API = {
  WIND_CHARS, windTile, lantern, seal, coin, lanternRow, TAIJI, hasCjkFont, LOOK_CSS,
};

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') {
  window.RT = window.RT || {};
  window.RT.look = API;
}
}());
