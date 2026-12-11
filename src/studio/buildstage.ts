/**
 * The stager of the "nâng cấp liên tục" Shorts (11/12/2026): a script (buildshort.ts) and the
 * times of its words (Whisper) → one cutaway scene per line, the synthesized sounds and the
 * recorded ones. No tokens. Rules, from the hand-made test ("Pháo đài chống chuột", bản 4):
 *   - Bối builds every upgrade herself, piece by piece, one piece per blow, the last one
 *     landing as the narrator says the thing's name (the *starred* words).
 *   - Bối and Beo are always in the frame; the camera is close (they fill a third of it).
 *   - the threat acts while the narrator asks its question, the new thing stops it after.
 *   - the first line shows the finished fortress (the hook), the last pulls out to all of it.
 */
import { BUILDS, TREASURES, VILLAINS, WEATHER, type BuildDef, type Ending, type Gag, type Threat } from "./buildlib.ts";

export interface BuildLine {
  say: string;                 // the narration: " / " between caption chunks, *…* the key words
  beat: "hook" | "threat" | "build" | "end";
  threat?: Threat;
  build?: string;              // BUILDS id, finished on the *starred* words
  beo?: Gag;
  time?: "day" | "dusk" | "night" | "storm";
}
export interface BuildScript {
  title: string;
  treasure: string;
  villain?: string;            // VILLAINS id; none when the threat is the weather
  guard?: "cat" | "dog";       // who sits on the watchtower
  ending: Ending;
  lines: BuildLine[];
}
export type Words = { w: string; t: [number, number] }[];
export interface Staged {
  scenes: Record<string, unknown>[];
  durs: number[];
  lead: number;
  sfx: { type: string; at: number; gain?: number; dur?: number }[];
  samples: { name: string; at: number; gain: number }[];
}

export const LEAD = 0.15;
/** The narration as spoken (no caption breaks, no stars). */
export const spoken = (say: string) => say.replace(/\s*\/\s*/g, " ").replace(/\*/g, "").replace(/\s+/g, " ").trim();
const norm = (w: string) => w.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]/gu, "");
const r3 = (n: number) => +n.toFixed(3);

/** Where everything stands (world x), worked out once from the whole script. */
interface Layout { house: number; tree?: number; treasure: number; tw: number; at: Map<number, { x: number; def: BuildDef; id: string }>; left: number; right: number }

function layout(s: BuildScript): Layout {
  const tre = TREASURES[s.treasure] ?? TREASURES.melons!;
  const houseIsTreasure = s.treasure === "lamp_house";
  const treasure = houseIsTreasure ? -300 : -250;
  const usesTree = s.lines.some((l) => l.build && BUILDS[l.build]?.place === "tree");
  const tree = usesTree ? treasure - tre.w / 2 - 230 : undefined;
  const house = houseIsTreasure ? treasure : (tree ?? treasure - tre.w / 2) - (usesTree ? 380 : 330);
  const at = new Map<number, { x: number; def: BuildDef; id: string }>();
  let cursor = treasure + tre.w / 2 + 110, lastSlot: number | undefined;
  const byId = new Map<string, number>();
  s.lines.forEach((l, i) => {
    const def = l.build ? BUILDS[l.build] : undefined;
    if (!def || !l.build) return;
    let x: number;
    switch (def.place) {
      case "slot": x = cursor + def.w / 2; cursor += def.w + 75; lastSlot = x; break;
      case "on": x = byId.get(def.needs ?? "") ?? lastSlot ?? cursor; break;
      case "under": x = lastSlot ?? treasure + tre.w / 2 + 120; break;
      case "treasure": x = treasure; break;
      case "house": x = house; break;
      case "tree": x = tree ?? treasure; break;
    }
    at.set(i, { x, def, id: l.build });
    byId.set(l.build, x);
  });
  if (s.ending === "stall" && !s.lines.some((l) => l.build === "stall")) { /* the end builds one: its own slot */ at.set(s.lines.length - 1, { x: cursor + 110, def: BUILDS.stall!, id: "stall" }); cursor += 260; }
  return { house, tree, treasure, tw: tre.w, at, left: house - 280, right: cursor + 200 };
}

/** A view of the 9:16 frame: world x centre, zoom, the ground line at fraction f of the height. */
const V = (x: number, z: number, f = 0.62) => ({ x: r3(x), y: r3(-(f - 0.5) * 1920 / z), z: r3(z) });
/** The view that holds [a, b] (and something h tall), ground at f. */
function fit(a: number, b: number, f = 0.62, h = 0, zMax = 2.0) {
  let z = Math.min(zMax, 1080 / Math.max(300, b - a + 140));
  if (h > 0) z = Math.min(z, (f * 1920) / (h + 180));
  return V((a + b) / 2, Math.max(0.5, z), f);
}

/** looks: Bối's and Beo's rigs (qaproduce.ts LOOKS); they get the tools on top. */
export function stage(s: BuildScript, words: Words[], voice: number[], looks: Record<string, object>): Staged {
  const TOOLS = { props: [{ type: "mallet" }, { type: "shovel" }, { type: "bucket" }] };
  const L = layout(s);
  const vil = s.villain ? VILLAINS[s.villain] : undefined;
  const nV = vil ? Math.min(vil.count, 4) : 0;
  const TAIL: Record<BuildLine["beat"], number> = { hook: 0.25, threat: 0.7, build: 1.15, end: 2.2 };
  const durs = s.lines.map((l, i) => +(LEAD + voice[i]! + TAIL[l.beat]).toFixed(2));
  const sfx: Staged["sfx"] = [], samples: Staged["samples"] = [];
  const scenes: Record<string, unknown>[] = [];
  // All of it, as far as a tall frame can hold it while the children stay big enough to see (z ≥ 0.72).
  // All of it, as far as a tall frame can hold it while the children stay big enough to see
  // (z ≥ 0.72): when it cannot, the part round the children (xs).
  const full = (xs: number[]) => {
    const v = fit(L.left + 120, L.right - 60, 0.6, 400, 0.9);
    if (v.z >= 0.72) return v;
    const half = 1080 / 0.72 / 2 - 90, mid = (L.treasure - L.tw / 2 + L.right) / 2 - 60;
    return V(Math.min(Math.max(mid, Math.max(...xs) - half), Math.min(...xs) + half), 0.72, 0.6);
  };
  const built = (i: number) => [...L.at.entries()].filter(([k]) => k < i).map(([, v]) => v);
  const cat = s.guard ?? "cat";

  // When (scene time) a word of line i is said: the first word of `phrase`, or the end of its last.
  const when = (i: number, phrase: string, end = false) => {
    const ws = words[i]!.map((x) => norm(x.w)), ph = phrase.split(/\s+/).map(norm).filter(Boolean);
    for (let k = 0; k + ph.length <= ws.length; k++) if (ph.every((p, j) => ws[k + j] === p)) return LEAD + (end ? words[i]![k + ph.length - 1]!.t[1] : words[i]![k]!.t[0]);
    return undefined;
  };
  const starred = (say: string) => [...say.matchAll(/\*([^*]+)\*/g)].map((m) => spoken(m[1]!));
  const isDay = (l: BuildLine) => (l.time ?? (l.threat === "sneak" ? "night" : l.threat && ["wind", "rain", "hail", "lightning", "flood"].includes(l.threat) ? "storm" : "day"));

  // Which things stand in scene i: the house, the treasure, every earlier build, the current one with its steps.
  const objects = (i: number, steps?: number[], extra: Record<string, unknown>[] = [], hook = false) => {
    const out: Record<string, unknown>[] = [];
    if (s.treasure !== "lamp_house") out.push({ type: "lamp_house", x: L.house, scale: 0.85 });
    if (L.tree !== undefined) out.push({ type: "tree", x: L.tree });
    const tre = TREASURES[s.treasure] ? s.treasure : "melons";
    out.push({ type: tre, x: L.treasure, ...(tre === "melons" || tre === "corn" || tre === "rice" || tre === "veggies" ? { w: L.tw } : {}) });
    const list = hook ? [...L.at.entries()].filter(([, v]) => v.id !== "stall").map(([, v]) => v) : built(i);
    for (const b of list) out.push(thing(b, {}));
    const now = L.at.get(i);
    if (!hook && now && steps) out.push(thing(now, { steps }));
    out.push(...extra);
    // water over everything else (a flood)
    return out.sort((a, b) => (a.type === "flood" ? 1 : 0) - (b.type === "flood" ? 1 : 0));
  };
  const thing = (b: { x: number; def: BuildDef; id: string }, more: Record<string, unknown>) => {
    const o: Record<string, unknown> = { type: b.id, x: b.x, ...more };
    if (b.id === "fence" || b.id === "slick" || b.id === "wall" || b.id === "gate" || b.id === "sandbags" || b.id === "dike" || b.id === "moat" || b.id === "canopy" || b.id === "shade_house" || b.id === "rain_roof" || b.id === "drip" || b.id === "canal" || b.id === "pond") o.w = b.def.w;
    if (b.id === "tower") o.h = 380;
    if (b.id === "net") o.depth = 400;
    if (b.id === "stall") o.text = TREASURES[s.treasure]?.text ?? "BÁN DƯA";
    if (b.id === "waterwheel" || b.id === "windmill") o.spin = (more.steps as number[] | undefined)?.at(-1) ?? 0;
    return o;
  };

  let gagTurn = 0;
  const gagRing: Gag[] = ["startle", "cheer", "copy", "fall", "hide", "dizzy"];

  s.lines.forEach((l, i) => {
    const d = durs[i]!, start = durs.slice(0, i).reduce((a, b) => a + b, 0);
    const time = isDay(l);
    const sc: Record<string, any> = { duration: d, time: time === "storm" ? "storm" : time, style: "hien_dai", backdrop: false, spread: false, set: { name: "cutaway", objects: [] }, cast: [], actions: [], fx: [], shots: [] };
    const A = (a: Record<string, unknown>) => sc.actions.push(a), F = (f: Record<string, unknown>) => sc.fx.push(f);
    const X = (type: string, at: number, extra: Record<string, unknown> = {}) => sfx.push({ type, at: r3(start + at), ...extra });
    const S = (name: string, at: number, gain = 1) => samples.push({ name, at: r3(start + at), gain });
    const shot = (at: number, view: unknown, ease?: number, push = 0.025) => sc.shots.push({ at, view, ...(ease ? { ease } : {}), push });
    const emote = (on: string, at: number, kind: string, dur = 1.0) => F({ fx: "emote", on, at, dur, kind });
    const stand = (actor: string, at: number, face?: string, extra: Record<string, unknown> = {}) => A({ actor, at, do: "stand", ...(face ? { face } : {}), ...extra });
    const run = (actor: string, at: number, dur: number, to: number, o: { ease?: string; toY?: number; easeY?: string; facing?: number; face?: string; walk?: boolean } = {}) =>
      A({ actor, at, dur, do: o.walk ? "walk" : "run", noDust: true, move: { to, ease: o.ease || "inOut", ...(o.toY !== undefined ? { toY: o.toY, easeY: o.easeY ?? "inOut" } : {}) }, ...(o.facing ? { set: { facing: o.facing } } : {}), ...(o.face ? { face: o.face } : {}) });
    const voiceOf = (at: number, gain = 0.8) => { if (!vil) return; if (vil.sound === "squeak") S(Math.round(at * 10) % 2 ? "squeak_a" : "squeak_b", at, gain); else if (vil.sound !== "none") S(vil.sound, at, gain); };
    const tada = (x: number, y: number, at: number, size = 1.2) => { F({ fx: "twinkle", x, y, at, size }); X("ding", at, { gain: 0.5 }); };

    // —— the times of this line ——
    const keys = starred(l.say);
    const lastKey = keys.at(-1);
    const tK = Math.min(d - 0.6, (lastKey ? when(i, lastKey, true) : undefined) ?? LEAD + voice[i]! * 0.85);
    const q = spoken(l.say.replace(/\*/g, "")).split(/\s+/);
    const qi = Math.max(q.findIndex((w) => /[?]$/.test(w)), -1);
    let tB = qi >= 0 && words[i]![qi + 1] ? LEAD + words[i]![qi + 1]!.t[0] : (lastKey ? (when(i, lastKey) ?? tK - 1) - 0.7 : tK - 1.2);
    tB = Math.max(0.15, Math.min(tB, tK - 0.5));

    // —— where everyone stands ——
    const b = L.at.get(i);
    const focus = b?.x ?? (i === 0 ? L.treasure : L.treasure + L.tw / 2 + 120);
    const bw = b?.def.w ?? 120, bh = b ? Math.max(b.def.h, 60) : 260;
    const under = b?.def.place === "under" || l.threat === "dig";
    const boiX = b ? (b.def.place === "treasure" || b.def.place === "house" ? b.x - bw / 2 - 70 : b.x - bw / 2 - 60) : focus - 160;
    const beoX = boiX - 110;
    const front = b ? b.x + bw / 2 + 70 : focus + 140;
    const vx = (j: number) => front + 30 + j * (vil?.critter && s.villain === "ant" ? 45 : 95 * (vil?.scale ?? 1));
    const kid = (id: string, x: number) => ({ id, type: "human", look: { ...looks[id], ...TOOLS }, x, facing: 1 });

    if (l.beat === "hook") {
      sc.set.objects = objects(i, undefined, [], true);
      const kx = L.treasure + L.tw / 2 + 30, FULL = full([kx - 160, kx + 60]);
      sc.cast.push(kid("boi", kx), kid("beo", kx - 110));
      if (s.lines.some((x) => x.build === "tower")) sc.cast.push({ id: "cat", type: "animal", look: { species: cat, color: "#e99a4c", belly: "#fff1dc", pattern: "stripes" }, x: L.at.get(s.lines.findIndex((x) => x.build === "tower"))!.x, y: -384, facing: 1, scale: 1 });
      for (let j = 0; j < nV; j++) sc.cast.push(villain(j, L.right - 120 + j * 90));
      shot(0, fit(L.treasure - L.tw / 2 - 40, L.treasure + L.tw / 2 + 140, 0.62, 300, 1.9)); shot(0.1, FULL, 1.3, 0); sc.shots.push({ at: 1.45, view: FULL, push: 0.03 });
      A({ actor: "boi", at: 0, do: "heroic", face: "proud", set: { prop: "mallet" } }); A({ actor: "beo", at: 0, do: "dance", face: "laugh", set: { prop: "shovel" } });
      for (let j = 0; j < nV; j++) { stand(`v${j}`, 0, j ? "worried" : "angry"); }
      if (nV) { emote("v0", 0.3, "anger", d); voiceOf(0.5, 0.6); }
      if (WEATHER.includes(l.threat as Threat)) weather(l.threat as Threat, 0, d, 0.5);
      X("drums", 0, { gain: 0.5 });
      return scenes.push(sc);
    }

    // —— the cast of this line ——
    sc.cast.push(kid("boi", boiX), kid("beo", beoX));
    for (let j = 0; j < nV; j++) sc.cast.push(villain(j, vx(j) + 700));
    if (b?.id === "tower") sc.cast.push({ id: "cat", type: "animal", look: { species: cat, color: "#e99a4c", belly: "#fff1dc", pattern: "stripes" }, x: b.x + bw / 2 + 60, y: 0, facing: -1, scale: 1 });
    const extra: Record<string, unknown>[] = [];
    let ring: number[] | undefined;

    // —— the build: Bối, one piece per blow, the last on the starred words ——
    let steps: number[] | undefined, hitsAt: number[] = [];
    if (b) {
      const n = b.def.pieces, toolAt = b.def.tool === "dig" ? 0.62 : 0.78;
      let every = (tK - tB) / Math.max(0.6, n - (1 - toolAt));
      let t0 = tB;
      if (every < 0.17) { every = 0.17; t0 = tK - every * (n - (1 - toolAt)); }
      if (every > 0.55) { every = 0.55; t0 = tK - every * (n - (1 - toolAt)); }
      t0 = Math.max(0.05, t0);
      hitsAt = Array.from({ length: n }, (_, k) => r3(t0 + every * (k + toolAt)));
      if (b.def.tool === "pour") hitsAt = Array.from({ length: n }, (_, k) => r3(tK - (n - 1 - k) * 0.35));
      steps = hitsAt;
      const motion = { hammer: "hammer", dig: "dig", reach: "reach", pour: "pour" }[b.def.tool];
      const prop = { hammer: "mallet", dig: "shovel", reach: "none", pour: "bucket" }[b.def.tool];
      A({ actor: "boi", at: 0, do: "idle", face: "worried", set: { prop: "none" } });
      A({ actor: "boi", at: Math.max(0, t0 - 0.05), do: motion, every, low: b.def.h < 120 ? 75 : 50, face: "determined", set: { prop } });
      hitsAt.forEach((h, k) => {
        const tall = b.def.h > b.def.w && b.def.place !== "under";
        const hx = b.def.place === "under" ? b.x : tall ? b.x - bw * 0.25 : b.x - bw / 2 + (bw * (k + 0.5)) / Math.max(1, hitsAt.length);
        const hy = b.def.place === "under" ? 120 : tall ? -Math.min(340, Math.max(30, (bh * (k + 0.5)) / hitsAt.length)) : -40;
        if (b.def.tool === "hammer") { F({ fx: "hit", x: hx, y: hy, at: h, size: 0.9 }); S(k % 2 ? "hammer_b" : "hammer_a", h, 0.85); }
        else if (b.def.tool === "dig") { F({ fx: "dirt", x: boiX + 65, y: -20, at: h - 0.05, dir: -1, size: 1.05 }); S("shovel", h - 0.17, 0.75); }
        else if (b.def.tool === "reach") S("thunk", h, 0.35);
        X("pop", h + 0.02, { gain: 0.35 });
      });
      if (b.def.tool === "pour") { F({ fx: "stream", x: boiX + 70, y: -195, x2: b.x, y2: -60, at: hitsAt[0]! - 0.3, dur: tK - hitsAt[0]! + 0.4, bend: 30 }); S("pour", hitsAt[0]! - 0.3, 0.8); }
      tada(b.x, b.def.place === "under" ? 160 : -Math.min(bh, 420) * 0.6, tK, 1.3);
      A({ actor: "boi", at: tK + 0.25, do: "heroic", face: "proud" });
      // the watchtower's guard takes its post as soon as it stands
      if (b.id === "tower" && l.threat !== "sneak") { A({ actor: "cat", at: tK + 0.1, dur: 0.45, do: "leap", noDust: true, face: "determined", move: { to: b.x, toY: -384, easeY: "out", ease: "out" } }); A({ actor: "cat", at: tK + 0.6, do: "stand", face: "smug" }); emote("cat", tK + 0.65, "heart", 0.8); S("meow_b", tK + 0.3, 0.8); X("zip", tK + 0.1, { gain: 0.4 }); }
    } else {
      A({ actor: "boi", at: 0, do: "idle", face: "happy", set: { prop: "none" } });
    }

    // —— the threat, before the build (phase A), and how the build stops it (phase C) ——
    const th = l.threat ?? (l.beat === "threat" ? "arrive" : undefined);
    const fail = b?.def.fail;
    let fy = 0.62, viewA = boiX - 170, viewB = Math.max(front + 260, (b ? b.x + bw / 2 : focus) + 120), hTall = Math.min(bh, 430);
    if (th === "arrive") {
      const hit = (lastKey ? when(i, lastKey) : undefined) ?? d * 0.55;
      for (let j = 0; j < nV; j++) { run(`v${j}`, 0.05 + j * 0.08, 0.9, vx(j), { walk: true, ease: "out" }); stand(`v${j}`, 1.0 + j * 0.08, "smug"); }
      if (nV) { A({ actor: "v0", at: hit - 0.05, do: vil?.critter ? "flap" : "rear", face: "smug" }); emote("v0", hit, s.villain === "mouse" ? "CHÍT!" : "!", 0.8); voiceOf(hit); voiceOf(hit + 0.3, 0.6); }
      A({ actor: "boi", at: hit + 0.1, do: "startle", face: "shock" }); emote("boi", hit + 0.1, "!", 0.7); X("sting", hit, { gain: 0.6 });
      A({ actor: "boi", at: hit + 0.7, do: "idle", face: "determined" });
      viewB = vx(Math.min(nV, 3) - 1) + 120;
    } else if (th === "walk" || th === "charge") {
      for (let j = 0; j < nV; j++) { run(`v${j}`, 0.05 + j * 0.06, Math.max(0.4, tB - 0.2), (b?.x ?? focus) + 10 + j * 60, { walk: th === "walk", face: "smug" }); stand(`v${j}`, tB + 0.05, "smug"); }
      if (nV) { emote("v0", Math.max(0.2, tB - 0.5), s.villain === "mouse" ? "CHÍT!" : "!", 0.6); voiceOf(Math.max(0.2, tB - 0.5), 0.6); }
      // pushed out by the first piece, then the leader charges… and bounces
      const h0 = hitsAt[0] ?? tB;
      for (let j = 0; j < nV; j++) { run(`v${j}`, h0 + 0.02 + j * 0.05, 0.3, vx(j), { ease: "out", face: "shock", facing: 1 }); stand(`v${j}`, h0 + 0.35 + j * 0.05, "worried", { set: { facing: -1 } }); }
      if (nV && (fail === "bounce" || fail === "shelter")) {
        run("v0", tK + 0.15, 0.3, front - 10, { ease: "in", face: "angry" });
        run("v0", tK + 0.45, 0.35, vx(0) + 60, { ease: "out", face: "dizzy", facing: 1 }); stand("v0", tK + 0.8, "dizzy", { set: { facing: -1 } });
        X("boing", tK + 0.45); emote("v0", tK + 0.75, "stars", 1.2); S("thunk", tK + 0.45, 0.6);
      } else if (nV) failOther(fail, tK);
    } else if (th === "dig") {
      const mx = front + 200, deep = 300;
      const pts = [[mx, 10], [mx, 200], [mx - 60, deep], [(b?.x ?? focus) + bw / 2 + 10, deep + 5]];
      extra.push({ type: "mound", x: mx, from: 0.1, pop: true }, { type: "tunnel", x: 0, layer: "ground", pts, r: 50, grow: [0.25, Math.max(0.4, tB - 0.5)] });
      if (nV) {
        A({ actor: "v0", at: 0.1, dur: 0.35, do: "walk", move: { to: mx, toY: deep, ease: "inOut" } });
        sc.cast.find((c: any) => c.id === "v0").x = mx + 60;
        run("v0", 0.5, Math.max(0.3, tB - 0.4), pts[3]![0]! + 40, { face: "smug" });
        for (let j = 1; j < nV; j++) { sc.cast.find((c: any) => c.id === `v${j}`).x = mx + 40 + j * 90; stand(`v${j}`, 0, "smug"); }
        if (fail === "splash") {
          extra.push({ type: "water", x: 0, layer: "ground", pts: [...pts].reverse(), r: 50, grow: [tK + 0.1, 0.7] });
          stand("v0", tK + 0.3, "shock"); emote("v0", tK + 0.3, "!", 0.5);
          A({ actor: "v0", at: tK + 0.85, dur: 0.75, do: "stand", face: "dizzy", move: { to: mx + 380, toY: -520, easeY: "out", ease: "linear" } });
          F({ fx: "splash", x: mx, y: -10, at: tK + 0.8, size: 1.3 }); S("splash_a", tK + 0.78, 1); X("slide_up", tK + 0.85, { gain: 0.6 }); voiceOf(tK + 0.9);
        } else {
          stand("v0", tK + 0.12, "dizzy"); emote("v0", tK + 0.15, "stars", 1.2); S("thunk", tK + 0.1, 0.7); voiceOf(tK + 0.15);
          run("v0", tK + 0.8, 0.4, mx - 80, { ease: "out", facing: 1, face: "dizzy" });
        }
      }
      X("rattle", 0.25, { dur: Math.max(0.3, tB - 0.4), gain: 0.25 });
      fy = 0.36; viewB = mx + 170; hTall = 0;
    } else if (th === "climb" && nV) {
      const cx = (b?.x ?? focus) + bw / 2 + 12;
      sc.cast.find((c: any) => c.id === "v0").x = cx; for (let j = 1; j < nV; j++) { sc.cast.find((c: any) => c.id === `v${j}`).x = vx(j); stand(`v${j}`, 0, "smug"); }
      A({ actor: "v0", at: 0.05, dur: Math.max(0.5, tK - 0.05), do: "climb", face: "determined", move: { toY: -Math.min(220, bh * 0.85), ease: "out" } });
      A({ actor: "v0", at: tK + 0.08, dur: 0.3, do: "stand", face: "shock", move: { toY: 0, easeY: "in" } }); stand("v0", tK + 0.42, "dizzy");
      emote("v0", tK + 0.08, "!", 0.4); emote("v0", tK + 0.45, "stars", 1.0); X("slide_down", tK + 0.08); S("thunk", tK + 0.38, 0.6); voiceOf(tK + 0.42, 0.7);
      F({ fx: "twinkle", x: b?.x ?? focus, y: -130, at: tK, size: 1.1 }); X("shimmer", tK, { gain: 0.5 });
    } else if (th === "jump" && nV) {
      for (let j = 0; j < nV; j++) { sc.cast.find((c: any) => c.id === `v${j}`).x = vx(j) + 120; stand(`v${j}`, 0, "smug"); }
      const lx = b?.x ?? focus;
      A({ actor: "v0", at: tK + 0.1, dur: 0.4, do: "leap", noDust: true, face: "smug", move: { to: lx, toY: -260, easeY: "out", ease: "linear" } });
      A({ actor: "v0", at: tK + 0.5, dur: 0.25, do: "leap", noDust: true, move: { to: lx, toY: fail === "splash" ? 120 : -40, easeY: "in", ease: "linear" } });
      if (fail === "splash") { F({ fx: "splash", x: lx, y: 20, at: tK + 0.75, size: 1.2 }); S("splash_a", tK + 0.74, 1); stand("v0", tK + 0.8, "shock"); emote("v0", tK + 0.85, "sweat", 1); }
      else { A({ actor: "v0", at: tK + 0.75, dur: 0.55, do: "leap", noDust: true, face: "dizzy", move: { to: lx + 700, toY: -500, easeY: "out", ease: "linear" } }); X("boing", tK + 0.75); }
      voiceOf(tK + 0.15, 0.7); X("zip", tK + 0.1, { gain: 0.5 });
    } else if (th === "fly" && nV) {
      for (let j = 0; j < nV; j++) {
        const c = sc.cast.find((x: any) => x.id === `v${j}`); c.x = L.treasure + 900 + j * 120; c.y = -900 - j * 60;
        A({ actor: `v${j}`, at: 0.05 + j * 0.1, dur: Math.max(0.6, tB - 0.2), do: "fly", face: "smug", move: { to: L.treasure + 80 + j * 110, toY: -330 - (j % 2) * 70, ease: "out", easeY: "out" } });
        A({ actor: `v${j}`, at: tK + 0.15 + j * 0.06, do: "fly", face: "scared", move: { to: L.treasure + 1600, toY: -1300, ease: "in", easeY: "in" }, dur: 1.0, set: { facing: 1 } });
        emote(`v${j}`, tK + 0.1, j ? "sweat" : "!", 0.7);
      }
      voiceOf(0.6, 0.7); voiceOf(tK + 0.15, 0.9); X("whoosh", tK + 0.2, { gain: 0.5 });
      fy = 0.72; viewA = Math.min(boiX - 170, L.treasure - L.tw / 2 - 40); viewB = Math.max(viewB, L.treasure + 480); hTall = Math.max(hTall, 470);
    } else if (th === "sneak" && nV) {
      for (let j = 0; j < nV; j++) { run(`v${j}`, 0.1 + j * 0.12, Math.max(0.6, tB - 0.1), front + 20 + j * 80, { walk: true, face: "smug" }); stand(`v${j}`, tB + 0.1, "smug"); }
      emote("v0", 0.6, "…", 0.8);
      failOther(fail ?? "flee", tK);
    } else if (th === "swarm" && nV) {
      for (let j = 0; j < nV; j++) { const c = sc.cast.find((x: any) => x.id === `v${j}`); c.x = L.treasure + 600 + j * 45; run(`v${j}`, 0.05, Math.max(0.6, tB), L.treasure + 140 + j * 45, { walk: true }); }
      for (let j = 0; j < nV; j++) { stand(`v${j}`, tK + 0.1, "shock"); run(`v${j}`, tK + 0.5 + j * 0.05, 0.9, L.treasure + 900 + j * 45, { facing: 1, face: "scared" }); }
      emote("v0", tK + 0.15, "!", 0.6);
    } else if (th && WEATHER.includes(th)) {
      weather(th, 0, d, 1);
      if (th === "flood") extra.push({ type: "flood", x: 0, level: Math.min(150, (b?.def.h ?? 200) * 0.6), rise: [0.2, Math.max(0.5, tB)] });
      if (th === "drought") extra.push({ type: "crack", x: L.treasure, w: L.tw + 120 });
      A({ actor: "beo", at: 0, do: "worry", face: "scared" }); A({ actor: "boi", at: 0, do: "idle", face: "worried", set: { prop: "none" } });
      if (b && (fail === "water")) { F({ fx: "twinkle", x: L.treasure, y: -120, at: tK + 0.3, size: 1.4 }); S("splash_b", tK + 0.1, 0.5); }
      if (th === "lightning" && b) { F({ fx: "hit", x: b.x, y: -500, at: tK + 0.35, size: 1.6 }); F({ fx: "flash", at: tK + 0.35, power: 0.8 }); S("thunder", tK + 0.35, 0.9); }
    }

    // —— Beo's gag ——
    let gag = l.beo;
    if (!gag) gag = b?.def.tool === "dig" ? "dirt" : b?.def.water ? "soaked" : gagRing[gagTurn++ % gagRing.length];
    A({ actor: "beo", at: 0, do: "idle", face: "surprised" });
    switch (gag) {
      case "dirt": if (b?.def.tool === "dig" && hitsAt[0] !== undefined) { const t = hitsAt[0] + 0.25; A({ actor: "beo", at: t, do: "startle", face: "shock" }); emote("beo", t + 0.1, "sweat", 0.9); A({ actor: "beo", at: tK + 0.4, do: "cheer", face: "laugh" }); } else A({ actor: "beo", at: tK + 0.3, do: "cheer", face: "joy" }); break;
      case "soaked": { const t = tK + 0.5; F({ fx: "splash", x: beoX, y: -150, at: t, size: 0.7 }); A({ actor: "beo", at: t - 0.05, do: "startle", face: "shock" }); emote("beo", t + 0.1, "sweat", 0.9); S("splash_b", t, 0.5); A({ actor: "beo", at: t + 0.6, do: "cheer", face: "laugh" }); break; }
      case "startle": A({ actor: "beo", at: Math.max(0.3, tB - 0.4), do: "startle", face: "scared" }); A({ actor: "beo", at: tK + 0.35, do: "clap", face: "laugh" }); break;
      case "fall": A({ actor: "beo", at: tK + 0.2, do: "fall", face: "shock" }); X("thud", tK + 0.45, { gain: 0.5 }); A({ actor: "beo", at: tK + 0.95, do: "get_up", face: "laugh" }); break;
      case "dizzy": if (hitsAt.length > 1) { const t = hitsAt[1]!; F({ fx: "hit", x: beoX + 10, y: -250, at: t + 0.05, size: 0.6 }); A({ actor: "beo", at: t + 0.05, do: "startle", face: "dizzy" }); emote("beo", t + 0.1, "stars", 1.0); } A({ actor: "beo", at: tK + 0.4, do: "clap", face: "laugh" }); break;
      case "copy": A({ actor: "beo", at: Math.max(0, (hitsAt[0] ?? tB) - 0.3), do: "hammer", every: 0.3, low: 80, face: "determined", set: { prop: "mallet" } }); A({ actor: "beo", at: tK + 0.3, do: "cheer", face: "joy", set: { prop: "none" } }); break;
      case "sleep": A({ actor: "beo", at: 0, do: "sit", face: "sleepy" }); emote("beo", 0.4, "zzz", Math.max(0.5, tK - 0.4)); A({ actor: "beo", at: tK + 0.05, do: "startle", face: "shock" }); break;
      case "hide": A({ actor: "beo", at: 0, do: "peek", face: "scared" }); A({ actor: "beo", at: tK + 0.4, do: "cheer", face: "joy" }); break;
      default: A({ actor: "beo", at: tK + 0.3, do: "cheer", face: "joy" }); X("clap", tK + 0.4, { gain: 0.3 });
    }

    // —— the end ——
    if (l.beat === "end") ending(l, tK);

    sc.set.objects = objects(i, steps, extra);
    if (ring) for (const o of sc.set.objects) if (o.type === "chime") o.ring = ring;
    if (l.beat === "end" && s.ending === "stall" && b) viewB = Math.max(viewB, b.x + 300 + nV * 90);
    // the camera: both children, the build, the threat; the end pulls out to everything
    shot(0, fit(Math.min(viewA, beoX - 90), viewB, fy, hTall));
    if (l.beat === "end") { const st = L.at.get(i); shot(d - 1.1, full(st && s.ending === "stall" ? [st.x - 60, st.x + 300] : [beoX - 60, boiX + 60]), 0.95, 0); }
    scenes.push(sc);

    // ———— helpers that need this scene ————
    function failOther(f: string | undefined, t: number) {
      if (f === "flee" || f === "guard") {
        if (f === "guard") {
          const tw = b!;
          A({ actor: "cat", at: t - 0.3, dur: 0.45, do: "leap", noDust: true, face: "determined", move: { to: tw.x, toY: -384, easeY: "out", ease: "out" } });
          A({ actor: "cat", at: t + 0.2, do: "stand", face: "angry" }); S("meow_a", t + 0.1, 1); emote("cat", t + 0.2, "!", 0.6);
        } else if (b?.id === "chime") { ring = [t + 0.05, t + 0.3]; X("chime", t + 0.05); X("chime", t + 0.3, { gain: 0.8 }); }
        else if (b?.id === "gong") { X("knock", t + 0.05, { gain: 0.9 }); X("chime", t + 0.08, { gain: 0.7 }); }
        else if (b?.id === "torches") { F({ fx: "glow", on: "boi", at: t, dur: 1 }); X("whoosh", t, { gain: 0.5 }); }
        for (let j = 0; j < nV; j++) { stand(`v${j}`, t + 0.1, "shock"); emote(`v${j}`, t + 0.12, j ? "sweat" : "!", 0.6); run(`v${j}`, t + 0.45 + j * 0.06, 0.8, front + 1400, { ease: "in", facing: 1, face: "scared" }); }
        voiceOf(t + 0.2); X("zip", t + 0.45);
      } else if (f === "stuck") {
        run("v0", t + 0.1, 0.45, b!.x, { walk: true, face: "happy" }); stand("v0", t + 0.6, "shock"); emote("v0", t + 0.65, "!", 0.6); S("thunk", t + 0.6, 0.8); voiceOf(t + 0.7);
      } else if (f === "fall") {
        run("v0", t + 0.1, 0.45, b!.x, { face: "smug" }); A({ actor: "v0", at: t + 0.55, dur: 0.35, do: "stand", face: "shock", move: { toY: 150, easeY: "in" } }); X("slide_down", t + 0.55); S("thunk", t + 0.9, 0.7); emote("v0", t + 0.95, "stars", 1); voiceOf(t + 0.6);
      } else if (f === "splash") {
        run("v0", t + 0.1, 0.4, b!.x, { face: "smug" }); A({ actor: "v0", at: t + 0.5, dur: 0.3, do: "stand", face: "shock", move: { toY: 110, easeY: "in" } }); F({ fx: "splash", x: b!.x, y: 10, at: t + 0.8, size: 1.2 }); S("splash_a", t + 0.78, 1); voiceOf(t + 0.85);
      } else if (f === "bounce" && nV) {
        run("v0", t + 0.15, 0.3, front - 10, { ease: "in", face: "angry" }); run("v0", t + 0.45, 0.35, vx(0) + 60, { ease: "out", face: "dizzy", facing: 1 }); X("boing", t + 0.45); emote("v0", t + 0.75, "stars", 1.2);
      }
    }
    function weather(w: Threat, at: number, dur: number, power: number) {
      if (w === "wind") { F({ fx: "wind", at, dur, power }); X("wind", at, { dur, gain: 0.5 * power }); }
      if (w === "rain" || w === "flood" || w === "lightning") { F({ fx: "rain", at, dur, power, wind: 0.3 }); S("rain", at, 0.6 * power); }
      if (w === "hail") { F({ fx: "hail", at, dur, power }); S("rain", at, 0.5 * power); }
      if (w === "lightning") { for (const k of [0.25, 0.7]) { F({ fx: "flash", at: at + dur * k * 0.8, power: 0.7 }); S("thunder", at + dur * k * 0.8, 0.8); } }
      if (w === "wind" || w === "rain" || w === "hail" || w === "lightning" || w === "flood") F({ fx: "storm", at, dur, power: 0.6 * power });
    }
    function ending(line: BuildLine, t: number) {
      const st = L.at.get(i);
      if (s.ending === "stall" && st) {
        A({ actor: "boi", at: t + 0.15, dur: 0.45, do: "walk", move: { to: st.x + 150, ease: "inOut" }, set: { prop: "none" } });
        A({ actor: "boi", at: t + 0.65, do: "give", face: "laugh", set: { facing: 1 } });
        for (let j = 0; j < nV; j++) { sc.cast.find((c: any) => c.id === `v${j}`).x = st.x + 900 + j * 90; run(`v${j}`, t - 0.6 + j * 0.1, 0.8, st.x + 260 + j * 90 * (vil?.scale ?? 1), { walk: true, face: "sad", ease: "out" }); stand(`v${j}`, t + 0.3 + j * 0.1, "joy"); }
        S("coins", t + 0.3, 0.9); X("clap", t + 0.6, { gain: 0.4 });
      } else if (s.ending === "friends") {
        for (let j = 0; j < nV; j++) { stand(`v${j}`, t, "joy"); emote(`v${j}`, t + 0.1 + j * 0.1, "heart", 1.2); }
        A({ actor: "boi", at: t, do: "give", face: "laugh" });
      } else if (s.ending === "party") {
        A({ actor: "boi", at: t, do: "dance", face: "laugh" }); A({ actor: "beo", at: t + 0.05, do: "dance", face: "laugh" });
        for (let j = 0; j < nV; j++) A({ actor: `v${j}`, at: t + 0.1 * j, do: vil?.critter ? "hop" : "rear", face: "joy" });
        F({ fx: "twinkle", x: L.treasure, y: -300, at: t, size: 2 }); X("drums", t, { gain: 0.5 });
      } else if (s.ending === "sleep") {
        A({ actor: "boi", at: t, do: "sit", face: "sleepy" }); A({ actor: "beo", at: t + 0.1, do: "sit", face: "sleepy" }); emote("beo", t + 0.3, "zzz", 1.5);
      }
      void line;
      X("drums", d - 1.2, { gain: 0.35 });
    }
  });
  return { scenes, durs, lead: LEAD, sfx, samples };

  function villain(j: number, x: number) {
    const v = VILLAINS[s.villain!]!;
    const look: Record<string, unknown> = { species: s.villain, ...(s.villain === "mouse" ? { color: j ? "#8e8a99" : "#7f7a8c" } : {}) };
    if (j === 0 && s.villain === "mouse") Object.assign(look, { hat: "helmet", goggles: true });
    return { id: `v${j}`, type: "animal", look, x, y: 0, facing: -1, scale: v.scale * (j === 0 ? 1.08 : 1) };
  }
}

/** Problems with a script the stager cannot stage (the brain is asked again with them). */
export function checkScript(s: BuildScript): string[] {
  const p: string[] = [];
  if (!TREASURES[s.treasure]) p.push(`treasure "${s.treasure}" không có trong danh sách`);
  if (s.villain && !VILLAINS[s.villain]) p.push(`villain "${s.villain}" không có trong danh sách`);
  if (s.lines.length < 8 || s.lines.length > 12) p.push(`cần 8–12 câu, đang có ${s.lines.length}`);
  if (s.lines[0]?.beat !== "hook") p.push("câu đầu phải là hook");
  if (s.lines.at(-1)?.beat !== "end") p.push("câu cuối phải là end");
  const seen = new Set<string>();
  // (one cover over the treasure: two would be drawn one over the other)
  const covers = s.lines.filter((l) => l.build && BUILDS[l.build]?.place === "treasure" && l.build !== "bowls" && l.build !== "drip" && l.build !== "cellar");
  if (covers.length > 1) p.push(`chỉ được một thứ trùm lên ${s.treasure} (đang có ${covers.map((l) => l.build).join(", ")})`);
  s.lines.forEach((l, i) => {
    const n = i + 1;
    if (!/\*[^*]+\*/.test(l.say) && l.beat === "build") p.push(`câu ${n}: thiếu *từ khóa* (tên thứ được dựng)`);
    const words = spoken(l.say).split(/\s+/).length;
    if (words > 16) p.push(`câu ${n}: dài ${words} chữ, tối đa 16`);
    if (l.build) {
      const d = BUILDS[l.build];
      if (!d) { p.push(`câu ${n}: build "${l.build}" không có trong danh sách`); return; }
      if (d.needs && !seen.has(d.needs)) p.push(`câu ${n}: ${l.build} cần ${d.needs} dựng trước`);
      if (seen.has(l.build)) p.push(`câu ${n}: ${l.build} đã dựng rồi`);
      seen.add(l.build);
      if (l.threat && d.stops.length && !d.stops.includes(l.threat)) p.push(`câu ${n}: ${l.build} không chặn được ${l.threat} (chặn: ${d.stops.join(", ")})`);
    }
    if (l.beat === "build" && !l.build) p.push(`câu ${n}: beat build mà không có build`);
    if (l.threat && s.villain && !WEATHER.includes(l.threat) && !VILLAINS[s.villain]?.can.includes(l.threat)) p.push(`câu ${n}: ${s.villain} không làm được ${l.threat}`);
    if (l.threat && !WEATHER.includes(l.threat) && !s.villain) p.push(`câu ${n}: threat ${l.threat} cần villain`);
  });
  return p;
}
