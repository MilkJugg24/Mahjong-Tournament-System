/* Tournament operations, ported from tests/test_store.py. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { TournamentStore, StoreError, restMode } = require('../src/store.js');

const FAST = { seating: { iterations: 2000, restarts: 1, timeBudget: 1.0 } };

function newStore() {
  const store = new TournamentStore();
  store.create('Test Cup', { config: FAST });
  return store;
}

function addPlayers(store, n) {
  const lines = [];
  for (let i = 1; i <= n; i++) lines.push(`Player ${String(i).padStart(2, '0')},Club ${i % 3}`);
  return store.addPlayersBulk(lines.join('\n'));
}

function playRound(store, roundId, scores = [45000, 32000, 25000, 18000], riichi = 0) {
  const round = store.getRound(roundId);
  for (const table of round.tables) {
    if (table.freePlay) continue;
    const seats = table.seats.filter((s) => s.playerId);
    store.saveTable(roundId, table.tableNumber,
      seats.map((s, i) => ({ playerId: s.playerId, rawScore: scores[i] })),
      { riichiLeft: riichi });
  }
  return store.getRound(roundId);
}

/* -------------------------------------------------------- the tournament */

test('create and fetch', () => {
  const store = newStore();
  assert.equal(store.doc.name, 'Test Cup');
  assert.equal(store.doc.status, 'setup');
  assert.equal(store.rules.startingPoints, 30000);
});

test('a name is required', () => {
  assert.throws(() => new TournamentStore().create('   '), StoreError);
});

test('invalid rules are rejected before saving', () => {
  const store = newStore();
  assert.throws(() => store.update({ rules: { uma: ['15', '5', '-5'] } }));
  assert.equal(store.doc.rules.uma.length, 4); // untouched
});

/* ------------------------------------------------------------- players */

test('bulk add splits name and club', () => {
  const store = newStore();
  store.addPlayersBulk('Player 01, Club A\nPlayer 02\tClub B\n\n# comment');
  const players = store.listPlayers();
  assert.deepEqual(players.map((p) => p.name), ['Player 01', 'Player 02']);
  assert.equal(players[0].club, 'Club A');
  assert.equal(players[1].club, 'Club B');
});

test('duplicate names are skipped', () => {
  const store = newStore();
  store.addPlayersBulk('Player 01\nPlayer 01\nplayer 01');
  assert.equal(store.listPlayers().length, 1);
});

test('cannot delete a player who has played', () => {
  const store = newStore();
  addPlayers(store, 4);
  const round = store.generateRound();
  playRound(store, round.id);
  const pid = store.listPlayers()[0].id;
  assert.throws(() => store.deletePlayer(pid), /Withdraw/);
});

test('withdrawn players are not seated', () => {
  const store = newStore();
  const ids = addPlayers(store, 8);
  store.updatePlayer(ids[0].id, { status: 'withdrawn' });
  const round = store.generateRound();
  const seated = round.tables.flatMap((t) => t.seats.map((s) => s.playerId));
  assert.ok(!seated.includes(ids[0].id));
});

/* -------------------------------------------------------------- rounds */

test('needs enough players for a table', () => {
  const store = newStore();
  addPlayers(store, 3);
  assert.throws(() => store.generateRound(), StoreError);
});

test('cannot open two rounds at once', () => {
  const store = newStore();
  addPlayers(store, 8);
  store.generateRound();
  assert.throws(() => store.generateRound(), /still open/);
});

test('round numbers increment', () => {
  const store = newStore();
  addPlayers(store, 8);
  for (const expected of [1, 2, 3]) {
    const round = store.generateRound();
    assert.equal(round.number, expected);
    playRound(store, round.id);
    store.closeRound(round.id);
  }
});

test('byes are recorded with a score', () => {
  const store = newStore();
  addPlayers(store, 6); // 1 table + 2 sitting out
  const round = store.generateRound();
  assert.equal(round.byes.length, 2);
  assert.equal(round.byes[0].score, '0.0');
});

test('closing needs every table, or a force', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  assert.throws(() => store.closeRound(round.id), /no result yet/);
  assert.equal(store.closeRound(round.id, { force: true }).status, 'complete');
});

test('cannot reseat after scores are in', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id);
  assert.throws(() => store.reseatRound(round.id), StoreError);
});

test('cannot delete an earlier round first', () => {
  const store = newStore();
  addPlayers(store, 8);
  const first = store.generateRound();
  playRound(store, first.id);
  store.closeRound(first.id);
  store.generateRound();
  assert.throws(() => store.deleteRound(first.id), /backwards/);
});

test('swap seats', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  const a = round.tables[0].seats[0].playerId;
  const b = round.tables[1].seats[0].playerId;
  const after = store.swapSeats(round.id, a, b);
  assert.equal(after.tables[0].seats[0].playerId, b);
  assert.equal(after.tables[1].seats[0].playerId, a);
});

const placeOf = (round, pid) => {
  for (const t of round.tables) {
    const s = t.seats.find((x) => x.playerId === pid);
    if (s) return `${t.tableNumber}/${s.seatIndex}`;
  }
  return round.byes.some((b) => b.playerId === pid) ? 'bye' : null;
};

test('a late arrival takes a no-show\'s seat', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  const late = store.addPlayer('Late Larry');
  const noShow = round.tables[1].seats[2].playerId;
  const after = store.swapSeats(round.id, noShow, late.id);
  assert.equal(placeOf(after, late.id), '2/2');
  assert.equal(placeOf(after, noShow), null, 'the no-show leaves the round, with no bye');
  assert.equal(after.byes.length, 0);
});

test('an unused sit-in can cover a no-show', () => {
  // With 32 ranked the sit-in is not drawn, so it is not in the round at all.
  const store = withSitIns(32, 1);
  const round = store.generateRound();
  const sub = [...sitInIds(store)][0];
  assert.equal(placeOf(round, sub), null);
  const noShow = round.tables[0].seats[0].playerId;
  const after = store.swapSeats(round.id, sub, noShow);
  assert.equal(placeOf(after, sub), '1/0');
  assert.equal(placeOf(after, noShow), null);
});

test('someone sitting out can take a seat, and the other sits out instead', () => {
  const store = newStore();
  addPlayers(store, 9);
  const round = store.generateRound();
  const resting = round.byes[0].playerId;
  const seated = round.tables[0].seats[1].playerId;
  const after = store.swapSeats(round.id, seated, resting);
  assert.equal(placeOf(after, resting), '1/1');
  assert.equal(placeOf(after, seated), 'bye');
  assert.equal(after.byes[0].score, round.byes[0].score, 'the bye score goes with the bye');
});

test('a player whose table has a score cannot be moved', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  const t1 = round.tables[0];
  store.saveTable(round.id, t1.tableNumber, t1.seats.map((s, i) =>
    ({ playerId: s.playerId, rawScore: [45000, 32000, 25000, 18000][i] })));
  const late = store.addPlayer('Late Larry');
  assert.throws(() => store.swapSeats(round.id, t1.seats[0].playerId, late.id), /already has a score/);
});

test('a withdrawn player cannot be brought in', () => {
  const store = newStore();
  addPlayers(store, 8);
  const gone = store.addPlayer('Gone Gary');
  store.updatePlayer(gone.id, { status: 'withdrawn' });
  const round = store.generateRound();
  assert.throws(() => store.swapSeats(round.id, round.tables[0].seats[0].playerId, gone.id),
    /withdrawn/);
});

test('a seat change needs someone seated, and two different people', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  const a = store.addPlayer('Outside A');
  const b = store.addPlayer('Outside B');
  assert.throws(() => store.swapSeats(round.id, a.id, b.id), /has to be seated/);
  const seated = round.tables[0].seats[0].playerId;
  assert.throws(() => store.swapSeats(round.id, seated, seated), /two different/);
});

test('reseating produces a different draw', () => {
  const store = newStore();
  addPlayers(store, 12);
  const first = store.generateRound({ seed: 1 });
  const before = first.tables.map((t) => t.seats.map((s) => s.playerId));
  const again = store.reseatRound(first.id, 999);
  const after = again.tables.map((t) => t.seats.map((s) => s.playerId));
  assert.notDeepEqual(before, after);
  assert.equal(store.listRounds().length, 1);
});

// The button in the UI passes no seed, which is the path that was broken: the
// derived seed depends only on the round number and the field size, so a redraw
// reproduced the draw it was meant to replace.
test('reseating with no seed produces a different draw', () => {
  const store = newStore();
  addPlayers(store, 12);
  const first = store.generateRound();
  const seen = [JSON.stringify(first.tables.map((t) => t.seats.map((s) => s.playerId)))];

  let round = first;
  for (let i = 0; i < 3; i++) {
    round = store.reseatRound(round.id);
    const draw = JSON.stringify(round.tables.map((t) => t.seats.map((s) => s.playerId)));
    assert.ok(!seen.includes(draw), `redraw ${i + 1} repeated an earlier draw`);
    seen.push(draw);
  }
  assert.equal(store.listRounds().length, 1);
});

test('reseating a later round with no seed also redraws', () => {
  const store = newStore();
  addPlayers(store, 16);
  const first = store.generateRound();
  playRound(store, first.id);
  store.closeRound(first.id);

  const second = store.generateRound();
  const before = second.tables.map((t) => t.seats.map((s) => s.playerId));
  const again = store.reseatRound(second.id);
  assert.notDeepEqual(before, again.tables.map((t) => t.seats.map((s) => s.playerId)));
  assert.equal(again.number, second.number);
  assert.equal(store.listRounds().length, 2);
});

test('a redraw records the seed it used', () => {
  const store = newStore();
  addPlayers(store, 8);
  const first = store.generateRound();
  const again = store.reseatRound(first.id);
  assert.notEqual(again.seed, first.seed);
  const event = store.doc.events.filter((e) => e.kind === 'round_reseated').pop();
  assert.equal(event.payload.seed, again.seed);
});

/* --------------------------------------------------------- score entry */

function seededTable(store) {
  addPlayers(store, 8);
  return store.generateRound();
}

const entriesFor = (round, scores) =>
  round.tables[0].seats.filter((s) => s.playerId)
    .map((s, i) => ({ playerId: s.playerId, rawScore: scores[i] }));

test('rejects a table that does not add up', () => {
  const store = newStore();
  const round = seededTable(store);
  assert.throws(
    () => store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 19000])),
    /120,000/);
});

test('accepts the shortfall as riichi sticks', () => {
  const store = newStore();
  const round = seededTable(store);
  const out = store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 17000]),
    { riichiLeft: 1 });
  const table = out.tables.find((t) => t.tableNumber === 1);
  assert.ok(table.outcome.ok);
  const total = table.outcome.seats.reduce((a, s) => a + Number(s.hanchanScore), 0);
  assert.equal(total + 1, 0);
});

test('an override lets a bad total through', () => {
  const store = newStore();
  const round = seededTable(store);
  const out = store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 19000]),
    { allowIssues: true });
  assert.equal(out.tables.find((t) => t.tableNumber === 1).outcome.ok, false);
});

test('a table recorded over a failed check is marked, and logged', () => {
  const store = newStore();
  const round = seededTable(store);
  const out = store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 19000]),
    { allowIssues: true });
  assert.equal(out.tables.find((t) => t.tableNumber === 1).overridden, true);
  const logged = store.events(1)[0];
  assert.equal(logged.kind, 'table_saved');
  assert.equal(logged.payload.overridden, true);
});

test('a table that adds up is not marked, even with the override allowed', () => {
  const store = newStore();
  const round = seededTable(store);
  const out = store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 18000]),
    { allowIssues: true });
  assert.equal(out.tables.find((t) => t.tableNumber === 1).overridden, false);
});

test('clearing a table drops the mark', () => {
  const store = newStore();
  const round = seededTable(store);
  store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 19000]),
    { allowIssues: true });
  const out = store.clearTable(round.id, 1);
  assert.equal(out.tables.find((t) => t.tableNumber === 1).overridden, false);
});

/* Round 1 played and closed, round 2 already seated: the case a correction is for. */
function laterRoundSeated() {
  const store = newStore();
  addPlayers(store, 8);
  const first = store.generateRound();
  playRound(store, first.id);
  store.closeRound(first.id);
  const second = store.generateRound();
  return { store, first: store.getRound(first.id), second };
}
const typo = (round) => round.tables[0].seats.map((s, i) =>
  ({ playerId: s.playerId, rawScore: [45000, 23000, 32000, 20000][i] }));

test('a closed table can be corrected after the next round is seated', () => {
  const { store, first, second } = laterRoundSeated();
  const south = first.tables[0].seats[1].playerId;
  const before = scoreOf(store.standings('qualifying'), south);
  const after = store.amendTable(first.id, 1, typo(first), { reason: 'sheet says 23,000' });
  assert.equal(after.status, 'complete', 'the round stays closed');
  assert.equal(after.tables[0].amended, true);
  assert.notEqual(scoreOf(store.standings('qualifying'), south), before);
  assert.deepEqual(store.getRound(second.id).tables.map((t) => t.seats.map((s) => s.playerId)),
    second.tables.map((t) => t.seats.map((s) => s.playerId)), 'the later draw stands');
});

test('a correction is logged with the scores it replaced, and why', () => {
  const { store, first } = laterRoundSeated();
  const old = Object.fromEntries(first.tables[0].seats.map((s) => [s.playerId, s.rawScore]));
  store.amendTable(first.id, 1, typo(first), { reason: 'sheet says 23,000', enteredBy: 'judge' });
  const logged = store.events(1)[0];
  assert.equal(logged.kind, 'table_amended');
  assert.equal(logged.payload.reason, 'sheet says 23,000');
  assert.deepEqual(logged.payload.before.scores, old);
  assert.equal(logged.payload.enteredBy, 'judge');
});

test('a correction needs a reason, and a closed round', () => {
  const { store, first, second } = laterRoundSeated();
  assert.throws(() => store.amendTable(first.id, 1, typo(first), { reason: '  ' }), /why/);
  assert.throws(() => store.amendTable(second.id, 1, typo(second), { reason: 'x' }),
    /still open/);
});

test('a correction is checked like any table', () => {
  const { store, first } = laterRoundSeated();
  const wrong = first.tables[0].seats.map((s, i) =>
    ({ playerId: s.playerId, rawScore: [45000, 33000, 25000, 18000][i] }));
  assert.throws(() => store.amendTable(first.id, 1, wrong, { reason: 'x' }), StoreError);
  const out = store.amendTable(first.id, 1, wrong, { reason: 'signed so', allowIssues: true });
  assert.equal(out.tables[0].overridden, true);
});

test('once the cut is made, a qualifying table cannot be corrected underneath it', () => {
  const store = cutField(12);
  const qualifying = store.listRounds()[0];
  const round = store.getRound(qualifying.id);
  assert.throws(() => store.amendTable(round.id, 1, typo(round), { reason: 'x' }), /Undo the cut/);
});

test('a final table can still be corrected after the cut', () => {
  const store = cutField(12);
  const final = store.generateRound({ phase: 'final' });
  playRound(store, final.id);
  store.closeRound(final.id);
  const out = store.amendTable(final.id, 1, typo(store.getRound(final.id)), { reason: 'x' });
  assert.equal(out.tables[0].amended, true);
});

test('a missing score is rejected', () => {
  const store = newStore();
  const round = seededTable(store);
  const bad = entriesFor(round, [45000, 32000, 25000, 18000]);
  bad[2].rawScore = null;
  assert.throws(() => store.saveTable(round.id, 1, bad), /needs a score/);
});

test('a player not at the table is rejected', () => {
  const store = newStore();
  const round = seededTable(store);
  const other = round.tables[1].seats[0].playerId;
  const bad = entriesFor(round, [45000, 32000, 25000, 18000]);
  bad[0].playerId = other;
  assert.throws(() => store.saveTable(round.id, 1, bad), /not seated/);
});

test('resaving replaces rather than duplicates', () => {
  const store = newStore();
  const round = seededTable(store);
  store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 18000]));
  store.saveTable(round.id, 1, entriesFor(round, [40000, 35000, 25000, 20000]));
  const raw = store.findRound(round.id).tables.find((t) => t.tableNumber === 1);
  assert.equal(Object.keys(raw.results).length, 4);
  assert.equal(Math.max(...Object.values(raw.results).map((r) => r.rawScore)), 40000);
});

test('clearing a table resets it', () => {
  const store = newStore();
  const round = seededTable(store);
  store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 18000]));
  const out = store.clearTable(round.id, 1);
  const table = out.tables.find((t) => t.tableNumber === 1);
  assert.equal(table.status, 'pending');
  assert.equal(table.outcome, null);
});

test('preview does not save', () => {
  const store = newStore();
  const round = seededTable(store);
  const preview = store.previewTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 18000]));
  assert.ok(preview.complete);
  assert.equal(preview.seats[0].placement, 1);
  assert.equal(preview.seats[0].hanchanScore, '30.0');
  assert.equal(store.getRound(round.id).tablesReported, 0);
});

test('a closed round rejects edits', () => {
  const store = newStore();
  const round = seededTable(store);
  playRound(store, round.id);
  store.closeRound(round.id);
  assert.throws(
    () => store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 18000])),
    /closed/);
});

test('verify then clear', () => {
  const store = newStore();
  const round = seededTable(store);
  store.saveTable(round.id, 1, entriesFor(round, [45000, 32000, 25000, 18000]));
  const verified = store.verifyTable(round.id, 1, 'judge');
  assert.equal(verified.tables[0].status, 'verified');
  assert.equal(verified.tables[0].verifiedBy, 'judge');
  assert.equal(store.clearTable(round.id, 1).tables[0].status, 'pending');
});

test('verifying before entering is refused', () => {
  const store = newStore();
  const round = seededTable(store);
  assert.throws(() => store.verifyTable(round.id, 1, 'judge'), /before verifying/);
});

/* ---------------------------------------------------- standings and cut */

test('standings accumulate', () => {
  const store = newStore();
  addPlayers(store, 8);
  for (let i = 0; i < 2; i++) {
    const round = store.generateRound();
    playRound(store, round.id);
    store.closeRound(round.id);
  }
  const table = store.standings('qualifying');
  assert.equal(table.length, 8);
  assert.equal(table.reduce((a, s) => a + Number(s.tournamentScore.toString()), 0), 0);
  assert.ok(table.every((s) => s.hanchanPlayed === 2));
});

test('a penalty reduces the score', () => {
  const store = newStore();
  addPlayers(store, 4);
  const round = store.generateRound();
  playRound(store, round.id);
  store.closeRound(round.id);
  const winner = store.standings('qualifying')[0];
  const before = Number(winner.tournamentScore.toString());
  store.addPenalty(winner.playerId, 30, { reason: 'late' });
  const after = store.standings('qualifying').find((s) => s.playerId === winner.playerId);
  assert.equal(Number(after.tournamentScore.toString()), before - 30);
});

/* One qualifying round of eight, so two tables: the winners on 30, then 7. */
function qualified8() {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id);
  store.closeRound(round.id);
  return store;
}
const scoreOf = (rows, pid) => Number(rows.find((s) => s.playerId === pid).tournamentScore.toString());

test('a qualifying penalty is not taken again under a full carry', () => {
  const store = qualified8();
  const winner = store.standings('qualifying')[0].playerId;
  store.addPenalty(winner, 10, { reason: 'late' });
  assert.equal(scoreOf(store.standings('qualifying'), winner), 20);
  store.applyCut({ size: 4, carry: 'full', rounds: 1 });
  // The carried 20 already has the penalty in it. It used to come out at 10.
  assert.equal(scoreOf(store.standings('final'), winner), 20);
});

test('a qualifying penalty does not follow a player into a reset final', () => {
  const store = qualified8();
  const winner = store.standings('qualifying')[0].playerId;
  store.addPenalty(winner, 10, { reason: 'late' });
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  assert.equal(scoreOf(store.standings('final'), winner), 0, 'the finals start level');
});

test('a penalty given after the cut counts towards the finals', () => {
  const store = qualified8();
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const finalist = store.standings('final')[0].playerId;
  const before = scoreOf(store.standings('qualifying'), finalist);
  const penalty = store.addPenalty(finalist, 5, { reason: 'slow play' });
  assert.equal(penalty.phase, 'final');
  assert.equal(scoreOf(store.standings('final'), finalist), -5);
  assert.equal(scoreOf(store.standings('qualifying'), finalist), before);
});

test('a penalty tied to a round takes that round\'s stage', () => {
  const store = qualified8();
  const round = store.listRounds()[0];
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const finalist = store.standings('final')[0].playerId;
  const penalty = store.addPenalty(finalist, 5, { roundId: round.id, phase: 'final' });
  assert.equal(penalty.phase, 'qualifying', 'the round decides, not the default');
  assert.equal(scoreOf(store.standings('final'), finalist), 0);
});

test('a finals penalty is refused before the cut', () => {
  const store = qualified8();
  const pid = store.listPlayers()[0].id;
  assert.throws(() => store.addPenalty(pid, 5, { phase: 'final' }), StoreError);
});

test('penalties saved without a stage are placed by when they were given', () => {
  // Documents written before penalties recorded a stage.
  const store = qualified8();
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const at = store.doc.config.cut.appliedAt;
  const [a, b] = store.standings('final').map((s) => s.playerId);
  store.doc.penalties.push(
    { id: 90, playerId: a, roundId: null, points: '7', reason: '', createdAt: '2000-01-01T00:00:00Z' },
    { id: 91, playerId: b, roundId: null, points: '7', reason: '', createdAt: at },
  );
  assert.equal(scoreOf(store.standings('final'), a), 0, 'given before the cut: qualifying');
  assert.equal(scoreOf(store.standings('final'), b), -7, 'given at the cut or after: finals');
});

test('a cut requires a closed round', () => {
  const store = newStore();
  addPlayers(store, 8);
  store.generateRound();
  assert.throws(() => store.applyCut({ size: 4 }), /still open/);
});

test('a cut refuses a tied cut line', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id, [40000, 30000, 30000, 20000]); // both tables identical
  store.closeRound(round.id);
  assert.throws(() => store.applyCut({ size: 4 }), /cut line is tied/);
});

/* As qualified8(), but with no two players level: 30, 25, 7, 6, -9, -10, ... */
function qualified8Distinct() {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  const patterns = [[45000, 32000, 25000, 18000], [40000, 31000, 26000, 23000]];
  for (const [i, table] of store.getRound(round.id).tables.entries()) {
    store.saveTable(round.id, table.tableNumber,
      table.seats.map((s, k) => ({ playerId: s.playerId, rawScore: patterns[i][k] })));
  }
  store.closeRound(round.id);
  return store;
}

test('a withdrawn player is passed over at the cut', () => {
  // They used to go through, and the final could not then be seated: three
  // players for a table of four.
  const store = qualified8Distinct();
  const before = store.standings('qualifying');
  const leader = before[0].playerId;
  store.updatePlayer(leader, { status: 'withdrawn' });
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const cut = store.doc.config.cut;
  assert.ok(!cut.qualified.includes(leader));
  assert.equal(cut.qualified.length, 4);
  assert.deepEqual(cut.passedOver, [leader]);
  assert.ok(cut.qualified.includes(before[4].playerId), 'the next player goes through');
  const final = store.generateRound({ phase: 'final' });
  assert.equal(final.tables.length, 1);
  assert.equal(final.byes.length, 0);
});

test('a withdrawn player keeps their qualifying result', () => {
  const store = qualified8Distinct();
  const leader = store.standings('qualifying')[0];
  store.updatePlayer(leader.playerId, { status: 'withdrawn' });
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const row = store.standings('qualifying').find((s) => s.playerId === leader.playerId);
  assert.equal(row.rank, leader.rank);
  assert.equal(row.tournamentScore.toString(), leader.tournamentScore.toString());
});

test('too few players still in the event refuses the cut', () => {
  const store = qualified8();
  for (const s of store.standings('qualifying').slice(0, 5)) {
    store.updatePlayer(s.playerId, { status: 'withdrawn' });
  }
  assert.throws(() => store.applyCut({ size: 4 }), /still playing/);
});

test('undoing the cut forgets who was passed over', () => {
  const store = qualified8Distinct();
  store.updatePlayer(store.standings('qualifying')[0].playerId, { status: 'withdrawn' });
  store.applyCut({ size: 4, rounds: 1 });
  store.undoCut();
  assert.deepEqual(store.doc.config.cut.passedOver, []);
});

test('a manual tiebreak unblocks the cut', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id, [40000, 30000, 30000, 20000]);
  store.closeRound(round.id);
  const tied = store.standings('qualifying').filter((s) => s.needsCoinToss);
  assert.ok(tied.length);
  tied.forEach((s, i) => store.updatePlayer(s.playerId, { manualTiebreak: tied.length - i }));
  assert.ok(!store.standings('qualifying').some((s) => s.needsCoinToss));
  const out = store.applyCut({ size: 4 });
  assert.ok(out.config.cut.applied);
  assert.equal(out.config.cut.qualified.length, 4);
});

test('finals reset points', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id);
  store.closeRound(round.id);
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const final = store.generateRound({ phase: 'final' });
  // One final table; the other four play at a side table beside it.
  assert.equal(final.tables.filter((t) => !t.side).length, 1);
  assert.equal(final.tables.filter((t) => t.side).length, 1);
  playRound(store, final.id);
  store.closeRound(final.id);
  const finals = store.standings('final');
  assert.equal(finals.length, 4);
  assert.ok(finals.every((s) => s.carryOver.isZero));
  assert.equal(finals.reduce((a, s) => a + Number(s.tournamentScore.toString()), 0), 0);
});

test('finals can carry half', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id);
  store.closeRound(round.id);
  const qualifying = new Map(
    store.standings('qualifying').map((s) => [s.playerId, Number(s.tournamentScore.toString())]));
  store.applyCut({ size: 4, carry: 'half', rounds: 1 });
  for (const s of store.standings('final')) {
    assert.equal(Number(s.carryOver.toString()), qualifying.get(s.playerId) / 2);
  }
});

/* A reset final won narrowly by the lowest seed, over a big qualifying lead. */
function upsetFinal() {
  const store = qualified8();
  const seeds = store.standings('qualifying').slice(0, 4).map((s) => s.playerId);
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const final = store.generateRound({ phase: 'final' });
  const lastSeed = seeds[3];
  const order = [lastSeed, ...final.tables[0].seats.map((s) => s.playerId)
    .filter((id) => id !== lastSeed)];
  store.saveTable(final.id, final.tables[0].tableNumber,
    order.map((playerId, i) => ({ playerId, rawScore: [30500, 30000, 29900, 29600][i] })));
  // Beside it, somebody who missed the cut wins by a mile. It must not matter.
  store.saveTable(final.id, final.tables[1].tableNumber, final.tables[1].seats
    .map((s, i) => ({ playerId: s.playerId, rawScore: [90000, 20000, 10000, 0][i] })));
  store.closeRound(final.id);
  return { store, seeds, lastSeed };
}

test('the final decides the overall winner under a reset', () => {
  // Overall used to add qualifying and finals together, which gave first place
  // to a top seed who lost the final.
  const { store, seeds, lastSeed } = upsetFinal();
  const overall = store.standings('overall');
  assert.equal(overall[0].playerId, lastSeed);
  assert.equal(overall[0].stage, 'final');
  assert.deepEqual(new Set(overall.slice(0, 4).map((s) => s.playerId)), new Set(seeds));
});

test('nobody who missed the cut ranks above a finalist', () => {
  const { store } = upsetFinal();
  const overall = store.standings('overall');
  assert.deepEqual(overall.map((s) => s.stage),
    ['final', 'final', 'final', 'final',
      'qualifying', 'qualifying', 'qualifying', 'qualifying']);
  assert.ok(overall.slice(4).every((s) => s.rank >= 5));
});

test('before a final is scored, the finalists stand in seeding order', () => {
  const store = qualified8();
  const seeds = store.standings('qualifying').slice(0, 4);
  store.applyCut({ size: 4, carry: 'reset', rounds: 1 });
  const overall = store.standings('overall').slice(0, 4);
  assert.deepEqual(overall.map((s) => s.playerId), seeds.map((s) => s.playerId));
  assert.deepEqual(overall.map((s) => s.rank), seeds.map((s) => s.rank),
    'not four players tied on zero');
});

test('standings.csv says which stage each score comes from', () => {
  const { buildAll } = require('../src/backup.js');
  const { store } = upsetFinal();
  const rows = buildAll(store)['standings.csv'];
  const stage = rows[0].indexOf('stage');
  assert.equal(rows[1][stage], 'final');
  assert.equal(rows[rows.length - 1][stage], 'qualifying');
});

/* `n` players through one qualifying round with no two level, then cut to 4. */
function cutField(n, { rest = 'free' } = {}) {
  const store = newStore();
  addPlayers(store, n);
  const round = store.generateRound();
  const base = [[45000, 32000, 25000, 18000], [40000, 31000, 26000, 23000],
    [42000, 33000, 24000, 21000], [39000, 34000, 27000, 20000]];
  for (const [i, table] of store.getRound(round.id).tables.entries()) {
    store.saveTable(round.id, table.tableNumber, table.seats.filter((s) => s.playerId)
      .map((s, k) => ({ playerId: s.playerId, rawScore: base[i % base.length][k] })));
  }
  store.closeRound(round.id, { force: true });
  store.applyCut({ size: 4, carry: 'reset', rounds: 2, rest });
  return store;
}

/* ------------------------------------------------------------ side tables */

const num = (x) => Number(x.toString());

test('by default everyone who missed the cut plays on, scored', () => {
  const store = newStore();
  assert.equal(restMode(store.doc.config.cut), 'scored');
  // An event saved before there was a choice keeps the one it had made.
  assert.equal(restMode({ freePlayForRest: false }), 'none');
  assert.equal(restMode({ freePlayForRest: true }), 'scored');
  assert.equal(restMode({ freePlayForRest: false, rest: 'free' }), 'free');
});

test('side tables are reported like any other, and the round waits for them', () => {
  const store = cutField(12, { rest: 'scored' });
  const final = store.generateRound({ phase: 'final' });
  assert.equal(final.sideTables, 2);
  assert.equal(final.tablesTotal, 3);
  const [main, ...sides] = final.tables;
  assert.ok(!main.side && sides.every((x) => x.side));
  const save = (tb) => store.saveTable(final.id, tb.tableNumber, tb.seats
    .map((s, i) => ({ playerId: s.playerId, rawScore: [45000, 32000, 25000, 18000][i] })));
  save(main);
  assert.throws(() => store.closeRound(final.id), /no result yet: 2, 3/);
  sides.forEach(save);
  assert.equal(store.closeRound(final.id).status, 'complete');
});

test('side tables add to the total, and to nothing else', () => {
  const store = cutField(12, { rest: 'scored' });
  const before = store.standings('overall').map((s) => [s.rank, s.playerId]);
  const qualifying = new Map(store.standings('qualifying')
    .map((s) => [s.playerId, num(s.tournamentScore)]));
  const missed = before.slice(4);
  const final = store.generateRound({ phase: 'final' });
  playRound(store, final.id);
  store.closeRound(final.id);

  assert.equal(store.standings('final').length, 4, 'only the finalists are in the finals');
  assert.ok(store.standings('qualifying').every((s) => s.hanchanPlayed === 1));
  const overall = store.standings('overall');
  assert.deepEqual(overall.slice(4).map((s) => [s.rank, s.playerId]), missed,
    'a side table moved somebody in the result');
  // The total is qualifying plus this hanchan, for all twelve.
  const scored = new Map(store.getRound(final.id).tables
    .flatMap((x) => x.outcome.seats.map((o) => [o.playerId, Number(o.hanchanScore)])));
  const total = store.standings('total');
  assert.equal(total.length, 12);
  for (const s of total) {
    assert.equal(s.hanchanPlayed, 2);
    const want = qualifying.get(s.playerId) + scored.get(s.playerId);
    assert.ok(Math.abs(num(s.tournamentScore) - want) < 1e-9, s.name);
    const row = overall.find((x) => x.playerId === s.playerId);
    assert.equal(num(row.eventTotal), num(s.tournamentScore));
  }
  assert.ok(Math.abs(total.reduce((a, s) => a + num(s.tournamentScore), 0)) < 1e-9);
});

test('a carried score is not counted twice in the total', () => {
  const store = cutField(8, { rest: 'scored' });
  store.undoCut();
  store.applyCut({ size: 4, carry: 'full', rounds: 1 });
  const final = store.generateRound({ phase: 'final' });
  playRound(store, final.id);
  store.closeRound(final.id);
  const carried = new Map(store.standings('final').map((s) => [s.playerId, num(s.tournamentScore)]));
  for (const s of store.standings('total')) {
    if (carried.has(s.playerId)) assert.equal(num(s.tournamentScore), carried.get(s.playerId));
  }
});

test('nobody sits out beside the finals twice while others have not', () => {
  const store = cutField(10, { rest: 'scored' });
  const outs = [];
  for (let i = 0; i < 2; i += 1) {
    const final = store.generateRound({ phase: 'final' });
    assert.equal(final.freePlayOut.length, 2);
    outs.push(...final.freePlayOut.map((p) => p.playerId));
    playRound(store, final.id);
    store.closeRound(final.id);
  }
  const satBefore = new Set(store.doc.rounds[0].byes.map((x) => x.playerId));
  assert.equal(new Set(outs).size, 4, 'the same people sat out both finals');
  assert.ok(outs.slice(0, 2).every((id) => !satBefore.has(id)), 'someone with a bye already sat out again');
});

test('a penalty at a side table comes off the total only', () => {
  const store = cutField(8, { rest: 'scored' });
  const final = store.generateRound({ phase: 'final' });
  const side = final.tables.find((x) => x.side);
  const who = side.seats[0].playerId;
  playRound(store, final.id);
  const was = num(store.standings('total').find((s) => s.playerId === who).tournamentScore);
  const place = store.standings('overall').find((s) => s.playerId === who).rank;
  store.addPenalty(who, 30, { reason: 'chombo' });
  assert.equal(num(store.standings('total').find((s) => s.playerId === who).tournamentScore), was - 30);
  assert.equal(store.standings('overall').find((s) => s.playerId === who).rank, place);
});

test('the CSVs tell side tables from the final, and carry the total', () => {
  const { buildAll } = require('../src/backup.js');
  const store = cutField(12, { rest: 'scored' });
  const final = store.generateRound({ phase: 'final' });
  playRound(store, final.id);
  store.closeRound(final.id);
  const files = buildAll(store);
  for (const name of ['seating.csv', 'results.csv']) {
    const rows = files[name].slice(1).filter((r) => r[0] === 2);
    assert.equal(rows.filter((r) => r[1] === 'final').length, 4, name);
    assert.equal(rows.filter((r) => r[1] === 'side').length, 8, name);
  }
  assert.equal(files['standings.csv'][0].at(-1), 'event_total');
  assert.ok(files['standings.csv'].slice(1).every((r) => r.at(-1) !== ''));
  assert.equal(files['standings_total.csv'].length, 13);
  assert.equal(files['ara_sheet.csv'][0].at(-1), 'Event total');
});

test('a finalist cannot be moved to a side table', () => {
  const store = cutField(12, { rest: 'scored' });
  const final = store.generateRound({ phase: 'final' });
  assert.throws(() => store.swapSeats(final.id, final.tables[0].seats[0].playerId,
    final.tables[1].seats[0].playerId), /cannot be moved to a side table/);
});

/* -------------------------------------------- free play, if they prefer it */

test('everyone who missed the cut can play free play alongside the final', () => {
  const store = cutField(12);
  const final = store.generateRound({ phase: 'final' });
  const finalists = new Set(store.doc.config.cut.qualified);
  const scored = final.tables.filter((t) => !t.freePlay);
  const free = final.tables.filter((t) => t.freePlay);
  assert.equal(scored.length, 1);
  assert.equal(free.length, 2);
  assert.ok(scored[0].seats.every((s) => finalists.has(s.playerId)));
  assert.ok(free.every((t) => t.seats.every((s) => !finalists.has(s.playerId))));
  assert.deepEqual(final.tables.map((t) => t.tableNumber), [1, 2, 3]);
  assert.equal(final.tablesTotal, 1, 'free play does not count as a table to report');
});

test('free-play tables are not scored, and do not hold up the final', () => {
  const store = cutField(12);
  const final = store.generateRound({ phase: 'final' });
  const freeTable = final.tables.find((t) => t.freePlay);
  assert.throws(() => store.saveTable(final.id, freeTable.tableNumber,
    freeTable.seats.map((s, i) => ({ playerId: s.playerId, rawScore: [45000, 32000, 25000, 18000][i] }))),
  /free-play table/);
  playRound(store, final.id);
  store.closeRound(final.id);
  assert.equal(store.standings('final').length, 4);
  assert.ok(store.standings('qualifying').every((s) => s.hanchanPlayed === 1),
    'free play adds nothing to anyone');
});

test('free play can be switched off', () => {
  const store = cutField(12, { rest: 'none' });
  const final = store.generateRound({ phase: 'final' });
  assert.equal(final.tables.length, 1);
  assert.ok(!final.tables.some((t) => t.freePlay));
});

/* A cut field whose first final has been played and closed. */
function afterFirstFinal(n, opts) {
  const store = cutField(n, opts);
  const first = store.generateRound({ phase: 'final' });
  playRound(store, first.id);
  store.closeRound(first.id);
  return store;
}
const finalSeats = (round) => round.tables.filter((t) => !t.freePlay)
  .flatMap((t) => t.seats.map((s) => s.playerId));

test('a finalist withdrawing after a final does not stop the next one being drawn', () => {
  // Three finalists for a table of four, and the cut cannot be undone once a
  // final is seated: the event used to have no way forward.
  const store = afterFirstFinal(12);
  const [gone] = store.doc.config.cut.qualified;
  store.updatePlayer(gone, { status: 'withdrawn' });
  const second = store.generateRound({ phase: 'final' });
  assert.equal(finalSeats(second).length, 4);
  assert.ok(!finalSeats(second).includes(gone));
  assert.equal(second.substitutes.length, 1);
  assert.equal(second.byes.length, 0);
});

test('the best-placed player who missed the cut stands in, unranked in the final', () => {
  const store = afterFirstFinal(12);
  const fifth = store.standings('qualifying')
    .find((s) => !store.doc.config.cut.qualified.includes(s.playerId)).playerId;
  store.updatePlayer(store.doc.config.cut.qualified[0], { status: 'withdrawn' });
  const second = store.generateRound({ phase: 'final' });
  assert.deepEqual(second.substitutes.map((p) => p.playerId), [fifth]);
  assert.ok(finalSeats(second).includes(fifth));
  assert.ok(!second.tables.filter((t) => t.freePlay)
    .some((t) => t.seats.some((s) => s.playerId === fifth)), 'not also at free play');
  playRound(store, second.id);
  store.closeRound(second.id);
  assert.ok(!store.standings('final').some((s) => s.playerId === fifth),
    'a stand-in is not ranked in the final');
});

test('a sit-in stands in before anyone who missed the cut', () => {
  const store = afterFirstFinal(12);
  const sub = store.addPlayer('Sit-in Sam', { role: 'sit_in' });
  store.updatePlayer(store.doc.config.cut.qualified[1], { status: 'withdrawn' });
  const second = store.generateRound({ phase: 'final' });
  assert.deepEqual(second.substitutes.map((p) => p.playerId), [sub.id]);
  assert.equal(second.substitutes[0].sitIn, true);
});

test('with nobody left to stand in, the draw says what to do', () => {
  const store = afterFirstFinal(4);
  store.updatePlayer(store.doc.config.cut.qualified[0], { status: 'withdrawn' });
  assert.throws(() => store.generateRound({ phase: 'final' }), /Add a sit-in/);
});

test('a cut that is not a multiple of four still gives byes, not stand-ins', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  const patterns = [[45000, 32000, 25000, 18000], [40000, 31000, 26000, 23000]];
  for (const [i, t] of store.getRound(round.id).tables.entries()) {
    store.saveTable(round.id, t.tableNumber,
      t.seats.map((s, k) => ({ playerId: s.playerId, rawScore: patterns[i][k] })));
  }
  store.closeRound(round.id);
  store.applyCut({ size: 6, carry: 'reset', rounds: 1, rest: 'none' });
  const final = store.generateRound({ phase: 'final' });
  assert.equal(final.substitutes.length, 0);
  assert.equal(final.byes.length, 2);
});

test('players left over from free play are listed, not given a bye', () => {
  const store = cutField(10);
  const final = store.generateRound({ phase: 'final' });
  assert.equal(final.tables.filter((t) => t.freePlay).length, 1);
  assert.equal(final.freePlayOut.length, 2);
  assert.equal(final.byes.length, 0);
});

test('a finalist cannot be moved onto a free-play table', () => {
  const store = cutField(12);
  const final = store.generateRound({ phase: 'final' });
  const finalist = final.tables.find((t) => !t.freePlay).seats[0].playerId;
  const freePlayer = final.tables.find((t) => t.freePlay).seats[0].playerId;
  assert.throws(() => store.swapSeats(final.id, finalist, freePlayer), /in the final/);
});

test('seating.csv marks the free-play rows of a final', () => {
  const { buildAll } = require('../src/backup.js');
  const store = cutField(12);
  store.generateRound({ phase: 'final' });
  const rows = buildAll(store)['seating.csv'];
  const phase = rows[0].indexOf('phase');
  const finalRows = rows.slice(1).filter((r) => r[0] === 2);
  assert.equal(finalRows.filter((r) => r[phase] === 'final').length, 4);
  assert.equal(finalRows.filter((r) => r[phase] === 'free_play').length, 8);
});

test('cannot undo a cut once finals are seated', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id);
  store.closeRound(round.id);
  store.applyCut({ size: 4, rounds: 1 });
  store.generateRound({ phase: 'final' });
  assert.throws(() => store.undoCut(), StoreError);
});

test('free-play rounds do not score', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound({ phase: 'free_play' });
  playRound(store, round.id);
  store.closeRound(round.id);
  assert.equal(store.standings('overall')[0].hanchanPlayed, 0);
});

test('sit-ins are not ranked', () => {
  const store = newStore();
  const ids = addPlayers(store, 8);
  store.updatePlayer(ids[0].id, { role: 'sit_in' });
  const round = store.generateRound();
  playRound(store, round.id);
  store.closeRound(round.id);
  const ranked = store.standings('qualifying').map((s) => s.playerId);
  assert.ok(!ranked.includes(ids[0].id));
  assert.equal(ranked.length, 7);
});

function withSitIns(ranked, sitIns) {
  const store = newStore();
  addPlayers(store, ranked);
  for (let i = 1; i <= sitIns; i++) store.addPlayer(`Sit-in ${i}`, { role: 'sit_in' });
  return store;
}

const seatedIn = (round) => round.tables.flatMap((t) => t.seats.map((s) => s.playerId));
const sitInIds = (store) => new Set(store.listPlayers()
  .filter((p) => p.role === 'sit_in').map((p) => p.id));

test('sit-ins do not take seats from a field that fills its own tables', () => {
  // The bug this pins: 32 ranked and three sit-ins left three ranked players
  // out on a bye every round, so that the sit-ins could play.
  const store = withSitIns(32, 3);
  const round = store.generateRound();
  assert.equal(round.byes.length, 0, 'no ranked player should sit out');
  assert.equal(round.tables.length, 8);
  const subs = sitInIds(store);
  assert.ok(!seatedIn(round).some((id) => subs.has(id)), 'no sit-in should be seated');
});

test('sit-ins make up the last table when there are enough of them', () => {
  const store = withSitIns(30, 3);
  const round = store.generateRound();
  assert.equal(round.byes.length, 0);
  assert.equal(round.tables.length, 8);
  const subs = sitInIds(store);
  assert.equal(seatedIn(round).filter((id) => subs.has(id)).length, 2,
    'exactly the two sit-ins the last table needs');
});

test('too few sit-ins to complete a table leaves them out', () => {
  // 29 ranked need three to complete the eighth table; one sit-in cannot, and
  // seating it would only turn one ranked bye into two.
  const store = withSitIns(29, 1);
  const round = store.generateRound();
  assert.equal(round.tables.length, 7);
  assert.equal(round.byes.length, 1);
  const subs = sitInIds(store);
  assert.ok(!round.byes.some((b) => subs.has(b.playerId)));
  assert.ok(!seatedIn(round).some((id) => subs.has(id)));
});

test('the sit-in who has played least goes in first', () => {
  const store = withSitIns(31, 2);
  const first = store.generateRound();
  playRound(store, first.id);
  store.closeRound(first.id);
  const second = store.generateRound();
  const subs = sitInIds(store);
  const a = seatedIn(first).find((id) => subs.has(id));
  const b = seatedIn(second).find((id) => subs.has(id));
  assert.ok(a && b && a !== b, 'the work should rotate between the sit-ins');
});

test('the field plan says what fills the last table', () => {
  assert.deepEqual(withSitIns(63, 0).fieldPlan(), {
    ranked: 63, sitInsOnHand: 0, sitInsUsed: 0, tables: 15, sittingOut: 3, short: 1,
  });
  assert.equal(withSitIns(63, 3).fieldPlan().sitInsUsed, 1);
  assert.equal(withSitIns(64, 3).fieldPlan().sitInsUsed, 0);
});

/* -------------------------------------------------------- the clock */

test('the clock starts at the minutes per hanchan, and pausing banks the time', () => {
  const store = newStore();
  store.update({ config: { hanchanMinutes: 80 } });
  addPlayers(store, 4);
  const round = store.generateRound();
  const t0 = Date.parse('2026-11-24T09:30:00Z');
  store.startClock(round.id, { at: t0 });
  assert.equal(store.findRound(round.id).clock.minutes, 80);
  store.pauseClock(round.id, { at: t0 + 25 * 60000 });
  const clock = store.findRound(round.id).clock;
  assert.equal(clock.startedAt, null);
  assert.equal(clock.elapsedMs, 25 * 60000);
  store.startClock(round.id, { at: t0 + 30 * 60000 });
  store.pauseClock(round.id, { at: t0 + 35 * 60000 });
  assert.equal(store.findRound(round.id).clock.elapsedMs, 30 * 60000);
});

test('resetting the clock stops it at the full length', () => {
  const store = newStore();
  addPlayers(store, 4);
  const round = store.generateRound();
  store.startClock(round.id, { at: 0 });
  store.resetClock(round.id);
  assert.deepEqual(store.findRound(round.id).clock, { minutes: 90, startedAt: null, elapsedMs: 0 });
});

test('closing a round stops its clock, and a closed round\'s cannot start', () => {
  const store = newStore();
  addPlayers(store, 4);
  const round = store.generateRound();
  store.startClock(round.id);
  playRound(store, round.id);
  store.closeRound(round.id);
  assert.equal(store.findRound(round.id).clock.startedAt, null);
  assert.throws(() => store.startClock(round.id), /closed/);
});

/* ---------------------------------------------------------- sign-in */

test('signing in, and withdrawing whoever did not come', () => {
  const store = newStore();
  const [a, b, c, d, e] = addPlayers(store, 5);
  for (const p of [a, b, c]) store.setCheckedIn(p.id);
  assert.deepEqual(store.absentPlayers().map((p) => p.id).sort(), [d.id, e.id].sort());
  const gone = store.withdrawAbsent();
  assert.deepEqual(gone.map((p) => p.id).sort(), [d.id, e.id].sort());
  assert.equal(store.findPlayer(d.id).status, 'withdrawn');
  assert.equal(store.findPlayer(a.id).status, 'active');
  assert.equal(store.events(1)[0].kind, 'absent_withdrawn');
});

test('withdrawing the absent is refused before anyone has signed in', () => {
  const store = newStore();
  addPlayers(store, 4);
  assert.throws(() => store.withdrawAbsent(), /Nobody has signed in/);
  assert.ok(store.listPlayers().every((p) => p.status === 'active'));
});

test('sign-in can be undone, and cleared for a second day', () => {
  const store = newStore();
  const [a, b] = addPlayers(store, 2);
  store.setCheckedIn(a.id);
  store.setCheckedIn(b.id);
  store.setCheckedIn(b.id, false);
  assert.equal(store.findPlayer(b.id).checkedIn, false);
  store.clearCheckIn();
  assert.ok(store.listPlayers().every((p) => !p.checkedIn));
});

test('players already withdrawn are not withdrawn again', () => {
  const store = newStore();
  const [a, b, c] = addPlayers(store, 3);
  store.updatePlayer(c.id, { status: 'withdrawn' });
  store.setCheckedIn(a.id);
  assert.deepEqual(store.withdrawAbsent().map((p) => p.id), [b.id]);
});

/* -------------------------------------------------------- bookkeeping */

test('the event log records every change', () => {
  const store = newStore();
  addPlayers(store, 4);
  const kinds = store.events().map((e) => e.kind);
  assert.ok(kinds.includes('player_added'));
  assert.ok(kinds.includes('tournament_created'));
});

test('a failing backup hook does not lose the edit', () => {
  const store = new TournamentStore(null, () => { throw new Error('disk full'); });
  store.create('Resilient Cup', { config: FAST });
  const player = store.addPlayer('Resilient Rita');
  assert.ok(store.listPlayers().some((p) => p.id === player.id));
  assert.ok(store.events().some((e) => e.kind === 'backup_failed'));
  assert.match(store.lastError, /disk full/);
});

test('the document round-trips through JSON', () => {
  const store = newStore();
  addPlayers(store, 8);
  const round = store.generateRound();
  playRound(store, round.id);
  store.closeRound(round.id);
  const before = store.standings('qualifying').map((s) => s.tournamentScore.toString());

  const revived = new TournamentStore();
  revived.load(JSON.parse(JSON.stringify(store.doc)));
  const after = revived.standings('qualifying').map((s) => s.tournamentScore.toString());
  assert.deepEqual(after, before);
  assert.equal(revived.getRound(round.id).tablesReported, 2);
});

test('summary reports the shape of the event', () => {
  const store = newStore();
  addPlayers(store, 9);
  const s = store.summary();
  assert.equal(s.counts.players, 9);
  assert.equal(s.counts.ranked, 9);
  assert.equal(s.rulesSummary.tableTotal, 120000);
  assert.equal(s.openRound, null);
});
