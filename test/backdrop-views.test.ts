import { test } from "node:test";
import assert from "node:assert/strict";
import { backdropPrompt, VIEWS, viewsOf } from "../src/animation/backdrops.ts";

test("a set the film comes back to, or a new chapter there, is seen from its next view", () => {
  const film = [["village", 1], ["village", 1], ["river", 1], ["village", 1], ["village", 2], ["village", 2], ["palace", 3], ["village", 3], ["village", 4]] as const;
  assert.deepEqual(viewsOf(film.map(([set, chapter]) => ({ set, chapter }))), [0, 0, 0, 1, 2, 2, 0, 0, 1]);
  // A set with no other views always shows its one painting.
  assert.deepEqual(viewsOf([{ set: "sky" }, { set: "village" }, { set: "sky" }]), [0, 0, 0]);
});

test("view 0 keeps the painting a set always had (the cache stays good)", () => {
  assert.equal(backdropPrompt("village", "day", undefined, undefined, 0), backdropPrompt("village", "day"));
  assert.ok(backdropPrompt("village", "day", undefined, undefined, 1).includes(VIEWS.village![0]!));
  assert.ok(backdropPrompt("field", "night", undefined, undefined, 2).includes(VIEWS.field![1]!));
});
