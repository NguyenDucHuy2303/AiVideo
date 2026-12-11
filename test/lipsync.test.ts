import { test } from "node:test";
import assert from "node:assert/strict";
import { mouthsIn } from "../src/animation/story.ts";

test("lip sync: the mouth shapes of a line, timed from its start", () => {
  const cues: [number, string][] = [[0, "m"], [1.0, "a"], [1.3, "o"], [1.8, "m"], [2.5, "e"]];
  // (the shape already open when the line starts counts from 0)
  assert.deepEqual(mouthsIn(cues, 1.1, 2.0), [[0, "a"], [0.2, "o"], [0.7, "m"]]);
  assert.deepEqual(mouthsIn(cues, 3, 4), [[0, "e"]]);
  assert.deepEqual(mouthsIn([], 0, 1), []);
});
