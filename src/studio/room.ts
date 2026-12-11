/**
 * Room on the computer before heavy work (audit 10/12/2026): a render writes ~1.5 GB, a FLUX
 * painting holds ~4.8 GB of RAM, and the disk was down to 35 GB with swap full. Short of room,
 * the scheduler leaves heavy work for later (light work goes on): the job waits, it does not fail.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { ROOT } from "../config.ts";

export interface RoomSettings {
  /** Free disk (GB) under projects/ before a render or a preparation. */
  minFreeGB?: number;
  /** Available RAM (GB) before a render (3 × Chrome + ffmpeg). */
  renderRamGB?: number;
  /** Available RAM (GB) before a preparation (FLUX paints in it: ~4.8 GB). */
  paintRamGB?: number;
}

// (a render runs 3 clips at once since 11/12/2026: 2.8 GB measured)
export const ROOM_DEFAULTS: Required<RoomSettings> = { minFreeGB: 15, renderRamGB: 3.5, paintRamGB: 5 };

export interface Room { diskGB: number; ramGB: number }

/** Free disk under projects/ and available RAM (MemAvailable), in GB. */
export async function room(dir = path.join(ROOT, "projects")): Promise<Room> {
  const st = await fs.statfs(dir);
  const diskGB = (st.bavail * st.bsize) / 1024 ** 3;
  let ramGB = Infinity;
  try {
    const kb = Number(/MemAvailable:\s+(\d+)/.exec(await fs.readFile("/proc/meminfo", "utf8"))?.[1]);
    if (Number.isFinite(kb)) ramGB = kb / 1024 ** 2;
  } catch {}
  return { diskGB, ramGB };
}

/** Why `what` must wait (in Vietnamese, for the log), or undefined when there is room. */
export function shortOf(r: Room, what: "render" | "prepare", s: RoomSettings = {}): string | undefined {
  const c = { ...ROOM_DEFAULTS, ...s };
  if (r.diskGB < c.minFreeGB) return `ổ đĩa còn ${r.diskGB.toFixed(1)} GB (cần ≥ ${c.minFreeGB} GB): hoãn việc nặng, hãy dọn bớt`;
  const ram = what === "render" ? c.renderRamGB : c.paintRamGB;
  if (r.ramGB < ram) return `RAM trống ${r.ramGB.toFixed(1)} GB (cần ≥ ${ram} GB cho ${what === "render" ? "render" : "vẽ tranh nền"}): chờ`;
  return undefined;
}
