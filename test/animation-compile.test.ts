import assert from "node:assert/strict";
import { test } from "node:test";
import { fixPlan } from "../src/animation/compile/plan.ts";
import { compileScene, type CastMember, type ScenePlan } from "../src/animation/compile/scene.ts";

const cast: CastMember[] = [
  { id: "giong", name: "Gióng", kind: "human", scale: 1, look: { body: "child" } },
  { id: "hero", name: "tráng sĩ", kind: "human", scale: 2.4, formOf: "giong", look: { body: "strong" } },
  { id: "horse", name: "ngựa sắt", kind: "horse", scale: 2.4, look: { kind: "iron" } },
  { id: "mother", name: "mẹ", kind: "human", scale: 1, look: { body: "woman" } },
  { id: "enemy", name: "giặc Ân", kind: "human", scale: 1, group: true, look: { body: "man" } },
];
const plan = (o: Partial<ScenePlan> = {}): ScenePlan => ({ set: "village", time: "day", mood: "calm", actors: [], fx: [], objects: [], shot: "wide", ...o });
const actor = (id: string, act: ScenePlan["actors"][number]["act"], o = {}) => ({ id, place: "left" as const, enter: "none" as const, act, face: "neutral" as const, then: "none" as const, thenFace: "neutral" as const, ...o });
const forms = new Map([["hero", "giong"]]);

test("the narration wins: lying, then speaking up", () => {
  const { plan: p } = fixPlan(plan({ actors: [actor("giong", "idle")] }), "Gióng nằm ngửa, rồi bỗng cất tiếng nói.", cast, forms, false);
  assert.equal(p.actors[0]!.act, "lie");
  assert.equal(p.actors[0]!.then, "sit_up");
});

test("everyone the sentence names is on screen, groups as a crowd", () => {
  const { plan: p } = fixPlan(plan({ actors: [actor("giong", "idle")] }), "Mẹ Gióng nhìn giặc Ân kéo sang xâm lược.", cast, forms, false);
  assert.deepEqual(p.actors.map((a) => a.id).sort(), ["giong", "mother"]);
  assert.equal(p.crowd?.id, "enemy");
  assert.equal(p.crowd?.act, "march");
});

test("flying up to the sky: horse and rider fly together", () => {
  const { plan: p } = fixPlan(plan({ actors: [actor("hero", "ride"), actor("horse", "still")] }), "Gióng một mình một ngựa bay thẳng lên trời.", cast, forms, false, undefined, new Map([["giong", "hero"]]));
  assert.equal(p.actors.find((a) => a.id === "horse")!.then, "fly");
  assert.equal(p.actors.find((a) => a.id === "hero")!.act, "ride");
});

test("a transformation scene grows the boy into the hero", () => {
  const { plan: p, transform } = fixPlan(plan({ actors: [actor("giong", "stretch")] }), "Cậu bé Gióng vươn vai một cái, bỗng chốc trở thành một tráng sĩ.", cast, forms, true);
  assert.deepEqual(transform, { from: "giong", to: "hero" });
  const s = compileScene(p, { duration: 6, cast, transform }) as { cast: { id: string; opacity?: number }[]; actions: { actor: string; set?: { scale?: number } }[]; fx: { fx: string }[] };
  assert.equal(s.cast.find((c) => c.id === "hero")!.opacity, 0, "the hero appears during the growth");
  assert.ok(s.actions.some((a) => a.actor === "giong" && a.set?.scale && a.set.scale > 2), "the boy grows");
  assert.ok(s.fx.some((f) => f.fx === "transform"));
});

test("compiled scenes: walking in from a side, facing each other, reaction close-ups", () => {
  const s = compileScene(plan({ actors: [actor("mother", "talk", { enter: "from_left" }), actor("giong", "sit", { place: "right" })] }), { duration: 7, cast }) as { cast: { id: string; x: number; facing: number }[]; actions: { actor: string; at: number; do?: string; move?: { to?: number } }[]; shots: unknown[] };
  const mother = s.cast.find((c) => c.id === "mother")!, boy = s.cast.find((c) => c.id === "giong")!;
  assert.ok(mother.x < -1000 && mother.facing === 1, "enters from off-screen left, facing right");
  assert.equal(boy.facing, -1, "on the right, looking left");
  assert.ok(s.actions.some((a) => a.actor === "mother" && a.do === "walk" && a.move?.to === -520));
  // Establishing shot, then close on the one acting, then on the one reacting.
  assert.deepEqual((s.shots as { type: string; on: string[] }[]).map((x) => [x.type, x.on[0]]), [["wide", "mother"], ["close", "mother"], ["close", "giong"]]);
});

test("a rider is put in the saddle and the horse gallops", () => {
  const s = compileScene(plan({ actors: [actor("hero", "ride"), actor("horse", "run", { place: "center" })] }), { duration: 6, cast }) as { actions: { actor: string; do?: string; onto?: string; move?: { speed?: number } }[]; shots: { type: string }[] };
  assert.ok(s.actions.some((a) => a.actor === "hero" && a.onto === "horse"));
  assert.ok(s.actions.some((a) => a.actor === "horse" && a.do === "gallop" && a.move?.speed));
  assert.equal(s.shots[0]!.type, "track");
});

// The picture matches the telling (10/12/2026).
import { heldFromWords, mentions, mentionsAmong, setFromWords, thingsFromWords, visualGaps } from "../src/animation/compile/plan.ts";

test("royal houses are not houses; boats and wharves are the river", () => {
  assert.equal(setFromWords("Mùa đông, vua ngự thuyền ra bến Bình Than. Nhà vua cho mời các vương hầu."), "river");
  assert.equal(setFromWords("Dưới thời nhà Trần, trong họ nhà vua có một thiếu niên."), undefined);
  assert.equal(setFromWords("Về đến nhà, cậu gọi gia nô ra sân."), "village");
});

test("boats, a fleet, standing in a boat, a banner, an orange in hand", () => {
  assert.deepEqual(thingsFromWords("vua ngự thuyền ra bến", "river"), ["royal_boat"]);
  assert.deepEqual(thingsFromWords("Trên sông, thuyền giặc kéo đến đông nghịt. Quốc Toản đứng ở mũi thuyền, lá cờ bay", "river"), ["boat_deck", "war_boats", "banner"]);
  assert.deepEqual(thingsFromWords("tình cờ gặp nhau", "village"), []);
  assert.equal(heldFromWords("Một tay cậu cầm quả cam"), "tangerine");
});

test("a horse named after its rider is on stage only when a horse is said", () => {
  assert.equal(mentions("Quốc Toản đứng lặng trên bến sông.", "Ngựa của Quốc Toản"), false);
  assert.equal(mentions("Quốc Toản phi ngựa về.", "Ngựa của Quốc Toản"), true);
});

test("a word two names share does not name either on its own; talk of the enemy is not the enemy", () => {
  const people = [{ id: "guard", name: "Lính gác" }, { id: "enemy", name: "Lính giặc" }];
  assert.equal(mentionsAmong("Lính gác cầm giáo đứng chặn lối.", people[1]!, people), false);
  assert.equal(mentionsAmong("Nghe tin vua họp bàn đánh giặc, cậu vội đi.", people[1]!, people), false);
  assert.equal(mentionsAmong("Lính giặc ngã rạp.", people[1]!, people), true);
});

const qtCast: CastMember[] = [
  { id: "qt", name: "Trần Quốc Toản", kind: "human", scale: 1, look: { body: "child" } },
  { id: "qt_war", name: "Trần Quốc Toản ra trận", kind: "human", scale: 1, formOf: "qt", look: { body: "child" } },
  { id: "quan", name: "Vị quan", kind: "human", scale: 1, look: { body: "man" } },
  { id: "ngua", name: "Ngựa của Quốc Toản", kind: "horse", scale: 1, look: {} },
  { id: "thoat", name: "Thoát Hoan", kind: "human", scale: 1, look: { body: "man" } },
];

test("the river scene gets its boat; the orange stays in its first holder's hand", () => {
  const owners = new Map<string, string>();
  const first = fixPlan(plan({ actors: [actor("qt", "walk")] }), "Quốc Toản tìm đến bến Bình Than. Một tay cậu cầm quả cam.", qtCast, new Map(), false, undefined, new Map(), owners).plan;
  assert.equal(first.set, "river");
  assert.deepEqual(first.held, [{ actor: "qt", icon: "tangerine" }]);
  const later = fixPlan(plan({ actors: [actor("quan", "point"), actor("qt", "idle")] }), "Một vị quan chỉ vào tay Quốc Toản. Vị quan: \"Ơ, quả cam nát rồi!\"", qtCast, new Map(), false, first, new Map(), owners).plan;
  assert.equal(later.held?.[0]?.actor, "qt");
  assert.ok(!later.actors.some((a) => a.id === "ngua"), "no horse unless a horse is said");
  const scene = compileScene(first, { duration: 6, cast: qtCast });
  assert.deepEqual(visualGaps("Quốc Toản tìm đến bến Bình Than. Một tay cậu cầm quả cam.", scene as never), []);
});

test("one form at a time; a rider gets a horse; a banner flapping takes nobody up", () => {
  const both = fixPlan(plan({ actors: [actor("qt_war", "heroic"), actor("qt", "idle")] }), "Trần Quốc Toản ra trận, Quốc Toản giơ kiếm.", qtCast, new Map([["qt_war", "qt"]]), false).plan;
  assert.deepEqual(both.actors.map((a) => a.id), ["qt_war"]);
  const rider = fixPlan(plan({ actors: [actor("thoat", "ride")] }), "Cầm đầu là Thoát Hoan, cưỡi ngựa cao lớn.", qtCast, new Map(), false).plan;
  assert.ok(rider.actors.some((a) => a.id === "ngua"));
  const flag = fixPlan(plan({ actors: [actor("qt", "idle")] }), "Lá cờ thêu tung bay, ai cũng thấy lòng dâng lên.", qtCast, new Map(), false).plan;
  assert.notEqual(flag.actors[0]!.act, "fly");
  assert.notEqual(flag.actors[0]!.then, "fly");
});

test("no close-up of a rider (the horse's head covers the face)", () => {
  const s = compileScene(plan({ actors: [actor("qt", "ride"), actor("ngua", "run"), actor("quan", "talk", { place: "right" })] }), { duration: 8, cast: qtCast }) as { shots: { type: string; on: string[] }[] };
  assert.ok(!s.shots.some((sh) => sh.type === "close" && sh.on.includes("qt")));
});
