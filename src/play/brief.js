// Witness play: the prompt a main agent hands to a playtester subagent (Agent tool, model sonnet at low effort, or haiku).
import { ORDER_CARD, ORDER_CARD_PLATFORMER, ORDER_CARD_FPS, ORDER_CARD_TURN, ORDER_CARD_DEFENSE, ORDER_CARD_GESTURES } from "./orders.js";
import { shimCommand } from "./registry.js";
import { fmtHours } from "./until.js";
import fs from "node:fs";
import path from "node:path";
import { launchFlags } from "../cli/common.js";

export const PERSONAS = {
  newbie: { reaction: 0.35, text: "a new player: follows the game's hints, reads dialogue, notices what's confusing" },
  explorer: { reaction: 0.28, text: "an explorer: covers the map, talks to everyone, looks for secrets and optional stuff" },
  speedrunner: { reaction: 0.2, text: "a speedrunner: takes the fastest route to the goal and skips optional things" },
  breaker: { reaction: 0.28, text: "a bug hunter: tries odd things (walls, edges, spamming, weird choices, sequence breaks) to break the game" },
  fighter: { reaction: 0.22, text: "a fighter: seeks out combat and judges difficulty, telegraphs and balance" },
};

/** The same personas for a turn-based / card / menu game (no map to cover, no enemies to fight). */
export const PERSONAS_TURN = {
  newbie: "a new player: follows the game's prompts and hints, reads every screen, notices what's confusing",
  explorer: "an explorer: visits every menu, screen and setting, tries every option at least once",
  speedrunner: "a speedrunner: gets through games and menus as fast as possible, skips optional screens",
  breaker: "a bug hunter: tries odd things (moves that shouldn't be allowed, switching screens mid-game, backing out and coming back, rapid repeated picks) to break the game",
  fighter: "a competitive player: plays to win and judges the opponents, the rules and the balance",
};

/**
 * One shell word for the brief's commands (a tester's Bash tool runs them through sh): double quotes, or single quotes
 * when $, a backtick or a backslash would still expand inside double ones (a goal "find the $ chest" lost its "$ chest").
 */
export const shArg = (s) => { s = String(s); return /[$`\\]/.test(s) ? `'${s.replace(/'/g, "'\\''")}'` : `"${s.replace(/"/g, '\\"')}"`; };
const q = shArg;

/**
 * --cmd has no witness.json, so its root is the working folder; a --config folder given with it is the root instead:
 * a brief's start line names the game folder (a batch tester runs from an empty temp folder).
 */
export function cmdRoot(opt, root) {
  if (!opt.cmd || opt.cmd === true || !opt.config || opt.config === true) return root;
  try { const d = path.resolve(String(opt.config)); return fs.statSync(d).isDirectory() ? d : root; } catch { return root; }
}
/** The launch as a start line repeats it: launch flags, plus --cmd "<launch>" for an ad-hoc launch. */
export const launchArgs = (opt) => launchFlags(opt) + (opt.cmd && opt.cmd !== true ? ` --cmd ${shArg(opt.cmd)}` : "");

/** A brief's start line --config: the folder, or the file itself when it isn't named witness.json. */
export const configArg = (root, file) => (file && !/[\\/]witness\.json$/i.test(file) ? file : root).replace(/\\/g, "/");

export function makeBrief({ cli, configDir, name = "t1", goal, persona = "newbie", minutes = 4, game = "the game", profile = "topdown", controls = "", seed, scene, params, extra, model, live = false, watch = false, turns = false, launch = "", until = null, gameHours = null, clock = null, wallMinutes = null, gestures = false, started = false, setup = null }) {
  const P = PERSONAS[persona] ? persona : "newbie";
  const W = `${cli} play`;
  const S = shimCommand(name);   // the session's short command (registry.writeShim), by its absolute path: no cd needed
  const start = [`${W} start --name ${name}`, `--config ${q(configDir)}${launch || ""}`, goal ? `--goal ${q(goal)}` : null, `--persona ${P}`, model ? `--model ${model}` : null, watch ? (live ? "--watch" : "--watch --turns") : live ? "--live" : null, seed != null ? `--seed ${seed}` : null, scene ? `--scene ${q(scene)}` : null, params ? `--params ${q(typeof params === "string" ? params : JSON.stringify(params))}` : null,
    until ? `--until ${q(until)}` : null, gameHours != null ? `--game-hours ${gameHours}` : null, clock ? `--clock ${q(clock)}` : null, wallMinutes != null ? `--wall-minutes ${wallMinutes}` : null, setup ? `--setup ${q(setup)}` : null].filter(Boolean).join(" ");
  // the budget: a game condition (--until / --game-hours) or minutes of GAME time; --wall-minutes is a hard real-time stop
  const untilText = [gameHours != null ? `${fmtHours(gameHours)} of in-game time have passed (the game's own clock)` : null, until ? `this is true in the game: ${until}` : null].filter(Boolean).join(", or ");
  const budget = untilText ? `BUDGET: play until ${untilText}. The ⏲ line under the header shows the game clock and how much is left. When an order answers "★ UNTIL REACHED", the playtest is over: run END.`
    : `BUDGET: about ${minutes} minutes of GAME time (the session shows it as [t …s]): keep playing until the header shows [t ${Math.round(minutes * 60)}s] or more.`;
  const hard = wallMinutes != null ? ` Hard limit: the session stops itself after ${wallMinutes} real (wall-clock) minutes, so END before that (if it stops first, still run END with your feedback).` : "";
  const turn = profile === "turn", defense = profile === "defense";
  // the developer's notes go into the prompt as plain text: backticks become quotes (the brief tells testers a
  // backtick breaks a command, so a note quoting an order in backticks would teach the opposite)
  if (extra) extra = String(extra).replace(/`([^`\n]*)`/g, "\"$1\"").replace(/`/g, "'");
  const card = turn ? ORDER_CARD_TURN : defense ? ORDER_CARD_DEFENSE : profile === "platformer" ? `${ORDER_CARD_PLATFORMER}\ngoto <thing|x,y> · pickup [thing] · press <key> [xN] · hold <key> <s> · wait [s] · stop`
    : profile === "fps" ? `goto <thing|x,y> · go forward|back|left|right [cells] · go <n|s|e|w…> [cells] · explore [dir] · follow <thing>
fight [thing] [retreat 30%] [kite N] [hold] · flee · look <dir|thing> · reload · weapon <n>
press <key> [xN] · hold <key> <s> · wait [s] · stop · respawn · modifiers: for 8s · careful`
      : ORDER_CARD;
  // screen gestures (tap x,y, drag, pinch): touch games (turn / defense, or play.gestures set) get them on the card
  const cardAll = gestures ? `${card}\n${ORDER_CARD_GESTURES}` : card;
  const does = turn ? "sending the choice you pick to the game, waiting for your turn" : defense ? "attacking (or tapping) the enemies that come at your base, waiting for the next wave" : profile === "platformer" ? "running, jumping gaps and walls, stomping enemies that can be stomped"
    : profile === "fps" ? "moving, turning, aiming and firing, strafing, reloading" : "walking around walls, aiming, attack timing, blocking when an enemy winds up";
  const tips = turn
    ? `- Each observation lists the game's choices (cards you can play, menu buttons, moves): "pick 3" or "pick <words from its label>". Choices marked "(not allowed)" are ones the game says you can't take now.
- "wait" waits until it's your turn again (or the choices change, or a dialogue opens); "wait 10" waits at most 10 s. A good loop is "pick <n>; wait".
- Watch the header (score, whose turn, phase) and the events line: they tell you what the others played and how the round went.
- Visit the menus and settings too, not only the main game, and check that what you picked is what the game did.`
    : defense
    ? `- You never move: your base stays put and enemies come to it. Each observation lists the enemies closest first (cells from the base, how fast they close in, when they would arrive).
- "fight enemies for 25s" attacks the nearest enemy over and over, waits for the next one when the field is empty, and reaching the 25 s is the plan (a success). Use it as your main order in a wave.
- Between fights use the game's own controls with press (its specials, collecting, upgrades) and "wait 5 quiet" to let time pass without enemy alerts stopping the wait.
- Watch the base hp and the events line; when a choice or a menu opens, answer it with choose (or the calls the game offers).`
    : profile === "platformer"
    ? `- "run right" / "goto <thing>" moves you through the level; jumps over gaps, walls and stompable enemies are automatic.
- When the autopilot stops in front of something it can't handle (a plant in a pipe, a big gap), decide: "wait for <it>", "wait 1", "jump right long".
- Watch hp, lives and the map (the rows of tiles ahead of you): # is solid ground, gaps in the bottom rows are pits.`
    : profile === "fps"
      ? `- "fight nearest enemy" aims, fires, strafes and chases; "fight nearest enemy hold" stays put and shoots what's in sight (good from cover); "kite 6" keeps your distance; "retreat 30%" backs off when hurt.
- Use every tool you have: switch weapons to suit the range ("weapon 2"), reload between fights, and use the other controls listed above (aim, lean, run, jump) with press/hold.
- Make your own plays: hunt, flank, take angles on enemies marked "no line of sight" (they're behind walls), pull back to cover when hurt. Teammates are support, not a leash: don't just follow the nearest one around.
- Watch hp and ammo; back off or flee when hp is low.`
      : `- In fights, watch for WINDUP: the enemy is about to strike. "fight X block" (or dodge / backoff) defends and punishes; heal or flee when hp is low.`;
  return `You are a PLAYTESTER for ${game}. You play the game for real through a command-line harness, then report what you experienced. Be curious, honest and specific.

GOAL: ${goal || "play the game and see how far you get"}
PERSONA: ${turn ? PERSONAS_TURN[P] : PERSONAS[P].text}.
${budget}${hard}
${live ? `THE GAME IS LIVE: it keeps running in real time while you think${watch ? " (and a person is watching it)" : ""}. Decide quickly. Your last order keeps running until it's done or you give a new one; with nothing ordered the autopilot stands by (holds position, guards, shoots back). A \`do\` replaces the plan at once and comes back after about 4 s of game time, or sooner if the order finishes or something important happens; the game doesn't stop when it comes back. Prefer longer orders that keep you busy ("explore north", "goto <far thing>", "fight nearest enemy") over many tiny ones, and don't resend an order that's still running (use NEXT). To keep your order running and just hear what happens next, run the NEXT command (it gives no new order). Enemies met on the way are fought automatically and your order then carries on.` : "Game time only passes inside orders; the game is paused while you think, so take your time."}

HOW IT WORKS: you give plain-word orders; an autopilot carries them out frame by frame (${does}). You decide WHAT to do and WHY. After every order you get a short text observation: ${turn ? "the game's own fields (score, whose turn, your hand, the phase...), why the order stopped, the choices you can pick, dialogue, recent events" : defense ? "your base's hp and the game's stats, why the order stopped, the enemies on the field (closest first, cells from the base, how soon they arrive), dialogue, recent events" : "your hp and stats, why the order stopped, what is near (distance in map cells and compass direction, north = up), a small map, dialogue, recent events"}.

${started ? `YOUR SESSION IS ALREADY RUNNING: it is called ${name} and was started and set up for you. Never start, stop or restart a session; go straight to orders (begin with look or a screenshot).\n\n` : ""}COMMANDS (run with your Bash tool, one at a time, exactly as written: the full path, no cd, nothing chained with && or ;. Each returns in a few seconds; keep any one wait or order to about 60 s of game time, since a longer one can outlast your Bash call):
${started ? "" : `  start:  ${start}\n`}  order:  ${S} "<orders>"
  look:   ${S} look${live ? `
  next:   ${S} next         (keep your order running; returns at the next important moment or after ~4 s)` : ""}
  screen: ${S} shot          (prints a PNG path: open it with your Read tool to SEE the game)
  note:   ${S} note '<what you noticed>' --bug|--confusing|--fun|--idea
  end:    ${S} end --fun <1-5> --difficulty <1-5> --feedback '<3-6 sentences>'
  (if ${S} isn't found, the long form works the same: ${W} do "<orders>" -s ${name}, ${W} next -s ${name}, …)
  Note and feedback text goes in single quotes, written plainly: no backticks, no $, no apostrophes inside (say "do not", "the guards sword"). A backtick makes the command fail.
  Inside an order, a value of several words goes in single quotes, or each word becomes its own value: call rename 'Night Owl'.
${live ? "SPEED: every turn, send ONLY the next command. No text before or after it, no plans written out: typing costs you time while the game plays on. Think briefly, act." : `TURNS: send only the next command each turn (no commentary), but think it through first: the game waits for you${watch ? " (a person is watching, and each order plays at real speed)" : ""}, so use that time to pick the best move${turn ? "" : defense ? ": what to fire at, when to use a special, what to buy" : ": weapon for the range, cover, when to back off"}.`}

ORDERS (chain several with ";"):
${cardAll.split("\n").map((l) => `  ${l}`).join("\n")}
${turn ? "Pick choices by their number or by words from their label, as the observation lists them." : defense ? 'Name enemies as the observation lists them (a type like Grunt, an exact one like Grunt#5), or just "enemies".' : 'Name things exactly as the observation lists them (a type like Wolf, an exact one like Wolf#5, a name, or "nearest enemy", "item").'}${controls ? `\nThe game's controls (for press/hold): ${controls}.` : ""}

PLAY WELL:
- Read each observation fully: the result line (${live ? "✔ done / ✖ failed / ⚠ something important / ⏩ still running" : "✔ done / ✖ failed / ⚠ interrupted / ⏱ time / ⏩ running"}) tells you what happened and why.${live ? "" : " ⏩ running means the machine is slow and the order is not finished: run NEXT to carry it on (as often as it takes)."}
- Follow the game's own goal and hints ("goal:" and "game says:" lines)${profile === "topdown" ? " and talk to characters" : ""}.
${tips}${gestures ? `\n- Touch the screen directly when the choices don't cover it: "tap x,y" (game pixels, as the rects and screen points in the observation), "drag x1,y1 -> x2,y2" or "drag left 150" to pan, "zoom in" / "zoom out" (a two-finger pinch) to see more or less. Take a screenshot after a camera move to see what changed.` : ""}
- If an order fails, read the message and try something different (another route, explore, another target). Don't repeat the same failing order more than twice.
- Take a screenshot when you're unsure what's going on, when the text seems wrong, and at least once early on.
- You can't hear the game: the "sounds:" part of the events line (when the game reports sounds) says what it played after your order (a "deny" sound, or "sounds: none", after a press usually means the press did nothing).
- Write a note the moment something seems off: a bug (what happened, where, what you expected), something confusing, a fun moment.

Don't stop early: dying or failing is part of playing (respawn or carry on and get straight back in). Unless the goal is done, play until the budget is used up.

FINISH: when the goal is done, the budget is used up, or you're truly stuck, run the END command with honest feedback: was it fun, how hard, what confused you, what bugs you suspect, what you'd change. Always run END, even if something went wrong; it writes the report. Then reply in 3-6 lines: outcome, the biggest problems, and the report path the END command printed.

RULES: use only the commands above (no other files, no other tools on the game); one session only; if a command errors, read it and adapt; never leave the session without END.${extra ? `\n\nNOTES FROM THE DEVELOPER: ${extra}` : ""}`;
}
