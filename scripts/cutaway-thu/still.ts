// @ts-nocheck: bản thử, đường dẫn tạm; viết lại khi gắn vào studio
// node still.ts <i> <t> [out]: one frame of scene i at time t (9:16, 540x960 for speed)
import fs from "node:fs";
import { still } from "/home/huynguyen/WataCreateVideo/src/animation/capture.ts";
import { loadScene } from "/home/huynguyen/WataCreateVideo/src/animation/render.ts";
const [i, t, out] = process.argv.slice(2);
const f = `/tmp/claude-1001/s/343358624688/scratchpad/dua4/anim/s${i.padStart(2, "0")}.json`;
const scene = await loadScene(f);
const W = Number(process.env.W || 540), H = Math.round(W * 16 / 9);
await still({ page: "/home/huynguyen/WataCreateVideo/src/animation/player.html", width: W, height: H, output: out || `/tmp/claude-1001/s/343358624688/scratchpad/dua4/st_${i}.png`, at: Number(t), params: { scene, width: W, height: H } });
