/* The score strips: what goes on them, and the PDF that carries them. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { TournamentStore } = require('../src/store.js');
const { PER_PAGE, stripsFor, pdfOf } = require('../src/strips.js');

function store(players, rules = {}) {
  const s = new TournamentStore();
  s.create('Strip Cup', { rules, config: { seating: { iterations: 500, restarts: 1, timeBudget: 0.5 } } });
  s.addPlayersBulk(Array.from({ length: players }, (_, i) => `Player ${i + 1}`).join('\n'));
  return s;
}

test('a strip for every table, with its players in seat order', () => {
  const s = store(12);
  const round = s.generateRound();
  const strips = stripsFor(s.doc, round);
  assert.equal(strips.length, PER_PAGE, 'three tables and three spares fill one page');
  assert.deepEqual(strips.map((x) => x.table), ['1', '2', '3', '', '', '']);
  const want = [...round.tables[0].seats].sort((a, b) => a.seatIndex - b.seatIndex).map((x) => x.name);
  assert.deepEqual(strips[0].seats.map((x) => x.name), want);
  assert.deepEqual(strips[0].seats.map((x) => x.wind), ['East', 'South', 'West', 'North']);
  assert.equal(strips[0].total, '120,000');
  assert.equal(strips[0].round, 'Hanchan 1');
});

test('a full page is not followed by a page of nothing but blanks', () => {
  const s = store(PER_PAGE * 4);
  assert.equal(stripsFor(s.doc, s.generateRound()).length, PER_PAGE);
  const more = store(PER_PAGE * 4 + 4);
  assert.equal(stripsFor(more.doc, more.generateRound()).length, PER_PAGE * 2);
});

test('blank strips make one page, with the event and its total', () => {
  const strips = stripsFor(store(4, { startingPoints: 25000, goalPoints: 30000 }).doc);
  assert.equal(strips.length, PER_PAGE);
  assert.ok(strips.every((x) => !x.table && !x.round && x.seats.every((y) => !y.name)));
  assert.equal(strips[0].event, 'Strip Cup');
  assert.equal(strips[0].total, '100,000');
});

test('Chinese Official has no riichi sticks to leave', () => {
  assert.equal(stripsFor(store(4).doc)[0].sticks, true);
  assert.equal(stripsFor(store(4, { scoringModel: 'table_points' }).doc)[0].sticks, false);
});

test('side tables get a strip that says so, free play gets none', () => {
  const s = store(4);
  const seats = [0, 1, 2, 3].map((seatIndex) => ({ seatIndex, name: `P${seatIndex}` }));
  const strips = stripsFor(s.doc, { label: 'Final', tables: [
    { tableNumber: 1, seats }, { tableNumber: 2, seats, side: true }, { tableNumber: 3, seats, freePlay: true }] });
  assert.deepEqual(strips.map((x) => [x.table, x.side]), [['1', false], ['2', true], ...Array(PER_PAGE - 2).fill(['', false])]);
});

test('the PDF is well formed: every object is where its index says', () => {
  const image = (n) => ({ width: 2, height: 2, filter: 'FlateDecode', color: 'DeviceGray', bytes: new Uint8Array(n) });
  const bytes = pdfOf([image(9), image(200)]);
  const text = Buffer.from(bytes).toString('latin1');
  assert.match(text, /^%PDF-1\.4/);
  assert.match(text, /%%EOF\n$/);
  assert.match(text, /\/Count 2 /);
  assert.equal((text.match(/\/MediaBox \[0 0 612 792\]/g) || []).length, 2, 'US Letter');
  const at = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(at, at + 4), 'xref');
  const rows = text.slice(at).match(/^\d{10} 00000 n $/gm);
  assert.equal(rows.length, 8);
  rows.forEach((r, i) => assert.equal(text.slice(Number(r.slice(0, 10))).split('\n')[0], `${i + 1} 0 obj`));
});
