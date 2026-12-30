/* Score strips: a PDF of paper slips, six to a letter page, to cut and hand out.
 *
 * One strip per table, for the players to write their points on. Filled in with
 * the seating of a round, or blank to photocopy.
 *
 * It is a file rather than a page to print from, so there is no pop-up to be
 * blocked and nothing for a browser to rescale. Each page is drawn on a canvas,
 * which can show any name the computer has letters for, and wrapped in the
 * smallest PDF that will hold it. The top of this file is plain data and bytes
 * and runs anywhere; the drawing needs a browser.
 */
(function () {
'use strict';

/* eslint-disable no-undef */
const _scoring = (typeof require === 'function') ? require('./scoring.js') : window.RT.scoring;
const { SEAT_WINDS, SEAT_WIND_NAMES, ScoreRules } = _scoring;

/* US Letter, in points, of which there are 72 to an inch. */
const PAGE = { width: 612, height: 792 };
const PER_PAGE = 6;
const STRIP = PAGE.height / PER_PAGE;
const MARGIN = 32;

const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * What goes on each strip. With a round, one per scored table and blanks to fill
 * the last page, as spares. Without one, a page of blanks.
 */
function stripsFor(tournament, round = null) {
  const rules = ScoreRules.fromJSON(tournament.rules);
  const strip = (table) => ({
    event: tournament.name,
    round: round ? round.label : '',
    table: table ? String(table.tableNumber) : '',
    side: Boolean(table && table.side),
    seats: SEAT_WINDS.map((w, i) => ({
      wind: SEAT_WIND_NAMES[w],
      name: ((table && table.seats.find((s) => s.seatIndex === i)) || {}).name || '',
    })),
    total: commas(rules.tableTotal),
    // Riichi has sticks to leave on the table; Chinese Official does not.
    sticks: rules.scoringModel !== 'table_points',
  });
  const strips = round ? round.tables.filter((t) => !t.freePlay).map(strip) : [];
  do strips.push(strip(null)); while (strips.length % PER_PAGE);
  // Only as spares: not a page of nothing but blanks after a full one.
  if (round && strips.length > PER_PAGE && strips.slice(-PER_PAGE).every((s) => !s.table)) {
    strips.length -= PER_PAGE;
  }
  return strips;
}

/**
 * A PDF with one image to a page, each filling it.
 * @param images  { width, height, filter, color, bytes }, the bytes packed as `filter` says
 */
function pdfOf(images) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let length = 0;
  const put = (x) => {
    const bytes = typeof x === 'string' ? encoder.encode(x) : x;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (n, head, stream = null) => {
    offsets[n] = length;
    put(`${n} 0 obj\n`);
    if (stream === null) put(`<< ${head} >>\n`);
    else {
      put(`<< ${head} /Length ${stream.length} >>\nstream\n`);
      put(stream);
      put('\nendstream\n');
    }
    put('endobj\n');
  };

  put('%PDF-1.4\n');
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // says the file is not plain text
  const first = 3; // each page takes three objects: the page, its drawing, its image
  object(1, '/Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >>');
  object(2, `/Type /Pages /Count ${images.length} /Kids [${
    images.map((_, i) => `${first + i * 3} 0 R`).join(' ')}]`);
  images.forEach((im, i) => {
    const n = first + i * 3;
    object(n, `/Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] `
      + `/Contents ${n + 1} 0 R /Resources << /XObject << /P ${n + 2} 0 R >> >>`);
    object(n + 1, '', encoder.encode(`q ${PAGE.width} 0 0 ${PAGE.height} 0 0 cm /P Do Q`));
    object(n + 2, `/Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} `
      + `/ColorSpace /${im.color} /BitsPerComponent 8 /Filter /${im.filter}`, im.bytes);
  });
  const start = length;
  const count = offsets.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n += 1) put(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/* --------------------------------------------------------------- drawing */

const FONT = '"IBM Plex Sans", "Segoe UI", Helvetica, Arial, sans-serif';

/** One strip, with its top left corner at (0, top). */
function drawStrip(ctx, s, top) {
  const left = MARGIN;
  const right = PAGE.width - MARGIN;
  const write = (text, x, y, { size = 9, weight = 400, align = 'left', max = undefined } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillText(text, x, y, max);
    return ctx.measureText(text).width;
  };
  const line = (x1, y1, x2, y2, w = 0.6) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  // Which table, round and event, and what it has to add up to. All on one line:
  // at six to a page, the height is for the boxes that are written in.
  const y = top + 26;
  let x = left + write('Table', left, y, { size: 13, weight: 700 }) + 5;
  if (s.table) x += write(s.table, x, y, { size: 13, weight: 700 });
  else { line(x, y + 2, x + 34, y + 2); x += 34; }
  if (s.side) x += 5 + write('side table', x + 5, y, { size: 8 });
  x += 14;
  if (s.round) x += Math.min(110, write(s.round, x, y, { size: 10, weight: 500, max: 110 }));
  else {
    x += write('Round', x, y, { size: 10, weight: 500 }) + 4;
    line(x, y + 2, x + 40, y + 2);
    x += 40;
  }
  let r = right - write(`must total ${s.total}`, right, y, { size: 9, weight: 600, align: 'right' }) - 14;
  if (s.sticks) {
    r -= write('\u00d7 1,000', r, y, { size: 8.5, align: 'right' }) + 4;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(r - 28, y - 11, 28, 14);
    r -= 33;
    r -= write('Riichi sticks left', r, y, { size: 8.5, align: 'right' }) + 14;
  }
  if (r - x > 50) write(s.event, x + 14, y, { size: 8.5, max: r - x - 14 });

  // The four seats.
  const cols = [[left, 'Seat'], [left + 44, 'Player'], [left + 222, 'Final points'],
    [left + 338, 'Chombo / penalty'], [left + 424, 'Signature']];
  const head = top + 32;
  const row = 19.2;
  const body = head + 9;
  cols.forEach(([cx, name]) => write(name, cx + 5, head + 6.7, { size: 6.5, weight: 600 }));
  s.seats.forEach((seat, i) => {
    const base = body + i * row + 13.5;
    write(seat.wind, left + 5, base, { size: 9.5, weight: 600 });
    write(seat.name, left + 49, base, { size: 10.5, max: 168 });
  });
  const foot = body + 4 * row;
  ctx.lineWidth = 0.8;
  ctx.strokeRect(left, head, right - left, foot - head);
  for (let i = 0; i < 4; i += 1) line(left, body + i * row, right, body + i * row);
  cols.slice(1).forEach(([cx]) => line(cx, head, cx, foot));
  ctx.lineWidth = 1.6; // the one box that has to be filled in
  ctx.strokeRect(cols[2][0], body, cols[3][0] - cols[2][0], foot - body);
}

/** A page of strips, on a canvas at `dpi`. */
function drawPage(canvas, strips, dpi) {
  const scale = dpi / 72;
  canvas.width = Math.round(PAGE.width * scale);
  canvas.height = Math.round(PAGE.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  strips.forEach((s, i) => drawStrip(ctx, s, i * STRIP));
  // Where to cut. Every strip is the same height, so a stack cuts together.
  ctx.strokeStyle = '#888';
  ctx.lineWidth = 0.7;
  ctx.setLineDash([5, 4]);
  for (let i = 1; i < PER_PAGE; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, i * STRIP);
    ctx.lineTo(PAGE.width, i * STRIP);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  return ctx;
}

/** The canvas as an image a PDF can hold: grey and lossless, or a JPEG if it must be. */
async function packed(canvas, ctx) {
  const { width, height } = canvas;
  if (typeof CompressionStream === 'function') {
    const { data } = ctx.getImageData(0, 0, width, height);
    const grey = new Uint8Array(width * height);
    for (let i = 0; i < grey.length; i += 1) grey[i] = data[i * 4]; // it is all grey already
    const stream = new Blob([grey]).stream().pipeThrough(new CompressionStream('deflate'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    return { width, height, filter: 'FlateDecode', color: 'DeviceGray', bytes };
  }
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', 0.92); });
  return {
    width, height, filter: 'DCTDecode', color: 'DeviceRGB',
    bytes: new Uint8Array(await blob.arrayBuffer()),
  };
}

/** The strips as a PDF, ready to save. */
async function stripsPdf(strips, { dpi = 300 } = {}) {
  // Asked for by the words themselves, so that the right parts of the font load.
  const words = strips.flatMap((s) => [s.event, s.round, ...s.seats.map((x) => x.name)]).join('');
  await Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(`${w} 12px "IBM Plex Sans"`,
    `${words}Table 0123456789`))).catch(() => { /* another font will do */ });
  const canvas = document.createElement('canvas');
  const images = [];
  for (let i = 0; i < strips.length; i += PER_PAGE) {
    const ctx = drawPage(canvas, strips.slice(i, i + PER_PAGE), dpi);
    images.push(await packed(canvas, ctx));
  }
  return new Blob([pdfOf(images)], { type: 'application/pdf' });
}

const API = { PAGE, PER_PAGE, stripsFor, pdfOf, stripsPdf };

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') {
  window.RT = window.RT || {};
  window.RT.strips = API;
}
}());
