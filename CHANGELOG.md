# Changelog

Each release lists what changed and **Adoption steps**: what a game that already uses Witness has to do (or may do)
to pick it up. Steps marked *optional* unlock new features; everything else keeps working without them.

## 0.7.23 (2026-11-28)

From the tycoon's breaker session:

- **`pick B` took `btn_status`**: an order of one or two letters matched any label containing them. Substrings need 3+
  letters now; a short order matches a whole word of a label (`B [floor_b]`) or an id exactly, else nothing is sent.
- **A pick right after a sheet opened said "off screen (below the view)"**: the sheet was still sliding up (the game's
  rects were right; the picks came within a tenth of a second of the tap that opened it). A click / tap pick now
  follows a choice that is moving and taps it once it holds still on the screen (at most 1 s); one off screen that
  doesn't move fails after 0.25 s, and the message gives its centre (`its centre at 375,1290`).

## 0.7.22 (2026-11-28)

From the tycoon's evening playtest (touch, a room's sheet):

- **A pick that matches no choice sends nothing.** Picking by words needed only half the order's words, so
  `pick Supply Room` took `map: Exam Room 2` ("room") and `pick item_shelving` took `item_bed` ("item"), spending the
  tester's money. Now every word has to be in the label (or the label, its base or the id exactly); otherwise the pick
  fails, `(nothing was sent)`, and names the closest choices.
- **`scroll to` a row above a scrolled list** dragged from the sheet's header: the list point was the nearest shown
  choice in the column, and the close button above the list was nearer than its rows. It now prefers rows about as wide
  as the clipped one at about its x, so the drag starts in the list and runs the right way.
- **`scroll up|down` on a game that can't say where its page is**: when no choice moved (by y, or shown ↔ clipped) it
  fails and says where the drag started and on what (`in items_close`: a button outside the list), instead of
  "✔ drag sent".

## 0.7.21 (2026-11-27)

From the tycoon, after `witness diverge` found its flake (an unseeded `RandomNumberGenerator` choosing a visit kind):

- Every command that launches a game (`test`, `eval`, `shot`, `diverge`, `doctor`, …) prints `▸ launch.env: …` to
  stderr, as `play start` did: what `{session}` / `{slot}` / `{tmp}` expanded to, so a save folder can be checked
  before a run whose reset erases it.
- `diverge`: first paths that read like a wall clock (`render.process_ms`, `…_us`, `fps`) get a ⚠ with the
  `--ignore` to run next. When the runs part on a discrete value (a string, a flag, an entry only one has), the hint
  leads with an unseeded random generator, and a second pass that agrees no longer says "timing" (a re-run of an
  unseeded die agrees by chance). JSON `summary.likely`: `"clock"`, `"random"`, `"timing"` or null;
  `summary.clockPaths`.

## 0.7.20 (2026-11-27)

From the tycoon: a long test (a finished level, 980 s of game time, hundreds of agents) passed and failed on the same
commit, and nothing said where the two runs parted.

- **`witness diverge <test file> [--name <test>] [--every 60] [--ignore …] [--finish] [--no-refine]`**: runs one test
  in two game processes side by side, in lockstep, comparing state (and digest) every N frames. At the first
  checkpoint that differs it stops both, runs both again from the last equal checkpoint comparing every frame, and
  reports the exact first frame and the first differing state paths (A vs B). A test that ends while the other runs
  on is a difference too. When the second run doesn't differ in that window, it says the cause is timing (threads,
  load), not input. Exit 1 when the runs differ.
- Godot guide, §10: navigation off the main thread (async map iterations, threaded avoidance and baking) and physics
  on a separate thread are not pinned by `--fixed-fps`; the settings to turn off in witness mode.

## 0.7.19 (2026-11-27)

From the tycoon's round two (a finished level on a full machine, at 0.07 to 0.38× real time; lists that scroll by
finger only; a game that reads touch, not mouse).

- **A slow game keeps its orders.** An order cut off by the wall-time limit (5 min, `WITNESS_PLAY_DO_WALL`) now answers
  `⏩ running: … still running: 21s of game time done of 60.5 in 300 s of wall time …; run NEXT to keep it going` and
  keeps its place: `play next` (or the same order again) carries it on; a new order replaces it. Before, it stopped
  (`⏱ time`) and the wait was lost. The limit is settable: `play.orderWall` / `play start --order-wall S`. The brief
  and the playtester skill say to keep calling NEXT.
- `play status` shows the pace: `the game runs at 0.21× real time here (13 s of game time per real minute)`.
- **`play.pointer: "touch"`**: a click `pick` is a finger tap (down / up, like `tap x,y`), and `scroll` (down / up,
  `in <choice>`, `scroll to` a clipped choice) is a finger drag in the list, still for 3 frames before it lifts. It
  defaults to `play.gestures` when that is set, else `"mouse"`. A game that reads only touch events ignored the mouse
  click; in a game whose state always changes, that pick still read "done".

**Adoption steps**
1. *Optional*, games that read touch only (or whose lists scroll by drag only): `"pointer": "touch"` in the play config.
2. *Optional*, slow machines: `"orderWall": 600` for longer answers; testers carry cut-off orders on with `next`.

## 0.7.18 (2026-11-27)

From the tycoon's round two: `zoom in` with no point pinched at 540,1186.5, the middle of the 1080×2373 size the Godot
adapter reports (the base viewport under `canvas_items` stretch), not of the 450×975 window the taps and `state.ui`
rects use; the view zoomed toward the grass beside the building.

- `play.size: [w, h]`: the frame orders use (gestures, click picks, off-screen checks) instead of the hello size.
- `play.centre`: an expression for where a gesture with no point goes (a rect's middle, or a point), e.g.
  `"state.open.free"` (the screen the HUD leaves free).
- `play check` warns when every `state.ui` rect fits in a much smaller frame than the hello size.

**Adoption steps**
1. *Optional*, Godot games with `canvas_items` stretch: `"size": [<window w>, <window h>]` in the play config, and
   `"centre"` if the game knows its free screen area.

## 0.7.17 (2026-11-27)

From a 3D touch tycoon's first playtests (Godot 4.7, portrait 450×975, all taps; testers on the turn profile with
`state.ui` buttons as the choices): the testers couldn't zoom or pan the camera, a reset in a session would have wiped
the owner's save, the main agent had to write its own brief to keep testers off the start line, and test streams held
every slot so `play start` gave up.

**Screen gestures** (any profile): `tap x,y`, `hold x,y [s]` / `long press x,y`, `drag x1,y1 -> x2,y2 [s]`,
`drag left|right|up|down [px|%] [from x,y]`, `swipe x1,y1 -> x2,y2` / `swipe left|right`, `pinch out|in [px] [at x,y]`,
`zoom in|out [at x,y]`. Game pixels, 0,0 top-left; sent as touch input (two fingers for a pinch, one move per frame)
and recorded, so replays play the same fingers. `play.gestures: "mouse"` sends clicks, a left-button drag and the
wheel. Off-screen points are refused. On the brief's card for turn and defense games (and with `play.gestures`).
`tap e`, `press e`, `hold space 2`, `swipe up|down` (scroll) are unchanged.

**Setup orders**: `play start --setup "<orders>"` (also `play.setup`, and `"setup"` in a batch goal) runs before the
tester's first look, with `call` allowed there only; recorded, marked `setup` in report.json, `--until` counts from
its end, and a failed setup fails the start. **`play brief --started t1`**: the brief for a session you started
yourself (no start line; "never start, stop or restart a session").

**`launch.env` placeholders**: `{session}` (the playtest's name; else `<command>-<slot>`), `{slot}` (the process
slot, unique among running games), `{tmp}`, `{root}`, `{pid}`; a folder value is created. `play start` prints
`▸ launch.env: …`. (`launch.env` itself already worked for command launches, for every command.)

**Slots for playtests**: `WITNESS_PLAY_SLOTS=N` (default 0) lets play sessions take N slots beyond
`WITNESS_MAX_PROCS` (not while a game is open). `play start` already honoured `WITNESS_BUDGET_WAIT`; its "no free
slot" message now says both.

**Tap games in check / suggest**: a snapshot with `state.ui` entries marked `tap: true` and no player position reads
as turn-based. `play check` with no `play` section checks it as `turn` and offers the ui entries as the choices;
with `play.choices` / `play.yourTurn` set, it checks what those expressions give. `play suggest --write` writes
`choices` (label = text + [id], rect, legal = !disabled), `pick: "click"`, `yourTurn: "true"`, `screenText` and
`gestures`.

**From the first two testers' notes**
- `pick <words>`: an exact label (also without its ` [id]`, or the id) beats whole words, which beat a substring
  (`pick Rooms` took "room: Restrooms" over the tab "Rooms [build_tab_rooms]").
- `wait 60 quiet` in the turn profile runs its full time (only a dialogue, a scene change or the game ending stop it);
  `play.waitWakes` (`["turn", "choices", "dialogue", "scene", "over"]`) sets it for every wait. A tycoon's choices change
  every few seconds, so plain waits ended after 3-4 s. The order card and brief say so, and to keep one wait to ~60 s.
- `scroll down [n] in <choice>` / `at x,y` aim the wheel; with a clipped choice listed it goes over that choice's list
  (it used to scroll the 3D map under an open sheet).
- Choices with `clipped: true` / `visible: false` / `hidden: true` show `(clipped: scroll to it first)`; a click pick
  refuses them, `scroll to` wheels until they show (it said "on screen already"). The suggested `play.choices` for
  `state.ui` passes `clipped` through.
- Turn games settle shots by 1 s by default (`play.shotSettle`).

**Smaller**: `play shot --settle [S]` (and `look --shot --settle`, `play.shotSettle`) runs the game until two pictures
in a row match (at most 1.5 s), so a sheet sliding in after a tap is whole in the shot. `eval --width N` / `--full`
widen the 200-character cut of printed values.

**Adoption steps**
1. Nothing required: restart (the Godot adapter already sends touch, including moves).
2. *Optional*: `"launch": {"env": {"APPDATA": "{tmp}/<game>-{session}"}}` instead of setting APPDATA by hand before
   `play start` (also keeps test streams apart: `{slot}`).
3. *Optional*: `play start --setup "call start_level <id> <money>; call stars_live"` + `play brief`/`play batch` as
   they are, or keep starting sessions yourself and use `play brief --started <name>`.
4. *Optional*: `WITNESS_PLAY_SLOTS=2` next to a high `WITNESS_MAX_PROCS`.
5. *Optional*: `"waitWakes": ["dialogue", "scene", "over"]` for a game where it is always your turn; `clipped: true` on
   `state.ui` entries outside a scroll list's view (and `clipped` in a hand-written `play.choices`).

## 0.7.16 (2026-11-03)

From The Fort's map1c playtest (6.59× real time, but the report put 62% of the time on "the Witness adapter"):
profiled at a busy wave, that bucket was mostly Chrome flushing the game's 2D canvas drawing to the GPU after each
frame (`FinalizeFrame`, ~2.35 ms of a ~2.6 ms yield): the game's real draw cost, not Witness's.

**Honest time split**
- JS adapter step replies add `browser_ms` (time in the per-frame yields: the browser drawing/compositing the frame);
  `ms` and `game_ms` keep their meaning.
- Play reports: `pace.time.browser` (and `orders[].wall.browser`); `adapter` no longer includes it. report.md reads
  e.g. "the game's own code 56%, the browser drawing its frames 27%, the Witness adapter 5%…". Older adapters report
  `browser: null` and the old meaning.
- The slow-game note counts browser drawing as the game's cost.
- Witness's own per-frame work at a busy Fort wave: ~0.4-0.5 ms (about 5%). The per-frame video check no longer walks
  the page (`getElementsByTagName`).
- Speed is unchanged (2.05-2.12× before and after, same replay inputs and state hashes). Yielding less often would be
  faster but changes when game-queued tasks run, so it isn't done.

**Adoption steps**
1. Nothing required: restart. `launch.inject` games get the new adapter automatically; vendored copies should
   re-copy `adapters/js/witness.js` for `browser_ms`.

## 0.7.15 (2026-11-03)

From The Fort's map1b playtest: on the RTX 4060 it still ran at ~0.25× real time, and the slow note blamed software
rendering. Profiling a copy at busy waves (30-37) found the cause in Witness: the JS adapter pins every 2D canvas to CPU
raster (`willReadFrequently`, for pixel-stable shots), so in 0.7.14 the GPU only helped WebGL.

**2D canvases stay on the GPU in GPU sessions**
- With launch.gpu on (playtests by default), the CLI tells the page `witness_gpu_canvas=1` (adapter setting
  `gpuCanvas`): 2D contexts are no longer pinned to the CPU, and screenshots read a copy so the game's canvas never
  sees a readback. Software sessions are unchanged.
- The Fort, busy wave, speed 2: 22-26 → 7-9 ms a frame; a `witness play` run went from ~0.6× to ~1.9× real time,
  with the same final state hash and replay inputs.

**Where the time goes**
- Step replies from the JS adapter carry `ms` (wall time in the page) and `game_ms` (inside the game's own timers,
  step handler and rAF callbacks).
- Play reports: `pace.time` in report.json (game code / adapter / round trips / observing, seconds), a `time:` line
  in report.md, and `orders[].wall` per order (`{seconds, game, witness}`). Left out of live/watched sessions.

**Slow-game note**
- "(software rendering?)" only when the renderer really is software. On a real GPU: "(rendering on the GPU; the game
  itself is slow here: its own sim and draw take N% of each step)", or that the rest is Witness's own work.

**Adoption steps**
1. Nothing required: restart to pick up the plugin. Games using `launch.inject` get the new adapter automatically;
   games with a vendored witness.js should re-copy `adapters/js/witness.js` to get `gpuCanvas` and the step timing.
2. *Optional* (The Fort): `play.lazyDraw` (draw only a step's last frame) and assigning entity ids at spawn rather than
   inside `snapshot()` (so replays keep the same ids).

## 0.7.14 (2026-11-02)

From The Fort: SwiftShader (software WebGL) made agent playtests run at 0.35-0.5× real time. Browser games can now
render on the machine's real GPU, and agent playtests do by default.

**Playtests use the GPU by default.** `witness play start` (so `play batch` testers too) on a Chromium game with no
`launch.gpu`, `--gpu` or `WITNESS_GPU` set renders on the GPU (high-performance) when there is one: playtests compare
state, not pixels. No usable GPU → SwiftShader after all (said once); a game open → software, as below. Opt out with
`"gpu": false` or `WITNESS_GPU=0`. Tests, doctor, look and shots keep SwiftShader unless asked.

**Real-GPU rendering (Chromium): `launch.gpu`**
- witness.json `"launch": {"gpu": true}` (or `"high-performance"`: the discrete GPU; `"default"`: the GPU the OS
  picks; `false`, the default: SwiftShader as before, the same pixels on every machine). `--gpu [high-performance|default]`
  on every command that launches a game (`play start`, `play batch`, `test`, `doctor`, `shot`, `look` …; bare =
  high-performance) and `WITNESS_GPU=1|high-performance|default|0`; order `--gpu`, then `WITNESS_GPU`, then witness.json.
  A bad value fails before anything launches, naming where it came from and the valid values. `--gpu` on a non-browser
  game is refused; `WITNESS_GPU` there is ignored.
- Chromium args: Windows ANGLE D3D11 (+ `--force_high_performance_gpu` for high-performance), macOS Metal, Linux ANGLE
  default + `--enable-gpu`; the GPU blocklist is ignored and SwiftShader stays enabled as the fallback
  (`--enable-unsafe-swiftshader`), so a machine whose GPU can't be used still gets WebGL. Software-mode args are
  unchanged. Firefox / WebKit ignore the setting with a one-line note.
- After the page loads Witness prints the WebGL renderer once: `▸ GPU rendering: NVIDIA GeForce RTX 4060 … (screenshots
  may differ by machine/driver)`, `⚠ asked for the GPU but got SwiftShader: …`, or `⚠ asked for the GPU but WebGL is
  unavailable in this browser …`. Never a failure. `play start` relays the line as the session starts. It is in
  `web.gpu` (expressions), doctor (a line, and `summary.web.gpu` in JSON), `test --json` (`summary.gpu`), the play
  report (`gpu` in report.json, a line in report.md) and the replay header.
- Owner protection: each launch checks the gaming probe (the one behind `WITNESS_MAX_PROCS_GAMING`, still on when that
  cap is 0). With a game open GPU mode falls back to software: `a game is open (Game.exe): using software rendering so
  the playtest doesn't take the GPU from it (WITNESS_GPU_WHILE_GAMING=1 to override)`. `WITNESS_GAMING_PROBE=0` turns
  the check off.
- Pixels: really on a GPU, "match" steps, `test --repeat` and doctor's determinism check default to ±8 per channel
  (software, including SwiftShader after all under `--gpu`: ±2) and say so once; `--shot-tol` / `"shotTol"` always
  win. `shot --save-ref` tags the PNG with how it was rendered; `shot --diff` notes a baseline from the other mode.
- Replays compare state, not pixels: `witness replay` prints one line when the recording and the replay rendered
  differently, nothing else changes.
- Measured on a laptop (RTX 4060 + Intel Arc): The Fort 20 game-seconds in 10 s with `--gpu` vs 32 s in software; a
  WebGL test page 175 → 0.9 ms/frame. Plain 2D canvas pages gained nothing: measure with `witness measure perf`.

**Adoption steps**
1. Playtests: nothing to do; they now use the GPU when one is there. The Fort: *optional* `"gpu": true` in `launch`
   so its tests and shots render on the RTX 4060 too. Screenshot "match" steps then use ±8 unless `shotTol` is set; baselines saved in
   software mode still compare (with a note). While the owner has a game open it renders in software by itself.
2. Everyone else: nothing required; tests stay in software. `"gpu": false` keeps playtests in software as well.

## 0.7.13 (2026-11-02)

From The Fort's v11new / v11late playtests: the DOM HUD was missing from shots, testers couldn't tell when a sound
played, the `powers` stat was cut off, "choose 1; fight …" failed when no commendation came, a closed laptop read as
GAME CRASHED, and a slow (software-rendered) machine made orders take many minutes.

**Shots show the page's own buttons**
- `play shot`, `look --shot` and key-moment shots choose per shot: on `play.shotCapture: "auto"` (default) the screen
  when the page has buttons or text over the canvas or within 24 px of it, else the canvas. `"screen"` / `"canvas"`
  force one; anything else fails the session start with the choices. DOM pages with no canvas and an explicit
  `launch.capture` keep theirs. `play shot` / `look --shot` say which was used (`captured the screen: the page has 4
  buttons/text over or next to the canvas ("LOCK ON", "FRAG", …)`); report.json shots record `capture`. The screen
  capture skips the `--safe-overlay` drawing.

**Sounds for testers who can't hear**
- After an order the events line ends with `sounds: deny, hit ×3`, `sounds: 2 played` or `sounds: none`. Names come
  from `witness.sound(name)`, `state.sounds` (names since the last snapshot, a growing list, or a rolling list with
  `state.soundCount` / `sounds: {count, recent}`), or log lines `sound: deny`, `[sound] deny`, `witness.log("sound",
  "deny")` (taken out of the game-log events). Without names the JS adapter's new `perf.audio_started` counts started
  sources (reset on reset). `sounds: none` only shows on a game that has reported sounds before.

**Long stats**
- A `play.stats` value over 24 characters (40 for `score`) gets its own line(s) under the header, wrapped at 100 and cut
  at 300 (`look --full` shows all). Topdown, platformer, fps and defense views.

**`choose` with nothing open**
- `choose <n|words>` with no dialogue (and no `state.choices`) open is skipped with a note (`↷ skipped choose 1: no
  dialogue open`) and the chain goes on; `choose 1 if open` (if any / shown / offered…, last two words only) says so
  outright. A dialogue that is open without the option still fails.

**Sleep, closed browsers, crashes**
- A dropped connection after host sleep (a 2 s timer that wakes far too late, or the wall clock jumping past the
  monotonic one) ends as SESSION INTERRUPTED, not GAME CRASHED; a step that timed out across a sleep isn't "not
  responding". A browser that goes away with no game error is BROWSER CLOSED, a native exit 0 with no error "exited".
  A page `crash` event (renderer died), a recent game error, or a fatal line / stack frame in the last 5 s of output stay
  CRASHED.

**Slow machines**
- Step waits scale with the measured speed (3× ms per frame; at most 1 s a frame until ≥ 60 frames over ≥ 2 steps are
  measured; a slow first step, a shader compile, is dropped; spikes count at most 10×). Speed counts the stepped `dts`.
  A game under half real time on two trusted steps notes it once (`the game runs at 0.08× real time here (software
  rendering?)`), and a play reply adds how long a 25 s order takes. One `do` answers within 300 s of wall time
  (`WITNESS_PLAY_DO_WALL`), and the client prints `▸ still playing` each minute. Runner step chunks are 120 frames.
- A command waiting on a slot held by a playtest daemon names it: END it first (`witness play end -s <name>`).

**Adoption steps** (The Fort)
1. Nothing required. Its reset scenes (incl. `late`), params, calls, `state.command.powers`, `hvt` entities, the
   `powers` stat, profile `defense` and `tap:target` attacks work as before.
2. Shots now include the DOM HUD (`play.shotCapture` is `"auto"` by default); set `"canvas"` for the old shots.
3. *Optional:* name sounds for testers: push names to `state.sounds` or call `witness.log("sound", "deny")`. Copy the
   0.7.13 `adapters/js/witness.js` for the unnamed `sounds: N played` count and `sounds: none`.
4. The `powers` stat now wraps in full; nothing to change. `choose 1` after a commendation that didn't come is skipped
   instead of failing the chain.

## 0.7.12 (2026-10-30)

The owner's rule, via Embervale: "if i have a game open im playing … only allow 2 so i can keep playing my game".

- **A lower machine-wide cap while a game is being played.** Whenever a game is open, the heavy-process budget is
  `min(WITNESS_MAX_PROCS, WITNESS_MAX_PROCS_GAMING)` (default 2) and browsers `min(WITNESS_MAX_BROWSERS, 2)`. It is
  checked at every launch and while waiting: running games and browsers finish, new ones wait. Applies to test, doctor,
  play daemons, batch testers and browsers. `play batch` says when a game lowered its tester count.
- **Game detection:** a running exe under `steamapps\common\`, `Epic Games\`, `GOG Galaxy\Games\`, `GOG Games\`,
  `XboxGames\`, `EA Games\`, or `Desktop\Embervale.exe`; crash handlers, launchers, helpers, updaters, anti-cheat,
  redistributables and tray tools that live under game folders (Lossless Scaling, Wallpaper Engine, SteamVR, the Epic
  launcher's subprocesses) don't count. `WITNESS_GAME_RE` / `WITNESS_GAME_EXCLUDE_RE` add or remove paths. The scan
  (~0.3 s on Windows via CIM, no window) is shared machine-wide for 30 s (`gaming.json` in the budget folder); a failed
  scan counts as no game. `WITNESS_MAX_PROCS_GAMING=0` or `WITNESS_GAMING_PROBE=0` turns it off.
- The waiting line names the game: `▸ waiting for a free slot: a game is open (Hades.exe), so the limit is 2
  (WITNESS_MAX_PROCS_GAMING) …`. While a game lowers the cap, a command that holds every slot itself waits instead of
  failing at once (the game may close).

**Adoption steps**
1. Nothing required. Embervale can stop lowering `WITNESS_MAX_PROCS` by hand while the owner plays.
2. *Optional:* `WITNESS_MAX_PROCS_GAMING=1` for a tighter cap, `WITNESS_GAME_RE` for games installed elsewhere.

## 0.7.11 (2026-10-28)

From Euchre Unleashed's adoption of 0.7.10 (pure-DOM iPhone web card game: 197 tests green twice in a row, but only
with its own workarounds). Each workaround is now built in.

**CSS animations started between frames**
- An animation started by a call, an input listener, boot code or an async callback is held on the virtual clock the
  moment it exists, not from the end of the next frame. `element.animate()` is hooked; a MutationObserver plus
  `animationstart` / `transitionrun` listeners catch CSS ones before the browser draws them; a call answers after
  their start events went out; a step catches any left before its first frame. The first screenshot shows it at its
  virtual start in every run, so a game-side "freeze new animations" hold isn't needed. Animations count their time
  from the virtual time they were created at.

**`witness.dom.tap` / `tappables`**
- `dom.tap` on a touch device (`ontouchstart` in window, or `maxTouchPoints > 0` in an engine without `TouchEvent`,
  e.g. WebKit, where the events are plain `Event`s carrying `touches` / `changedTouches`) sends `touchstart` /
  `touchend` first, then the mouse events and `click`, none of them when the page cancels the touch, as an iPhone
  does. A game's own touch pair before `dom.tap` now doubles the touch.
- `tappables()` also finds `[tabindex]` (not -1; not a canvas, media or a dialog / log / region role), an element
  given `el.onclick = …` / `ontouchend` … in code, and one that sets `cursor: pointer` in its own style rule or inline:
  cards in a pointer hand each count (the delegating hand gives way to them), children that only inherit the cursor
  don't. `tappables({root, elements: true})` adds `el` to each entry, for `witness.dom.tap(c.el)`.

**WebAudio: identical audio across `--repeat` passes**
- A context made mid-test (on the first tap) or resumed after a freeze keeps its 128-frame quanta on the reset's grid,
  including right after an audio capture, so one-shots timed from `currentTime` land on the same sample in a pass
  where the context already existed (they were up to 127 samples apart). A running context at `currentTime` 0 reads
  half a sample like every other boundary; a suspended one still reads 0.
- `decodeAudioData` takes no simulated time: a frame or a call doesn't end while a decode it started is pending, so a
  buffer decoded on a tap is ready on the same frame every run (sounds played from it were sometimes missing). After
  10 s of real time it goes on with a `decode-late` warning.

**Tests**
- `--shot-tol N` (witness.json `"shotTol"`, default 2) now applies to `witness test --repeat` and `"match"` steps as it
  did to `doctor`; pixels that differed within it get one note line per test.

**`witness play`: pages taller than the screen**
- New `scroll` order (any profile): `scroll down|up [n]` (n × `play.scroll.step`, 200 px of wheel), `scroll top|bottom`,
  `scroll to <n|words>` (brings a choice clear of fixed bars: through `play.scroll.call` if set, else a read-only page
  measurement plus recorded wheel input, else the choice's `rect`). Answers say where the page is.
- A pick a finger couldn't make fails with the reason and the fix: a call answered `blocked by …` / `off screen`, a
  `click` pick whose rect is off a declared screen, or a `click` that changed nothing on a measurable page (`covered
  by the fixed bar at the bottom (#tabs): scroll down 1 (or "scroll to save current look"), then pick again`). A
  full-screen overlay says `close it first` instead.
- Orders may answer `status: "eval"` (protocol): the daemon runs the page measurement for them.
- The JS adapter's `wheel` input now scrolls like a browser unless the page cancels it: the nearest scrollable
  ancestor under the point, else the page (not a root with `overflow: hidden` / `clip`), at once in whole pixels.
  Wheel events may carry `x`, `y`. `witness.dom.scrollBy` is new.

**Adoption steps**
1. Re-copy `adapters/js/witness.js` (the version note says when).
2. *Euchre and other DOM games:* drop the game's own "freeze new animations" hold; drop the touch pair the harness sent
   before `witness.dom.tap` (tap sends it now: keeping it taps twice); remove `--no-audio` and `--no-shots` from
   `--repeat` runs; replace hand-written card lookups with `witness.dom.tappables({elements: true})` and tap `c.el`.
3. Re-baseline snapshots that hold `tappables()` (`choices`) on pages with other focusable or `cursor: pointer`
   elements: the list can gain entries (pointer cards instead of their hand).
4. A canvas game on a scrollable page that doesn't cancel wheel events now scrolls under witness, as it would for a
   player: call `preventDefault()` in its wheel handler, or lock the root with `overflow: hidden`.
5. *Optional:* testers of long pages get `scroll`; set `play.scroll` (`{"step": 300}` or `{"call": "scrollToChoice",
   "args": ["id"]}`) if the defaults don't fit.

## 0.7.10 (2026-10-28)

From Euchre Unleashed's loadouts round.

- **`measure ui` no longer crashes on a big element** ("Maximum call stack size exceeded" on a shop preview with a
  large card image at DPR 3): the gradient-text check spread every ink pixel into `Math.min(...)`, which overflows at a
  few hundred thousand. Those spots are loops now (and the text-row grouping is iterative). A single element the
  contrast check still can't handle is reported as `contrast not measurable, couldn't measure (…)` with its rect, not a
  crash of the whole screen.
- **`witness.dom.text(root?)`** (new): a panel's visible text with aria-hidden / `hidden` parts left out (decorative
  minis no longer read as "D T"), for `state.screenText`.
- **`witness.dom.tappables()`** names a button by its `aria-label` first, then its visible text without aria-hidden
  parts; skips aria-hidden elements; labels a text field `Loadout name [text field: Night Owl]` and marks it
  `input: true`.
- Play testers are told that a several-word value inside an order goes in single quotes (`call rename 'Night Owl'`);
  unquoted, each word is its own argument.

**Adoption steps**
1. Nothing required for `measure ui`.
2. *Optional, DOM games:* re-copy `adapters/js/witness.js` and build `state.screenText` with `witness.dom.text(panel)`;
   tappables labels may change where buttons have an `aria-label` (re-check tests that match choice labels).

## 0.7.9 (2026-10-22)

A back-compat fix, reported by Euchre Unleashed.

- **A newer CLI no longer fails every test of a game with an older vendored JS adapter.** Since 0.7.5 a browser game
  without a reset handler was reset by reloading the page, then sent a reset marked `reloaded`. An adapter copy from
  before 0.7.5 refuses that ("this game has no reset handler"), so every test failed. The reload way is now used only
  when the adapter says it takes it (a new `reload` capability in the hello); an older copy gets the old way (a fresh
  page per test) and its tests pass. `launch.reset: "reload"` with an old copy says to re-copy the adapter.
- **The CLI says once when the game's adapter copy is older than itself**: `⚠ the game's witness.js is from Witness
  0.7.8 or earlier, older than this CLI (0.7.9): it works, but re-copy adapters/js/witness.js (or run witness init)
  for the newer features`. The JS adapter's hello now carries `witness: "<release>"` (a core test keeps it equal to
  package.json). `WITNESS_QUIET_ADAPTER=1` hides the note.
- A browser test keeps a copy of the 0.7.4 adapter and runs a game on it under the current CLI.

**Adoption steps**
1. Nothing required: games with an older vendored `witness.js` work again. Re-copy `adapters/js/witness.js` when
   convenient (the note says when); copies from 0.7.9 on are recognised.

## 0.7.8 (2026-10-22)

From Euchre Unleashed's 1.2.0 release (pure-DOM iPhone web card game: 362 Witness tests and Sonnet play batches on
0.7.3).

**Tests: page checks, waits and a per-test clock**
- `expectPage: ["document.querySelectorAll('#actions .abtn').length == 3"]`: each expression runs in the game
  (protocol `eval`, so a browser game reads its DOM) and must be truthy; a failure shows `page <expr> — got 2` or
  `— threw: <message>`. `evalAs: {"btns": "<js>"}` names a page value that this and later steps' `expect` / `until` /
  `probe` / ranges read (`"expect": "btns == 3"`); helper names (`count`, `state` …) are refused. An adapter without
  `eval` fails the test once, clearly. No more harness `mark` calls to check the page.
- `{"until": "state.phase == 'bidding'", "timeout": 5}` steps (every `every` frames, default 1) until its
  expressions hold, failing at `timeout` (default 10 s) with the expression, the frame window and the last value;
  `untilPage` waits on a page expression. Its `call` / `input` run first, its `expect`s once met; `res.untils` has the
  frames. With an `until` or `after` step, a test's point steps run in file order: no `at` = right after the step
  before, `"after": 0.5` = 0.5 s after it (or after the until was met), `at` stays absolute (an error, phrased by
  cause, when a step's `at` is earlier than the steps before it). Tests without them behave as before.
- A test's `"epoch"` (or `"now"`: ISO date/time, `"today"`, ms) starts the virtual `Date` there for every reset that
  test makes (begin, measure steps, reloads); `res.epoch` reports it. The next test without one goes back to
  witness.json `clock.epoch`, else the adapter's own configured start (new optional `hello.epoch`: the JS adapter's
  `WITNESS_CONFIG.epoch` / `?witness_epoch=` / `WITNESS_EPOCH`), so results don't depend on test order.
- Warnings for two easy mistakes: an `expect` beside a `call` sees the state after the call; an input's `@t` inside a
  step is relative to the step (`{"at": 1.3, "input": "dom:tap:196,40@1.4"}` taps at 2.7 s). Only items that really
  start at or after the step's `at` warn (a tap's release, a hold's end and drag moves don't).
- `--repeat` on a game without `reset`: audio captured at different sample rates across passes compares correctly
  (fixed by 0.7.6's tap rate; the repeat path is now covered by a test).

**Browser**
- `launch.media` `{"reducedMotion": "reduce", "colorScheme": "dark", "forcedColors": "active", "contrast": "more"}`
  (`--reduced-motion`, `--color-scheme dark|light`) is emulated by the browser, so `matchMedia` and `@media` rules
  both see it; expressions read it as `web.media`, doctor checks the page sees it, play replays record it and
  `witness replay` warns when it differs.
- `launch.callTimeout` / `WITNESS_CALL_TIMEOUT` (seconds, default 60) for slow `call` / `eval` (cold WebKit under
  load). The timeout error names the call and its args; the JS adapter answers a new out-of-queue `busy` query, so it
  also says which command the page is still in and whether a promise the game returned never resolved.
- `witness.ready()` / `start()` give each picture at most 2.5 s (`each`): WebKit's `decode()` can stay pending
  forever; logged once as a warning.
- `dom:tap` on a desktop viewport is sent as a mouse click at the same point (warned once) instead of failing.
- Playwright is found from the config's folder, `WITNESS_PLAYWRIGHT`, the current folder, the Witness install, then a
  global install (`npm root -g`, `NODE_PATH`); the error lists where it looked. A config in the temp folder works.
- `witness clean` may prune some folder's `witness/shots` / `witness/replays` outside the project (a temp-folder
  config); any other outside folder is still refused, manifest or not.
- Play sessions capture no audio (`?witness_audio=0` / `WITNESS_AUDIO=0`, `WITNESS_CONFIG.audioCapture: false`); every
  AudioContext's clock and `ended` events run exactly as with capture. `play.audio: true` keeps it.
- The DOM-page flag is `web.domPage` (it had overwritten the `web.dom()` input method).

**Play**
- Texts no longer clipped at 220 / 140: dialogue, notice and menu show up to 600 characters, screen text 1200
  (`play.textCap`, a number or per field); a longer one ends `…" (cut, N more chars; look --full)`, and `look --full`
  shows it whole, events and game-over lines included. `--json` is always uncut.
- `state.screenText` (a string or lines; or a `play.screenText` expression): the whole readable text of the screen (a
  results panel, a rules page) as its own `screen text:` line, so a tester doesn't call a full panel empty.
- `choose` / `pick` count a changed notice as the answer (`chose 6) "Hint": notice changed → "…"`), even when the
  bubble fades within half a second; a notice whose numbers alone tick (`Your turn: 9s` → `8s`) doesn't count.
- Each playtest writes `witness.run.json` (the session's config: absolute launch paths, `launch.server` kept, no
  build step, tests / shots / replays relative to the folder) and a build fingerprint (the page at `launch.url` plus
  the same-origin scripts, styles and imports it loads, inline module scripts' too, dev-server runtime skipped; or the
  launched files) in the replay header and report.json. report.md's replay commands use it, so they work after a
  batch's per-run config is gone; `witness replay` warns `⚠ the build changed since this playtest (/js/cards.js
  changed)`.
- `play batch --dry-run` prints each tester's claude command and its whole brief.

**Adoption steps**
1. Nothing required. Playtest observations are longer (600-character texts); set `play.textCap` lower if a profile
   gets too wordy.
2. *Optional, Euchre:* replace the harness `mark` workaround with `expectPage` (DOM checks such as button counts and
   panel text) and `evalAs` for values later `expect`s compare; then drop the `mark` call from the game.
3. *Optional, Euchre:* replace fixed-time steps that wait for AI turns or animations with `until` / `untilPage` steps
   plus `after` offsets, and keep the remaining `at`s in time order.
4. *Optional, Euchre:* tests that depend on the date (daily deals, streaks, holidays) set `"epoch": "2026-12-24"` on
   the test instead of one witness.json-wide `clock.epoch`.
5. *Optional, Euchre:* drop its `matchMedia` stubs and CSS rewriting for reduced motion / dark mode; set
   `launch.media` (or pass `--reduced-motion` / `--color-scheme dark`) and check `web.media` in expressions.
6. *Optional, Euchre:* expose `state.screenText` (the visible panel's `innerText`: tournament results, rules) so play
   testers read whole panels; slow WebKit runs can set `launch.callTimeout: 120`.

## 0.7.7 (2026-10-21)

From The Fort's 0.7.6 adoption and its 139-minute wave-100 playtest.

**Doctor finds code running on real time** (JS adapter, browser)
- After the takeover, the adapter notices game code that runs between frames while Witness isn't driving it: seeded
  random, clock reads, rAF registration, 2D canvas / WebGL draws. Doctor watches the page idle for 2.5 s too
  (`--realtime-wait <s>`, 0 = off) and warns: `game code ran N times on real time between frames (first at
  game.js:120 idleBake)`: usually a timer made before Witness took over. A warning, never a failure.
  `perf.realtime` carries the sites; `WITNESS_CONFIG.realtimeWatch=false` turns it off.
- Doctor suggests `"launch": {"inject": true}` when inline classic scripts ran before the adapter (a script that only
  sets `WITNESS_CONFIG` doesn't count). GUIDE §1/§1b now recommend inject for classic-script games.

**Skip drawing unobserved frames (opt-in) for long playtests**
- Protocol `step` takes an optional `"draw": "last"` hint: only the final frame will be observed (adapters that
  don't know it ignore it). Only `witness play` sends it, with `play.lazyDraw: true` or `play start --lazy-draw`
  (not tests, replays or `--watch`). Shots always follow a drawn final frame.
- JS: `witness.drawing` (false on the skipped frames) and `witness.draw(fn)`; C++: `witness_drawing()`.
  `perf.lazy_draw` reports reads, skipped frames and seeded-random calls; the report shows how much was skipped.
- Doctor, when lazyDraw is on or the game reads `witness.drawing`, replays run A in hinted steps and compares state,
  digest, audio, the picture and the number of seeded-random calls: `✔ lazy drawing safe`, or `⚠ drawing changes
  game state … lazyDraw unsafe`, `⚠ draw() reads Math.random …`, or `lazy drawing not exercised` (doctor now takes
  `--scene` / `--params` to reach the scene that draws).

**Play**
- Defense (and moveless topdown) fights are one row per engagement in the report: the order, who it was against
  (`Grunt ×3`), how many fell, damage dealt / taken, and won / lost / held / broke off. No more one row per tap.
  Ranged and tap kills count; `report.json` stats gain `fightsHeld`.
- `choose` / `pick` honour `state.dialogue.ready: false` (waits up to 2 s, then presses once). Without it, `choose`
  presses again every 0.25 s for up to 1 s while the same dialogue stays open and nothing changed (game frames,
  recorded input). A dialogue that closes or changes during the wait fails the order and presses nothing.
- `state.lastHit = {by, type?}` (or a string, or `player.lastHit`) names non-entity damage: `took 3 damage from Bomber
  bomb`, `YOU DIED (killed by Bomber bomb)`, in the report too. Only a lastHit that changed with the hit is trusted.
- The wake line when a dialogue stops an order chain says what to do: `stopped fight: a dialogue opened (choose 1-3,
  then give your orders again; 1 queued order not run)`.

**Adoption steps**
1. Nothing required. Browser doctor runs take 2.5 s longer (the idle watch).
2. *Optional, games with inline classic scripts:* if doctor warns about real-time code or suggests inject, set
   `"launch": {"inject": true}`.
3. *Optional, turn/defense games:* expose `dialogue.ready` during a pick lockout, and `state.lastHit` for damage no
   entity deals (update it with every hit, or clear it).
4. *Optional, long playtests:* gate drawing on `witness.drawing !== false` (or `witness.draw(fn)`), keep updates,
   audio and anything that touches state or the seeded random OUT of draw, set `"play": {"lazyDraw": true}`, and run
   `witness doctor` (with `--params` to reach gameplay) until it prints `✔ lazy drawing safe`.

## 0.7.6 (2026-10-21)

From The Fort (a single-file canvas tap-to-shoot fort-defense web game) adopting 0.7.5.

**WebAudio determinism (JS adapter)**
- A source node's `ended` event runs on the virtual clock: Witness computes each voice's end (start + the buffer's
  playable length over offset/duration/`playbackRate`/`detune`/`loop`, or its `stop()` time) and fires `onended` /
  `addEventListener("ended")` handlers after the render of the frame that reaches it, the same frame every run, never
  before the sound was rendered. The browser's own (unevenly timed) `ended` is ignored; a closed context's sources
  never end. Live-voice counters (`src.onended = () => live--`) no longer drop different sounds in different runs.
  `WITNESS_CONFIG.virtualEnded=false` (or `?witness_virtualEnded=0`) turns it off.
- A context created mid-run measures from the reset (it measured from page load, so frames on a 128-frame render
  boundary rounded differently between passes). Closed contexts leave the capture at the next reset; with no context
  yet, the capture uses the rate a context would get (the first step of pass 1 was 4410 frames, pass 2 4800).
- Audio compares with a per-sample tolerance: `--audio-tol` on `test` and `doctor` (witness.json `"audioTol"`,
  default 1e-5: Chrome's compressor/convolver differ by ~1e-7 run to run; 0 = exact). A match only within it is one
  `·` note per test, not a failure. A capture longer by one silent 128-frame quantum matches.

**A `defense` play profile** (`"play": {"profile": "defense"}`; `static`, `tower`, `tower-defense`, `stationary`)
- No movement: no move control needed (move keys are never pressed), movement orders are refused with the defense
  order card, guard/autofight off. The observation is the base hp, the game's stats and the enemies closest first
  (cells from the base, hp, BOSS/windup, `closing 2.5 cells/s (there in ~3s)`, screen position): no map or compass.
- Alerts go in the events line instead of waking the tester, and the base being hit doesn't wake (low hp, death,
  dialogues, the goal and errors still do). `fight enemies for 25s` waits for the next enemy on an empty field and
  ends on its time as a success (`✔ done: fought for 25s as ordered: 4 defeated, 2 still on the field`; in every
  profile now). `fight enemies when they come` waits for the next wave in any profile.
- `"attack": "tap:target"` / `"click:target"` (any profile) taps or clicks where the target is drawn: from the
  entity's `screen: [x, y]`, `play.screen` (an expression, or `"world"`) or `state.camera {pos, zoom, center?}`. Taps
  are ordinary recorded input; a target it can't place fails the fight with what to add. In a fight standing still, an
  enemy off the edge of the screen (a portrait phone over a wide field) is skipped for one in view, or waited for.
- `"move": false` / `"none"` in any profile: fights attack from where they stand.
- `play check`, the brief and the report fit defense games (no coverage map).
- A fight only counts an enemy as defeated if it saw it alive (a second `fight enemies` right after a cleared field
  no longer reports a remembered enemy as defeated).

**Play, any profile**
- `wait 5 quiet` (or `ignore`): only big events (death, low hp, a dialogue, the goal, an error, a scene change) wake
  it, and it runs its full time. `"alert": 0` / `"alerts": false` turns alerts off.
- A `call` the game answers with `false`, `{ok: false}`, `{legal: false}`, `{error: "…"}` or a throw fails with the
  game's reason; `null` is "done (no result)"; anything else is done and shown. Call answers show 800 characters
  (`play.resultChars`) and say when they were cut; `play look --full` shows the latest one whole.
- Backticks in `play.brief` become quotes (the brief tells testers a backtick breaks a command).

**Machine budget waits**
- The waiting line names each holder, its pid and how long it has held the slot
  (`the-fort: witness play _daemon b1 (pid 123, running 4 min)`), with a progress line every ~60 s.
- `test`, `doctor` and `play batch` wait up to 600 s by default (others stay at 90 s; `WITNESS_BUDGET_WAIT`
  overrides); a long wait says to run the command in the background. `play batch` queues for a free slot before
  starting each tester, so testers no longer give up after 90 s on a busy machine.

**Adoption steps** (written for The Fort; other games: only the ones that match)
0. Re-copy the JS adapter (`adapters/js/witness.js` and `witness.d.ts` into your `witness/` folder, or `witness init`):
   the ended/audio and CSS fixes live in it.
1. Drop the `transition:none!important; animation:none!important` style injection in `witness/fort.js`: CSS
   animations and transitions have run on the virtual clock since 0.7.5. Re-check screenshots once
   (`shot --save-ref` after looking) since DOM overlays now animate.
2. Drop the `AU.live` override (`Object.defineProperty(AU, "live", { get: () => 0 … })`): `ended` now fires on the
   virtual clock, so the game's own voice cap is deterministic. Then run `witness test --repeat 2` and `witness
   doctor`; the audio must match (a `·` note about tiny differences within `audioTol` is fine).
3. Switch `play` to `"profile": "defense"` and drop the `action:lock` attack and the F13-F16 `move` workaround: set
   `"attack": "tap:target"` (give enemies `screen: [x, y]` or the state a `camera`; for The Fort
   `st.camera = { pos: [0, 0], zoom: sc, center: true }` matches its render transform) or keep `"action:lock"` if
   lock-on is the intended play; remove `move`, `autofight: false` and `guard: false` (the profile's defaults), and rewrite the brief's battle rhythm around `fight enemies for 25s` and `wait N quiet`.
4. Drop the shop-in-`state.notice` workaround: call answers now show 800 characters (`look --full` shows all), so
   `call base` can return the armory list itself.
5. Return `{error: "why"}` (or `false`) from calls that fail (`buy` of a locked or unaffordable item, `research`
   that can't start, `theater` that can't switch) instead of a plain sentence: the order then fails with that
   reason instead of reading as done.
6. *Optional:* set `"audioTol"` in witness.json if your mix needs a looser (or exact, `0`) audio match.

## 0.7.5 (2026-10-21)

From the first real DOM/card-game test (Euchre Unleashed: a pure-DOM iPhone web game, 3 Sonnet testers, 5 matches).

**Fix**
- `witness play suggest` crashed on load (a raw newline inside a string since `play check` shipped). A core test now
  runs `node --check` over every source file, so a lazily imported command can't ship broken again.

**Turn-based / card / menu games: a `turn` play profile** (`"play": {"profile": "turn"}`; `card`, `menu`, `board`)
- The game lists `state.choices` (`{label, id, legal?, selected?, key?}` or plain strings); testers `pick <n|words>`
  (ties go to a legal move). `play.pick` says how a pick reaches the game: a recorded call with the choice's id, a
  click on its rect, its number key or its own key. A pick succeeds when the dialogue, scene, turn, choices or any
  other field changes and holds; a game answering `false` / `{ok:false}` / `{error}` fails it with the game's reason.
- `wait` runs until `state.yourTurn`, new choices, a dialogue, a scene change or game over (bare `wait` caps at
  `play.turnWait`, 30 s). The observation is a header from the game's own fields (`play.show`), YOUR TURN, and the
  numbered choices: no cell, map, near list or movement card; no "map knowledge reset" on scene changes. Brief,
  personas, `play check` conventions (choices, legal moves, turn, score) and the report fit turn games;
  `play suggest` proposes the profile when a snapshot has choices/yourTurn and no player position.
- `choose` also accepts a choice that only changed the game state (a CSS-class toggle): "chose 3) "Hard": state
  changed (difficulty), dialogue unchanged". In any profile it picks from `state.choices` when no dialogue is open.
- Screens settle before the tester sees them: after an order that changed scene/dialogue, and before `play shot`,
  the session steps (≤ 0.5 s) until the page reports no running animations.
- A notice and a log line with the same words become one event; call results show 400 characters
  (`play.resultChars`). Playtest replays record the clock epoch.

**Web / DOM games (JS adapter)**
- CSS animations and transitions run on the virtual clock (held, then driven frame by frame; `animationend` /
  `transitionend` still fire; `<video>` paused), so DOM screenshots reproduce. `WITNESS_CONFIG.animations=false`
  turns it off. `witness.animating()` / `globalThis.__witnessAnimating()` count running animations.
- `start()` waits for images (CSS backgrounds too) to decode and fonts to load first (`start({ready:false})` skips;
  `witness.ready()` on its own): the first doctor run no longer differs from later ones.
- Classic-script pages: `launch.inject: true` puts Witness in the page before any page script; or mark scripts
  `type="text/witness"` and call `witness.boot()`. New `witness.dom.tap(el)` (taps like a finger, reports what
  covers it) and `witness.dom.tappables()` (→ `[{label, id}]` for `state.choices`). See adapters/js/GUIDE.md §1b.
- Reset can reload the page: `launch.reset` `"auto"` (default: reload when the game registered no reset handler),
  `"reload"` or `"handler"`; storage is cleared unless `launch.keepStorage`.
- `"clock": {"epoch": "today" | "2026-06-15" | ms}` sets the virtual Date's start (pinned per run, recorded in
  replays); doctor prints a `clock:` line. Without it the old default (2026-01-01) stays.
- A page without a canvas says "browser (DOM)", is captured from the screen, and doctor no longer warns about it.
  The 300 s audio capture no longer warns unless something reads audio past it (play sessions never do).

**measure ui and doctor on phones**
- `measure ui` works for DOM/screen-capture games in one launch (CSS-px ui lists mapped onto the device picture;
  `--ui-scale` to force). With a device, min text defaults to 11 pt (`--min-text 14pt` works) and the safe area
  comes from its insets.
- New tap-target check: 44 pt iOS / 48 dp Android (`--min-tap N`, 0 = off) for `kind: "button"`, `tap: true` or a
  `role`; `hit` boxes, nested tappables counted once.
- Scroll containers (`scroll`, `parent`, `clip`) stop false "off screen / clipped" findings; gradient text
  (`fill: "gradient"`, or detected) reads "contrast not measurable" instead of failing.
- Doctor compares PNG screenshots with a per-channel tolerance (±2, `--shot-tol N`), reports count / bbox / max
  difference, and on failure writes A / A-again / diff PNGs (auto-cleaned).
- `--safe-insets 59,0,34,0` gives explicit insets; custom devices matching a known size get its preset;
  witness.json devices may carry `"safeInsets"`.

**Adoption steps**
1. Browser games with no reset handler now reload the page at each reset (before: the browser was relaunched). Set
   `"launch": {"reset": "handler"}` for the old behaviour.
2. DOM/CSS games: screenshots may change once, because transitions are now on the virtual clock. Re-save baselines
   (`shot --save-ref`) after checking them.
3. Phone `measure ui` runs: text between 11 pt and 2 % of screen height no longer fails, and a new tap-target
   section may appear. Add `tap`/`hit`/`scroll`/`parent` to `state.ui` where it helps.
4. *Optional:* turn/card/menu games: add `state.choices` and `state.yourTurn`, set `"play": {"profile": "turn",
   "pick": …, "show": [...]}`; run `witness play suggest` and `play check` to confirm.
5. *Optional:* `"clock": {"epoch": "today"}` for games with real-date countdowns; `launch.inject: true` for pages
   with inline classic scripts (then drop any hand-made deferral).

## 0.7.4 (2026-10-20)

Fixes from Embervale adopting 0.7.3.

- **Unknown flags are named, not silently ignored.** Any `--flag` no command knows prints
  `⚠ unknown flag --sead (ignored): did you mean --seed?` on stderr (the command still runs). `--t` means `--at` on
  every command except `window` (where `--t` is the time range): `shot --t 2 --diff …` used to shoot at the default
  1 s. A test checks that every flag the code reads is on the known list.
- **`play list` (and the batch-lock message) show local time.** They showed the stored UTC time with no label.
- **`witness clean` keeps recent playtests and can preview.** A playtest written in the last 24 hours stays even past
  `keep` (a judge may still cite its report); only `--all` or `play clean <name>` removes it. New `--dry-run` lists
  what would go and removes nothing. Configurable as witness.json `"retention": {"playtests": {"hours": N}}`.
- **Playtest files are written whole.** session.json and the machine-wide registry entries are written to a temp file
  and renamed, so a command reading one mid-write (a tester's order, `play list`) no longer sees half a file.
- CHANGELOG 0.7.3 adoption step 5 now covers games that map key names to their engine themselves.

**Adoption steps**
1. Nothing required. Scripts that relied on `shot --t` being ignored now shoot at that time.
2. *Optional:* `witness clean --dry-run` before a clean; set `"retention": {"playtests": {"hours": N}}` to keep fresh
   reports longer or shorter (0 = the old behaviour).

## 0.7.3 (2026-10-20)

An audit release: process safety on a shared machine, correctness fixes across the CLI, and adapter fixes. Each item
names the audit finding it closes (H = high, M = medium).

**Machine safety: a heavy-process budget, and no orphaned games** (a PC once crashed from ~100 headless browsers)
- Every launch (a game command or a headless browser; not `--attach`) takes a slot of a machine-wide budget first:
  `WITNESS_MAX_PROCS` (default 3; 0 = no limit) and, for browsers, `WITNESS_MAX_BROWSERS` (default 1). Slot files
  live in `<tmpdir>/witness-budget` (`WITNESS_BUDGET_DIR` moves it) and name their owner by pid and the OS start time
  of that pid, so a crashed owner's slot is taken back and a reused pid doesn't keep one. A launch over the limit
  says `▸ waiting for a free slot …` once and gives up after `WITNESS_BUDGET_WAIT` seconds (default 90, under the
  120 s an agent's Bash tool waits). Play daemons, `check` and `suggest` inherit it; `play start` waits for a daemon
  that is queueing and shows its waiting line; `play batch` never runs more testers than `WITNESS_MAX_PROCS`.
- (H4) A `die()` inside a running command now stops the game (graceful quit, then the whole process tree) before
  exiting; exit and SIGINT/SIGTERM/SIGHUP handlers clean up too. Games and dev servers are killed with their process
  trees (`taskkill /T` on Windows, the process group on posix; a game gets its own group on posix).

**play: never kill by PID alone; tester guards; one batch at a time** (H1, H2, H3, M2, M10)
- (H1, H2) `play end`/`stop`/`list --clean` kill a daemon or game only after it answered a `ping` on its token-checked
  port with its own pid (answered before the daemon's command queue, so a busy session still answers). An entry that
  doesn't answer is marked ended and its pid named, not killed (after a crash or reboot that pid may be another
  program); a slow one is left running. Entries from before the last boot aren't live, and stale entries no longer
  hold a slot against `WITNESS_PLAY_MAX`. Stopping a session that is still starting asks it to stop as soon as it's
  up, and says what happened.
- (H3) `play clean <name>` only deletes a playtest folder of this project (names `[\w.-]{1,40}`, not all dots).
- (M2) At most `WITNESS_PLAY_MAX_WEB` web-game sessions (default 1: each is a headless browser); a batch runs a web
  game one tester at a time. Batch testers run with `WITNESS_PLAY_TESTER=1` and may only run `play start`, `do`,
  `look`, `next`, `shot`, `note`, `end`, `status` and `orders` for their own session (`batch`, `clean`, `--force`,
  `--all` and another `-s` are refused). One `play batch` runs machine-wide (a lock in `<registry>/locks/`, taken
  over when its batch died). Help, PLAYTEST.md and the skill say to run a batch in the background.
- (M10) While a batch runs, `play start` doesn't prune old playtests; the batch prunes once at the end and its own
  reports always stay (they count toward `retention.playtests.keep`; `prune()` takes `keep: [folders]`). A tester's
  result ignores an older entry or report under the same name.
- (M11) `next` chains orders only as `next,`, `. Next` or a leading `next`: `talk to the next guard` and `fight next
  wolf` are one order again.
- (M12) `--cmd` (and `--config`) carry into `play brief`, batch briefs and report.md's replay commands; with `--cmd`,
  `--config <folder>` is the project root (a batch tester runs from an empty folder).
- Also: the Windows `.cmd` short command handles quoted orders (`"fight wolf"`); brief arguments with `$`, a backtick
  or a backslash are single-quoted; the idle timer can't end a session mid-command; on Windows the batch finds an npm
  install of `claude` (`claude.cmd` → its `cli.js`); `play start` and `play batch` say what retention pruned.

**CLI fixes**
- (H5) Decimal ranges work: `--t 0.9..1.3`, `--loop 0.5..4.25`.
- (H6) Multibyte UTF-8 split across TCP chunks decodes intact (the CLI's NDJSON reader, the play daemon and client,
  the batch, the JS adapter); a WebSocket handshake split across packets works, and one without a key gets a 400.
- (M1) A launch command that doesn't exist fails at once with the reason; launch errors and timeouts show the tail of
  the game's output (browser `[page error]` lines too); a dev server that exits fails at once.
- (M3) Named baselines: `shot --save-ref <name>` writes `witness/refs/<name>.png`, never pruned (commit it), and
  `--diff <name>` compares with it. `--diff` reads the reference before anything is written, and a shot whose output
  is the reference is refused (it used to overwrite it and pass).
- (M4) Pruning removes only what Witness wrote: its own output names in the shots folder plus files listed in a
  `.witness-generated` manifest (test step shots, also in subfolders, `--out` files and measure pictures); in replays
  only `*.jsonl` and their `.state.json`. A user's picture in witness/shots stays. A shots/replays folder outside the
  project, the project itself or the Witness install is refused with a warning. `test` says what it pruned.
- (M16, core part) `witness/movies` (Godot `--write-movie`): its `.avi`/`.png`/`.wav` files are pruned (retention
  `"movies": {"days": 3}`, `witness clean --movies`); the folder and its `.gdignore` stay. A launch creates the folder
  of a relative `--write-movie` path first (current Godot crashes at startup when it is missing), and `witness init`'s
  `witness/.gitignore` ignores `movies/*` but keeps `movies/.gdignore`.
- (M5) Flags that never take a value (`--json`, `--all`, every `--no-*`, …) no longer eat the next word
  (`witness test --json a.witness.json` runs that file); `--repeat`/`--auto` take a value only when it's a number,
  and so does `--fun` (`play note --fun "great jump"` vs `play end --fun 4`).
- (M6) Logs are read from the adapter before every reset (some adapters clear them on reset), so measure steps and
  doctor keep their errors; doctor lists the messages.
- (M7) On an adapter without `reset`, `witness test` gives every test a fresh game process (it ran them in one
  process on dirty state); `--attach` with several tests, `ab` with param/seed/scene/input variants, `heatmap` over
  several runs and `measure figure --of` refuse with a clear message instead of giving wrong results. PROTOCOL.md
  lists which commands need `reset`.
- (M8) PROTOCOL.md: `--attach` / `"launch": {"attach": true}` (there is no `witness attach`), TCP and WebSocket are
  the only transports (the stdio section is gone), and `meta` is a key name (`super`, `command`, `cmd`, `win`,
  `windows` are accepted for it).
- (M9) `witness init` copies no skills when Witness runs as an installed plugin; copies it does make are stamped with
  the version and CLI path, and `witness doctor` warns about an unstamped, other-version or broken copy.
- (M14) A replay whose last line was cut off (a crash) loads without it, with a warning; a bad line before the end is
  an error naming `file:line`; `witness replays` marks cut-short recordings.
- Also: `test --json` notes go to stderr; `--repeat` references are released after the last pass; `trace --xy --hist`
  draws x/y histograms; media errors in `measure` print as messages; `listen --loop` past the capture's end is a clear
  error; replay input goes in requests of at most 2000 events and about 1 MiB (Godot web's inbound buffer is 4 MiB).

**Adapters**
- (M13) Unity records one replay line per fixed step (`Time.fixedDeltaTime`), written at frame end; a frame's input
  goes on its first step (Input Manager) or last step (Input System), so FixedUpdate logic replays exactly (GUIDE §9
  lists the remaining limits). Godot C# records in `_PhysicsProcess`.
- End-state writers (`<file>.jsonl.state.json`, which `witness replay` checks): C# `Witness.WriteEndState`, Java
  `writeEndState`, Python `write_end_state`, Lua `write_end_state` (LÖVE: on quit), Rust `Recorder::end_state`, Go
  `(*Recorder).EndState`, Godot `Witness.stop_recording()` (also on window close), Godot C# `EndRecording()`, and the
  JS Node recorder on a clean exit. C++ has none yet. Godot writes it at the precision its snapshots use (at full
  precision every desktop Godot replay would end with a false "end state differs"). A close request the game cancels
  (`auto_accept_quit = false`) holds the frames after it, and a stale end state is deleted when more frames are
  recorded.
- (M14) C#, Java, Lua and Godot flush every recorded line (a crash used to lose up to 60 frames).
- (M15) Godot web: WebSocket buffers of 4 MiB in / 64 MiB out (64 KiB before), and a failed send is reported.
- (M16) Godot's template launches `--write-movie witness/movies/witness.avi` (it was `user://`), and `witness init`
  installs `witness/movies/.gdignore`; the GUIDE describes the file (an MJPEG AVI, tens of MB per minute).
- (M8) The Unity and Lua GUIDEs no longer mention `witness attach` or a stdio transport.
- Key names: C++, Rust, Go and C# report the OS key as `meta` (0.7.2: `super` in C++/Rust/Go); every adapter accepts
  `super`, `command`, `cmd`, `win` and `windows` as aliases (JS and Godot rejected `super`). Godot C# records mouse
  motion and the wheel like GDScript, and replays fractional scrolls.

**Tests:** `tests/core/run.mjs` (core regressions, with a tiny game), `tests/play/safety.mjs` (play process safety),
`tests/js-adapter/utf8-split.mjs` and `key-aliases.mjs`, all run by `node tests/run.mjs`;
`WITNESS_TEST_SKIP=play,web,python` leaves the heavy sub-suites out. The examples' copies of the Godot, Godot C# and
C# adapters are re-synced, and the Godot example writes and checks its replay's end state in CI.

**Adoption steps**
1. **Baselines move to `witness/refs`.** If you keep reference pictures in `witness/shots` for `shot --diff`, move
   them to `witness/refs/<name>.png` (or re-save with `witness shot … --save-ref <name>`), commit them, and use
   `--diff <name>`. Pictures you put in witness/shots yourself are no longer pruned, but that folder is scratch output
   (ignored by git).
2. **Parallel runs share a budget now.** By default one machine runs at most 3 Witness games/browsers, 1 of them a
   headless browser; more launches wait up to 90 s, then fail with `no free slot`. A CI box or script that runs more
   in parallel on purpose: set `WITNESS_MAX_PROCS` / `WITNESS_MAX_BROWSERS` (0 = no limit), or
   `WITNESS_BUDGET_WAIT=<seconds>` to queue longer (with a Bash timeout to match). Playtests: a second web-game
   session needs `WITNESS_PLAY_MAX_WEB=2`.
3. **Skill copies:** if `witness init` copied skills into `.claude/skills/witness*` and you use the installed plugin,
   delete the copies (the plugin provides current ones). Without the plugin, delete them and re-run `witness init`
   (it keeps your other files) to get 0.7.3's skills. `witness doctor` warns about stale copies.
4. **Re-copy the adapter your game uses** if it changed: JS (`witness.js`), C++ (`witness.h`), C# (`Witness.cs`),
   Unity (`Runtime/Witness.cs`, `Runtime/WitnessBridge.cs`), Godot (`addons/witness/Witness.gd`), Godot C#
   (`WitnessNode.cs` and `Witness.cs`), Go, Java, Lua (`witness.lua`, `witness_love.lua`), Python (`witness.py`), Rust.
   Nothing breaks without it; you miss the fixes above (UTF-8, flushing, end states, key aliases).
5. **Game code that checks for the key name `super`** (C++/Rust/Go adapters) must check `meta`. That includes a game
   that maps Witness key names to its engine's keys itself (e.g. a C++ table to SDL): add `meta` (keep `super` if you
   like), or replays that press it do nothing.
6. **Godot:** change `--write-movie user://witness.avi` in witness.json to `witness/movies/witness.avi`, create an
   empty `witness/movies/.gdignore`, and add `movies/*` and `!movies/.gdignore` to `witness/.gitignore` (new projects
   get all three from `witness init`). A game that quits by itself (`get_tree().quit()`) while recording replays: call
   `Witness.stop_recording()` (C#: `EndRecording()`) first so the end state is written.
7. **Unity:** re-record replays made with 0.7.2 (they were per rendered frame; they are now per fixed step). Pin
   `Application.targetFrameRate` when recording replays you assert on.
8. **Adapters without `reset`:** `witness test` is now correct but slower (a fresh process per test), and `ab` with
   params, multi-run `heatmap` and `measure figure --of` refuse. *Optional:* implement `reset` to get the speed back.
9. **Playtest scripts:** `play list --clean` / `stop` no longer kill an unanswering PID (check the named PID
   yourself); `next` separates orders only as `next,`, `. Next` or a leading `next`; batch testers can't use
   `--force`, `--all`, `clean`, `batch` or another session. Run `play batch` in the background.
10. *Optional:* add `"movies": {"days": N}` to witness.json `"retention"` (Godot), and use `witness clean --movies`.

## 0.7.2 (2026-10-19)

**play: goto a target inside a wall** (reported by Embervale: `goto 172,-100`, a cell in the Inn's front wall beside
its door, was "stuck at cell (172,-101) heading S for 3.2s", twice, then "learned a wall, replanned → gave up", and
the hint blamed a farmer standing nearby)
- A `goto` whose target cell is solid (the map says so, or bumping into it just showed it) says so up front and
  changes course: with a door at or next to it (map door cells `+`, or Door/`leadsTo` things) it goes in by the door;
  otherwise it walks to the nearest open cell and is done there. In the regression test's town: `target (8,6) is
  inside a wall: (8,6) is in a building; entering by its door at (9,6) — entered (the scene changed to inn)` and
  `target (15,5) is inside a wall: nearest open cell (15,7), 2 cells from the target — arrived there`. Without a map it switches the moment the
  bump teaches it the target is a wall, instead of failing 3.2 s later. Things in a wall keep "stand next to it"
  (a sign, a chest, a locked gate) unless no open ground touches them or they're a building beside its door.
- The "X is right there" hint on a stuck goto names only door-like things (locked, doors, stairs) or someone standing
  in the cell ahead: never a bystander when a wall is ahead, and never the target itself.
- Adoption steps: none.

**play batch: a tester blocked by a permission denial** (reported by Embervale's first real batch, 2 Sonnet testers:
tester #2 ran `cd <witness-play dir>` then `./long-explorer "goto Inn"`, was denied, correctly refused to work
around it, and the batch said `STOPPED · 0s game · 0 orders`)
- Cause, checked with real `claude -p` runs in dontAsk mode: Claude Code denies a `cd` outside the tester's working
  folder whatever the rules say (`Bash(cd:*)` was allowed), so the brief's "then, once: cd …" step could never work;
  testers who used the long `node …` form played.
- Briefs (`play brief` and batch) now give the session's short command by its absolute path, one command per order,
  no cd: `C:/Users/me/AppData/Local/Temp/witness-play/b10191200-1 "goto Inn"` (quoted when the path has spaces), and
  say "no cd, nothing chained". `play start` prints the same form.
- The batch's `--allowedTools` cover every form the brief uses plus harmless variants: the long `node "…witness.js"
  play` form, the short command bare and quoted, `./name`; `--add-dir <registry>` makes `cd <registry> && ./name`
  legal too. A unit test checks every brief command against the rules; real `claude -p` probes (Haiku, dontAsk)
  ran the bare, quoted (also with a space in the path), cd-chained and long forms and were denied `ls /`.
- A tester that ends with 0 orders and a permission denial (claude's `permission_denials`, or its reply) is reported
  as `blocked: permission denied (<command>)`, its empty session folder is removed, and it runs once more with a
  note naming the exact allowed form; blocked again, that is its outcome in the summary and `batch-*.md`.
- `WITNESS_CLAUDE=<path>` runs another program instead of `claude` (the tests use a fake tester that runs the brief's
  own commands through `sh`).
- Adoption steps: none (the brief and the batch command line changed; a tester briefed by 0.7.1 still works with its
  long-form commands).

**play: name the units; a hard wall-clock stop** (Embervale read `--minutes 3` as wall-clock minutes)
- `play brief` / `play batch` `--minutes` is the tester's budget in GAME minutes, and help, PLAYTEST.md, the brief
  ("about 3 minutes of GAME time") and the batch header ("about 3 game minutes each, tester timeout 15 wall min") now
  say so. On `play start`, `--minutes` was always a wall-clock cap: it is now `--wall-minutes` (`--minutes` still
  works there).
- `play batch --wall-minutes M` (also `play brief`, goals JSON `wallMinutes`): a hard real-time stop, put in the
  tester's start line (the session ends itself, outcome `timeout`) and told to the tester; the tester's own timeout
  becomes M + 3.
- Adoption steps: *optional*: use `--wall-minutes` instead of `--minutes` on `play start`.

**play: run until a game clock** (`--until "<expr>"`, `--game-hours N`, `play.clock`)
- `--until "<expr>"` (start, brief, batch, goals JSON `until`): any Witness expression over the snapshot, checked
  after every step: `state.hour >= 18`, `state.day*24 + state.hour >= 30`.
- `play.clock` in witness.json (or `--clock`): an expression giving in-game hours, which enables `--game-hours N`
  (goals JSON `gameHours`): play until the clock has advanced N hours from the start.
- The tester sees `⏲ clock 33h (+1h30m since the start) · 3h of in-game time to go (until clock 37.5h)` under the
  header and a budget in in-game hours in its brief. When it's reached the order stops: `★ UNTIL REACHED: the game
  clock reached 37.5h (4h30m of in-game time): the playtest is over, run END now`; later orders are refused (live
  mode pauses), END gives outcome `until reached` (and the session ends itself that way if nobody ENDs within 3
  minutes). report.json `until{…, reached, at}`, report.md "Played until: …". A bad expression, `--game-hours`
  without a clock, or a condition already true fails the start before play.
- Checked with the arena (`--clock "state.time / 10"`), the mock game (turn-based and live) and a real Sonnet tester
  (`--game-hours 0.2`: stopped at 12.0 s game time, ENDed, `UNTIL REACHED`).
- Adoption steps: *optional*: add `"clock": "state.day*24 + state.hour + state.minute/60"` (your fields) to `"play"`
  to brief testers in in-game hours with `--game-hours`.

**play report: stuck incidents grouped by place** (Embervale's long run had 63 incidents; report.md listed the first
20 one by one, all at the same spot, and never showed the others)
- Incidents within 2 cells of each other form a spot; report.md's Stuck section is a table of spots, most incidents
  first: cell, count, unresolved, total stuck time, first–last time, headings, and one `witness replay … --at <t>
  --shot` command (its first unresolved incident, else its longest). Single incidents are listed only when there are
  10 or fewer. Reproduce lists the top 3 spots; the summary says "stuck incidents 63 in 4 spots"; report.json gets
  `stuckSpots[]`; the batch line says "stuck 63 in 4 spots".
- Adoption steps: none.

**play: review fixes for the clock, batch and stuck spots** (from a review of the entries above)
- `play.clock` in witness.json no longer stops a session that starts where the clock can't be read (a title screen
  with no `day`/`hour`). Before: every `play start` and batch tester failed with `play.clock "…" isn't a number here
  (got null)`. Now a plain session starts and the `⏲ clock` line appears once the clock can be read. With
  `--game-hours`, the line says `game clock not readable yet (…)` and the hours count from the first reading. The
  error now says `got NaN` or `got undefined` instead of `got null`.
- A clock that goes backwards is no longer silent. Before: `state.hour` started at 22:00 with `--game-hours 4` aimed
  at 26h, which it could never reach, and ran until the wall cap. Now a wrap from the evening to the morning counts as
  the next day (+24h), and any other drop adds `⚠ play.clock went backwards (…): include the day so it keeps
  increasing, e.g. state.day*24 + state.hour` to the `⏲` line and report.json `until.warning`. An `--until
  "state.hour >= 18"` that is already true at the start suggests `--until "state.day*24 + state.hour >= 66"`.
- Batch denials after the first order are shown. Before: Claude Code denies a command with a backtick in it (it reads
  as command substitution), so a tester's `end --feedback "… \`goto Inn\` …"` was lost and the batch showed a normal
  ENDED line. Now briefs and the playtester skill put note and feedback text in single quotes, with no backticks or
  `$`. Every tester's line and batch-file section show `· N commands denied (<first>)`, with `END was denied (no
  feedback recorded)` when the END was one of them. A real `claude -p` probe in dontAsk mode allowed single-quoted
  note and END text and denied the backtick form.
- The batch `Ns wall` figure is the elapsed time. Before: with `--wall-minutes 15` it was 15 too high, because
  `r.wall` held both the cap and the elapsed seconds.
- Stuck spots are grouped by scene as well as cell. Each incident records `scene`/`sceneKey`, so a stuck point at the
  Inn's (3,4) and one at the overworld's (4,5) are now two spots. The spot table names the scene when there is more
  than one.
- On Windows, batch `--allowedTools` also allow Git Bash's `/c/…` form of the session command, bare and quoted. A real
  probe ran it without a denial.
- Adoption steps: none. *Optional:* make `play.clock` include the day (`state.day*24 + state.hour`).

**play: fixes from Embervale's long batch runs on 0.7.1** (root-caused by the Embervale team)
- **Dead hero, frozen session.** After `set retreat 30`, dying with an enemy over the body (0 hp < 30%) made the
  retreat reflex swap every new order (`respawn`, `wait`, `press`, even `set retreat 0`) for a Flee, which fails while
  dead: `✖ you died` before a single frame, the game clock frozen, the session unrecoverable. Now heal, retreat, guard
  and autofight are off while dead; `set` applies at once (also while dead); `respawn`, `wait` and `press` run
  normally. `respawn` presses confirm every 1.5 s instead of at 0 s and 3 s (their game takes Enter once its prompt
  shows, 1.2 s after the death): `respawned after 1.5s (pressed confirm 2×)`.
- **Wall cap mid-order.** On the 20-minute wall cap the daemon stopped the game while an order was stepping it, and the
  tester was told `✖ the game disconnected (or crashed) during 'step'` (the game was fine; the replay matched the end
  state). Now the running order stops first and answers `■ session ended: session time limit reached (max 20 min); the
  session is over: run END with your feedback` (live mode too); report.md/json `endReason` says the same.
- **END after the end.** `play end --feedback …` on a session that already ended (wall cap, stuck dead, game exit)
  was refused (`session "tl" isn't running`). It now writes the feedback into report.md/json (`feedback.late`) and
  keeps the outcome; `do` on an ended session says to run END.
- **Real exits and hangs** are told apart from a stop: `✖ error: the game exited (code 3) at t=0.5s; last lines: "mock:
  fatal: out of cheese"` (outcome `crashed`), and a step with no answer for 60 s gives `the game is not responding
  since t=0.5s` (outcome `not responding`; it ran into the wall cap and said TIMEOUT before). The final snapshot
  isn't taken from a hung game.
- **Batch wall caps fit the budget.** Batch testers' sessions had the daemon's default 20 wall minutes whatever
  `--minutes` said, so `--minutes 240` was cut off at 20. Batch now always passes `--wall-minutes`: the given one, else
  max(20, 4 × game minutes) (`--minutes 240` → 960; the tester's timeout is cap + 3, as before), or 30 for `--until` /
  `--game-hours`. `play brief` adds the same to its start line when it is over 20. The daemon reads the cap as
  `opts.wallMinutes` (`minutes` from 0.7.1 sessions still works). The batch's `r.denials = null` reset had slipped into
  a comment; fixed.
- **Stuck dead.** Dead for 20 game seconds (`play.stuckDead`, 0 = off) with key presses in that time and nothing in
  the state changing (timers, clocks and the entity list ignored) ends the session: `■ session ended: stuck dead: dead
  for 20s of game time with 12 respawn attempts (pressed enter) and nothing in the state changing` (the mock game), outcome
  `stuck dead`, a shot, the last inputs and the state in report.json `stuckDead` and a report.md section.
- **Damage over time doesn't wake.** Poison ticks (`you took 0.1 damage`, no attacker) woke the tester and stopped
  gotos; with an enemy in view but far off, autofight went after it as "Archer#8 hit you" and the goto gave up after
  30 s. A small loss (≤ 8% of max hp, at least 0.5) with nobody near, and no enemy in view or another such tick within
  2.5 s, is now damage over time (`data.dot`): timeline only. A real hit, low hp and death still wake.
- **Exits you push.** In their dungeons you leave by standing on the Exit tile and pushing south (E does nothing); a
  goto stopped within 1 cell, or arrived from the side, and nothing happened. A goto to a door-like thing (or a map door
  cell) that arrives without a scene change now steps onto the cell, holds the move toward the entity's `enter`
  (`"s"`, `"ne"` …, or a vector in the plane) for up to 0.6 s, else pushes from the door's open side into its solid
  side, then presses interact, and says what it tried: `entered Exit#70 (pushed S) (the scene changed to overworld)`, or
  `arrived at Exit#70 — standing on Exit#70 at (5,4): pushed N (that walked off it), pressed e: the scene didn't
  change`. Documented under "Doors and exits" in PLAYTEST.md and in `play check`.
- Mock game: `MOCK_HAZARD=stuck`, `MOCK_STEP_MS`, `MOCK_EXIT_AT`, `MOCK_HANG_AT`; `WITNESS_PLAY_HANG` (seconds) shortens the
  hang timeout for tests.
- Adoption steps: *optional*: add `"enter": "s"` (the push that uses it) to exits and doors you use by pushing a
  direction; *optional*: `"stuckDead": 0` in `"play"` if your game keeps the hero dead on purpose for long (a
  spectator mode), or a higher value for a long respawn (see the review fixes below). Nothing else changes; sessions started by 0.7.1 batches still run.

**play: review fixes for the dead-hero, damage-over-time, stuck-dead and exit fixes** (from a review of the entry above)
- **`set` at low hp.** The retreat reflex was only off while dead: alive at 20% hp next to a Skeleton with `set retreat
  30`, `set retreat 0` was swapped for a Flee (`got away (hp 20%)`, retreat still 30). Now no reflex replaces a `set`
  order: `retreat below 0% hp`.
- **One damage-over-time rule** for wakes and autofight. A small loss is ≤ 8% of max hp (0.5 only when there's no
  max). It's damage over time when nobody is near, no enemy in view is attacking (`state` attack/shoot/strike… or a
  telegraph), and either no enemy is in view or another small loss came within 2.5 s. Before:
  - poison ticks with an idle Archer 7 tiles away woke every `wait` (`you took 0.1 damage (hp 10→9.9)`, then
    `9.9→9.8` …), since the "another tick within 2.5 s" clause could never apply; now the first tick wakes once and
    the next `wait 3` runs to `waited 3s`;
  - an Archer in state `attack` 5 tiles off hitting for 0.5 (5%) every second was taken for poison by the autopilot,
    so autofight let it shoot (`arrived at Well#3`, hp down); now `Archer#8 hit you: fighting it, then back to goto
    Well`. An autofight answering a hit no longer restarts over the same hit when it stops on its leash;
  - with hp 0..1 a 30% hit (1→0.7), and with 3 hearts a half-heart hit, counted as damage over time and didn't wake
    (`waited 2s`); now `you took 0.3 damage (hp 1→0.7)` / `you took 0.5 damage (hp 3→2.5)` wake.
- **Respawn countdowns.** Stuck dead ignored `respawnTimer`/`deathTimer`/`reviveTime` (any key ending in time/timer),
  so a game respawning at 30 s with `respawnTimer: 30 - t` and `respawn` pressing Enter was ended as `stuck dead` at
  20 s. A number under a respawn/revive/death/countdown key going down now counts as a change; the 20 s start when it
  stops.
- **Corner exits.** Without `enter`, only one wall was pushed (the one it was walking toward). An Exit at (1,2) in a
  corner, used by pushing S, gave `standing on Exit#70 at (1,2): pushed W for 0.6s, pressed e: the scene didn't change`;
  now each wall is pushed in turn: `entered Exit#70 (pushed W for 0.6s, pushed S) (the scene changed to overworld)`.
- **A door drawn in a wall cell.** Before, after 4.65 s: `standing on Door#71 at (4,3): couldn't step onto it, pushed E
  (that walked off it), couldn't step back onto it, pressed e`. Now it steps to the open cell beside it and pushes
  into it, in 1.8 s: `next to Door#71 at (4,3): pushed S for 0.6s, pressed e: the scene didn't change`.
- **Platformer doors** (reported as "an inferred push down into the floor"): not reproducible; in the platformer
  profile a goto arrives without any push or key press. PLAYTEST.md now says so (use `press up` or `interact`).
- PLAYTEST.md's example `standing on Exit#70 at (5,4): pushed S for 0.6s` was never produced by any test, and the
  stuck-dead example above said 15 attempts where the mock game gives 12; both are now real output.
- Adoption steps: *optional*: if your hero stays dead longer than 20 s before respawning (arena/MOBA timers), put a
  `respawnTimer` countdown in the state or raise `"stuckDead"` above the longest respawn (say 70); don't just set it to
  0. *Optional*: give corner exits an `enter` so the right wall is pushed first.

## 0.7.1 (2026-10-19)

Fixes reported by a C++/SDL3 game that adopted 0.7.0 (desktop and Emscripten web builds).

**Config**
- `--config path/to/file.json` loads that file (any name; its folder is the project root), so a `witness.web.json`
  can sit beside the desktop `witness.json`. `--config DIR` still walks up to a `witness.json`. Every command takes
  it (play start/brief/check/suggest/batch, doctor, test, clean); `play brief` and `play batch` pass the same file
  on to the tester's start line. A missing path is an error instead of a silent search from its parent.

**measure figure**
- With `hide: [id]` the silhouette is now only the with/without diff region(s) at the entity's state position (or
  overlapping its box/rect), as type hides already did; it was the whole diff, so a hide that also re-sorted two
  tied sprites far away (an unstable `std::sort` on equal y) turned a hero into a 119×55 "silhouette". Other regions
  not at a hidden entity are reported: `⚠ 55 px changed elsewhere (1 region: 5×11 at 150,113): draw order /
  unstable sort? (other paint is there without it). Left out of the silhouette.`; `--json`:
  `data.shots[].elsewhere {pixels, regions: [[x,y,w,h]], draw, vanished}`, `summary.warnings`.
- Parts of the hidden entity apart from its body (a health bar 3 px above it, the arena Guard's "!" marker 20 px
  above it) are part of its silhouette when they vanished to the ground with it within one figure size
  (`data.shots[].parts`); "draw order / unstable sort?" is said only when the image without it has other paint there
  (re-sorted sprites), else "parts that vanished with it, away from it". The arena Guard was `⚠ 16 px changed
  elsewhere … draw order / unstable sort?`; now no warning, 12×26 px with its marker.
- A projection fitted from a single entity on a single sprite is no longer trusted (one entity lands on any blob:
  the player was mapped onto the far-away prop): screen = state, or `state.camera`, unless 2+ entities agree. When
  the position then lands on no changed pixel (state in world coords, no `state.camera`), the largest region is
  measured and it says so: `⚠ its state position 40,90 is on no changed pixel (screen = state was assumed: world
  coords? add state.camera or a box): measured the largest changed region instead` (`data.shots[].unplaced`); it
  measured the nearest region (the 5×11 prop) and called the hero "draw order". With a confirmed projection the
  nearest region is used, found without spreading its pixels into `Math.min` (a 200k-px region threw "Maximum call
  stack size exceeded").
- `measure figure <png> --mask diff:<without.png>` splits the diff the same way: its largest region (plus parts that
  vanished beside it), the other regions in the ⚠ line (was the whole diff, silently: a 122×41 box over hero and
  props).
- Mock game: `MOCK_FIGURE_DX=200` (the player drawn 200 px right of its state position), `MOCK_FIGURE_BAR=1` (a health
  bar 3 px above it).

**listen: sounds that start under another sound**
- Onsets under a longer, louder sound are found: when the level hardly rises, a spectral-flux peak still counts if
  bands that were quiet rise 10 dB over all of the 60 ms before (five 40 ms windows; third-octave bands, the low ones
  pooled to 6+ FFT bins) in two windows after, and add at least 1% of the energy. What neighbouring bands lost is
  subtracted, and when bands that held the sound empty while the level holds (a pitch step, a fast sweep) it is one
  sound. The onset is timed on those bands (causal filters, from 10 ms before, a rise held 2 ms). A 0.15 swing at
  1.2 s inside a 555 ms chord at 1.1 s: found at 1.2003 s. Checked against: steady white noise at 0.05/0.15/0.4 (36
  runs) and wind (10): exactly one onset each (the first version of this found 6 and 12 phantom onsets 60-155 ms
  in); a swing on a 0.15 noise bed, 10 starts: within 0..+1 ms (was -39..+3 ms, 1 missed); a tone stepping up by
  octaves and a 200 Hz → 8 kHz sweep in 0.2 s: one onset (were 4 and 2).
- A level rise also counts on the loudest 20 ms near the flux peak against the loudest 20 ms before it, so a short
  sound on a steady bed (+3.4 dB over 34 ms) is found.
- Onset times at 22.05 and 44.1 kHz drifted late in long captures: the 1 ms envelope used whole 22-sample (44-sample)
  windows but read each as 1 ms, 0.23% slow, so a burst at 15 s read 15.034 s and one at 30 s 30.068 s (44.1 kHz:
  29.900 s, refined onto the wrong stretch). Envelope windows now cover exact times (22 or 23 samples): 15.0001 and
  30.0000 s. This also moved the swing in the mock (22.05 kHz) 3 ms late at 1.2 s once onsets were timed on their own
  bands.
- Two sounds within 60 ms (the merge gap) are both kept when the second adds bands the first wasn't using, from
  ~35-40 ms after the first (a swing 40 or 50 ms into the chord, a chord 30 ms after a swing), and still reads as
  added 5 ms later (a slow sweep edging into the next band does once: one sound); closer than that the detector can't
  separate them, and `listen` says so (below).
- The sections agree: `listen --input "j@0.5,j@1.2"` said "swing at +1f (announced, but nothing audible starts
  there)" and then listed "swing ×2" under Sounds. Now both swings are ✔ +1f. An announced sound that really has no
  onset is ⚠ in the events list (`summary.unheard`, not counted as matched) and is left out of the Sounds analysis
  instead of describing whatever else plays there as it.
- An onset belongs to one announced sound: it goes to the sound it is at or after (2 ms slack) before one it is up to
  2 frames before, best pairs first; sounds announced in the same frame share it (`together`, described as "starts
  together with X: measured with it, they can't be told apart"). `j@1.13` (the swing 33 ms into quest_start) was "✖ j
  pressed f68 → no sound — but quest_start started 1f BEFORE it", "2 line up" with one onset, the swing described as
  the 555 ms C5 chord and "No problems found"; now ✔ swing +1f, 83 ms on its own bands. Pressing j every frame from
  f66 to f100 inside quest_start (the mock, 22.05 kHz): f68-f100 all ✔ +1f (f69 was ⚠ "nothing audible", f67/f68
  taken by quest_start's onset). f67 (17 ms after it) is `⚠ … swing announced at +1f, but no onset of its own: it
  starts 16 ms after quest_start's, too close to tell apart` (`soundEvents[].near {label, ms}`).
- An input's sound is matched from +1f (it can't be heard in the press's own frame): `j@1.12` was "✔ j pressed f67 →
  quest_start at +0f"; a sound at +0f is now the "started in the same frame, before the press could be heard" hint.
- With ✖/⚠ events the audio report's last line reads "No problems in the audio itself; N events above are ✖/⚠."
  instead of "No problems found." (`summary.eventIssues` = missing + doubled + unheard; `summary.problems` stays the
  audio's own problems, since a movement key with no sound is ✖ too).
- A sound that always plays under another is measured on the bands it added (8th-order band-pass, its length and
  attack against those bands' level before it): an 80 ms swing under the chord was "35 ms clicky · unpitched · …
  tonal (100% pitched) (always overlapped by quest_start: measured with it)"; now "81 ms punchy (attack 1 ms) · bright
  (centroid 5.76 kHz) · peak -20.5 dBFS, -33.3 LUFS in its own bands 1.60 kHz–12.0 kHz (always under quest_start:
  measured on the bands it adds; pitch not separable)" (`analysis.ownBands`, pitch kind "unknown", tonality "not
  separable"). The double-trigger check for it runs on those bands too: `j@1.5` and `j@1.4,j@1.6` reported "swing …
  has a second attack 14 ms after the first (+5.9 dB): played twice" for one burst; no longer.
- With announced sounds, a sound still playing when the next one starts runs on under it (quest_start: 555 ms, not
  cut to 100 ms at the swing); a sound is described from an occurrence that plays alone when there is one, else marked
  "(always overlapped by swing: measured with it)". A segment no longer takes in the first samples of the next sound
  (a swing read 605 ms long). A chord's beating (or tremolo) is no longer reported as a double trigger.
- Mock game: `MOCK_SOUNDS=overlap`; sounds now start at the current time even when an earlier one wrote past it.

**measure ui --safe on a game canvas**
- A frame from the game is its own (logical) canvas, so its size needn't be a whole number of the preset's points:
  the "639 px wide is 0.75 px per pt … insets scaled" warning is gone there, replaced by one line on the mapping:
  `· the game's 639×295 canvas, scaled to the 852×393 pt screen (contain, 1.3322 pt per canvas px, 0.36 pt bars left
  and right): canvas px = (inset pt − bar) ÷ 1.3322` (`data.safe.canvasNote`). A PNG file still gets the warning,
  which now says a game canvas is fine.

**measure ui without state.ui**
- The pixel heuristic no longer reads world sprites as text: a row's glyphs must be strokes (the median of the
  shorter horizontal/vertical ink run through each pixel ≤ max(2, 0.25 × glyph height): trees, houses, villagers and
  path stones are filled) and share a baseline (half the glyph bottoms within 1 px). A synthetic village (grass tufts,
  flowers, a row of trees, 3 houses, 3 villagers, path stones, a HUD plate and a place name) gave 7 rows; now exactly
  the 3 text rows.
- Driving the game, a second frame 6 frames later leaves out rows that moved with the world (a sign scrolled by the
  camera: `· 1 text-like row moved with the world from f6 to f12 (230,95 21×10 by -12,0): left out as world art`;
  `data.movedWithWorld`, `summary.movedWithWorld`).
- One hint line says the findings are pixel guesses and how to get exact ones (`state.ui`); the count line says
  "(low confidence)", each finding carries `confidence: "low"`, `summary.confidence` is `low` (else `exact`).
- Mock game: `MOCK_UI=world` (an INN sign and three villagers in the world).

**Web builds: WebGL and audio in witness mode**
- `witness doctor` on a browser game prints WebGL: whether the engine has WebGL 1 / 2, its (unmasked) renderer and
  max texture size, and the context the game's main canvas draws with (the page's init script now records each
  canvas's `getContext` type: `web.info().canvases[].context`). ✖ when the game asked for WebGL and got none, ⚠
  when the engine has no WebGL.
  `--json`: `summary.web.webgl {webgl, webgl2, renderer, software, canvasContext}`. Checked on Windows with
  Playwright 1.64.1: headless Chromium 156 renders WebGL 1 and 2 in software ("ANGLE (Google, Vulkan 1.3.0
  (SwiftShader Device (Subzero) …), SwiftShader driver)"); WebKit 27.2 renders WebGL 1 and 2 too and names its
  renderer "Apple GPU". In both a shader draws, `readPixels` and element screenshots are right and repeat exactly
  (the two engines differ by 1 in some channels on a gradient).
- `doctor --no-auto-unlock` on a page that creates no AudioContext (a build that skips opening audio in witness
  mode) says so plainly: "no AudioContext was created … so there is no unlock path to test: open audio in witness
  mode too (… adapters/cpp/GUIDE.md §13)"; `summary.web.audioLocked` is `null` (was `false`, which read as a pass)
  and `summary.web.noAudioContext` is `true`.
- adapters/cpp/GUIDE.md §13: web builds open the SDL audio device in witness mode too, fed silence (so the page has
  its AudioContext and the unlock path can be tested), while `listen` keeps hearing `witness_audio_write()` from
  `step`; §7 says so. The JS guide notes WebGL in WebKit and Chromium.
- Web test page `tests/web/pages/gl.html`: a WebGL2 game with no audio.

**Two scales in one picture (measure scale, doctor)**
- A web build whose world is drawn at a whole ×5 under a UI layer stretched at ×4.11 got "couldn't read the scale from
  the picture (≈×5.000 × 4.911 from runs of one colour vs ×1 from the layout)". A picture that isn't one clean grid is
  now split into regions with one grid each (media `scaleRegions`): tiles read their own scale, readings within 4% form
  a candidate (refitted over its tiles; kept when both axes sit on a grid at the same scale within 3%), every tile goes
  to the grid that holds its colour changes best, flat tiles join a neighbour of their own colour, and region edges move
  to the row / column where the changes switch grids. Synthetic checks (1000×600): a ×5 world with UI rows 115+ at ×4.11
  → `×5 (whole, 78.8% of the picture) · ×4.11 (fractional, 21.2%)`, rects 0,0 1000×473 and 0,473 1000×127 exactly (UI
  ×4.1101 × 4.109, 4 or 5 px, 11% are 5), also with sparse art (flat sky, a flat panel with text); a corner panel at
  42,33 291×136 (6.6%); ×4 UI on ×5; ×1 text on ×5; a ×2.5 panel beside a ×2 world (split at x 600); plain ×5 and ×3.384
  pictures stay one region.
- `doctor` on such a page: `⚠ pixels on screen (…, 2556×1179): 2 scales in one picture: world ×5 (whole, 80.2% of the
  picture) · ui ×4.11 (fractional, 19.8%)`, then `the canvas is shown 1:1 (the layout's ×1): these are the scales the
  game draws at itself` (or which region matches the layout's scale) and one line per region with its rect.
  `--json`: `summary.web.display.pixels.{mixed, regions, groups, layoutRegion}`. A 1:1 canvas whose game draws one
  scale bigger now says so (`≈×5.000: the canvas is shown 1:1 …, so the game draws its pixels at ×5 itself`) instead of
  "couldn't read". Checked in Chromium on `tests/web/pages/mixed.html` (iphone-15-landscape: ui region 0,945 2556×234).
- Region names: optional `state.layers = [{name, rect: [x, y, w, h]}]` in screen pixels (docs/PROTOCOL.md); a region
  takes the smallest layer holding 60%+ of it; without layers, a region holding `state.ui` elements is "UI".
- `measure scale shot.png --rect "world=0,0,1000,473; ui=0,473,1000,127"` reads each rect on its own (`✔ world …: exact
  ×5`, `✖ ui …: FRACTIONAL ×4.11: uneven: one source pixel is 4 or 5 px wide (11% are 5)`); `--layers` names the
  automatic regions; `--json`: `summary.regions`, `data.regions`. `doctor --scale-rect "…"` does the same in canvas px.
- Scales closer than a tile can tell apart are split: a 50 px tile of ×4.11 art fits ×4 too, so a ×4 world under a
  ×4.11 UI strip (likewise ×5 + ×4.9, ×5 + ×5.15, ×3 + ×3.1) was one ×4 region at 100% and `measure scale` passed
  ("no pixel grid larger than 1", exit 0). Now a candidate's tiles whose changes sit off its grid across the picture
  are refitted on their own and kept as a second scale 1-6% away: `✖ 2 scales in one picture: ×4 (whole, 78.8% of
  the picture) · ×4.11 (fractional, 21.2%)`, rects 0,0 1000×473 and 0,473 1000×127, exit 1.
- Each scale is read again from its regions' own pixels: two ×4 bars on a ×5 world (top and bottom 80 px) read
  `×4 × 3.91 (fractional, 26.7%, 2 areas)` (border tiles held ×5 rows; two bands far apart also fit a pitch that
  skips a pixel across the gap) and failed; now `×4 (whole, 26.7%, 2 areas)`, exit 0 (×4.11 bars: ×4.11, was ×4.11 ×
  4.02). Of equally good pitches the one nearest the run lengths' estimate wins (pixelRuns read ×2.05 art as ×1.952,
  its twin grid 2.05/1.05).
- Thin layers: a 100 px ×4.11 column on a ×3 world was missed at any UI phase (one ×3 region, exit 0): its tiles
  straddle the world, so the down axis didn't fit, and ×4.11 over 100 px fit ×4 across. An axis that misses is
  refitted from the tiles on the other axis' grid (one axis is enough when the other has no runs); runs of L and L+1 px
  (5%+ of them L+1) are never a whole ×L; a border tile goes to the grid holding more of its changes; left/right edges
  are scored over the region's own rows. Now 900,0 100×600 (10%) ×4.11 at UI origin x 0, 3 and 905; a 100 px bottom
  strip 0,500 1000×100; a ×2.5 strip 120 px tall whose art ends at x 750: 0,480 750×120.
- doctor called a crisp integer-scaled canvas blurry when the game draws two scales into it (canvas 250×150 at 500×300
  CSS px, DPR 2: exact ×4; a ×4 world, a ×4.11 UI strip): `⚠ pixels on screen …: blurry (16.63% of 4×4 cells mixed)`.
  A failed k×k cell test is blur only with smeared or soft edges; else the regions are read: `2 scales in one
  picture: ×4 (whole, 78.8% of the picture) · ×4.11 (fractional, 21.2%)` and `the layout's ×4 is the ×4 region's; the
  ×4.11 region is drawn by the game at a scale of its own`. An integer layout matches only the region at exactly that
  whole scale (×4.11 is within 3% of ×4). One crisp scale with mixed cells: `⚠ not one colour per 4×4 cell (N%
  mixed) though no edge is smeared: the game draws at ≈×… inside the ×4 canvas`. A blurred ×4 picture is still blurry.

**Safe areas in the page: --safe-insets, --safe-overlay**
- `--safe-insets` (`launch.safeInsets: true`, with a phone or tablet `--device`): an init script rewrites every
  `env(safe-area-inset-top|right|bottom|left[, fallback])` in same-origin CSS (`<style>`, `<link>`, `@import`, nested
  rules, custom properties, `calc()`/`max()`, inline style attributes, `insertRule` / `replace` / `setProperty` /
  `cssText` from script, and later DOM changes) to the profile's insets for its orientation: the `measure ui --safe`
  preset's numbers (iPhone 15 portrait top 59 / bottom 34, landscape left and right 59 / bottom 21; a Safari tab 0; SE
  top 20; iPad top 24 / bottom 20). Cross-origin sheets can't be read: counted. Doctor: `✔ safe areas emulated
  (--safe-insets, iphone-landscape): env(safe-area-inset-*) = right 59 · bottom 21 · left 59 CSS px; 8 env() uses in the
  page's CSS rewritten (5 in style sheets, 2 inline, 1 set from script)` (`summary.web.safe`); without it the "not
  emulated" line names the flag. Checked in Chromium 156 and WebKit 27.2 on `tests/web/pages/safe.html`: a HUD with
  `padding: env(safe-area-inset-top, 7px) 0 0 env(safe-area-inset-left)` computes 59px left in landscape (0px before),
  59px top in portrait; the `<link>` sheet's `calc(20px + var(--sab))` 41px.
- A page without `viewport-fit=cover` gets 0, as on iOS (which lays such a page out inside the safe area): it read
  `✔ safe areas emulated … left 59` and the HUD computed 59px. Now `⚠ safe areas emulated (…): the page has no
  viewport-fit=cover, so env(safe-area-inset-*) is 0, as on the device, where the page is letterboxed inside the safe
  area (…; the letterbox isn't emulated here); 15 env() uses … rewritten to 0 …` (`summary.web.safe.viewportFitCover`).
- Uses that stayed 0px in Chromium 156 and WebKit 27.2 are rewritten: `@import`ed sheets (also from a `<style>` added
  by script: a sheet is walked again until its imports have loaded), fallbacks nested at any depth (`env(…-left,
  max(1px, calc(2px + 3px)))`), `insertRule` on @media/@supports rules, `rule.style.paddingLeft = …` (WebKit: the
  property setters; Chromium: a style rule's declaration is handed out wrapped), and `<style>`/inline styles in shadow
  roots (attachShadow is watched). On `tests/web/pages/safe.html` all seven compute 59px in both engines.
- The count is distinct uses (per declaration, selector and property): a HUD setting `style.cssText` every frame read
  `130 env() uses … rewritten (5 in style sheets, 2 inline, 123 set from script)`; now `15 env() uses … (9 in style
  sheets, 2 inline, 4 set from script)` on the extended page; the calls are `summary.web.safe.rewrites`.
- Uses left unrewritten are found and named, and the line is then ⚠, never ✔: `⚠ 1 env(safe-area-inset-*) use could
  not be rewritten and stays 0 here: @keyframes pulse 0% (style sheet) (…: use style.setProperty)`
  (`summary.web.safe.missed {count, where}`).
- `--safe-overlay`: the Dynamic Island, home indicator and rounded corners (approximate: corner radius 55 pt, island
  126×37 pt 11 pt from the edge, indicator 134×5 pt 8 pt up) and the inset zones tinted magenta are drawn over every
  screenshot after capture, mapped onto what was captured (`--capture screen`, `element`, or the game's own canvas
  pixels); never into the page.

**Follow-up commands keep --config**
- A playtest started with `--config witness.web.json` wrote report.md replay commands without it, so they ran the
  desktop build: now `witness replay --config witness.web.json witness/playtests/c/replay.jsonl …` (and paths with
  spaces are quoted). doctor's "witness test --repeat 2" and "measure ui --safe" hints and effect's "run 'witness
  doctor'" carry the `--config` that was passed.
- They also carry the launch overrides that were passed (`--device`, `--engine`, `--capture`, `--safe-insets`,
  `--safe-overlay`, `--no-auto-unlock`, `--auto-unlock`): doctor printed `witness test --repeat 2 --config
  zzp/witness.web.json` without its `--safe-insets`. `play start` keeps them for report.md's replay commands
  (`witness replay --config witness.web.json --device iphone-15-landscape --engine webkit …`; they ran the config's
  device and engine), `play brief`/`batch` put them on the tester's start line, a playtest's replay head records
  `launch: {engine, device}` and `witness replay` warns when it replays on another browser. The `--capture` hint,
  `witness eval --keys` (eval errors, ask, anim), `witness trace … --save` and "see 'witness doctor'" carry them too.

**Adoption steps**
1. *Optional:* a second build (web next to desktop): put its config in `witness.web.json` and run commands with
   `--config witness.web.json`. Briefs made before this pointed at the folder (the desktop config): re-make them.
2. If a script gates on `measure figure` numbers made with the `hide` param: re-run it once; a silhouette that held
   far-away pixels (a draw-order change) is smaller now, and its surfaces and ratios change with it. A new ⚠ names
   the other regions: if it says "unstable sort?", sort tied sprites stably (e.g. by y, then id) so hiding one
   doesn't reorder the rest.
3. If a script gates on `listen` counts (`matched`, `unexplained`, sound counts, `problems`): sounds that start
   under a louder one are now heard, so "announced but nothing audible" entries and unexplained onsets can move
   into matches; announced sounds with no onset no longer count as matched (`summary.unheard`), and an input no
   longer matches a sound at +0f. Sound lengths for overlapped sounds and the double-trigger problems on chords
   change for the better; re-check thresholds. Steady noise or wind no longer yields unexplained onsets. At 22.05 or
   44.1 kHz, sound times late in a capture move earlier (the drift fix: 34 ms at 15 s). To fail on
   event trouble, gate on `summary.eventIssues` (or `missing`/`unheard`), not `problems`.
4. Nothing to do for `measure ui --safe` on the game's canvas (the warning just went away). Scripts that gate on
   pixel-mode `measure ui` (`problems`) will see fewer: world sprites are no longer text. Better: list the HUD in
   `state.ui`.
5. *Optional, web (Emscripten/SDL) builds:* open the SDL audio device in witness mode too, fed silence (cpp GUIDE §13),
   so `doctor --no-auto-unlock` and `web.audio.state` can check the iPhone unlock path; keep `witness_audio_write()`
   for what `listen` hears. Then `witness doctor` also shows the WebGL renderer.
6. *Optional:* games that draw layers at different scales: expose `state.layers = [{name, rect}]` (screen pixels) so
   doctor names the regions. Scripts reading `measure scale --json` on such pictures: `verdict` and `summary.fractional`
   now describe the regions (`summary.regions`); `ok` is false when any region is fractional.
7. *Optional, web builds with a CSS HUD:* run doctor/tests with `--device <phone> --safe-insets` (or
   `launch.safeInsets: true` in the web config) to lay the HUD out with the phone's insets, and `--safe-overlay` on
   shots to see what the island and corners cover; a page without `viewport-fit=cover` now gets 0 insets, as on the
   phone (add it to draw under the island). `summary.web.safe.rewritten` counts distinct uses now (smaller for a HUD
   that sets its style every frame). Re-make old playtest reports' replay commands by hand if they used `--config`
   or launch flags (add them).
8. Scripts reading `measure scale` or doctor's pixels line: a UI within a few % of the world's scale and thin UI
   columns or strips are now their own regions (`ok` false when fractional); a crisp canvas with a second scale inside
   is no longer `blurry`.

## 0.7.0 (2026-10-19)

**Chart v2: compare runs, paths, heatmaps, histograms**
- `witness trace --compare <variant>`: the same trace run twice (the `witness ab` variants: env var, `params={...}`,
  `seed=`, `scene=`, `input=`, `cmd=`, plus `replay=b.jsonl` for two recordings) on one chart, A dashed and B solid
  in one lane per series. Per series: A and B start → end with min/max frames, B − A for start/end/min/max, the first
  frame they differ and the largest gap; `--json` has `data.seriesB`, `data.compare` and `summary.differs`,
  `firstDiffFrame`, `deltas`.
- `trace --save base.json`, then `trace --against base.json` after a code change: the same before/after report with
  the saved run as A.
- `trace --xy "state.player.pos"`: the path over the level (`state.map` walls, else the last screenshot when the
  positions line up with it or `state.camera` places it; `--bg map|shot|none`), equal scale on both axes, start / end
  markers, a dot every second, deaths as red X (`--deaths "expr"`; `state.dead` / `state.player.dead` are found by
  themselves) and `--events` as dots. Text: start → end, path length, bounds, net displacement, deaths with frame and
  position; `--y-up` for y-up worlds.
- `trace --hist [--bins 20]`: a histogram per series (n, mean, median, p5, p95, min, max, the most common value;
  small integers get one bin each; A/B overlaid with `--compare`).
- `witness heatmap [last | file.jsonl ... | folder | playtests]`: where the player spent time (seconds per cell) and
  where they died, over replays, every playtest replay, or scripted runs (`--seeds 1,2,3`). Prints the cells with the
  most time, deaths grouped by cell with run and frame, and with `state.map` the open cells never visited; the
  picture draws the level, the heat and the deaths. `--expect "deaths == 0"`, `"unvisitedOpen < 20"`.
- Media: `histogram`, `sharedHistograms`, `heatGrid`, `pathStats`, `renderWorld`, `renderHist` in `src/media/plot.js`;
  line charts take per-series `dash` and `lane` keys.

**Readability: UI layout, colour vision, palettes**
- `witness measure ui [shot.png] --at 2`: HUD and menu layout from an optional `state.ui = [{id, kind: text|button|
  panel|icon, rect: [x, y, w, h], text?, fontPx?, layer?}]` (screen pixels): elements clipped by or entirely off the
  screen, overlaps on the same layer (panels and buttons may hold others), text under `--min-text` (default 2% of the
  screen height), text contrast under 4.5:1 (3 for 24 px+; text vs background colour inside the rect, anti-aliased
  edges left out), elements in the `--safe 5%` margin and edges 1–3 px off alignment (warnings). `--window
  1280x720,1920x1080` runs once per size and prints what breaks only at one size; `--out ui.png` boxes each element
  by status. Without `state.ui` (or with `--pixels`) it finds text-like rows and solid panels from pixels: edges,
  safe area, glyph height and contrast, marked as a heuristic.
- `witness measure colorblind [shot.png] [--type protan|deutan|tritan|achroma|all]`: Machado 2009 simulation in
  linear RGB; writes `<name>-cvd.png` (normal + each type side by side) and one picture per type, and lists the key
  colours that become confusable (ΔE under `--min-de 20` that were distinct normally: "Wolf vs Guard ΔE 83.75 →
  15.57" under protan). Key colours: `--colors name=#hex,...`, else each entity type's sprite colour (sprites fitted
  to state positions) plus the background, else the picture's most common colours; `--a/--b` masks as in `contrast`.
- `witness measure palette <shot.png> [--palette pal.png|.hex|.gpl|.json|"#a,#b"] [--max N]`: colour count, rare
  colours (blending or scaling blur in pixel art), every off-palette pixel grouped by colour with its first pixel,
  box and nearest palette colour, unused palette colours, and over a `--max` budget the least used colours with the
  closest colour to merge each into. `--out` draws off-palette pixels in magenta.
- `examples/arena` lists its HUD and dialogue box in `state.ui` (the drawing is unchanged, pixel for pixel).
- Media: `src/media/color.js` (CVD matrices, `simulateCVD`, `dominantColors`, `pairsUnderCVD`, palette parsing and
  checks) and `src/media/ui.js` (`layoutChecks`, `textContrast`, `findTextRows`); `measure.js` exports `labOf`,
  `luminanceOf`, `LINEAR`.

**Phone safe areas, doubled and repeated text, text without a plate, figure vs ground**
- `measure ui --safe <preset> [--fit contain|cover|stretch]`: the device's `env(safe-area-inset-*)` in points,
  mapped onto the screenshot as the device shows it: `contain` (default: one uniform scale, fitted and centred, as
  browsers and Emscripten show a canvas; an inset that ends inside the letterbox bars costs nothing), `cover`, or
  `stretch` (each axis on its own; with a different aspect the zone findings are only ⚠). Home Screen web app
  presets (viewport-fit=cover): `iphone-portrait` / `iphone-landscape` = iPhone 14 Pro, 15, 15 Pro, 16 (393×852 pt
  @3x): portrait top 59 pt (status bar + Dynamic Island), bottom 34 (home indicator); landscape left and right 59
  (the island can be on either side), bottom 21. `iphone-max-portrait/-landscape`: 14 Pro Max, 15 Plus, 15 Pro Max,
  16 Plus (430×932 pt), the same insets. `iphone-16-pro-*` (402×874) and `iphone-16-pro-max-*` (440×956): 62 instead
  of 59. `iphone-safari-portrait/-landscape`: an iPhone 15 Safari tab (393×659 / 734×343 pt; the toolbars are outside
  the page): no insets. `iphone-se` (375×667 @2x): portrait top 20 (status bar), landscape none. `ipad` (10th gen /
  Air 11", 820×1180 @2x): top 24, bottom 20. Not covered: notched iPhones X–14 (44–50 pt: 12/13 mini 50, XR/11 48,
  12–14 47, X/XS/11 Pro 44). A full-screen shot whose width isn't a whole number of the preset's points is warned
  about, with the preset that fits ("1290 px wide is 3.28 px per pt … it is 430×932 pt at @3x: --safe
  iphone-max-portrait"). Text, buttons and icons inside a zone are ✖ with the zone named; panels ⚠. On
  examples/arena (480×288) with `iphone-landscape`: 1.3646 pt per px, 98.5 pt bars left and right, so only the
  bottom 21 pt = 15.39 px applies ("goal … home indicator (12.39 px into the 15.39 px bottom inset)"). The `%` form is
  unchanged.
- `measure ui`: ✖ the same text shown twice at once (case and spacing ignored, ≥ 3 characters with a letter), both
  rects; labels that repeat on purpose are left out: buttons and icons (two "BUY" buttons), text inside a button, an
  element inside another of the group, 3+ copies (a list or grid of "LOCKED" tiles) and copies on same-size cards.
  Without `state.ui`, text rows with the same ink (⚠).
- `measure ui --from 0 --to 30 [--within 10] [--every 1f]`: samples `state.ui` per element id and reports ⚠ an
  element that hid and came back with the same text within `--within` s of its previous showing (a repeated toast or
  prompt: when it showed, when it came back, how long it was hidden, its rect; a value that changes while the element
  stays, HP 10 → 9 → 10, is not a repeat; gate with `--expect "repeats == 0"`), and ✖ texts doubled at any sampled
  frame (first frame, how many frames).
- `measure ui`: text not held by a panel or button is checked for a backing plate. When the background around the
  glyphs is busy (its main colour under 80% of it), every glyph edge (each text pixel vs the background pixel next
  to it; anti-aliased in-between pixels stand for the colour they blend into) gets a ratio: ✖ when over 10% of them
  are under the bar (⚠ for 3 or more weak edges below that), with p10, median and the worst pixel and its colours,
  so one flower or sparkle pixel touching a letter doesn't fail the text. The averaged ratio of the mock's "WEARY"
  half over sand is 6.13 and passes; its glyph edges over the sand are 1.38:1.
- `witness measure figure --of <Type | id | state.path> [--scenes a,b] [--params '[{"hour":12},{"hour":22}]']
  [--at 1,2]`: a sprite's edge contrast against every ground around it, per scene × param set × time. Silhouette:
  the same run with the new reserved reset param `hide: [id]` (or `--without <variant>`), diffed; else the
  entity's state `box`/`rect` minus the ground's colours, else the sprite at its state position (both marked as
  guesses). The ring of ground pixels touching it is compared with the figure pixels within `--edge` px, clustered
  into surfaces (ΔE ≤ 12), and each surface gets WCAG ratio and ΔE worst / p10 / median, the share of its edge under
  `--min 3`, the worst pixel and colours. Surfaces under `--min-share` (5%; a bare 5 means 5%) are minor; minor
  surfaces covering 25%+ of the ring (textured ground) are judged together as one, and all of the ring when none is
  big enough, so a figure is never passed with nothing judged. Surfaces are named from `state.map` tiles,
  `--surfaces sand=#c2b280,…` (used first when most surfaces match the given colours, so a param that moves the
  ground keeps true names), or by position from an earlier shot of the same scene and frame (night: other colours at
  the same places). A target without an id is hidden by its type and its diff cut to the part at its position. ✖
  when a surface's median is under `--min`; `--expect "worstMedianRatio >= 3"`; `--out` draws each figure and its
  ring (red under `--min`). Also from files: `measure figure shot.png --mask diff:without.png`. On `examples/arena`
  (`--of player --at 1`): the player's dark outline against the floor 2.93:1 worst / 3.53:1 median; walked into the
  left wall (`--input a@0-3 --at 3`): the wall 1.19:1 worst but 13.4:1 median, a 6% wall-edge strip 2.32:1 median (✖).
- `examples/arena` honours `hide` (drawing only).
- Media: `safePreset`, `duplicateTexts`, `pixelDuplicates`, `textTimeline`, `repeatedTexts`, `plateCheck` in
  `ui.js`; `figureGround`, `clusterColors` in `color.js`; `layoutChecks` takes per-side safe margins.

**Performance, animation timing, clips**
- `witness measure perf [--time 3] [--input ...]`: steps one frame at a time and reads the adapter's `perf` after each:
  the game's `update_ms` (else `frame_ms`; else wall time) p50 / p95 / p99 / max with its frame, frames over the 1/fps
  budget, wall time per step next to it, spikes (over 2× the median and +2 ms) with what changed in that frame (a
  deterministic second run: entities added by type, new state changes, `perf.counts` deltas), memory growth from
  `perf.memory_mb` (MB/s, flagged when it climbs steadily), entities piling up, frames getting slower. The report says
  plainly that timing is not deterministic. Gate it: `--expect "p95 < 8"`, `"spikes == 0"`, `"!memoryGrows"`.
- `witness measure anim`: frames per pose, poses per second, loop length (poses and frames; ping-pong cycles too),
  holds longer or shorter than usual with their frame ("pose 2 held 12f at f36–f47 (usual 6f)"), loops that ran long,
  the order breaking (a skipped or extra pose). From a state field (`--of "state.player.anim"`, exact), a fixed or
  followed box (`--region`, `--follow`: sprites animating in place), or the moving objects `measure motion` tracks
  (each object's own pixels; frames where it merged with something are left out). Shape changes in step with a
  fractional speed are reported as sub-pixel shimmer, not animation (seen on `examples/arena`: 1.33 px/f repeats every 3f).
- `witness shot --clip [clip.png] --from 1 --to 2 [--every 1/30] [--scale 0.5] [--speed 0.25]`: an animated PNG (own
  APNG encoder: acTL/fcTL/fdAT, only changed rectangles stored, repeated frames merged) for the owner to watch in a
  browser, at game speed; capped at 600 frames and `--max-mb 8` (frames are dropped until it fits, and the output says
  so). The CLI reminds the AI reader that image tools show only frame 1 (use `--sheet`).
- `listen` timeline: with no music, the level lane is a 10 ms peak envelope in dBFS instead of the 400 ms loudness
  curve, so each sound's attack, length and tail are visible.
- Speed: `trace`, `eval --when`, `measure jump|move|hitstop|curve`, `listen --events`, `window` and `heatmap` now send the
  protocol's snapshot `paths` filter (the top-level keys the expressions read, e.g. `["player", "entities"]`). It is
  checked against one full snapshot (an adapter that drops a key turns it off), a sample that fails is re-checked in
  full, and `WITNESS_PATHS=0` disables it. A trace of 600 frames with a 200 KB world: 0.81 s → 0.28 s.
- Media: `src/media/apng.js` (`encodeAPNG`, `decodeAPNG`), `src/media/anim.js` (`poseLabels`, `poseDistance`),
  `peakEnvelope` / `levelLane` in `spectrogram.js`, `scaleImage` in `sheet.js`; `src/core/perf.js`, `src/core/anim.js`.

**Web / WASM builds on phones: device profiles, WebKit, device pixels, audio unlock, Emscripten**
- Device profiles for browser launches: witness.json `launch.device` or `--device iphone-15 | iphone-15-safari |
  iphone-15-pro-max | iphone-se | ipad` (`-landscape` too; or custom `{width, height, dpr, touch, mobile, userAgent,
  standalone, screen, platform, maxTouchPoints}`): CSS viewport, devicePixelRatio, touch, mobile viewport, user
  agent, `navigator.platform` and `maxTouchPoints` matching it ("iPhone" / "MacIntel", 5: the usual iPad check
  `platform === "MacIntel" && maxTouchPoints > 1` passes; headless engines said "Win32" and 0 or 1), `screen` at the
  portrait point size in both orientations (as iOS), and for Home Screen web apps `navigator.standalone` /
  `display-mode: standalone`. The Safari tab's landscape viewport is its own, 734×343 (Playwright's "iPhone 15
  landscape"), not the portrait one swapped. Safe areas are not emulated (`env(safe-area-inset-*)` is 0 headless):
  doctor names the `measure ui --safe` preset for the profile. `--engine webkit` (iPhone/iPad Safari's engine) or `firefox`;
  when the engine's build isn't installed the error gives the install command (`npx playwright install webkit`, no
  admin). Playwright's WebKit for Windows has no Web Audio and no TouchEvent: Witness puts in a silent AudioContext so
  pages load, and doctor says so. `WITNESS_PLAYWRIGHT=<folder>` finds Playwright outside the game project.
- `witness doctor` on a browser launch: engine, device, page (viewport, DPR, screen, touch points, platform; ⚠ a
  touch profile reporting under 2 touch points), the safe-area preset to check, and how the main canvas lands on the
  screen from the layout ("canvas#game 320×180 shown at 361×203.06 CSS px = 1083×609.19 device px: ×3.3844, not a
  whole number: pixels drawn unevenly (some 3 px, some 4 px wide)", or "×3 upscaled with smoothing: blurry") and from
  a capture at device pixels ("≈×3.384 × 3.380, uneven: one game pixel is 3 or 4 device px; 38.4% of game pixels are
  4 device px wide (from the layout's ×3.3844)": the share is the layout's exact fraction, 1083 = 3·320 + 123; an
  integer layout scale is checked cell by cell; when the picture disagrees with the layout by over 3% it says it
  couldn't read the picture instead of ✔). `summary.web` in `--json`.
- `--capture canvas | element | screen` (witness.json `launch.capture`): screenshots from the game's buffer (default),
  the canvas as the screen shows it, or the whole viewport, both at device pixels (`shot` says "1083×612 device px:
  element capture at DPR 3, not game pixels"). Commands that place game-pixel coordinates on a screenshot refuse
  device-pixel captures with a clear message (`shot --crop/--follow/--annotate/--scale`, `measure ui`, `figure`,
  `align`, `registration`, `anim --region/--follow`, `motion --region`); `test` warns when it matches screenshots.
- `measure scale` reads any scale from runs of one colour, refined to the pixel grid that holds the colour changes
  (a few % in from the edges unless `--region`, so an element capture's rounded border doesn't count): ✖ FRACTIONAL
  (`≈×3.38`, a source pixel drawn 3 or 4 px; the share drawn wider is the scale's fraction) and ✖ BLURRY (hard edges
  smeared over 2+ pixels: smoothing or filtered upscaling), where it used to say "no pixel grid larger than 1". Soft
  one-pixel steps alone (a 1:1 gradient, anti-aliased art) are not blur, and a 1:1 picture still says "no pixel grid
  larger than 1", ok. Synthetic nearest-neighbour scalings of ×2.5, ×3.384375, ×3.684, ×4.2 and a sparse ×2.14375
  with a rounded border: within 0.05% (share within 1%). Real captures of examples/js-browser: iPhone 15 ×3.384 /
  3.383 (layout 3.3844, 38% of pixels 4 px), iPhone SE ×2.144 / 2.143 (layout 2.1437, 14% 3 px), iPad ×4.925 / 4.923
  (layout 4.925). Media: `pixelRuns` in measure.js (also `grid`, `smearPercent`).
- Audio unlock (the iPhone "no sound until a tap" bug): every browser launch emulates the autoplay policy in the
  page, the same in every engine. Default `auto`: Witness counts as the first gesture. `--no-auto-unlock` (witness.json
  `launch.audioUnlock: false`): like iPhone Safari, an AudioContext starts suspended and frozen (the JS adapter's
  captured context doesn't render, `currentTime` stays 0, the capture is silent; music queued while locked plays
  from its start after the tap), and `resume()` works only while a gesture is being handled: Witness input that is one (key down, mouse
  button, finger lifted, text; adapters mark it) or real browser input. `doctor --no-auto-unlock` taps the canvas
  centre, clicks, presses space and enter, and says which resumed audio (on a touch device a key alone is a ⚠), or
  that it stayed suspended with the number of blocked `resume()` calls. Tests read `web.audio.state`,
  `web.audio.blocked`, `web.dpr`, `web.device`.
- `dom:tap:x,y@t`, `dom:click:x,y@t`, `dom:key:space@t` input items: real (trusted) browser input through Playwright
  at that frame (game pixels mapped onto the canvas), for unlock paths that listen to the DOM (SDL3's).
- C/C++ in the browser: compiled with emcc, `witness.h` uses no sockets; `adapters/cpp/witness_emscripten.js`
  (`--pre-js`) holds the WebSocket and calls back into the module (`witness_emscripten_inbuf/recv/closed`, exported by
  the header). `witness_run()` returns control to the browser and keeps the runtime alive; in witness mode the game
  doesn't start `emscripten_set_main_loop`. The shim answers `screenshot` from the canvas when the game has no
  handler and keeps WebGL drawing buffers. Closure-safe for `-O2 --closure 1` (quoted names wherever they cross the
  bundle's edge; checked by a test that scans the files). `witness.h` marks gesture input around the game's `input` handler.
  adapters/cpp/GUIDE.md §13 "Web (Emscripten) builds". **Not verified with a real emcc build** (none here): the C side
  is compiled natively against a stand-in `emscripten.h` (C and C++, warnings as errors) and driven through the real
  shim and CLI (doctor, the shared coins test ×2, 23 of 23 gestures marked); the shim runs in Chromium and WebKit
  pages against a JavaScript stand-in for the module on a growing `WebAssembly.Memory`.

**Fixed**
- JS adapter, WebAudio capture: a sound started at exactly `ctx.currentTime` began on the rendered frame or one
  sample later depending on how long the page had run before the reset (the engine turns the time back into a frame
  and rounds up), so the same run could give different audio after a different history: 3 of 40 histories in
  examples/js-browser. `currentTime` now reads half a sample after the rendered frame: 0 of 120.
- `measure motion` (and `measure anim`) took a lone sprite moving over a plain background for a scrolling camera
  (the picture shift matched the sprite); camera tracking now keeps the camera still when under 2% of the picture
  changed between frames in up to 4 blobs. A sparse scene that scrolls (a starfield: many small changes that one
  shift explains far better than none) is still found as a camera move.
- `trace --xy`: with `--no-chart` it reported a valid position as "not a position" and `--save` stored an empty
  path; path length counted respawn teleports as distance walked (a run with two deaths read 480 instead of 260):
  teleports (the step into a respawn after the death flag, or a step over 10× the usual one) are left out, listed
  ("2 teleports left out: f65, f130", `data.xy.runs[].jumps`) and drawn as thin dotted hops; the dot every second
  vanished when `--every` didn't divide the tick (now the nearest sample).
- `trace --against base.json --save new.json` saved the baseline's series instead of this run.
- `trace --compare` with only `--xy` said "A and B identical on all 0 series": the xy position is now compared per
  axis.
- Deaths while the position is null (games that remove the player while dead) are placed at the last position seen
  (`trace --xy`, `heatmap`), not dropped ("2 in 0 cells").
- `heatmap`: each run counted one frame too many (2.517 s for `--time 2.5`); the automatic cell collapsed to ~1e-10
  for an idle player (now at least 1 unit, or 1/64 of the screenshot behind it); the help said "1/16 of the area"
  (it is 1/16 of the longer side).
- Histograms (`trace --hist`) crashed above ~120k samples (`Math.min(...)` stack overflow).
- `measure ui`: pixel-mode text rows depended on unrelated shapes elsewhere on screen; outlined HUD text (yellow
  letters, black outline) was failed on its fill-vs-background ratio: the outline is now measured and the stronger
  edge is reported, with both ratios ("outlined in rgb(0,0,0): text/outline 19.56, outline/background 12.55,
  without the outline 1.56"); a zero-size `state.ui` text element was called "one flat colour (text not drawn?)".
- `measure colorblind --a/--b` now takes `diff:<png>` masks, as `contrast` does.
- `measure palette`: `--max` merge suggestions could point at each other (both being removed); targets are now
  only colours that stay. Lospec Paint.NET `.txt` palettes (`;` comment lines, AARRGGBB) failed to parse or read
  as the wrong colours. Key colours (`dominantColors`) are most common first again after merging.
- `measure perf`: crashed when memory was reported on fewer than 3 frames (`--time 2f`); a counts peak was labelled
  one frame after its spike (f91 vs f90).
- `measure anim --of` a missing field said "never visible"; it now says the path is undefined on every frame.
- `shot --clip`: the reported length used the requested range, not what was written (wrong when the range isn't a
  multiple of `--every` or frames were dropped for size); a still stretch longer than 65535 delay units was cut to
  that length (now carried on in repeats storing one pixel).

**Adapters**
- Sound event helpers are in every adapter: C/C++ `witness_sound(name)` / `witness_sound_ex(...)`; JS, Python,
  Java, Rust, Lua `sound(...)`; C#, Unity `Witness.Sound(name, volume, x, y)` (Unity also `WitnessBridge.Sound`);
  Godot GDScript `sound(name, volume, pos)`, Godot C# `WitnessNode.Sound(...)`; Go `witness.Sound(name,
  witness.Volume(v), witness.At(x, y))`.

**Behaviour changes**
- `measure scale` on a fractionally scaled or smoothed picture is now `ok: false` (✖ FRACTIONAL / ✖ BLURRY; it said
  "no pixel grid larger than 1", ok). Summary adds `fractional`, `scaleX`, `scaleY`, `softPercent`, `smearPercent`.
- JS adapter: a captured AudioContext reports and honours `suspend()` and `close()`: while not running it is frozen
  (no rendering, `currentTime` still, scheduled sounds wait, silent capture) and resumes where it stopped; its
  `currentTime` is half a sample after the rendered frame.
- Browser device profiles report `navigator.platform` / `maxTouchPoints` 5 / the portrait `screen` of the device:
  a game that picks its touch or iPad UI from them now shows that UI under `--device` (it showed the desktop one).
- `trace --json` `summary`: vector series are summarized per axis (`"state.player.pos.x": {start, end, min, ...}`)
  instead of `{"error": null}`. `trace` now accepts `--expect` (over the summary).

### Adoption steps (0.6.0 → 0.7.0)
1. Update the plugin (`claude plugin update witness@witness-tools`) or pull the repo.
2. If a script reads `trace --json` `summary` for a vector expression: read the per-axis keys (`<expr>.x`, `<expr>.y`).
3. *Optional:* expose `state.dead` (or `state.player.dead`) so `trace --xy` and `heatmap` mark deaths without
   `--deaths`, and `state.map` with a `cell` size so paths and heatmaps are drawn over the level.
4. *Optional:* list the HUD and menus in `state.ui` (see [PLAYTEST.md](docs/PLAYTEST.md#snapshot-conventions)) so
   `measure ui` checks exact rects instead of guessing text rows from pixels; games that honour the reserved reset
   param `window` can be swept with `measure ui --window`.
5. *Optional:* add `memory_mb` (and `counts` such as particles or bodies) to your adapter's `perf` reply, so
   `measure perf` can show leaks and what a spike spawned; adapters that answer `perf` already give frame times.
6. *Optional:* if your adapter implements the snapshot `paths` filter, check it returns the asked-for top-level keys
   unchanged (Witness turns a wrong filter off by itself, but then gets no speed-up); `WITNESS_PATHS=0` turns it off.
7. If a test or script gates on `trace --xy` path length or `heatmap` seconds: re-check the numbers (respawn
   teleports no longer count as distance, and each heatmap run is one frame shorter).
8. *Optional:* C#, Unity, Godot, Go and Lua games can re-vendor their adapter and call its `sound(...)` helper where
   a sound starts, so `listen` and `effect` can name sounds.
9. Browser games tested with `--device`: re-check screenshots and goldens made with a device profile (the page now
   reports the phone's platform and 5 touch points, so a game may switch to its touch UI), and re-vendor the JS
   adapter (`adapters/js/witness.js`) so suspended audio is frozen as on an iPhone. C/C++ web builds: re-copy
   `witness.h` and `witness_emscripten.js` (closure-safe).
10. *Optional:* `measure ui --safe`: pick the preset for how the game ships (`iphone-safari-portrait` for a Safari
    tab, `iphone-portrait` for a Home Screen web app, `iphone-max-*` for 430 pt phones); a letterboxed canvas is now
    fitted (`--fit contain`), so side insets that fall in the bars no longer fail.
11. If a test or script gates on `measure ui` (`ok`, `problems`, `lowContrast`): two new ✖ kinds can appear (`duplicate`,
   `no-plate`), and text over a busy background is now judged by its worst glyph edge (`no-plate`) instead of the
   averaged `contrast` finding. Re-run it once and fix or accept what it finds.
12. *Optional:* honour the reserved reset param `hide: [ids or type names]` (don't draw those entities; change
   nothing else) so `measure figure` gets exact silhouettes; without it the silhouette is estimated from the
   entity's state `box`/`rect` or the sprite at its position. Phone/web builds: `measure ui --safe iphone-landscape`
   (or `iphone-portrait`, `iphone-se`, `ipad`) on a screenshot of the phone-sized layout; list toasts in `state.ui`
   only while they show, so `measure ui --from/--to` can catch repeats.
13. If a script gates on `measure scale`'s `ok`: fractional or smoothed pictures now fail; re-check them.
14. *Optional, web games:* re-vendor `adapters/js/witness.js` (determinism fix for sounds started at `currentTime`,
   gesture marking), run `witness doctor --device iphone-15` (and `--engine webkit` after
   `npx playwright install webkit`), and `witness doctor --no-auto-unlock`: if audio stays suspended, call
   `ctx.resume()` inside the touchend/click/keydown handler. Pin it with a test reading `web.audio.state`.
15. *Optional, C/C++ web builds (Emscripten):* re-vendor `witness.h`, copy `witness_emscripten.js` next to it, link it
   with `--pre-js`, and skip `emscripten_set_main_loop` in witness mode (adapters/cpp/GUIDE.md §13). Native builds
   need nothing.

## 0.6.0 (2026-10-19)

**Perception: measure what you used to eyeball**
- `witness effect --input "j@1"`: input → reaction latency in frames, from state, pixels and audio (vs the same run
  without the input). Verdict line: "input → picture in 1f (feels instant) · state in 1f · sound in 2f".
- `witness ab --a <variant> --b <variant> --at 3.2 [--rect x,y,w,h] [--from --to --every] [--state]`: run the same
  scenario twice with one difference (env var, `params={...}`, `scene=`, `seed=`, `input=`, `cmd=`) and compare:
  changed px, mean luma/colour delta, bbox, SSIM, an A | B | changes picture, filmstrips of both, state diffs.
- `witness measure jump | move | hitstop | curve`: apex, hang, airtime, gravity; top speed, time to top speed, stop
  distance; hitstop frames, all from state. `measure registration`, `measure align` (sprites vs state positions and
  hitboxes), motion v2 (every moving object tracked, flicker, stutter, camera scroll, `--camera state`).
- `witness window`: sweeps an input's timing to measure coyote time, jump buffering, parry windows, cooldowns.
- `--expect "apexPx between 60 and 70"` on measures, and `measure` steps inside test files.
- Filmstrips: `shot --sheet`, `--auto N` (picks the key frames), `--crop`, `--zoom`, `--follow`; `shot --annotate`
  draws entity boxes and labels from state.
- Diff v2: regions classified appeared / gone / moved / changed with vectors, camera shifts undone, SSIM.
- Time queries: `eval --when "expr"`, `eval --diff t1,t2`; `prev`, `rose`, `fell`, `changed`, `since` everywhere; test
  range steps `always` / `never` / `eventually` / `within` that name the failing frame.
- `listen`: matches sounds to inputs and game events ("j pressed f60 → swing at +1f", missing and double sounds), true
  peak, short-term loudness, clicks, pops, repetition, `--loop` seam checks.
- `eval --keys` shows vectors, groups entities by type; `eval --summary`.
- Charts: input bars, event markers, misspelt series reported, per-axis table with frames.
- **Fixed wrong answers:** expression typos printed blank values silently; `prev` was null in trace/eval; motion
  speed read half the real value when the object was visible in frame 0; identical sounds split into phantom ones;
  chart time labels rounded wrongly; trace samples alternated 2 and 3 frames.

**Playtests**
- `witness play check` (and `play suggest`): which "playtest-ready snapshot" items are present or missing; the
  checklist with examples per genre is at the top of docs/PLAYTEST.md.
- `witness play batch --goals goals.txt`: runs Sonnet-low testers itself as headless `claude -p` processes (2 at once),
  with a combined summary in `witness/playtests/batch-<time>.md`. Works from engineer agents that can't spawn
  subagents.
- New snapshot convention: doors and cells to avoid (map `+` door / avoid characters, entities with `avoid: true`,
  `door: true` or typed Door/Stairs/Exit/Portal, `leadsTo`). Paths go round them unless they're the target.
- Fixes from Embervale: `talk` checks who answered; walls longer than a moving map window are walked round and dead
  ends remembered; moving map windows merge into one memory (and `play.map` / `play.scene` decide the scene key);
  entering the goto target's building finishes the goto and the chain continues; regen/damage-over-time merged into
  one line; listed things preferred over remembered ones; no duplicate "gone" events.

**Protocol (all optional, old adapters unaffected)**
- Sound events: `{"event": "sound", "name": "jump", "frame": 60, "volume?": 0.8, "pos?": [x, y]}`. Helpers:
  C/C++ `witness_sound(name)` / `witness_sound_ex(name, volume, has_pos, x, y)`; JS, Python, Java, Rust `sound(...)`.
- Reserved reset param `camera: "hold"` (CLI `--hold-camera`): keep the camera fixed for pixel measurements.

**Behaviour changes**
- Every `--json` output is now one envelope: `{ok, command, verdict, summary, data, files}`. `eval` rows moved to
  `data.rows`, `trace` series to `data.series`.
- `shot --diff` with different image sizes is an error unless `--resize`.
- `listen` exits 0 even when sounds are missing; gate it with `--expect "missing == 0"`.

### Adoption steps (0.5.0 → 0.6.0)
1. Update the plugin (`claude plugin update witness@witness-tools`) or pull the repo.
2. If any of your scripts parse `--json` output: read results from `data` (`data.rows` for eval, `data.series` for
   trace).
3. If you use `shot --diff` with images of different sizes: add `--resize`.
4. If you gate on `listen`'s exit code: use `--expect "missing == 0"` instead.
5. Run `witness doctor` and `witness test --repeat 2`: nothing else should change.
6. *Optional:* re-vendor `witness.h` (or your adapter) and call `witness_sound("name")` where the game starts a sound,
   so `listen` and `effect` can name sounds and match them to causes.
7. *Optional:* honour reset param `camera: "hold"` (freeze the camera) and drop any custom camera-hold switch.
8. *Optional:* mark doors / no-go cells in the snapshot (see docs/PLAYTEST.md, snapshot conventions: "Cells to keep off"), and run
   `witness play check` to see what else the playtest checklist suggests.
9. *Optional:* replace hand-written A/B and contact-sheet scripts with `witness ab` and `shot --sheet`.

## 0.5.0 (2026-10-18)
- `witness clean [--all]`, `witness play clean [t1|--all]`; automatic pruning of old playtests, recordings and
  screenshots on `play start` and `test` (witness.json `"retention"`).
- Retreat seeks cover and counts ranged shooters; team score and limit in observations.
- **Adoption:** none required. *Optional:* set `"retention"` in witness.json.

## 0.4.x (2026-10-18)
- 0.4.0: live playtests (`--live`), `--watch` (`WITNESS_WATCH=1` game-side convention, PROTOCOL.md §9), autofight,
  touch `cancel` phase, `replay.ignore`, doctor shows touch mode. 0.4.1: short per-session tester commands.
  0.4.2: `--watch --turns`.
- **Adoption:** *optional* `WITNESS_WATCH` support (show the window, drop real input, pump events while idle);
  *optional* record FINGER_CANCELED with `witness_record_touch_ex(..., WITNESS_TOUCH_CANCEL, pressure)`;
  *optional* replace window-dependent replay workarounds with witness.json `"replay": {"ignore": [...]}`.

## 0.3.0 (2026-10-18)
- `witness play`: agent playtests (reflex layer, session daemon, reports, frame-exact replays).
- **Adoption:** add a `"play"` section to witness.json (`witness play suggest --write`).

## 0.2.0 (2026-10-18)
- doctor A/B/A determinism, `test --repeat N`, `"match"` steps, replay end-state check, `witness measure`, touch input.
- **Adoption:** re-vendor the adapter; record releases on focus loss; make reset clear everything (doctor tells you).
