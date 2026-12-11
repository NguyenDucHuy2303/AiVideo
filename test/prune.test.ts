import { test } from "node:test";
import assert from "node:assert/strict";
import { prunable } from "../src/studio/prune.ts";
import { PICK_DEFAULTS } from "../src/studio/pick.ts";
import type { Job } from "../src/studio/jobs.ts";
import type { PublishSettings } from "../src/studio/publish.ts";

const lines = PICK_DEFAULTS.lines;
const S = { "huy-ke-chuyen": { name: "Huy Kể Chuyện", lang: "vi", long: ["19:30"], shorts: ["07:30"], mode: "manual", facebookPage: "1" } } as PublishSettings;
const NOW = new Date("2026-12-11T10:00:00Z");
const pub = (publishAt: string) => ({ videoId: "v", url: "https://youtu.be/v", publishAt, channel: "huy-ke-chuyen", at: "t", manual: true });
const job = (o: Partial<Job> = {}): Job => ({ slug: "ech", topic: "Ếch", kind: "ngụ ngôn", status: "done", notes: [], history: [], shorts: ["shorts/1.mp4", "shorts/2.mp4"],
  published: { long: pub("2026-12-10T12:30:00Z"), shorts: [pub("2026-12-11T00:30:00Z"), pub("2026-12-12T00:30:00Z")] }, social: { "facebook:short:0": "t" }, ...o });
const files = ["video.mp4", "shorts"];

test("a video goes once public on YouTube; a Short once its Reel is out too", () => {
  assert.deepEqual(prunable(job(), files, S, lines, NOW), ["video.mp4", "shorts/1.mp4"]); // (Short 2: public tomorrow)
  assert.deepEqual(prunable(job({ social: {} }), files, S, lines, NOW), ["video.mp4"]); // (Short 1: its Reel to come)
  assert.deepEqual(prunable(job({ published: { long: pub("2026-12-12T12:30:00Z") } }), files, S, lines, NOW), []); // (scheduled, not out yet)
  assert.deepEqual(prunable(job({ status: "video" }), files, S, lines, NOW), []);
  assert.deepEqual(prunable(job({ pruned: { "video.mp4": "t" } }), files, S, lines, NOW), ["shorts/1.mp4"]);
});
