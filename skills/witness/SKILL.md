---
name: witness
description: 'Witness lets you see, hear and prove a game headlessly — in any language or engine (C/C++, Rust, Go, C#, Unity, Godot, Java/LibGDX, Python/pygame, Lua/LÖVE, JS/TS web). Use it whenever you are building, debugging, testing or polishing a GAME (or any real-time interactive app): to wire the Witness adapter into the project, then verify gameplay with scripted-input tests, query game state at any moment, chart values over time, take and diff screenshots, analyze the game''s audio, and replay a human''s recorded play session.'
when_to_use: 'User asks to test/verify/debug a game, "make sure it works", check a mechanic, reproduce a bug they hit while playing, look at what the game renders, check sound/music, add automated gameplay tests or CI for a game, or set up Witness. Also when you have changed game code and should prove it still works, and after building a level or mechanic, to have a cheap tester subagent play it (agent playtest) before handing it over.'
---

# Witness: see, hear and prove any game

Witness drives the game through a tiny **adapter** inside it (one file per language). The game
then runs **headless and deterministic**: you send inputs, step frames, and read back state,
screenshots and audio. Use it so you never hand over game work you haven't actually checked.

CLI: `node "${CLAUDE_PLUGIN_ROOT}/bin/witness.js" <command>` (shown below as `witness`).
Run it from the game project (it finds `witness.json` in the current or a parent folder).

## 1. Set up (once per project)

1. `witness init` detects the language/engine, copies the adapter into the project, and writes
   `witness.json`, a starter `witness/smoke.witness.json`, and `witness/ADAPTER-GUIDE.md`.
   (`witness adapters` lists ids; force one with `--lang <id>`.)
2. **Read `witness/ADAPTER-GUIDE.md` and wire the adapter in.** The usual shape:
   * at startup, if the adapter reports active (WITNESS_ADDR is set), connect and send hello
     (name, fps, size, capabilities, custom calls);
   * in witness mode, **don't run the real-time loop**. Step only when told to, with the given
     fixed dt, through the game's normal update path;
   * inject input events through the engine's normal input path;
   * **seed every RNG** from `reset(seed)` and never read wall-clock time in gameplay;
   * `snapshot` returns game state as JSON. Include `entities: [{id, type, pos, ...}]` if you
     can: it unlocks `count()`, `first()`, `near()`;
   * optional: screenshot (RGBA readback), audio (render the mixer into a buffer), custom
     `call`s for test setup (teleport, give item, set scene …), logs.
   Make it **zero-cost when inactive**, so normal builds behave exactly as before.
3. Set `"launch"` in `witness.json` to start the built game (`"build"` optionally runs first
   with `--build`).
4. `witness doctor` must say **"all good"**. It checks the connection, capabilities, a
   step and a snapshot, screenshots, audio and **determinism**: a run, a different run, then
   the first run again in the same process must give identical state, screenshot and audio.
   Fix anything it reports before writing tests. Doctor's run is short, so also run
   `witness test --repeat 2` once you have tests: the game's real scenarios (journeys, fights,
   menus) must repeat exactly too. Optionally expose a snapshot `digest` (hash of the full
   internal state) so hidden state is compared as well.

## 2. The loop: always verify your work

```bash
witness test                                   # all witness/*.witness.json|mjs tests (--repeat 2: prove determinism)
witness diverge a.witness.json --name "x"      # a flaky test: two processes side by side, the first frame and paths that differ
witness eval --keys                            # every state path (vectors inline, entities grouped by type, ~ = live)
witness eval --at 2,90f "state.player.hp" "count('Enemy')"   # ask instead of guessing (times: seconds or 90f frames)
witness eval --when "state.gate.open" --time 6 --input "e@2"  # the exact frame a condition becomes true, and its spans
witness eval --diff 1,3 --input "e@2"          # what changed in the state between two moments (entities by id)
witness effect --input "space@1"               # what an input causes, and how many frames later: state, pixels, audio
witness window --input "right@0-2, space@{t}" --t 0.9..1.3 --expect "state.player.jumps == 1" --at "{t}+2f" --ref "fell(state.player.grounded)"   # coyote/buffer/parry windows
witness measure jump --y "state.player.pos[1]" --input "space@1"   # apex, airtime, hang, gravity (feel numbers)
witness measure move --x "state.player.pos[0]" --input "right@1-2" # top speed, accel frames, stop/slide
witness measure hitstop --paths "state.player.pos" --input "right@0-2, j@1"   # freezes between motion
witness measure curve --of "state.camera.pos[0]" --vs "state.player.pos[0]" --input "d@1-3"  # rise/settle/overshoot/lag/stutter
witness trace --watch "state.player.pos, state.score" --time 4 --input "space@1" --events "land: rose(state.player.grounded)"
witness trace --watch "state.player.pos[1]" --input "space@1" --compare "GRAVITY=0.5"   # A/B on one chart: B − A, first differing frame
witness trace --watch "..." --save base.json   # then after a code change: --against base.json (before/after deltas)
witness trace --xy "state.player.pos" --input "right@0-3" --hist   # the path over the level (start/end/deaths) + histograms
witness heatmap playtests                      # where testers spent time and died (also: replays, last, --seeds 1,2,3)
witness shot --at 1,4 --input "right@0-3"      # PNGs: OPEN THEM with your image tool and look
witness shot --from 1 --to 1.5 --every 2f --sheet --follow "state.player.pos" --zoom 3   # a whole motion in one picture
witness shot --from 0 --to 4 --auto 9          # the 9 frames where the picture changes most (key moments)
witness shot --at 3 --save-ref before            # a named baseline: witness/refs/before.png (never pruned; commit it)
witness shot --at 3 --diff before              # what changed vs it: "moved +80,0", appeared, gone; camera shifts undone
witness ab --a LIFT=0 --b LIFT=1 --input "right@0-3" --at 3.2 --rect 200,100,64,64   # A/B: changed px, luma Δ, A|B|diff, --state
witness measure registration --pos "state.player.pos" --at 1 --time 1 --input "right@0-2" --hold-camera   # sprite vs state, foot slide
witness listen --time 8 --input "space@1" --events "land: rose(state.player.grounded)"   # sounds vs their causes
witness replay last --shot                     # what the human saw when they hit the bug
witness call teleport 100 200 --at 1           # run a game command, then print the state
witness measure motion --at 1 --time 1 --input "right@0-2"   # every mover: speed, jitter, stutter, flicker; camera scroll + hitches
witness shot --at 2 --annotate                 # every entity boxed + labelled (#5 Wolf hp=3 state=windup) on the shot
witness measure align --at 2                   # are sprites drawn where the state says? art offsets, hitbox vs art
witness measure scale|box|contrast ...         # pixel facts: integer scale/blur, sprite box, WCAG contrast
witness measure ui --at 2 --out ui.png         # HUD/menus: clipped, off-screen, overlaps, tiny or low-contrast text, text without a plate, the same text twice (state.ui; else a pixel guess)
witness measure ui --at 2 --safe iphone-landscape   # what sits under the Dynamic Island / home indicator (Home Screen app; a Safari tab: iphone-safari-portrait; also iphone-max-*, iphone-se, ipad)
witness measure ui --at 2 --device iphone-15        # phone / DOM game, one launch: 11 pt text, 44 pt tap targets (button / tap:true, hit box), "scroll"/"parent" for lists, gradient text not scored
witness measure ui --from 0 --to 60 --within 10     # toasts shown again within 10 s, text doubled at any frame
witness measure figure --of Player --params '[{"hour":12},{"hour":22}]'   # hero edge contrast vs each ground surface, day and night
witness measure colorblind --at 2              # protan/deutan/tritan pictures + which sprite colours become confusable (ΔE)
witness measure palette shot.png --palette pal.hex   # pixel art: off-palette pixels and where; --max 16 colour budget
witness measure anim --of "state.player.anim" --input "right@0-2"   # frames per pose, loop length, doubled/dropped frames (or from pixels: no --of)
witness measure perf --time 5 --input "..."    # frame cost p50/p95/max, spikes + what changed then, memory leaks (timing varies run to run)
witness shot --clip --from 1 --to 3            # an animated PNG for the USER to watch (you see only frame 1: use --sheet)
```

* **A/B anything** (a flag, a rig, a mask, a param, an input): `witness ab` (pictures) or `trace --compare` (values over
  time), never a hand-written comparison script. Tuning by editing code: `trace --save` before, `--against` after.
  `--hold-camera` asks games that support it (reset param `"camera": "hold"`) to keep the camera still for pixel work.
* **Pick the tool by the question.** Changed a control → `effect` (latency) + `measure jump|move`. Timing that should "feel fair" (coyote time, buffer,
  parry, i-frames, combo windows) → `window`. Animation or juice → `shot --sheet` (and look). "When does X happen?" → `eval --when`. "What did that do?" → `eval --diff` or
  `effect`. A rule that must always hold → a test range (section 3). Sound wiring → `listen --events`. HUD or menu work → `measure ui` (expose `state.ui`); "can I see the hero on every ground?" → `measure figure` (honour the reset param `hide`); colours that mean something (enemy vs ally, danger) → `measure colorblind`. Sprite animation → `measure anim`. "Is it slow / does it leak?" → `measure perf`. Show the user motion → `shot --clip`. The numbers
  come from the game's own state, pixels and audio: quote them to the user instead of "feels fine".
* **Frames.** Offsets read `+Nf`: N frames after the input's frame; `+1f` is the next frame (immediate). Any time can
  be given in frames: `--at 90f`, `--every 1f`, `space@60f`.
* **Scripted input** (`--input` and test `input`): `key@t` taps, `key@a-b` holds,
  `click:x,y@t` (or `@a-b` to hold), `mouse:x,y@t`, `drag:x1,y1->x2,y2@a-b`, `wheel:+3@t`,
  `action:jump@t` (games with input mapping), `pad:a@t`, `touch:x,y@t` (finger tap; `@a-b`
  holds, `touch2:` = second finger), `swipe:x1,y1->x2,y2@a-b`. Keys are lowercase
  names: `a`–`z`, `0`–`9`, `space`, `enter`, `escape`, `left`, `right`, `up`, `down`, `shift` ….
* Runs are deterministic: the same command gives the same result, so a failing test is a
  real bug, not flakiness. Every `--json` prints `{ok, command, verdict, summary, data, files}`.
* **Look at screenshots, sheets and charts** with your image viewer. Judge composition, readability
  and whether the action is framed. For audio, read the `listen` report: which events got their sound
  (✔/✖/⚠ double), pitch movement, length, loudness vs music, and the Problems list.
* **Sound names**: games can announce sounds (`witness.sound("jump")` in the adapters), so `listen` names them
  and ties them to their cause. Without it, `listen` still matches sounds by onset.
* **Web builds on phones** (JS, or C/C++ via Emscripten + `witness_emscripten.js`, see the cpp GUIDE §13): add
  `--device iphone-15` (also `iphone-15-safari`, `iphone-se`, `ipad`, `-landscape`) and `--engine webkit` to any
  command. `doctor` then says how the canvas lands on the screen (exact ×k, fractional = uneven pixels with the exact
  share drawn wider, smoothing = blur); `shot --capture element` + `measure scale` checks it from device pixels (crop,
  follow, annotate and state-rect measures refuse device-pixel captures). A picture with two scales (a ×5 world
  under a ×4.11 UI) is read region by region (name them with `state.layers [{name, rect}]`; `doctor --scale-rect` /
  `measure scale --rect` read chosen rects). Safe areas: `--safe-insets` rewrites the page's env(safe-area-inset-*)
  to the device's insets (0 without viewport-fit=cover, as on iOS; doctor counts the uses and ⚠ names any it
  couldn't rewrite), `--safe-overlay` draws the island and corners on screenshots;
  a HUD drawn into the canvas: run the `measure ui --safe` preset doctor names. `doctor --no-auto-unlock` tests the iPhone "no sound until a tap" bug
  (audio is frozen while suspended, as on the phone); tests assert `web.audio.state == 'running'` after
  `touch:x,y@t` (or a real `dom:tap:x,y@t`). A web build needs an AudioContext in witness mode for that check
  (SDL: open the device, fed silence; cpp GUIDE §13). Keep a web config beside the desktop one: `--config
  witness.web.json`.
  Accessibility: `--reduced-motion` / `--color-scheme dark` (witness.json `launch.media`, also `forcedColors`,
  `contrast`) are emulated by the browser, so `matchMedia` and `@media` both see them. Speed: playtests render on the real GPU by default (unset `launch.gpu`); `--gpu` (witness.json
  `launch.gpu: true`, `WITNESS_GPU=1`) does it for tests and shots too, instead of SwiftShader (The Fort ~3× faster; WebGL gains most, a plain 2D canvas maybe nothing; the
  renderer is printed; screenshot matches default to ±8; software again while the owner has a game open). A slow `call` / `eval`
  (cold WebKit under load): `WITNESS_CALL_TIMEOUT=120` or `launch.callTimeout`; the error names the call and an
  unresolved game promise. Steps go at most 120 frames per request and their wait grows with the measured speed; a
  game under half real time (software GL in a big battle) prints one `▸ note: the game runs at 0.12× real time here`. A config may live outside the game (e.g. the temp folder): Playwright is then found from
  the current folder, Witness or a global install.

## 3. Test files: prove gameplay, keep it proven

`witness/*.witness.json` (or `.witness.mjs` exporting the same array):

```json
[
  { "name": "jumping onto the ledge collects the gem",
    "seed": 1, "scene": "level1", "input": "right@0-1.2, space@0.6",
    "steps": [
      { "at": 1.5, "expect": ["state.score == 1", "count('Gem') == 0", "state.player.grounded"] },
      { "at": 1.6, "call": ["teleport", 10, 20], "expect": "dist(state.player.pos, [10, 20]) < 1",
        "probe": "state.player.hp", "shot": "after-teleport.png" },
      { "from": 0, "to": 3, "always": "state.player.hp >= 0", "never": "state.player.pos[1] > 400",
        "eventually": "state.score == 1" },
      { "from": 0.6, "within": "20f", "eventually": "rose(state.player.grounded)" },
      { "measure": { "jump": { "y": "state.player.pos[1]", "input": "space@1" }, "expect": "apexPx between 60 and 70" } }
    ] }
]
```

* Each step at time `at`: `call` → `input` → `evalAs` → `expect` → `expectPage` → `probe` → `shot` → `match`. So an
  `expect` beside a `call` sees the state **after** the call (a warning reminds you; check the state before it in an
  earlier step), and an input's `@t` inside a step is **relative** to the step: `{"at": 1.3, "input":
  "dom:tap:196,40@1.4"}` taps at 2.7 s (warned when `@t` ≥ the step's `at`); write `@0.1` for 1.4 s.
* **Page checks** (adapters with `eval`; the game evaluates them, so a browser game can read the DOM):
  `"expectPage": ["document.querySelectorAll('#actions .abtn').length == 3"]` must each be truthy (a failure shows the
  value: `page … — got 2`); `"evalAs": {"btns": "document.querySelectorAll('.abtn').length"}` names a page value for
  this and later steps' `expect` (`"expect": "btns == 3"`). `expect` itself is over the JSON snapshot, not the page.
* **Wait for something**: `{"until": "state.phase == 'bidding'", "timeout": 5}` steps (every `every` frames, default
  1) until it holds, failing at `timeout` (default 10 s) with the last value; `untilPage` is a page expression for
  the same; a `call` / `input` on it runs before the wait, its `expect`s once it holds. With an `until` (or `after`)
  the test's point steps run in file order: no `at` = right after the step before, `"after": 0.5` = 0.5 s after it,
  `at` stays absolute (an error if the wait already went past it); file order then applies to every point step, so
  keep their `at`s in time order.
* **Per-test clock**: `"epoch": "2026-12-24"` (or `"now"`; ISO date/time, `"today"`, ms) on a test starts the game's
  virtual `Date` there for that test, instead of witness.json `clock.epoch` (needs `reset`; JS adapter games).
* **Range steps** check every frame from `from` to `to` (or `from + within`): `always` must hold on every frame,
  `never` on none, `eventually` on one. Failures name the frame: `always state.player.hp >= 0 — failed at frame 212
  (t=3.533s): got -1 >= 0`. Rules of the game ("can't fall through the floor") belong here, not in point checks.
* `"match": "label"`: the first capture of a label (state, digest, screenshot, audio) is the
  reference; any later capture of the same label in the run must be identical. Use it to prove
  the same scenario gives the same result after other tests ran.
* Expressions are JavaScript over the snapshot, with helpers: `state.*`, `count(type)`,
  `first(type)`, `all(type)`, `byId(id)`, `near(pos, type)`, `dist(a, b)`, `len(x)`,
  `approx(a, b, eps)`, `sum(list)`, `frame`, `time`, `prev` (the previous step; the previous frame in ranges, trace
  and eval), `rose(x)`/`fell(x)` (became true/false this frame), `changed(x)`, `since(x)` (frames since x became true).
* A failure prints both sides: `state.score == 1 — got 0 == 1`. Game error logs fail the test.
* **Measure steps** keep a number you tuned (jump, move, hitstop, curve, effect, window, with the CLI's option
  names) as a regression test: each runs its own scenario from reset and `expect` checks its summary. On the CLI the
  same check is `--expect "apexPx between 60 and 70"` (exit 1 when it fails; field names are in `--json`'s summary).
* Write a test for **every mechanic you build or fix**, and turn every reproduced bug into a
  test.

## 4. Replays of human play

When the human plays with `WITNESS_RECORD=witness/replays/session.jsonl` set, the adapter
records seed, frame times and inputs (F8 marks a moment). Then:
1. `witness replays` lists the sessions.
2. `witness replay last --at <marker time> --shot`, or `witness trace --replay last --watch "…"`,
   shows exactly what they saw.
3. Fix the bug, then add a test that reproduces it.
4. If the game writes `<file.jsonl>.state.json` at the end of a recording, `witness replay`
   checks the replay ends in exactly that state; recorded `scene`/`params` go to `reset`. Fields that legitimately
   differ (window-dependent ones) go in witness.json `"replay": {"ignore": ["view", "entities[*].dist"]}` or `--ignore`.

## 5. Run an agent playtest

`witness play` lets a cheap model **play** the game as a subagent and report back: feel, difficulty, confusing
spots, places it got stuck, bugs. Do it after building a level or a mechanic and before handing the work to the
user. Tests prove what you thought of; a playtester finds what you didn't. Full reference:
`${CLAUDE_PLUGIN_ROOT}/docs/PLAYTEST.md`.

1. **Config.** Add a `"play"` section to `witness.json`: at least `controls` (move, attack, block, dodge,
   interact, heal, choose…), plus `profile` (`topdown` | `platformer` | `fps` | `turn` | `defense`) if it isn't top-down.
   **Turn-based, card, board or menu games** use `"profile": "turn"`: expose `state.choices = [{label, id}]` (what the
   player can click or play now; `legal: false` for moves it can't take) and `state.yourTurn`, and say how a pick
   reaches the game (`"pick": {"call": "<fn>"}` gets the choice's id; or `"click"` on a choice `rect`). Testers then
   `pick <n|words>` and `wait` (until their turn), and see the game's own fields (`"show": ["score", "hand"]`) instead
   of a map. `play suggest` detects such games. A page taller than the phone: testers `scroll down|up [n]`,
   `scroll top|bottom` or `scroll to <words>` (recorded wheel input; a pick covered by a fixed bar fails with the
   fix, e.g. "scroll down 1"); `"scroll": {"call": "<fn>"}` lets the game scroll to a choice itself.
   **Static / tower / base defense games** (you never move, enemies come in waves) use `"profile": "defense"`: no move
   control needed, the base is `state.player` (pos, hp), enemies are listed closest first with arrival times, alerts
   don't break waits, and `fight enemies for 25s` waits for the next wave and ends on its time as a success. For a
   tap-to-shoot game set `"attack": "tap:target"` (or `"click:target"`) and give entities `screen: [x, y]` or the
   state a `camera: {pos, zoom}`. In any profile, `wait 5 quiet` isn't woken by alerts or hits, and a `call` the game
   answers with `false` / `{ok: false}` / `{error}` (or a throw) fails with its reason (`look --full` shows a long
   answer whole). A pick dialogue that ignores input for a moment after opening: give it `dialogue.ready: false`
   meanwhile (`choose` waits; without it, `choose` retries for 1 s). Damage no entity deals (bombs, artillery): set
   `state.lastHit = {by, type}` (set with each hit, cleared when an enemy hits) so deaths read "killed by Bomber bomb". Defense fights report one row per engagement.
   A screen full of text (a tournament result, rules): give `state.screenText` (the visible panel's text) so the
   tester reads it whole (`screen text:` line); observations cut dialogue / notice / menu at 600 chars and screen text
   at 1200 (`play.textCap`, e.g. `{"dialogue": 800}`), saying `(cut, N more chars; look --full)`.
   `witness play suggest` probes the game and proposes one (`--write` saves it). The harness works much better when
   the snapshot follows the playtest conventions (entity `hostile`/`item`/`talk`, enemy `state: "windup"` or
   `telegraph`, `dialogue`, `goal`, `map`, `won`/`dead`, doors with `leadsTo` and, for an exit you push into,
   `enter: "s"`): `witness play check` lists which ones the snapshot has,
   what each missing one unlocks, and PLAYTEST.md "Playtest-ready snapshots" has a minimal example per profile.
2. **Sanity-check it yourself:** `witness play start --name check --goal "smoke"`, `witness play do "explore for 3s"
   -s check`, `witness play end -s check`. Fix the config until orders work and things are classified right.
3. **Brief:** `witness play brief --goal "<what to achieve>" --persona newbie --minutes 4 --name t1` (4 GAME minutes) prints the
   complete tester prompt (commands with the absolute CLI path, the order card, the rules). **Default: turn-based and
   headless** (no flag): the game waits while the tester thinks and runs as fast as the machine allows during orders.
   That gives the best test (a 4v4 shooter: 25 kills / 5 deaths, the same as a watched run, at ~3.4× the speed).
   When the user wants to watch: `--watch --turns` (window shown, orders at real speed, the game waits for the
   tester). `--watch` alone or `--live` keep the game running while the tester thinks: no freezes, but the model's
   ~1.3 s lag shows (23 kills / 14 deaths in the same shooter). One visible game at a time.
   A game that needs setting up first (a level, money, a cheat): `play start --setup "call start_level 3 500"` (or
   `play.setup`; calls are allowed there only), or start and set up the session yourself and hand out
   `play brief --started t1` (no start line). A game whose reset wipes its save: give each session its own folder with
   `"launch": {"env": {"APPDATA": "{tmp}/mygame-{session}"}}` ({session}, {slot}, {tmp}, {root}). Touch and camera games:
   testers can `tap x,y`, `drag`, `swipe`, `pinch` / `zoom` (touch input; `play.gestures: "mouse"` for mouse games).
4. **Spawn the tester** with the Agent tool: `model: "sonnet"`, `effort: "low"` and the brief as the prompt (the
   best play at nearly Haiku's speed; `model: "haiku"` is cheaper but plays shallowly, so keep it for simple games).
   The tester runs the commands itself; don't play for it. **No Agent tool** (a workflow subagent): `witness play
   batch --goals goals.txt --minutes 3 --wall-minutes 15` (3 game minutes, a hard stop after 15 real ones) launches the testers itself as headless `claude -p` processes (Sonnet, low
   effort, Bash limited to the witness play commands, the user's login), at most 2 at once (1 for a web game), and prints
   one summary (also `witness/playtests/batch-<time>.md`). **Run the batch in the background** (Bash
   `run_in_background`): it takes many minutes, past the Bash tool's 120 s. One batch runs machine-wide at a time (a
   second is refused). Use `--parallel 1` when the machine is busy. A tester stopped by a permission denial shows as
   `blocked: permission denied (<command>)` (it is retried once). Testers can't run `batch`, `clean`, `--force` or
   `--all`, or touch another session (`WITNESS_PLAY_TESTER`). `--cmd "<launch>"` carries into every brief and into
   report.md's replay commands. `--dry-run` prints each tester's claude command and whole brief. report.md's replay
   commands load the playtest's own `witness.run.json` (launch and `launch.server` kept, absolute paths), so they work
   after a per-run config is gone; `witness replay` warns when the build changed since the playtest.
   **Games with a day clock:** `--game-hours 4` (brief, batch, start) plays 4 in-game hours, given `play.clock` in
   witness.json (an expression giving in-game hours that keeps increasing: include the day, `"state.day*24 + state.hour"`); `--until "<expr>"` plays
   until any state condition. Orders stop there and the tester ENDs (outcome `until reached`).
   **Slow headless web games** (a busy 2D canvas on SwiftShader: game time crawls slower than real time): check the start line says
   `▸ GPU rendering` (playtests use the GPU by default; `launch.gpu`), and/or gate the
   game's draw call with `if (witness.drawing !== false) draw()` (update untouched) and set `"play": {"lazyDraw": true}`:
   steps then draw only their last frame. Run `witness doctor` after: it warns if drawing changes game state.
   **Testers can't hear:** name sounds (`witness.sound("deny")`, `state.sounds`, or a `sound: deny` log line) so the
   observation says `sounds: deny` after a press that can't fire (unnamed, the JS adapter still counts: `sounds: 1 played`).
   A DOM HUD over the canvas is in `play shot` automatically (`play.shotCapture`). `SESSION INTERRUPTED` / `BROWSER
   CLOSED` in a report means the machine slept or the browser went away, not a game crash.
5. **Read `witness/playtests/t1/report.md`**: tester feedback and bug notes first, then fights (windups avoided vs
   hit), stuck spots (incidents grouped by place, most first, one replay command each), deaths, coverage. Open the
   key shots and `coverage.png`.
6. **Reproduce** what it flagged: report.md lists `witness replay witness/playtests/t1/replay.jsonl --at <t> --shot`
   for every note and death. Every playtest is a frame-exact replay.
7. **Fix**, then **turn each bug into a test** (section 3), and playtest again if the change affects feel.
8. **Clean up**: once you've acted on a report, `witness play clean t1` deletes that playtest (replay, shots,
   report). Old playtests, recordings and screenshots are also pruned automatically on `play start` and `test`
   (witness.json `"retention"`; `witness clean` applies it now, `--dry-run` previews, `--all` removes everything generated; a
   playtest from the last 24 h always stays). Don't leave
   piles of PNGs and replays on the user's disk. witness/shots is scratch output: keep reference pictures with
   `shot --save-ref <name>` (witness/refs, never pruned), not in witness/shots.

* Several testers give a broader picture: different `--persona`s (`newbie`, `explorer`, `speedrunner`, `breaker`,
  `fighter`) and different `--name`s. **Run at most 2 at once** (each is a game process; `WITNESS_PLAY_MAX`), and one
  web-game session (a headless browser; `WITNESS_PLAY_MAX_WEB`, default 1).
* **Never leave sessions running.** `witness play list` shows them; `witness play stop --all` ends them (a session
  that doesn't answer on its port is marked ended, never killed by PID alone: check the named PID yourself). Sessions
  also end themselves after 5 idle minutes, 20 wall-clock minutes (`--wall-minutes`; batch scales it to `--minutes`),
  when the game exits or hangs (said with the exit code / time and its last lines), or when the hero stays dead while
  presses change nothing for 20 game seconds (outcome `stuck dead`: check the respawn key, `play.controls.confirm`;
  a longer respawn needs a `respawnTimer` countdown in the state or `play.stuckDead` raised above it).
* Judge the feedback: the reflex layer plays like a decent human, not a pro, and a stuck incident can be a harness
  limit (moving blockers, no `state.map`) rather than a game bug. Check with a replay before changing the game.

## 6. Troubleshooting

* "no game connected": the adapter isn't connecting. Check `launch`, that the game reads
  `WITNESS_ADDR`, and the game output printed below the error.
* "NOT deterministic": find the unseeded RNG, wall-clock read, thread race or unordered map
  iteration. `doctor` shows which state fields differ.
* A command "didn't answer": the game is blocked (an infinite loop, or waiting on real time).
* "waiting for a free slot": the machine already runs 3 Witness games/browsers (1 headless browser) — another
  agent's tests or playtests; the line names each holder and how long it has run. Quick commands (play start/do,
  shot, eval ...) give up after 90 s ("no free slot after ..."), inside the Bash tool's default 120 s; test, doctor
  and play batch queue up to 10 min (a line every ~60 s), so run those in the background. To change the wait, set
  WITNESS_BUDGET_WAIT=<seconds> and give the Bash call a timeout to match. WITNESS_PLAY_SLOTS=2 keeps 2 slots beyond
  WITNESS_MAX_PROCS for playtest sessions only (so many test streams don't starve the testers).
  Don't start more in parallel; finish or stop (`witness play stop --all`) what you started. Limits:
  WITNESS_MAX_PROCS / WITNESS_MAX_BROWSERS. While the owner has a game open ("a game is open (Hades.exe), so the limit
  is 2") the cap is WITNESS_MAX_PROCS_GAMING (default 2): they're playing, leave them the RAM; don't turn it off
  (WITNESS_MAX_PROCS_GAMING=0) unless they ask.
* Engines you can't launch headlessly (editor-based): `witness <cmd> --attach`, then start
  the game with the adapter active.
* The protocol (for writing a new adapter): `${CLAUDE_PLUGIN_ROOT}/docs/PROTOCOL.md`.
  Adapter guides: `${CLAUDE_PLUGIN_ROOT}/adapters/<id>/GUIDE.md`.
