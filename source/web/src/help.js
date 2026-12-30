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

/* The help page, and the whole of the organiser's documentation: there is no
 * other copy. Topics are listed in this order, within their group. */
const TOPICS = [
  {
    id: 'start',
    group: 'Start here',
    title: 'Running an event',
    body: `
      <ol class="helplist">
        <li><b>Create the tournament</b> on the Events page. Name it, choose how many
          hanchan and how big the cut is.</li>
        <li><b>Check the rules</b> on the Setup page. The defaults are WRC 2025. You can
          start from another published ruleset instead.</li>
        <li><b>Choose a backup folder</b> on the Backups &amp; print page. Do this before
          the players arrive. See
          <button type="button" class="linkish" data-gohelp="backup-setup">setting up backups</button>.</li>
        <li><b>Add the players.</b> Paste the list in, one per line, with a comma
          before the club.</li>
        <li><b>Draw the seating</b> on the Run the round page, and print the sheets.</li>
        <li><b>Enter the scores</b> as the tables finish.</li>
        <li><b>Close the round</b>, then draw the next one.</li>
        <li><b>Make the cut</b> when the qualifying rounds are done, and play the
          finals.</li>
        <li><b>Collect the results</b> from your backup folder, where they already
          are.</li>
      </ol>
      <p>Never used it before? <b>Tutorial</b>, in the menu, plays through a small
        made-up event and explains each step. <b>Test mode</b>, on the box where you
        create a tournament, lets you practise on your own with made-up players.</p>`,
  },
  {
    id: 'good-to-know',
    group: 'Start here',
    title: 'Good to know',
    body: `
      <ul class="helplist">
        <li><b>It runs on one computer.</b> Use a laptop or desktop you can leave open
          for the day. Score runners cannot enter results from their phones.</li>
        <li><b>It needs no internet</b>, except to post to Discord. Nothing else leaves
          your computer.</li>
        <li><b>Choosing a backup folder needs Chrome or Edge.</b> In Safari and Firefox
          you save a backup file by hand after each round. See
          <button type="button" class="linkish" data-gohelp="backup-setup">setting up backups</button>.</li>
        <li><b>If Firefox asks</b> whether this page may store data in persistent storage,
          choose <b>Allow</b>. It stops Firefox clearing your event to free up space.</li>
        <li><b>Two events at once</b> are fine. They are listed on the Events page.</li>
        <li><b>Closed the page by mistake?</b> Open the file again in the same browser.
          Your event is still there.</li>
        <li><b>To update</b>, download the file again. Your tournaments are kept in the
          browser and the backup folder, not in the file.</li>
        <li><b>Spot-check the results.</b> The scoring is tested against the rulebook's
          own examples, but check the final scores of each round against the signed
          sheets.</li>
      </ul>`,
  },
  {
    id: 'planning',
    group: 'Before the day',
    title: 'Equipment and staff',
    body: `
      <p>These figures are from the American Riichi Association's
        <a href="https://arariichi.org/tournamentinabox" target="_blank" rel="noopener noreferrer">Tournament-in-a-Box</a>
        guide.</p>
      <div class="scroll"><table class="data">
        <thead><tr><th>Item</th><th>How many</th></tr></thead>
        <tbody>
          <tr><td>Mahjong set, mat, compass</td><td>1 each per table, plus 1 spare</td></tr>
          <tr><td>Table</td><td>1 per 4 players, about 6 ft &times; 6 ft of space</td></tr>
          <tr><td>Chairs</td><td>4 to 6 per table</td></tr>
          <tr><td>Report sheet</td><td>1 per table per round</td></tr>
          <tr><td>Points reference sheet</td><td>1 per table, plus 10%</td></tr>
          <tr><td>Pens</td><td>1 per 2 players</td></tr>
          <tr><td>Water</td><td>2 bottles per player per day, plus 20%</td></tr>
          <tr><td>Coffee</td><td>1 carafe per 12 players</td></tr>
          <tr><td>First aid kit</td><td>1</td></tr>
        </tbody></table></div>
      <h3>Cost and time</h3>
      <p>The ARA put this at about <b>$101.50 per person</b> in 2024 buying materials, or
        <b>$78.50 per person</b> renting tables and chairs. Allow two months to prepare,
        or six or more if you need a hotel. Hotels size rooms at about 10 ft &times;
        10 ft per table.</p>
      <h3>Staff</h3>
      <p>The ARA suggests <b>1 organiser</b>, <b>1 judge per 8 tables</b> and <b>1
        runner</b>, plus <b>3 sit-in players</b> to fill tables when the field is
        uneven.</p>
      <p>Add sit-ins to the roster with the role <b>Sit-in</b>. They are seated only when
        there are enough of them to complete the last table. They never take a seat from
        a ranked player and never appear in the standings. When a round needs fewer than
        you have, the ones who have played least go in first.</p>
      <h3>The night before</h3>
      <p>Create the tournament, paste the roster and choose the backup folder. Then on
        the day you only have to sign people in and draw the first round.</p>`,
  },
  {
    id: 'schedule',
    group: 'Before the day',
    title: 'A sample day',
    body: `
      <p>The ARA's four-round schedule:</p>
      <div class="scroll"><table class="data">
        <thead><tr><th>Time</th><th></th></tr></thead>
        <tbody>
          <tr><td>08:30 to 09:15</td><td>Sign-in</td></tr>
          <tr><td>09:15 to 09:30</td><td>Announcements</td></tr>
          <tr><td>09:30</td><td>Hanchan 1</td></tr>
          <tr><td>11:30</td><td>Hanchan 2</td></tr>
          <tr><td>13:00</td><td>Lunch</td></tr>
          <tr><td>14:30</td><td>Hanchan 3</td></tr>
          <tr><td>16:30</td><td>Hanchan 4</td></tr>
          <tr><td>18:00</td><td>Free play</td></tr>
        </tbody></table></div>
      <p>Hanchan are <b>90 minutes</b> with <b>no extra hands</b> once time is called.
        Allow about 15 minutes to play out and report, and 15 minutes of break. Call the
        time remaining at 30, 45, 60 and 75 minutes.</p>`,
  },
  {
    id: 'sign-in',
    group: 'On the day',
    title: 'Signing players in',
    body: `
      <ol class="helplist">
        <li>On the Players page, tick <b>Here</b> beside each person as they arrive. Or
          type part of a name in the find box and press Enter once only one matches.</li>
        <li>When everyone who is coming is here, press
          <b>Withdraw the … not signed in</b>. It shows you the names first, then leaves them out of the draw.</li>
        <li>Check the count above the roster. It says how many tables you have, how many
          players sit out each round, and how many more would fill the last table.</li>
      </ol>
      <p>Withdraw people rather than deleting them. Deleting loses a player's history, and
        is blocked once they have played.</p>
      <p>On a second day, <b>Clear sign-in</b> starts again. If you prefer paper at the
        door, print the sign-in sheet from the Backups &amp; print page.</p>`,
  },
  {
    id: 'seating',
    group: 'On the day',
    title: 'Drawing and changing seats',
    body: `
      <p>Open <b>Run the round</b> and press <b>Draw the seating</b>. In order of
        importance, the draw tries to:</p>
      <ol class="helplist">
        <li>avoid sitting the same two people together twice;</li>
        <li>even out how often each player sits East;</li>
        <li>move people between tables;</li>
        <li>keep club-mates apart in the early rounds.</li>
      </ol>
      <p>The round page shows how many pairings repeat and the worst seat-wind gap. If you
        do not like the draw, <b>Redraw seating</b> tries again, until the first score is
        entered. With 100 players over 6 rounds nobody needs to meet the same opponent
        twice. A small field cannot always avoid it: 16 players over 6 rounds will have
        some repeats, and the draw keeps them as few as it can.</p>
      <p>If the field is not a multiple of four, some players sit out. Nobody sits out
        twice before everybody has sat out once. For a very large field, the <b>ARA
        wheel</b> option is instant, though the normal draw is better.</p>
      <h3>Changing seats after the draw</h3>
      <p><b>Change seats</b>, on the round page, moves people without redrawing:</p>
      <ul class="helplist">
        <li><b>Two seated players</b> swap seats.</li>
        <li><b>Someone sitting out</b> takes a seat, and the player they replace sits out
          on the same bye score.</li>
        <li><b>Someone not in this round</b> takes a seat: a late arrival, or a sit-in for
          a no-show. The player they replace leaves the round with no score. If your rules
          penalise a missed hanchan, add the penalty on the Cut &amp; finals page.</li>
      </ul>
      <p>Nobody else moves, and a player whose table already has a score stays put. If the
        seating and report sheets are already out, print them again.</p>`,
  },
  {
    id: 'printing',
    group: 'On the day',
    title: 'Printing',
    body: `
      <p>Everything prints from the Backups &amp; print page, and the seating and report
        sheets from the round page too. Each opens in a new window, ready for your
        browser's print dialog.</p>
      <ul class="helplist">
        <li><b>Seating lists</b>: one by table and one by player. Put the by-player list
          where people queue.</li>
        <li><b>Report sheets</b>: one per table, with the seat winds, the riichi-stick
          row, the required total, and lines for the players and referee to sign.</li>
        <li><b>Table numbers</b>: big enough to read across a hall. Print them once, at
          the start.</li>
        <li><b>Sign-in sheet</b>: for the door.</li>
        <li><b>Standings</b>: overall, qualifying or finals.</li>
      </ul>`,
  },
  {
    id: 'clock',
    group: 'On the day',
    title: 'Clock and room display',
    body: `
      <p>Press <b>Start</b> on the round page when play begins. The clock runs for the
        <i>Minutes per hanchan</i> set on the Setup page. <b>Pause</b> and <b>Resume</b>
        lose nothing. It turns amber with fifteen minutes left. At zero, the hand in play
        finishes and no new one starts. Closing the round stops it.</p>
      <h3>Showing it to the room</h3>
      <ol class="helplist">
        <li>Press <b>Open the room display</b> on the round page. It opens in a new
          tab.</li>
        <li>Drag that tab onto the projector or big screen and make it full screen.</li>
        <li>Choose what it shows from the round page, or from the faint &#9662; at the top
          of the display.</li>
      </ol>
      <ul class="helplist">
        <li><b>Seating</b>: every table with its four players in seat order. Subs are
          tagged, and players sitting out are listed underneath.</li>
        <li><b>Standings</b>: with a line at the cut.</li>
        <li><b>Clock only</b>: as large as it will go.</li>
      </ul>
      <p>The disc beside the time empties as the round runs down, and its marks are the
        30, 45, 60 and 75 minute calls. The text sizes itself to the screen and keeps up
        with your changes, so leave the main tab open.</p>`,
  },
  {
    id: 'scores',
    group: 'On the day',
    title: 'Entering scores',
    body: `
      <p>The players fill in the paper sheet and a referee signs it. Then:</p>
      <ol class="helplist">
        <li>Tap the table and type the four final scores. Once three are in, the app
          offers the fourth.</li>
        <li>Enter any riichi sticks left on the table. They count towards the total.</li>
        <li>Add any chombo or penalties under <b>Chombo and penalties</b>.</li>
        <li>Check the placements and scores shown, then press <b>Save scores</b>.</li>
        <li>Once a judge has checked the sheet, press <b>Mark verified</b>.</li>
      </ol>
      <p>A table that does not add up <b>cannot be saved</b> by mistake, and the message
        says how far out it is. If the signed sheet really says that, <b>Record as
        signed</b> saves it anyway. It asks you to confirm, and the table is marked.</p>
      <p>Each table shows a tile that says where it stands: face down is still <i>to
        play</i>, face up is <i>entered</i>, and ticked is <i>verified</i>.</p>`,
  },
  {
    id: 'closing',
    group: 'On the day',
    title: 'Closing and correcting',
    body: `
      <p><b>Close this round</b> locks the scores, takes a dated backup and lets you draw
        the next hanchan. If a table has no result, the button says so and asks you to
        confirm.</p>
      <h3>Correcting a score</h3>
      <ul class="helplist">
        <li><b>While the round is open</b>, tap the table and type it again.</li>
        <li><b>After it has closed</b>, press <b>Correct</b> beside the round in the round
          list, tap the table and say why. This works even after later rounds are seated,
          and nobody's seat changes.</li>
        <li><b>After the cut</b>, qualifying tables cannot be corrected, because it could
          change who should have gone through. Undo the cut first, which is possible until
          a final is seated.</li>
      </ul>
      <p>The log always keeps the original scores beside the new ones. <b>Reopen</b> is
        there for anything else, as long as no later round has been seated.</p>`,
  },
  {
    id: 'cut',
    group: 'On the day',
    title: 'The cut and the finals',
    body: `
      <ol class="helplist">
        <li>When the qualifying rounds are done, open <b>Cut &amp; finals</b>.</li>
        <li>Set how many go through and how many final hanchan they play.</li>
        <li>Choose what they start with: <b>zero</b> (the ARA format), their <b>full</b>
          qualifying score, or <b>half</b> of it.</li>
        <li>Make the cut, then draw the finals from the round page as usual.</li>
      </ol>
      <p>A single final table takes ranks 1 to 4. With more tables the seeds are spread,
        and later finals are re-paired. A cut made too early can be undone until a final
        is seated.</p>
      <h3>If the cut line is tied</h3>
      <p>The app <b>stops and tells you who is level</b> rather than picking one. WRC
        breaks ties by most firsts, then fewest fourths, then best single hanchan, then a
        coin toss. The app does all but the toss. Give the winner of the toss a higher
        <b>Tiebreak</b> number on the Players page, then make the cut again.</p>
      <h3>Withdrawals</h3>
      <p>A withdrawn player keeps their qualifying place but is passed over, and the next
        player goes through. If a finalist withdraws once the finals have started, mark
        them <b>Withdrawn</b> and draw the next final. A sit-in takes the seat, or else
        the best-placed player who missed the cut, playing unranked. Use <b>Change
        seats</b> to put someone else there.</p>
      <h3>Free play for everyone else</h3>
      <p>Everyone who missed the cut is seated at free-play tables beside each final. These
        are printed and posted like any other table but never scored, and the final does
        not wait for them. Untick the box on the Cut &amp; finals page to seat the
        finalists only. You can also draw a whole round with its phase set to <b>Free
        play</b>.</p>
      <h3>Reading the standings</h3>
      <p><b>Qualifying</b> and <b>Finals</b> show each stage alone. <b>Overall</b> is how
        the event finished: the finalists in their finals order, then everyone else by
        qualifying score. The printout, the CSV and Discord all use Overall. A star means
        two players are still level.</p>`,
  },
  {
    id: 'backup-setup',
    group: 'Backups',
    title: 'Setting up backups',
    body: `
      <p>Do this <b>before your event</b>. It is the one setup step that protects you if
        the laptop fails.</p>
      <h3>In Chrome or Edge</h3>
      <ol class="helplist">
        <li>Make a folder for your event. Inside OneDrive, Google Drive or Dropbox is best:
          each round is then copied off the laptop by itself.</li>
        <li>Open your tournament, then <b>Backups &amp; print</b> in the menu.</li>
        <li>Choose that folder, and allow the browser to save to it when it asks.</li>
      </ol>
      <p>That is all. Every change is written there as it happens, and a dated copy is
        kept each time a round closes. Press <b>Take a snapshot now</b> before anything
        risky, such as changing a scoring setting mid-event.</p>
      <h3>In Safari or Firefox</h3>
      <p>These browsers cannot write to a folder. Press <b>Save a restore point</b> on the
        Backups &amp; print page after each round, and keep the file somewhere off the
        laptop. The app tells you when one is overdue.</p>
      <h3>If a notice says backups are paused</h3>
      <p>After a restart the browser forgets its permission to write to the folder. Press
        <b>Reconnect</b> in the notice and allow it. The app then writes everything it
        missed. Your work is safe in the browser meanwhile.</p>
      <p>A red notice means a backup failed, usually because the disk is full or the
        folder is read-only. It stays until that is fixed.</p>`,
  },
  {
    id: 'restore',
    group: 'Backups',
    title: 'Restoring or moving',
    body: `
      <p>Do this if the laptop dies, or to carry on from another computer.</p>
      <ol class="helplist">
        <li>Open <code>Mahjong-Tournament-System.html</code> on the other computer.</li>
        <li>On the <b>Events</b> page, find <b>Load a backup</b>.</li>
        <li>Pick <code>tournament.json</code> from the <code>restore</code> folder inside
          your backup folder, or the restore point you saved by hand.</li>
      </ol>
      <p>You are back at the last backup. Choose the backup folder again on this computer
        before you carry on.</p>
      <p>If the event is already in this browser, the app shows when each copy was last
        changed and asks before replacing it. Take care if it says the copy here is
        <b>newer</b>: loading the backup would lose what was done since.</p>
      <p>Do not run the same event on two computers at once. They will not merge.</p>`,
  },
  {
    id: 'storage',
    group: 'Backups',
    title: 'Where it is saved',
    body: `
      <p>Your event is saved in this browser, on this computer, as you work. It survives
        closing the lid, reloading the page and the browser crashing.</p>
      <p><b>Copying the program to another laptop does not take the tournament with
        it.</b> Only the backup does that.</p>
      <p>Two things lose an event that has no backup: working in a private window, and
        clearing your browsing data.</p>`,
  },
  {
    id: 'backups',
    group: 'Backups',
    title: 'What the folder holds',
    body: `
      <ul class="helplist">
        <li><code>live/</code>: the full set of CSVs, rewritten after every change and
          safe to open mid-event. <code>ara_sheet.csv</code> is one row per player and one
          column per round, for the ARA spreadsheet. <code>results.csv</code> has a
          <code>table_total_check</code> column, so the arithmetic can be checked
          elsewhere.</li>
        <li><code>log/</code>: only ever added to. <code>audit.csv</code> records every
          action with its time. <code>results_log.csv</code> records every score ever
          entered, corrections included, and is the one to trust if anything else looks
          wrong.</li>
        <li><code>snapshots/</code>: a dated copy of everything from each time a round
          closed.</li>
        <li><code>restore/tournament.json</code>: the file that puts the event back.</li>
      </ul>`,
  },
  {
    id: 'scoring',
    group: 'More',
    title: 'How the scoring works',
    body: `
      <p>Under <a href="https://www.worldriichi.org/wrc-rules" target="_blank" rel="noopener noreferrer">WRC 2025</a>
        a player's hanchan score is their points minus the goal, divided by 1,000, plus
        the uma for their placement. With the usual settings the four scores at a table
        add up to zero.</p>
      <p>When players tie, the uma for the places they share is pooled and split between
        them, then cut to one decimal place without rounding. That is in the rules, and it
        is why a tied table can come out a tenth or two away from zero. The app reproduces
        both worked examples in the WRC Optional Rules exactly.</p>
      <p>With the oka variant the goal is set above the starting points, so every player
        pays in and the winner collects. The oka is added to the uma before the split.</p>
      <p>A chombo takes points off the player's tournament score, 30 under WRC. It does not
        change the points on the table, and there is no mangan payment.</p>`,
  },
  {
    id: 'discord',
    group: 'More',
    title: 'Posting to Discord',
    body: `
      <p>The app can keep one pairings post and one standings post up to date in a Discord
        channel, so players can find their table on their phones.</p>
      <ol class="helplist">
        <li>In Discord, open the channel's settings: <b>Integrations</b>, then
          <b>Webhooks</b>, then <b>New Webhook</b>. Press <b>Copy Webhook URL</b>.</li>
        <li>In this app, open your tournament, then <b>Discord</b> in the menu. Paste it in and press
          <b>Save</b>.</li>
      </ol>
      <p>The posts then update by themselves as you draw rounds and enter scores. Each
        update edits the same two messages. <b>Post now</b> sends both straight away. Every
        event has its own two posts, so a new event never overwrites the last one's.</p>
      <ul class="helplist">
        <li><b>Players' names leave this computer</b> when you post. Make sure your players
          are happy with that.</li>
        <li><b>The webhook URL is a password</b> for that channel. It is kept in this
          browser only, never in your backups, so a new laptop needs it pasted again.</li>
        <li><b>It can only post.</b> It cannot read messages or see your members.</li>
        <li><b>Test tournaments post too</b>, labelled as a test, so you can rehearse.</li>
      </ul>`,
  },
  {
    id: 'trouble',
    group: 'More',
    title: 'If something goes wrong',
    body: `
      <p><b>A score was entered wrong.</b> Tap the table and correct it. If the round is
        closed, press <b>Correct</b> beside it in the round list.</p>
      <p><b>Someone has to leave.</b> Set them to <b>Withdrawn</b> on the Players page.
        They keep their results and drop out of future draws.</p>
      <p><b>Someone has not turned up.</b> Use <b>Change seats</b> on the round page to put
        a sit-in or a late arrival in their place.</p>
      <p><b>The draw looks wrong.</b> Redraw it, which is allowed until a score has been
        entered.</p>
      <p><b>The laptop died.</b> Open the file on another computer, go to the Events page
        and use <b>Load a backup</b>. See <button type="button" class="linkish" data-gohelp="restore">the steps</button>.</p>
      <p><b>The app says it cannot save.</b> You are probably in a private window. Open the
        file in a normal one.</p>
      <p><b>Backups are paused.</b> Press <b>Reconnect</b> in the notice at the top of the
        page.</p>`,
  },
  {
    id: 'credits',
    group: 'More',
    title: 'Credits',
    body: `
      <ul class="helplist">
        <li><b>Rules and worked examples</b>:
          <a href="https://www.worldriichi.org/wrc-rules" target="_blank" rel="noopener noreferrer">World Riichi Championship Rules 2025</a>
          and the WRC Optional Rules extension.</li>
        <li><b>Format, paperwork and the pairing model</b>: the
          <a href="https://arariichi.org/tournamentinabox" target="_blank" rel="noopener noreferrer">ARA Tournament-in-a-Box</a>
          guide and its pairing tool.</li>
        <li><b>The characters on the tiles</b>: FluffyStuff's
          <a href="https://github.com/FluffyStuff/riichi-mahjong-tiles" target="_blank" rel="noopener noreferrer">riichi-mahjong-tiles</a>,
          in the public domain.</li>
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
