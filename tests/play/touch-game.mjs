// A tiny portrait touch game for the play gesture tests ("Clinic"): 450×975 game pixels, all taps. Its buttons follow
// the `measure ui` convention (state.ui = [{id, kind, rect, text, tap, disabled}]); one finger dragging pans the camera,
// two fingers pinching zoom it; tapping Build slides a sheet in over 20 frames (the screenshot's red channel is how far
// it has come, 0 = closed, 200 = fully open: shot --settle waits for it). Calls: start_level(id, money), stars_live().
// state.save is the HT_SAVE environment variable (launch.env {session} / {slot} tests).
//   imported: `new ClinicGame()` with step()/snapshot()/input()/call()   ·   run: a protocol game (WITNESS_ADDR)
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

export class ClinicGame {
  // touchOnly (HT_TOUCH_ONLY=1): mouse clicks do nothing, as in a game that reads only touch events
  constructor(opt = {}) { this.touchOnly = !!opt.touchOnly; this.reset(); }
  reset() {
    this.frame = 0; this.level = 1; this.money = 100; this.zoom = 1; this.pan = [0, 0]; this.sheet = 0; this.sheetOpen = false;
    this.fingers = new Map(); this.queue = []; this.taps = 0; this.live = false; this.downAt = null; this.moved = 0; this.mouseDown = null;
  }
  ui() {
    return [
      { id: "title", kind: "label", rect: [20, 20, 410, 40], text: `Level ${this.level}`, tap: false },
      { id: "build", kind: "button", rect: [20, 900, 200, 60], text: "Build", tap: true, disabled: false },
      { id: "close", kind: "button", rect: [230, 900, 200, 60], text: "Close", tap: true, disabled: !this.sheetOpen },
    ];
  }
  tapAt(x, y) {
    const b = this.ui().find((u) => u.tap && !u.disabled && x >= u.rect[0] && y >= u.rect[1] && x <= u.rect[0] + u.rect[2] && y <= u.rect[1] + u.rect[3]);
    this.taps++;
    if (!b) return;
    if (b.id === "build") this.sheetOpen = true;
    if (b.id === "close") this.sheetOpen = false;
  }
  apply(e) {
    if (e.type === "mouse") {
      if (this.touchOnly) return;
      if (e.down === true) this.mouseDown = [e.x, e.y];
      else if (e.down === false && this.mouseDown) { if (Math.hypot(e.x - this.mouseDown[0], e.y - this.mouseDown[1]) < 10) this.tapAt(e.x, e.y); this.mouseDown = null; }
      return;
    }
    if (e.type !== "touch") return;
    const prev = this.fingers.get(e.id);
    if (e.phase === "down") { this.fingers.set(e.id, [e.x, e.y]); if (this.fingers.size === 1) { this.downAt = [e.x, e.y]; this.moved = 0; } return; }
    if (e.phase === "move" && prev) {
      if (this.fingers.size === 2) {
        const other = [...this.fingers.entries()].find(([k]) => k !== e.id)[1];
        const d0 = Math.hypot(prev[0] - other[0], prev[1] - other[1]), d1 = Math.hypot(e.x - other[0], e.y - other[1]);
        if (d0 > 1) this.zoom = Math.max(0.25, Math.min(8, this.zoom * (d1 / d0)));
      } else { this.pan = [this.pan[0] + (e.x - prev[0]), this.pan[1] + (e.y - prev[1])]; this.moved += Math.hypot(e.x - prev[0], e.y - prev[1]); }
      this.fingers.set(e.id, [e.x, e.y]);
      return;
    }
    if (e.phase === "up") {
      if (this.fingers.size === 1 && this.downAt && this.moved < 10) this.tapAt(e.x, e.y);
      this.fingers.delete(e.id);
    }
  }
  input(evs) { this.queue.push(...evs); this.queue.sort((a, b) => (a.frame ?? 0) - (b.frame ?? 0)); }
  step() {
    // events for this frame (or earlier) land before it runs
    while (this.queue.length && (this.queue[0].frame ?? 0) <= this.frame) this.apply(this.queue.shift());
    this.frame++;
    this.sheet = Math.max(0, Math.min(20, this.sheet + (this.sheetOpen ? 1 : -1)));
  }
  call(name, args) {
    if (name === "start_level") { this.level = +args[0]; this.money = +args[1]; this.sheetOpen = false; this.sheet = 0; return { ok: true, level: this.level }; }
    if (name === "stars_live") { this.live = true; return true; }
    throw new Error(`unknown call ${name}`);
  }
  snapshot() {
    return { frame: this.frame, time: this.frame / 60, state: { level: this.level, money: this.money, zoom: +this.zoom.toFixed(3), panX: Math.round(this.pan[0]), panY: Math.round(this.pan[1]), sheet: this.sheet, live: this.live, taps: this.taps, save: process.env.HT_SAVE ?? null, ui: this.ui() } };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [host, port] = String(process.env.WITNESS_ADDR || "127.0.0.1:7357").split(":");
  const g = new ClinicGame({ touchOnly: process.env.HT_TOUCH_ONLY === "1" });
  // HT_SLOW_MS: each frame takes that long (a game far under real time, as on a loaded machine)
  const slow = +process.env.HT_SLOW_MS || 0, nap = new Int32Array(new SharedArrayBuffer(4));
  const sock = net.connect(+port, host);
  const send = (o) => sock.write(JSON.stringify(o) + "\n");
  sock.on("connect", () => send({ hello: { protocol: 1, name: "Clinic", engine: "node", language: "javascript", fps: 60, size: [450, 975], touch: true, capabilities: ["reset", "step", "snapshot", "input", "call", "screenshot"] } }));
  let buf = "";
  sock.on("data", (d) => {
    buf += d.toString("utf8");
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const m = JSON.parse(buf.slice(0, nl)); buf = buf.slice(nl + 1);
      const reply = (o) => send({ id: m.id, ok: true, ...o });
      try {
        switch (m.cmd) {
          case "reset": g.reset(); reply({}); break;
          case "step": for (let i = 0; i < m.frames; i++) { g.step(); if (slow) Atomics.wait(nap, 0, 0, slow); } reply({ frame: g.frame, time: g.frame / 60 }); break;
          case "snapshot": reply(g.snapshot()); break;
          case "input": g.input(m.events || []); reply({}); break;
          case "call": reply({ result: g.call(m.name, m.args || []) }); break;
          // 8×8 flat picture: red = how far the sheet has slid in (×10)
          case "screenshot": { const px = Buffer.alloc(8 * 8 * 4); for (let i = 0; i < 64; i++) { px[i * 4] = g.sheet * 10; px[i * 4 + 3] = 255; } reply({ width: 8, height: 8, format: "rgba8", data: px.toString("base64") }); break; }
          case "quit": reply({}); setTimeout(() => process.exit(0), 10); break;
          default: send({ id: m.id, ok: false, error: `unknown ${m.cmd}` });
        }
      } catch (e) { send({ id: m.id, ok: false, error: e.message }); }
    }
  });
  sock.on("close", () => process.exit(0));
  sock.on("error", () => process.exit(1));
}
