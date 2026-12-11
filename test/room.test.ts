import assert from "node:assert/strict";
import { test } from "node:test";
import { room, shortOf } from "../src/studio/room.ts";
import { TO_BT709 } from "../src/config.ts";

test("heavy work waits when the disk is nearly full, whatever the RAM", () => {
  assert.match(shortOf({ diskGB: 9.4, ramGB: 12 }, "render")!, /ổ đĩa còn 9\.4 GB/);
  assert.match(shortOf({ diskGB: 14.9, ramGB: 12 }, "prepare")!, /cần ≥ 15 GB/);
  assert.equal(shortOf({ diskGB: 40, ramGB: 12 }, "render"), undefined);
  assert.equal(shortOf({ diskGB: 9, ramGB: 12 }, "render", { minFreeGB: 5 }), undefined);
});

test("a render needs less free RAM than a FLUX painting", () => {
  const r = { diskGB: 60, ramGB: 4.2 };
  assert.equal(shortOf(r, "render"), undefined);
  assert.match(shortOf(r, "prepare")!, /vẽ tranh nền/);
  assert.match(shortOf({ diskGB: 60, ramGB: 1.2 }, "render")!, /RAM trống 1\.2 GB/);
});

test("room reads the real disk and memory", async () => {
  const r = await room();
  assert.ok(r.diskGB > 0 && r.ramGB > 0);
});

test("finished films are turned to BT.709 and tagged so", () => {
  assert.match(TO_BT709, /colorspace=space=bt709:trc=bt709:primaries=bt709:range=tv/);
  assert.match(TO_BT709, /ispace=bt470bg/);
});
