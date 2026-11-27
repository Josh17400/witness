// Witness CLI: diverge — where two runs of the same test stop being the same.
// One test runs in two game processes side by side, in lockstep: every --every frames both snapshot and the states
// are compared. The first checkpoint where they differ is reported (frame, the first differing state paths, how each
// test ended), then that window is run again, comparing every frame, to find the exact first frame. Runs that are
// supposed to be deterministic and aren't (a test that passes and fails on the same commit) get a place to look.
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { findTestFiles, loadTests, runTest } from "../core/runner.js";
import { diffStates, pathFilter } from "../core/compare.js";
import { fmt } from "../core/expr.js";
import { die, say, withGame, loadConfig, splitTop, fmtT, envelope, emit } from "./common.js";

class StopRun extends Error { constructor() { super("diverge: stopped (the runs already differ)"); this.stopRun = true; } }

/** Where two lockstepped runs meet: each arrives at a checkpoint with its snapshot and waits for the other. */
class Meet {
  constructor({ ignore, finish, to = null }) {
    this.ignore = ignore; this.finish = finish; this.to = to;
    this.at = { A: null, B: null }; this.ended = { A: null, B: null };
    this.diff = null; this.lastEqual = 0; this.compared = 0; this.stop = false;
  }
  get checking() { return !this.diff; }
  arrive(side, frame, snap) { return new Promise((res) => { this.at[side] = { frame, snap, res }; this.match(); }); }
  end(side, frame) { this.ended[side] = frame; this.match(); }
  release(side) { const w = this.at[side]; this.at[side] = null; if (w) w.res(); }
  found(d) { this.diff = d; if (!this.finish) this.stop = true; this.release("A"); this.release("B"); }
  match() {
    const a = this.at.A, b = this.at.B;
    if (a && b) {
      if (a.frame !== b.frame) { this.release(a.frame < b.frame ? "A" : "B"); return; }   // (an adapter that skipped a frame)
      const d = this.compare(a.snap, b.snap);
      this.compared++;
      if (d.length) return this.found({ kind: "state", frame: a.frame, lastEqual: this.lastEqual, diffs: d });
      this.lastEqual = a.frame;
      if (this.to != null && a.frame >= this.to) this.stop = true;   // the window compared every frame, all equal: done
      this.release("A"); this.release("B");
      return;
    }
    // one test ended (its until held, or it failed) while the other still runs past that frame
    for (const [w, other] of [[a, "B"], [b, "A"]]) {
      if (w && this.ended[other] != null) {
        const side = other === "B" ? "A" : "B";
        if (w.frame > this.ended[other]) return this.found({ kind: "ended", frame: this.ended[other], lastEqual: this.lastEqual, side: other, still: side, diffs: [] });
        this.release(side);
      }
    }
  }
  compare(a, b) {
    const d = diffStates(a ? a.state ?? null : null, b ? b.state ?? null : null).filter((x) => !this.ignore || !this.ignore(x.path));
    if (!d.length && a && b && a.digest != null && b.digest != null && a.digest !== b.digest) d.push({ path: "digest", kind: "changed", a: a.digest, b: b.digest });
    return d;
  }
}

/** Wrap a session's step so it stops at every checkpoint (and its reset so the frame count restarts). */
function tap(s, side, meet, { every, from = null, to = null }) {
  const step0 = s.step.bind(s), reset0 = s.reset.bind(s);
  const tp = { frame: 0, restore() { s.step = step0; s.reset = reset0; } };
  const next = (f) => {
    let n = (Math.floor(f / every) + 1) * every;
    if (from != null && f < to) n = Math.min(n, Math.max(f + 1, from));
    return n;
  };
  s.reset = async (...a) => { const r = await reset0(...a); tp.frame = 0; return r; };
  s.step = async (frames, dt, dts) => {
    let left = frames, i = 0, r = null;
    while (left > 0) {
      if (meet.stop) throw new StopRun();
      const cp = meet.checking ? next(tp.frame) : Infinity;
      const k = Math.min(left, Math.max(1, cp - tp.frame));
      r = await step0(k, dt, dts ? dts.slice(i, i + k) : dts);
      tp.frame = r && r.frame != null ? r.frame : tp.frame + k; i += k; left -= k;
      if (meet.checking && tp.frame === cp) await meet.arrive(side, tp.frame, await s.snapshot());
    }
    if (meet.stop) throw new StopRun();
    return r;
  };
  return tp;
}

/** Both runs of the test once, lockstepped; returns the meet (diff / lastEqual / compared) and how each test ended. */
async function pass(sA, sB, test, o) {
  const meet = new Meet(o);
  const tA = tap(sA, "A", meet, o), tB = tap(sB, "B", meet, o);
  const shotDir = fs.mkdtempSync(path.join(os.tmpdir(), "witness-diverge-"));
  const one = async (s, side, tp) => {
    let res;
    try { res = await runTest(s, test, { shotDir }); }
    catch (e) { res = e.stopRun ? { stopped: true } : { ok: false, failures: [{ kind: "error", message: e.message }] }; }
    if (res && res.failures && res.failures.some((f) => /diverge: stopped/.test(f.message || ""))) res = { stopped: true };
    meet.end(side, tp.frame);
    return { ...res, frame: tp.frame };
  };
  try {
    const [rA, rB] = await Promise.all([one(sA, "A", tA), one(sB, "B", tB)]);
    return { meet, rA, rB };
  } finally { tA.restore(); tB.restore(); fs.rmSync(shotDir, { recursive: true, force: true }); }
}

const ended = (r, fps) => (r.stopped ? `stopped at ${fmtT(r.frame / fps)} (f${r.frame})` : `${r.ok ? "passed" : "failed"} at ${fmtT(r.frame / fps)} (f${r.frame})${!r.ok && r.failures && r.failures[0] ? `: ${String(r.failures[0].message || "").split("\n")[0].slice(0, 140)}` : ""}`);
const shortV = (v) => (v === undefined ? "(none)" : fmt(v, 48));
// a path that reads the wall clock (render.process_ms, fps, a usec timer): it is meant to differ between processes
const CLOCKY = /(^|[_\-])(ms|msec|us|usec|ns|nsec|fps|wall|clock)$|[a-z](Ms|Msec|Us|Usec|Ns|Fps)$|^(fps|ms|usec|msec|wall|clock)$/;
const clocky = (p) => CLOCKY.test(String(p).split(/[.[\]]/).filter(Boolean).pop() || "");
// a value that can't drift a little: a string (an enum), a flag, an entry only one run has. Two runs parting on one
// of those, and not repeating, is what an unseeded random source does (each process draws its own seed)
const discrete = (d) => d.kind === "added" || d.kind === "removed" || [d.a, d.b].some((v) => typeof v === "string" || typeof v === "boolean");
const chg = (d) => (d.kind === "added" ? `${d.path} only in run B: ${shortV(d.b)}` : d.kind === "removed" ? `${d.path} only in run A: ${shortV(d.a)}` : `${d.path}: ${shortV(d.a)} (A) vs ${shortV(d.b)} (B)`);

export async function divergeCommand(pos, opt) {
  const { cfg, root } = loadConfig(opt);
  const files = findTestFiles(root, cfg, pos);
  if (!files.length) die(`usage: witness diverge <test file> [--name "<test>"] [--every 60] [--ignore "fps, stats.ms"] [--finish]\nno test files found`);
  let tests = [];
  for (const f of files) tests.push(...(await loadTests(f)));
  if (opt.name && opt.name !== true) tests = tests.filter((t) => t.name.toLowerCase().includes(String(opt.name).toLowerCase()));
  if (tests.length !== 1) die(tests.length ? `diverge runs one test: ${tests.length} match (${tests.slice(0, 8).map((t) => `"${t.name}"`).join(", ")}${tests.length > 8 ? ", …" : ""}): pick one with --name` : `no test matches '${opt.name}'`);
  const test = tests[0];
  const every = Math.max(1, Math.floor(+(opt.every && opt.every !== true ? opt.every : 60)));
  const ignore = opt.ignore && opt.ignore !== true ? pathFilter(splitTop(String(opt.ignore))) : null;
  const finish = !!opt.finish;
  let out = null;
  // two game processes, the same test in each, side by side (a flake between runs is often a flake between processes)
  await withGame(opt, async (sA, c1, r1, gA) => {
    await withGame(opt, async (sB, c2, r2, gB) => {
      const fps = sA.fps;
      say(`▸ "${test.name}" in two game processes, compared every ${every} frame${every === 1 ? "" : "s"} (${fmtT(every / fps)})…`);
      const t0 = Date.now();
      const p1 = await pass(sA, sB, test, { every, ignore, finish });
      let p2 = null;
      const d = p1.meet.diff;
      // the window between the last equal checkpoint and the first different one, every frame (a second run of both)
      if (d && every > 1 && !opt["no-refine"] && !sA.closed && !sB.closed) {
        if (!sA.has("reset")) { sA = await gA.restart(); sB = await gB.restart(); }
        say(`▸ they differ by f${d.frame}; running both again to compare every frame from f${d.lastEqual}…`);
        p2 = await pass(sA, sB, test, { every: 1e9, from: d.lastEqual + 1, to: d.frame, ignore, finish: false });
      }
      out = { fps, test: test.name, every, p1, p2, wallS: Math.round((Date.now() - t0) / 1000) };
    });
  });
  const { fps, p1, p2 } = out;
  const lines = [], d1 = p1.meet.diff, d2 = p2 && p2.meet.diff;
  const at = (f) => `f${f} (${fmtT(f / fps)})`;
  const firstD = d1 ? (d2 && d2.kind === "state" ? d2 : d1) : null;
  const clocks = firstD ? firstD.diffs.filter((x) => clocky(x.path)).map((x) => x.path) : [];
  const random = !!(firstD && firstD.diffs.some((x) => !clocky(x.path) && discrete(x)));
  const likely = !firstD ? null : firstD.diffs.length && clocks.length === firstD.diffs.length ? "clock" : random ? "random" : p2 && !d2 ? "timing" : null;
  const describe = (d) => (d.kind === "ended" ? [`run ${d.side}'s test ended at ${at(d.frame)} while run ${d.still}'s kept going (the states were equal at ${at(d.lastEqual)})`]
    : [...d.diffs.slice(0, 10).map((x) => `  ${chg(x)}`), ...(d.diffs.length > 10 ? [`  … ${d.diffs.length - 10} more paths`] : [])]);
  if (!d1) lines.push(`✔ "${out.test}": the two runs were identical at all ${p1.meet.compared} checkpoints (every ${out.every} frames, to ${at(Math.max(p1.rA.frame, p1.rB.frame))})`);
  else {
    const exact = d2 && d2.kind === "state" ? d2 : null;
    const first = exact || d1;
    lines.push(`✖ "${out.test}": the two runs differ first at ${at(first.frame)}${exact ? " (compared every frame)" : out.every > 1 ? ` (checked every ${out.every} frames: equal at ${at(d1.lastEqual)})` : ""}${first.kind === "state" ? `: ${first.diffs.length} state path${first.diffs.length === 1 ? "" : "s"}` : ""}`);
    lines.push(...describe(first));
    if (clocks.length) {
      const ign = [...(opt.ignore && opt.ignore !== true ? [String(opt.ignore)] : []), ...clocks.slice(0, 5)].join(", ");
      lines.push(`  ⚠ ${clocks.length === first.diffs.length ? "" : "some of "}these look like clock readings (wall time, not game time): ${clocks.slice(0, 5).join(", ")}${clocks.length > 5 ? ", …" : ""}. If they are meant to differ, run again with --ignore "${ign}"`);
    }
    if (p2 && !d2) lines.push(random
      ? `  ⚠ the second run of both was the same from ${at(d1.lastEqual)} to ${at(d1.frame)}, and the first run parted on a discrete value (a string, a flag, an entry only one run has), not a number drifting: an unseeded random source is likely (each process draws its own seed, so a re-run agrees by chance)`
      : `  ⚠ the second run of both was the same from ${at(d1.lastEqual)} to ${at(d1.frame)}: it doesn't repeat (timing, threads, the machine's load): the first run differed between ${at(d1.lastEqual)} and ${at(d1.frame)}`);
    else if (d2 && d2.kind === "ended") lines.push(...describe(d2));
  }
  lines.push(`  run A ${ended(p1.rA, fps)} · run B ${ended(p1.rB, fps)}${d1 && !finish ? " (stopped at the first difference; --finish runs both to the end)" : ""} · ${out.wallS} s`);
  if (likely === "random") lines.push("  what to look at: the first paths above are where it starts; first, a random number generator nobody seeded (Godot: RandomNumberGenerator.new() without a .seed, randomize(); Unity: new System.Random() or UnityEngine.Random without InitState; JS: Math.random; C/C++: rand() after srand(time)), then iteration over a hash set / dictionary of objects, work on other threads, the wall clock");
  else if (d1 && likely !== "clock") lines.push("  what to look at: the first paths above are where it starts; work on other threads (navigation map sync and avoidance, physics on a thread, WorkerThreadPool, threaded loading), the wall clock, an unseeded random number, or iteration over a hash set / dictionary of objects");
  const json = (d) => (d ? { kind: d.kind, frame: d.frame, t: +(d.frame / fps).toFixed(3), lastEqual: d.lastEqual, paths: d.diffs.slice(0, 50).map((x) => ({ path: x.path, kind: x.kind, a: x.a, b: x.b })), ...(d.kind === "ended" ? { ended: d.side } : {}) } : null);
  const env = envelope("diverge", { ok: !d1, verdict: d1 ? `differ first at ${at((d2 && d2.kind === "state" ? d2 : d1).frame)}` : "identical", summary: { test: out.test, identical: !d1, checkpoints: p1.meet.compared, every: out.every, first: d1 ? (d2 && d2.kind === "state" ? d2 : d1).frame : null, repeated: p2 ? !!d2 : null, likely, clockPaths: clocks }, data: { coarse: json(d1), exact: json(d2), runA: { ok: p1.rA.ok ?? null, frame: p1.rA.frame }, runB: { ok: p1.rB.ok ?? null, frame: p1.rB.frame } } });
  emit(env, lines.join("\n"), opt);
  process.exitCode = d1 ? 1 : 0;
}
