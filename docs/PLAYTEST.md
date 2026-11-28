# Agent playtests: `witness play`

A cheap Claude model (Sonnet at low effort, or Haiku) runs as a subagent and **plays** the game through short Bash
commands. It gives plain-word orders ("fight wolves block", "talk guard", "goto Exit"). A deterministic **reflex
layer** inside Witness carries them out frame by frame: it walks around walls, faces and attacks, blocks when an enemy
winds up, picks dialogue options. Witness records a frame-exact replay and writes a report for the main agent.

The design reasoning is in [PLAYTEST_PLAN.md](PLAYTEST_PLAN.md). Where the two differ, this file and the code win.

## Why it works

* **The game only steps on command.** Between orders nothing steps, so the model's thinking costs no game time. A
  slow model plays "in real time" as far as the game can tell.
* **Orders become ordinary recorded input.** Everything the reflex layer does reaches the game as protocol `input`
  events at exact frames, so every playtest is also a standard replay (`witness replay` reproduces it field by field).
* **The model decides what to do, the reflex layer handles timing.** The model doesn't have to press keys at 60 Hz:
  pathing, stuck recovery, attack timing and reacting to telegraphs happen inside Witness, with a human-like reaction
  delay so difficulty feedback stays meaningful.

The harness was proven with real Claude testers on three games, and every round of reports fed fixes back into the
reflex layer:

| game | tester | result |
|---|---|---|
| [examples/arena](../examples/arena) (top-down, maze, telegraphed wolves, NPC, gate) | Haiku 5.5, newbie | won in 38.8 s of game time, no damage taken, 26 tool calls, about a minute of wall time; its report found real harness bugs (fixed) |
| examples/arena | Haiku 5.5, explorer | won in 44.9 s, 100% map coverage, 9 of 9 windups avoided; feedback on the game (too small for an explorer, combat too easy once you block) |
| a Mario-style platformer (pygame) | Haiku 5.5, newbie | beat level 1-1 twice: 10,400 points and 5 deaths before the platformer fixes, 21,700 points and 1 death after |
| a 4v4 first-person shooter (OpenGL) | Haiku 5.5, fighter | its team won 40–17; the tester had 28 kills and 6 deaths; feedback: the line-of-sight flag doesn't match who can shoot you (bullets penetrate walls), shotgun one-shots, cheap deaths |
| the same shooter | Sonnet 5.5 (low effort), fighter | a short run that found two harness gaps (`fight` chased away from the team, `respawn` gave up early), both fixed |

## Playtest-ready snapshots

Without these, a tester plays half blind. Your snapshot is **playtest-ready** when it has:

| # | the snapshot has | it unlocks |
|---|---|---|
| 1 | `state.map`: a walkability grid (rows of characters), the whole level or a window that follows the player | exact paths around walls and coverage %; without it, walls are learned by bumping into them |
| 2 | global positions: the player, the entities and `map.origin` in one world frame | distances, remembered things and paths stay right as the player (and a map window) moves |
| 3 | entities with `id`, `type`, `pos`, and `hostile` / `talk` / `item` flags | targets by name, the near list, kills and pickups; exact enemy / NPC / item classification instead of name guesses |
| 4 | quest objectives as things (`objective: true` or `quest: "<title>"` on the entity, or a marker thing) | `goto`, `fight` and `talk` straight to what the quest asks for |
| 5 | doors, exits and stairs as things (type Door / Exit / Stairs, `leadsTo: "Inn"`; `enter: "s"` when you use it by pushing a way), or `+` door cells in map rows | `goto Inn`, `goto Exit`; paths keep off doors unless they're the goal ([`avoid`](#snapshot-conventions)); entering the target finishes the goto; [pushed doors](#doors-and-exits) |
| 6 | player `facing` | attacks land the first time, talking faces the right person |
| 7 | `state.goal = {text, pos}` | the goal line, and `goto goal` |
| 8 | telegraph states: enemy `state: "windup"` or `telegraph: <seconds left>` | blocking and dodging at human reaction speed, windup stats in the report |
| 9 | `state.dialogue = {speaker, text, options[]}` (null when closed) | `talk` / `choose`, and `talk` checks the right person answered |
| 10 | `state.won` / `state.dead` | the outcome, goal and death wakes, respawn |

**`witness play check`** starts the game once, takes a snapshot after a fresh reset (like a playtest start) and lists
each item as ✔ present, ✖ missing (with what to add and what it unlocks) or ? (not visible at this moment: no enemy
is winding up, no dialogue is open; check those with `--scene` / `--params` or `--at S`). `--json` gives the same
as data. `witness play suggest` prints the same checklist after its config.

Minimal examples (all fields optional; each line adds what the table says):

```json
{ "player": { "pos": [212.5, 30.5], "hp": 80, "maxHp": 100, "facing": "N" },
  "entities": [ { "id": 4, "type": "Guard", "name": "Hrolf", "pos": [215, 28], "talk": true },
                { "id": 76, "type": "Wolf", "pos": [230, 41], "hp": 12, "maxHp": 12, "hostile": true, "state": "windup", "telegraph": 0.3 },
                { "id": 90, "type": "Potion", "pos": [210, 33], "item": true },
                { "id": 31, "type": "Door", "name": "Inn door", "leadsTo": "Inn", "pos": [220, 25] },
                { "id": 55, "type": "Wolf", "pos": [260, 12], "hostile": true, "objective": true, "quest": "The den" } ],
  "map": { "id": "overworld", "cell": 1, "origin": [192, 10], "rows": ["#####...", "#..+...."], "solid": "#" },
  "goal": { "text": "Clear the wolf den", "pos": [260, 12] },
  "dialogue": null, "won": false, "dead": false }
```
top-down / RPG (positions in tiles, `cell: 1`; the map here is a window around the player).

```json
{ "player": { "pos": [120, 88], "size": [12, 16], "vel": [1.5, 0], "onGround": true, "hp": 1 },
  "entities": [ { "id": 7, "type": "Goomba", "pos": [180, 88], "size": [14, 14], "hostile": true },
                { "id": 8, "type": "Piranha", "pos": [260, 72], "hostile": true, "stompable": false, "state": "hidden" },
                { "id": 9, "type": "Flag", "pos": [3100, 40] } ],
  "map": { "cell": 16, "origin": [0, 0], "rows": ["........", "..==..^.", "########"], "solid": "#" },
  "goal": { "text": "Reach the flag", "pos": [3100, 40] }, "won": false, "dead": false }
```
platformer (`onGround`, `size` and `vel` drive jump planning; `=` one-way, `^` hazard; rows below the map are a pit).

```json
{ "player": { "pos": [4.2, 0, -7.5], "yaw": 1.57, "pitch": 0, "hp": 100, "maxHp": 100, "ammo": 24, "team": "blue" },
  "entities": [ { "id": 12, "type": "Soldier", "name": "Red 3", "team": "red", "pos": [10, 0, -2], "hp": 100, "los": true },
                { "id": 20, "type": "Stairs", "pos": [6, 0, -12] } ],
  "map": { "cell": 1, "origin": [-20, -20], "rows": ["####", "#..#", "####"], "solid": "#" },
  "goal": { "text": "Capture point B", "pos": [18, 0, 3] }, "won": false, "dead": false }
```
fps (the ground plane is x/z; `yaw`/`pitch` or a `look` vector, `ammo`, `team` and entity `los` drive aiming).

## Quick start (for the main agent)

1. **Write or adjust the `"play"` section of `witness.json`** (reference below). For a game that follows the
   snapshot conventions, `{"controls": {...}}` is often all it needs. `witness play suggest` probes the game and
   proposes one (`--write` merges it into witness.json). `witness play check` says what the snapshot still lacks
   ([Playtest-ready snapshots](#playtest-ready-snapshots)).
2. **Sanity-check it yourself** before spending a subagent on it:
   ```bash
   witness play start --name check --goal "smoke test"
   witness play do "explore for 3s" -s check
   witness play end -s check
   ```
   Fix the config if the player isn't found, things are misclassified, or orders fail for config reasons
   ("no interact control is configured …").
3. **Print the brief:**
   ```bash
   witness play brief --goal "Escape the arena" --persona newbie --minutes 4 --name t1   # 4 minutes of GAME time
   ```
   It's a complete prompt: role, goal, persona, budget, the exact commands with the absolute CLI path, the order card,
   the game's controls, how to read observations, how to finish.
4. **Spawn the tester** with the Agent tool: `model: "sonnet"` and `effort: "low"`, with the brief as the prompt.
   That's the default: in a side-by-side on the 4v4 shooter it played the smartest at nearly Haiku's speed. Haiku is
   cheaper and fast, but it plays shallowly (it trailed the nearest teammate and ignored its weapons), and Haiku at
   medium effort wasn't better. Use Haiku for simple games or quick smoke runs. Run at most 2 testers at once.
   **No Agent tool** (a workflow subagent can't spawn subagents)? `witness play batch` launches the testers itself:
   see [Batch runs](#batch-runs-witness-play-batch).
5. **Read `witness/playtests/t1/report.md`** when it returns: the tester's feedback and bug notes first, then fights,
   stuck incidents, deaths, coverage. Open the key screenshots and `coverage.png`.
6. **Reproduce** anything marked: `witness replay witness/playtests/t1/replay.jsonl --at 12.40 --shot` (report.md
   lists the exact commands). Fix the bug, then turn it into a `witness test`.

For real-time games (shooters, action games) prefer **live mode**: add `--live` to the brief (`witness play brief
… --live`) and the game keeps running while the tester thinks, instead of freezing after every order. Add `--watch`
to let a person watch the window as it plays. See [Live mode and watching](#live-mode-and-watching).

Never leave sessions running: `witness play list` shows them, `witness play stop --all` ends them.

## Commands

All commands are thin clients: each sends one request to the session's daemon on 127.0.0.1 and exits in a fraction
of a second. `--config DIR` or `--config file.json` (e.g. `witness.web.json` beside `witness.json`; briefs and
`play batch` pass the same file on), or `--cmd "<launch>"`, works as in every Witness command.

| command | options | what it does |
|---|---|---|
| `play start` | `--name t1` `--goal "…"` `--persona P` `--seed N` `--scene S` `--params JSON` `--wall-minutes 20` `--idle 300` `--until "<expr>"` `--game-hours N` `--clock "<expr>"` `--allow-calls` `--no-map` `--lazy-draw` `--model NAME` `--out DIR` `--force` `--json` `--live` `--watch` `--speed 1` `--horizon 4` `--pause-after 15` `--setup "<orders>"` | Launches the game and a detached session daemon, prints the first observation (with the goal, the controls and the order card). `--setup`: see [Setup orders](#setup-orders-and-a-session-you-started-yourself). `--wall-minutes`: a hard stop after that many real minutes (`--minutes` is its old name here). `--until` / `--game-hours`: see [Playing until a game time](#playing-until-a-game-time---until---game-hours). `--live` / `--watch`: see [Live mode](#live-mode-and-watching). `--lazy-draw`: the same as `play.lazyDraw`. |
| `play do "<orders>"` | `-s t1` `--for S` `--json` | Turn-based: runs an order chain until it's done, failed, interrupted by a wake event, or hits the time cap. Live: replaces the plan at once and answers at the first of done/failed, an important event, or the horizon (`--for S`, default 4 s); the game keeps going. Prints the observation. |
| `play look` | `-s t1` `--shot` `--scale K` `--json` `--wait` `--for S` `--full` | The observation now (turn-based: no game time passes). Live `--wait`: keep the plan and answer at the next important event or the horizon. `--full`: the game's texts uncut (dialogue, notice, menu and screen text, which observations cut at `play.textCap`) and the latest game call's answer, uncut (an order's answer shows the first `play.resultChars`, 800, and says when it cut). |
| `play next` | `-s t1` `--for S` | Live mode: the same as `look --wait`. |
| `play shot` | `-s t1` `--scale K` `--settle [S]` | Screenshot → PNG path (open it with the Read tool). `--settle` (or `play.shotSettle`, seconds): first let the game run until two pictures in a row are the same, at most S (1.5) game seconds, so a sheet sliding in after a tap is whole in the shot; a second line says `settled after 0.4s` (or `still changing after 1.5s` for a looping animation). The frames it runs are recorded like any others. `look --shot --settle` does the same. Frames narrower than 600 px are upscaled 2× (nearest). Web games: the whole screen when the page has buttons or text over or next to the canvas (a DOM HUD), else the canvas (`play.shotCapture`); a second line says which (`captured the screen: the page has 4 buttons/text over or next to the canvas ("LOCK ON", "FRAG", …)`). `look --shot` and the automatic shots choose the same way. |
| `play note "<text>"` | `--bug` `--confusing` `--fun` `--idea` `--shot` `-s t1` | Adds a note to the timeline and a mark to the replay. `--bug` notes always take a screenshot. |
| `play end` | `-s t1` `--fun 1-5` `--difficulty 1-5` `--feedback '…'` `--all` | Writes report.md/report.json/coverage.png and the final replay, stops the game and the daemon. |
| `play stop` | `-s t1` or `--all` | Same as `end`, without feedback (reason "stopped by the main agent"). Kills the daemon and game if they don't exit within 15 s. |
| `play status` | `-s t1` | Game time, frame, orders and notes of a live session; state and summary of an ended one. |
| `play list` | `--clean` | All sessions in the registry (● live, ○ ended). `--clean` kills unresponsive sessions (daemon and game), marks dead ones ended, and drops entries older than 7 days or whose folder was deleted. |
| `play report` | `[name\|dir]` `--json` | Prints report.md (or report.json). report.json is also updated after every order while a session runs. |
| `play brief` | `--goal` `--persona` (newbie) `--minutes` (4 GAME minutes) `--until "<expr>"` `--game-hours N` `--wall-minutes M` `--name` (t1) `--seed` `--scene` `--params` `--model` `--extra "…"` `--live` `--watch` `--setup "<orders>"` `--started t1` | Prints the tester prompt. `--started t1`: for a session you started (and set up) yourself: no start line, and the tester is told the session is running and never to start or stop one. `--setup`: goes on the start line. The budget is game time (or `--until` / `--game-hours`); `--wall-minutes` adds a hard real-time stop to its start line. `--extra` (or `play.brief` in witness.json) adds a "notes from the developer" paragraph. `--live` / `--watch` print the live-mode variant (decide quickly, prefer longer orders, `play next`) and put the flag in its start command. |
| `play suggest` | `--seed` `--scene` `--params` `--write` | Probes the game (holds each key for 0.35 s from a fresh reset) and proposes a `"play"` config, plus which snapshot conventions the game follows. `--write` merges it into witness.json. It runs one game process. |
| `play check` | `--seed` `--scene` `--params` `--at S` `--json` | Is the snapshot playtest-ready? One snapshot from a fresh reset, checked against [the list](#playtest-ready-snapshots): ✔ / ✖ (what to add, what it unlocks) / ? (not visible now). Runs one game process. |
| `play batch` | `--goals FILE` `--persona P` `--model sonnet` `--effort low` `--parallel 2` `--minutes 3` (GAME minutes) `--wall-minutes M` `--until "<expr>"` `--game-hours N` `--timeout M` (wall) `--seed` `--scene` `--params` `--live` `--out DIR` `--dry-run` | Runs one headless tester (`claude -p`) per goal, at most 2 at once, and prints a combined summary. See [Batch runs](#batch-runs-witness-play-batch). |
| `play orders` | | The order card. |

**Personas** (`--persona`): `newbie` (follows hints, reports confusion), `explorer` (coverage, talks to everyone,
secrets), `speedrunner` (fastest route, skips optional things), `breaker` (walls, edges, spam, odd choices; hunts
bugs), `fighter` (seeks combat, judges difficulty and telegraphs). Each also sets the reaction time (below).

**Finding the session.** `-s <name>`, else `WITNESS_PLAY_SESSION`, else the only live session. With several live
sessions and no `-s`, the command refuses. Sessions are found from any working directory (machine-wide registry).

**Exit codes.** `0`: the command ran, even if the order failed in the game (the result line says `✖ failed` and
why). `2`: the order text didn't parse; nothing happened in the game. `1`: session or daemon errors (no such
session, it ended, it didn't start).

## The order language

Case-insensitive and forgiving: synonyms, filler words ("please", "the", "to", "now", "then"…) are ignored, typos
get a did-you-mean. If the text can't be mapped to an order, nothing happens in the game.

| order | synonyms | meaning |
|---|---|---|
| `goto <thing>` · `goto x,y` · `goto goal` | go to, walk to, move to, run to, head to, travel to, navigate to, get to, return to, go back to, approach, reach | Path there around walls, keeping off doors, stairs and exits that aren't the goal; stop in reach (items: pickup reach; NPCs: talk reach; enemies: attack reach; places: step onto them; a solid door: stand next to it). Entering the target (a building, a door, an exit) finishes the goto, and a chain like `goto Inn; talk Innkeeper` goes on in the new scene. Arrived at a door, exit or stairs and nothing happened: it steps onto the cell, pushes each way the door may be used (its `enter`, or each wall beside it, see [Doors and exits](#doors-and-exits)) for up to 0.6 s, then presses interact, and says what it tried. `goto <Type>` switches to another listed one of that type if its pick leaves the view. `x,y` is a map cell. `goto goal` needs a goal position in the snapshot. |
| `go <dir> [n]` | walk, move, head, step; a bare direction (`north 3`) | n cells (default 5) that way. Directions: n s e w ne nw se sw, north…, up/down/left/right, up-right…; fps: forward/back/left/right. |
| `explore [dir]` | wander, scout, search, roam | Frontier exploration of unvisited ground, biased toward dir. Runs until the time cap or nothing is left. |
| `follow <thing>` | | Stay near it (teammates, NPCs). |
| `fight [thing] [mode]` | attack, kill, engage, hit, slay, defeat, battle, strike, shoot, destroy | Approach, face, attack, react to telegraphs. No target: nearest hostiles. A plural (`wolves`, `all enemies`) fights until none is near. With a time given (`fight enemies for 25s`), reaching it is the plan: `✔ done: fought for 25s as ordered: 4 enemies defeated, 2 still on the field` (without one it still fails at 60 s). `fight enemies when they come` (also `as they arrive`, `incoming`; always in the defense profile) waits for the next enemy instead of failing on an empty field: with a time, it fights and waits until the time is up; without, it ends when a kill clears the field or after `play.fightWait` (20 s) with none. With no move control (`"move": false`, or the defense profile) it attacks from where it stands and never presses a move key. |
| `flee [from thing]` | retreat, escape, evade, run away, back off, get away | Move to the reachable spot farthest from hostiles; done when none is within 1.6 × alert. |
| `talk <who>` | talk to/with, speak to/with, chat, greet, ask | Walk up, face, press interact, wait for `dialogue`; retries closer, fails after 3 tries. When the dialogue names a `speaker` that isn't the target (by name or type), it says `X answered instead of Guard#4`, presses cancel, steps closer and tries again; without a cancel control, or after 2 wrong answers, it fails with that message and leaves the dialogue open. No target: nearest NPC. |
| `choose <n\|words>` | pick, select, answer, reply, say, option | Pick a dialogue option by number, ordinal (`first`), `last`, or words in it (`choose "get it back"`). Done when the dialogue changes, or (after half a second) when another field of the state changed and stayed changed: a toggle like a difficulty button answers `chose 3) "Hard": state changed (difficulty), dialogue unchanged`; a hint button that only opens a bubble answers `chose 6) "Hint": notice changed → "…", dialogue unchanged` (the game's `notice` changing counts even when it comes from `play.notice` or fades again within the half second; `pick` adds `notice changed → "…"` the same way); with no change at all it fails, only after the retry window below. **Pick lockouts**: a game that ignores picks for a moment after a dialogue opens (an anti-misclick delay) can say so with `dialogue.ready: false`; `choose` (and `pick`) then wait until it's `true`, at most 2 s, and press once (`… (waited 0.6s for the dialogue to accept picks)`). Without a `ready` field (or still not ready after 2 s), `choose` presses the option's key again every 0.25 s for up to 1 s while the same dialogue stays open and nothing changed (`… (pressed 3×: the game ignored the first)`); timed by game frames, the presses are ordinary recorded input. So `choose 2; fight enemies for 25s` works right after a dialogue stopped a fight, no `wait 1` first. With no dialogue options open and `state.choices` listed, it picks from those (see the turn profile). **Nothing open** (no dialogue, no choices): `choose` / `pick` is skipped with a note and a chain goes on (`↷ skipped choose 1: no dialogue open`), so `choose 1; fight enemies for 25s` works whether or not the commendation came; `choose 1 if open` (also `if any`, `if shown`, `if offered`) says it outright. A dialogue that **is** open without the asked option still fails and stops the chain. |
| `pickup [thing]` | pick up, get, grab, collect, take, loot, fetch | Walk onto the item; press interact if it's still there. No target: nearest item. Plural: collects them all nearby. |
| `use <control\|item>` | drink, quaff, eat, heal | Tap a control. `use potion` / `heal` / `drink` → the heal control. An unknown word becomes `interact <it>`. |
| `interact [thing]` | interact with, activate, open, unlock, inspect, read, examine | Walk up, face, press interact (no target: press it here). Reports a new `notice`, or a dialogue that opened. |
| `press <key\|control> [xN]` | tap, push, key | Raw taps (`press e x3`, `press enter twice`). A bare control name (`interact`, `heal`) also works. |
| `hold <key\|control> <s>` | | Hold for s seconds (default 1). |
| `block [s]` | guard | Hold block (default 0.8 s). |
| `dodge [dir]` | roll | Tap dodge while moving (default: away from the nearest hostile). |
| `wait [s]` | idle, pause, stay, rest | Let time pass (default 1 s); reflexes stay on. Turn profile: until your turn, new choices or a dialogue (at most s, or `play.turnWait`). `wait 5 quiet` (also `ignore`): only the big things wake it (death, low hp, a dialogue, the goal, an error, a scene change), not alerts, hits, items or kills, and it runs its full 5 s. |
| `wait for <thing>` | | Until it passes, moves away, or 8 s. |
| `scroll <down\|up> [n]` · `scroll top\|bottom` · `scroll to <n\|words>` | swipe (`swipe up` = scroll down) | Move a page that's taller than the screen (0.7.11; any profile, made for the turn profile's web pages). `scroll down 2` sends wheel input of 2 × `play.scroll.step` (200 px) over the middle of the screen; the answer says where the page is (`scrolled down 2 (400 px): page 0 → 400 of 1210 px`, or `nothing moved (already at the bottom …)`). `scroll to <choice>` brings one choice into the part of the screen no fixed bar covers: with `play.scroll.call` the game's own call (with the choice's id, recorded); else, on a game that answers `eval` (the JS adapter), the page is measured (a read-only eval, not recorded) and reached with wheel input over its scroller (`scrolled 431 px down: 1) "Save current look" is in view now, clear of the fixed bars`); else from the choice's `rect` against the screen. The wheel input is recorded, so a replay scrolls the same; the JS adapter scrolls the page (or the scrollable element under the pointer) the way a browser does, unless the page cancels the wheel. |
| `stop` | halt, freeze | Release everything. |
| `respawn` | revive, continue | Press confirm while dead, again every 1.5 s (a "press Enter" prompt often shows a second after the death), for up to 8 s. |
| `set <k> <v>` | | Standing policies: `set retreat 30`, `set heal 40`, `set guard on\|off`, `set reaction 0.3`. Applies at once, also while dead or at low hp (no reflex replaces it). |
| `combo <name>` | special; a bare combo name | A frame-exact input sequence from `play.combos` (left/right mirror when the foe is on the left). |
| `call <name> [args]` | | A game `call` (cheats, setup). Only with `--allow-calls` or `play.allowCalls`; recorded in the replay. The game's answer decides the result: `false`, `{ok: false}`, `{legal: false}`, `{error: "…"}` or a throw is `✖ failed` with the game's reason (`called buy(wall) → false: the game refused it`); no result (`null`/nothing) is `✔ done … → (no result)`; anything else (a string, a number, an object) is done and shown, cut at `play.resultChars` (800; `look --full` shows all). |
| platformer: `run <left\|right> [n] [to x]` · `jump [left\|right] [short\|long\|high]` · `stomp [thing]` | hop, leap; dash, sprint | Side-view locomotion (see Profiles). |
| fps: `look <dir\|thing\|up\|down>` · `reload` · `weapon <n\|name>` | look at, aim at, turn to, face; switch to, equip | Aim, reload, switch weapons. Outside fps, `look` turns to face. |

**Modifiers** (movement and fight orders): `for 6s` (time cap for this order; works on every order), `block` /
`dodge` / `backoff` / `aggressive` (fight mode; synonyms parry, shield, roll, evade, spacing, trade, rush…),
`retreat 30%` (flee below that hp), `kite 4` (keep 4 cells away while attacking), `careful` (wake on anything:
items appearing, notices, pickups, kills), `quiet` (also `ignore`: only the big things wake it, not alerts or hits), `using <x>`.

**Fight modes.** `block`: hold block facing the attacker through the strike, then keep attacking. `dodge`: dash away
and sideways just before the strike lands. `backoff`: step out of reach. `aggressive`: ignore windups. `hold` (fps;
also `stay`, `in place`): never chase, shoot whatever is in sight, switch to another visible enemy, done after 2.5 s
with nothing in sight. Default: `play.guardMode` if set, else `block` if a block control exists, else `dodge`, else
`backoff` (`aggressive` after `set guard off`). Fighting or stomping something already dead counts as done.

**Naming things.** As the observation lists them: a type (`Wolf`; a plural `wolves` means all of them), `Type#id`
(`Wolf#5`), `#5`, `wolf 5`, a name (`"Old Guard"`, `guard`), or a category with `nearest`: `nearest enemy`, `item`,
`npc`, `teammate`. Matching goes exact → singular → prefix → substring → small typos. Things seen earlier and now out
of view can still be targeted (`goto Gate` uses the last known position). Something already picked up or killed says
so instead of "not here".

**Chaining.** `;`, `then`, `and then`, `after that`, or newlines: `talk guard; choose 1; pickup potion`. `next`
chains only as `next,`, `. Next` or at the start of an order (`goto Inn, next, talk guard`), so `talk to the next guard`
and `fight next wolf` stay one order; a bare `next` piece is dropped. The chain stops at the first failure. Commas
never split otherwise (`12,5` is a cell).

**Screen gestures** (any profile; touch games, cameras). Coordinates are game pixels, 0,0 top-left: the same as the
rects and screen points of the observation (`state.ui`, choices' `rect`). They go to the game as touch input (finger 0,
and finger 1 for a pinch, one move per frame), recorded like any input so a replay plays the same fingers;
`play.gestures: "mouse"` sends clicks, a left-button drag and the wheel instead. A point off the screen is refused,
nothing sent. With no point, a pinch or a drag starts at the middle of `play.centre` (else of the screen: `play.size`,
else the adapter's size). Each answers what it did (`✔ done: dragged 275,487.5 → 175,487.5 in 0.4s`); take a shot to see what the
camera did.

| order | meaning |
|---|---|
| `tap x,y` · `tap x,y twice` | a tap (down, up `play.controls.tapFrames` later); `tap e` (a key name) is still `press e` |
| `hold x,y [s]` · `long press x,y` | a finger held there (0.8 s) |
| `drag x1,y1 -> x2,y2 [s]` (also `to`) | one finger from a to b (0.4 s), one move per frame |
| `drag left\|right\|up\|down [px\|%] [from x,y] [s]` | the finger moves that way (a quarter of the screen; from the middle unless `from`), so the view usually pans the other way |
| `swipe x1,y1 -> x2,y2` · `swipe left\|right` | a fast drag (0.15 s; half the screen). `swipe up\|down` is still `scroll` |
| `pinch out\|in [px\|%] [at x,y] [s]` | two fingers apart (`out`, zoom in) or together (`in`, zoom out) around a point (the middle): the gap changes by px (30% of the shorter side) |
| `zoom in\|out [at x,y]` | `pinch out` / `pinch in` |

The brief puts these on the tester's order card for the `turn` and `defense` profiles and whenever `play.gestures` is
set; `witness play orders` lists them.

**Errors** are one line plus a hint:
* parse errors (exit 2): `✖ "atack wolf": unknown order "atack" — did you mean "attack"?`
* in-game failures (exit 0): `✖ failed: no "Dragon" here — in view: Wolf#5, Coin#31, Gate#40`, `✖ failed: no
  dialogue is open — talk to someone first`, `✖ failed: goto Exit#13 — stuck at cell (26,8) heading S for 3.2s (no
  progress toward the target) — Gate#9 (locked) is right there: try "interact Gate#9"`.

## Observations

What every `do`, `look` and `start` prints: small enough for Haiku to read every turn. Distances and positions are in
**map cells**, directions are compass with **north = up on screen**, things are named exactly as orders accept them.

Arena, after `talk guard` then `choose 1`:

```
[t 0.6s] · hp 10/10 · potions 1 · gold 0 · deaths 0 · cell (3,6) facing N
goal: Get the key from the Alpha Wolf
✔ done: choose 1 — chose 1) "I'll get it back." → Old Guard: "Take this potion. Watch for the wolves' lunge: block it with K, then strike!" (0s)
near (dist in cells, compass dir):
  Guard#6      0.8 NE  npc  "Old Guard"
  Coin#4       5.3 NE  item
  Potion#11    5.6 S   item
  Coin#10      7.1 SE  item
farther: AlphaWolf×1, Wolf×3, Coin×2, Gate×1, Exit×1
dialogue — Old Guard: "Take this potion. Watch for the wolves' lunge: block it with K, then strike!"
  1) Thanks.    (choose 1)
map (@ you, # wall, . open, ? unknown; g=Guard c=Coin; N up; top-left cell (-6,2)):
  ??????#############
  ??????#......#c###.
  ??????#...g..#.##..
  ??????#..@...#.##.#
  ??????#...........#
events: 0.6 dialogue — Old Guard: "Take this potion…" [1) Thanks.] · 0.6 goal: Get the key from the Alpha Wolf · 0.6 potions 0→1
```

| line | content |
|---|---|
| header | `[t game-time]`, hp, stats (from `play.stats`, else up to 5 numeric player fields plus `score`/`lives`/`gold`…), player cell, facing (platformer: on ground / in the air; fps: pitch). A stat longer than 24 characters (40 for `score`) gets its own line(s) under the header (`powers: Gunship (2 charges, ready) / …`), wrapped at 100 characters and cut at 300 with `… (cut at 300 of 512 chars: look --full shows all)` |
| `your goal:` | the `--goal`, on the first observation only |
| `goal:` | the game's own `state.goal` |
| result | `✔ done` · `✖ failed` · `⚠ interrupted` (a wake event, named) · `⏱ time` (cap reached; the order was still running; also after 5 min of wall time on one order, `WITNESS_PLAY_DO_WALL` seconds, `play.orderWall`, `play start --order-wall S`: a game far under real time, e.g. software rendering, never keeps the tester waiting longer; there the order answers `⏩ running: wait 60 quiet is still running: 21s of game time done of 60.5 in 300 s of wall time (the game runs at 0.07× real time here); run NEXT to keep it going` and keeps its place: `play next` (or the same order again) carries it on, a new order replaces it; `play status` shows the pace (game seconds per real minute) so a budget can be picked the machine reaches; and the first reply after the game measured under 0.5× real time adds one `note: the game runs at 0.12× real time here`; `play do` prints a progress line each minute meanwhile) · `★ GOAL REACHED` · `■ session ended` (the session ended under the order: the wall cap, stuck dead; run END, the feedback still counts) · `✖ error: the game exited (code 3) at t=12.4s; last lines: …` / `the game is not responding since t=…`. A chain lists each finished order. A failure may add `hint:`. |
| `near` | up to 8 things within max(2.5 × alert, 12) cells, hostiles inside the alert range first: key, distance, direction, then hp, `WINDUP 0.2s`, a non-idle state (`chasing you`, `stagger`), `item` / `npc` / `teammate` / `enemy`, `locked` / `open`, the name; fps adds `in sight` / `no line of sight`; platformer adds `2 up` / `1 down` |
| `farther`, `out of view` | counts by type beyond that range; up to 4 remembered things with last known distance |
| `dialogue` | speaker, text and numbered options with the exact `choose` orders |
| `game says:` | the game's `notice` |
| `screen text:` | the game's own full readable text of the current screen (`state.screenText`, or `play.screenText`: a results panel, a rules page), on one line; not shown when it only repeats the dialogue or notice |
| `map` | a 19×9 window around you (fps 17×11; platformer: the map rows ahead): `#` wall (the game's map or learned by bumping), `.` open, `?` unknown, one letter per type (uppercase = hostile; a type on both sides gets two letters, marked enemy/ally in the legend). Shown only when walls are known. |
| `events` | the last 9 notable events since the previous observation: damage, hits, kills, pickups, dialogue, notices, stat changes, game logs, reflexes, bumps and stuck incidents. Game logs that say the same thing as an inferred event replace it, and a log line with the same words as a `notice` shown within 2 s (either first) is one event, not two. Regeneration is one line per observation (`regenerated +12 over 5s (hp 40→52)`), and so is damage over time with no attacker near (it never wakes the tester or stops an order); hp changes too small to print (0.02 a tick) are added up first. A thing flickering at the edge of the list is `gone` once, and the same text twice within half a second shows once. Ends with what the game played since the last observation, when it can tell ([Sounds](#sounds)): `sounds: deny, hit ×3`, `sounds: 2 played`, or `sounds: none` after an order. |

Other lines you'll see: `✔ done: fight wolves block — 3 enemies defeated (7.2s)`, `Wolf#6   3.1 E   hp 3/3  WINDUP
0.2s`, `★ GOAL REACHED: goto Exit#13 — the game reports a win (1.3s)`, `YOU ARE DEAD — game says: "…"`. The first
observation also prints the controls and the order card. Dialogue, notice and menu text show up to 600 characters,
screen text up to 1200 (`play.textCap`); a longer one ends `…" (cut, 412 more chars; look --full)`, and `look --full`
shows it whole. `--json` returns the same content as data (`{t, frame,
player, stats, near[], farther, remembered[], dialogue, goal, notice, screenText, dead, won, result, events[], sounds, map}`, always uncut).

### Sounds

A tester can't hear. When the game tells what it played, the observation after an order ends its events line with it,
so "pressing 3 did nothing" becomes "pressing 3 played deny":

* **Named** (best): the game names its sounds, any of:
  * `witness.sound("deny")` (the JS adapter; a `{"event": "sound", "name": "deny"}` line for other adapters,
    [PROTOCOL.md](PROTOCOL.md) §3), the same call `witness listen` uses;
  * `state.sounds` in the snapshot: an array of the names played since the last snapshot (clear it when a snapshot is
    taken, or keep it: an unchanged list isn't heard again, and a list that only grows counts its new tail), or a
    rolling list with a counter, `state.sounds = ["deny", "hit"]` plus `state.soundCount: 42` (or
    `sounds: {count: 42, recent: [...]}`): the last `count − previous count` entries are the new ones;
  * a log line `sound: deny` (or `witness.log("sound", "deny")`, `[sound] deny`): taken out of the game-log events.

  Shown as `sounds: deny, hit ×3` (up to 8 names).
* **Counted**: with no names, the JS adapter counts the WebAudio sources the page started (`perf.audio_started`, also
  in play sessions, which capture no audio): `sounds: 2 played`, so the tester knows something answered.
* After an order on a game that can tell (names seen, or the counter), nothing played reads `sounds: none`.

### Interrupted is not crashed

The daemon watches the clocks (a 2 s timer; a tick more than 20 s late, or a wall clock that jumped past the monotonic
one, is the machine sleeping: a closed laptop). When the game's connection drops after a sleep (within 3 minutes of
waking), the session ends **interrupted**: `session interrupted (the machine slept or the browser was closed) at
t=110.2s: the machine slept for ~600s, then the game's connection dropped; not a game crash` (report headline
`SESSION INTERRUPTED`, outcome `interrupted`, a `sleep` line in the timeline). A browser page that goes away with no
game error is `browser closed` (`the browser closed (or the page went away) at t=… with no game error`), a native game
that exits with code 0 and no error is `exited`. A real crash stays **CRASHED**: a game error in the last 5 seconds,
an error / exception / fatal line or a stack frame in the last output (harmless warnings such as `BiquadFilter … will be
clamped` don't count), or a nonzero exit code with no sleep before it.

## Batch runs (`witness play batch`)

The Agent tool is the normal way to spawn testers, but only a main session has it: a workflow subagent (an engineer
agent inside a workflow) can't spawn subagents. `witness play batch` launches the testers itself, as headless Claude
Code processes. **Run it in the background** (Bash `run_in_background`, or `&` and read its output later): a batch takes
many minutes, far past the 120 s an agent's Bash tool waits for a command.

```bash
witness play batch --goals goals.txt --minutes 3 --wall-minutes 15   # one tester per goal: 3 GAME minutes, hard stop after 15 real ones
witness play batch --goals goals.txt --game-hours 4 --wall-minutes 30   # an RPG with play.clock: 4 in-game hours each
witness play batch --goals goals.json --parallel 1             # [{"goal": "…", "persona": "explorer", "scene": "cave", "params": {…}, "minutes": 2}, …]
```

* **Goals:** a text file with one goal per line (`#` comments), or a JSON list of strings or
  `{goal, persona, scene, params, seed, minutes, until, gameHours, wallMinutes, model, live, name}`. Command-line
  `--persona`, `--scene`, `--params`, `--seed`, `--minutes`, `--until`, `--game-hours`, `--wall-minutes` and `--live`
  are the defaults for every goal.
* **Speed (browser games):** a Chromium playtest renders on the machine's GPU by default when `launch.gpu` is unset
  (`"gpu": false` or `WITNESS_GPU=0` keeps SwiftShader; `--gpu` / `launch.gpu: true` does the same for tests and shots): The Fort, which crawled at 0.35-0.5× real time, ran about 3× faster (WebGL and 2D
  canvases both draw on the GPU then; on software the JS adapter keeps 2D canvases on the CPU for pixel-stable shots).
  When a game still runs well under real time, report.json `pace.time` (a line in report.md) says where the wall time
  went: the game's own code (its update and draw), the browser drawing its frames (rasterising and compositing
  what the game drew between frames: on the GPU usually the larger part of a canvas game's draw cost), the Witness
  adapter, step round trips, observing. `play start` prints the renderer line (or why GPU rendering
  wasn't used) as the session starts. The renderer is in the report (`gpu` in report.json, a line in report.md) and the replay header; a replay compares state, not
  pixels, so it still checks on software and says when the rendering differs. While the owner has a game open the
  session renders in software anyway (`WITNESS_GPU_WHILE_GAMING=1` overrides; only `WITNESS_GAMING_PROBE=0` turns the
  check off). `play start --gpu` works the same.
* **Units:** `--minutes` is the tester's budget in GAME time (the `[t …s]` in the header; turn-based game time only
  passes during orders, so it can take several times as long in real time). `--wall-minutes` is a hard real-time stop:
  it goes into the tester's start line (the session ends itself, outcome `timeout`) and sets the tester's timeout to
  wall + 3 minutes. `--timeout` (wall minutes) overrides that. Without `--wall-minutes` every session still gets one that
  fits its budget: max(20, 4 × minutes) (`--minutes 240` → 960), or 30 with `--until` / `--game-hours`; `play brief`
  adds the same to its start line when it's over the daemon's default 20.
* **Each tester** gets the brief `play brief` would print (session names `b<MMDDhhmm>-1`, `-2` …) and runs as
  `claude -p --model sonnet --effort low --tools Bash,Read --allowedTools "Bash(node \"…/witness.js\" play do:*)" …
  --add-dir <registry> --permission-mode dontAsk --setting-sources project,local --strict-mcp-config
  --no-session-persistence --output-format json`, with the brief on stdin, in an empty scratch folder. Bash is limited
  to the witness commands and the session's short command; anything else is denied without a prompt. Read lets it open
  screenshots. It uses the user's Claude Code login: `ANTHROPIC_API_KEY` is removed from its environment. The allowed
  play commands are only `start`, `do`, `look`, `next`, `shot`, `note`, `end`, `status` and `orders` (plus the short
  command). The tester runs with `WITNESS_PLAY_TESTER=1`, under which `play batch`, `play clean`, `start --force`,
  `end`/`stop --all` and a `-s`/`--session`/`--name` other than its own session are refused.
* **`--cmd`** (and `--config`) carry into every brief's start line and into report.md's replay commands; with `--cmd`,
  a `--config <folder>` is the project root (a tester runs from an empty scratch folder).
* **One command per order, by its full path.** The brief's order command is the session's short command by its
  absolute path (`C:/Users/me/AppData/Local/Temp/witness-play/b10191200-1 "goto Inn"`, quoted when the path has
  spaces): no `cd`. In dontAsk mode Claude Code denies a `cd` outside the tester's working folder even when
  `Bash(cd:*)` is allowed, so 0.7.1's `cd <registry>` then `./name` left a tester with 0 orders. The allowed rules
  cover the long `node "…/witness.js" play …` form, the short command bare and quoted (also in Git Bash's `/c/…`
  form on Windows), and `./name`; `--add-dir` makes a `cd` to the registry legal too. Checked with real `claude -p` runs: every brief command is allowed, other
  commands (`ls /`) are denied.
* **Blocked testers:** a tester that ends with 0 orders and a permission denial (claude's `permission_denials`, or
  its reply saying so) is reported as `blocked: permission denied (<the command>)`, its empty session folder is
  removed, and it is run once more with a note naming the exact allowed form. Blocked again: the outcome stays
  `blocked: …` in the summary and the batch file.
* **Denials after playing:** a tester that played can still have commands denied (Claude Code treats a backtick in
  note or feedback text as command substitution, so the brief asks for that text in single quotes, with no backticks or
  `$`). The tester's line and its batch-file section then say `· N commands denied (<first>)` and list them, plus
  `END was denied (no feedback recorded)` when the END itself was (the batch then stopped the session).
* **At most 2 at once** (`--parallel 1` or `2`; each tester is a claude process plus a game and a daemon), never more
  than the machine-wide game budget (`WITNESS_MAX_PROCS`, or `WITNESS_MAX_PROCS_GAMING` while a game is open: the start
  line then says "a game is open (Hades.exe): at most 2 at a time"), and **one at a time for a web game** (each session is a
  headless browser).
* **One batch machine-wide.** A lock (`<registry>/locks/batch.json`) refuses a second batch while one runs; a lock
  whose batch died (its pid gone, from before a reboot, or untouched for 2 minutes) is taken over, and
  `play list --clean` removes it. While a batch runs, `play start` doesn't prune old playtests; the batch prunes once
  at the end, and its own reports always stay (they count toward `retention.playtests.keep`).
* **Nothing is left running:** each tester has a wall-clock timeout (`--timeout` minutes, default
  above); its session is stopped when it exits (the report is written either way); Ctrl-C kills
  every tester (the whole process tree) and stops its session.
* **Output:** a line per tester as it finishes, then a summary: outcome, game time, orders, kills, deaths, stuck
  incidents, notes, fun, and each report path. The same goes to `witness/playtests/batch-<MMDDhhmm>.md` (`--out DIR`
  changes the folder) with the testers' feedback, notes and final replies. `--dry-run` prints each tester's claude
  command and its whole brief (the exact prompt it would get) without running anything. `WITNESS_CLAUDE=<path>` runs another program instead of `claude` (a `.js`/`.mjs` file runs
  with node; the tests use a fake tester that runs the brief's own commands through `sh`).

## Playing until a game time (`--until`, `--game-hours`)

For games with their own clock (an RPG's day: "play 4-5 in-game hours"), a budget in game seconds is the wrong
unit. `play start`, `play brief` and `play batch` take:

* `--until "<expr>"`: any Witness expression over the snapshot (`state.hour >= 18`, `state.day*24 + state.hour >= 30`,
  `state.quest == 'done'`). Checked after every step.
* `--game-hours N`: needs `"play": {"clock": "<expr>"}` in witness.json (or `--clock "<expr>"`), an expression giving
  in-game hours, e.g. `"state.day*24 + state.hour + state.minute/60"`. The session plays until the clock has advanced
  N hours from its first reading.

**The clock must keep increasing: include the day.** `state.hour + state.minute/60` wraps at midnight, so 22:00 plus
4 hours (26) is never reached. A wrap from the evening to the morning is counted as the next day (+24h), and any other
jump backwards is warned about in the `⏲` line and report.json `until.warning`: `⚠ play.clock went backwards (0.3h →
0h): include the day so it keeps increasing, e.g. state.day*24 + state.hour`. The same goes for `--until`: started at
20:00, `state.hour >= 18` is already true, and the error suggests `--until "state.day*24 + state.hour >= <hours>"`.

**A clock that can't be read yet** (a title screen or menu without `day`/`hour`) doesn't stop a session: with only
`play.clock` set, the `⏲` line appears once the clock can be read; with `--game-hours` the line says `game clock not
readable yet (…)` and the hours count from the first reading.

A bad `--until` expression (a missing path), `--game-hours` without a clock, or a condition already true at the start
fails the start before any play. While it runs, a line under the header shows the clock and what is left:
`⏲ clock 33h (+1h30m since the start) · 3h of in-game time to go (until clock 37.5h)` (or `playing until: <expr> (not
yet)`). The moment it is reached the running order stops with `★ UNTIL REACHED: the game clock reached 37.5h (4h30m
of in-game time): the playtest is over, run END now with your feedback`; later orders are refused without stepping
(live mode pauses the game), the tester ENDs, and the outcome is `until reached`. If nobody ENDs within 3 minutes the
session ends itself with the same outcome. report.json `until{until, gameHours, clock, clockStart, clockEnd, target,
reached, at{t, frame, why, clock}}`; report.md says `Played until: … · reached at <t>`.

## Live mode and watching

**Recommendation: keep the default (turn-based, headless) for testing.** Measured on a 4v4 shooter with Sonnet 5.5 at
low effort: turn-based gave 24–25 kills and 5–6 deaths whether watched or headless (headless took 1 min 10 s instead of
3 min 55 s), while live mode gave 23 kills and 14 deaths, because the tester's ~1.3 s decision lag lands in the fight.
For a person watching, **`--watch --turns`** shows the window, plays each order at real speed and waits for the tester
in between; `--watch` alone is live.

By default a session is **turn-based**: game time passes only inside `do`, and the game is frozen while the tester
thinks. That's ideal for puzzles and RPG dialogue, and it gives the slowest model all the time it wants. In a shooter
it feels stop-start: in four watched 4v4 runs the game sat frozen for 30–40% of the wall time, about one freeze per
order.

**`play start --live`** makes the daemon own one stepping loop paced to real time (`--speed 2` runs at twice real
time). The game never pauses between orders:

* The current order keeps running while the tester thinks. When it's done, a per-profile **standing behaviour** takes
  over: fps holds position and shoots enemies in sight (and reloads); topdown guards and fights back at enemies in
  reach; platformer stands with the platform guard (it doesn't walk into anything).
* A new `do` **replaces the plan immediately**, then answers at the first of: the order chain finishing or failing,
  an important event (death, low hp, goal, scene change, dialogue, a game error), or the **check-in horizon**
  (`--horizon`, default 4 s game time; `do … --for S` per order). Play goes on after it answers. A result that came
  back at the horizon says `⏩ running: … is still running`, and every live observation says
  `your order (still running): …` or `no order running: standing by …`. Sending the same order again while it's
  still running doesn't restart it: it carries on, and the `do` just waits like `next`.
* `play next` (= `look --wait`) keeps the plan and answers at the next important moment or the horizon. `look`,
  `shot` and `note` work any time; all game access goes through one lock, so a screenshot is taken between two ticks.
* An order that finishes while nobody is waiting is reported in the next observation's events
  (`✔ your order "goto Exit" finished: arrived at Exit`).
* Orders given or running while dead wait for the respawn (up to 12 s) instead of failing.
* **Auto-pause:** with no command for `--pause-after` seconds (15) the game pauses (`[t 41.2s · PAUSED: no orders
  for 15s]`); the next `do` resumes it. `look`/`next`/`shot` don't resume a paused game.
* The observation header says `· LIVE` or `· PAUSED: …`. Replays stay frame-exact: every frame the loop steps is
  recorded exactly as in turn-based mode, and `end` stops the loop before the final snapshot.

**`play start --watch`** implies `--live` and launches the game with `WITNESS_WATCH=1`, so a game that follows the
watch convention ([PROTOCOL.md](PROTOCOL.md) §9) shows its window and presents frames while it plays. The daemon steps
in 1–2 frame chunks so the window stays smooth. Use `--watch` only when a person is actually watching: it opens a
visible window, and only one GL game should run at a time.

**Choosing.** Turn-based for puzzles, menus, dialogue-heavy RPGs and very slow testers. Live for shooters, action
and anything where freezing after every order distorts the feel; tell the tester with `play brief --live` (the
brief's live variant asks it to decide quickly, prefer longer orders and use `play next`). Sonnet at low effort is
the recommended live tester (about 1.4 s think time per command); Haiku is faster but plays shallowly.

**Pace stats.** Both modes record `pace` in report.json and a summary line in report.md: mode, orders, orders per
game minute, orders stopped early, and how often and how long the game sat frozen (turn-based: between orders; live:
while auto-paused).

| config (`play.live`) | default | meaning |
|---|---|---|
| `horizon` | 4 | game seconds before a live `do` / `next` checks in |
| `pauseAfter` | 15 | wall seconds without a command before the game pauses |
| `speed` | 1 | pace: game seconds per wall second |

## The reflex layer

Each tick the daemon reads a snapshot, updates the world model and the nav grid, runs the reflexes, lets the current
order's behaviour choose controls, and turns those into protocol input events. A tick is `play.tick` frames (3), or
`play.combatTick` (1) when a hostile is within max(4, 3 × attack reach) cells or a platformer jump is in flight.

### When a `do` returns (wake rules)

A `do` returns when its chain is done or failed, at the time cap, or on a **wake event**:

| when | wakes on |
|---|---|
| always | death, goal reached (`won`), a game error log, a scene change, low hp (first drop below 35% or the retreat level; re-armed after healing above 45%). A scene change the order caused on purpose doesn't wake: a goto that was next to its goal (or by a door leading to it) is done, and any walking order whose target is still listed in the new scene carries on. |
| dialogue | a dialogue opens or changes, unless the order is talk / interact / choose / press / use. The line says what to do: `stopped fight: a dialogue opened (choose 1-3, then give your orders again; 2 queued orders not run) — Command: "…" [1) … 2) … 3) …]`. A perk pick every few waves stops a chain of fight orders this way on purpose; choose, then send the rest again |
| outside fights | being hurt by a hit (a small loss, ≤ 8% of max hp (0.5 when there's no max), with nobody near and no enemy in view attacking, is damage over time when no enemy is in view at all or another such loss came within 2.5 s: poison, burning; it goes in the timeline only, and autofight doesn't answer it); a hostile entering the alert range (`play.alert`, 6 cells), unless it's the order's own target. `flee` ignores both. In the platformer profile, an approaching enemy doesn't wake run / goto / go / explore / pickup / jump (the runner jumps or stomps on its own). With **autofight** on (below), neither wakes a movement order (goto, go, explore, follow, pickup, talk) or anything in live mode: the reflex layer deals with it and reports it as an event. |
| `careful` | also items or NPCs appearing, notices, pickups, kills |
| `quiet` | never alerts, hits, items appearing, notices, pickups or kills (the "always" row and dialogues still wake) |
| `play.alerts` | alerts wake only when `true` (default; `"events"` in the defense profile lists them in the events line without waking; `false` or `play.alert: 0` makes none). The defense profile isn't woken by the base being hit either (low hp still wakes). |

**Time cap** (game seconds): `--for S` if given. Otherwise, if every order is open-ended (explore, wait, follow,
run, wait for, hold, block) or has its own `for`: the largest `for` (default 6) + 0.5 s. Otherwise max(25, largest
`for` + 1). Behaviours also give up on their own: goto 30 s, fight 60 s, flee 6 s, talk 30 s, pickup 40 s,
wait for 8 s. A timed `wait N` in the defense profile, and any `wait N quiet`, counts as N (not 6) in that cap.

A movement or fight order fails at once if a dialogue is open ("choose an option or press cancel first"), and any
order except taps/waits fails if you're dead.

### Guard, heal, retreat

* **Guard** (on by default, `set guard off`, `play.guard: false`): during goto, explore, follow, talk, pickup, wait
  and fight, when a hostile within 1.9 × attack reach has been winding up for at least the **reaction delay**, the
  reflex layer defends: block (held, facing the attacker, until the strike has passed), else dodge (just before the
  strike lands), else back off. Outside a fight the mode is always the best available control; inside, the fight's
  mode. The delay is `play.reaction` (0.25 s) unless a persona sets it: newbie 0.35, explorer 0.28, breaker 0.28,
  fighter 0.22, speedrunner 0.2. `set reaction S` changes it mid-session. A persona doesn't override an explicit
  `play.reaction`.
* **Heal** (`set heal 40`, `play.heal`): below that hp %, tap the heal control, at most every 1.2 s.
* **Retreat** (`set retreat 30`, `play.retreat`, or `retreat 30%` on a fight): below that hp % with a hostile in
  alert range, switch to `flee`.
* **Not while dead.** Heal, retreat, guard and autofight are off while `dead`: `respawn`, `wait`, `press` and `set` run
  normally over the body (before 0.7.2 a retreat swapped every order for a Flee that can't run while dead).

The report's telegraph stats ("9 windups: 7 avoided, 2 hit") show whether windups are readable at human reaction
speed.

### Autofight

On by default for topdown and fps, off for platformers (`set autofight on|off`, `play.autofight`). An enemy met
during goto / explore / follow / go / pickup / talk doesn't end the order:

* **topdown**: an enemy that just hurt you, or a close aggressive one (winding up, chasing, aggro), is fought on the
  spot (`autofight Wolf#5`, with the guard), at most `play.autofightLeash` (6) cells from where it started; then the
  order resumes. Events: `Wolf#5 came at you: fighting it, then back to goto Exit` … `Wolf#5 defeated; back to
  goto Exit`. Dying during an autofight fails the order as usual.
* **fps**: the move goes on while the aim tracks the nearest visible enemy on the same floor and fires when on target
  (`shooting at Soldier#7 "Red 4" on the move …; explore n continues`).
* The fight is the reflex layer's business: it's an event, not the order's result.

Only death, low hp, the goal, a scene change, dialogue and game errors still wake the tester. With autofight off,
being hurt or an enemy coming close interrupts movement orders as before.

`fight` itself was tightened for fps: it won't chase a target on another floor (vertical gap over
`play.fps.floorHeight`, 2.2), gives up a target out of sight for 4 s, and respects the leash when the target is behind
walls. If another enemy is visible it switches to that one instead of ending the order.

### Navigation, stuck detection and recovery

* **Pathing:** A* over the nav grid (8-connected, no corner cutting). Unknown cells are assumed free and the path is
  replanned as walls are learned. Steering heads for the farthest path cell the body fits through in a straight line.
  The search area grows when the way round is longer than the first box allows.
* **Cells to keep off.** Doors, stairs and exits (the map's door/avoid characters, or things with `avoid: true`,
  `door: true` or a type like Door, Stairs, Exit, Portal; see [Snapshot conventions](#snapshot-conventions)) cost 12
  extra steps each, so paths go round buildings instead of through them, and steering never cuts across one. A path
  crosses one only when it's the goal itself, a door whose `leadsTo` names the target, or a door of the building the
  goto is for (`goto Inn`: doors within 4 cells of a thing typed or named like a building). With no other way, the
  path still goes through: it's a cost, not a wall.
* **Map windows.** When `state.map` is a window that follows the player (its origin moves, or `map.window: true`, or
  `play.mapWindow: true`), the windows are merged into one grid as they move, and everything outside the ground seen
  so far is unknown (passable at a small extra cost), not the edge of the world. With a whole-level map, plans stay
  inside it unless the goal lies outside.
* **Dead ends.** When a plan can only get partway (the known map has no way through) and the player reaches the end of
  that partial path, or a goto gives up stuck, the spot is recorded as a dead end. Later plans pay extra near it, so the
  planner tries another way instead of walking back to the same place.
* **The game's map vs learned walls.** With `state.map`, walls are known up front and the map is always right: a
  learned wall on a cell the map says is open is dropped. Without a map (or with `--no-map`), walls are **learned**
  from failed movement and stay for the session. A learned wall is removed when the player stands in that cell. A cell
  the player stood in before, or one with a creature in it, is only blocked for a few seconds (a moving blocker, not a
  wall).
* **Blocked:** over a ~0.36 s window, moving one way but making less than 25% of the expected progress (speed ×
  window; speed is measured on the fly, or `play.speed`). Then the **recovery ladder**: a newly learned wall just
  triggers a replan (twice); after that it cycles re-centre on the cell (0.35 s) → sidestep to a free side (0.28 s) →
  re-centre → back off (0.3 s).
* **Stuck:** no progress for 3.2 s (goto, talk, pickup), 4 s (fight approach, follow), 2 s (flee). Progress is getting
  closer to the target, shortening the planned path, or stepping onto a cell this order hasn't stood on yet (going round
  a long wall leads away from the target for a while). Being stuck fails the order with the position, heading and
  duration. If a door-like thing is right there, the message says so
  (`Gate#9 (locked) is right there: try "interact Gate#9"`). `explore` doesn't fail: it abandons that frontier after
  2.5 s and picks another.
* **Incidents** (several blocks, ≥ 0.8 s, or unresolved) go to the report with cell, heading, duration and how they
  were resolved; unresolved ones get a screenshot.

### Doors and exits

A `goto` to a door-like thing (type Door / Exit / Stairs / Portal / Hatch …, or with `leadsTo` or `enter`), a map
door cell, or the door of a building target finishes when the scene changes. Many games change it as soon as you step
on the tile. Some want more: Embervale leaves a dungeon when you stand on the Exit tile and push **south** into the
wall behind it (south input > 0.3, having stepped off the tile since arriving); E does nothing. When the goto arrives
and nothing happens within 0.3 s on the tile, it:

1. steps onto the door's cell (a goto stops within 1 cell of a thing, or next to it from the side),
2. holds the move toward the entity's `enter` for up to 0.6 s: `"s"`, `"ne"` … or a vector in the plane (state
   coordinates; a 3D vector is projected onto the ground plane). Without `enter`, it pushes from the door's open side
   into each solid side in turn, 0.6 s each (a corner exit has two walls; the way it was walking goes first), else on
   in the direction it came. A push that walks it off the tile steps back on before the next one,
3. presses the interact key,

and reports what it tried: `entered Exit#70 (pushed W for 0.6s, pushed S) (the scene changed to overworld)`, or
`arrived at Exit#70 — standing on Exit#70 at (1,2): pushed W for 0.6s, pushed S for 0.6s, pressed e: the scene didn't
change`. A door drawn in a wall cell (it can't be stood on) is pushed into from the open cell beside it: `arrived at
Door#71 — next to Door#71 at (4,3): pushed S for 0.6s, pressed e: the scene didn't change`. Set `enter` on doors that
need a push; it costs one field. In the platformer profile a goto just arrives (no push, no key): use `press up` or
`interact` there.

```json
{ "id": 70, "type": "Exit", "leadsTo": "Overworld", "pos": [5.5, 4.5], "enter": "s" }
```

## Profiles

`play.profile`: `topdown` (default), `platformer`, `fps`, `turn` (also written `card`, `menu`, `board`, `turn-based`),
`defense` (also `static`, `tower`, `tower-defense`, `stationary`).

| profile | movement | needs from the snapshot | needs from the controls |
|---|---|---|---|
| `topdown` | 8-way keys (or a stick) toward the next path cell. Facing: taps a move key toward the target when the player's `facing` says it's turned away (unknown facing is assumed right). | `player.pos`; `facing` helps attacks land; `hp` for heal/retreat/low-hp | `move`, plus attack / block / dodge / interact / heal as the game has them |
| `platformer` | left/right with `run` held for distance. Jumps planned from the tile map: a wall at body height (held longer for taller walls), a gap or hazard (running jump), an enemy ahead (jump onto it if stompable, else over it), using time-to-contact from both speeds so fast things (a kicked shell coming back) are jumped in time. **Packs**: with another enemy just behind the first, it stops, lets the first walk in and stomps it from a standstill (timed by the measured air time), so the bounce doesn't land in the second one. **In the air** a landing planner tries each input (toward, none, away), simulates the fall with the measured gravity and every enemy's measured speed, and picks the safest: landing on a head is good, a side hit, a pit or sliding into an enemy after touchdown is not. While an order stands still (wait, press, look), an enemy about to touch you gets jumped on (or away from). Star power (`star`/`invincible` on the player) ignores all this. An enemy marked `stompable: false` close ahead stops the run and fails the order with a suggestion ("wait for X until it hides"), unless its `state` says it's harmless right now (`hidden`, `retracted`, `sleeping`, `inactive`…); `wait for X` ends when it goes harmless. Stuck: high jump, then back up for a run-up. Speeds, gravity and friction are measured from positions, so the game's units don't matter. | `player.pos`, `onGround` (or `grounded`), `size` (and entity `size`, which makes the landing planner exact); `state.map` rows with `#` solid, `=` one-way, `^`/`~` hazards (rows below the map count as a pit) | `move` (left/right/down), `jump`, `run`; `attack` only for `fight X ranged` / `using` |
| `fps` | WASD relative to the look direction; turning and aiming with mouse deltas. Mouse sensitivity and sign are auto-calibrated on first use (or `play.fps.sens`). `fight` aims at centre mass, fires while the aim error is under the target's angular size, strafes on a rhythm, reloads at 0 ammo, and chases to `fps.range` cells (`fight X hold` never chases). In team games (`team` on the player) damage and kills are only credited to you while you were firing, since teammates shoot too. `respawn` waits up to 8 s for games that respawn on a timer. | `player.pos` (3D), `look` [x,y,z] or `yaw`/`pitch` (`play.fps.degrees`, `yawSign`), `ammo`, `team`; entity `los` / `visible`, `team`, `dead` | `move` (wasd by default), attack (default `mouse:left`, held), `reload` (`r`), `weapons` (`1`–`4`) |

### The `turn` profile (turn-based, card, board and menu games)

For games with nothing to walk: a card game, a board game, a game that is all menus. There is no map, no distances and
no movement: the observation is the game's own fields and the choices it offers, and the orders are `pick` and `wait`.

```json
"play": { "profile": "turn", "pick": {"call": "choose"}, "show": ["score", "phase", "hand", "trick"] }
```

* **Choices**: `state.choices = [{label, id}]` (plain strings work too; also read: `text`/`name`/`title` for the
  label, `value` for the id, `legal: false` / `enabled: false` / `disabled: true` for a move the game won't take now,
  `selected: true`, a `key` that picks it, a `rect: [x, y, w, h]` or `pos: [x, y]` in screen pixels to click). Without
  `state.choices`: `state.tappables`, `state.moves`, `state.legalMoves`, `state.actions`, or the `play.choices`
  expression. Duplicate labels get ` #2`. The observation numbers them, marks `(selected)` and `(not allowed)`, and
  shows up to 24 (the rest can be picked by words).
* **`pick <n|words>`** (also `choose`, `select`): by number, `last`, `first`…, or by words from the label ("pick jack
  spades", "pick menu"; a legal move wins a tie). It reaches the game the way `play.pick` says: `{"call": "<game
  function>"}` calls it with the choice's id (`"args": ["index"]`, `["label"]`, `["number"]` or `["choice"]` send
  something else; it's a recorded call, allowed without `--allow-calls` since the developer configured it), `"click"`
  clicks the choice's rect, `"keys"` presses its number key (or `play.controls.choose`). Default (`"auto"`): the
  choice's own `key`, else a configured call, else a click when it has a rect, else its number key (1–9). The pick is
  done when the game answers: a dialogue opens or changes, the scene changes, the turn passes, the choices change, or
  any other field changes and stays changed; a call answered with `false`, `{ok: false}` or `{error}` fails with the
  game's reason ("the game refused it ("not your turn")"); a call answered otherwise with nothing visible changing is
  done after 0.5 s ("the game accepted it"); nothing at all after 1 s fails. When a dialogue with options is open,
  `pick` chooses in it (as `choose` does in any profile); in any profile, `choose` picks from `state.choices` when no
  dialogue with options is open.
* **Covered or off-screen choices** (0.7.11): a pick a finger couldn't make isn't sent blindly. A call answered like
  `witness.dom.tap`'s `"blocked by #tab-looks"` (or `{error: "… covered by …"}`, `"off screen"`), a `click` pick
  whose rect lies outside the screen, and a `click` that changed nothing on a page that can be measured all fail
  with the reason and the fix: `couldn't pick 4) "Save current look" (the tap was refused: called tap(save) →
  "blocked by #tab-looks"): covered by the fixed bar at the bottom (#tabs): scroll down 1 (or "scroll to save
  current look"), then pick again` (the step count is the least scrolling that clears the bar; a page that can't
  scroll that far says so: a layout bug a player would hit too).
* **`wait`**: until it's your turn (`state.yourTurn` turns true; also `your_turn`, `myTurn`, `isYourTurn`,
  `playerTurn`, or the `play.yourTurn` expression), a dialogue opens or changes, the scene changes, the game ends, or
  the choices change while it is your turn (the others' moves showing up while it isn't don't end it). A bare `wait`
  waits up to `play.turnWait` (30 s) and answers at once when it's already your turn; `wait 10` waits at most 10 s.
  `pick 2; wait` is the natural loop.
* **The observation**: a header from the game's own fields (`play.show`: state fields or `{label, expr}`; without it,
  up to 10 top-level fields that read like game state, score and phase first), `YOUR TURN` / `not your turn`, longer
  fields (a hand, a trick) on their own lines, the choices, dialogue, `game says:`, events. No cell, no near list, no
  map, no movement controls. `--json`: `{t, frame, profile: "turn", scene, yourTurn, fields, choices[{n, label, id,
  legal, selected}], dialogue, goal, notice, dead, over, won, result, events[]}`. Changes of the short fields are events ("score you 1 → 2").
* A scene change doesn't wake the tester (the pick or wait that caused it reports it) and doesn't say "map knowledge
  reset". `state.gameOver` is a finished match (`GAME OVER`), not a death: the stuck-dead watch only reads `state.dead`.
  Movement and combat orders (goto, fight, talk, explore…) are refused with the turn order card. No coverage map.
* `witness play check` uses the turn checklist (choices with label and id, legal moves marked, whose turn, score,
  scene or phase, hand, dialogue, outcome), and `witness play suggest` proposes `"profile": "turn"` (with `show`)
  when the snapshot has choices or `yourTurn` and no player position.

* **Picking by words**: an exact label (also without a trailing ` [id]`, or the id itself) beats the words as whole
  words, which beat a substring: `pick Rooms` takes `Rooms [build_tab_rooms]` over `room: Restrooms`. Otherwise every
  word of the order has to be in the label (a word of 3+ letters may be part of one): `pick Supply Room` never takes
  `map: Exam Room 2`, and `pick item_shelving` never takes `item_bed`. A pick that matches nothing sends nothing and
  names the closest choices. A one- or two-letter order (`pick B`) matches only a whole word of a label, or an id
  exactly, never part of one (`btn_status`).
* **Moving choices**: a click / tap pick whose choice is moving (a sheet sliding up from below the screen right after
  it opened) follows it, the same choice by id, and taps once it holds still on the screen (at most 1 s). One that is
  off screen and not moving fails after a quarter of a second, with where its centre is.
* **Clipped choices**: a choice with `clipped: true`, `visible: false` or `hidden: true` (drawn inside a scrolling list,
  outside what shows) is listed as `(clipped: scroll to it first)`; a click `pick` refuses it (nothing sent), and
  `scroll to` wheels (or, with `play.pointer "touch"`, drags) over its list until it isn't clipped, from the nearest
  shown row of that list (a choice about as wide as it, at about its x: not a header button above the list). For a
  game that can't say where its page is, `scroll up|down` compares the choices before and after: when none moved it
  fails and says where the drag started (`in <a button outside the list>` is the usual cause).
* **Touch lists** (`play.pointer: "touch"`): a click `pick` is a finger tap, and every scroll (`scroll down [n]`, `in <choice>`,
  `scroll to <choice>`) is a finger drag from the same point (scrolling down drags up), still for 3 frames before it lifts
  so the list doesn't fling. For games that read touch events only (Godot `InputEventScreenTouch` with mouse emulation off):
  a mouse click there does nothing, and a `pick` that changed nothing else can still read "done" in a game whose state
  changes all the time.
* **Where the wheel goes**: `scroll down [n] in <choice>` (its centre) or `at x,y`; with no place given and a clipped
  choice listed, over that choice's list; else the page middle (DOM pages) or the pointer. A 3D view under a sheet no
  longer takes the scroll meant for the sheet. `drag` inside a list is the other way to scroll it.
* **Waits in a game that never stops**: `wait 60 quiet` runs its 60 s unless a dialogue opens, the scene changes or the
  game ends (choices changing and `yourTurn` don't end it); `play.waitWakes` sets this for every wait. The brief tells
  testers to keep one wait or order to about 60 s of game time (a longer one can outlast their Bash call).
* **Shots in turn games** settle by default (`play.shotSettle` 1 s): a sheet sliding in after a tap is whole in the shot.
* **Tap games** (buttons as `state.ui` entries in the `measure ui` convention: `{id, kind, rect, text, tap, disabled}`):
  `play check` on a game with no `play` section checks it as `"profile": "turn"` when the snapshot has `tap: true` ui
  entries and no player position, and offers them as the choices; `play suggest --write` writes
  `"choices": "(state.ui || []).filter((u) => u && u.tap).map((u) => ({ label: u.text ? u.text + ' [' + u.id + ']' : String(u.id), id: u.id, rect: u.rect, legal: !u.disabled }))"`,
  `"pick": "click"`, `"yourTurn": "true"` (a real-time tap game is always the player's move), the other ui texts as
  `screenText`, and `"gestures": "touch"`. Things that aren't buttons (rooms on a map, a 3D world) can be added to
  `play.choices` with a screen point (`{label, id, pos: [x, y]}`); testers can also tap, drag and pinch (above).

### Setup orders and a session you started yourself

`play start --setup "<orders>"` (or `play.setup` in witness.json, or `"setup"` in a batch goal) runs an order chain
right after the start, before the tester's first look: e.g. `--setup "call start_level 3 500; call stars_live"`.
`call` is allowed there even without `--allow-calls`, and nowhere after (the tester's `call` stays refused). The setup
is recorded like any order (the replay plays it too), marked `setup: true` in report.json, on the timeline, and in a
`▸ setup (…): ✔ …` line of `play start`; `--until` / `--game-hours` count from its end. A setup that fails fails the
start (`the setup orders failed (…): …`), so a tester never plays a half-set-up game.

To hand a tester a session you started yourself (your own setup calls, your own environment), print its brief with
`play brief --started t1 …`: no start line, and "YOUR SESSION IS ALREADY RUNNING … never start, stop or restart a
session". It warns when no session t1 is running.

**Per-session folders.** `launch.env` values may use `{session}` (the playtest's name; for other commands
`<command>-<slot>`, e.g. `test-2`), `{slot}` (the machine-wide process slot this launch holds: two running games
never share one), `{tmp}` (the OS temp folder), `{root}` (the project folder) and `{pid}`. A value that used one and
is a folder path is created. `"launch": {"env": {"APPDATA": "{tmp}/mygame-{session}"}}` gives every playtest and test
stream its own save folder (a game whose reset erases its save then never touches yours); `play start` and every
command that launches a game (`test`, `eval`, `shot`, `diverge`, `doctor`, …) print `▸ launch.env: APPDATA=…` to
stderr (check it names a temp folder before a run that resets). A replay gets its own folder (`replay-<slot>`). Applies to command launches (not
`launch.url` pages).

### The `defense` profile (static, tower and base defense games)

For games where you never move: a fort, a tower or a base sits still and enemies come to it in waves; you fire, tap
the enemies, use specials and buy upgrades between waves.

```json
"play": { "profile": "defense", "controls": { "attack": "tap:target", "frag": "action:frag" }, "allowCalls": true }
```

* **No movement.** No move control is needed (none is auto-picked; move keys a game names are never pressed), and
  goto / go / explore / follow / flee / talk / pickup / look / dodge are refused with the defense order card. The base
  is `state.player` (`pos` to measure distances from, `hp`); without one, taps, waits, calls and `fight` still run.
* **`fight [enemies|thing] [for 25s]`** stands and attacks the nearest enemy (any distance), switches to the next when
  it dies, and **waits for the next one** when the field is empty (an event says so, and another when it comes). With a
  time, reaching it is a success (`fought for 25s as ordered: …`); without, it ends when a kill clears the field, or
  after `play.fightWait` (20 s) with no enemy. No telegraph reflex (a `block` mode holds block on a windup if there is
  a block control); no retreat flee.
* **`attack: "tap:target"`** (or `"click:target"`, in any profile) taps (touch, finger 0) or clicks the target where it is
  drawn, every `attackEvery` seconds: from the entity's `screen: [x, y]` (or `{x, y}`), else `play.screen` (an
  expression with `e`, or `"world"` when positions already are screen pixels), else `state.camera` `{pos: [x, y]
  (or x, y), zoom (or scale), center?}` (screen = (world − camera) × zoom, plus half the screen with `center: true`; the
  same convention `measure` reads). A target it can't place fails the fight with what to add; one off the screen too.
  The taps are ordinary input events, so the replay is exact. `press attack` taps the nearest enemy.
* **Waits and alerts**: alerts are events, not wakes (`play.alerts` `"events"`), and the base being hit doesn't wake
  either; low hp, death, a dialogue (a perk or upgrade pick), the goal and errors do. A timed `wait N` runs its N
  seconds.
* **The observation**: `base hp`, the game's stats, then `enemies: 14 on the field, 6 within 12 cells (closest first;
  cells from the base):`, one line each (up to 10, the rest counted by type): distance, hp, `BOSS` (entity `boss`),
  `WINDUP` or a state, `closing 2.5 cells/s (there in ~3s)` / `moving away` / `holding` (from the measured velocity), and
  `screen x,y` when the game gives screen positions. Items on one line; dialogue, `game says:`, events. No cell, no map,
  no compass. `--json`: `{t, frame, profile: "defense", base, stats, enemies[{key, type, dist, hp, maxHp, closing, eta,
  screen, boss, windup, state}], items[], dialogue, goal, notice, dead, won, result, events[]}`.
* `witness play check` uses the defense checklist (the base with pos and hp, entities with id/type/pos, hostile flags,
  screen positions for `tap:target`, outcome, dialogue). No coverage map in the report.
* **Fights in the report** are engagements, not duels (also in a top-down game with no move control): one row from the
  first exchange (a hit, a kill, the base hurt) with enemies on the field until the field is clear (won), the base
  falls (lost), the fight order it ran under ends or another starts with enemies left (held), or 15 s pass with no
  exchange (broke off). A row names its order and everyone it was against by type and count (`Grunt ×12, Air:Bomber
  ×3`), how many of them died, and the damage the enemies took from every source (your taps, towers, the squad), at
  most each one's max hp. An enemy that vanishes counts as killed wherever it was (a tap far out), unless it flew off
  (far and moving away) or blew up on the base as the base took a hit. Rows with nobody in them aren't written.

**Settling animations.** After an order that changed the scene or a dialogue, and before `play shot` / `look --shot`
(turn-taking sessions), the session steps the game until the adapter reports no running animations, at most 0.5 s of
game time, so a CSS crossfade isn't screenshotted half way ("Home drawn over Profile"). It evals
`globalThis.__witnessAnimating?.() ?? 0` (the JS adapter answers the number of running finite CSS / Web Animations);
adapters without `eval`, or games where it doesn't give a number, skip it. The frames are recorded like any others.

The plane is `[0,1]` (x/y) by default and `[0,2]` (x/z) for fps. North is screen up: `-y` by default, `-z` for fps;
set `play.north: "+y"` for y-up worlds. The platformer's guard reflex is jumping (above), not blocking.

**Levels and scenes.** When the snapshot's `scene`, `level`, `stage`, `area`, `world` or `chapter` (or the value of
`play.scene`, when it's configured), or the map's `id` changes, the harness forgets the old map knowledge and remembered
things (a new level is a new place). The map id is read from the `play.map` expression, so a config can drop or fix
it. A map whose id changes while it shows the same ground (same cell size, the overlap agrees on at least 90% of its
cells) is a window that moved, not a new scene. Every thing also gets a
measured velocity (world units per frame) from consecutive snapshots, used for time-to-contact and landing plans.

## The `"play"` config

Everything lives in `witness.json` → `"play"` and has a default. Expressions are JavaScript over the snapshot, like
test `expect`s (`state`, `snap` and the expression helpers are in scope); per-thing expressions also get `e` (the
entity) and `player`.

```json
"play": {
  "profile": "topdown",
  "controls": { "move": "wasd", "attack": "j", "block": "k", "dodge": "l", "interact": "e", "heal": "q",
                "confirm": "enter", "cancel": "escape", "choose": "numbers" },
  "reach": { "attack": 1.3, "interact": 1.2, "pickup": 0.5 },
  "stats": ["state.player.potions", "state.player.gold"],
  "combos": { "fireball": "down@0-0.05, right@0.05-0.12, p@0.1" }
}
```

### Controls

A control is `"j"` (a key), `"key:j"`, `"action:attack"`, `"pad:x"`, `"mouse:left"` (`middle`, `right`),
`"axis:leftx"`, or (for `attack`) `"tap:target"` / `"click:target"`: a tap or click where the target is drawn (see the defense profile).

| field | default | meaning |
|---|---|---|
| `move` | topdown: `wasd` if the game lists those keys (or no arrows), else `arrows`; platformer: arrows left/right/down (no up: it's often jump); fps: `wasd`; defense: none | `wasd` · `arrows` · `zqsd` · `{up, down, left, right}` (or `forward`/`back`) · `{axis: ["leftx", "lefty"]}` · `false` / `"none"` (no movement: fights attack from where you stand) |
| `attack` | topdown: first of `j` `x` `f` in hello.keys; fps: `mouse:left` | attack |
| `attackMode`, `attackEvery` | `tap` (fps `hold`), 0.35 s | tap every N seconds, or hold |
| `block`, `dodge`, `heal`, `crouch`, `aim` | none | block (held), dodge (tapped), heal (tapped), crouch, aim down sights |
| `interact` | first of `e` `f` in hello.keys (none for fps) | talk / open / pick up |
| `confirm`, `cancel` | `enter`/`space`, `escape` (from hello.keys) | dialogue confirm (arrows mode), respawn |
| `jump`, `run` | platformer: `z`/`space`/`k`/`up`/`w`, `x`/`shift`; fps: `space`, `shift` | jump, run |
| `reload`, `weapons` | fps: `r`, `["1".."4"]` present in hello.keys | reload; weapon slots for `weapon <n>` |
| `choose` | `numbers` if hello.keys has `1` (or lists no keys), else `arrows` | `numbers` (tap 1–9) · `arrows` (move the cursor from `dialogue.selected`, then confirm) · a list of controls, one per option |
| `tapFrames` | 2 | how long a tap is held |
| any other name | | a named control: `"map": "m"` makes `press map` / `use map` work |

The key-based defaults come from `hello.keys`. If the game's hello doesn't list keys, set the controls you need.

### Where things are

| field | default | meaning |
|---|---|---|
| `player` | `state.player`, else the first entity typed Player/Hero/You/Avatar | expression for the player object |
| `entities` | `state.entities` | expression for the list of things |
| `pos` | `e.pos` / `e.position` / `{x,y(,z)}` / `e.x, e.y` | per-thing position expression (`e`) |
| `hostile`, `item`, `npc`, `friend` | entity flags `hostile`/`enemy`, `item`/`pickup`/`collectible`, `talk`/`npc`/`talkable`; teams; else type names (Wolf → hostile, Coin → item, Guard → npc) | per-thing classification expressions |
| `telegraph` | `e.telegraph` (seconds or true) or `e.state` like `windup`/`charging`/`telegraph`/`aiming`… | per-thing "about to strike" expression; a number is seconds left |
| `ignore` | none | per-thing expression: skip these things |
| `avoid` | `e.avoid`, else `e.door`, else a type like Door, Doorway, Entrance, Stairs, Ladder, Portal, Exit, Trapdoor | per-thing expression: paths keep off it unless it's the goal (or leads to it) |
| `mapWindow` | detected (the map's origin moves) | `true`: `state.map` is a window that follows the player from the start, so outside it is unknown ground |
| `dialogue`, `menu`, `goal`, `notice`, `scene` | `state.dialogue` (or `dialog`, `conversation`), `state.menu`, `state.goal`/`objective`/`quest`, `state.notice`/`message`/`toast`/`hint`, `state.scene`/`level`/`location` | expressions |
| `won`, `dead` | `state.won`/`victory`/`win`/`complete`; `state.dead`/`gameOver`, or player hp ≤ 0 | outcome expressions |
| `map` | `state.map` | expression for the map; `false` disables it (same as `--no-map`) |
| `stats` | up to 5 numeric player fields, plus `score`, `lives`, `coins`, `gold`, `level`, `wave`, `kills`, `deaths`, `ammo` | list of expressions (or `{expr, label}`) for the header line |
| `ammo` | `player.ammo` | expression |

### Geometry, timing, behaviour

| field | default | meaning |
|---|---|---|
| `profile` | `topdown` | `topdown` · `platformer` · `fps` · `turn` · `defense` |
| `choices`, `yourTurn` | `state.choices`…, `state.yourTurn`… | expressions for the game's choices and whose turn it is (turn profile; `choices` works in any profile) |
| `show` | auto | turn profile: the fields the observation shows (`["score", "hand", "state.trick", {"label": "trump", "expr": "state.round.trump"}]`) |
| `pick` | `"auto"` | how a pick reaches the game: `{"call": "<fn>", "args": ["id"]}`, `"click"`, `"keys"` |
| `turnWait` | 30 | seconds a bare `wait` may wait for your turn (turn profile) |
| `waitWakes` | all of `["turn", "choices", "dialogue", "scene", "over"]` | turn profile: what ends a `wait` before its time. A tycoon whose choices change all the time and where it is always your turn: `["dialogue", "scene", "over"]` (a bare `wait` then waits `turnWait`); `[]`: only time. `wait 60 quiet` is the same as `["dialogue", "scene", "over"]` for one wait |
| `size` | the adapter's hello `size` | `[w, h]`: the frame orders use (gestures, click picks, off-screen checks) when the hello size is another one. Godot with `canvas_items` stretch reports its base viewport (1080×2373), while taps and `state.ui` rects are in the window's 450×975: set `"size": [450, 975]`. `play check` warns when every `state.ui` rect fits in a much smaller frame |
| `centre` | the middle of `size` | an expression giving a rect `[x, y, w, h]` (or `{rect}`, or a point) where a gesture with no point goes: `"state.open.free"`, the part of the screen the HUD leaves free |
| `pointer` | `play.gestures` when set, else `"mouse"` | how click picks and scrolling reach the screen: `"mouse"` (a click, the wheel) or `"touch"` (a finger tap, a finger drag in the list) |
| `orderWall` | `WITNESS_PLAY_DO_WALL` (300) | seconds of wall time one order may take before it answers `⏩ running` (it keeps its place: `next` carries it on); at least 10 |
| `gestures` | `"touch"` | how screen gestures (`tap x,y`, `drag`, `swipe`, `pinch`, `zoom`) reach the game: `"touch"` (fingers) or `"mouse"` (clicks, a left-button drag, the wheel for zoom) |
| `setup` | none | orders run before the tester's first look, calls allowed there only (the same as `play start --setup`) |
| `shotSettle` | 0 (turn: 1) | seconds: every `play shot` / `look --shot` first waits until the picture stops changing (the same as `--settle S`) |
| `scroll` | `{"step": 200}` | the `scroll` order: `step` = px of wheel per `scroll down 1`; `{"call": "<fn>", "args": ["id"]}` makes `scroll to <choice>` call the game (`"args"` as `pick`'s) instead of measuring the page |
| `textCap` | `{dialogue: 600, notice: 600, menu: 600, screen: 1200}` | characters of the game's texts an observation shows before it says `(cut, N more chars; look --full)`: a number for all, or per field (`{"dialogue": 800, "notice": 600}`); 220 / 140 / 140 before 0.7.8 |
| `screenText` | `state.screenText` | an expression for the game's full readable text of the current screen (a string, or a list of lines), shown as `screen text:` |
| `resultChars` | 800 | how much of a call's result the order's answer shows (400 in 0.7.5; `look --full` shows it all) |
| `fightWait` | 20 | seconds a waiting fight (`when they come`, the defense profile) waits for an enemy when no time was given |
| `screen` | none | per-thing screen position expression (`e`) for `tap:target`, or `"world"` (positions are screen pixels) |
| `plane` | `[0,1]`, fps `[0,2]` | which position components form the ground plane |
| `north` | `-y`, fps `-z` | the world direction that is "up" on screen |
| `cell` | the map's `cell`, else the player's size × 1.25, else 16 (large coordinates) or 1 | world units per nav cell (all distances in orders and observations) |
| `speed` | measured | walking speed in world units/s |
| `reach` | `{attack: 1.2, interact: 1.2, pickup: 0.5}` | in cells |
| `alert` | 6 | cells: a hostile this close is an alert (it wakes the tester when `alerts` is on); `0` turns alerts off |
| `alerts` | `true` (defense: `"events"`) | `true`: alerts wake waits and other non-fight orders; `"events"`: listed in the events line only; `false`: none |
| `stuckDead` | 20 | game seconds dead, with key presses and no state change (a respawn countdown going down is a change), before the session ends as `stuck dead` (0 = off; raise it above a long respawn the state has no countdown for) |
| `leash` | 14 | cells: a melee fight stops chasing a target this far from where the fight started (0 = never stop) |
| `sight` | 3 | cells around the path counted as seen when exploring |
| `reaction` | 0.25 (or the persona's) | seconds before the guard reacts to a windup |
| `tick`, `combatTick` | 3, 1 | frames per decision normally / near hostiles |
| `guard` | `true` (defense: `false`) | the telegraph reflex |
| `autofight` | on (topdown, fps), off (platformer, defense) | fight enemies met during movement orders, then resume |
| `autofightLeash` | 6 | cells an autofight may chase before the move resumes |
| `live` | `{horizon: 4, pauseAfter: 15, speed: 1}` | live-mode defaults (the start flags override them) |
| `guardMode` | none: block if a block control exists, else dodge, else back off | force `block`, `dodge` or `backoff` for the guard and default fights |
| `radius` | the player's `size`, else 0.35 | the player's collision radius in cells (path look-ahead keeps this much clearance from walls) |
| `retreat`, `heal` | 0, 0 | standing hp % policies (0 = off) |
| `combos` | `{}` | name → Witness input spec (`"down@0-0.05, right@0.05-0.12, p@0.1"`) |
| `mirrorCombos` | `true` | swap left/right in combos when the nearest enemy is on your left (fighting games) |
| `brief` | none | developer notes added to `witness play brief` (same as `--extra`); backticks in it become quotes (the brief tells testers a backtick breaks a command) |
| `allowCalls` | `false` | allow `call` orders (same as `--allow-calls`) |
| `lazyDraw` | `false` | steps of more than one frame tell the game only their last frame is observed (`"draw": "last"`, [PROTOCOL.md](PROTOCOL.md) §3), so a game that checks `witness.drawing` skips drawing the others: a busy 2D canvas on a software renderer plays several times faster. Shots and `look --shot` still see a fully drawn frame; a watched session (`--watch`) draws every frame. The game opts in ([adapters/js/GUIDE.md](../adapters/js/GUIDE.md) §8) and must not change state while drawing: `witness doctor` checks it when this is on. The report says how many frames ran undrawn and whether the game read the hint (same as `--lazy-draw`) |
| `logs` | `true` | which game info logs become events: `true`, `false`, or a regex |
| `maxShots` | 24 | cap on automatic key-moment screenshots |
| `shotCapture` | `"auto"` | web games: what `play shot`, `look --shot` and the automatic shots capture. `"auto"`: the screen (the viewport at device pixels) when the page shows buttons, links, inputs or text inside the canvas's box or within 24 CSS px of it (a DOM HUD the canvas alone would leave out), else the canvas; `"screen"` / `"canvas"` always. A DOM page with no canvas, or `launch.capture`, keeps its own capture. The shot line says which was used |
| `platformer` | `{jumpFrames: 18, runJumpFrames: 22, stomp: true}` | also `run` (false: never hold run), `stuckLimit` (7 s), `airAccel` (air control per frame, default 0.005 cells) |
| `fps` | `{sens: null, aimTolerance: 1.0, strafe: true, eye: 1.5, aimHeight: 1.2}` | also `range` (12 cells), `degrees`, `yawSign`, `maxTurn` (0.5 rad per tick), `floorHeight` (2.2 world units: a bigger vertical gap is another floor) |
| `module` | none | see below |
| `clock` | none | an expression giving in-game hours that keeps increasing, so include the day (`"state.day*24 + state.hour"`, not `state.hour`): enables `--game-hours N` and shows `⏲ clock …` under the observation header (once it can be read: a title screen may have no clock) |
| `brief` | none | default `--extra` text for `play brief` |

**`play.module`** (advanced): an ES module path relative to witness.json. If it exports `perceive(world, snap)`, that
function is called after the built-in perception and may patch or return the world model (`world.player`,
`world.things`, `world.dialogue`, `world.goal`…). A module that fails to load fails the session start.

## Snapshot conventions

All optional. Each one unlocks more of the harness. [examples/arena](../examples/arena) follows all of the top-down
ones.

| convention | unlocks |
|---|---|
| `state.player = {pos, hp, maxHp, facing}` | everything; hp drives heal/retreat/low-hp wakes; facing makes attacks land |
| `state.entities[] = {id, type, pos, name?, hp?, maxHp?}` | targets, the near list, events, kills, pickups (dead enemies may be removed or kept with `dead: true` / hp 0) |
| entity `hostile` / `item` / `talk` (or `npc`) / `team` | exact classification (else type-name guesses) |
| entity `state: "windup"` or `telegraph: <seconds left>` | blocking/dodging at human speed, telegraph stats, `WINDUP` in observations |
| entity `locked` | `locked`/`open` in observations, "try interact" hints when stuck at a door |
| `state.dialogue = {speaker, text, options[], selected?, ready?}` (null when closed) | talk/choose, dialogues in the report; `ready: false` while the game still ignores picks (an anti-misclick lockout after it opens) makes `choose`/`pick` wait for `true` (at most 2 s) instead of pressing into the lockout |
| `state.lastHit = {by, type?}` or a string (`{by: "Bomber", type: "bomb"}`, `"artillery shell"`); also `player.lastHit` | what hit the player last, for damage no entity dealt (bombs, missiles, artillery, traps): hurt events say `from Bomber bomb`, the death `killed by Bomber bomb` (event, report, observation). Set it **with every hit** (clear it, or give it a counter, `{by, type, n}`, when an enemy hits or the same bomb hits again): Witness trusts it when it changes with the hp drop; a value left standing only names a hit no nearby attacker or damage-over-time tick explains. Without it the cause is the game's log line, else the nearest attacker (`last hit by Wolf#3`), else `cause unknown` |
| `state.goal` (text or `{text, pos}`), `state.notice` | goal and "game says" lines; `goto goal` with a pos |
| `state.screenText` (a string, or a list of lines) | the whole readable text of the current screen as the player sees it (a tournament result, a rules page, a results panel): its own `screen text:` observation line, so a tester doesn't call a full panel empty. Cheap for a DOM game: the visible panel's `innerText` |
| `state.map = {cell, origin, rows[], solid?}` | walls known up front (rows of characters; `#` solid unless `solid` lists others), coverage % of the open map |
| map `door` (default `"+"`) and `avoid` (default none): characters for cells to keep off; map `window: true` | paths go round doors and the like unless the goal is there; a window that follows the player is merged as it moves, and outside it is unknown ground |
| entity `avoid: true` (or `door: true`, or type Door / Stairs / Exit / Portal …), `leadsTo: "Inn"` | the same for things: doors are kept off unless they're the goal or lead to it; a door leading to the goto target counts as arriving when the scene changes there |
| entity `enter: "s"` (`n s e w ne nw se sw`) or a vector in the plane (`[0, 1]`) | the push that uses a door or exit ([Doors and exits](#doors-and-exits)) |
| `state.won` / `state.dead` | outcome, goal and death wakes |
| game logs (info level) | the game's own words in the timeline ("You block Wolf#3's bite. It staggers!"); error logs wake the tester and go to the report |
| sound names: `witness.sound("deny")`, `state.sounds`, or a `sound: deny` log line | a tester who can't hear learns what answered a press: `sounds: deny, hit ×3` on the events line ([Sounds](#sounds)) |
| platformer: player `onGround`, `vel`, `size`; map `=` one-way, `^` hazard; entity `stompable: false` and a harmless `state` (`hidden`…) | jump planning; stopping before enemies it can't jump on |
| fps: player `look` or `yaw`/`pitch`, `ammo`; entity `los` | aiming, line of sight, reload |
| `state.camera = {pos: [x, y], zoom?}` (pos = the world point at the screen's top-left; screen = (world − pos) × zoom) | `shot --annotate` boxes in the right place; `measure align` checks the drawing against it |
| entity `screen: [x, y, w, h]` (screen pixels) | exact annotation boxes for games with any projection (3D included) |
| entity `box: [w, h]` or `[x, y, w, h]` (the hitbox, state units) | `measure align` compares hitboxes with the drawn art ("hitbox larger than the art") |
| `state.ui = [{id, kind: "text"\|"button"\|"panel"\|"icon", rect: [x, y, w, h], text?, fontPx?, layer?, hidden?, tap?, role?, hit?, scroll?, parent?, clip?, fill?}]` (screen pixels; what the HUD/menus draw this frame) | `measure ui` checks exactly: clipped or off-screen elements, the safe area, overlaps on a layer, text size and contrast, almost-aligned edges ([examples/arena](../examples/arena) lists its HUD and dialogue box) |

### Make your game playtest-friendly (in priority order)

1. A player with `pos` and `hp`, and `entities` with stable `id`s and readable `type`s.
2. `hostile` / `item` / `talk` flags on entities.
3. `state: "windup"` or `telegraph: <seconds>` on enemies about to strike, for at least a human reaction time.
4. `state.dialogue` while a conversation is open.
5. `state.map` (rows of characters), so navigation doesn't have to learn walls by bumping into them.
6. `state.goal` text and short `notice`s; game events as info logs.
7. `state.won` / `state.dead`, and a respawn the `confirm` control triggers.
8. Doors and exits used by pushing a direction: say which with `enter` on the entity.
8. `call`s for test setup (handy for you; testers only get them with `--allow-calls`).

## Sessions, files and lifetime

```
witness/playtests/<name>/        (<name>-2, -3 … if it exists; --out DIR changes the base)
  report.md  report.json  coverage.png
  replay.jsonl  replay.jsonl.state.json
  shots/*.png  session.json  daemon.log
```

* **Daemon.** `start` spawns one detached, hidden daemon per session (stdio to `daemon.log`). It is the game's only
  client and answers the CLI over HTTP on 127.0.0.1 with a per-session token. `WITNESS_PLAY_DEBUG=1` logs every tick
  to daemon.log.
* **Registry.** `<tmpdir>/witness-play/<name>.json` (override with `WITNESS_PLAY_REGISTRY`): pid, folder, state.
  Session names: letters, digits, `- _ .`, up to 40; default `play-<MMDDhhmmss>`.
* **Lifetime.** The daemon writes the report, stops the game and exits on: `end` / `stop`; `--idle` seconds without a
  command (default 300, minimum 30; outcome `idle`); `--wall-minutes` of real time (default 20, old name `--minutes`;
  outcome `timeout`); `--until` / `--game-hours` reached and no END within 3 minutes (outcome `until reached`); the
  game exiting (outcome `crashed`, reason `the game exited (code N) at t=…` and its last log/output lines; see
  [Interrupted is not crashed](#interrupted-is-not-crashed) for a sleeping machine or a closed browser); a step the
  game doesn't answer for 60 s (outcome `not responding`, `not responding since t=…`); **stuck dead** (below);
  SIGINT/SIGTERM or an internal error (outcome `stopped`). An order running at that moment stops first and is told
  why (`■ session ended: session time limit reached (max 20 min)`), so the replay ends on the reported state.
* **END after the end.** `play end --feedback …` on a session that already ended (any reason above) still writes the
  feedback into report.md/json (marked "given after the session had ended"); the outcome stays.
* **Stuck dead.** Dead for `play.stuckDead` game seconds (default 20; 0 = off) with at least one key press in that
  time and nothing in the state changing (timers, clocks and the entity list don't count; a respawn countdown such as
  `respawnTimer`, `deathTimer`, `reviveTime` going down does): the session ends with
  outcome `stuck dead`, a shot, the last inputs and the state in report.json `stuckDead` and report.md, instead of the
  tester spending its turns on respawn. A game whose respawn takes longer than that with no countdown in the state
  (arena/MOBA timers of 25–60 s) needs `stuckDead` raised above it (say 70), or a `respawnTimer` in the state.
* **Process cap.** `start` refuses when `WITNESS_PLAY_MAX` sessions (default 2) are already live machine-wide, or
  `WITNESS_PLAY_MAX_WEB` web-game sessions (default 1: each is a headless browser), unless `--force` (not for a batch
  tester). Entries that don't answer (a crash, a reboot) are checked first and don't hold a slot. Each session is one
  game plus one light daemon. Every game or browser launch, playtests included, also takes a slot of the machine-wide
  budget (`WITNESS_MAX_PROCS`, default 3; `WITNESS_MAX_BROWSERS`, default 1; `WITNESS_PLAY_SLOTS`, default 0, adds that
  many slots only playtest sessions may take, so builders' test streams holding every slot don't keep a tester
  waiting; not while a game is open): a daemon waits up to
  `WITNESS_BUDGET_WAIT` seconds (default 90) for one, and `start` shows its "waiting for a free slot" lines (each
  holder and how long it has run). While the owner has a game open (an exe under a Steam, Epic, GOG, Xbox or EA game
  folder, or `Desktop\Embervale.exe`; `WITNESS_GAME_RE` / `WITNESS_GAME_EXCLUDE_RE` adjust it) the caps are at most
  `WITNESS_MAX_PROCS_GAMING` (default 2; `0` or `WITNESS_GAMING_PROBE=0` = off), checked at every launch with the
  process scan cached ~30 s machine-wide (`gaming.json` in the budget
  folder); running sessions go on, new launches wait. `play batch` itself queues up to 10 min for a free slot before starting each tester.
  `play suggest` runs a game too but isn't counted as a session.
* **Cleanup.** `witness play list` shows what's alive. `witness play stop --all` ends every live session.
  `witness play list --clean` marks unresponsive ones ended and forgets entries older than a day or whose folder was
  deleted. A PID alone is never killed: `stop`, `end` and `list --clean` kill a daemon or game only after it answered
  on its token-checked port (a PID may belong to another program after a crash or reboot); one that doesn't answer is
  marked ended and named, so you can check it yourself. A session still starting is told to stop as soon as it's up.
* `witness init` adds `playtests/` to `witness/.gitignore`.

## The report

**report.md**, most useful first:

1. headline (session, game, outcome: `WON` / `DIED` / ended / `UNTIL REACHED` / `GAME CRASHED` / `SESSION INTERRUPTED` /
   `BROWSER CLOSED` / timed out / abandoned (idle timeout) / stopped), tester model, persona, goal, seed, game time, wall time, order counts, and what it played
   until (`--until` / `--game-hours`);
2. **Summary**: fights won/lost, enemy windups avoided/hit, kills, deaths, pickups, stuck incidents, coverage, game
   errors, pace (mode, orders per game minute, frozen time);
3. **Tester feedback**: fun and difficulty (1–5), the feedback text, then notes grouped as Bugs suspected, Confusing
   moments, Ideas, Fun moments, Notes (time, cell, screenshot link);
4. Game errors · Fights (table: against, start, length, result, dealt, taken, windups avoided/hit; still fights in the
   defense profile: one row per engagement with order, against by type and count, start, length, result
   (won/lost/held/broke off), killed of how many, dealt, taken) · Stuck incidents
   (grouped into **spots**: incidents within 2 cells of each other in the same scene, the scene named when there are
   several, most incidents first, a table row per spot with its
   count, unresolved count, total stuck time, first–last time, headings and one `witness replay … --at <t> --shot`
   command at its first unresolved (else longest) incident; each incident is listed too only when there are 10 or
   fewer, so a long run's 63 incidents read as the 3-4 places that matter) ·
   Deaths · Dialogues · Coverage (link to coverage.png) · Key moments (screenshots) · Orders · Timeline (notable);
5. **Reproduce**: the exact `witness replay` commands for the whole session, each note (`--at <t> --shot`), the top 3
   stuck spots and the second before each death. They load the playtest's own config, `witness.run.json` in its
   folder: the session's config with absolute paths (tests / shots / replays relative to that folder, so any command run
   with `--config <playtest>/witness.run.json` reaches the project's) and `launch.server` kept (so the replay starts the server again;
   no build step), so they work after a batch's per-run config or its server is gone. A web game whose `launch.url` is
   a local server Witness didn't start (no `launch.server`) gets a warning to start it first. Then the build played:
   a fingerprint of the page at `launch.url` and the same-origin scripts and styles it loads (following JS imports, inline
   module scripts' too; dev-server runtime like Vite's `/@vite/client` skipped; a command launch: the launched files), also in the replay header (`build`) and report.json. `witness replay` warns
   `⚠ the build changed since this playtest (/js/cards.js changed)` when today's build differs.

**report.json**: `session, game, persona, goal, seed, scene, params, model, startedAt, endedAt, wallSeconds,
gameSeconds, frames, fps, status, outcome, endReason, orders[{t, text, status, msg, seconds}], timeline[{t, frame,
kind, text}], fights[{n, targets, start, seconds, result, dealt, taken, kills, windups, avoided, hits, still?, enemies?,
order?}] (still fights: `targets` are `"Grunt ×3"` type counts),
telegraphs{windups, avoided, hits}, stuck[{t, cell, heading, seconds, resolved, how, blocks, shot?}], stuckSpots[{cell,
cells, count, unresolved, seconds, first, last, headings, replayAt, shot}], until{…} (above), deaths[{t, cell,
cause}], kills[], pickups[], dialogues[{t, speaker, text, options}], coverage{cells, seen, openCells, percent,
mapWindow?, bounds, png}, shots[{t, why, file}], errors[{t, text}], notes[{t, frame, kind, text, cell, shot?}],
feedback{fun, difficulty, text}, replay{file, frames, calls}, build{kind, url, hash, count}, runConfig, profile, pace{mode, speed, wallSeconds, gameSeconds,
freezes, frozenWallSeconds, frozenShare, orders, ordersPerGameMinute, ordersStoppedEarly, time{runningSeconds, gameSeconds, speed, steps,
game, browser, adapter, protocol, witness}} (`time`: seconds of wall while the game ran; `browser` is null with adapters older than 0.7.16, whose
`adapter` still includes it), lazyDraw{on, steps,
framesUndrawn, frames, game{reads, skipped}} (null without `play.lazyDraw`; `game` from the adapter's `perf.lazy_draw`), stats{…counts…}`. Live
orders can also end as `replaced` (a newer `do` replaced them) or `ended` (still running at the end).
`coverage.mapWindow` is true when the game's `state.map` is a window that follows the player: then `openCells` only
counts the open cells the window has revealed so far, and the percentage is labelled that way. Links in report.md are
relative to report.md itself; the replay commands are relative to the project. While a session runs it has `status: "in progress"`
and is rewritten after every order and note.

**coverage.png**: the known map (walls grey, learned walls brown), seen cells, visited cells (blue), the path (light
blue), deaths (red ✕) and stuck points (orange).

**Automatic screenshots** (`shots/`, up to `maxShots`): the start, the goal, each death, the first 3 game errors,
unresolved stuck incidents, the first 3 dialogues, the first sight of each enemy type, every `--bug` note and notes
with `--shot`. `play shot` and `look --shot` are extra.

**Reproducing a marked moment.** Notes are replay marks. `witness replay witness/playtests/t1/replay.jsonl` replays
the whole session and checks the final state against `replay.jsonl.state.json`; `--at <t> --shot` shows a moment;
`witness trace --replay <file> --watch "…"` charts values through it (`--xy "state.player.pos"` draws the path).
`witness heatmap playtests` overlays every session's replay: where testers spent time and where they died.

## Determinism

* The daemon steps with explicit per-frame `dts` (1/fps), exactly as `witness replay` does, so the live session and
  its replay take the same adapter path.
* Every input event is sent for a frame ≥ the current frame and recorded at that frame. Events planned for frames
  that never ran (a release after the last step) are dropped; marks after the last step land on the last frame; the
  last stepped frame always has a line, so the replay steps exactly as many frames as the session did.
* The replay header has `source: "witness play"` and `session: <name>` (plus seed, scene, params).
* The reflex layer uses no wall clock and no unseeded randomness, though the replay doesn't depend on it anyway.
* Allowed `call` orders are recorded as `calls` on the frame line and re-run by `witness replay` at that frame, before
  it steps ([PROTOCOL.md](PROTOCOL.md) §5). A call is always followed by a step, so it lands inside the recording.
* The game itself must be deterministic (`witness doctor`), or the replay check fails.
* `play.lazyDraw` changes only what the game draws, never the steps: replays step without the hint, so a game whose
  drawing changes its state fails the replay check (`witness doctor` warns about it first).

## Limits and caveats

* **The reflex layer plays like a decent human, not a pro.** Reaction delays, attack cadence and simple spacing are
  deliberate. A fight the tester loses may be hard for people too; one it wins easily is probably easy.
* **Learned occupancy can be fooled** by moving things, thin colliders, one-way doors and moving platforms. Expose
  `state.map` when you can. Stuck incidents are reported, not hidden: check whether they are game bugs or harness
  limits before "fixing" the game.
* **The platformer and fps profiles are newer** and less proven than top-down. Platformer physics vary (acceleration,
  variable jump height, coyote time); tune `play.platformer`. FPS calibration can fail on unusual look conventions;
  set `play.fps.sens`, `degrees`, `yawSign`.
* **The tester is a cheap model.** It may misname things, repeat failing orders, or forget to `end` (the idle timeout
  then writes the report with outcome `idle`). Its feedback is one player's opinion: weigh it against the numbers.
* **Calls are disabled by default** so testers can't cheat; enable them only for setup you'd also accept from a
  player.
* Only the main agent should spawn testers, and at most 2 at once.

## Cleaning up

Playtests (replay, screenshots, report), human recordings and screenshots are only useful while a bug is being looked
at, so Witness keeps them from piling up:
- `witness play clean t1` deletes one playtest once you've acted on its report; `witness play clean` applies the
  limits below to playtests; `witness play clean --all` deletes every finished playtest.
- `witness clean` applies the limits to playtests, recordings (`witness/replays`, with their `.state.json`) and
  screenshots (`witness/shots`); `witness clean --all` deletes all of them. Running playtests are never touched.
- The same pruning runs automatically on every `play start` (playtests) and `witness test` (everything), and finished
  session entries and their short commands leave the machine-wide registry after a day.
- Limits come from witness.json `"retention"`; defaults:
  `{"playtests": {"keep": 5, "days": 7, "hours": 24}, "replays": {"keep": 10, "days": 14}, "shots": {"days": 3}}`
  (the newest `keep` stay unless older than `days`; a playtest written in the last `hours` always stays, except on
  `--all`). `witness clean --dry-run` lists what would go.
