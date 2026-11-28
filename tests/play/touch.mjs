// Witness play 0.7.17: touch games (from a 3D touch tycoon's first playtests). Screen gestures as orders (tap x,y,
// hold, drag, swipe, pinch / zoom) sent as recorded touch input; launch.env {session} / {slot} / {tmp} placeholders;
// setup orders (play start --setup / play.setup, calls allowed there only); play brief --started; WITNESS_PLAY_SLOTS;
// play check / suggest for a game whose buttons are state.ui entries; shot --settle; eval --width.
// Unit tests first (no processes), then one end-to-end session on tests/play/touch-game.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseOrders } from "../../src/play/orders.js";
import { NavGrid } from "../../src/play/grid.js";
import { resolvePlayConfig } from "../../src/play/config.js";
import { Perceiver } from "../../src/play/perceive.js";
import { Autopilot, matchChoice } from "../../src/play/autopilot.js";
import { makeBrief } from "../../src/play/brief.js";
import { checkSnapshot, looksTurnBased, uiTaps, UI_CHOICES } from "../../src/play/check.js";
import { expandEnv } from "../../src/core/launch.js";
import { playSlots } from "../../src/core/budget.js";
import { ClinicGame } from "./touch-game.mjs";
import { witness } from "./agent.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else { fail++; console.log("FAIL", name, String(extra).slice(0, 3000)); } };

const PLAY = { profile: "turn", pick: "click", yourTurn: "true", choices: UI_CHOICES, show: ["level", "money", "zoom", "panX", "sheet", "live"] };

// ---- order parsing
{
  const p = (t) => parseOrders(t)[0];
  ok("tap x,y is a gesture (tap e stays a key press)", p("tap 225,480").verb === "gesture" && p("tap 225,480").at.join() === "225,480" && p("tap e").verb === "press" && p("press space x2").verb === "press");
  ok("tap at (x, y) twice · hold x,y 1.5s · long press x,y", p("tap at (10, 20) twice").times === 2 && p("hold 10,20 1.5s").kind === "hold" && p("hold 10,20 1.5s").seconds === 1.5 && p("long press 5,5").seconds === 0.8 && p("hold space 2").verb === "hold");
  ok("drag a -> b [s] / drag a to b · drag left 200 · drag up 30% from x,y", p("drag 300,500 -> 100,500").to.join() === "100,500" && p("drag 300,500 to 100,500 1s").seconds === 1 && p("drag left 200").dist.v === 200 && p("drag up 30% from 100,100").dist.pct && p("drag up 30% from 100,100").from.join() === "100,100");
  ok("swipe left / swipe a->b are gestures; swipe up/down still scrolls", p("swipe left").kind === "swipe" && p("swipe 1,2->3,4").from.join() === "1,2" && p("swipe up").verb === "scroll" && p("scroll down 2").verb === "scroll");
  ok("pinch out = fingers apart; zoom in = pinch out; amount and centre", p("pinch out").pinch === "out" && p("zoom in").pinch === "out" && p("zoom out").pinch === "in" && p("pinch in 150 at 225,480").amount.v === 150 && p("pinch in 150 at 225,480").at.join() === "225,480");
  ok("gestures chain with other orders", parseOrders("tap 10,10; wait 2").length === 2);
  let e = null; try { p("pinch sideways"); } catch (x) { e = x; }
  ok("a bad gesture says how, with the gesture card", e && /pinch out \(fingers apart\)/.test(e.message) && /zoom in\|out/.test(e.hint), e && e.message);
}

// ---- the autopilot sends the fingers (no processes): drive ClinicGame through Autopilot + Perceiver
function driver(game, play = PLAY) {
  const cfg = resolvePlayConfig(play, { keys: [] });
  const per = new Perceiver(cfg, { fps: 60 });
  let w = per.perceive(game.snapshot(), game.frame);
  const ap = new Autopilot(cfg, { fps: 60, grid: new NavGrid({ cell: w.cell, origin: [0, 0] }), perceiver: per, size: [450, 975], sizeKnown: true });
  ap.observe(w);
  const sent = [];
  return {
    sent,
    do(text, max = 600) {
      ap.setOrders(parseOrders(text, { named: cfg.named }));
      const f0 = game.frame;
      while (game.frame - f0 < max) {
        const d = ap.decide(w);
        const ev = ap.ctrl.emit(d.want, game.frame); sent.push(...ev); game.input(ev);
        if (d.status === "eval") { if (ap.cur) ap.cur.evalFailed = true; continue; }   // a Godot-like game: no JS eval
        if (d.status !== "run") return { status: d.status, msg: d.message };
        for (let i = 0; i < Math.max(1, d.k); i++) game.step();
        w = per.perceive(game.snapshot(), game.frame); ap.observe(w);
      }
      return { status: "time" };
    },
  };
}
{
  const g = new ClinicGame(), d = driver(g);
  let r = d.do("zoom in");
  const fingers = new Set(d.sent.filter((e) => e.type === "touch").map((e) => e.id));
  ok("zoom in: two fingers spread (touch ids 0 and 1), the game zoomed in", r.status === "done" && fingers.size === 2 && g.zoom > 1.5 && /pinched out at 225,487\.5 \(fingers \d+ → \d+ px apart in 0\.4s: zoom in\)/.test(r.msg), `${r.msg} zoom=${g.zoom}`);
  const z = g.zoom; r = d.do("zoom out at 225,300");
  ok("zoom out at x,y: back down", r.status === "done" && g.zoom < z, `${r.msg} ${g.zoom}`);
  r = d.do("drag left 100");
  ok("drag left 100: one finger moves 100 px left from the middle (the camera pans with it)", r.status === "done" && g.pan[0] === -100 && /dragged 275,487\.5 → 175,487\.5 in 0\.4s/.test(r.msg), `${r.msg} pan=${g.pan}`);
  r = d.do("drag 100,100 -> 100,300 0.2s");
  ok("drag a -> b in 0.2s", r.status === "done" && Math.round(g.pan[1]) === 200, `${r.msg} ${g.pan}`);
  r = d.do("tap 120,930");
  ok("tap x,y on the Build button: the game's own tap opens the sheet", r.status === "done" && g.sheetOpen && /tapped 120,930/.test(r.msg), r.msg);
  r = d.do("tap 500,10");
  ok("a point off the 450×975 screen is refused, nothing sent", r.status === "fail" || r.status === "error" || /off the screen/.test(r.msg || ""), JSON.stringify(r));
  const m = driver(new ClinicGame(), { ...PLAY, gestures: "mouse" });
  r = m.do("zoom in");
  ok("play.gestures mouse: zoom is the wheel (up = in), drag is the left button", m.sent.some((e) => e.type === "wheel" && e.dy < 0) && !m.sent.some((e) => e.type === "touch"), JSON.stringify(m.sent).slice(0, 300));
  m.do("drag left 50");
  ok("mouse drag: button down, moves, up", m.sent.some((e) => e.type === "mouse" && e.down === true) && m.sent.some((e) => e.type === "mouse" && e.down === false), "");
  const c = driver(new ClinicGame(), { ...PLAY, centre: "({ rect: [0, 100, 450, 400 + state.level * 0] })" });
  r = c.do("zoom in");
  ok("play.centre: a gesture with no point goes to the middle of the rect the game gives (the free part of the screen)", / at 225,300 /.test(r.msg), r.msg);
  r = c.do("drag right 50");
  ok("play.centre: a drag with no 'from' is centred there too", /dragged 200,300 → 250,300/.test(r.msg), r.msg);
  ok("play.size: [w, h] (the frame orders use when the hello size is another one)", resolvePlayConfig({ size: [450, 975] }).size.join() === "450,975" && resolvePlayConfig({ size: "x" }).size === null);
  let bad = null; try { resolvePlayConfig({ gestures: "pen" }); } catch (e) { bad = e.message; }
  ok("play.gestures: a bad value names the choices", bad && /"touch".*"mouse"/.test(bad), bad);
}

// ---- round 2 (the tycoon's first testers): pick by whole words, quiet waits, scrolling inside a list, clipped choices
{
  // a tycoon screen: tabs, map rooms, a list with clipped rows; a price button turns allowed every 30 frames
  const tycoon = () => {
    const g = { frame: 0, money: 0, wheels: [], scrolled: 0, input(evs) { for (const e of evs) if (e.type === "wheel") { this.wheels.push(e); this.scrolled += Math.sign(e.dy); } }, step() { this.frame++; this.money += 1; } };
    g.choices = () => [
      { label: "room: Restrooms (empty, $500)", id: "plot_rest", pos: [100, 300] },
      { label: "Rooms [build_tab_rooms]", id: "build_tab_rooms", rect: [20, 600, 100, 40] },
      { label: "Buy GP office ($200) [buy_gp]", id: "buy_gp", rect: [20, 700, 300, 50], legal: Math.floor(g.frame / 30) % 2 === 1 },
      { label: "Vitals monitor [item_vitals]", id: "item_vitals", rect: [20, 760, 300, 50], clipped: g.scrolled < 1 },
    ];
    g.snapshot = () => ({ frame: g.frame, time: g.frame / 60, state: { money: g.money, choices: g.choices() } });
    return g;
  };
  const play = { profile: "turn", pick: "click", yourTurn: "true", show: ["money"] };
  let g = tycoon(), d = driver(g, play);
  let r = d.do("pick Rooms");
  ok("pick Rooms: the tab (whole word / exact base label), not the map's Restrooms (a substring)", /2\) "Rooms \[build_tab_rooms\]"/.test(r.msg || ""), r.msg);
  g = tycoon(); d = driver(g, play);
  r = d.do("wait 3");
  ok("wait 3 (default wakes): the price button turning allowed ends it early", r.status === "done" && /the choices changed/.test(r.msg) && g.frame < 120, `${r.msg} f${g.frame}`);
  g = tycoon(); d = driver(g, play);
  r = d.do("wait 3 quiet");
  ok("wait 3 quiet: the full 3 s (choices changing doesn't end it)", r.status === "done" && /waited 3s/.test(r.msg) && g.frame >= 180, `${r.msg} f${g.frame}`);
  g = tycoon(); d = driver(g, { ...play, waitWakes: ["dialogue", "scene", "over"] });
  r = d.do("wait", 2400);
  ok("play.waitWakes without turn/choices: a bare wait isn't 'already your turn', it waits play.turnWait", /waited 30s/.test(r.msg), r.msg);
  let bad = null; try { resolvePlayConfig({ waitWakes: ["money"] }); } catch (e) { bad = e.message; }
  ok("play.waitWakes: an unknown name is refused with the list", bad && /turn, choices, dialogue, scene, over/.test(bad), bad);
  g = tycoon(); d = driver(g, play);
  r = d.do("pick vitals");
  ok("a clipped choice isn't clicked: scroll to it first, nothing sent", r.status === "fail" && /clipped .*nothing sent.*scroll to/.test(r.msg) && !d.sent.some((e) => e.type === "mouse" && e.down), r.msg);
  r = d.do("scroll to vitals");
  ok("scroll to a clipped choice: the wheel goes over its list (the shown row above it), until it shows", r.status === "done" && g.wheels.length >= 1 && g.wheels[0].x === 170 && g.wheels[0].y === 725 && g.wheels[0].dy > 0 && /on screen/.test(r.msg), `${r.msg} ${JSON.stringify(g.wheels)}`);
  ok("parse: scroll down 2 in Rooms / scroll up at 10,20", parseOrders("scroll down 2 in Rooms")[0].inText === "Rooms" && parseOrders("scroll down 2 in Rooms")[0].n === 2 && parseOrders("scroll up at 10,20")[0].at.join() === "10,20");
  g = tycoon(); g.scrolled = 1; d = driver(g, play);
  r = d.do("scroll down 2 in Rooms");
  ok("scroll down 2 in <choice>: the wheel at that choice's centre", g.wheels.length === 1 && g.wheels[0].x === 70 && g.wheels[0].y === 620 && g.wheels[0].dy === 400, `${r.msg} ${JSON.stringify(g.wheels)}`);
  g = tycoon(); d = driver(g, play);
  d.do("scroll down");
  ok("scroll down with a clipped choice listed: the wheel goes over its list, not the map", g.wheels[0] && g.wheels[0].x === 170 && g.wheels[0].y === 725, JSON.stringify(g.wheels));
  ok("turn games settle shots by 1 s by default; others don't", resolvePlayConfig({ profile: "turn" }).shotSettle === 1 && resolvePlayConfig({}).shotSettle === 0 && resolvePlayConfig({ profile: "turn", shotSettle: 0 }).shotSettle === 0);
}

// ---- round 3: play.pointer "touch" (picks tap with a finger, scroll drags a finger in the list)
{
  ok("play.pointer: defaults to play.gestures when set, else mouse; a bad value names the choices", resolvePlayConfig({}).pointer === "mouse" && resolvePlayConfig({ gestures: "touch" }).pointer === "touch" && resolvePlayConfig({ gestures: "touch", pointer: "mouse" }).pointer === "mouse" && (() => { try { resolvePlayConfig({ pointer: "pen" }); return false; } catch (e) { return /"touch".*"mouse"/.test(e.message); } })());
  let g = new ClinicGame({ touchOnly: true }), d = driver(g, { ...PLAY, pointer: "touch" });
  let r = d.do("pick build");
  ok("pointer touch: a click pick is a finger tap at the rect's centre (a touch-only game opens the sheet)", r.status === "done" && g.sheetOpen && d.sent.some((e) => e.type === "touch" && e.phase === "down" && e.x === 120 && e.y === 930) && !d.sent.some((e) => e.type === "mouse" && e.down) && /\(tapped\)/.test(r.msg), `${r.msg} ${JSON.stringify(d.sent).slice(0, 300)}`);
  g = new ClinicGame({ touchOnly: true }); d = driver(g, PLAY);
  d.do("pick build");
  ok("pointer mouse (the default): a touch-only game ignores the click (what the tycoon's testers hit)", !g.sheetOpen && d.sent.some((e) => e.type === "mouse" && e.down), "");
  // a list that scrolls by finger drag only (no wheel): a row is clipped until the list moved up 100 px
  const list = () => {
    const g = { frame: 0, off: 0, drags: [], down: null, input(evs) { for (const e of evs) if (e.type === "touch") { if (e.phase === "down") this.down = e; if (e.phase === "up" && this.down) { this.drags.push([this.down.x, this.down.y, e.x, e.y]); this.off += this.down.y - e.y; this.down = null; } } }, step() { this.frame++; } };
    g.snapshot = () => ({ frame: g.frame, time: g.frame / 60, state: { choices: [
      { label: "Rooms [tab_rooms]", id: "tab_rooms", rect: [20, 600, 300, 50] },
      { label: "Parking deck [item_parking_deck]", id: "item_parking_deck", rect: [20, 760 - g.off, 300, 50], clipped: g.off < 100 },
    ] } });
    return g;
  };
  const play = { profile: "turn", pick: "click", yourTurn: "true", pointer: "touch" };
  g = list(); d = driver(g, play);
  r = d.do("scroll down 1 in Rooms");
  ok("pointer touch: scroll down 1 in <choice> drags a finger up from that choice's centre by the step", g.drags.length === 1 && g.drags[0].join() === "170,625,170,425" && !d.sent.some((e) => e.type === "wheel"), `${r.msg} ${JSON.stringify(g.drags)}`);
  g = list(); d = driver(g, play);
  r = d.do("scroll to parking");
  ok("pointer touch: scroll to a clipped choice drags inside its list until it shows", r.status === "done" && g.drags.length >= 1 && g.drags[0][0] === 170 && g.drags[0][1] === 625 && g.off >= 100 && /on screen/.test(r.msg), `${r.msg} ${JSON.stringify(g.drags)}`);
  r = d.do("pick parking");
  ok("…then the pick taps it there (a finger, at its new centre)", d.sent.some((e) => e.type === "touch" && e.phase === "down" && e.x === 170 && e.y === 785 - g.off), `${r.msg}`);
  ok("play.orderWall: seconds, at least 10", resolvePlayConfig({ orderWall: 900 }).orderWall === 900 && resolvePlayConfig({ orderWall: 1 }).orderWall === 10 && resolvePlayConfig({}).orderWall === null);
}

// ---- round 4 (0.7.22): a pick that matches no choice sends nothing; scroll to a row above a scrolled sheet
// A sheet: a header close button above a list (viewport y 440-700) of 8 rows; a drag scrolls the list only when it
// starts inside the viewport. Scrolled down so "Train to Junior" (row 0) sits clipped above it.
class SheetGame extends ClinicGame {
  constructor() { super({ touchOnly: true }); this.off = 200; this.bought = []; }
  rows() { return ["Train to Junior", "item_bed", "item_cabinet", "item_lamp", "item_plant", "item_desk", "item_sofa", "item_rug"]; }
  ui() {
    const rows = this.rows().map((t, i) => { const y = 440 + i * 50 - this.off; return { id: i ? t : "train_junior", kind: "button", rect: [20, y, 410, 44], text: i ? t.replace("item_", "").replace(/^./, (c) => c.toUpperCase()) : t, tap: true, clipped: y + 22 < 440 || y + 22 > 700 }; });
    return [{ id: "items_close", kind: "button", rect: [380, 395, 48, 30], text: "Close", tap: true }, ...rows];
  }
  apply(e) {
    if (e.type === "touch" && e.phase === "down") this.dragFrom = e.y >= 440 && e.y <= 700 ? e.y : null;
    if (e.type === "touch" && e.phase === "move" && this.dragFrom != null && this.last != null) this.off = Math.max(0, Math.min(150 + 200, this.off - (e.y - this.last)));
    if (e.type === "touch") this.last = e.phase === "up" ? null : e.y;
    super.apply(e);
  }
  tapAt(x, y) { const b = this.ui().find((u) => u.tap && !u.clipped && x >= u.rect[0] && y >= u.rect[1] && x <= u.rect[0] + u.rect[2] && y <= u.rect[1] + u.rect[3]); this.taps++; if (b) this.bought.push(b.id); }
}
{
  const TP = { ...PLAY, pointer: "touch" };
  let g = new SheetGame(), d = driver(g, TP);
  let r = d.do("pick item_shelving");
  ok("pick item_shelving (not on the sheet): fails, nothing tapped, the closest named", r.status !== "done" && !g.bought.length && !d.sent.some((e) => e.type === "touch") && (r.msg || "").includes('no choice matches "item_shelving" (nothing was sent); closest: '), JSON.stringify(r) + g.bought);
  {
    // a one- or two-letter order matches a whole word of a label (or an id) only, never part of one ("b" in btn_status)
    const ch = (labels) => labels.map((l, i) => ({ n: i + 1, label: l, id: (l.match(/\[(.*)\]$/) || [, l])[1], legal: true }));
    const m = (labels, q) => { try { return matchChoice(ch(labels), { optionText: q }).label; } catch (e) { return "ERR " + e.message; } };
    ok("pick B: the floor button labelled B, not btn_status", m(["btn_status", "btn_stars", "B [floor_b]", "G [floor_g]"], "B") === "B [floor_b]");
    ok("pick B with no B listed: fails, never btn_status", /^ERR no choice matches "B" \(nothing was sent\)/.test(m(["btn_status", "btn_stars", "G [floor_g]"], "B")), m(["btn_status", "btn_stars", "G [floor_g]"], "B"));
    ok("pick st: not part of btn_status; pick stat: still a substring (3+ letters)", /^ERR/.test(m(["btn_status"], "st")) && m(["btn_status"], "stat") === "btn_status");
  }
  {
    // a sheet sliding up from below the screen (600 px in 0.5 s): a pick right after it opened follows the row and taps
    // it once it holds still; a row that stays off screen still fails (after a quarter of a second, not 1 s)
    class SlideGame extends SheetGame {
      constructor() { super(); this.off = 0; this.slide = 600; }
      ui() { return super.ui().map((u) => ({ ...u, rect: [u.rect[0], u.rect[1] + this.slide, u.rect[2], u.rect[3]] })); }
      step() { super.step(); this.slide = Math.max(0, this.slide - 20); }
      tapAt(x, y) { const b = this.ui().find((u) => u.tap && !u.clipped && x >= u.rect[0] && y >= u.rect[1] && x <= u.rect[0] + u.rect[2] && y <= u.rect[1] + u.rect[3]); this.taps++; if (b) this.bought.push(b.id); }
    }
    const sg = new SlideGame(), sd = driver(sg, TP);
    const rs = sd.do("pick Lamp");
    ok("pick a row of a sheet still sliding up from below the screen: waits, taps it where it stops", rs.status === "done" && sg.bought.includes("item_lamp") && sg.slide === 0, JSON.stringify(rs) + " bought=" + sg.bought + " slide=" + sg.slide);
    const og = new SheetGame(); og.off = 0; og.ui = function () { return SheetGame.prototype.ui.call(this).map((u) => ({ ...u, rect: [u.rect[0], u.rect[1] + 700, u.rect[2], u.rect[3]] })); };
    const od = driver(og, TP), f0 = og.frame, ro = od.do("pick Lamp");
    ok("a row that stays below the screen: fails, nothing sent, within ~0.3 s, says where its centre is", ro.status === "fail" && /off screen \(below the 450×975 view, nothing sent; its centre at 225,1312\)/.test(ro.msg) && !og.bought.length && og.frame - f0 <= 20, JSON.stringify(ro) + " frames=" + (og.frame - f0));
  }
  r = d.do("pick Supply Room");
  ok("pick Supply Room (no such choice; 'Room' alone matches nothing): fails, nothing tapped", r.status !== "done" && !g.bought.length, JSON.stringify(r));
  r = d.do("pick Plant");
  ok("pick Plant: still found by its words, tapped", r.status === "done" && g.bought.includes("item_plant"), JSON.stringify(r) + g.bought);
  g = new SheetGame(); d = driver(g, TP);
  r = d.do("scroll to Train to Junior");
  const downs = d.sent.filter((e) => e.type === "touch" && e.phase === "down");
  ok("scroll to a row clipped above the list: the drags start on a list row (not the header's close button) and bring it back", r.status === "done" && downs.length && downs.every((e) => e.y >= 440 && e.y <= 700) && g.off <= 40, JSON.stringify(r) + " off=" + g.off + " downs=" + downs.map((e) => e.x + "," + e.y));
  g = new SheetGame(); d = driver(g, TP);
  r = d.do("scroll up 3 in items_close");
  ok("scroll up in the header's close button: nothing moved, said so (not '✔ drag sent')", r.status === "fail" && (r.msg || "").includes(`didn't move anything: no choice moved (it started at 404,410, on 1) "Close [items_close]"): name a row of the list`) && g.off === 200, JSON.stringify(r));
  r = d.do("scroll up 3");
  ok("scroll up 3 with no 'in': aims at the list with clipped rows, it moves", r.status === "done" && g.off < 200, JSON.stringify(r) + " off=" + g.off);
}

// ---- launch.env placeholders, play slots
{
  const e = expandEnv({ SAVE: "{tmp}/witness-touch-unit-{session}", PLAIN: "x", SLOT: "{slot}", PATHY: "{root}/a;{root}/b" }, { root: os.tmpdir(), slot: { files: [path.join("b", "slot-4.json")] }, session: "t1" });
  ok("launch.env: {tmp} {session} {slot} expand; a plain value is untouched", e.env.SAVE === path.join(os.tmpdir(), "witness-touch-unit-t1") && e.env.PLAIN === "x" && e.env.SLOT === "4", JSON.stringify(e));
  ok("launch.env: a folder value is created; a path list is not", fs.existsSync(e.env.SAVE) && !fs.existsSync(path.join(os.tmpdir(), "a;")), "");
  ok("launch.env: the note names only the expanded values", /SAVE=/.test(e.note) && !/PLAIN/.test(e.note), e.note);
  fs.rmSync(e.env.SAVE, { recursive: true, force: true });
  const n = expandEnv({ A: "{session}" }, {});
  ok("launch.env: no session or slot: <command>-<pid>", /^[\w-]+-\d+$/.test(n.env.A), n.env.A);
  ok("expandEnv(undefined) is empty", Object.keys(expandEnv(undefined).env).length === 0 && expandEnv(undefined).note === null);
  const old = process.env.WITNESS_PLAY_SLOTS; process.env.WITNESS_PLAY_SLOTS = "2";
  ok("WITNESS_PLAY_SLOTS: extra slots for a play daemon only", playSlots(["play", "_daemon", "x"]) === 2 && playSlots(["test"]) === 0 && playSlots(["play", "start"]) === 0);
  if (old === undefined) delete process.env.WITNESS_PLAY_SLOTS; else process.env.WITNESS_PLAY_SLOTS = old;
}

// ---- brief: --started, --setup, the gesture card
{
  const base = { cli: "node w.js", configDir: "/g", name: "t1", goal: "build a room", profile: "turn", minutes: 25 };
  const s = makeBrief({ ...base, started: true, gestures: true });
  ok("brief --started: no start line, says the session is running and not to start one", !/start:\s+node w\.js play start/.test(s) && /YOUR SESSION IS ALREADY RUNNING: it is called t1/.test(s) && /Never start, stop or restart a session/.test(s), s.slice(0, 1500));
  ok("brief (gestures): the gesture card and the touch tip", /tap x,y · hold x,y/.test(s) && /zoom in\|out/.test(s) && /Touch the screen directly/.test(s), "");
  const t = makeBrief({ ...base, setup: "call start_level 3 500" });
  ok("brief --setup: the start line carries it; no gesture card unless asked", /play start --name t1 .*--setup "call start_level 3 500"/.test(t) && !/tap x,y · hold/.test(t), t.slice(0, 1500));
}

// ---- check / suggest: buttons as state.ui entries
{
  const st = new ClinicGame().snapshot().state;
  ok("uiTaps: the tap: true entries with a rect", uiTaps(st).length === 2 && uiTaps({ ui: [{ text: "x" }] }) === null);
  ok("a game with tappable state.ui and no player position reads as turn-based", looksTurnBased(st) && !looksTurnBased({ ui: st.ui, player: { pos: [1, 2] } }));
  const items = checkSnapshot(st, "turn"), ch = items.find((i) => i.key === "choices");
  ok("the turn checklist offers state.ui as the choices (the play.choices expression)", ch.ok === false && /state\.ui has 2 tappable entries/.test(ch.hint) && ch.hint.includes("filter((u) => u && u.tap)"), ch.hint);
  const w = new Perceiver(resolvePlayConfig(PLAY, {}), { fps: 60 }).perceive(new ClinicGame().snapshot(), 0);
  ok("UI_CHOICES gives label + [id], the rect, legal = !disabled", w.choices.length === 2 && w.choices[0].label === "Build [build]" && w.choices[0].rect.join() === "20,900,200,60" && w.choices[1].legal === false, JSON.stringify(w.choices));
}

// ---- end to end: launch.env, --setup, gestures, shot --settle, --started brief, play check, the replay
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "witness-touch-"));
  const env = { WITNESS_PLAY_REGISTRY: path.join(tmp, "registry"), WITNESS_PLAY_MAX: "3" };
  const launch = { command: process.execPath, args: [path.join(here, "touch-game.mjs")], env: { HT_SAVE: "{tmp}/witness-touch-e2e-{session}" } };
  fs.writeFileSync(path.join(tmp, "witness.json"), JSON.stringify({ name: "Clinic", launch, play: PLAY }));
  fs.writeFileSync(path.join(tmp, "witness.bare.json"), JSON.stringify({ name: "Clinic", launch }));
  const save = path.join(os.tmpdir(), "witness-touch-e2e-g1");
  try {
    let r = witness(["play", "check", "--config", path.join(tmp, "witness.bare.json")], { cwd: tmp, env });
    ok("e2e: play check with no play section: checked as turn, state.ui offered as the choices", r.code === 0 && /checked as "profile": "turn"/.test(r.out) && /\(turn, seed 1\)/.test(r.out) && /state\.ui has 2 tappable entries/.test(r.out), r.out);
    r = witness(["play", "start", "--name", "g1", "--setup", "call start_level 3 500; call stars_live", "--json"], { cwd: tmp, env });
    let j = null; try { j = JSON.parse(r.out.slice(r.out.indexOf("{"))); } catch { /* below */ }
    ok("e2e: --setup ran before the first look (level 3, money 500, live)", r.code === 0 && j && j.fields.level === 3 && j.fields.money === 500 && j.fields.live === true, r.out.slice(0, 2000));
    r = witness(["play", "look", "-s", "g1", "--json"], { cwd: tmp, env });
    j = null; try { j = JSON.parse(r.out); } catch { /* below */ }
    ok("e2e: launch.env {tmp}/{session} reached the game, and the folder was made", r.code === 0 && fs.existsSync(save), `${r.out.slice(0, 400)} ${save}`);
    r = witness(["play", "do", "call start_level 1 1", "-s", "g1"], { cwd: tmp, env });
    ok("e2e: calls stay off for the tester after the setup", /calls are disabled/.test(r.out), r.out);
    r = witness(["play", "do", "zoom in; drag left 100", "-s", "g1", "--json"], { cwd: tmp, env });
    j = null; try { j = JSON.parse(r.out); } catch { /* below */ }
    ok("e2e: zoom in; drag left 100 → the camera zoomed and panned", j && j.fields.zoom > 1.5 && j.fields.panX === -100, r.out.slice(0, 2000));
    r = witness(["play", "do", "pick build", "-s", "g1"], { cwd: tmp, env });
    ok("e2e: pick build (a state.ui choice, clicked by its rect)", r.code === 0 && /picked 1\) "Build \[build\]"/.test(r.out), r.out);
    r = witness(["play", "shot", "-s", "g1", "--settle"], { cwd: tmp, env });
    const shot = r.out.trim().split(/\r?\n/)[0];
    let red = null; try { const { decodePNG } = await import("../../src/media/png.js"); red = decodePNG(fs.readFileSync(shot)).data[0]; } catch (e) { red = `n/a: ${e.message}`; }
    ok("e2e: shot --settle waits until the sheet stops sliding (the picture is the open sheet)", r.code === 0 && /settled after \d/.test(r.out) && red === 200, `${r.out} red=${red}`);
    r = witness(["play", "brief", "--started", "g1", "--goal", "build a room"], { cwd: tmp, env });
    ok("e2e: play brief --started g1: no start line, the gesture card (a turn game)", r.code === 0 && /ALREADY RUNNING: it is called g1/.test(r.out) && !/start:\s/.test(r.out) && /drag x1,y1 -> x2,y2/.test(r.out), r.out.slice(0, 2500));
    r = witness(["play", "end", "-s", "g1", "--fun", "3", "--difficulty", "2", "--feedback", "fine"], { cwd: tmp, env });
    ok("e2e: end", r.code === 0 && /report:/.test(r.out), r.out);
    const dir = path.join(tmp, "witness", "playtests", "g1");
    const rep = JSON.parse(fs.readFileSync(path.join(dir, "report.json"), "utf8"));
    ok("e2e: the report marks the setup order", rep.orders && rep.orders.some((o) => o.setup && /start_level 3 500/.test(o.text)), JSON.stringify(rep.orders || rep).slice(0, 1500));
    r = witness(["replay", path.join(dir, "replay.jsonl"), "--ignore", "save"], { cwd: tmp, env });   // a replay gets its own {session} save folder
    ok("e2e: the replay (setup calls, fingers, the settle frames) ends in exactly the recorded state", r.code === 0 && /ended in exactly the recorded end state/.test(r.out), r.out);
    r = witness(["eval", "--at", "0.1", "state.ui", "--width", "30"], { cwd: tmp, env });
    const r2 = witness(["eval", "--at", "0.1", "state.ui", "--full"], { cwd: tmp, env });
    ok("e2e: eval --width 30 cuts at 30, --full prints the value whole", r.code === 0 && /state\.ui {2}= {2}.{29}…/.test(r.out) && r2.code === 0 && /"Close","tap":true,"disabled":true\}\]/.test(r2.out), r.out + r2.out);
    // a game far under real time: an order the wall-time limit cuts off keeps going on NEXT (nothing lost)
    const slowEnv = { ...env, WITNESS_PLAY_DO_WALL: "1" };
    fs.writeFileSync(path.join(tmp, "witness.slow.json"), JSON.stringify({ name: "Clinic", launch: { ...launch, env: { HT_SLOW_MS: "40" } }, play: PLAY }));
    r = witness(["play", "start", "--name", "g2", "--config", path.join(tmp, "witness.slow.json")], { cwd: tmp, env: slowEnv });
    r = witness(["play", "do", "wait 2 quiet", "-s", "g2"], { cwd: tmp, env: slowEnv });
    ok("e2e slow: the wall-time limit answers 'still running … run NEXT', the order kept", r.code === 0 && /⏩ running: .*still running: [\d.]+s of game time done of 2\.5 in \d+ s of wall time.*run NEXT/.test(r.out), r.out.slice(0, 1500));
    let n = 0;
    while (n < 20 && /⏩ running/.test(r.out)) { r = witness(["play", "next", "-s", "g2"], { cwd: tmp, env: slowEnv }); n++; }
    ok("e2e slow: NEXT carries the same wait on until it finishes (the full 2 s of game time)", r.code === 0 && n >= 1 && /✔ done: wait 2 quiet — waited 2s/.test(r.out), `${n} ${r.out.slice(0, 1500)}`);
    r = witness(["play", "status", "-s", "g2"], { cwd: tmp, env: slowEnv });
    ok("e2e slow: status says the pace", /the game runs at [\d.]+× real time here \(\d+ s of game time per real minute\)/.test(r.out), r.out);
    witness(["play", "end", "-s", "g2", "--feedback", "slow"], { cwd: tmp, env: slowEnv });
  } finally {
    witness(["play", "stop", "--all"], { cwd: tmp, env });
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const f of fs.readdirSync(os.tmpdir())) if (f.startsWith("witness-touch-e2e-")) fs.rmSync(path.join(os.tmpdir(), f), { recursive: true, force: true });
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
