import { test } from "node:test";
import assert from "node:assert/strict";
import { BOARD_SPOTS, boardSpots, walkOver } from "../src/studio/qaproduce.ts";

const m = (d: string) => ({ do: d, face: "happy" });

test("before the board: two rows, whoever shows the board nearest to it", () => {
  const plain = boardSpots({ huy: m("point"), hung: m("talk"), boi: m("talk"), beo: m("worry") });
  assert.deepEqual(plain.huy, BOARD_SPOTS.near);
  assert.equal(plain.boi.y, plain.beo.y);
  assert.ok(plain.boi.y > plain.huy.y, "the children stand in front (lower)");
  const hung = boardSpots({ huy: m("talk"), hung: m("give"), boi: m("talk"), beo: m("cheer") });
  assert.deepEqual(hung.hung, BOARD_SPOTS.near);
  assert.deepEqual(hung.beo, BOARD_SPOTS.kidNear);
  // (Huy pointing keeps his place even when Hùng points too)
  assert.deepEqual(boardSpots({ huy: m("point"), hung: m("point"), boi: m("talk"), beo: m("talk") }).huy, BOARD_SPOTS.near);
});

test("someone in another place walks over first, then turns to the board", () => {
  const moves = [{ actor: "hung", at: 0, do: "talk" }, { actor: "hung", at: 1.4, do: "point" }];
  const w = walkOver("hung", BOARD_SPOTS.far, BOARD_SPOTS.near, moves, 6);
  assert.deepEqual(w.start, BOARD_SPOTS.far);
  assert.equal(w.actions[0]!.do, "walk");
  assert.deepEqual(w.actions[0]!.move, { to: 0 });
  const dur = w.actions[0]!.dur as number;
  assert.ok(dur >= 0.6 && dur <= 1.3);
  assert.equal(w.actions[1]!.at, dur);
  assert.deepEqual(w.actions[1]!.set, { facing: 1 });
  assert.equal(w.actions[2]!.at, 1.4);
  // Same place, a short scene or no scene before: no walk.
  assert.equal(walkOver("hung", BOARD_SPOTS.near, BOARD_SPOTS.near, moves, 6).actions, moves);
  assert.equal(walkOver("hung", BOARD_SPOTS.far, BOARD_SPOTS.near, moves, 2).actions, moves);
  assert.equal(walkOver("hung", undefined, BOARD_SPOTS.near, moves, 6).start, BOARD_SPOTS.near);
});
