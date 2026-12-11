import { test } from "node:test";
import assert from "node:assert/strict";
import { checkScript, spoken, stage, type BuildScript, type Words } from "../src/studio/buildstage.ts";
import { BUILDS, catalogue } from "../src/studio/buildlib.ts";
import { captions } from "../src/studio/buildshort.ts";

const script: BuildScript = {
  title: "Pháo đài chống chuột", treasure: "melons", villain: "mouse", ending: "stall",
  lines: [
    { say: "Pháo đài chống chuột này… / được xây thế nào?", beat: "hook" },
    { say: "Lũ chuột / đã đánh hơi thấy / *ruộng dưa* của bạn!", beat: "threat", threat: "arrive" },
    { say: "Chúng lách qua rào? / Bạn cắm / *rào tre* dày cộp!", beat: "build", threat: "walk", build: "fence" },
    { say: "Chúng đào hầm? / Bạn chôn / *lưới sắt*!", beat: "build", threat: "dig", build: "net" },
    { say: "Chúng trèo rào? / Bạn bọc / *ống tre* trơn tuột!", beat: "build", threat: "climb", build: "slick" },
    { say: "Đêm xuống, / chúng lẻn vào? / *Chuông vỏ ốc* / kêu leng keng!", beat: "build", threat: "sneak", build: "chime", time: "night" },
    { say: "Chúng rình trên cao? / Bạn dựng / *tháp canh*!", beat: "build", threat: "walk", build: "tower" },
    { say: "Còn lũ chuột? / Chúng đành… / *xếp hàng mua dưa*!", beat: "end" },
  ],
};
// Words at an even pace: 0.25 s each.
const wordsOf = (s: BuildScript): Words[] => s.lines.map((l) => spoken(l.say).split(" ").map((w, k) => ({ w, t: [k * 0.25, k * 0.25 + 0.22] as [number, number] })));
const voiceOf = (s: BuildScript) => s.lines.map((l) => spoken(l.say).split(" ").length * 0.25 + 0.1);

test("a well-formed script has no problems; broken ones are named", () => {
  assert.deepEqual(checkScript(script), []);
  const bad = { ...script, lines: script.lines.map((l, i) => (i === 4 ? { ...l, build: "slick", threat: "fly" as const } : i === 2 ? { ...l, build: "wall" } : l)) };
  const p = checkScript(bad);
  assert.ok(p.some((x) => /slick cần fence/.test(x)), p.join("; "));
  assert.ok(p.some((x) => /không làm được fly|không chặn được fly/.test(x)), p.join("; "));
});

test("every thing in the library says how it is built and what it stops", () => {
  for (const [id, d] of Object.entries(BUILDS)) {
    assert.ok(d.pieces >= 1 && d.w > 0, id);
    if (d.needs) assert.ok(BUILDS[d.needs], `${id} needs ${d.needs}`);
  }
  assert.ok(Object.keys(BUILDS).length >= 40);
  assert.match(catalogue(), /scarecrow/);
});

test("the stager: one scene per line, the last piece lands on the starred words, both children in every scene", () => {
  const words = wordsOf(script), st = stage(script, words, voiceOf(script), { boi: {}, beo: {} });
  assert.equal(st.scenes.length, script.lines.length);
  for (const sc of st.scenes as { cast: { id: string }[] }[]) {
    assert.ok(sc.cast.some((c) => c.id === "boi") && sc.cast.some((c) => c.id === "beo"));
  }
  // the fence (line 3): its steps end where "tre" ends (word 6 of "Chúng lách qua rào? Bạn cắm rào tre dày cộp!")
  const fence = (st.scenes[2] as { set: { objects: { type: string; steps?: number[] }[] } }).set.objects.find((o) => o.type === "fence")!;
  assert.equal(fence.steps!.length, BUILDS.fence!.pieces);
  assert.ok(Math.abs(fence.steps!.at(-1)! - (0.15 + 7 * 0.25 + 0.22)) < 0.02, String(fence.steps));
  assert.deepEqual([...fence.steps!].sort((a, b) => a - b), fence.steps);
  // night for the sneaking line, a stall built in the last
  assert.equal((st.scenes[5] as { time: string }).time, "night");
  assert.ok((st.scenes[7] as { set: { objects: { type: string }[] } }).set.objects.some((o) => o.type === "stall"));
  // the hook shows everything built (but the stall)
  const hook = (st.scenes[0] as { set: { objects: { type: string }[] } }).set.objects.map((o) => o.type);
  for (const t of ["fence", "net", "slick", "chime", "tower"]) assert.ok(hook.includes(t), t);
  assert.ok(!hook.includes("stall"));
  assert.ok(st.samples.some((s) => s.name.startsWith("hammer")) && st.samples.every((s) => s.at >= 0));
});

test("captions follow the script's chunks, the starred words in yellow", () => {
  const words = wordsOf(script), ass = captions(script.lines.map((l) => l.say), words, script.lines.map((_, i) => i * 4), 0.15);
  assert.match(ass, /CHÚNG LÁCH QUA RÀO\?/);
  assert.match(ass, /\{\\c&H00D7FF&\}RÀO\{\\c\} \{\\c&H00D7FF&\}TRE\{\\c\} DÀY CỘP!/);
});
