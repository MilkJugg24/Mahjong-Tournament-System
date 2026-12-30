/* The built file, driven from file:// the way an organiser opens it.
 *
 * This is the test that matters most: the node tests exercise the engines in
 * isolation, but only this one shows that a double-clicked HTML file actually
 * runs a tournament -- with IndexedDB, with no network, and with the data
 * surviving a reload.
 *
 * Skipped when Playwright is not installed, so the node suite still runs.
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { build, OUTPUT_NAME } = require('../build.js');

/* Which browser to drive. CI runs this file once for each one the README
 * says is supported:
 *
 *   RT_BROWSER=chrome    Google Chrome itself, as installed on the machine
 *   RT_BROWSER=edge      Microsoft Edge itself
 *   RT_BROWSER=firefox   Playwright's build of Firefox
 *   RT_BROWSER=safari    Playwright's build of WebKit, the engine in Safari
 *
 * With none set it uses the Chromium that comes with Playwright. WebKit is not
 * Safari itself, which runs only on a Mac: see docs/TECHNICAL.md.
 */
const BROWSERS = {
  chromium: { engine: 'chromium' },
  chrome: { engine: 'chromium', channel: 'chrome' },
  edge: { engine: 'chromium', channel: 'msedge' },
  firefox: { engine: 'firefox' },
  safari: { engine: 'webkit' },
};
const BROWSER = process.env.RT_BROWSER || 'chromium';
if (!BROWSERS[BROWSER]) {
  throw new Error(`RT_BROWSER="${BROWSER}" is not one of ${Object.keys(BROWSERS).join(', ')}`);
}
const { engine: ENGINE, channel } = BROWSERS[BROWSER];

let playwright = null;
try {
  playwright = require('playwright');
} catch (e) {
  // Asked for a browser by name, a skipped run would look like a pass.
  if (process.env.RT_BROWSER) throw e;
}

const launch = () => playwright[ENGINE].launch(channel ? { channel } : {});

/* Only Chrome and Edge can write to a backup folder. */
const HAS_FS_ACCESS = ENGINE === 'chromium';

/* A phone-sized window. Firefox has no isMobile, and Playwright refuses it. */
const PHONE = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  ...(ENGINE === 'firefox' ? {} : { isMobile: true }),
};

const SKIP = playwright ? false : 'playwright is not installed';

/* Built into a temporary directory rather than over the committed page.
 *
 * Mahjong-Tournament-System.html at the root of the repository is what people
 * download, and web/tests/built-file.test.js checks it is a current build. If
 * this file rebuilt it in place, that check would be meaningless: whichever
 * test ran first would quietly repair what the other was meant to catch. */
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'mts-browser-'));
const PAGE = () => 'file://' + path.join(OUT, OUTPUT_NAME);

const ROSTER = [
  ['Player 01', 'Club A'], ['Player 02', 'Club B'],
  ['Player 03', 'Club C'], ['Player 04', 'Club D'],
  ['Player 05', 'Club A'], ['Player 06', 'Club B'],
  ['Player 07', 'Club C'], ['Player 08', 'Club D'],
];

async function openApp(browser, { track = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const network = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  if (track) {
    page.on('request', (r) => {
      if (/^https?:/i.test(r.url())) network.push(r.url());
    });
  }
  await page.goto(PAGE(), { waitUntil: 'load' });
  await page.waitForSelector('#tournamentList');
  return { context, page, errors, network };
}

/* Go to a page through the navigation pane, opening it first where it starts
 * closed -- on a phone, where it would otherwise cover the page. */
async function go(page, view) {
  const item = `nav.tabs button[data-view="${view}"]`;
  // Asked of the pane's state, not the item's visibility: a pane still
  // sliding shut reads as visible for a moment.
  if (!await page.evaluate(() => document.documentElement.classList.contains('nav-open'))) {
    await page.click('#navToggle');
    await page.waitForSelector(item, { state: 'visible' });
  }
  await page.click(item);
  await page.waitForSelector(`#view-${view}.active`);
}

async function createTournament(page, name = 'Browser Cup') {
  await page.fill('#newName', name);
  await page.click('#createBtn');
  // A new tournament lands on the rules page, so the organiser can pick a
  // ruleset before anything is entered. Take the defaults and move on.
  await page.waitForSelector('#view-setup.active');
  await go(page, 'players');
  await page.fill('#bulkText', ROSTER.map(([n, c]) => `${n}, ${c}`).join('\n'));
  await page.click('#bulkBtn');
  await page.waitForFunction(
    () => document.querySelectorAll('#playersBody table.data tbody tr').length === 8,
    { timeout: 10000 });
}

async function drawRound(page) {
  await go(page, 'round');
  await page.waitForSelector('#genBtn');
  await page.click('#genBtn');
  await page.waitForSelector('.tcard', { timeout: 30000 });
}

/* Scores typed on the table's own card, the way a round is normally entered. */
async function enterTable(page, tableNumber, scores) {
  const card = `.tcard[data-table="${tableNumber}"]`;
  await page.waitForSelector(`${card} .ent`);
  const boxes = await page.$$(`${card} .ent`);
  for (let i = 0; i < boxes.length; i++) await boxes[i].fill(String(scores[i]));
  await page.click(`${card} [data-tsave]`);
  await page.waitForSelector(`${card} [data-tedit]`, { timeout: 10000 });
}

test('the built file runs a whole tournament from file://', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  assert.ok(fs.existsSync(path.join(OUT, OUTPUT_NAME)));

  const browser = await launch();
  const { context, page, errors, network } = await openApp(browser);

  try {
    await t.test('it loads with no network at all', async () => {
      assert.deepEqual(network, [], `the page fetched: ${network.join(', ')}`);
      assert.equal(await page.title(), 'Mahjong Tournament System');
    });

    await t.test('a tournament and roster can be created', async () => {
      await createTournament(page);
      const lede = await page.textContent('#playerLede');
      assert.match(lede, /8 ranked/);
      assert.match(lede, /2 tables/);
      assert.match(lede, /tables fill exactly/);
    });

    await t.test('seating is drawn', async () => {
      await drawRound(page);
      assert.equal((await page.$$('.tcard')).length, 2);
      assert.match(await page.textContent('#roundLede'), /0 of 2 tables reported/);
    });

    await t.test('the checksum catches a table that does not add up', async () => {
      await page.click('[data-more="1"]');
      await page.waitForSelector('.entry-row input');
      const inputs = await page.$$('.entry-row input');
      for (const [i, v] of [45000, 32000, 25000, 19000].entries()) {
        await inputs[i].fill(String(v));
      }
      await page.waitForTimeout(350);
      const checksum = await page.textContent('#eChecksum');
      assert.match(checksum, /Does not add up/);
      assert.match(checksum, /121,000/);
      const issue = await page.textContent('#ePreview');
      assert.match(issue, /must total 120,000/);
    });

    await t.test('it offers to fill in the last score', async () => {
      const inputs = await page.$$('.entry-row input');
      await inputs[3].fill('');
      await page.waitForTimeout(300);
      const hint = await page.textContent('#eHint');
      assert.match(hint, /Fill .* with 18,000/);
      await page.click('#eFill');
      await page.waitForTimeout(350);
      assert.match(await page.textContent('#eChecksum'), /Totals check out/);
    });

    await t.test('the preview shows placements and hanchan scores', async () => {
      const preview = await page.textContent('#ePreview');
      assert.match(preview, /\+30\.0/); // 45,000 -> +15 delta, +15 uma
      assert.match(preview, /-27\.0/);  // 18,000 -> -12 delta, -15 uma
    });

    await t.test('a table saves', async () => {
      await page.fill('#eBy', 'runner');
      await page.click('#eSave');
      await page.waitForSelector('#backdrop', { state: 'detached', timeout: 10000 });
      assert.match(await page.textContent('#roundLede'), /1 of 2 tables reported/);
    });

    await t.test('the round closes and standings appear', async () => {
      await enterTable(page, 2, [40000, 31000, 26000, 23000]);
      await page.click('#closeBtn');
      // Closing asks first, in the app's own dialog now, not the browser's.
      await page.click('#askOk');
      await page.waitForSelector('#genBtn', { timeout: 15000 });

      await page.click('nav.tabs button[data-view="standings"]');
      await page.waitForSelector('#standingsBody table.data tbody tr');
      const rows = await page.$$eval('#standingsBody table.data tbody tr',
        (trs) => trs.map((tr) => Array.from(tr.querySelectorAll('td'))
          .slice(0, 4).map((td) => td.textContent.trim())));
      assert.equal(rows.length, 8);
      assert.equal(rows[0][0], '1');
      assert.equal(rows[0][3], '+30.0');
      // Zero-sum: no riichi sticks were left, so the scores must cancel.
      const total = rows.reduce((a, r) => a + Number(r[3]), 0);
      assert.ok(Math.abs(total) < 1e-9, `standings should sum to 0, got ${total}`);
    });

    await t.test('the cut and a final round work', async () => {
      await page.click('nav.tabs button[data-view="finals"]');
      await page.waitForSelector('#cutBtn');
      await page.fill('#cSize', '4');
      await page.fill('#cRounds', '1');
      await page.click('#cutBtn');
      await page.waitForSelector('#undoCut', { timeout: 10000 });
      const through = await page.$$eval('#finalsBody ol li', (lis) => lis.length);
      assert.equal(through, 4);

      await page.click('nav.tabs button[data-view="round"]');
      await page.waitForSelector('#genBtn');
      await page.selectOption('#rPhase', 'final');
      await page.click('#genBtn');
      await page.waitForSelector('.tcard', { timeout: 30000 });
      // The final table, and the four who missed the cut at a side table.
      assert.equal((await page.$$('.tcard.typing')).length, 2);
      assert.match(await page.textContent('#tableGrid'), /The final.*Side tables/s);
    });

    await t.test('a side table is scored, and shows in the total', async () => {
      await enterTable(page, 2, [45000, 32000, 25000, 18000]);
      await page.click('nav.tabs button[data-view="standings"]');
      await page.click('[data-scope="total"]');
      await page.waitForSelector('#standingsBody table.data tbody tr');
      const played = await page.$$eval('#standingsBody table.data tbody tr',
        (trs) => trs.map((tr) => tr.querySelectorAll('td')[4].textContent.trim()));
      assert.equal(played.length, 8);
      assert.ok(new Set(played).size === 2, `hanchan played: ${played.join(', ')}`);
      await page.click('[data-scope="overall"]');
      assert.match(await page.textContent('#standingsBody thead'), /Total/);
      await page.click('nav.tabs button[data-view="round"]');
    });

    await t.test('print views render', async () => {
      const popup = page.waitForEvent('popup');
      await page.click('[data-print="seating"]');
      const sheet = await popup;
      await sheet.waitForLoadState('domcontentloaded');
      assert.match(await sheet.content(), /By player/);
      await sheet.close();
    });

    await t.test('the score strips are saved as a PDF, with something on every page', async () => {
      const saved = async (press) => {
        const [file] = await Promise.all([page.waitForEvent('download'), press()]);
        return { name: file.suggestedFilename(), bytes: fs.readFileSync(await file.path()) };
      };
      const round = await saved(() => page.click('[data-strips="round"]'));
      assert.match(round.name, /^score-strips-.*\.pdf$/);
      assert.equal(round.bytes.subarray(0, 5).toString(), '%PDF-');
      assert.match(round.bytes.toString('latin1'), /\/Count 1 /);
      // A white page packs down to a few KB. This one has words and boxes on it.
      assert.ok(round.bytes.length > 25000, `only ${round.bytes.length} bytes`);
      await go(page, 'backups');
      const blank = await saved(() => page.click('[data-strips="blank"]'));
      assert.match(blank.name, /blank\.pdf$/);
      assert.ok(blank.bytes.length > 15000 && blank.bytes.length < round.bytes.length);
      await go(page, 'round');
    });

    await t.test('the work survives a reload', async () => {
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('[data-open]', { timeout: 10000 });
      const cards = await page.$$eval('[data-open]', (els) => els.length);
      assert.equal(cards, 1, 'the tournament should still be listed after a reload');
      await page.click('[data-open]');
      await page.waitForSelector('nav.tabs button[data-view="round"]');
      await page.click('nav.tabs button[data-view="standings"]');
      await page.waitForSelector('#standingsBody table.data tbody tr');
      const first = await page.$eval('#standingsBody table.data tbody tr td:nth-child(4)',
        (td) => td.textContent.trim());
      assert.equal(first, '+30.0', 'the scores should come back unchanged');
    });

    await t.test('still no network requests, and no script errors', async () => {
      assert.deepEqual(network, [], `the page fetched: ${network.join(', ')}`);
      assert.deepEqual(errors, [], `script errors: ${errors.join(' | ')}`);
    });
  } finally {
    await context.close();
    await browser.close();
  }
});

test('it works at phone width', { skip: SKIP }, async () => {
  build({ out: OUT });
  const browser = await launch();
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(PAGE(), { waitUntil: 'load' });
    await page.waitForSelector('#tournamentList');
    await createTournament(page, 'Phone Cup');
    await drawRound(page);

    const scrolls = await page.evaluate(() =>
      document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    assert.equal(scrolls, false, 'the page scrolls sideways on a phone');

    await page.click('[data-more="1"]');
    await page.waitForSelector('.entry-row input');
    const box = await page.locator('.entry-row input').first().boundingBox();
    assert.ok(box.height >= 32, `score inputs are too small to tap: ${box.height}px`);
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('a tournament can be restored from a backup file', { skip: SKIP }, async () => {
  build({ out: OUT });
  const browser = await launch();
  // Event one: build a tournament and take its restore point.
  const first = await openApp(browser, { track: false });
  let json;
  try {
    await createTournament(first.page, 'Restore Cup');
    await drawRound(first.page);
    await enterTable(first.page, 1, [45000, 32000, 25000, 18000]);

    // The file an organiser would have: saved with the button, then read back.
    await go(first.page, 'backups');
    const [file] = await Promise.all([
      first.page.waitForEvent('download'), first.page.click('#dlRestore2')]);
    json = fs.readFileSync(await file.path(), 'utf8');
    assert.match(json, /riichi-tournament-restore/);
    assert.deepEqual(first.errors, [], first.errors.join(' | '));
  } finally {
    await first.context.close();
  }

  // A brand-new context is a brand-new profile: empty IndexedDB, as if this
  // were a different laptop.
  const second = await openApp(browser, { track: false });
  try {
    assert.equal((await second.page.$$('[data-open]')).length, 0,
      'a fresh profile should start with no tournaments');

    await second.page.setInputFiles('#restoreFile', {
      name: 'tournament.json',
      mimeType: 'application/json',
      buffer: Buffer.from(json, 'utf8'),
    });

    await second.page.waitForSelector('nav.tabs button[data-view="standings"]',
      { timeout: 15000 });
    await second.page.click('nav.tabs button[data-view="standings"]');
    await second.page.waitForSelector('#standingsBody table.data tbody tr');
    const rows = await second.page.$$eval('#standingsBody table.data tbody tr',
      (trs) => trs.map((tr) => Array.from(tr.querySelectorAll('td'))
        .slice(0, 4).map((td) => td.textContent.trim())));
    assert.equal(rows.length, 8, 'the whole roster should come back');
    assert.equal(rows[0][3], '+30.0', 'the scores should come back unchanged');
    assert.deepEqual(second.errors, [], second.errors.join(' | '));
  } finally {
    await second.context.close();
    await browser.close();
  }
});

/* Firefox asks the person whether a page may keep its data, and gives the page
 * no answer until they reply. The program once waited for that, and sat there
 * with no event list and no working buttons. */
test('it starts while the browser is still asking about storage', { skip: SKIP }, async () => {
  build({ out: OUT });
  const browser = await launch();
  const page = await browser.newPage();
  try {
    await page.addInitScript(() => {
      navigator.storage.persist = () => new Promise(() => {});
      navigator.storage.persisted = () => Promise.resolve(false);
    });
    await page.goto(PAGE(), { waitUntil: 'load' });
    await page.waitForSelector('#tournamentList > *', { timeout: 5000 });
    await page.fill('#newName', 'Unanswered Cup');
    await page.click('#createBtn');
    await page.waitForSelector('#view-setup.active', { timeout: 5000 });
  } finally {
    await browser.close();
  }
});

test('a round is typed in on the page, table after table', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors } = await openApp(browser);
  const box = (table, i) => page.locator(`.tcard[data-table="${table}"] .ent`).nth(i);
  const sum = (table) => page.textContent(`.tcard[data-table="${table}"] .tsum`);
  const canSave = (table) => page.isEnabled(`[data-tsave="${table}"]`);
  try {
    await createTournament(page, 'Typing Cup');
    await drawRound(page);

    await t.test('a table that does not add up says so, and cannot be saved', async () => {
      for (const [i, v] of ['45,200', '31400', '24 600', '19800'].entries()) await box(1, i).fill(v);
      assert.match(await sum(1), /1,000 too many/);
      assert.equal(await canSave(1), false);
      await box(1, 3).press('Enter');
      assert.match(await page.textContent('#toasts'), /Table 1 is 1,000 too many/);
      await box(1, 3).fill('17800');
      assert.match(await sum(1), /1,000 too few.*sticks left/);
      await box(1, 3).fill('abc');
      assert.match(await sum(1), /Numbers only/);
      assert.equal(await canSave(1), false);
    });

    await t.test('the fourth score is offered', async () => {
      await box(1, 3).fill('');
      await page.click('.tcard[data-table="1"] [data-tfill]');
      assert.equal(await box(1, 3).inputValue(), '18800');
      assert.equal(await canSave(1), true);
    });

    await t.test('the gear is faint until its table is being worked on', async () => {
      const colour = (n) => page.$eval(`[data-more="${n}"]`, (b) => getComputedStyle(b).color);
      const token = (name) => page.evaluate((v) => {
        const probe = document.body.appendChild(document.createElement('i'));
        probe.style.color = `var(${v})`;
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      }, name);
      const [faint, full] = [await token('--border-strong'), await token('--text')];
      await page.evaluate(() => document.activeElement.blur());
      await page.hover('h1#roundTitle');
      assert.equal(await colour(1), faint);
      await page.hover('.tcard[data-table="1"] .tnum');
      assert.equal(await colour(1), full, 'pointing at the table');
      assert.equal(await colour(2), faint, 'the table beside it');
      await page.hover('h1#roundTitle');
      await box(2, 0).focus();
      assert.equal(await colour(2), full, 'typing in the table');
    });

    await t.test('a table is the same size saved as it was being typed', async () => {
      // On a narrow window each table has a row to itself, so nothing stretches it.
      await page.setViewportSize({ width: 560, height: 900 });
      const shape = () => page.$eval('.tcard[data-table="1"]', (c) => {
        const top = c.getBoundingClientRect().top;
        const last = c.querySelector('.tfoot').getBoundingClientRect();
        return [c.offsetHeight, Math.round(last.top - top), c.offsetHeight - Math.round(last.bottom - top)];
      });
      const typing = await shape();
      await page.click('[data-tsave="1"]');
      await page.waitForSelector('[data-tedit="1"]');
      const saved = await shape();
      typing.forEach((v, i) => assert.ok(Math.abs(v - saved[i]) <= 1, `${typing} became ${saved}`));
      assert.ok(saved[2] < 24, `${saved[2]}px of empty space at the bottom`);
      assert.equal(await page.textContent('.tcard[data-table="1"] .tsum'), '120,000');
      await page.click('[data-tedit="1"]');
      await page.setViewportSize({ width: 1280, height: 900 });
    });

    await t.test('saving one table leaves what is typed at another', async () => {
      await box(2, 0).fill('38000');
      await box(2, 1).fill('33100');
      await page.click('[data-tsave="1"]');
      await page.waitForSelector('[data-tedit="1"]');
      assert.equal(await box(2, 0).inputValue(), '38000');
      assert.equal(await box(2, 1).inputValue(), '33100');
      // ... and goes on to the first empty box there.
      assert.ok(await box(2, 2).evaluate((e) => e === document.activeElement));
    });

    await t.test('Enter goes down the boxes, and saves after the last', async () => {
      await page.keyboard.type('27900');
      await page.keyboard.press('Enter');
      await page.keyboard.type('21000');
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-tedit="2"]');
      assert.match(await page.textContent('.tcard[data-table="2"]'), /38,000.*\+23\.0/s);
    });

    await t.test('a saved table can be edited, or left as it was', async () => {
      await page.click('[data-tedit="1"]');
      assert.equal(await box(1, 0).inputValue(), '45200');
      await box(1, 0).fill('1');
      await page.click('[data-tcancel="1"]');
      await page.waitForSelector('[data-tedit="1"]');
      assert.match(await page.textContent('.tcard[data-table="1"]'), /45,200/);
    });

    await t.test('an edit keeps the penalties and sticks already there', async () => {
      await page.click('[data-more="1"]');
      await page.fill('#eRiichi', '1');
      await page.locator('.entry-row input').nth(3).fill('17800');
      await page.click('#dialog summary');
      await page.locator('[data-cb]').first().fill('1');
      await page.click('#eSave');
      await page.waitForSelector('#backdrop', { state: 'detached' });
      await page.click('[data-tedit="1"]');
      assert.match(await sum(1), /120,000 incl\. 1 stick/);
      await box(1, 0).fill('44200');
      await box(1, 1).fill('32400');
      await page.click('[data-tsave="1"]');
      await page.waitForSelector('[data-tedit="1"]');
      await page.click('[data-more="1"]');
      assert.equal(await page.inputValue('#eRiichi'), '1');
      assert.equal(await page.locator('[data-cb]').first().inputValue(), '1');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#backdrop', { state: 'detached' });
    });

    await t.test('the sheet starts from what is typed on the card', async () => {
      await page.click('[data-tedit="2"]');
      await box(2, 0).fill('37000');
      await page.click('[data-more="2"]');
      assert.equal(await page.locator('.entry-row input').first().inputValue(), '37000');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#backdrop', { state: 'detached' });
    });

    await t.test('closing the round warns about scores not saved', async () => {
      await page.click('#closeBtn');
      assert.match(await page.textContent('#askText'), /typed at table 2 are not saved/);
      await page.click('#askCancel');
    });

    await t.test('four cells pasted from a spreadsheet fill the table', async () => {
      await box(2, 0).evaluate((el) => {
        const data = new DataTransfer();
        data.setData('text', '40000\n30000\n28000\n22000\n');
        const e = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(e, 'clipboardData', { value: data });
        el.dispatchEvent(e);
      });
      assert.equal(await box(2, 3).inputValue(), '22000');
      assert.equal(await canSave(2), true);
    });
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('the clock is right to the second, and across closing the program', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors } = await openApp(browser);
  /* Watch every frame for a while. The longest the figure was wrong for, in ms,
   * against the time worked out afresh from when Start was pressed. */
  const worst = (p, sel, startedAt) => p.evaluate(([css, from]) => new Promise((done) => {
    const until = Date.now() + 3200;
    let since = null;
    let most = 0;
    const look = () => {
      const left = 90 * 60 - (Date.now() - from) / 1000;
      const [m, s] = document.querySelector(css).textContent.split(':').map(Number);
      if (m * 60 + s === Math.ceil(left)) since = null;
      else {
        since = since || Date.now();
        most = Math.max(most, Date.now() - since);
      }
      if (Date.now() < until) requestAnimationFrame(look); else done(most);
    };
    look();
  }), [sel, startedAt]);
  try {
    await createTournament(page, 'Clock Cup');
    await drawRound(page);
    await page.waitForTimeout(430); // out of step with when the page opened
    await page.evaluate(() => {
      const b = document.querySelector('#rcToggle');
      b.addEventListener('click', () => { window.pressed = Date.now(); }, true);
      b.click();
    });
    const startedAt = await page.evaluate(() => window.pressed);

    await t.test('the figure changes on the second', async () => {
      const late = await worst(page, '#rcClock', startedAt);
      assert.ok(late < 350, `it was ${late}ms behind`);
    });

    await t.test('so does the one on the room display, on a timer of its own', async () => {
      const [shown] = await Promise.all([context.waitForEvent('page'), page.click('#dispOpen')]);
      await shown.waitForSelector('#clock .time');
      // The main page's timers stop dead, as good as they do once it is hidden.
      await page.evaluate(() => {
        for (let i = window.setTimeout(() => {}, 0); i > 0; i -= 1) window.clearTimeout(i);
        window.setTimeout = () => 0;
      });
      const late = await worst(shown, '#clock .time', startedAt);
      assert.ok(late < 350, `it was ${late}ms behind`);
      await shown.close();
    });

    await t.test('and it is right after the program has been closed', async () => {
      await page.goto('about:blank');
      await page.waitForTimeout(2300);
      await page.goto(PAGE());
      await page.click('[data-open]');
      await go(page, 'round');
      const late = await worst(page, '#rcClock', startedAt);
      assert.ok(late < 350, `it was ${late}ms behind`);
    });
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('a dialog keeps the keyboard, and gives it back', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors } = await openApp(browser);
  const at = () => page.evaluate(() => {
    const e = document.activeElement;
    return { dialog: Boolean(e.closest('#dialog')), ask: Boolean(e.closest('#ask')), table: e.dataset.table, id: e.id };
  });
  try {
    await createTournament(page, 'Keyboard Cup');
    await drawRound(page);

    await t.test('Tab never reaches the page behind the score sheet', async () => {
      await page.focus('[data-more="1"]');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.entry-row input');
      for (let i = 0; i < 30; i += 1) {
        await page.keyboard.press('Tab');
        const behind = await page.evaluate(() => Boolean(document.activeElement.closest('main, header.top, #sidenav')));
        assert.equal(behind, false, `Tab ${i + 1} left the sheet`);
      }
    });

    await t.test('closing it goes back to the table it was opened from', async () => {
      await page.focus('.entry-row input');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement.dataset.more === '1', null, { timeout: 5000 });
    });

    await t.test('so does saving, though the tables are drawn again', async () => {
      await page.keyboard.press('Enter');
      await page.waitForSelector('.entry-row input');
      const inputs = await page.$$('.entry-row input');
      for (const [i, v] of [45000, 32000, 25000, 18000].entries()) await inputs[i].fill(String(v));
      await page.focus('#eSave');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.activeElement.dataset.more === '1', null, { timeout: 5000 });
      assert.match(await page.textContent('#toasts[role="status"]'), /Table 1 saved/);
    });

    await t.test('a question over the sheet returns to the sheet', async () => {
      await page.keyboard.press('Enter');
      await page.waitForSelector('#eVerify');
      await page.focus('#eVerify');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#askInput');
      assert.ok((await at()).ask);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement.id === 'eVerify', null, { timeout: 5000 });
      await page.keyboard.press('Escape');
      await page.waitForSelector('#backdrop', { state: 'detached' });
    });

    await t.test('About takes the focus too, and the page works afterwards', async () => {
      await page.click('#aboutBtn');
      await page.waitForFunction(() => Boolean(document.activeElement.closest('#dialog')), null, { timeout: 5000 });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement.id === 'aboutBtn', null, { timeout: 5000 });
      await go(page, 'players');
    });

    await t.test('every field has a name', async () => {
      const unnamed = () => page.$$eval('input, select, textarea', (els) => els
        .filter((e) => !e.getAttribute('aria-label') && !(e.labels && e.labels.length))
        .map((e) => e.outerHTML.slice(0, 90)));
      assert.deepEqual(await unnamed(), []);
      await go(page, 'round');
      await page.click('[data-more="1"]');
      await page.waitForSelector('.entry-row input');
      assert.deepEqual(await unnamed(), []);
      await page.keyboard.press('Escape');
      await page.waitForSelector('#backdrop', { state: 'detached' });
    });

    await t.test('the font is in the page and in the windows it opens', async () => {
      const has = (p) => p.waitForFunction(() => [...document.fonts]
        .some((f) => /IBM Plex Sans/.test(f.family) && f.status === 'loaded'), null, { timeout: 5000 });
      await has(page);
      const [shown] = await Promise.all([context.waitForEvent('page'), page.click('#dispOpen')]);
      await has(shown);
      await shown.close();
      const [sheet] = await Promise.all([context.waitForEvent('page'), page.click('[data-print="seating"]')]);
      await has(sheet);
      await sheet.close();
    });
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('backups offer what this browser can do', { skip: SKIP }, async () => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors } = await openApp(browser);
  try {
    await createTournament(page, 'Backup Cup');
    await go(page, 'backups');
    // A folder in Chrome and Edge; a file saved by hand in Firefox and Safari.
    assert.equal(await page.locator('#pickFolder').count(), HAS_FS_ACCESS ? 1 : 0);
    assert.equal(await page.locator('#dlRestore').count(), HAS_FS_ACCESS ? 0 : 1);
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

/* ---------------------------------------------- tutorial, help, bubbles */

test('the tutorial runs a whole demo event in the browser', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors, network } = await openApp(browser);
  try {
    await page.click('#tourBtn');
    await page.waitForSelector('#tutorialBar.on');

    const total = Number((await page.textContent('.tut-count')).match(/of (\d+)/)[1]);
    assert.ok(total >= 10, `expected a full walkthrough, got ${total} steps`);

    const verdicts = [];
    const views = new Set();
    for (let i = 0; i < total; i += 1) {
      await page.waitForSelector('.tut-title');
      views.add(await page.$eval('section.view.active', (el) => el.id));
      const issue = await page.$('#tutorialPreview .issue');
      if (issue) verdicts.push((await issue.textContent()).replace(/\s+/g, ' ').trim());
      if (i < total - 1) {
        await page.click('#tutNext');
        await page.waitForFunction(
          (n) => document.querySelector('.tut-count')
            && document.querySelector('.tut-count').textContent.includes(`Step ${n + 2}`),
          i, { timeout: 10000 },
        );
      }
    }

    await t.test('it walked across several tabs', () => {
      assert.ok(views.size >= 5, `the tutorial only visited ${views.size} tab(s)`);
    });

    await t.test('it showed the real total check, rejecting then accepting', () => {
      assert.equal(verdicts.length, 2, 'expected two score previews');
      assert.match(verdicts[0], /Does not add up/i);
      assert.match(verdicts[0], /121,000 \/ 120,000/);
      assert.match(verdicts[1], /Totals check out/i);
      assert.match(verdicts[1], /120,000 \/ 120,000/);
    });

    await t.test('the last step offers Finish, not Next', async () => {
      assert.match((await page.textContent('#tutNext')).trim(), /Finish/);
    });

    // Prev must walk back, and the step counter with it.
    await page.click('#tutPrev');
    await page.waitForFunction((n) => document.querySelector('.tut-count')
      .textContent.includes(`Step ${n - 1}`), total, { timeout: 10000 });
    await t.test('Prev steps back', async () => {
      assert.match(await page.textContent('.tut-count'), new RegExp(`Step ${total - 1} of`));
    });

    // Finish, and the demo event is left in the list, named as a tutorial.
    await page.click('#tutNext');
    await page.waitForFunction((n) => document.querySelector('.tut-count')
      .textContent.includes(`Step ${n}`), total, { timeout: 10000 });
    await page.click('#tutNext');
    await page.waitForFunction(
      () => !document.querySelector('#tutorialBar').classList.contains('on'),
      null, { timeout: 10000 },
    );

    // Finishing reloads the event list asynchronously. Wait for an actual
    // entry: the empty state has text of its own ("No tournaments yet"), so
    // waiting for any text at all passes immediately and proves nothing.
    await page.waitForSelector('#view-home.active #tournamentList [data-open]',
      { timeout: 10000 });
    const listed = await page.$eval('#tournamentList', (el) => el.textContent);
    await t.test('the demo event is left behind, clearly named', () => {
      assert.match(listed, /Tutorial/, 'the demo event should be identifiable as one');
      assert.match(listed, /12 players/, 'the demo event should hold the demo roster');
    });

    assert.deepEqual(network, [], `the tutorial fetched: ${network.join(', ')}`);
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('the help page and the "?" bubbles work', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors, network } = await openApp(browser);
  try {
    await page.click('#helpBtn');
    await page.waitForSelector('#view-help.active .helptopic');

    const { TOPICS } = require('../src/help.js');
    await t.test('every topic is listed under its group and opens', async () => {
      const groups = [...new Set(TOPICS.map((x) => x.group))];
      assert.deepEqual(await page.$$eval('.helpgroup', (b) => b.map((x) => x.textContent)), groups);
      for (const group of groups) {
        const mine = TOPICS.filter((x) => x.group === group);
        await page.click(`.helpgroup[data-group="${group}"]`);
        assert.equal(await page.textContent('.helpgroup.on'), group);
        assert.deepEqual(await page.$$eval('.helpnav-item', (b) => b.map((x) => x.textContent)),
          mine.map((x) => x.title));
        // Choosing a group opens its first topic, so the page is never empty.
        assert.equal(await page.textContent('.helptopic h2'), mine[0].title);
        for (const { id, title } of mine) {
          await page.click(`.helpnav-item[data-topic="${id}"]`);
          assert.equal(await page.textContent('.helptopic h2'), title);
          const body = await page.textContent('.helptopic');
          assert.ok(body.trim().length > 150, `topic "${title}" rendered almost nothing`);
        }
      }
    });

    await t.test('a page can send you straight to the topic about it', async () => {
      await page.click('nav.tabs button[data-view="home"]');
      await page.click('#tournamentList [data-gohelp="restore"]');
      await page.waitForSelector('#view-help.active');
      assert.match(await page.textContent('.helptopic h2'), /Restoring/);
      assert.equal(await page.textContent('.helpgroup.on'), 'Backups and printing');
      await page.click('.helpgroup[data-group="Reference"]');
      await page.click('.helpnav-item[data-topic="trouble"]');
      await page.click('.helptopic [data-gohelp="restore"]');
      assert.match(await page.textContent('.helptopic h2'), /Restoring/);
    });

    await t.test('choosing a row never moves the rows around it', async () => {
      const heights = () => page.$$eval('.helpgroup, .helpnav-item',
        (b) => b.map((x) => x.getBoundingClientRect().height));
      for (const group of new Set(TOPICS.map((x) => x.group))) {
        await page.click(`.helpgroup[data-group="${group}"]`);
        const before = await heights();
        const last = page.locator('.helpnav-item').last();
        await last.click();
        assert.deepEqual(await heights(), before, `the rows under ${group} changed height`);
      }
    });

    await t.test('Next and Previous turn the pages in order', async () => {
      await page.click('.helpgroup[data-group="Getting started"]');
      assert.equal(await page.locator('.helpturn.back').count(), 0, 'nothing comes before the first');
      await page.click('.helpturn.next');
      assert.equal(await page.textContent('.helptopic h2'), TOPICS[1].title);
      const [back, next] = await page.$$eval('.helpturn', (b) => b.map((x) => x.getBoundingClientRect()));
      assert.ok(Math.abs(back.width - next.width) < 1 && back.height === next.height,
        'Previous and Next are different sizes');
      await page.click('.helpturn.back');
      assert.equal(await page.textContent('.helptopic h2'), TOPICS[0].title);
    });

    // Back out of help, then try the bubbles.
    await page.click('#helpBtn');
    await page.waitForSelector('#view-home.active');

    const bubbles = await page.$$('.qmark');
    await t.test('every bubble on the page has text behind it', async () => {
      assert.ok(bubbles.length >= 3, `only ${bubbles.length} "?" bubbles found`);
      for (const bubble of bubbles) {
        const key = await bubble.getAttribute('data-help');
        await bubble.click();
        await page.waitForSelector('#helpPop.on', { timeout: 5000 });
        const text = (await page.textContent('#helpPop p')).trim();
        assert.ok(text.length > 30, `the bubble for "${key}" showed nothing useful`);
        await page.keyboard.press('Escape');
        await page.waitForFunction(
          () => !document.querySelector('#helpPop').classList.contains('on'),
          null, { timeout: 5000 },
        );
      }
    });

    await t.test('a bubble closes on an outside click too', async () => {
      await bubbles[0].click();
      await page.waitForSelector('#helpPop.on', { timeout: 5000 });
      await page.click('h1');
      await page.waitForFunction(
        () => !document.querySelector('#helpPop').classList.contains('on'),
        null, { timeout: 5000 },
      );
    });

    assert.deepEqual(network, [], `help fetched: ${network.join(', ')}`);
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

/* ------------------------------------------------ rulesets in the browser */

test('a ruleset is chosen on the rules page, not when creating', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors, network } = await openApp(browser);
  try {
    await t.test('the creation card no longer picks a ruleset', async () => {
      assert.equal(await page.$('#newPreset'), null,
        'the ruleset dropdown should have moved to the rules page');
    });

    await page.fill('#newName', 'Ruleset Flow');
    await page.click('#createBtn');
    await page.waitForSelector('#view-setup.active');

    await t.test('creating lands on the full rules page', async () => {
      assert.equal(await page.$eval('section.view.active', (el) => el.id), 'view-setup');
    });

    const offered = await page.$$eval('#sPreset option',
      (o) => o.map((x) => x.value).filter(Boolean));
    await t.test('every published ruleset is offered', () => {
      for (const id of ['wrc2025', 'ema_rcr', 'saikouisen', 'mcr']) {
        assert.ok(offered.includes(id), `${id} is not offered as a starting point`);
      }
    });

    await t.test('choosing one names the document it comes from', async () => {
      await page.selectOption('#sPreset', 'saikouisen');
      await page.waitForFunction(() => document.querySelector('#presetNote').textContent.trim());
      const note = await page.textContent('#presetNote');
      assert.match(note, /Saikouisen/);
      assert.match(note, /1\.12/, 'the note should cite the rulebook version');
    });

    await t.test('filling it in does not save until asked', async () => {
      await page.click('#applyPreset');
      await page.waitForFunction(() => document.querySelector('#sUma0').value === '30');
      assert.equal(await page.$eval('#sChombo', (e) => e.value), '20');
      // Leaving without saving must drop it.
      await page.click('nav.tabs button[data-view="players"]');
      await page.waitForSelector('#view-players.active');
      await page.click('nav.tabs button[data-view="setup"]');
      await page.waitForSelector('#view-setup.active');
      assert.equal(await page.$eval('#sUma0', (e) => e.value), '15',
        'an unsaved fill-in should not survive leaving the page');
    });

    assert.deepEqual(network, [], network.join(', '));
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

test('an MCR event runs on table points', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors, network } = await openApp(browser);
  try {
    await page.fill('#newName', 'MCR Open');
    await page.click('#createBtn');
    await page.waitForSelector('#view-setup.active');
    await page.selectOption('#sPreset', 'mcr');
    await page.click('#applyPreset');
    await page.waitForFunction(() => document.querySelector('#sModel').value === 'table_points');

    await t.test('the form swaps uma for table points', async () => {
      assert.ok(await page.$('#sTp0'), 'table point fields should appear');
      assert.equal(await page.$('#sUma0'), null, 'uma fields should not');
      assert.equal(await page.$eval('#sStart', (e) => e.value), '0');
      assert.equal(await page.$eval('#sDivisor', (e) => e.value), '1');
    });

    await page.click('#saveSetup');
    await page.waitForFunction(() => !document.querySelector('#toasts').textContent.includes('error'));
    await page.waitForTimeout(300);

    await page.click('nav.tabs button[data-view="players"]');
    await page.waitForSelector('#bulkText');
    await page.fill('#bulkText', 'Player 01, Club A\nBravo, Club B\nCharlie, Club C\nDelta, Club D');
    await page.click('#bulkBtn');
    await page.waitForFunction(
      () => document.querySelectorAll('#playersBody table.data tbody tr').length === 4,
      null, { timeout: 10000 },
    );

    await page.click('nav.tabs button[data-view="round"]');
    await page.waitForSelector('#genBtn');
    await page.click('#genBtn');
    await page.waitForSelector('.tcard', { timeout: 20000 });
    await page.click('[data-more="1"]');
    await page.waitForSelector('.entry-row input');

    await t.test('score entry moves in ones, not hundreds', async () => {
      const step = await page.$eval('.entry-row input', (e) => e.getAttribute('step'));
      assert.equal(step, '1', 'MCR points do not come in hundreds');
    });

    // A real session: zero-sum, including negatives.
    const inputs = await page.$$('.entry-row input');
    for (const [i, v] of [120, 40, -30, -130].entries()) await inputs[i].fill(String(v));
    await page.waitForTimeout(400);

    await t.test('a zero-sum session is accepted', async () => {
      const checksum = (await page.textContent('#eChecksum')).replace(/\s+/g, ' ').trim();
      assert.match(checksum, /Totals check out/i, `got: ${checksum}`);
    });

    await t.test('the preview shows whole table points, not decimals', async () => {
      const preview = (await page.textContent('#ePreview')).replace(/\s+/g, ' ').trim();
      assert.match(preview, /\+4\b/, `expected 4 table points for first: ${preview}`);
      assert.ok(!/\+4\.0/.test(preview),
        `MCR keeps no decimals, but the preview shows them: ${preview}`);
    });

    await page.click('#eSave');
    await page.waitForSelector('#backdrop', { state: 'detached', timeout: 10000 });
    await page.click('#closeBtn');
    await page.click('#askOk');
    await page.waitForSelector('#genBtn', { timeout: 15000 });

    await page.click('nav.tabs button[data-view="standings"]');
    await page.waitForSelector('#standingsBody table.data tbody tr');
    const rows = await page.$$eval('#standingsBody table.data tbody tr',
      (trs) => trs.map((tr) => Array.from(tr.querySelectorAll('td'))
        .slice(0, 4).map((td) => td.textContent.trim())));

    await t.test('the standings rank on table points', () => {
      assert.equal(rows.length, 4);
      const points = rows.map((r) => r[3]);
      assert.deepEqual(points, ['+4', '+2', '+1', '0'],
        `expected 4/2/1/0 by rank, got ${points.join(', ')}`);
    });

    assert.deepEqual(network, [], network.join(', '));
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

/* --------------------------------------------------------------- about */

test('the About panel names the version, links home and closes', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors, network } = await openApp(browser);
  try {
    await t.test('the program is branded consistently', async () => {
      assert.equal(await page.title(), 'Mahjong Tournament System');
      assert.match(await page.textContent('.brand'), /Mahjong Tournament System/);
    });

    await page.click('#aboutBtn');
    await page.waitForSelector('#backdrop .about');

    await t.test('About names the version and links to the repository', async () => {
      const href = await page.$eval('.about a', (a) => a.href);
      assert.match(href, /github\.com\/MilkJugg24\/Mahjong-Tournament-System/);
      const pane = await page.textContent('.about');
      // The build injects the real version; unbuilt it would read "dev", which
      // would mean About is reporting a version nobody can have downloaded.
      assert.match(pane, /Version \d+\.\d+\.\d+/, `About shows: ${pane.slice(0, 80)}`);
    });

    await t.test('the repository link opens safely in a new tab', async () => {
      const rel = await page.$eval('.about a', (a) => a.rel);
      assert.match(rel, /noopener/, 'an external link needs rel=noopener');
    });

    await t.test('Escape closes it', async () => {
      await page.keyboard.press('Escape');
      await page.waitForSelector('#backdrop', { state: 'detached', timeout: 5000 });
    });

    assert.deepEqual(network, [], network.join(', '));
    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

/* ------------------------------------------------------------- discord */

test('Discord posting is set up, used, and rehearsable on a test event',
  { skip: SKIP }, async (t) => {
    build({ out: OUT });
    const browser = await launch();
    const { context, page, errors } = await openApp(browser, { track: false });
    const posts = [];
    try {
      // Nothing real is contacted: the webhook route is intercepted.
      await page.route('**/api/webhooks/**', (r) => {
        const id = `m${posts.length + 1}`;
        posts.push({
          method: r.request().method(),
          url: r.request().url(),
          body: r.request().postData() || '',
          id,
        });
        r.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id }),
        });
      });

      await page.fill('#newName', 'Discord Event');
      await page.click('#createBtn');
      await page.waitForSelector('#view-setup.active');
      await page.click('nav.tabs button[data-view="discord"]');
      await page.waitForSelector('#dcUrl');

      await t.test('a URL that is not a webhook is refused before any request', async () => {
        await page.fill('#dcUrl', 'https://example.com/not-a-webhook');
        await page.click('#dcSave');
        await page.waitForFunction(
          () => /does not look like a Discord webhook/i.test(
            document.querySelector('#toasts').textContent),
          null, { timeout: 5000 },
        );
        assert.equal(posts.length, 0, 'a bad URL must not reach the network');
      });

      await page.fill('#dcUrl', 'https://discord.com/api/webhooks/123456789012345678/tok_en-ABC');
      await page.click('#dcSave');
      await page.waitForFunction(
        () => !document.querySelector('#dcPost').disabled, null, { timeout: 5000 });

      await t.test('posting sends one message and asks for its id back', async () => {
        await page.click('#dcPost');
        await page.waitForFunction(() => /posted/i.test(
          document.querySelector('#discordBody').textContent), null, { timeout: 8000 });
        assert.ok(posts.length >= 1, 'nothing was posted');
        assert.equal(posts[0].method, 'POST');
      });

      const before = posts.length;

      /* Test mode used to be barred from posting, which made the one feature
       * an organiser most wants to rehearse the one they could not. It posts
       * now; what has to hold is that it is marked, and that it does not edit
       * over the real event's live posts. */
      await t.test('the tutorial demo posts, marked as a test', async () => {
        await page.click('#tourBtn');
        await page.waitForSelector('#tutorialBar.on');
        const total = Number((await page.textContent('.tut-count')).match(/of (\d+)/)[1]);
        for (let i = 0; i < total - 1; i += 1) {
          await page.click('#tutNext');
          await page.waitForTimeout(80);
        }
        // Longer than the change debounce, so the post has fired by now.
        await page.waitForTimeout(5000);
        const sent = posts.slice(before);
        assert.ok(sent.length >= 1, 'the demo event posted nothing');
        for (const req of sent) {
          assert.match(req.body, /Test tournament/,
            'a demo post reached the channel unmarked');
        }
      });

      await t.test('a rehearsal does not edit the real event\'s posts', () => {
        const realIds = posts.slice(0, before).map((r) => r.id);
        const edited = posts.slice(before)
          .map((r) => (r.url.match(/\/messages\/(\w+)/) || [])[1])
          .filter(Boolean);
        for (const id of edited) {
          assert.ok(!realIds.includes(id),
            `the demo edited message ${id}, which belongs to the real event`);
        }
      });

      assert.deepEqual(errors, [], errors.join(' | '));
    } finally {
      await context.close();
      await browser.close();
    }
  });

/* Test mode, from the organiser's side.
 *
 * Two things have to hold. The generators must save a usable field without
 * anyone typing a name, and the banner must be impossible to miss on every
 * page -- a tournament run by accident in test mode, and discovered on the
 * morning, is the failure this feature could cause.
 */
test('test mode generates a field and says so on every page', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors } = await openApp(browser);

  try {
    await t.test('the toggle marks the tournament', async () => {
      await page.fill('#newName', 'Test Mode Cup');
      await page.check('#newTestMode');
      await page.click('#createBtn');
      await page.waitForSelector('#view-setup.active');
      await page.waitForSelector('#testBanner.on');
      const text = await page.textContent('#testBanner');
      assert.match(text, /test/i, `the banner does not say what it is: "${text}"`);
    });

    await t.test('the banner is on every page, not just the first', async () => {
      for (const view of ['players', 'round', 'standings', 'setup']) {
        await page.click(`nav.tabs button[data-view="${view}"]`);
        await page.waitForSelector(`#view-${view}.active`);
        const on = await page.isVisible('#testBanner.on');
        assert.ok(on, `no banner on the ${view} page`);
      }
    });

    await t.test('a roster can be generated instead of typed', async () => {
      await page.click('nav.tabs button[data-view="players"]');
      await page.waitForSelector('#view-players.active');
      await page.fill('#tdCount', '12');
      await page.fill('#tdClubs', '3');
      await page.fill('#tdSubs', '2');
      await page.click('#tdFill');
      // Generate fills the paste box rather than the roster, so the organiser
      // can see and edit what is about to be added. Then the usual button.
      await page.waitForFunction(
        () => document.querySelector('#bulkText').value.split('\n').length === 14,
        { timeout: 10000 });
      await page.click('#bulkBtn');
      await page.waitForFunction(
        () => document.querySelectorAll('#playersBody table.data tbody tr').length === 14,
        { timeout: 10000 });

      const names = await page.$$eval('#playersBody table.data tbody tr [data-f="name"]',
        (els) => els.map((e) => e.value.trim()));
      const clubs = await page.$$eval('#playersBody table.data tbody tr [data-f="club"]',
        (els) => els.map((e) => e.value.trim()));
      assert.equal(names.length, 14);
      for (const n of names) {
        assert.match(n, /^(Player|Sub)\d+$/, `"${n}" could be read as a real person`);
      }
      assert.deepEqual([...new Set(clubs)].sort(), ['Club1', 'Club2', 'Club3']);
    });

    await t.test('generated subs come in as sit-ins, not as ranked players', async () => {
      // parsePlayerCsv has no column for a role, so this is ui.js deciding it
      // from the name. It was wrong once: every Sub arrived ranked.
      const roles = await page.$$eval('#playersBody table.data tbody tr', (rows) => rows.map(
        (r) => [r.querySelector('[data-f="name"]').value.trim(),
          r.querySelector('[data-f="role"]').value]));
      const subs = roles.filter(([n]) => /^Sub/.test(n));
      assert.equal(subs.length, 2);
      for (const [n, role] of subs) assert.equal(role, 'sit_in', `${n} is ${role}`);
      for (const [n, role] of roles.filter(([x]) => /^Player/.test(x))) {
        assert.equal(role, 'player', `${n} is ${role}`);
      }
    });

    await t.test('scores can be filled in, and the standings come out right', async () => {
      await drawRound(page);
      await page.click('#tdScores');
      await page.waitForFunction(
        () => document.querySelectorAll('.tcard').length > 0
          && document.querySelectorAll('.tcard.pending').length === 0,
        { timeout: 20000 });

      await page.click('#closeBtn');
      await page.click('#askOk');
      await page.click('nav.tabs button[data-view="standings"]');
      await page.waitForSelector('#view-standings.active');
      await page.waitForFunction(
        () => document.querySelectorAll('#standingsBody table.data tbody tr').length === 12,
        { timeout: 10000 });
    });

    await t.test('the flag is stored, not just held in memory', async () => {
      // A reload lands on the events list -- there is no session restore -- so
      // what matters is that reopening the event brings the banner back.
      // The box must not stay ticked, or the next event, a real one, would be
      // a test as well and never be backed up. Firefox also restores ticked
      // boxes on a reload, so it is checked on both sides of one.
      assert.equal(await page.isChecked('#newTestMode'), false, 'still ticked after creating');
      await page.$eval('#newTestMode', (box) => { box.checked = true; });
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('#tournamentList [data-open]');
      assert.equal(await page.isChecked('#newTestMode'), false, 'still ticked after a reload');
      assert.equal(await page.isVisible('#testBanner.on'), false,
        'the banner showed with no event open');
      await page.click('#tournamentList [data-open]');
      await page.waitForSelector('#testBanner.on');
    });

    await t.test('a normal tournament has no banner', async () => {
      await page.click('nav.tabs button[data-view="home"]');
      await page.waitForSelector('#view-home.active');
      await page.fill('#newName', 'Real Cup');
      await page.click('#createBtn');
      await page.waitForSelector('#view-setup.active');
      await page.waitForFunction(
        () => !document.querySelector('#testBanner').classList.contains('on'),
        { timeout: 5000 });
      assert.equal(await page.isVisible('#tdScores'), false,
        'the score filler is offered outside test mode');
    });

    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

/* The tutorial callout: where it sits, and the page under it.
 *
 * The callout floats beside the control each step is about. Three things have
 * to hold, and all three were faults in the bottom-sheet design it replaced:
 * it must not cover its own target, it must stay on the target when the page
 * moves, and the page must not move or change except when the tutorial says
 * so.
 *
 * Measured at 1536x864, which is a 1920x1080 screen at 125% scaling -- the
 * case that showed up the old design.
 */
test('the tutorial callout keeps out of its own way', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const context = await browser.newContext({
    viewport: { width: 1536, height: 864 },
    deviceScaleFactor: 1.25,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

  try {
    await page.goto(PAGE(), { waitUntil: 'load' });
    await page.waitForSelector('#tournamentList');
    await page.click('#tourBtn');
    await page.waitForSelector('#tutorialBar.on');

    await t.test('the page is handed over to the tutorial', async () => {
      const state = await page.evaluate(() => ({
        locked: document.documentElement.classList.contains('rt-locked'),
        main: document.querySelector('main').hasAttribute('inert'),
        tabs: document.querySelector('#sidenav').hasAttribute('inert'),
        header: document.querySelector('header.top').hasAttribute('inert'),
      }));
      assert.deepEqual(state, {
        locked: true, main: true, tabs: true, header: true,
      });
    });

    await t.test('the reader cannot scroll the page out from under the highlight', async () => {
      // This is the reported bug: scrolling slid the page away while the
      // callout stayed put, so the text described something off screen.
      await page.mouse.move(700, 500);
      await page.mouse.wheel(0, 700);
      await page.waitForTimeout(250);
      assert.equal(await page.evaluate(() => window.scrollY), 0,
        'a wheel scroll moved the page');
    });

    await t.test('nothing but the callout answers a click', async () => {
      const before = await page.evaluate(
        () => document.querySelector('.view.active').id);
      await page.click('nav.tabs button[data-view="backups"]', { force: true, timeout: 2000 })
        .catch(() => { /* blocked is the point */ });
      assert.equal(await page.evaluate(() => document.querySelector('.view.active').id),
        before, 'a locked tab changed the view');
    });

    await t.test('every step clears its target, or corners itself out of the way', async () => {
      const total = Number((await page.textContent('.tut-count')).match(/of (\d+)/)[1]);
      const covered = [];
      const offscreen = [];
      let tallest = 0;

      for (let i = 0; i < total; i += 1) {
        await page.waitForTimeout(620); // the smooth scroll, then the re-place
        const m = await page.evaluate(() => {
          const bar = document.querySelector('#tutorialBar');
          const spot = document.querySelector('.rt-spot');
          const r = (el) => {
            const b = el.getBoundingClientRect();
            return {
              left: b.left, top: b.top, right: b.right, bottom: b.bottom, h: b.height,
            };
          };
          return {
            step: document.querySelector('.tut-count').textContent.trim(),
            side: bar.dataset.side,
            bar: r(bar),
            spot: spot ? r(spot) : null,
          };
        });

        tallest = Math.max(tallest, m.bar.h);
        const b = m.bar;
        if (b.left < 0 || b.top < 0 || b.right > 1536 || b.bottom > 864) {
          offscreen.push(m.step);
        }
        // A step that points at something has to leave it visible. The two
        // placements that knowingly overlap are 'inside' -- a target bigger
        // than the space around it -- and 'center', which has no target.
        if (m.spot && m.side !== 'inside' && m.side !== 'center') {
          const hit = !(b.right <= m.spot.left || b.left >= m.spot.right
            || b.bottom <= m.spot.top || b.top >= m.spot.bottom);
          if (hit) covered.push(`${m.step} (side=${m.side})`);
        }
        if (i < total - 1) await page.click('#tutNext');
      }

      assert.deepEqual(covered, [], `the callout covered: ${covered.join(', ')}`);
      assert.deepEqual(offscreen, [], `the callout left the window: ${offscreen.join(', ')}`);
      // The whole point of the rewrite. The sheet was 50vh plus 54vh of page
      // padding; anything near half the window is a regression to that.
      assert.ok(tallest <= 864 * 0.42,
        `the callout grew to ${Math.round(tallest)}px of 864 -- it must stay small`);
    });

    await t.test('finishing gives the page back', async () => {
      await page.click('#tutNext');
      await page.waitForTimeout(300);
      const after = await page.evaluate(() => ({
        on: document.querySelector('#tutorialBar').classList.contains('on'),
        locked: document.documentElement.classList.contains('rt-locked'),
        inert: document.querySelectorAll('[inert]').length,
        spots: document.querySelectorAll('.rt-spot').length,
        anim: document.querySelectorAll('.rt-press, .rt-fill').length,
      }));
      assert.deepEqual(after, {
        on: false, locked: false, inert: 0, spots: 0, anim: 0,
      });
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(200);
      assert.ok(await page.evaluate(() => window.scrollY) >= 0);
    });

    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

/* The step demonstrations.
 *
 * Each one is decoration over data the step has already written through the
 * store, so the test that matters is the reduced-motion one: a reader who has
 * asked for no animation must still see the finished state.
 */
test('a step shows its work: typing, filling and pressing', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();

  const open = async (reduce) => {
    const context = await browser.newContext({
      viewport: { width: 1536, height: 864 },
      reducedMotion: reduce ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    await page.goto(PAGE(), { waitUntil: 'load' });
    await page.waitForSelector('#tournamentList');
    await page.click('#tourBtn');
    await page.waitForSelector('#tutorialBar.on');
    await page.click('#tutNext');
    await page.click('#tutNext'); // the roster step
    return { context, page };
  };

  try {
    await t.test('the roster is typed into the real box', async () => {
      const { context, page } = await open(false);
      try {
        await page.waitForTimeout(90);
        const early = (await page.inputValue('#bulkText')).length;
        await page.waitForTimeout(2200);
        const late = await page.inputValue('#bulkText');
        assert.ok(early > 0 && early < late.length,
          `it should still be typing at 90ms: ${early} of ${late.length}`);
        assert.match(late, /Player 01, Club A/);
        assert.match(late, /Player 12/, 'the whole roster should arrive');
      } finally { await context.close(); }
    });

    await t.test('the seating cards arrive one after another', async () => {
      const { context, page } = await open(false);
      try {
        await page.click('#tutNext'); // the draw
        await page.waitForTimeout(60);
        const fill = await page.evaluate(() => Array.from(
          document.querySelectorAll('.rt-fill'), (r) => r.style.getPropertyValue('--d')));
        assert.ok(fill.length >= 3, `expected a card per table, got ${fill.length}`);
        assert.deepEqual(fill.slice(0, 3), ['0s', '0.045s', '0.09s'],
          'they should be staggered, not all at once');
      } finally { await context.close(); }
    });

    await t.test('a button the step is about is shown being pressed', async () => {
      const { context, page } = await open(false);
      try {
        for (let i = 0; i < 5; i += 1) {
          await page.click('#tutNext');
          await page.waitForTimeout(120);
        }
        assert.ok(await page.evaluate(
          () => document.querySelector('#genBtn').classList.contains('rt-press')),
        'the close step should press the draw button');
      } finally { await context.close(); }
    });

    await t.test('asking for no animation still shows the finished state', async () => {
      const { context, page } = await open(true);
      try {
        await page.waitForTimeout(250);
        const text = await page.inputValue('#bulkText');
        assert.match(text, /Player 12/, 'the roster must be there, just not typed');
        assert.equal(await page.evaluate(
          () => document.querySelectorAll('.rt-fill, .rt-press').length), 0,
        'nothing should be animating');
      } finally { await context.close(); }
    });
  } finally {
    await browser.close();
  }
});

/* The look, in a real page: a table's tile turning over as its scores go in. */
test('the drawings follow the scores', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors } = await openApp(browser);

  try {
    await createTournament(page, 'Look Cup');
    await drawRound(page);

    await t.test('every seat is drawn as a tile', async () => {
      const winds = await page.$$eval('.tcard[data-table="1"] .wt',
        (els) => els.map((e) => e.getAttribute('aria-label')));
      assert.deepEqual(winds, ['East', 'South', 'West', 'North']);
    });

    await t.test('a table is face down, then face up, then ticked', async () => {
      const state = () => page.$eval('.tcard[data-table="1"] .tstat',
        (el) => [el.textContent.trim(), el.querySelector('.st').getAttribute('class')]);
      assert.deepEqual(await state(), ['to play', 'st down']);
      await enterTable(page, 1, [45000, 32000, 25000, 18000]);
      assert.deepEqual(await state(), ['entered', 'st up']);
      await page.click('[data-more="1"]');
      await page.click('#eVerify');
      await page.fill('.ask input', 'Referee');
      await page.click('.ask-actions button.primary');
      await page.waitForSelector('#backdrop', { state: 'detached' });
      assert.deepEqual(await state(), ['verified', 'st done']);
    });

    await t.test('the menu shows the event as tiles, and says it in words', async () => {
      const label = await page.getAttribute('#navEvent .prow', 'aria-label');
      assert.match(label, /^0 of \d+ hanchan complete$/);
      assert.match(await page.textContent('#navEvent .lcount'), /^0 of \d+ played$/);
    });

    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
    await browser.close();
  }
});

/* The navigation pane.
 *
 * Everything you can go to is in one pane, grouped by when you need it, with
 * the group for the event's current state marked "now". Beside the page on a
 * wide screen, over it on a narrow one.
 */
test('one pane holds all the navigation, grouped by when you need it', { skip: SKIP }, async (t) => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page, errors } = await openApp(browser);
  const now = () => page.$$eval('.navgroup.now', (g) => g.map((x) => x.dataset.phase));

  try {
    await t.test('the pages sit in groups, and the header holds nothing else', async () => {
      const groups = await page.$$eval('#sidenav .navgroup', (g) => g.map((x) => x.textContent.trim()));
      assert.deepEqual(groups, ['Configuration', 'Event', 'Extra']);
      const extra = await page.$$eval('nav.tabs button[data-view]', (b) => b.map((x) => x.dataset.view));
      assert.deepEqual(extra.slice(-2), ['backups', 'discord'], 'backups and Discord are the extras');
      const foot = await page.$$eval('#sidenav .navapp button', (b) => b.map((x) => x.textContent.trim()));
      assert.deepEqual(foot, ['Tutorial', 'Help', 'About']);
      const inHeader = await page.$$eval('header.top button', (b) => b.map((x) => x.id));
      assert.deepEqual(inHeader, ['navToggle'], 'every other button lives in the pane');
      for (const id of ['tourBtn', 'helpBtn', 'aboutBtn']) {
        assert.ok(await page.$(`#sidenav #${id}`), `${id} is not in the pane`);
      }
    });

    await t.test('with no event open, only what works is shown', async () => {
      const shown = await page.$$eval('#sidenav button',
        (b) => b.filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
      assert.deepEqual(shown, ['Events', 'Tutorial', 'Help', 'About']);
      assert.equal(await page.isVisible('#sidenav .navgroup'), false, 'an empty heading shows');
    });

    await t.test('the group for where the event stands is marked now', async () => {
      assert.deepEqual(await now(), [], 'no event open, nothing is now');
      await createTournament(page, 'Nav Cup');
      assert.deepEqual(await now(), ['config']);
      const card = await page.textContent('#navEvent');
      assert.match(card, /Nav Cup/);
      await drawRound(page);
      assert.deepEqual(await now(), ['event']);
      assert.match(await page.textContent('#navEvent'), /Hanchan 1 in play/);
    });

    await t.test('pages are set in from their heading', async () => {
      const [head, item] = await page.evaluate(() => {
        const left = (el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().left;
        };
        return [left(document.querySelector('#navPages .navgroup')),
          left(document.querySelector('#navPages button'))];
      });
      assert.ok(item >= head + 12, `heading at ${head}, page at ${item}`);
    });

    await t.test('the page you are on is marked', async () => {
      const current = await page.$$eval('[aria-current="page"]', (b) => b.map((x) => x.dataset.view));
      assert.deepEqual(current, ['round']);
    });

    await t.test('Discord has a page of its own, and Backups no longer carries it', async () => {
      await go(page, 'discord');
      assert.ok(await page.$('#discordBody #dcUrl'));
      await go(page, 'backups');
      assert.equal(await page.$('#backupsBody #dcUrl'), null);
      await go(page, 'round');
    });

    await t.test('on a wide screen it sits beside the page, and closing it is remembered', async () => {
      const mainLeft = () => page.$eval('main', (m) => m.getBoundingClientRect().left);
      const paneRight = await page.$eval('#sidenav', (p) => p.getBoundingClientRect().right);
      assert.ok(await mainLeft() >= paneRight, 'the pane covers the page');
      await page.click('#navToggle');
      await page.waitForTimeout(300);
      assert.equal(await page.isVisible('#sidenav nav.tabs button[data-view="round"]'), false);
      assert.equal(await page.evaluate(() => localStorage.getItem('rt_nav')), 'closed');
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('#tournamentList');
      assert.equal(await page.getAttribute('#navToggle', 'aria-expanded'), 'false');
      await page.click('#navToggle');
      assert.equal(await page.evaluate(() => localStorage.getItem('rt_nav')), 'open');
    });

    await t.test('switching events is in the pane too', async () => {
      await page.click('#tournamentList [data-open]');
      await page.waitForSelector('#navEvent #switchBtn');
      await page.click('#navEvent #switchBtn');
      await page.waitForSelector('#view-home.active');
      assert.equal(await page.isVisible('#navPages'), false, 'the pages of a closed event still show');
      assert.equal(await page.textContent('#navEvent'), '');
    });

    assert.deepEqual(errors, [], errors.join(' | '));
  } finally {
    await context.close();
  }

  // A phone: the pane starts closed, opens over the page, and gets out of
  // the way once something is picked.
  const phone = await browser.newContext(PHONE);
  const p = await phone.newPage();
  try {
    await p.goto(PAGE(), { waitUntil: 'load' });
    await p.waitForSelector('#tournamentList');
    await t.test('on a phone it starts closed, and closes again after a pick', async () => {
      assert.equal(await p.getAttribute('#navToggle', 'aria-expanded'), 'false');
      await p.click('#navToggle');
      await p.waitForSelector('#navScrim', { state: 'visible' });
      await p.click('#helpBtn');
      await p.waitForSelector('#view-help.active');
      assert.equal(await p.getAttribute('#navToggle', 'aria-expanded'), 'false');
      await p.click('#navToggle');
      await p.click('#navScrim', { position: { x: 360, y: 400 } });
      assert.equal(await p.getAttribute('#navToggle', 'aria-expanded'), 'false');
    });
  } finally {
    await phone.close();
    await browser.close();
  }
});

/* Two faults that only measuring a real page shows: the West tile once shared
 * a class name with the display's own rule and came out smaller than the
 * rest, and the score sheet let fields scroll behind its Save button. */
test('the tiles match in size, and no field sits behind Save', { skip: SKIP }, async () => {
  build({ out: OUT });
  const browser = await launch();
  const { context, page } = await openApp(browser);
  try {
    await createTournament(page, 'Size Cup');
    await drawRound(page);
    const [disp] = await Promise.all([context.waitForEvent('page'), page.click('#dispOpen')]);
    await disp.waitForSelector('.tbl .wt');
    const widths = await disp.$$eval('.tbl .wt', (els) => els.map((e) => e.offsetWidth));
    assert.equal(new Set(widths).size, 1, `tile widths differ: ${widths.join(', ')}`);

    await page.click('[data-more="1"]');
    const inputs = await page.$$('.entry-row input');
    for (const [i, v] of [45000, 32000, 25000, 18000].entries()) await inputs[i].fill(String(v));
    await page.waitForTimeout(350);
    // With everything open, every field can be scrolled clear of the buttons,
    // and at any point what scrolls stops where the buttons start.
    for (const height of [900, 700, 560]) {
      await page.setViewportSize({ width: 1280, height });
      await page.click('#dialog summary');
      await page.waitForFunction(() => {
        const d = document.querySelector('#dialog details').getBoundingClientRect();
        const bar = document.querySelector('.sheet-actions').getBoundingClientRect();
        return d.height > 100 && d.top < bar.top - 60;
      }, null, { timeout: 5000 });
      const hidden = await page.evaluate(() => {
        const bar = document.querySelector('.sheet-actions').getBoundingClientRect();
        const body = document.querySelector('.sheet-body').getBoundingClientRect();
        const sheet = document.querySelector('.sheet').getBoundingClientRect();
        const out = [];
        if (body.bottom > bar.top + 0.5) out.push('the scrolling part runs under the buttons');
        if (bar.bottom > sheet.bottom + 0.5 || sheet.bottom > innerHeight + 0.5) out.push('the buttons are cut off');
        for (const field of document.querySelectorAll('.sheet-body input')) {
          field.scrollIntoView({ block: 'nearest' });
          const r = field.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.bottom - 3);
          if (top !== field) out.push(field.getAttribute('aria-label') || field.id);
        }
        return out;
      });
      assert.deepEqual(hidden, [], `at ${height}px high: ${hidden.join(', ')}`);
      await page.click('#dialog summary');
    }
  } finally {
    await context.close();
    await browser.close();
  }
});
