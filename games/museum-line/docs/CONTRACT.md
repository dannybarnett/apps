# Museum game: build contract

A hot seat board game for 2 to 6 players in one browser. Three workers build three
files in parallel; an integrator inlines them into one self contained index.html.
Stay inside your own file(s). Do not change this contract; if something is missing,
make the smallest reasonable choice and list it in your final report.

Directory: /home/claude/game/web/
Data: /home/claude/game/nyc_museum_game_data.json (read it; do not edit it).
At runtime the integrator sets `window.GAME_DATA` to that parsed JSON before any script runs.

## Data shape (GAME_DATA)
- start: "gc" (station id of Grand Central)
- rules: { rounds: 30, maxTreasuresPerMuseum: 6, ... }
- stations: [{ id, name, museums: [museumCode...] }]  (60 stations)
- lines: [{ id, name, trains, color, stops: [stationId...] }]  (11 lines; adjacent stops are one space apart)
- museums: [{ code, name, borough, station, stopsFromGrandCentral, terminus, realRoute,
              treasures: [{ name, note }] (6 each) }]  (21 museums, at most one per station)

## Rules
1. All players start at Grand Central. Every museum starts with its 6 treasures.
2. On a turn a player rolls one die and moves that many stops by a SHORTEST route: the
   end station must be exactly that many stops away (no doubling back, no looping round). The path may switch
   lines at any station served by more than one line. Next turn they may go any way.
3. A museum in the middle of a line needs an exact roll: the move must END on its station.
   Passing through collects nothing.
4. If a path reaches a dead end station (only one neighbour) before the roll is used up,
   the player stops there. All dead ends hold museums, so any big enough roll reaches them.
5. On landing on a museum that still has treasures, the player rolls again and takes that
   many treasures (or all that remain), chosen at random from that museum's remaining stock.
6. A player who starts a turn on a museum that still has treasures may choose to roll to
   collect again instead of moving.
7. The game ends when the configured number of rounds is complete (a round = every player
   has had one turn) or when no treasures remain anywhere, whichever is first. Most
   treasures wins; ties share the win.

## File 1: engine.js (worker A) : pure logic, no DOM
Must work in the browser (`window.Engine`) and in Node (`module.exports`).

    Engine.createGame(data, { players: [{ name, color }], rounds, rng })  -> state
    Engine.turnOptions(state)   -> { canMove: true, canCollect: boolean }
    Engine.rollMove(state)      -> state   (sets state.roll, state.phase = "choose", state.destinations)
    Engine.chooseMove(state, i) -> state   (i indexes state.destinations)
    Engine.rollCollect(state)   -> state   (valid when phase is "collect", or "roll" with canCollect)
    Engine.standings(state)     -> [{ id, name, color, count }] sorted by count descending
    Engine.neighbours(data)     -> { stationId: [stationId...] }  (helper, also used by tests)

state (plain JSON apart from rng):

    { data, players: [{ id, name, color, station, treasures: [{ museum, name, note }] }],
      current,            // index of the player whose turn it is
      round,              // 1 based
      maxRounds,
      stock,              // { museumCode: [{ name, note }] } treasures still in the museum
      phase,              // "roll" | "choose" | "collect" | "over"
      roll,               // last die value or null
      destinations,       // [{ station, path: [stationId...] (excludes start, includes end),
                          //    museum: code or null (only if the move ENDS on a museum),
                          //    stoppedEarly: boolean }]  deduplicated by end station (keep shortest/first path)
      lastEvent,          // { type: "rolled"|"moved"|"collected"|"turn"|"over", player, roll, station, museum, treasures: [...] }
      winners }           // array of player ids when phase is "over", else null

Flow: phase "roll" -> rollMove -> "choose" -> chooseMove -> (if ended on a museum with stock:
"collect" -> rollCollect) -> turn passes, phase "roll" (or "over"). From "roll" with canCollect
the UI may call rollCollect directly. If rollMove yields no destinations (should not happen),
pass the turn. Functions mutate and return the same state object. `rng` is a function returning
[0,1), default Math.random; use it for every die and every random pick so tests are deterministic.
Also write engine.test.js (plain Node, `node engine.test.js`, no dependencies) covering: move
enumeration from Grand Central for each roll, exact landing, dead end early stop, no revisiting,
collection capped by stock, stay and collect, round counting, both end conditions, ties.

## File 2: map.js (worker B) : the board, drawn as inline SVG
`window.MapView`:

    MapView.mount(container, data)            // builds the SVG inside container (a div); idempotent
    MapView.setPlayers(players)               // [{ id, name, color, station }] draw/move tokens (several may share a station)
    MapView.setStock(counts)                  // { museumCode: number } show remaining treasures on each museum (0 = emptied look)
    MapView.setActive(playerId)               // emphasise that player's token
    MapView.showDestinations(dests, onPick)   // highlight dests[i].station and their paths; click/tap/Enter calls onPick(i)
    MapView.clearDestinations()
    MapView.animateMove(playerId, path)       // hop the token along path (array of station ids); returns a Promise
    MapView.focusStation(stationId)           // optional gentle pan/zoom or pulse
    MapView.onMuseumClick(fn)                 // fn(museumCode) when a museum marker is clicked outside destination picking

You design the layout: a schematic, subway diagram style map (45 and 90 degree runs, even spacing),
hand placed coordinates for all 60 stations, real geography roughly respected (Manhattan as the
spine, Bronx up, Queens right, Brooklyn bottom right, Staten Island bottom left across water).
Draw each line in its data color; lines that share a segment run side by side or the shared
segment is drawn once per line with an offset. Transfer stations are white pills/circles with a
dark outline; museum stations get a distinct marker with the museum code or short name and a
stock badge. Every station needs a readable label that does not collide with lines or other
labels. The SVG must scale to its container (viewBox, width 100%) and stay legible at 1100px
wide and usable at 380px wide (allow pinch/scroll or a zoom control). Destination targets must
be at least 44px touch targets and keyboard reachable.

## File 3: ui.js + styles.css + shell.html (worker C) : everything around the board
shell.html is the body markup only (no html/head/body tags, no script or style tags): it must
contain `<div id="map"></div>` where the board goes. ui.js runs after engine.js and map.js and
starts the app on DOMContentLoaded. Screens/pieces:
- Setup: number of players (2 to 6), a name and a color per player, number of rounds
  (default GAME_DATA.rules.rounds), a short "how to play", Start button.
- Play: whose turn, round X of N, a die with a roll animation, buttons "Roll to move" and
  (when Engine.turnOptions says so) "Roll to collect", prompt to pick a destination on the map,
  a scoreboard with each player's count, a collection drawer listing each player's treasures
  grouped by museum.
- Treasure reveal: when treasures are collected, show each one as a card (museum, treasure
  name, the one line note). This is the educational heart of the game; make it feel good.
- Museum info: clicking a museum on the map shows its name, borough, how to get there in
  real life (realRoute) and which treasures remain.
- Game over: winner(s), final standings, every player's collection, Play again.
Write against the Engine and MapView contracts above exactly. While those files do not exist
yet you may create throwaway stubs named _stub_engine.js / _stub_map.js for your own testing.

## Shared look (B and C must both use these)
Inspired by New York subway signage, without copying any logo or the official map.
CSS variables are defined by styles.css on :root and may be read by map.js via `var(--x)`:

    --ink: #141414;  --paper: #f5f2ea;  --panel: #ffffff;  --muted: #6b6b6b;
    --rule: #d9d4c7; --sign: #141414;   --sign-text: #ffffff; --accent: #fccc0a;
    --water: #dfe9ee; --land: #ece7da;  --radius: 10px;
    font-family: "Helvetica Neue", Helvetica, Arial, sans-serif (no web fonts needed)

Signage cues: black bands with white bold type, colored circular "bullets", generous spacing.
Light theme only. No emoji as icons.

## Hosting constraints (the page is published as a sandboxed artifact)
- One self contained page: no external images, no fetch/XHR, no web fonts needed, no libraries.
- No alert/confirm/prompt, no window.open, no downloads. Build dialogs in the page.
- localStorage may throw: wrap in try/catch and never depend on it.
- Handle all clicks in script; no form submission.
- Accessible: real buttons, focus styles, aria-live for turn announcements, respects prefers-reduced-motion.

## Copy rules for any text the player reads
Plain, friendly sentences. Never use dashes of any kind (no hyphen as punctuation, no en or em
dash); use colons, semicolons or parentheses instead. Spell out acronyms on first use.
