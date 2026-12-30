/* Help content: the help page, and the text behind every "?" bubble.
 *
 * Pure data, no DOM. Kept apart from ui.js so the wording can be checked by a
 * test -- every "?" in the markup has to resolve to a key in FIELD_HELP, and
 * every link between topics has to lead to one.
 */
(function () {
'use strict';

/* The text behind each "?" bubble, keyed by the data-help attribute.
 * Short: one or two sentences. Anything longer belongs in a help topic. */
const FIELD_HELP = {
  mode: 'In person prints table numbers and seating lists. Online adds a lobby '
    + 'or room code to each table instead. Nothing else changes -- scoring is identical.',

  rounds: 'How many hanchan everyone plays before the cut. You are not locked in -- '
    + 'add or drop rounds later if the day runs long or short.',

  'cut-size': 'How many players go through to the finals. 4 is the usual choice, '
    + 'so the top four play one final table. Set it to 0 for no cut at all, and the '
    + 'event is decided on the qualifying standings.',

  'final-rounds': 'How many hanchan the finalists play after the cut.',

  'bulk-players': 'One player per line. Put a comma after the name to record their '
    + 'club: "Player 01, Club A". A third comma-separated field is kept as a '
    + 'contact note. Lines starting with # are ignored, and duplicate names are skipped, '
    + 'so you can paste the same list twice without making a mess.',

  'player-role': 'A ranked player appears in the standings. A sit-in fills an empty '
    + 'seat so a table can play, but is never ranked -- use it for a club member who '
    + 'steps in to make up a four. Sit-ins are only seated when they complete a '
    + 'table; when the ranked players fill the tables on their own, they sit out.',

  'change-seats': 'Pick a seated player, then who takes their place. Two seated players '
    + 'swap. Someone sitting out takes the seat, and the other sits out on the same bye '
    + 'score. Someone not in this round -- a late arrival, or a sit-in for a no-show -- '
    + 'takes the seat, and the player they replace leaves the round with no score; add '
    + 'a penalty on the Cut & finals tab if your rules give one for a missed hanchan.',

  'round-clock': 'Start it when play begins. It counts down from Minutes per hanchan on '
    + 'the Setup tab, turns amber with fifteen minutes left, and at zero the hand in play '
    + 'finishes and no new one starts. The ARA calls the time left at 30, 45, 60 and 75 '
    + 'minutes. Pause and Resume lose nothing, and closing the round stops it.',

  'room-display': 'Opens in a new tab: drag it to the projector or out into its own '
    + 'window, and make it full screen. It shows the clock with the seating (table by '
    + 'table, subs in their own colour), the standings, or the clock alone. Switch here '
    + 'or with the ▾ at the top of the display. The text fills the screen and keeps up '
    + 'with your changes, so leave this tab open.',

  'sign-in': 'Tick people off as they arrive: the Here box, or type part of a name '
    + 'and press Enter when only one matches. When everyone who is coming is here, '
    + '"Withdraw the ... not signed in" marks the rest withdrawn in one go, so they '
    + 'are left out of the draw. Clear sign-in starts again for another day.',

  'player-status': 'Withdrawn players keep the results they have already earned but '
    + 'are left out of every future draw. Use this rather than deleting someone who '
    + 'has played, or their earlier opponents lose the record of those games.',

  'riichi-left': 'Riichi sticks still on the table when the hanchan ended. They are '
    + 'counted towards the table total, so a table that ends with two sticks left '
    + 'reads 118,000 in scores plus 2,000 in sticks.',

  chombo: 'A chombo is recorded as a tournament penalty under WRC 2025 -- it does not '
    + 'change the points on the table. Enter how many chombo that player made; the '
    + 'penalty is applied to their tournament score.',

  penalty: 'Any other points penalty the referee has given, entered in tournament '
    + 'points rather than table points. Write what it was for in the note so the '
    + 'printed sheet and the CSV log both show it.',

  'test-mode': 'Creates a practice tournament instead of a real one. You get '
    + 'buttons to generate made-up players and fill in made-up scores, and every '
    + 'page says it is a test. No CSVs are written to your backup folder. Discord '
    + 'posting does work, so the feature can be rehearsed; those posts are '
    + 'coloured and labelled as a test. Use it to try the program, or to '
    + 'rehearse before an event.',

  discord: 'Posts the current pairings and standings into one Discord channel, '
    + 'and edits those two messages as the day goes on rather than adding a new '
    + 'one each round. A webhook can only post to the channel it was made for: it '
    + 'cannot read messages or see your members. Your players\' names do leave '
    + 'this computer when you use it.',

  'scoring-model': 'Riichi scores a result as points minus the return, divided by '
    + '1,000, plus the uma. MCR instead awards flat table points for your rank -- 4, 2, '
    + '1, 0 -- and the raw points only break ties. Change this only if you are running '
    + 'Chinese Official rather than riichi.',

  'table-points': 'What each finishing place is worth under MCR. The Green Book gives '
    + '4 to the highest scorer in the session, 2 to the second, 1 to the third and 0 to '
    + 'the lowest. Players level on table points are separated by their raw points.',

  'point-divisor': 'What raw points are divided by to reach tournament units. Riichi '
    + 'scores in thousands, so 1,000. MCR counts its points as they stand, so 1. The '
    + 'step below is the smallest change a score can make, which is what catches a '
    + 'mistyped figure: 100 for riichi, 1 for MCR.',

  uma: 'The bonus added to each placement after the table points are converted. '
    + 'Entered first to fourth. They should add up to zero unless you are also using '
    + 'oka, which the app checks for you.',

  'goal-points': 'The score each player is measured against -- their points minus the '
    + 'goal, divided by 1,000. With a 30,000 start and a 30,000 goal the table is '
    + 'zero-sum. Setting the goal above the start is how oka works.',

  'table-total': 'What every table must add up to: the starting points times the '
    + 'number of seats. A table that does not reach it cannot be saved, which is what '
    + 'catches a mistyped score before it reaches the standings.',

  tiebreaks: 'Applied in order when two players finish level. The chain always ends '
    + 'with a manual decision, so the app stops and asks you rather than inventing a '
    + 'winner -- at a cut line, that matters.',

  'cut-rest': 'What everyone else does while the finals are played. At scored side tables '
    + 'they get a new draw every round, and their scores add to their Total +/− for the '
    + 'event. That never changes who is in the finals, or anyone\'s place. A change after '
    + 'the cut applies from the next final.',

  carry: 'What the finalists start the finals with. Reset puts everyone back to zero, '
    + 'so the final is decided on the final table alone. Full carries their qualifying '
    + 'score over, and half carries one half of it.',

  'backup-folder': 'The folder the CSVs are written to after every change. Pick one '
    + 'inside OneDrive, Google Drive or Dropbox and each round is copied off this '
    + 'laptop automatically, with no account to set up. After a restart the browser '
    + 'asks for permission again; until you press Reconnect, backups are paused and '
    + 'every page says so.',

  seed: 'The same seed always produces the same draw. Leave it alone unless you want '
    + 'to reproduce a particular seating, or need to re-draw and want a different one.',
};

/* The documentation, and the only copy of it. Sections are named for features,
 * not for when they are needed. Getting started is the exception in tone: plain
 * words, following the tutorial's steps in order. Everything after it is
 * reference. Topics are shown in this order, within their section. */

/** A two-or-more column table. */
const table = (head, rows) => `
      <div class="scroll"><table class="data">
        <thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>`;

/** A link to another topic. */
const see = (id, label) => `<button type="button" class="linkish" data-gohelp="${id}">${label}</button>`;

/** A link out. */
const out = (url, label) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;

const WRC = 'https://www.worldriichi.org/wrc-rules';
const ARA = 'https://arariichi.org/tournamentinabox';

const TOPICS = [
  /* ------------------------------------------------- getting started */
  {
    id: 'start',
    group: 'Getting started',
    title: 'Overview',
    body: `
      <p>Mahjong Tournament System runs a mahjong tournament from one computer. You enter
        the players. It draws the seating, checks the scores, keeps the standings and runs
        the finals.</p>
      <p>These pages follow an event from start to finish, in the same order as the
        interactive tutorial. To watch it happen with made-up players, choose
        <b>Tutorial</b> in the menu. It uses a separate demo tournament, so it cannot touch
        a real one.</p>
      <h3>The steps</h3>
      <ol class="helplist">
        <li>${see('start-create', 'Create a tournament')}</li>
        <li>${see('start-players', 'Add your players')}</li>
        <li>${see('start-seating', 'Draw the seating')}</li>
        <li>${see('start-scores', 'Enter the scores')}</li>
        <li>${see('start-close', 'Close the round')}</li>
        <li>${see('start-standings', 'Read the standings')}</li>
        <li>${see('start-finals', 'Play the finals')}</li>
        <li>${see('start-backup', 'Back up your event')}</li>
      </ol>
      <p>Do the last one before your event begins. The other sections describe each feature
        in full.</p>`,
  },
  {
    id: 'start-create',
    group: 'Getting started',
    title: '1. Create a tournament',
    body: `
      <ol class="helplist">
        <li>On the <b>Events</b> page, give the tournament a name.</li>
        <li>Choose how many games (hanchan) everyone plays, and how many players go through
          to the finals.</li>
        <li>Press <b>Create tournament</b>.</li>
      </ol>
      <p>You land on the <b>Setup</b> page, which holds the rules. The usual ones are filled
        in already, so most events can leave it alone.</p>
      <p>Playing by European, Saikouisen or Chinese Official rules? Pick them under
        <b>Start from a published ruleset</b>, press <b>Fill in these settings</b>, then
        <b>Save settings</b>.</p>
      <p>Not sure what something means? Press the small <b>?</b> beside it.</p>`,
  },
  {
    id: 'start-players',
    group: 'Getting started',
    title: '2. Add your players',
    body: `
      <ol class="helplist">
        <li>Open the <b>Players</b> page.</li>
        <li>Paste your list into the box, one player per line. Put a comma before the club:
          <pre class="helpcode">Player 01, Club A
Player 02, Club B</pre></li>
        <li>Press <b>Add these players</b>.</li>
      </ol>
      <p>The line at the top of the page says how many tables you have and whether anyone
        has to sit out.</p>
      <p>The club is worth adding, because the seating keeps club-mates apart. Pasting the
        same list twice does no harm: names already there are skipped.</p>`,
  },
  {
    id: 'start-seating',
    group: 'Getting started',
    title: '3. Draw the seating',
    body: `
      <ol class="helplist">
        <li>Open the <b>Run the round</b> page.</li>
        <li>Press <b>Draw the seating</b>.</li>
        <li>Print the seating list for the wall, and
          the score strips, one for each table.</li>
      </ol>
      <p>The program tries not to seat the same people together twice, and shares out who
        starts as East.</p>
      <p>Don't like the draw? Press <b>Redraw seating</b>. You can do that until the first
        score goes in.</p>`,
  },
  {
    id: 'start-scores',
    group: 'Getting started',
    title: '4. Enter the scores',
    body: `
      <ol class="helplist">
        <li>On the <b>Run the round</b> page, find the table and type its four scores from the
          players' strip.</li>
        <li>Press <b>&#10003;</b> to save them, or <b>&#10005;</b> to clear them.</li>
      </ol>
      <p>The program adds up the table for you. Four players who start on 30,000 must finish
        on <b>120,000</b> between them. If a score was misread, the total is wrong and the
        table cannot be saved:</p>
      <pre class="helpcode">45,200 + 31,400 + 24,600 + 19,800 = 121,000
45,200 + 31,400 + 24,600 + 18,800 = 120,000</pre>
      <p>The first line is 1,000 too many, because 18,800 was read as 19,800. The second is
        right.</p>
      <p>Once three scores are in, the program offers the fourth. Press Enter to move from box
        to box: after the last one it saves, and goes to the next table.</p>
      <p>For a chombo, a penalty or leftover riichi sticks, press the gear at the
        bottom left of the table.</p>`,
  },
  {
    id: 'start-close',
    group: 'Getting started',
    title: '5. Close the round',
    body: `
      <p>When every table is in, press <b>Close this round</b>. That locks the scores and
        keeps a dated copy in your backup folder.</p>
      <p>Then draw the next round, and carry on until all the rounds before the finals are
        played.</p>
      <p>Found a mistake afterwards? Press <b>Correct</b> beside the round in the list at the
        bottom of the page.</p>`,
  },
  {
    id: 'start-standings',
    group: 'Getting started',
    title: '6. Read the standings',
    body: `
      <p>The <b>Standings</b> page ranks everyone by their points so far. It updates as each
        table is entered.</p>
      <p>To put the standings on the wall, press <b>Print</b>. To put them on a projector,
        use the ${see('display', 'room display')}.</p>
      <p>A star beside a rank means two players are exactly level.</p>`,
  },
  {
    id: 'start-finals',
    group: 'Getting started',
    title: '7. Play the finals',
    body: `
      <ol class="helplist">
        <li>Open <b>Cut &amp; finals</b> and press <b>Make the cut</b>. The top players go
          through.</li>
        <li>Go back to <b>Run the round</b> and draw the final, as you did the other
          rounds.</li>
        <li>Enter the scores and close the round.</li>
      </ol>
      <p>The finalists normally start again from zero, so the final decides the winner.
        Everyone else keeps playing too, at side tables. Their scores add to their own total
        for the event, but cannot change who wins.</p>
      <p>When the last final is closed, <b>Overall</b> on the Standings page is the final
        result.</p>`,
  },
  {
    id: 'start-backup',
    group: 'Getting started',
    title: '8. Back up your event',
    body: `
      <p><b>Do this before the players arrive.</b> Your tournament is saved inside your
        browser, on this computer only. If the computer breaks, it goes too, unless you have
        a backup.</p>
      <ol class="helplist">
        <li>Open <b>Backups &amp; print</b>.</li>
        <li>Press <b>Choose a folder</b>, and pick one inside OneDrive, Google Drive or
          Dropbox if you have it.</li>
      </ol>
      <p>From then on it saves there by itself. Copying the program to another computer does
        <b>not</b> copy your tournament. The backup does that.</p>
      <p>Using Safari or Firefox? They cannot save to a folder, so press <b>Save a restore
        point</b> after each round instead.</p>
      <p>Full details: ${see('backup-setup', 'Setting up backups')}.</p>`,
  },

  /* ----------------------------------------------------- tournaments */
  {
    id: 'tournaments',
    group: 'Tournaments',
    title: 'Creating and managing',
    body: `
      <p>Tournaments are created, opened and deleted on the <b>Events</b> page. Any number
        can be kept, and each is separate.</p>
      <h3>New tournament</h3>
      ${table(['Field', 'Default', 'Description'], [
    ['Name', '', 'Shown on printouts, the room display and Discord posts.'],
    ['Where is it played?', 'In person', 'Online adds a lobby or room code to each table. Scoring is the same.'],
    ['Hanchan before the cut', '6', 'Qualifying rounds planned. More or fewer can be played.'],
    ['Cut to top', '4', 'Players who reach the finals. 0 means no finals.'],
    ['Final hanchan', '2', 'Rounds played after the cut.'],
    ['Test mode', 'Off', `Creates a practice tournament. See ${see('test-mode', 'Test mode')}.`],
  ])}
      <h3>Switching and deleting</h3>
      <ul class="helplist">
        <li><b>Switch event</b>, in the menu, closes the open tournament and returns to the
          list.</li>
        <li><b>Delete</b> removes a tournament from this browser. Backup files already
          written are kept.</li>
        <li><b>Load a backup</b> restores one. See ${see('restore', 'Restoring and moving')}.</li>
      </ul>`,
  },
  {
    id: 'settings',
    group: 'Tournaments',
    title: 'Event settings',
    body: `
      <p>The <b>Setup</b> page holds every setting for the open tournament. Changes apply
        when you press <b>Save settings</b>. Changing a scoring setting recalculates every
        round already entered.</p>
      ${table(['Setting', 'Description'], [
    ['Name', 'The tournament name.'],
    ['Venue or platform', 'The hall, or the online service.'],
    ['Played', 'In person or online.'],
    ['Ruleset label', 'The name of the rules, as shown on printouts.'],
    ['Hanchan before the cut', 'Qualifying rounds planned.'],
    ['Minutes per hanchan', 'Sets the round clock. 90 by default.'],
  ])}
      <p>The other settings on this page are described under
        ${see('scoring-settings', 'Scoring settings')}, ${see('cut', 'Cut and finals')} and
        ${see('seating', 'Seating')}.</p>`,
  },
  {
    id: 'test-mode',
    group: 'Tournaments',
    title: 'Test mode',
    body: `
      <p>A test tournament works like a real one, for practice or for rehearsing an event.
        Tick <b>Test mode</b> when creating it. It cannot be turned on or off later.</p>
      <ul class="helplist">
        <li>Every page shows a <b>Test tournament</b> banner.</li>
        <li><b>Generate</b>, on the Players page, makes up a roster.</li>
        <li><b>Fill every table with scores</b>, on the round page, makes up results.</li>
        <li>Nothing is written to the backup folder.</li>
        <li>Discord posts are sent if a webhook is set, and are labelled as a test.</li>
      </ul>`,
  },

  /* ---------------------------------------------- rules and scoring */
  {
    id: 'rulesets',
    group: 'Rules and scoring',
    title: 'Rulesets',
    body: `
      <p>New tournaments use WRC 2025. To use another published ruleset, choose it under
        <b>Start from a published ruleset</b> on the Setup page, press <b>Fill in these
        settings</b>, review them, and press <b>Save settings</b>. Every value can still be
        changed.</p>
      ${table(['Ruleset', 'Start', 'Goal', 'Uma', 'Chombo'], [
    ['WRC 2025', '30,000', '30,000', '+15 / +5 / &minus;5 / &minus;15', '30'],
    ['EMA 2025', '30,000', '30,000', '+15 / +5 / &minus;5 / &minus;15', '20'],
    ['Saikouisen', '30,000', '30,000', '+30 / +10 / &minus;10 / &minus;30', '20'],
    ['WRC with oka', '25,000', '30,000', '+15 / +5 / &minus;5 / &minus;15', '30'],
    ['Red fives', '30,000', '30,000', '+30 / +10 / &minus;10 / &minus;30', '30'],
    ['MCR (Chinese Official)', '0', '', 'Table points 4 / 2 / 1 / 0', ''],
  ])}
      <ul class="helplist">
        <li><b>Saikouisen</b> does not publish a starting score. 30,000 is the usual
          professional figure.</li>
        <li><b>Red fives</b> is not a published ruleset. It is the larger uma many clubs use
          with red fives.</li>
        <li><b>MCR</b> is not riichi. Players start from 0, and each session is worth a fixed
          number of table points by rank.</li>
      </ul>`,
  },
  {
    id: 'scoring-settings',
    group: 'Rules and scoring',
    title: 'Scoring settings',
    body: `
      <p>Set on the Setup page, under Scoring.</p>
      ${table(['Setting', 'Description'], [
    ['How a result is scored', 'Points and uma for riichi, or table points by rank for MCR.'],
    ['Starting points', 'Each player\'s starting score. Times four, it is what a table must add up to.'],
    ['Return / goal', 'The score a result is measured against. Above the starting points, it creates an oka.'],
    ['Uma', 'The bonus for each place, first to fourth. It should add up to zero.'],
    ['Ties at a table', 'Split the uma between tied players, or break the tie by seat wind.'],
    ['Chombo penalty', 'Points taken for each chombo.'],
  ])}
      <h3>More scoring options</h3>
      ${table(['Setting', 'Default', 'Description'], [
    ['Chombo is', 'Taken off the tournament score', 'Choose <i>Settled at the table</i> if your rules use a payment between players.'],
    ['Decimals kept', '1', 'Decimal places in a hanchan score.'],
    ['Rounding', 'Cut off', 'Cut off extra decimals, or round half up.'],
    ['Players sitting out score', 'A fixed amount', 'A fixed amount, or the player\'s own average so far.'],
    ['Fixed sit-out score', '0', 'Used when sitting out scores a fixed amount.'],
    ['Points divided by', '1,000', 'Converts table points to tournament points.'],
    ['Scores move in steps of', '100', 'The smallest change a score can make. Used to catch typing errors.'],
  ])}
      <p>Tables are always four players. Three-player rules are not supported.</p>`,
  },
  {
    id: 'scoring',
    group: 'Rules and scoring',
    title: 'Score calculation',
    body: `
      <p>For riichi, each result is worked out as in ${out(WRC, 'WRC 2025')}:</p>
      <pre class="helpcode">hanchan score    = (points - goal) / 1,000 + uma
tournament score = hanchan scores - penalties</pre>
      <p>For example, 45,200 points in first place is 15.2 plus 15, or <b>+30.2</b>.</p>
      <h3>Ties at a table</h3>
      <p>Tied players share the uma for the places they occupy. Two players tied for first
        get +10 each. Where the split is not even, the score is cut to one decimal without
        rounding, as the WRC Optional Rules say, so a table can come out a tenth or two away
        from zero. The program shows a note when that happens.</p>
      <h3>Oka</h3>
      <p>With a goal above the starting points, the difference is pooled and goes to the
        winner. It is added to the uma before any tie is split.</p>
      <h3>MCR</h3>
      <p>The highest score at the table earns 4 table points, then 2, 1 and 0. Players level
        on table points are ranked by their raw points.</p>`,
  },
  {
    id: 'penalties',
    group: 'Rules and scoring',
    title: 'Penalties and chombo',
    body: `
      <p>Penalties come off a player's tournament score. They never change what a table adds
        up to.</p>
      ${table(['Type', 'Where to enter it'], [
    ['Chombo', 'On the round page, press the gear on the table. Enter how many under <b>Chombo and penalties</b>.'],
    ['Penalty during a hanchan', 'In the same place, with a note of the reason.'],
    ['Any other penalty', 'On the <b>Cut &amp; finals</b> page, under Penalties.'],
  ])}
      <p>A penalty added on the Cut &amp; finals page counts towards either qualifying or the
        finals, not both. It can be removed from the list there. One given at a side table
        comes off that player's Total +/&minus; only.</p>
      <h3>WRC 2025 figures</h3>
      ${table(['Offence', 'Points'], [
    ['Chombo', '30'],
    ['Missing a hanchan', '30'],
    ['Ten minutes late', '10'],
    ['Repeated minor offences', '5'],
  ])}
      <h3>EMA 2025 figures</h3>
      ${table(['Offence', 'Points'], [
    ['Chombo', '20'],
    ['Late, up to 10 minutes', '1 for each minute, rounded up'],
    ['Replaced by a substitute', '30 for each hanchan missed'],
    ['Score sheet not signed, or wrong and cannot be fixed', '2'],
    ['All-last sheet wrong, and it affected the game', '8'],
    ['Deliberate obstruction', '8 or 12, up to 48 if serious or repeated'],
  ])}
      <p>EMA gives any riichi sticks left at the end to the winner, so add them to the winner's
        score and leave the sticks box at 0.</p>`,
  },
  {
    id: 'tiebreaks',
    group: 'Rules and scoring',
    title: 'Tiebreakers',
    body: `
      <p>Players on the same tournament score are separated in this order:</p>
      <ol class="helplist">
        <li>Most first places</li>
        <li>Fewest fourth places</li>
        <li>Highest single hanchan score</li>
        <li>A manual tiebreak, normally the result of a coin toss</li>
      </ol>
      <p>Players still level after the first three share a rank and are marked with a star.
        To settle it, enter a <b>Tiebreak</b> number for each on the Players page and press
        <b>Save</b> on the row. The higher number ranks higher.</p>
      <p>A tie across the cut line must be settled before the cut can be made.</p>`,
  },

  /* --------------------------------------------------------- players */
  {
    id: 'players',
    group: 'Players',
    title: 'Adding and editing',
    body: `
      <h3>Adding players</h3>
      <p>On the <b>Players</b> page, paste a list and press <b>Add these players</b>. Use one
        line per player, with commas or tabs between the columns, so cells copied from a
        spreadsheet work as they are.</p>
      ${table(['Column', 'Required', 'Example'], [
    ['Name', 'Yes', 'Player 01'],
    ['Club', 'No', 'Club A'],
    ['Contact', 'No', 'player01@example.com'],
  ])}
      <p>A header row is recognised. Lines starting with # are ignored. Names already on the
        roster are skipped.</p>
      <h3>Editing players</h3>
      <p>Edit the name, club, contact or tiebreak in the roster and press <b>Save</b> on that
        row. A new role or status applies at once.</p>
      <h3>Removing players</h3>
      <p>A player can be deleted only before they have played. After that, set their status
        to <b>Withdrawn</b>.</p>`,
  },
  {
    id: 'player-roles',
    group: 'Players',
    title: 'Roles and status',
    body: `
      ${table(['Role', 'Description'], [
    ['Ranked', 'Plays and appears in the standings.'],
    ['Sit-in', 'Fills an empty seat and is never ranked.'],
  ])}
      <p>Sit-ins are seated only when there are enough of them to complete the last table. If
        a round needs fewer than you have, those who have played least go first.</p>
      ${table(['Status', 'Description'], [
    ['Playing', 'Included in every draw.'],
    ['Withdrawn', 'Keeps their results. Left out of future draws and the cut.'],
    ['Disqualified', 'Removed from the standings, and left out of future draws and the cut.'],
  ])}`,
  },
  {
    id: 'sign-in',
    group: 'Players',
    title: 'Sign-in',
    body: `
      <p>Sign-in records who has arrived, on the Players page.</p>
      <ul class="helplist">
        <li><b>Sign in a player</b>: tick <b>Here</b> beside their name. Or type part of the
          name in <b>Find or sign in</b> and press Enter once only one matches.</li>
        <li><b>Remove no-shows</b>: press <b>Withdraw the &hellip; not signed in</b>. It lists
          the names and asks first. Anyone who turns up later can be set back to
          Playing.</li>
        <li><b>Start again for another day</b>: press <b>Clear sign-in</b>.</li>
      </ul>
      <p>Signing in is optional. The draw goes by a player's status, so someone who is not
        signed in is still seated unless you withdraw them.</p>`,
  },

  /* ---------------------------------------------------------- rounds */
  {
    id: 'seating',
    group: 'Rounds',
    title: 'Seating',
    body: `
      <p>Press <b>Draw the seating</b> on the <b>Run the round</b> page. Rounds are drawn one
        at a time.</p>
      ${table(['Option', 'Description'], [
    ['Phase', 'Qualifying, Final or Free play. Free play is not scored.'],
    ['Draw', 'Optimised, or the ARA wheel, which is instant but less thorough.'],
    ['Seed', 'The same seed gives the same draw. Leave it blank normally.'],
  ])}
      <h3>How seats are chosen</h3>
      <p>The optimised draw balances four goals. Their weights are on the Setup page, and a
        higher number matters more.</p>
      ${table(['Goal', 'Default weight'], [
    ['Avoid repeat opponents', '100'],
    ['Keep clubs apart', '25'],
    ['Balance seat winds', '3'],
    ['Move between tables', '1'],
  ])}
      <p><b>Search effort</b> is how many seconds the draw may take. The round page shows how
        many pairings repeat and the worst seat-wind gap. Small fields cannot always avoid
        repeats.</p>
      <h3>Players sitting out</h3>
      <p>If the field does not divide by four, some players sit out. Nobody sits out twice
        before everyone has sat out once. What they score is set under
        ${see('scoring-settings', 'Scoring settings')}.</p>
      <h3>Redrawing</h3>
      <p><b>Redraw seating</b> is available until the first score is entered.</p>`,
  },
  {
    id: 'change-seats',
    group: 'Rounds',
    title: 'Changing seats',
    body: `
      <p><b>Change seats</b>, on the round page, moves people without a new draw. Choose who
        to move, then who to exchange them with.</p>
      ${table(['Exchange with', 'Result'], [
    ['A seated player', 'The two swap seats.'],
    ['Someone sitting out', 'They take the seat. The other player sits out on the same score.'],
    ['Someone not in the round', 'They take the seat. The other player leaves the round with no score.'],
  ])}
      <p>Use the last one for a late arrival, or a sit-in covering a no-show. If your rules
        penalise a missed hanchan, add it under ${see('penalties', 'Penalties')}.</p>
      <p>Players at a table that already has a score cannot be moved. Print the seating and
        score strips again after a change.</p>`,
  },
  {
    id: 'scores',
    group: 'Rounds',
    title: 'Score entry',
    body: `
      <p>Scores are typed on the <b>Run the round</b> page, with every table in view. Commas are
        optional.</p>
      ${table(['Control', 'What it does'], [
    ['&#10003;', 'Saves the table. Available once the four scores add up.'],
    ['&#10005;', 'Clears what you typed, or cancels a change to a saved table.'],
    ['Fill', 'Appears after three scores, and fills in the fourth.'],
    ['Edit', 'Opens a saved table for changes.'],
    ['Enter', 'Moves to the next box. After the last box it saves and goes to the next table.'],
    ['Up and down arrows', 'Move between the boxes of a table.'],
    ['Paste', 'Four cells copied from a spreadsheet fill the four boxes.'],
  ])}
      <p>Scores you have not saved stay on the page while you save other tables, but are lost if
        you close the browser.</p>
      <h3>Advanced</h3>
      <p>The gear at the bottom left of each table opens a sheet for everything that is not a
        score. It is faint until you point at the table.</p>
      ${table(['Field', 'Description'], [
    ['Riichi sticks left on the table', 'Sticks nobody collected. They count towards the total.'],
    ['Chombo and penalties', `See ${see('penalties', 'Penalties and chombo')}.`],
    ['Entered by', 'Kept in the log.'],
    ['Mark verified', 'Optional. Records that a referee checked the table.'],
  ])}
      <p>The sheet also shows places, uma and hanchan scores before you save.</p>
      <h3>Total check</h3>
      <p>The scores and any riichi sticks must add up to the starting points times four, which
        is 120,000 under WRC. A table that does not cannot be saved with &#10003;. If the
        signed sheet really is out, press the gear and use <b>Record as signed</b>. It asks you
        to confirm, and marks the table.</p>
      <h3>Table status</h3>
      ${table(['Status', 'Meaning'], [
    ['To play', 'No scores yet.'],
    ['Entered', 'Scores saved.'],
    ['Verified', 'A referee has checked them against the sheet, using <b>Mark verified</b>.'],
  ])}`,
  },
  {
    id: 'closing',
    group: 'Rounds',
    title: 'Closing and correcting',
    body: `
      <p><b>Close this round</b> locks its scores, writes a snapshot to the backup folder and
        lets the next round be drawn. If tables are missing, the button says how many and asks
        you to confirm.</p>
      <h3>Changing a score</h3>
      ${table(['When', 'What to do'], [
    ['The round is open', 'Press <b>Edit</b> on the table and type it again.'],
    ['The round is closed', 'Press <b>Correct</b> beside it under <b>Rounds so far</b>, tap the table and give a reason. No seats change, even in later rounds.'],
    ['The cut has been made', 'Qualifying scores are locked, because a change could alter who qualified. Undo the cut first.'],
  ])}
      <p>The log keeps both the old and the new scores.</p>
      <h3>Reopening and deleting</h3>
      <p><b>Reopen</b> unlocks a closed round, and <b>&times;</b> deletes one. Both work only
        on the latest round, so work backwards from the last.</p>`,
  },
  {
    id: 'clock',
    group: 'Rounds',
    title: 'Round clock',
    body: `
      <p>The clock on the round page counts down from <b>Minutes per hanchan</b> on the Setup
        page.</p>
      <ul class="helplist">
        <li>Press <b>Start</b> when play begins. <b>Pause</b> and <b>Resume</b> keep the time
          left.</li>
        <li>It turns amber with 15 minutes left.</li>
        <li>At zero, the hand in play finishes and no new one starts.</li>
        <li>Closing the round stops it.</li>
        <li>It keeps time while the program is closed. The moment you pressed Start is saved, and
          the time left is worked out from the computer's own clock. To stop it, press
          <b>Pause</b>.</li>
      </ul>
      <p>On the room display, the disc beside the time empties as the round runs down. The
        program makes no sound, so call the time out yourself. The ARA does so at 30, 45, 60
        and 75 minutes.</p>`,
  },
  {
    id: 'display',
    group: 'Rounds',
    title: 'Room display',
    body: `
      <p>The room display is a second window for a projector or an external screen.</p>
      <ol class="helplist">
        <li>Press <b>Open the room display</b> on the round page. It opens in a new tab.</li>
        <li>Drag the tab onto the other screen and make it full screen.</li>
        <li>Choose a view from the round page, or from the &#9662; at the top of the
          display.</li>
      </ol>
      ${table(['View', 'Shows'], [
    ['Seating', 'The clock, every table in seat order, and who is sitting out.'],
    ['Standings', 'The clock and the standings, with a line at the cut.'],
    ['Total +/&minus;', 'Once the cut is made, how everyone has done over every hanchan they played.'],
    ['Clock only', 'The clock, as large as it will go.'],
  ])}
      <p>The text sizes itself to the screen, and the display follows your changes. Keep the
        main tab open.</p>`,
  },

  /* -------------------------------------------- standings and finals */
  {
    id: 'standings',
    group: 'Standings and finals',
    title: 'Standings',
    body: `
      ${table(['View', 'Shows'], [
    ['Overall', 'The result. After the cut, finalists in finals order, then everyone else by qualifying score.'],
    ['Qualifying', 'The rounds before the cut only.'],
    ['Finals', 'The finals only.'],
    ['Total +/&minus;', 'Every hanchan each player played, side tables included. Shown once the cut is made. It is not the result.'],
  ])}
      <p><b>Print</b> prints the view you are looking at. The CSV files and Discord use
        Overall.</p>
      <h3>Columns</h3>
      ${table(['Column', 'Meaning'], [
    ['Score', 'Tournament score, after penalties.'],
    ['Total +/&minus;', 'After the cut, everything they played, added up. It does not change their place.'],
    ['HC', 'Hanchan played.'],
    ['1st to 4th', 'How many times they finished in each place.'],
    ['Best', 'Highest single hanchan score.'],
    ['Avg', 'Average place.'],
    ['Byes', 'Rounds sat out. Shown when there are any.'],
    ['Carried', 'Score brought into the finals. Shown when there is any.'],
    ['Pen.', 'Penalty points taken off.'],
  ])}
      <p>A star beside a rank means a tie the tiebreakers could not settle. See
        ${see('tiebreaks', 'Tiebreakers')}.</p>`,
  },
  {
    id: 'cut',
    group: 'Standings and finals',
    title: 'Cut and finals',
    body: `
      <p>The cut takes the top players into the finals. Close the last qualifying round, open
        <b>Cut &amp; finals</b> and press <b>Make the cut</b>. Then draw the finals from the
        round page.</p>
      ${table(['Setting', 'Description'], [
    ['Cut to top', 'How many players go through.'],
    ['Final hanchan', 'How many final rounds are played.'],
    ['Points going in', 'Reset to zero (the ARA format), carry the full qualifying score, or carry half.'],
    ['Everyone who misses the cut', `Plays on at side tables, or is not seated. See ${see('free-play', 'Side tables')}.`],
    ['Seeding at the finals', 'On the Setup page. With more than one final table, spread the seeds, or put ranks 1 to 4 together.'],
  ])}
      <h3>Ties at the cut line</h3>
      <p>The cut stops and names the players who are level. Settle it with a
        ${see('tiebreaks', 'manual tiebreak')}, then make the cut again.</p>
      <h3>Withdrawn players</h3>
      <ul class="helplist">
        <li><b>Before the cut</b>, a withdrawn player keeps their qualifying place but is
          passed over, and the next player goes through.</li>
        <li><b>During the finals</b>, a sit-in takes the seat, or else the best-placed player
          who missed the cut. The stand-in plays unranked. To choose someone else, use
          ${see('change-seats', 'Change seats')}.</li>
      </ul>
      <h3>Undoing the cut</h3>
      <p><b>Undo the cut</b> returns to the qualifying standings. If any finals have been
        seated, delete those rounds first.</p>`,
  },
  {
    id: 'free-play',
    group: 'Standings and finals',
    title: 'Side tables',
    body: `
      <p>Players who miss the cut can play on beside the finals. Each time a final is drawn,
        they are drawn too, at tables numbered after the final ones. The draw avoids
        opponents they have already met.</p>
      <p>Choose what happens under <b>Everyone who misses the cut</b> on the Cut &amp; finals
        page. It can be changed between finals.</p>
      ${table(['Choice', 'What happens'], [
    ['Plays on at side tables, scored', 'The default. Scores are entered as usual, and add to each player\'s Total +/&minus;.'],
    ['Plays on at side tables, not scored', 'They are seated and printed, with no strips or scores.'],
    ['Is not seated', 'Only the finalists play.'],
  ])}
      <h3>What the scores count towards</h3>
      <p>Only the player's <b>Total +/&minus;</b>, which adds up every hanchan they played.
        Places do not change: everyone who missed the cut stays ranked by their qualifying
        score, below the finalists. See ${see('standings', 'Standings')}.</p>
      <p>If the numbers do not divide by four, sit-ins fill the last table when there are
        enough of them. Otherwise some players sit out, and it is somebody else's turn next
        round.</p>
      <h3>A whole round for fun</h3>
      <p>Set the phase to <b>Free play</b> when drawing a round. Everyone is seated and nothing
        is scored.</p>`,
  },

  /* -------------------------------------------- backups and printing */
  {
    id: 'backup-setup',
    group: 'Backups and printing',
    title: 'Setting up backups',
    body: `
      <p>Set this up before your event. The backup is what protects you if the computer
        fails.</p>
      <h3>Chrome and Edge</h3>
      <ol class="helplist">
        <li>Make a folder for your event. Inside OneDrive, Google Drive or Dropbox is best,
          because each change is then copied off the computer too.</li>
        <li>Open your tournament, then <b>Backups &amp; print</b>.</li>
        <li>Press <b>Choose a folder</b>, pick it, and allow the browser to save to it.</li>
      </ol>
      <p>Every change is written as it happens, and a dated snapshot is kept each time a round
        closes. <b>Take a snapshot now</b> makes an extra one.</p>
      <h3>Safari and Firefox</h3>
      <p>These browsers cannot write to a folder. Press <b>Save a restore point</b> after each
        round and keep the file somewhere off the computer. A notice appears when one is
        overdue.</p>
      <h3>Backup notices</h3>
      ${table(['Notice', 'What to do'], [
    ['Backups are paused', 'The browser forgets its permission after a restart. Press <b>Reconnect</b> and allow it. Anything missed is then written.'],
    ['The last backup failed', 'Usually the disk is full or the folder is read-only. The notice stays until a backup works.'],
  ])}`,
  },
  {
    id: 'restore',
    group: 'Backups and printing',
    title: 'Restoring and moving',
    body: `
      <p>Use this to recover an event, or to carry on from another computer.</p>
      <ol class="helplist">
        <li>Open <code>Mahjong-Tournament-System.html</code> on the other computer.</li>
        <li>On the <b>Events</b> page, find <b>Load a backup</b>.</li>
        <li>Choose <code>tournament.json</code> from the <code>restore</code> folder inside
          your backup folder, or the restore point you saved by hand.</li>
        <li>Choose the backup folder again on this computer.</li>
      </ol>
      <p>If the event is already in this browser, the program shows when each copy was last
        changed and asks before replacing it. If it says the copy here is <b>newer</b>,
        loading the backup would lose the later changes.</p>
      <p>Do not run the same event on two computers at once. The copies cannot be merged.</p>`,
  },
  {
    id: 'storage',
    group: 'Backups and printing',
    title: 'Data storage',
    body: `
      <p>A tournament is saved in this browser, on this computer, as you work. It survives
        reloading, closing the browser and restarting.</p>
      <p>It is not part of the HTML file. <b>Copying the program does not copy your
        tournaments</b>, and downloading a newer version does not remove them.</p>
      <p>A tournament with no backup is lost if you clear your browsing data, or if you were
        working in a private window.</p>
      <p>If Firefox asks whether this page may store data in persistent storage, choose
        <b>Allow</b>. It stops Firefox clearing your event to free up space.</p>
      <p>Nothing is sent over the internet unless you set up
        ${see('discord', 'Discord posting')}.</p>`,
  },
  {
    id: 'backups',
    group: 'Backups and printing',
    title: 'Backup files',
    body: `
      ${table(['Folder', 'Contents'], [
    ['<code>live/</code>', 'The current CSV files, rewritten after every change. Safe to open during an event.'],
    ['<code>log/</code>', '<code>audit.csv</code>, every action with its time, and <code>results_log.csv</code>, every score ever entered. Only ever added to.'],
    ['<code>snapshots/</code>', 'A dated copy of everything from each time a round closed.'],
    ['<code>restore/</code>', '<code>tournament.json</code>, which restores the event.'],
  ])}
      <h3>CSV files</h3>
      ${table(['File', 'Contents'], [
    ['<code>tournament.csv</code>', 'The settings.'],
    ['<code>players.csv</code>', 'The roster.'],
    ['<code>rounds.csv</code>', 'Each round and its status.'],
    ['<code>seating.csv</code>', 'Who sat where.'],
    ['<code>results.csv</code>', 'Every score. <code>table_total_check</code> lets you check the totals elsewhere.'],
    ['<code>standings.csv</code>', 'The overall standings. After the cut there are qualifying, finals and total files too.'],
    ['<code>byes.csv</code>', 'Who sat out, and their score.'],
    ['<code>penalties.csv</code>', 'Penalties added on the Cut &amp; finals page.'],
    ['<code>ara_sheet.csv</code>', 'One row per player and one column per round, for the ARA spreadsheet.'],
  ])}
      <p>Any of these can be downloaded one at a time from the <b>Backups &amp; print</b>
        page.</p>`,
  },
  {
    id: 'printing',
    group: 'Backups and printing',
    title: 'Printing',
    body: `
      <h3>Score strips</h3>
      <p>The slips players write their scores on come as a PDF, six to a US letter page
        (8.5 &times; 11 inches).</p>
      <ol class="helplist">
        <li>Press <b>Score strips (PDF)</b> on the round page. It is saved to your
          downloads.</li>
        <li>Open it and print at <b>actual size</b>, or 100%.</li>
        <li>Cut straight across along the dashed lines. Every strip is the same height, so you can cut a
          stack at once.</li>
      </ol>
      <p>Each strip has the table, the round and the four names. Any left over on the last page
        are blank spares. <b>Blank strips (PDF)</b>, on the Backups &amp; print page, is one page
        to photocopy.</p>
      <h3>Everything else</h3>
      <p>Print the rest from the <b>Backups &amp; print</b> page. Each opens in a new window with a
        <b>Print</b> button.</p>
      ${table(['Sheet', 'Contents'], [
    ['Seating', 'A list by table and a list by player. Also on the round page.'],
    ['Standings', 'The current standings. Also on the Standings page.'],
    ['Sign-in sheet', 'The roster, to tick off at the door.'],
    ['Table numbers', 'Large numbers to stand on the tables.'],
  ])}
      <p>If nothing opens, allow pop-ups for this page in your browser.</p>`,
  },

  /* ---------------------------------------------------- integrations */
  {
    id: 'discord',
    group: 'Integrations',
    title: 'Discord',
    body: `
      <p>The program can keep a pairings post and a standings post up to date in a Discord
        channel. It is off until you set it up, and needs an internet connection.</p>
      <h3>Setting it up</h3>
      <ol class="helplist">
        <li>In Discord, open the channel's settings, then <b>Integrations</b>,
          <b>Webhooks</b> and <b>New Webhook</b>. Press <b>Copy Webhook URL</b>.</li>
        <li>In this program, open your tournament, then <b>Discord</b> in the menu.</li>
        <li>Paste the URL and press <b>Save</b>.</li>
      </ol>
      <p>The posts update as rounds are drawn and scores are entered, by editing the same two
        messages. <b>Post now</b> sends both at once. Each tournament has its own pair.
        <b>Forget it</b> removes the webhook from this browser.</p>
      <h3>Privacy and security</h3>
      <ul class="helplist">
        <li><b>Players' names leave this computer</b> when you post. Make sure your players
          are happy with that.</li>
        <li><b>The webhook URL is a password</b> for that channel. It is kept in this browser
          and never in backups, so paste it again on a new computer.</li>
        <li>A webhook can only post. It cannot read messages or see members.</li>
      </ul>`,
  },

  /* ------------------------------------------------------- reference */
  {
    id: 'requirements',
    group: 'Reference',
    title: 'System requirements',
    body: `
      <p>Use a laptop or desktop computer. A second screen is useful for the room display.
        Phones and tablets are not recommended for running an event.</p>
      ${table(['Browser', 'Supported', 'Automatic backup to a folder'], [
    ['Chrome', 'Yes', 'Yes'],
    ['Edge', 'Yes', 'Yes'],
    ['Firefox', 'Yes', 'No. Save a restore point after each round.'],
    ['Safari', 'Yes', 'No. Save a restore point after each round.'],
  ])}
      <p>There is nothing to install, and no internet connection is needed except for
        Discord.</p>
      <p>Each event runs on one computer. Scores cannot be entered from other devices.</p>
      <p>To update, download the file again. Your tournaments stay in the browser.</p>`,
  },
  {
    id: 'planning',
    group: 'Reference',
    title: 'Event planning',
    body: `
      <p>Figures from the American Riichi Association's
        ${out(ARA, 'Tournament-in-a-Box')} guide.</p>
      <h3>Equipment</h3>
      ${table(['Item', 'How many'], [
    ['Mahjong set, mat, compass', '1 each per table, plus 1 spare'],
    ['Table', '1 per 4 players, about 6 ft &times; 6 ft of space'],
    ['Chairs', '4 to 6 per table'],
    ['Report sheet', '1 per table per round'],
    ['Points reference sheet', '1 per table, plus 10%'],
    ['Pens', '1 per 2 players'],
    ['Water', '2 bottles per player per day, plus 20%'],
    ['Coffee', '1 carafe per 12 players'],
    ['First aid kit', '1'],
  ])}
      <h3>Staff</h3>
      <p>1 organiser, 1 judge per 8 tables, 1 runner, and 3 sit-in players for uneven
        fields.</p>
      <h3>Cost and time</h3>
      <p>About $101.50 per person in 2024 buying materials, or $78.50 renting tables and
        chairs. Allow two months to prepare, or six or more if you need a hotel. Hotels size
        rooms at about 10 ft &times; 10 ft per table.</p>
      <h3>Four-round schedule</h3>
      ${table(['Time', 'Activity'], [
    ['08:30 to 09:15', 'Sign-in'],
    ['09:15 to 09:30', 'Announcements'],
    ['09:30', 'Hanchan 1'],
    ['11:30', 'Hanchan 2'],
    ['13:00', 'Lunch'],
    ['14:30', 'Hanchan 3'],
    ['16:30', 'Hanchan 4'],
    ['18:00', 'Free play'],
  ])}
      <p>Hanchan are 90 minutes with no extra hands once time is called. Allow 15 minutes to
        finish and report, and 15 minutes of break.</p>`,
  },
  {
    id: 'glossary',
    group: 'Reference',
    title: 'Glossary',
    body: `
      ${table(['Term', 'Meaning'], [
    ['Bye', 'A round a player sits out because the field does not divide by four.'],
    ['Chombo', 'A serious foul, such as declaring an invalid win.'],
    ['Cut', 'The point where only the top players go on to the finals.'],
    ['Goal, or return', 'The score a result is measured against.'],
    ['Hanchan', 'One full game, East and South rounds. One round of the tournament.'],
    ['MCR', 'Mahjong Competition Rules, also called Chinese Official.'],
    ['Oka', 'A bonus for first place, when the goal is above the starting points.'],
    ['P', 'A tournament point, worth 1,000 points at the table.'],
    ['Riichi stick', 'A 1,000-point stick bet when declaring riichi.'],
    ['Seat wind', 'A player\'s position at the table: East, South, West or North.'],
    ['Side table', 'A table beside the finals, for players who missed the cut.'],
    ['Sit-in, or sub', 'An unranked player who fills a seat.'],
    ['Uma', 'Points added or taken off for the place a player finishes in.'],
  ])}`,
  },
  {
    id: 'trouble',
    group: 'Reference',
    title: 'Troubleshooting',
    body: `
      ${table(['Problem', 'Solution'], [
    ['A score was entered wrong', `Press <b>Edit</b> on the table, or <b>Correct</b> if the round is closed. See ${see('closing', 'Closing and correcting')}.`],
    ['A table will not save', 'The scores do not add up. The message says how far out they are. Check the sheet, and any riichi sticks left on the table.'],
    ['Someone has to leave', 'Set them to <b>Withdrawn</b> on the Players page. Their results are kept.'],
    ['Someone has not turned up', `Give their seat to a sit-in or late arrival with ${see('change-seats', 'Change seats')}.`],
    ['The cut will not run', `A round is still open, or players are level at the cut line. See ${see('tiebreaks', 'Tiebreakers')}.`],
    ['Backups are paused', 'Press <b>Reconnect</b> in the notice at the top of the page.'],
    ['The program cannot save', 'You are probably in a private window. Open the file in a normal one.'],
    ['The event is missing', `Open the file in the browser you used before. Otherwise, ${see('restore', 'load a backup')}.`],
    ['The computer failed', `${see('restore', 'Load the backup')} on another one.`],
  ])}
      <p>The scoring is tested against the rulebook's own examples, but check each round's
        final scores against the signed sheets.</p>`,
  },
  {
    id: 'credits',
    group: 'Reference',
    title: 'Credits',
    body: `
      <ul class="helplist">
        <li><b>Rules and worked examples</b>: ${out(WRC, 'World Riichi Championship Rules 2025')}
          and the WRC Optional Rules extension.</li>
        <li><b>Format, paperwork and the pairing model</b>: the
          ${out(ARA, 'ARA Tournament-in-a-Box')} guide and its pairing tool.</li>
        <li><b>The characters on the tiles</b>: FluffyStuff's
          ${out('https://github.com/FluffyStuff/riichi-mahjong-tiles', 'riichi-mahjong-tiles')},
          in the public domain.</li>
        <li><b>The font</b>: ${out('https://github.com/IBM/plex', 'IBM Plex Sans')}, copyright 2017 IBM
          Corp., under the ${out('https://openfontlicense.org', 'SIL Open Font License 1.1')}.</li>
      </ul>`,
  },
];

const API = { FIELD_HELP, TOPICS };

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') {
  window.RT = window.RT || {};
  window.RT.help = API;
}
}());
