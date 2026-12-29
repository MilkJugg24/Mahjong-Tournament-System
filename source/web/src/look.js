/* The drawings: mahjong tiles.
 *
 * One motif for the whole program. A seat's wind is a tile with its character.
 * A table, or a hanchan, is a tile that turns over: face down while it is still
 * to be played, face up once its scores are in, and ticked once they have been
 * checked. The words always stand beside it, so nobody has to know the code.
 *
 * Shared by the app (ui.js) and the room display (display.js), with the CSS
 * that draws them. The CSS lives here rather than in style.css because the
 * room display is a window of its own with its own styles: ui.js puts LOOK_CSS
 * into the page when it starts, and display.js puts it into the display's.
 * Colours come from custom properties each page defines.
 *
 * The characters are our own lettering, in the bold, slanted brush manner of the
 * tiles most riichi players know. source/tools/tile-lettering.py draws them. As
 * outlines they need no font, and look the same on every computer.
 */
(function () {
'use strict';

const WIND_KEYS = ['E', 'S', 'W', 'N'];
const WIND_NAMES = { E: 'East', S: 'South', W: 'West', N: 'North' };

/* Each in a box 100 wide and 130 tall, from tools/tile-lettering.py. */
const GLYPHS = {
  // 東
  E: 'M44.9 22.1L20.5 26.4L19.1 28.2L19.4 30.5L20.5 31.6L22 32L44.7 29.2L44.6 37L28.5 40.4L27.1 39.7L2'
    + '4.9 39.7L22.2 41.8L21.6 44L27.1 61L31.5 79L34 80.9L36 80.9L38.5 79L38.9 76.1L43.6 75.2L35.5 85.6'
    + 'L30.3 90.6L22.8 95.4L3.8 105.9L2.7 107.4L2.7 108.6L3.8 110.1L5.6 110.3L29.9 100.7L35.2 97.8L38.2'
    + ' 95.6L44.2 89.3L44 126L44.4 127.5L45.5 128.6L47.8 128.9L49.1 128.1L49.9 126.8L53.5 109.8L55.4 96'
    + '.3L56.1 84.2L62.1 90.9L67.9 96L74.8 100.7L80.8 103.3L83.7 104.1L88.5 104.5L97.7 103.5L99.3 102.3'
    + 'L99.5 100.3L98.8 99.2L95.9 96.8L88.8 91.7L83 89.1L71.7 85.3L66.1 81.8L56 74.5L56 72.9L59.6 72.3L'
    + '60.7 74.3L61.7 75L64 75.6L66.3 75L68 73.3L74.2 53.4L78 33L77.8 31.4L76.2 28.8L75 27.8L72 27L70.4'
    + ' 27.2L55.7 33.2L56.3 27L78.6 21.5L80.5 19.6L81 18.3L81 15.7L79.7 13.3L77.3 12L74.7 12L57.2 18.3L'
    + '57.5 11L57 7.4L55.8 4.4L54.2 2.1L52.2 0.6L50.1 -0.2L46.9 -0.1L43.8 0.9L42.9 1.8L42.6 3L44.7 7.8Z'
    + 'M37.6 70.3L35.4 61L44.5 59.4L44.4 69ZM55.6 57.3L62.7 56L60.6 65.3L55.9 66.4ZM31.7 47.7L44.6 44.7'
    + 'L44.5 53.2L33.9 55.5ZM55.4 42.3L65.2 40.4L64.1 48.9L55.5 50.8Z',
  // 南
  S: 'M49.5 21.4L33.5 25.4L32.1 27.2L32.4 29.5L33.5 30.6L35 31L49.1 28.8L48.2 39.2L30.9 47.1L22.5 51.6'
    + 'L4.7 62.7L3.7 63.7L3.5 65.7L4.7 67.3L6.7 67.5L18.9 61.5L17.7 67.8L17.6 72L18.8 80.7L21.4 91.9L23'
    + '.6 99.2L26.4 105.9L31.4 114.5L32.5 115.6L34 116L35.5 115.6L36.6 114.5L36.9 112.2L28.9 83.9L26.4 '
    + '72L26.6 66.3L28.7 56.9L61.1 45L70.3 51.8L75.6 56.4L79.8 61.1L84.4 67.4L79.5 86.4L77.9 90.5L75 96'
    + 'L65.1 110.6L60.8 115.6L55.6 116.6L54.3 118.3L54.3 119.7L55 121L58.4 123.5L61.2 124.5L64.7 124.4L'
    + '67.3 123.5L69.8 121.8L77.4 114.6L84.8 105.6L90.1 97.5L93.2 90L95.2 83.6L98.8 67.8L98.8 64.2L96.9'
    + ' 61.1L87.5 50.5L77.4 42.5L63.4 33.8L60.6 33.8L56.8 35.4L58.1 26.9L73.2 22.6L75.4 21.4L76.6 19.2L'
    + '76.6 16.8L76.2 15.6L74.4 13.8L73.2 13.4L70.8 13.4L61.5 17.2L62.5 14L62.8 11.1L62.4 8.3L61.3 5.8L'
    + '59.5 3.7L57.4 2.3L54.3 1.2L49.4 0.7L47.9 1.8L47.6 3L49.4 10ZM63.2 52.2L57.3 65.3L57.6 67.4L59.3 '
    + '68.7L60.7 68.7L62 68L69.5 57L70 55L68.8 52.2L66 51ZM39 60L41.7 70.9L44 72.7L46.9 72.3L48.7 70L48'
    + '.7 68L44.6 58.5L43.5 57.4L41.2 57.1L39.9 57.9ZM57.6 69.9L55.9 68.7L54.1 68.7L52.6 69.6L51.7 71.4'
    + 'L36.6 75.6L35.6 76.6L35.2 78L36 80L38 80.8L51.4 78L51.1 86.6L37.3 90.3L35.6 91.6L35.2 93L36 95L3'
    + '8 95.8L50.8 93.1L50.3 111L51.3 112.7L54 113.8L56.7 112.7L57.7 111L58.1 91.5L71.9 88.5L74.1 86.8L'
    + '74.6 85L73.5 82.5L71 81.4L58.2 84.7L58.3 76.4L72.8 73.1L74.5 70.9L74.5 69.1L73.5 67.5L71.9 66.5L'
    + '70.1 66.5Z',
  // 西
  W: 'M35.2 16.4L4.3 22.5L3.2 23.2L2.4 25L3.2 26.8L5 27.6L39.4 22.4L39.7 39.8L16.4 43.6L14.1 41.9L11.9'
    + ' 41.9L10 43L8.9 44.9L9.3 49L14.9 72.1L25.5 108L27 109.5L29 110L31 109.5L32.9 107L68 103.9L68.7 1'
    + '06.5L70.5 108.3L73 109L75.5 108.3L77.3 106.5L84.2 92.1L89.8 79.1L92.4 71.7L94.9 60.2L98.2 35L98 '
    + '33.4L96.4 30.6L93.6 29L92 28.8L63.6 35L64.6 18L64.3 16.7L72.1 14.9L78.3 14.4L82.2 15.4L90.3 19.2'
    + 'L94.5 19.8L96.9 19.6L98.8 18.8L99.8 16.7L100.1 14.8L99.2 11.6L97.9 9.7L96.1 8.1L90.2 5.1L85.7 3.'
    + '8L78.3 3.3L69.4 5.1L46.6 13.5ZM39.8 47.5L38.2 99.3L31.6 100.2L18.6 50.9ZM43.8 98.6L46 64L46.5 46'
    + '.5L56.4 45.2L54.2 97.2ZM46.5 38.6L46.5 21.2L57.4 18.6L56.7 36.5ZM59.9 96.4L63.1 44.4L84.6 42L79.'
    + '6 68.3L70.9 94.9Z',
  // 北
  N: 'M23.9 48.7L9.9 53.9L9 56L9.9 58.1L12 59L23.1 57.9L27.7 56.8L36.3 53.3L36.2 76.9L16 88.4L5.8 94.9'
    + 'L1.1 99.5L-0.7 103.3L-0.7 104.7L0.6 106.4L2 106.8L5.2 106.1L9.3 104.4L17.5 98.7L36.2 84.4L36.3 1'
    + '08.7L37.6 110.4L39.7 110.7L41 110L41.7 108.7L45.2 78.2L46.2 61.9L46.4 44.9L46.1 34.5L45.2 28.9L4'
    + '4.3 26.4L43 24.7L41.5 23.6L39 22.9L35.7 23.7L34.5 25.3L34.5 26.7L35.8 28.6L36.1 30.1L36.3 45.9ZM'
    + '82.9 42.8L67.5 58L69.8 23.9L69.9 15.2L69.4 10.3L67.4 4.8L65.5 2.7L62.1 1L58.9 1.1L55.3 3.3L54.6 '
    + '5L56.1 8.1L56.4 12L56.4 92L58.1 100.1L59.8 104.6L61.5 107.3L63.7 109.4L66.4 110.8L70 111.8L76.4 '
    + '112.4L88.1 111.4L93.3 109.7L95.8 108L97.7 105.7L99.4 101.1L99.6 96L99.3 94.7L97.7 93.5L96.3 93.5'
    + 'L90.7 97L88.3 97.6L76.4 99.5L70.3 99.4L69.2 97.1L67.6 91L67.3 67.4L80.4 58.2L90.9 49.3L92.8 46.8'
    + 'L93.8 44.4L93.9 42.4L93.3 39.7L92.3 38.7L91 38.4L86.8 39.8Z',
};

/**
 * A seat's wind as a tile, with its letter beside it for anyone who does not
 * read the character. Screen readers get the wind's name.
 */
function windTile(seatIndex) {
  const k = WIND_KEYS[seatIndex];
  if (!k) return '';
  return `<span class="wt" role="img" aria-label="${WIND_NAMES[k]}" title="${WIND_NAMES[k]}">`
    + `<svg viewBox="0 0 100 130" aria-hidden="true"><path fill-rule="evenodd" d="${GLYPHS[k]}"/></svg></span>`
    + `<span class="wl" aria-hidden="true">${k}</span>`;
}

/**
 * Where a table or a hanchan stands, as a tile: 'down' while it is to be
 * played, 'up' (a one of pins) once played, 'done' once checked. Always beside words that say
 * the same.
 */
function stateTile(state = 'down') {
  const up = '<rect class="back" x="1" y="3" width="14" height="16" rx="2.6"/>'
    + '<rect class="face" x="1" y="1" width="14" height="15.6" rx="2.6"/>';
  const inside = {
    down: '<rect class="hid" x="1.6" y="1.6" width="12.8" height="16.8" rx="2.4"/>',
    up: `${up}<circle class="pin" cx="8" cy="8.8" r="3.9"/><circle class="dot" cx="8" cy="8.8" r="1.5"/>`,
    done: `${up}<path class="tick" d="M4.4 9l2.6 2.9 4.8-6"/>`,
  };
  return `<svg class="st ${state}" viewBox="0 0 16 20" aria-hidden="true">${inside[state]}</svg>`;
}

/**
 * The event's hanchan as a row of tiles, turned up as each is completed, with
 * the finals after a small gap.
 *
 * Qualifying and finals are counted apart, so an event that plays a hanchan
 * more than it planned turns up an extra qualifying tile rather than one of
 * the finals'. Empty when there is nothing sensible to draw.
 */
function progressRow({
  done = 0, planned = 0, finalsDone = 0, finals = 0,
} = {}) {
  const q = Math.max(planned, done);
  const f = Math.max(finals, finalsDone);
  if (q + f === 0 || q + f > 30) return '';
  const row = (n, of) => Array.from({ length: of },
    (_, i) => stateTile(i < n ? 'up' : 'down')).join('');
  return `<span class="prow" role="img" aria-label="${done + finalsDone} of ${planned + finals}`
    + ` hanchan complete">${row(done, q)}${f ? `<span class="gap"></span>${row(finalsDone, f)}` : ''}`
    + '</span>';
}

/* The drawings' own rules. Sizes are in em, so each scales with the text it
 * sits in: a tile in a table card and a tile on a projector are the same tile.
 *
 * The three text strengths are here too, so the choice made in Settings
 * reaches the room display. Standard is the palette itself. */
const LOOK_CSS = `
:root[data-text="soft"] { --text: #b6b5ab; --muted: #8f9a92; --tile-face: #c2bfb1; --jade-deep: #256a50; }
:root[data-text="strong"] { --text: #eae8dd; --muted: #b9c3bc; --tile-face: #e6e2d3; }

.wt { display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 1.32em; height: 1.74em; margin-bottom: .16em;
  background: var(--tile-face); border-radius: .24em;
  box-shadow: 0 .17em 0 -.01em var(--jade-deep); }
.wt svg { width: 1.12em; height: 1.46em; fill: var(--tile-ink); }
.wl { flex: none; width: 1em; margin-left: .4em; text-align: center; font-weight: 600; font-size: .85em;
  color: var(--muted); }

.st { width: .96em; height: 1.2em; flex: none; vertical-align: -.22em; }
.st .hid { fill: var(--jade-soft); stroke: var(--border-strong); stroke-width: 1.1; }
.st .back { fill: var(--jade-deep); }
.st .face { fill: var(--tile-face); }
.st .pin { fill: none; stroke: var(--tile-ink); stroke-width: 1.7; }
.st .dot { fill: var(--tile-red); }
.st .tick { fill: none; stroke: var(--jade-deep); stroke-width: 2.2;
  stroke-linecap: round; stroke-linejoin: round; }

.prow { display: inline-flex; align-items: center; gap: .2em; vertical-align: middle; }
.prow .st { width: .8em; height: 1em; }
.prow .gap { width: .45em; }
`;

const API = {
  windTile, stateTile, progressRow, LOOK_CSS,
};

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') {
  window.RT = window.RT || {};
  window.RT.look = API;
}
}());
