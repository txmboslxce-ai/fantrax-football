# Phone version: 10-minute check

Open the preview deployment for branch `claude/zen-galileo-gi9oum` on your phone and log in.
Tick each box; anything that looks wrong, screenshot it and send it over.

## 1. Getting in (1 min)
- [ ] Going to `/portal` lands on **My Team**, not the dashboard.
- [ ] The site's top menu and footer are gone inside the portal; there's a dark header and a bottom bar
      (My Team, Pickups, Players, Matches, More).
- [ ] Nothing scrolls sideways on any page.

## 2. My Team (2 min)
- [ ] Gameweek number and first kickoff time are right, in your time zone.
- [ ] Your team and league names are right, and the squad is your actual Fantrax roster.
- [ ] Lineup pills (Starts / Bench / Doubt / Injured / Lineup TBC) match the Predicted Lineups page.
- [ ] The "things need you" box lists the right players. Tapping a benched player opens Start or sit
      with him already picked; tapping an injured one opens Pickups filtered to his position.

## 3. Start or sit (2 min)
- [ ] It opens on a sensible pair from your squad.
- [ ] Pick a couple of calls you'd make yourself. Does the verdict agree, and do the reasons make sense?
- [ ] **"Set your lineup in Fantrax" opens your own team's roster page in Fantrax.** (I couldn't test this
      link from here; if it lands somewhere else, send me the address of your roster page.)

## 4. Pickups (1 min)
- [ ] The list only has players nobody in your league owns (spot-check two or three in Fantrax).
- [ ] Position buttons and the sort menu work; "Show injured" adds injured players back.
- [ ] The star adds a player to your watchlist (check it shows on the desktop watchlist).

## 5. Player card (1 min)
- [ ] Tap any player: status, the four numbers, last 5 gameweeks and next 3 fixtures look right.
- [ ] "On your team" / "Owned by …" / "Free agent" is right.
- [ ] "Full stats, charts and every gameweek" opens the full player page.

## 6. Players and Matches (2 min)
- [ ] Players: search finds a player by name and by club (e.g. "ARS"); positions and sort work.
- [ ] Matches: every fixture this gameweek is listed; tapping one opens its lineup pitch.
- [ ] Your players in a match show as "N of yours" and are listed when you open it.

## 7. Desktop still the same (1 min)
- [ ] On a laptop, the portal, Players table, a player page and Predicted Lineups look exactly as before.
- [ ] On an iPad, you also get the normal (desktop) pages.

## What the phone version leaves out

Everything below is still on the phone, one tap away through the "full" links at the bottom of each
phone page (they add `?view=full` to the address). Nothing has been removed from desktop.

**Player page** (phone shows: status and news, avg pts per start, ghost pts per start, starts, ownership,
last 5 gameweeks, next 3 fixtures):
- Radar charts and percentile tables (fantasy, stats total, per 90, goalkeeping), and their season picker
- The full gameweek-by-gameweek stats table and its season picker
- Season form chart, home/away split and points-breakdown chart
- xG and xA per 90, and set-piece duties (penalties, corners, free kicks)
- Season points total and average per gameweek tiles; fixtures beyond the next 3

**Players table** (phone shows: name, club, season points, average per start or last-5 form, starts,
injury tag, whether they're yours or free):
- All other stat columns, sorting by any column, the minimum-games filter
- Switching season or stats window (last 5 / last 10 / season) for the whole table
- Ownership %, the watchlist star and drag-to-reorder in the list (the star is on the player card)
- Form Table, Waiver Wire XI and Fixture Planner tabs are not in the phone Players page; they're
  in the More menu and open as the full versions

**Predicted Lineups** (phone shows one match at a time):
- All pitches on one page, and the "last updated" time for each match

**Pickups vs Waiver Wire XI**: Pickups is a ranked free-agent list for the coming week, not the
best XI of last gameweek's low-owned scorers. Waiver Wire XI is still in More.

**Dashboard**: phones skip it and start on My Team. It's in More as "Dashboard".

**Not in any phone screen yet**: draft tool, stats explorer, compare, teams, advice, transfers and
injuries pages open their existing pages, which weren't redesigned for phones.
