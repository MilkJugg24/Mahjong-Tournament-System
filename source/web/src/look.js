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
 * The characters come from FluffyStuff's riichi-mahjong-tiles, which is in the
 * public domain (CC0): https://github.com/FluffyStuff/riichi-mahjong-tiles
 * tools/tile-artwork.py pulls them out. As outlines they need no font, and look
 * the same on every computer.
 */
(function () {
'use strict';

const WIND_KEYS = ['E', 'S', 'W', 'N'];
const WIND_NAMES = { E: 'East', S: 'South', W: 'West', N: 'North' };

/* Each a list of strokes, in a box 100 wide and 141 tall. */
const GLYPHS = {
  // 東
  E: [
    'M79.4 36.6C61.6 40.6 25.2 48.9 23.4 47.2C18.2 43.4 12.8 45.7 16 50.8C21.2 60.3 29.2 69.1 33 79'
      + '.5C33.8 81 34.5 81.2 35.2 81.2C46.4 81.4 54.3 78.7 65 77.7C66.7 77.6 68.9 79.6 70.2 79C71.3 78'
      + '.3 71.7 76 72 74.5C74.2 65.7 81 58 84.8 49.3C85.3 48.3 87.9 48.1 87.9 47.1C87.5 43.3 82.4 36.4'
      + ' 79.4 36.6ZM72 48.2C76 48.1 71.9 56.9 70.2 57.3C68.4 57.6 68.1 54.8 65.9 54.7C64.2 54.9 64.6 5'
      + '6.1 62.9 56.6C52.3 58.9 44.6 59.7 33.6 60.9C32.2 60.9 28.8 54.9 30.7 54.4C43.8 50.9 65.9 48.3 '
      + '72 48.2ZM66.7 65.6C68 68 65.8 70.4 64.2 70.6C54.6 72.2 39.2 74.9 38 73.5C37.1 72.5 35.4 69.7 3'
      + '5.7 67.8C39.2 66.5 65.2 62.8 66.7 65.6Z',
    'M44 2.2C38.1 -0.4 37.5 4.2 38.3 7.2C40.3 14.2 42.9 17.1 46.1 22C46.7 22.8 47.3 24.4 47.3 25.2L'
      + '46.4 97.2C46.4 99.5 46 106.6 44.6 105.5C39.4 101.2 37.9 98.8 29.5 87.6C25.9 82.4 23.1 85.2 27.'
      + '5 91.9C41.1 110.9 42.2 112.7 42.4 131.9C43 142 52.6 140.4 53.5 134C54.6 127.1 53 116 52.9 108.'
      + '4C52.7 79.3 52.6 53.5 57 25.3C57.9 20.9 64.4 17.3 67.9 16.1C69.5 15.5 71.2 11.2 68.2 11.1C60.1'
      + ' 10.1 51.5 5.7 44 2.2Z',
    'M33.4 34.8C24.3 34.3 31 40.2 33.1 40.1C44.5 39 63.2 36 74.8 33.2C75.6 33.2 74.7 27.2 69.2 26.6'
      + 'C67.5 26.5 67.8 27.5 65.9 28.3C57 30.4 41.5 35.3 33.4 34.8Z',
    'M36.9 73.1C30.5 86.5 24.6 91.3 5.2 100.4C-2.3 103.7 -1.8 108.6 7.3 105.2C32.1 94.8 37.2 88.3 4'
      + '1.3 75.7L36.9 73.1Z',
    'M52.3 73.3C60.2 83.4 71.1 110.4 77.1 106.4C81.9 103.1 88 102.7 90.6 103.5C94 104.5 94.2 106.2 '
      + '96.1 107.3C101.1 109.6 100 106.6 98.3 104C93.8 96.5 72.5 91.9 59.1 71.9L52.3 73.3Z',
  ],
  // 南
  S: [
    'M57.1 7.2C54.8 7 46.5 16.2 44.4 19.5C42.4 21.9 46 23.4 47.5 25.5C49.2 28.4 47.9 57.7 44.6 73.8'
      + 'L49.9 73C53.4 59.7 56 35.2 58.7 33C61.2 30.9 66.9 31.1 66.2 28.2C64.7 21.5 59.1 7.3 57.1 7.2Z',
    'M37 45.6C30.4 45.9 27 49.4 36.6 50.8C47.9 51.3 71.6 48.6 71.6 45.3C71.8 40.9 68.2 34.5 66.1 34'
      + '.5C64.5 34.6 61.1 36.7 60.8 39.3C60.5 42.4 43.1 45.2 37 45.6Z',
    'M47.9 64.1C56.8 60.4 63.8 56.8 72.2 52.1C75.2 50.5 77.9 53.7 77.3 55.8C76.9 57.2 72.5 65.4 76.'
      + '4 65.7C72.8 68.6 63.2 77.1 57.7 89.9L49.1 89.2C52.8 79.6 66.9 63.7 65.9 62.7C64.3 60.9 51.3 67'
      + '.5 48.5 66.7L47.9 64.1Z',
    'M14.9 80C28.8 72.3 59.6 65.3 84.4 64.9C87.5 64.7 95.1 83.6 95 86.9C94.8 96.2 79.3 118.5 69.6 1'
      + '32C67.6 134.3 63.1 133.7 60 131.7L43.6 120.5C41.9 119 42.5 116 45.3 117.7C49 120 56.6 123 60.7'
      + ' 123.6C64.6 124.1 77.4 92.8 78.2 87.5C78.6 85.1 75.6 73.5 70.1 73.1C32.9 74.6 20.5 85.9 15.5 8'
      + '6.4L14.9 80Z',
    'M6.9 66.7C4 67.6 5 71.3 5.4 73.6C8.8 89 21.4 118.4 24 120.1C31.8 124.6 34.8 121.6 34.7 118.2C3'
      + '4.3 115 24.2 88.1 17.8 73.9C15.7 69.3 10.2 65.9 6.9 66.7Z',
    'M18.7 59.5C13.9 57.2 15.5 53 21.9 55.5C36.5 61.1 42.1 70.5 46.8 89L41.5 90.5C36.9 73 31.4 66.5'
      + ' 18.7 59.5Z',
    'M36.7 97.9C31.2 100 32.2 91.5 35.9 90.4C61.6 82.1 62.8 82.8 67.1 84.6C71.2 86.3 72.7 92.4 67.2'
      + ' 92.1C56.4 91.4 48 93 36.7 97.9Z',
    'M37.8 103.6C34.2 104.5 35.3 110.1 38.9 109.3C48.2 107.3 54.7 106 64.2 104.6C67.1 104.1 67 96.6'
      + ' 64.4 95.4C60.9 94.3 60.5 96.7 59 97.6C54.7 99.8 46.1 101.3 37.8 103.6Z',
    'M45.6 91.5C46.3 100.7 47.3 111 46.2 120.3L52.2 123.7C53.3 113.1 54.5 101.1 53.7 90.5L45.6 91.5'
      + 'Z',
  ],
  // 西
  W: [
    'M9.1 39.1C6.2 39.5 2.7 35.4 6.8 34.3C20 31.4 64.8 23.6 69.9 21.3C74.4 19.8 84.7 27.8 91 31.5C9'
      + '5 34.1 93.2 37 90.1 38.3C87.7 39.1 73.2 40.5 65.5 39.5C64 39.3 64.5 35.4 61.2 34.8C46.1 31.8 2'
      + '4.5 37 9.1 39.1Z',
    'M64.7 38.7C64.3 39.9 64.1 41.7 63.3 42.1C61.7 42.7 60 42.3 59.1 43.7C57.8 46 50.1 52.3 44.7 57'
      + 'C43.2 58.3 40.6 57.4 40.5 54.9L40.4 64L44.3 63.8C47.6 61 56.7 51.4 60.8 51.3C64.1 51 67.9 49.9'
      + ' 68.8 47.5C69.5 45.4 67.3 43.9 67.5 42.7C67.8 41.3 70.5 39.9 71.4 39.9C72.9 39.8 65.1 37.3 64.'
      + '7 38.7Z',
    'M17 68.8C32.7 64.6 69.9 51.8 75.4 54.2C82.2 57.8 94.6 66.4 94.8 69.9C94.8 73.4 94.8 73.7 92.1 '
      + '76.6C88.2 80.9 75.4 102.2 73.5 110.5C73.1 112.5 73.4 116.6 72 118.2C70 120.7 45.4 117.9 29.3 1'
      + '17.2C23.9 117 21.4 110.9 29.5 110.7C39.8 110.5 57.4 110 59.5 107.2C61.4 104.5 74.4 74.8 74.4 7'
      + '1.6C74.5 69.5 71.2 64.8 69.2 63.5C66.9 61.6 33.4 72.8 18.6 75.1L17 68.8Z',
    'M10.4 73.2C14.6 82.1 23.7 98.7 27.3 114.6L37 113.9C34.6 101.9 28.8 81.5 23.1 71.5C12.8 53.7 1.'
      + '9 56 10.4 73.2Z',
    'M40.2 48.2C39.2 43 35.5 43.9 36 49.4L41.6 113.7L45.9 113.5L40.2 48.2Z',
    'M60.9 48.6H56.8L49.2 112.4H53.1L60.9 48.6Z',
  ],
  // 北
  N: [
    'M8.4 56.2C6.3 58.9 15.5 66 22.3 68.1C24.4 68.9 31.2 61.9 28.5 60.3C21.3 56.5 9.8 54.2 8.4 56.2'
      + 'Z',
    'M20.8 57.4C12.4 88.7 14.9 85.4 0.6 104.6C-1.8 110.5 5.8 115.5 9.6 113.3C14.7 109.8 20.5 105.9 '
      + '24.1 101.4C30.7 93.3 61 70.8 81.4 64.4C85.5 63.2 89.4 63.4 93.1 62.5C95.9 61.7 93.1 57.5 91.6 '
      + '56C86.3 50.4 77.1 47.2 74.1 49.4C72.8 50 74.7 59.2 73.1 60C57.6 67.6 28.8 87.2 15.8 97.3C15.3 '
      + '97.5 16.2 95.5 16.5 94.9C19.4 89.1 22.5 73 24.1 56.5C24.3 52.9 21.3 54.1 20.8 57.4Z',
    'M36.4 36.6C33.1 36.3 31.2 39.5 31.6 42.8C32 45.5 32 49 34.9 51.9C36.8 54.3 35.4 71.9 35.4 86.9'
      + 'C35.4 87.9 34.5 88.2 34.6 89.2C34.6 91.8 35.9 98.5 37.7 98.5C39.3 98.4 41.6 96 41.7 92.5C42.6 '
      + '75.8 44.1 53.9 45.4 51.1C47.1 47.6 50 48.5 50.2 45.2C50.7 40.5 43.9 37.6 36.4 36.6H36.4Z',
    'M60.1 20C56.5 20 49.3 30.1 49.3 32.2C49.3 35 56.2 37.5 56.1 41.5C55.9 64.7 49.8 101.8 54.5 107'
      + '.9C61.3 116.1 94.1 108.5 96.1 106.9C99.3 104.2 100.7 101.6 99.6 98.9C98.4 95.9 74.1 102.6 63.4'
      + ' 98.6C58.9 97 62 65.1 62.1 46.4C62.3 42.2 70.7 37.4 70.7 35.5C70.9 31.9 64.6 20.4 60.1 20Z',
  ],
};

/**
 * A seat's wind as a tile, with its letter beside it for anyone who does not
 * read the character. Screen readers get the wind's name.
 */
function windTile(seatIndex) {
  const k = WIND_KEYS[seatIndex];
  if (!k) return '';
  return `<span class="wt" role="img" aria-label="${WIND_NAMES[k]}" title="${WIND_NAMES[k]}">`
    + `<svg viewBox="0 0 100 141" aria-hidden="true">`
    + GLYPHS[k].map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join('') + '</svg></span>'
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
.wt svg { width: 1.14em; height: 1.61em; fill: var(--tile-ink); }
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
