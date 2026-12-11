/**
 * Videos out on YouTube leave the disk (the user's ask, 11/12/2026: "video đã đăng cần xóa đi cho
 * nhẹ máy"). A video goes once it is public on YouTube (its time passed) and, a Short, once its
 * Reel is on the channel's Facebook Page (facebook.ts needs the file till then). Every link to the
 * same file goes with it (the job's, the topic folder's in ~/youtube, the project's out/), so the
 * space really comes back; and a film out on YouTube in full (its English version too) loses its
 * render caches (projects/<slug>/build, gen: it is never made again, jobs.ts onYouTube). Covers,
 * the words to post, job.json stay. No brain, no tokens.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { ROOT } from "../config.ts";
import { jobDir, listJobs, loadJob, saveJob, type Job } from "./jobs.ts";
import { allItems, channelOf, EXPORT_DIR, socialKey, type PublishSettings, type Published } from "./publish.ts";
import type { Line } from "./pick.ts";

const PROJECTS = path.join(ROOT, "projects");
const isOut = (p: Published | undefined, now: Date): p is Published => !!p && new Date(p.publishAt) <= now;

/** The job's video files (relative to its folder) that may go now. */
export function prunable(job: Job, files: string[], settings: PublishSettings, lines: Line[], now = new Date()): string[] {
  if (job.status !== "done") return [];
  const out: string[] = [];
  for (const item of allItems(job, files)) {
    if (job.pruned?.[item.file]) continue;
    const pub = item.what === "short" ? job.published?.shorts?.[item.index!] ?? undefined : job.published?.[item.what];
    if (!isOut(pub, now)) continue;
    if (item.what === "short" && settings[channelOf(job, "short", lines)]?.facebookPage && !job.social?.[socialKey("facebook", "short", item.index)]) continue;
    out.push(item.file);
  }
  return out;
}

/** Every video file under the folders that hold links to the jobs' files: by device and inode. */
async function linksByInode(): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  const walk = async (dir: string, depth: number): Promise<void> => {
    for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(dir, e.name);
      if (e.isDirectory() && depth > 0) await walk(p, depth - 1);
      else if (e.isFile() && e.name.endsWith(".mp4")) {
        const st = await fs.stat(p).catch(() => undefined);
        if (st) { const k = `${st.dev}:${st.ino}`; map.set(k, [...(map.get(k) ?? []), p]); }
      }
    }
  };
  await walk(EXPORT_DIR(), 1);
  for (const d of await fs.readdir(PROJECTS).catch(() => [] as string[])) await walk(path.join(PROJECTS, d, "out"), 0);
  return map;
}

async function sizeOf(p: string): Promise<number> {
  const st = await fs.lstat(p).catch(() => undefined);
  if (!st) return 0;
  if (!st.isDirectory()) return st.size;
  let n = 0;
  for (const e of await fs.readdir(p)) n += await sizeOf(path.join(p, e));
  return n;
}

/** Remove what may go; returns the bytes freed. */
export async function prunePosted(settings: PublishSettings, lines: Line[], log: (s: string) => void = () => {}, now = new Date()): Promise<number> {
  let links: Map<string, string[]> | undefined, freed = 0;
  for (const j of await listJobs()) {
    if (j.status !== "done") continue;
    const dir = jobDir(j.slug), files = await fs.readdir(dir).catch(() => [] as string[]);
    const gone = prunable(j, files, settings, lines, now);
    const removed: string[] = [];
    for (const f of gone) {
      const file = path.join(dir, f), st = await fs.stat(file).catch(() => undefined);
      if (!st) { removed.push(f); continue; }
      links ??= await linksByInode();
      for (const p of [file, ...(links.get(`${st.dev}:${st.ino}`) ?? [])]) await fs.rm(p, { force: true });
      freed += st.size;
      removed.push(f);
    }
    // (a film out in full: its render caches, and the older cuts left in out/)
    const caches: string[] = [];
    if (isOut(j.published?.long, now)) caches.push(path.join(PROJECTS, j.slug));
    if (isOut(j.published?.en, now)) caches.push(path.join(PROJECTS, `${j.slug}-en`));
    for (const proj of caches) {
      for (const sub of ["build", "gen"]) { const p = path.join(proj, sub); const n = await sizeOf(p); if (n) { await fs.rm(p, { recursive: true, force: true }); freed += n; } }
      for (const f of (await fs.readdir(path.join(proj, "out")).catch(() => [] as string[])).filter((f) => f.endsWith(".mp4"))) {
        const p = path.join(proj, "out", f), st = await fs.stat(p).catch(() => undefined);
        // (a cut still linked from the job, a Short whose Reel is to come, stays)
        if (st && st.nlink === 1) { await fs.rm(p, { force: true }); freed += st.size; }
      }
    }
    if (removed.length) {
      const job = await loadJob(j.slug);
      job.pruned ??= {};
      for (const f of removed) job.pruned[f] = now.toISOString();
      await saveJob(job);
      log(`[${j.slug}] đã lên YouTube: xóa ${removed.join(", ")}`);
    }
  }
  if (freed > 0) log(`Dọn video đã đăng: trả lại ${(freed / 2 ** 30).toFixed(1)} GB`);
  return freed;
}
