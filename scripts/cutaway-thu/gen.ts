// @ts-nocheck: bản thử, đường dẫn tạm; viết lại khi gắn vào studio
// Pháo đài chống chuột (bản 4): close camera, Bối builds every upgrade with her own hands,
// timed to the words (words.json from Whisper), real recorded sounds (sfx4/lib).
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const D = "/tmp/claude-1001/s/343358624688/scratchpad/dua4";
const cast = JSON.parse(fs.readFileSync("/home/huynguyen/WataCreateVideo/projects/why-do-cats-purr/anim/cast.json", "utf8"));
const raw = fs.readFileSync(`${D}/lines.txt`, "utf8").trim().split("\n");
const lines = raw.map((l) => l.replace(/\*/g, ""));
const WORDS: { w: string; t: [number, number] }[][] = JSON.parse(fs.readFileSync(`${D}/words.json`, "utf8"));
const dur = (f: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
const LEAD = 0.15;
const voice = lines.map((_, i) => dur(`${D}/voice/l${i}.wav`));
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** When (scene time) the narrator starts saying `phrase` in line i; end=true: when he finishes it. */
const T = (i: number, phrase: string, end = false) => {
  const ws = WORDS[i].map((x) => norm(x.w)), ph = phrase.split(/\s+/).map(norm);
  for (let k = 0; k + ph.length <= ws.length; k++) if (ph.every((p, j) => ws[k + j] === p)) return LEAD + (end ? WORDS[i][k + ph.length - 1].t[1] : WORDS[i][k].t[0]);
  throw new Error(`no "${phrase}" in line ${i}`);
};
const TAIL = [0.15, 0.3, 1.0, 0.95, 0.8, 0.9, 1.25, 1.1, 1.35, 2.2];
const durs = voice.map((v, i) => +(LEAD + v + TAIL[i]).toFixed(2));

/** A camera view on world x with the ground line at fraction f of the frame's height (9:16), zoom z. */
const V = (x: number, z: number, f = 0.6) => ({ x, y: +(-(f - 0.5) * 1920 / z).toFixed(1), z });
const FULL = { x: 170, y: 80, z: 0.78 };
const MOUSE = { species: "mouse", color: "#8e8a99" };
const LEADER = { ...MOUSE, color: "#7f7a8c", hat: "helmet", goggles: true };
const BABY = { ...MOUSE, color: "#aaa5b8" };
const CAT = { species: "cat", color: "#e99a4c", belly: "#fff1dc", pattern: "stripes" };
const TOOLS = { props: [{ type: "mallet" }, { type: "shovel" }, { type: "bucket" }] };
const FX = 300, TOWER = -10, TOWER_H = 380;
const T1 = [[570, 10], [570, 200], [510, 300], [395, 305]], T2 = [[520, 10], [520, 380], [460, 480], [240, 480]];
const hits = (start: number, every: number, n: number) => Array.from({ length: n }, (_, k) => +(start + every * (k + 0.78)).toFixed(3));

// Build times per scene, worked out before the objects (the objects carry them as steps).
const B = {
  fenceStart: T(2, "Bạn cắm") - 0.12, fenceEvery: 0.2,
  netDig: T(3, "Bạn chôn") - 0.2, net: T(3, "lưới sắt"),
  slickStart: T(4, "Bạn bọc") - 0.12, slickEvery: 0.19, shine: T(4, "trơn tuột"),
  pipeStart: T(6, "Bạn dẫn") - 0.12, pipeEvery: 0.2, water: T(6, "xối nước"),
  towerStart: 0.12, tower: T(8, "tháp canh"),
  cellar: [T(8, "hầm"), T(8, "dưa", false) /* first "dưa" is ruộng dưa: fixed below */, T(8, "bí"), T(8, "mật")],
  stallStart: 0.1, stallEvery: 0.21,
};
{ const k = WORDS[8].findIndex((x, j) => j > 10 && norm(x.w) === "dưa"); B.cellar[1] = LEAD + WORDS[8][k].t[0]; }
const fenceHits = hits(B.fenceStart, B.fenceEvery, 7);
const slickHits = [...hits(B.slickStart, B.slickEvery, 4), B.shine];
const pipeHits = hits(B.pipeStart, B.pipeEvery, 4);
const towerEvery = (B.tower - B.towerStart) / 4.78, towerHits = hits(B.towerStart, towerEvery, 5);
const stallHits = hits(B.stallStart, B.stallEvery, 5);

type Obj = Record<string, unknown>;
/** The set as it stands in scene i (scene 0 is the finished fortress: everything but the stall). */
function objects(i: number): Obj[] {
  const s = i === 0 ? 99 : i, out: Obj[] = [];
  const add = (from: number, o: Obj, now?: Partial<Obj>) => { if (s >= from) out.push({ ...o, ...(s === from && now ? now : {}) }); };
  add(0, { type: "lamp_house", x: -620, scale: 0.85 });
  add(0, { type: "melons", x: -190, w: 330 });
  if (s <= 2) out.push({ type: "fence_old", x: FX, w: 120, ...(i === 2 ? { until: fenceHits[0] - 0.02 } : {}) });
  add(2, { type: "fence", x: FX, w: 130, h: 230 }, { steps: fenceHits });
  add(3, { type: "mound", x: 570 }, { from: 0.15, pop: true });
  add(3, { type: "tunnel", x: 0, layer: "ground", pts: T1, r: 50 }, { grow: [0.25, T(3, "Bạn chôn") - 0.55] });
  add(3, { type: "net", x: FX, w: 170, depth: 400 }, { steps: [B.net] });
  add(4, { type: "slick", x: FX, w: 150, h: 232 }, { steps: slickHits });
  add(6, { type: "mound", x: 520 }, { from: 0.1, pop: true });
  add(6, { type: "tunnel", x: 0, layer: "ground", pts: T2, r: 50 }, { grow: [0.2, T(6, "Bạn dẫn") - 0.5] });
  add(6, { type: "pipe", x: 180, pts: [[60, -40], [60, 470]] }, { steps: [pipeHits[0], pipeHits[3]], grow: [pipeHits[0], pipeHits[3] - pipeHits[0]] });
  add(6, { type: "water", x: 0, layer: "ground", pts: [[240, 470], ...[...T2].reverse().slice(1)], r: 50 }, { grow: [B.water + 0.15, 0.75] });
  add(7, { type: "chime", x: FX - 90, w: 200, h: 330 }, { steps: [-1, 0.35, 0.5, 0.65, 0.8, 0.95] });
  add(8, { type: "tower", x: TOWER, h: TOWER_H }, { steps: towerHits });
  add(8, { type: "cellar", x: -180, w: 380, h: 250 }, { steps: B.cellar });
  if (i === 9) out.push({ type: "stall", x: 540, w: 220, steps: stallHits });
  for (const o of out) if (o.type === "chime" && i === 7) o.ring = [T(7, "Chuông vỏ ốc") + 0.05, T(7, "kêu leng keng") + 0.15];
  return out;
}
const kid = (id: string, x: number, facing = 1, extra: Obj = {}) => ({ id, type: "human", look: { ...cast[id], ...TOOLS }, x, facing, ...extra });
const mouse = (id: string, x: number, y = 0, look: Obj = MOUSE, scale = 0.85, facing = -1) => ({ id, type: "animal", look, x, y, facing, scale });
const cat = (x: number, y = 0, extra: Obj = {}) => ({ id: "cat", type: "animal", look: CAT, x, y, facing: 1, scale: 1.0, ...extra });

const scenes: any[] = [];
const sfx: { type: string; at: number; gain?: number; dur?: number }[] = [];
const samples: { name: string; at: number; gain?: number }[] = [];
lines.forEach((_, i) => {
  const d = durs[i], start = durs.slice(0, i).reduce((n, v) => n + v, 0);
  const sc: any = { duration: d, time: i === 7 ? "night" : "day", style: "hien_dai", backdrop: false, spread: false, set: { name: "cutaway", objects: objects(i) }, cast: [], actions: [], fx: [], shots: [] };
  const A = (a: any) => sc.actions.push(a), F = (f: any) => sc.fx.push(f);
  const X = (type: string, at: number, extra = {}) => sfx.push({ type, at: +(start + at).toFixed(3), ...extra });
  const S = (name: string, at: number, gain = 1) => samples.push({ name, at: +(start + at).toFixed(3), gain });
  const shot = (at: number, view: any, ease?: number, push = 0.025) => sc.shots.push({ at, view, ...(ease ? { ease } : {}), push });
  const emote = (on: string, at: number, kind: string, dur = 1.0) => F({ fx: "emote", on, at, dur, kind });
  const stand = (actor: string, at: number, face?: string, extra: any = {}) => A({ actor, at, do: "stand", ...(face ? { face } : {}), ...extra });
  const run = (actor: string, at: number, dur: number, to: number, extra: any = {}) => A({ actor, at, dur, do: "run", noDust: true, move: { to, ease: extra.ease || "inOut", ...(extra.toY !== undefined ? { toY: extra.toY, easeY: extra.easeY } : {}) }, ...(extra.facing ? { set: { facing: extra.facing } } : {}), ...(extra.face ? { face: extra.face } : {}) });
  /** Hammer blows: the swing, a real knock, a burst where it lands, the piece popping in (steps). */
  const hammer = (who: string, t0: number, every: number, at: number[], spot: (k: number) => [number, number], low = 50) => {
    A({ actor: who, at: t0, do: "hammer", every, low, face: "determined", set: { prop: "mallet" } });
    at.forEach((h, k) => { const [x, y] = spot(k); F({ fx: "hit", x, y, at: h, size: 0.9 }); S(k % 2 ? "hammer_b" : "hammer_a", h, 0.85); X("pop", h + 0.02, { gain: 0.35 }); });
  };
  const tada = (x: number, y: number, at: number, size = 1.2) => { F({ fx: "twinkle", x, y, at, size }); X("ding", at, { gain: 0.5 }); };
  const cheer = (at: number, who = ["boi", "beo"]) => { if (who.includes("boi")) A({ actor: "boi", at, do: "cheer", face: "joy" }); if (who.includes("beo")) A({ actor: "beo", at: at + 0.06, do: "clap", face: "laugh" }); X("clap", at + 0.1, { gain: 0.3 }); };
  const squeak = (at: number, kind = "a", gain = 0.8) => S(`squeak_${kind}`, at, gain);

  switch (i) {
    case 0: { // the hook: the finished fortress, the mice glaring at it
      sc.cast.push(kid("boi", -265), kid("beo", -150), cat(TOWER, -TOWER_H - 4), mouse("lead", 700, 0, LEADER, 0.95), mouse("m2", 790));
      shot(0, { x: -130, y: -230, z: 1.6 }); shot(0.08, FULL, 1.35, 0); sc.shots.push({ at: 1.45, view: FULL, push: 0.03 });
      A({ actor: "boi", at: 0, do: "heroic", face: "proud", set: { prop: "mallet" } }); A({ actor: "beo", at: 0, do: "dance", face: "laugh", set: { prop: "shovel" } });
      stand("cat", 0, "smug"); stand("lead", 0, "angry"); stand("m2", 0, "worried");
      emote("lead", 0.25, "anger", d); emote("m2", 0.45, "?", d);
      X("drums", 0, { gain: 0.5 }); squeak(0.5, "b", 0.6);
      break;
    }
    case 1: { // close on the leader sniffing the melons; whip to the kids
      const k = T(1, "ruộng dưa"), kb = T(1, "của bạn");
      sc.cast.push(kid("boi", 165), kid("beo", 65), mouse("lead", 980, 0, LEADER, 0.95), mouse("m2", 1080), mouse("m3", 1160), mouse("baby", 1300, 0, BABY, 0.6));
      shot(0, V(385, 1.42, 0.62)); shot(kb - 0.08, V(250, 1.75, 0.62));
      ["lead", "m2", "m3"].forEach((m, j) => { A({ actor: m, at: 0.02 + j * 0.08, dur: 0.85, do: "walk", move: { to: 470 + j * 78, ease: "out" } }); stand(m, 0.9 + j * 0.08, "smug"); });
      A({ actor: "baby", at: 0.45, dur: 1.0, do: "run", noDust: true, move: { to: 705, ease: "out" } }); stand("baby", 1.45, "worried"); emote("baby", 1.45, "sweat", 0.8);
      A({ actor: "lead", at: k - 0.05, do: "rear", face: "smug" }); emote("lead", k, "CHÍT!", 0.8); squeak(k, "a"); squeak(k + 0.3, "b", 0.6);
      A({ actor: "boi", at: 0, do: "idle", face: "happy" }); A({ actor: "beo", at: 0, do: "idle", face: "happy" });
      A({ actor: "boi", at: kb - 0.05, do: "startle", face: "shock" }); A({ actor: "beo", at: kb, do: "startle", face: "scared" });
      emote("boi", kb, "!", 0.7); X("sting", kb - 0.05, { gain: 0.7 }); X("whoosh", kb - 0.12, { gain: 0.5 });
      A({ actor: "boi", at: kb + 0.55, do: "idle", face: "determined" }); A({ actor: "beo", at: kb + 0.6, do: "idle", face: "angry" });
      break;
    }
    case 2: { // they squeeze through the old sticks → Bối hammers in a thick fence, stake by stake
      const s = fenceHits[0], last = fenceHits[6];
      sc.cast.push(kid("boi", 105), kid("beo", 40), mouse("lead", 470, 0, LEADER, 0.95), mouse("m2", 548), mouse("m3", 626), mouse("baby", 735, 0, BABY, 0.6));
      shot(0, V(330, 1.62, 0.62)); shot(B.fenceStart - 0.25, V(300, 1.72, 0.62));
      ["lead", "m2", "m3"].forEach((m, j) => { run(m, 0.05 + j * 0.06, 0.55, 350 + j * 40, { face: "smug" }); stand(m, 0.65 + j * 0.06, "smug"); });
      emote("lead", 0.75, "CHÍT!", 0.6); squeak(0.75, "b", 0.6);
      A({ actor: "boi", at: B.fenceStart - 0.4, dur: 0.3, do: "run", noDust: true, move: { to: 190, ease: "out" }, face: "determined" });
      hammer("boi", B.fenceStart, B.fenceEvery, fenceHits.slice(0, 6), (k) => [FX - 65 + (k + 0.5) * (130 / 6), -150]);
      S("thunk", last, 0.9); tada(FX, -170, last, 1.3);
      // pushed back by the stakes, then the leader charges… boing
      ["lead", "m2", "m3"].forEach((m, j) => { run(m, s + 0.02 + j * 0.05, 0.3, 470 + j * 78, { ease: "out", face: "shock", facing: 1 }); stand(m, s + 0.35 + j * 0.05, "worried", { set: { facing: -1 } }); });
      run("lead", last + 0.15, 0.3, 378, { ease: "in", face: "angry" });
      run("lead", last + 0.45, 0.35, 520, { ease: "out", face: "dizzy", facing: 1 }); stand("lead", last + 0.8, "dizzy", { set: { facing: -1 } });
      X("boing", last + 0.45); emote("lead", last + 0.75, "stars", 1.2);
      A({ actor: "beo", at: 0, do: "worry", face: "worried" }); A({ actor: "beo", at: last + 0.5, do: "clap", face: "laugh" });
      A({ actor: "boi", at: last + 0.3, do: "heroic", face: "proud" });
      break;
    }
    case 3: { // a burrow under the fence → Bối digs and drops a wire net in
      const s = B.net;
      sc.cast.push(kid("boi", 190), kid("beo", 95), mouse("m2", 570), mouse("lead", 700, 0, LEADER, 0.95), mouse("m3", 790));
      shot(0, V(390, 1.42, 0.33));
      A({ actor: "m2", at: 0.15, dur: 0.35, do: "walk", move: { to: 570, toY: 325, ease: "inOut" } });
      run("m2", 0.5, s - 0.35, 425, { face: "smug" }); stand("m2", s + 0.15, "dizzy");
      emote("m2", s + 0.18, "stars", 1.2); S("thunk", s + 0.12, 0.6); squeak(s + 0.18, "b");
      run("m2", s + 0.9, 0.4, 520, { ease: "out", facing: 1, face: "dizzy" });
      stand("lead", 0, "smug"); stand("m3", 0, "smug"); stand("lead", s + 0.35, "shock"); emote("lead", s + 0.35, "!", 0.7);
      A({ actor: "boi", at: 0, do: "idle", face: "worried", set: { prop: "mallet" } });
      A({ actor: "boi", at: B.netDig, do: "dig", every: 0.5, face: "determined", set: { prop: "shovel" } });
      [0.31, 0.81].forEach((u) => { const at = B.netDig + u; F({ fx: "dirt", x: 255, y: -20, at, dir: -1, size: 1.1 }); S("shovel", at - 0.12, 0.8); });
      F({ fx: "twinkle", x: FX, y: 200, at: s, size: 1.3 }); S("thunk", s, 0.7); X("ding", s + 0.05, { gain: 0.45 });
      A({ actor: "boi", at: s + 0.95, do: "heroic", face: "proud" }); A({ actor: "beo", at: s + 0.3, do: "cheer", face: "joy" });
      X("rattle", 0.25, { dur: s - 0.4, gain: 0.25 });
      break;
    }
    case 4: { // climbing → Bối wraps the fence in slick bamboo, wrap by wrap, and down he slides
      const sh = B.shine;
      sc.cast.push(kid("boi", 190), kid("beo", 95), mouse("m3", 392), mouse("lead", 520, 0, LEADER, 0.95), mouse("m2", 600));
      shot(0, V(345, 1.68, 0.64));
      A({ actor: "m3", at: 0.05, dur: sh - 0.05, do: "climb", face: "determined", move: { toY: -200, ease: "out" } });
      A({ actor: "m3", at: sh + 0.08, dur: 0.3, do: "stand", face: "shock", move: { toY: 0, easeY: "in" } }); stand("m3", sh + 0.42, "dizzy");
      emote("m3", sh + 0.08, "!", 0.4); emote("m3", sh + 0.45, "stars", 1.0); X("slide_down", sh + 0.08); S("thunk", sh + 0.38, 0.6); squeak(sh + 0.42, "a", 0.7);
      A({ actor: "boi", at: 0, do: "idle", face: "surprised", set: { prop: "mallet" } });
      hammer("boi", B.slickStart, B.slickEvery, slickHits.slice(0, 4), (k) => [FX - 50, -20 - (k + 0.5) * 65], 70);
      A({ actor: "boi", at: sh - 0.05, do: "point", face: "smug", set: { prop: "none" } });
      F({ fx: "twinkle", x: FX - 20, y: -130, at: sh, size: 1.1 }); X("shimmer", sh, { gain: 0.5 }); X("ding", sh + 0.05, { gain: 0.45 });
      stand("lead", 0, "smug"); stand("lead", sh + 0.5, "angry"); A({ actor: "lead", at: sh + 0.55, do: "rear", face: "angry" }); emote("lead", sh + 0.5, "anger", 1.1);
      stand("m2", 0, "happy"); stand("m2", sh + 0.4, "worried");
      A({ actor: "beo", at: 0, do: "idle", face: "scared" }); cheer(sh + 0.5, ["beo"]);
      X("slide_up", 0.1, { gain: 0.35 });
      break;
    }
    case 5: { // a mouse disguised as a melon: knock, knock… CHÍT!
      const k1 = T(5, "Bạn gõ"), k2 = T(5, "chít chít"), k3 = T(5, "là dưa giả");
      sc.cast.push(kid("boi", -300), kid("beo", -385), mouse("fake", -40, 0, { ...MOUSE, gear: [{ kind: "melon", until: k2 + 0.15 }] }, 0.85, -1));
      sc.cast.push(mouse("lead", 470, 0, LEADER, 0.95), mouse("m2", 555));
      shot(0, V(-200, 1.75, 0.62)); shot(k2 + 0.5, V(60, 1.15, 0.62), 0.4);
      stand("fake", 0, "smug"); stand("lead", 0, "smug"); stand("m2", 0, "happy");
      A({ actor: "boi", at: 0, do: "idle", face: "worried", set: { prop: "none" } }); A({ actor: "beo", at: 0, do: "idle", face: "surprised" });
      emote("boi", 1.0, "?", 0.9);
      A({ actor: "boi", at: k1 - 0.25, do: "knock_low", face: "determined" }); X("knock", k1, { gain: 0.8 }); X("knock", k1 + 0.15, { gain: 0.6 });
      A({ actor: "boi", at: k2 - 0.75, dur: 0.4, do: "walk", move: { to: -125, ease: "inOut" } }); A({ actor: "boi", at: k2 - 0.32, do: "knock_low", face: "determined" });
      X("knock", k2 - 0.22, { gain: 0.6 }); squeak(k2 + 0.02, "a", 1); squeak(k2 + 0.2, "b", 0.8); emote("fake", k2, "CHÍT!", 0.8);
      stand("fake", k2 + 0.1, "shock"); emote("fake", k2 + 0.2, "!", 0.5);
      run("fake", k2 + 0.45, 0.4, 170, { ease: "in", facing: 1, face: "scared" });
      A({ actor: "fake", at: k2 + 0.85, dur: 0.4, do: "leap", noDust: true, face: "scared", move: { to: 410, toY: -300, easeY: "out", ease: "linear" } });
      A({ actor: "fake", at: k2 + 1.25, dur: 0.25, do: "leap", noDust: true, move: { to: 500, toY: 0, easeY: "in", ease: "linear" } });
      run("fake", k2 + 1.5, 0.8, 1300, { ease: "in", face: "scared" }); emote("fake", k2 + 0.9, "sweat", 1.2);
      A({ actor: "boi", at: k2 + 0.1, do: "startle", face: "shock" }); emote("boi", k2 + 0.1, "!", 0.6);
      A({ actor: "boi", at: k3 + 0.15, do: "cheer", face: "laugh" }); A({ actor: "beo", at: k2 + 0.3, do: "jump", face: "laugh" });
      stand("lead", k2 + 1.5, "shock"); stand("m2", k2 + 1.5, "scared"); emote("lead", k2 + 1.5, "!", 0.6);
      X("zip", k2 + 0.45); X("slide_up", k2 + 0.85, { gain: 0.5 }); X("boing", k2 + 1.5, { gain: 0.5 });
      break;
    }
    case 6: { // deeper, under the net → Bối drives a bamboo pipe down and pours a bucket: whoosh, up he goes
      const w = B.water, out = w + 0.95;
      sc.cast.push(kid("boi", 95), kid("beo", 430, 1), mouse("m2", 520), mouse("lead", 690, 0, LEADER, 0.95), mouse("m3", 770));
      shot(0, V(380, 1.22, 0.3)); shot(out - 0.1, V(420, 1.05, 0.5), 0.35);
      A({ actor: "m2", at: 0.1, dur: 0.4, do: "walk", face: "determined", move: { to: 520, toY: 505, ease: "inOut" } });
      run("m2", 0.5, B.pipeStart - 0.4, 300, { face: "smug" }); stand("m2", B.pipeStart, "smug");
      stand("m2", w + 0.35, "shock"); emote("m2", w + 0.35, "!", 0.5);
      A({ actor: "m2", at: w + 0.55, dur: 0.4, do: "stand", face: "scared", move: { to: 520, ease: "in" }, set: { facing: 1 } });
      A({ actor: "m2", at: out, dur: 0.75, do: "stand", face: "dizzy", move: { to: 900, toY: -520, easeY: "out", ease: "linear" } });
      A({ actor: "boi", at: 0, do: "idle", face: "worried", set: { prop: "mallet" } });
      hammer("boi", B.pipeStart, B.pipeEvery, pipeHits, () => [240, -50]);
      A({ actor: "boi", at: w - 0.4, do: "pour", face: "determined", set: { prop: "bucket" } });
      F({ fx: "stream", x: 165, y: -195, x2: 180, y2: -120, at: w - 0.05, dur: 0.9, bend: 30 }); S("pour", w - 0.05, 0.8);
      F({ fx: "splash", x: 520, y: -10, at: out - 0.05, size: 1.3 }); S("splash_a", out - 0.08, 1); S("splash_b", w + 0.5, 0.45); X("slide_up", out, { gain: 0.6 }); squeak(out + 0.05, "long", 0.8);
      // Beo was peeking into the hole: soaked
      A({ actor: "beo", at: 0, do: "peek", face: "surprised" }); A({ actor: "beo", at: out - 0.02, do: "startle", face: "shock" });
      F({ fx: "splash", x: 445, y: -120, at: out + 0.05, size: 0.7 }); emote("beo", out + 0.15, "sweat", 0.9);
      A({ actor: "beo", at: out + 0.6, do: "cheer", face: "laugh" });
      stand("lead", 0, "smug"); stand("m3", 0, "happy"); stand("lead", out + 0.1, "shock"); stand("m3", out + 0.1, "scared"); emote("lead", out + 0.1, "!", 0.7);
      A({ actor: "boi", at: out + 0.4, do: "cheer", face: "laugh" });
      break;
    }
    case 7: { // dusk: Bối hangs the shells, the kids and Mướp doze off on guard; night: the mice float in → jingle → Mướp
      const c = T(7, "Chuông vỏ ốc"), m = T(7, "mèo Mướp"), drop = T(7, "chúng nhảy dù");
      sc.cast.push(kid("boi", 75), kid("beo", -95), cat(-275, 0), mouse("lead", 700, -900, { ...LEADER, gear: [{ kind: "leafchute", until: c + 0.3 }] }, 0.95), mouse("m2", 820, -1000, { ...MOUSE, gear: [{ kind: "leafchute", until: c + 0.35 }] }), mouse("baby", 940, -1100, { ...BABY, gear: [{ kind: "leafchute", until: c + 0.4 }] }, 0.6));
      shot(0, V(-50, 1.45, 0.66)); shot(drop - 0.05, V(250, 0.95, 0.8)); shot(c - 0.1, V(130, 1.3, 0.64)); shot(m + 0.45, V(200, 1.15, 0.62), 0.35);
      A({ actor: "boi", at: 0, do: "reach", every: 0.15, face: "joy", set: { prop: "none" } }); [0.35, 0.5, 0.65, 0.8, 0.95].forEach((t, k) => X("chime", t, { gain: 0.18 + k * 0.03 }));
      A({ actor: "boi", at: 1.05, dur: 0.7, do: "walk", face: "happy", move: { to: 5, ease: "inOut" }, set: { facing: -1 } });
      A({ actor: "boi", at: 1.8, do: "sit", face: "sleepy", set: { facing: 1 } });
      A({ actor: "beo", at: 0, do: "sit", face: "sleepy" }); emote("beo", 0.9, "zzz", c - 0.9);
      A({ actor: "cat", at: 0, do: "lie", face: "sleep" }); emote("cat", 1.9, "zzz", m - 1.9);
      [["lead", 330, -360, 0], ["m2", 410, -400, 0.05], ["baby", 490, -440, 0.1]].forEach(([id, x, y, dl]: any) => {
        A({ actor: id, at: drop - 0.3, dur: c - drop + 0.3, do: "stand", face: "smug", move: { to: x, toY: y, ease: "out", easeY: "out" } });
        stand(id, c + 0.05, "shock"); emote(id, c + 0.05, "!", 0.5);
        A({ actor: id, at: c + 0.3 + dl, dur: 0.35, do: "stand", face: "scared", move: { to: x + 70, toY: 0, easeY: "in" }, set: { facing: 1 } });
        stand(id, m + 0.05, "scared"); emote(id, m + 0.1, "sweat", 0.9);
        run(id, m + 0.35 + dl, 0.8, 1400, { ease: "in", face: "scared" });
      });
      X("whoosh", drop, { gain: 0.45 });
      A({ actor: "boi", at: c + 0.05, do: "startle", face: "shock" }); A({ actor: "beo", at: c + 0.1, do: "startle", face: "shock" }); emote("beo", c + 0.1, "!", 0.5);
      A({ actor: "boi", at: m + 0.6, do: "cheer", face: "joy" }); A({ actor: "beo", at: m + 0.65, do: "clap", face: "laugh" });
      stand("cat", m - 0.08, "angry"); emote("cat", m - 0.05, "!", 0.6); S("meow_a", m - 0.1, 1);
      A({ actor: "cat", at: m + 0.25, dur: 0.42, do: "leap", noDust: true, face: "angry", move: { to: 90, toY: -300, easeY: "out", ease: "linear" } });
      A({ actor: "cat", at: m + 0.67, dur: 0.3, do: "leap", noDust: true, face: "angry", move: { to: 360, toY: 0, easeY: "in", ease: "linear" } }); stand("cat", m + 0.97, "smug");
      X("chime", c + 0.05); X("chime", c + 0.25, { gain: 0.8 }); X("zip", m + 0.35); squeak(m + 0.2, "a"); squeak(m + 0.4, "b", 0.7); S("thunk", c + 0.65, 0.4);
      break;
    }
    case 8: { // the fortress: Bối hammers up a watchtower, Mướp takes his post, Beo digs a secret cellar
      const t2 = T(8, "mèo trực"), t3 = T(8, "và cả");
      sc.cast.push(kid("boi", -150), kid("beo", -40), cat(170, 0));
      shot(0, V(-30, 1.3, 0.7)); shot(t3 - 0.05, V(-140, 1.35, 0.33), 0.3); shot(d - 1.05, FULL, 0.95, 0);
      hammer("boi", B.towerStart, towerEvery, towerHits, (k) => [TOWER - 60, [-40, -190, -TOWER_H, -TOWER_H - 140, -TOWER_H - 230][k]]);
      tada(TOWER, -TOWER_H - 120, B.tower, 1.5);
      A({ actor: "boi", at: B.tower + 0.3, do: "heroic", face: "proud" });
      A({ actor: "cat", at: 0, do: "stand", face: "happy" });
      A({ actor: "cat", at: t2 - 0.25, dur: 0.45, do: "leap", noDust: true, face: "determined", move: { to: TOWER, toY: -TOWER_H - 4, easeY: "out", ease: "out" } });
      A({ actor: "cat", at: t2 + 0.2, do: "stand", face: "smug" }); emote("cat", t2 + 0.25, "heart", 0.8); S("meow_b", t2 + 0.1, 0.8); X("zip", t2 - 0.25, { gain: 0.4 });
      A({ actor: "beo", at: 0, do: "cheer", face: "joy" });
      A({ actor: "beo", at: t3 - 0.15, do: "dig", every: 0.42, face: "determined", set: { prop: "shovel" } });
      [0, 1, 2].forEach((n) => { const at = t3 - 0.15 + 0.42 * (n + 0.62); F({ fx: "dirt", x: 20, y: -20, at, dir: 1, size: 1 }); S("shovel", at - 0.12, 0.7); });
      B.cellar.forEach((t, k) => { S(k % 2 ? "thunk" : "hammer_a", t, 0.45); X("pop", t, { gain: 0.35 }); });
      tada(-180, 190, B.cellar[3] + 0.1, 1.6);
      A({ actor: "beo", at: B.cellar[3] + 0.4, do: "cheer", face: "laugh" });
      X("drums", d - 1.1, { gain: 0.4 });
      break;
    }
    case 9: { // the punchline: Bối knocks up a stall, and the mice… queue to buy melons
      const q = T(9, "xếp hàng"), dd = T(9, "Chúng đành");
      sc.cast.push(kid("boi", 345), kid("beo", 250), cat(TOWER, -TOWER_H - 4));
      sc.cast.push(mouse("lead", 1050, 0, { ...LEADER, gear: [{ kind: "coin" }] }, 0.95), mouse("m2", 1150, 0, { ...MOUSE, gear: [{ kind: "coin" }] }), mouse("m3", 1240, 0, { ...MOUSE, gear: [{ kind: "coin" }] }), mouse("baby", 1500, 0, { ...BABY, gear: [{ kind: "coin" }] }, 0.6));
      shot(0, V(510, 1.5, 0.63)); shot(T(9, "Chúng đành") - 0.1, V(730, 1.42, 0.63), 0.5); shot(d - 1.0, FULL, 0.95, 0);
      hammer("boi", B.stallStart, B.stallEvery, stallHits, (k) => [540, [-60, -100, -120, -220, -270][k]]);
      tada(540, -280, stallHits[4], 1.2);
      A({ actor: "boi", at: stallHits[4] + 0.2, dur: 0.45, do: "walk", move: { to: 700, ease: "inOut" }, set: { prop: "none" } });
      A({ actor: "boi", at: stallHits[4] + 0.7, do: "idle", face: "happy", set: { facing: 1 } });
      A({ actor: "beo", at: 0, do: "idle", face: "happy" });
      A({ actor: "beo", at: stallHits[4] + 0.3, dur: 0.6, do: "walk", move: { to: 600, ease: "inOut" } }); A({ actor: "beo", at: stallHits[4] + 0.95, do: "idle", face: "happy", set: { facing: 1 } });
      ["lead", "m2", "m3"].forEach((m, j) => { A({ actor: m, at: dd - 0.4 + j * 0.08, dur: 0.75, do: "walk", move: { to: 790 + j * 85, ease: "out" }, face: "sad" }); stand(m, dd + 0.4 + j * 0.08, "sad"); stand(m, q + 0.05 + j * 0.08, "smug"); A({ actor: m, at: q + 0.15 + j * 0.12, do: "rear", face: "joy" }); stand(m, q + 0.7 + j * 0.12, "joy"); });
      emote("lead", dd + 0.35, "sweat", 0.8);
      run("baby", q + 0.25, 0.8, 1045, { ease: "out", face: "worried" }); stand("baby", q + 1.1, "joy"); emote("baby", q + 0.3, "sweat", 1.0); squeak(q + 1.1, "b", 0.6);
      S("coins", q + 0.1, 0.9); squeak(q + 0.2, "a", 0.6);
      A({ actor: "boi", at: q + 0.4, do: "give", face: "laugh" }); A({ actor: "beo", at: q + 0.5, do: "clap", face: "joy" });
      X("sting", dd, { gain: 0.35 }); X("clap", q + 0.6, { gain: 0.4 }); X("drums", d - 1.2, { gain: 0.35 });
      break;
    }
  }
  scenes.push(sc);
});
fs.mkdirSync(`${D}/anim`, { recursive: true });
scenes.forEach((sc, i) => fs.writeFileSync(`${D}/anim/s${String(i).padStart(2, "0")}.json`, JSON.stringify(sc)));
fs.writeFileSync(`${D}/plan.json`, JSON.stringify({ lines: raw, voice, durs, lead: LEAD, sfx, samples }, null, 1));
console.log(durs.map((d, i) => `s${i} ${d}s`).join(" "), "\ntotal", durs.reduce((a, b) => a + b, 0).toFixed(1));
