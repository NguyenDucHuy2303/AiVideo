/**
 * The scheduler: one task at a time, all day.
 *
 *   office hours (weekdays 08:00–18:00 by default): light work only, at low priority and with
 *     few threads for the image model: scripts, cast sheets, voices, scene direction, backdrops
 *   evenings, nights, weekends: renders first (as many films as there are ready), then light work
 *
 * The writer keeps `scriptsAhead` scripts waiting for review, proposing new topics when short,
 * so the user can approve several at once and the nights never run dry.
 */
import { hasApiKey, hintsFor, refreshOwnStats, refreshPopular } from "./trends.ts";
import { jobOccasion } from "./occasions.ts";
import { run, wasInterrupted } from "../utils/process.ts";
import { channelOf, checkOne, dueCheck, exportJob, needsExport, staleExport, normalise, publishOne, PUBLISH_DEFAULTS, toPublish, token, type PublishSettings, type Published, type What } from "./publish.ts";
import { dailyPick, lineOf, PICK_DEFAULTS, proposerOf, type PickSettings } from "./pick.ts";
import { isFact, isQA, proposeFacts, proposeQuestions } from "./qa.ts";
import { proposeBuilds } from "./buildshort.ts";
import { proposeLessons } from "./lesson.ts";
import { FORMATS, nextFormats } from "./formats.ts";
import { makeLong, needsLong } from "./longs.ts";
import { dueReel, lastReels, postDue } from "./facebook.ts";
import fs from "node:fs/promises";
import path from "node:path";
import { exists } from "../utils/fs.ts";
import { STUDIO_DIR, brainSettings } from "../brain/claude.ts";
import { listJobs, newJob, jobDir, type Job } from "./jobs.ts";
import { prepare, render, shorts, writeJob } from "./produce.ts";
import { prepareEnglish, renderEnglish } from "./english.ts";
import { startDrive } from "./drive.ts";
import { startFacebookSide } from "./fbside.ts";
import { prunePosted } from "./prune.ts";
import { loadJob, saveJob, setStatus } from "./jobs.ts";
import { autoApprove, dueAutoApprove, needsCheck } from "./autoreview.ts";
import { room, shortOf, type RoomSettings } from "./room.ts";
import { proposeTopics, eras } from "./topics.ts";

const STATE = path.join(STUDIO_DIR, "scheduler.json");
const LOG = path.join(STUDIO_DIR, "scheduler.log");
const SETTINGS = path.join(STUDIO_DIR, "settings.json");

export interface ScheduleSettings {
  office: { days: number[]; start: string; end: string };
  /** Scripts kept waiting for review (written ahead). */
  scriptsAhead: number;
  /** By day, renders start once the user has been away this many minutes (0: never by day). */
  idleRenderMinutes?: number;
  /** Room before heavy work (room.ts): free disk, available RAM; short of it, heavy work waits. */
  room?: RoomSettings;
  /** Threads for the image model during office hours. */
  officeThreads: number;
  /** The daily pick (pick.ts): cut-off time and content lines with their videos per day. */
  pick: PickSettings;
  /** YouTube channels (publish.ts): times, on/off. */
  publish: PublishSettings;
  /** A video not reviewed after this many hours is approved by the studio if its machine check passes (0: never). */
  review: { videoHours: number };
}
const DEFAULTS: ScheduleSettings = { office: { days: [1, 2, 3, 4, 5], start: "08:00", end: "18:00" }, scriptsAhead: 6, officeThreads: 2, pick: PICK_DEFAULTS, publish: PUBLISH_DEFAULTS, review: { videoHours: 12 } };

export async function settings(): Promise<ScheduleSettings> {
  const raw = (await exists(SETTINGS)) ? JSON.parse(await fs.readFile(SETTINGS, "utf8")) : {};
  const s = { ...DEFAULTS, ...raw, publish: normalise(raw.publish), review: { ...DEFAULTS.review, ...raw.review } };
  if (!raw.office || !raw.pick || !raw.publish || !raw.review) await fs.writeFile(SETTINGS, JSON.stringify(s, null, 2));
  return s;
}

/** A content line's videos a week (0–21; the review page). */
export async function saveLineWeek(id: string, perWeek: number): Promise<ScheduleSettings> {
  if (!Number.isFinite(perWeek) || perWeek < 0 || perWeek > 21) throw new Error("số video mỗi tuần: từ 0 đến 21");
  const s = await settings(), raw = JSON.parse(await fs.readFile(SETTINGS, "utf8"));
  const line = s.pick.lines.find((l) => l.id === id);
  if (!line) throw new Error(`không có dòng "${id}"`);
  line.perWeek = Math.round(perWeek * 2) / 2;
  raw.pick = s.pick;
  await fs.writeFile(SETTINGS, JSON.stringify(raw, null, 2));
  return s;
}

const minutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h! * 60 + m!; };

export function isOffice(at: Date, s: ScheduleSettings): boolean {
  const now = at.getHours() * 60 + at.getMinutes();
  return s.office.days.includes(at.getDay()) && now >= minutes(s.office.start) && now < minutes(s.office.end);
}

interface State { pid: number; since: string; window: "office" | "free"; task?: { slug: string; what: string; since: string }; lastTick?: string; lastError?: string; nextTopicsAt?: Record<string, string>; pickedOn?: string; trendsOn?: string }
let state: State = { pid: process.pid, since: new Date().toISOString(), window: "free" };

async function save(): Promise<void> {
  await fs.mkdir(STUDIO_DIR, { recursive: true });
  await fs.writeFile(STATE, JSON.stringify(state, null, 2));
}

export async function schedulerState(): Promise<State | undefined> {
  if (!(await exists(STATE))) return undefined;
  const s: State = JSON.parse(await fs.readFile(STATE, "utf8"));
  try { process.kill(s.pid, 0); return s; } catch { return { ...s, task: undefined, lastError: "bộ lập lịch không chạy" }; }
}

async function log(line: string): Promise<void> {
  const text = `${new Date().toLocaleString("sv")} ${line}\n`;
  process.stdout.write(text);
  await fs.appendFile(LOG, text);
}

/**
 * The user has not touched the keyboard or mouse for `minutes` (GNOME's idle monitor, over the
 * session bus): by day the computer is free for a render. Off (0) or unknown: not away.
 */
export async function userAway(minutes: number): Promise<boolean> {
  if (!(minutes > 0)) return false;
  try {
    const r = await run("gdbus", ["call", "--session", "--dest", "org.gnome.Mutter.IdleMonitor", "--object-path", "/org/gnome/Mutter/IdleMonitor/Core", "--method", "org.gnome.Mutter.IdleMonitor.GetIdletime"], { timeoutMs: 5000 });
    const ms = Number(/uint64 (\d+)/.exec(r.stdout)?.[1]);
    return Number.isFinite(ms) && ms >= minutes * 60_000;
  } catch { return false; }
}

/** Short of room for heavy work: said in the log once an hour per reason, not at every tick. */
const roomWarned = new Map<string, number>();
async function warnRoom(why: string): Promise<void> {
  const key = why.split(" ")[0]!;
  if (Date.now() - (roomWarned.get(key) ?? 0) < 3600_000) return;
  roomWarned.set(key, Date.now());
  await log(`⏸ ${why}`);
}

/** The next thing to do, by the rules above. */
async function next(jobs: Job[], office: boolean, s: ScheduleSettings): Promise<{ what: string; slug?: string; run: () => Promise<unknown> } | undefined> {
  const known = await eras();
  // Jobs waiting for Claude to come back are left alone until their time.
  // A job for a coming occasion (Christmas, Tết…) goes before the others, the soonest first.
  const soon = new Map(jobs.map((j) => [j.slug, jobOccasion(j)?.left ?? 999]));
  const first = (f: (j: Job) => boolean) => jobs.filter((j) => (!j.retryAt || new Date(j.retryAt) <= new Date()) && f(j)).sort((a, b) => soon.get(a.slug)! - soon.get(b.slug)!)[0];
  const say = (slug: string) => (l: string) => void log(`[${slug}] ${l.trim()}`);
  // Every approved "Did you know?" Short gets its long version (longs.ts: no brain, a second).
  const lonely = jobs.find((j) => needsLong(j, jobs));
  if (lonely) return { what: "long", slug: lonely.slug, run: () => makeLong(lonely.slug, say(lonely.slug)) };
  // Facebook is the studio's (facebook.ts): a Short whose time has come goes to its Page as a Reel
  // (a minute's upload, any hour), late ones one at a time per Page.
  const last = lastReels(jobs, s.pick.lines);
  for (const j of jobs) {
    if (j.status !== "done") continue;
    const files = await fs.readdir(jobDir(j.slug)).catch(() => [] as string[]);
    if (dueReel(j, files, s.publish, s.pick.lines, new Date(), last)) return { what: "facebook", slug: j.slug, run: () => postDue(j.slug, s.publish, s.pick.lines, say(j.slug)) };
  }
  // Heavy work (renders) at night, or by day while the user is away from the computer (17/11/2026).
  const ready = first((j) => j.status === "producing" && j.stage === "ready");
  const cut = first((j) => (j.status === "video" || j.status === "done") && !j.shorts);
  const enFilm = first((j) => j.status === "done" && j.english === "ready");
  const free = await room();
  const renderShort = shortOf(free, "render", s.room), prepareShort = shortOf(free, "prepare", s.room);
  if (renderShort && (ready || cut || enFilm)) await warnRoom(renderShort);
  const heavy = !renderShort && (!office || ((ready || cut || enFilm) && (await userAway(s.idleRenderMinutes ?? 15))));
  if (heavy && ready) return { what: "render", slug: ready.slug, run: () => render(ready.slug, say(ready.slug)) };
  if (heavy && cut) return { what: "shorts", slug: cut.slug, run: () => shorts(cut.slug, say(cut.slug)) };
  // The English version of an approved film: voices by day, the film at night (or while away).
  if (heavy && enFilm) return { what: "english-render", slug: enFilm.slug, run: () => english(enFilm.slug, "render", say(enFilm.slug)) };
  // Videos the user has not reviewed in time: checked by machine (one low-priority ffmpeg pass,
  // under a minute), then approved (autoreview.ts). Any hour.
  for (const j of jobs) {
    if (dueAutoApprove(j, s.review.videoHours) && (await needsCheck(j))) return { what: "auto-review", slug: j.slug, run: () => autoApprove(j.slug, s.review.videoHours, say(j.slug)) };
  }
  // Publishing (light: network and files only, any hour). First, auto uploads whose hour has
  // passed: really public, or locked private (then the channel goes back to manual).
  for (const j of jobs) {
    const p = j.published;
    if (!p) continue;
    const due: { what: What; index?: number; pub: Published }[] = [];
    for (const k of ["long", "en"] as const) if (dueCheck(p[k])) due.push({ what: k, pub: p[k]! });
    (p.shorts ?? []).forEach((x, i) => { if (x && dueCheck(x)) due.push({ what: "short", index: i, pub: x }); });
    const d = due[0];
    if (d && (await token(d.pub.channel))) return { what: `publish-check ${d.what}`, slug: j.slug, run: () => checkOne(j.slug, d.what, d.index, say(j.slug)) };
  }
  // Manual channels: lay out every approved video not yet laid out (~/youtube), and again one made
  // again since, right after its render (approved again or not: the folder holds the newest). A failure
  // waits an hour (else the same job would be picked again at every tick).
  for (const j of jobs) {
    if (!["done", "video"].includes(j.status) || j.publishHold || (j.publishRetryAt && new Date(j.publishRetryAt) > new Date())) continue;
    const files = await fs.readdir(jobDir(j.slug)).catch(() => [] as string[]);
    if (needsExport(j, files, s.publish, s.pick.lines) || (await staleExport(j, files))) return {
      what: "export", slug: j.slug,
      run: async () => {
        try { const d = await exportJob(j.slug, jobs, s.publish, s.pick.lines); if (d) say(j.slug)(`→ ${d}`); }
        catch (err) {
          const job = await loadJob(j.slug);
          job.publishError = `xuất để đăng tay: ${(err as Error).message.slice(0, 380)}`;
          job.publishRetryAt = new Date(Date.now() + 60 * 60_000).toISOString();
          await saveJob(job);
          throw err;
        }
      },
    };
  }
  // Auto channels: the next item of a finished job, if the channel is connected.
  for (const j of jobs) {
    if (j.publishRetryAt && new Date(j.publishRetryAt) > new Date()) continue;
    const files = await fs.readdir(jobDir(j.slug)).catch(() => [] as string[]);
    for (const item of toPublish(j, files)) {
      const ch = channelOf(j, item.what, s.pick.lines);
      const ex = item.what === "short" ? j.exported?.shorts?.[item.index!] : j.exported?.[item.what];
      if (ex || s.publish[ch]?.mode !== "auto" || !(await token(ch))) continue; // (laid out by hand: the user uploads it)
      return {
        what: `publish ${item.what}`, slug: j.slug,
        run: async () => {
          try { await publishOne(j.slug, item, jobs, s.publish, s.pick.lines, say(j.slug)); }
          catch (err) {
            const job = await loadJob(j.slug);
            job.publishError = (err as Error).message.slice(0, 400);
            job.publishRetryAt = new Date(Date.now() + 60 * 60_000).toISOString();
            await saveJob(job);
            throw err;
          }
        },
      };
    }
  }
  // Paused by the user: only work that needs no Claude (renders) goes on.
  if ((await brainSettings()).paused) return undefined;
  // Producing a job whose era the library lacks waits for the era builder.
  // The daily pick, once a day from the cut-off time: lines short of approved scripts get the best ones.
  const today = new Date().toLocaleDateString("sv"), now = new Date().getHours() * 60 + new Date().getMinutes();
  if (state.pickedOn !== today && now >= minutes(s.pick.at)) {
    return { what: "pick", run: async () => { try { await dailyPick(jobs, { ...s.pick, offDays: s.publish["huy-ke-chuyen"]?.offDays }, (l) => void log(l.trim())); } finally { state.pickedOn = today; } } };
  }
  const toPrepare = first((j) => (j.status === "approved" || j.status === "fix") && (!j.era || !!known[j.era]));
  if (toPrepare && prepareShort) await warnRoom(prepareShort);
  if (toPrepare && !prepareShort) return { what: "prepare", slug: toPrepare.slug, run: () => prepare(toPrepare.slug, say(toPrepare.slug)) };
  const enPrep = first((j) => j.status === "done" && !j.english && !isQA(j.kind));
  if (enPrep && !(await brainSettings()).paused) return { what: "english", slug: enPrep.slug, run: () => english(enPrep.slug, "prepare", say(enPrep.slug)) };
  const toWrite = first((j) => j.status === "writing" || j.status === "rewrite");
  if (toWrite) return { what: "write", slug: toWrite.slug, run: () => writeJob(toWrite.slug, say(toWrite.slug)) };
  // Once a day (light, needs only the API key): what children watch on YouTube, and how ours do.
  if ((await hasApiKey()) && state.trendsOn !== new Date().toLocaleDateString("sv")) {
    return { what: "trends", run: async () => { try { await refreshPopular(s.pick.lines, (l) => void log(l.trim())); await refreshOwnStats(jobs); } finally { state.trendsOn = new Date().toLocaleDateString("sv"); } } };
  }
  // Every content line keeps its scripts written ahead: running low, it finds new topics its
  // own way (stories or questions), at most once an hour per line, also after a failure.
  for (const line of s.pick.lines) {
    const mine = jobs.filter((j) => lineOf(j, s.pick.lines) === line);
    const waiting = mine.filter((j) => ["writing", "rewrite", "review"].includes(j.status)).length, ahead = line.ahead ?? s.scriptsAhead;
    const next = state.nextTopicsAt?.[line.id];
    if (waiting >= ahead || (next && new Date(next) > new Date())) continue;
    return {
      what: `topics ${line.id}`,
      run: async () => {
        try {
          const count = Math.min(5, ahead - waiting);
          // The season, what is watched, how ours do (trends.ts): hints for the proposer.
          const lang = line.kinds?.some((k) => k === "qa" || k === "fact") ? "en" : "vi";
          const hints = await hintsFor(line, lang, jobs, s.pick.lines);
          if (proposerOf(line) === "builds") {
            // "Nâng cấp liên tục" Shorts (buildshort.ts): premises from the build library.
            for (const t of await proposeBuilds(count, mine.map((j) => ({ topic: j.topic })), (l) => void log(l.trim()), hints)) {
              const job = await newJob(t.question, { kind: "build", summary: t.why });
              await fs.writeFile(path.join(jobDir(job.slug), "topic.json"), JSON.stringify(t, null, 2));
              await log(`+ ${job.slug} [nâng cấp liên tục]`);
            }
          } else if (proposerOf(line) === "lessons") {
            // Each new lesson in the format least lately used on the line (formats.ts).
            const formats = nextFormats(count, mine.map((j) => j.format), line.formats);
            for (const t of await proposeLessons(count, mine.map((j) => ({ topic: j.topic })), (l) => void log(l.trim()), hints, formats)) {
              const job = await newJob(t.question, { kind: "lesson", format: t.format, summary: t.why });
              await fs.writeFile(path.join(jobDir(job.slug), "topic.json"), JSON.stringify(t, null, 2));
              await log(`+ ${job.slug} [bài tiếng Anh: ${FORMATS[t.format].name}]`);
            }
          } else if (proposerOf(line) === "questions" || proposerOf(line) === "facts") {
            const made = await Promise.all(mine.map(async (j) => {
              const f = path.join(jobDir(j.slug), "topic.json");
              return { topic: j.topic, area: (await exists(f)) ? JSON.parse(await fs.readFile(f, "utf8")).area : undefined };
            }));
            const kind = line.kinds?.find(isQA) ?? "qa";
            const found = isFact(kind) ? await proposeFacts(count, made, (l) => void log(l.trim()), kind as "fact" | "fact-vi", hints) : await proposeQuestions(count, made, (l) => void log(l.trim()), kind as "qa" | "qa-vi", hints);
            for (const q of found) {
              const job = await newJob(q.question, { kind, summary: q.why });
              await fs.writeFile(path.join(jobDir(job.slug), "topic.json"), JSON.stringify(q, null, 2));
              await log(`+ ${job.slug} [${q.area}]`);
            }
          } else {
            for (const t of await proposeTopics(count, (l) => void log(l.trim()), { fables: proposerOf(line) === "fables", hints })) {
              const job = await newJob(t.title, { kind: t.kind, era: t.era, summary: t.summary });
              await fs.writeFile(path.join(jobDir(job.slug), "topic.json"), JSON.stringify(t, null, 2));
              await log(`+ ${job.slug} [${t.era}]`);
            }
          }
        } finally {
          state.nextTopicsAt = { ...(state.nextTopicsAt ?? {}), [line.id]: new Date(Date.now() + 60 * 60_000).toISOString() };
        }
      },
    };
  }
  return undefined;
}

/** Run forever (the studio service). */
export async function runScheduler(): Promise<never> {
  await log(`scheduler started (pid ${process.pid})`);
  // A render killed with the studio (no time to tidy up) left its job "rendering": ready again
  // once that is long past (a film renders in under an hour; one rendered by hand is left alone).
  for (const j of await listJobs()) {
    const last = j.history.at(-1);
    if (j.stage === "rendering" && last && Date.now() - new Date(last.at).getTime() > 3 * 3600_000) { j.stage = "ready"; await saveJob(j); await log(`[${j.slug}] render cut short: ready again`); }
    if (j.english === "rendering" && last && Date.now() - new Date(last.at).getTime() > 3 * 3600_000) { j.english = "ready"; await saveJob(j); await log(`[${j.slug}] English render cut short: ready again`); }
  }
  // Google Drive beside the tasks (drive.ts): uploads never hold up a render.
  startDrive((l) => void log(l));
  // Facebook beside them too (fbside.ts): the YouTube link in each Reel's first comment, the daily numbers.
  startFacebookSide(settings, (l) => void log(l));
  // Videos out on YouTube leave the disk (prune.ts, 11/12/2026): now and every 6 hours.
  const prune = async () => { try { const s = await settings(); await prunePosted(s.publish, s.pick.lines, (l) => void log(l)); } catch (err) { void log(`Dọn video đã đăng: lỗi ${(err as Error).message}`); } };
  setTimeout(prune, 2 * 60_000);
  setInterval(prune, 6 * 3600_000);
  for (;;) {
    // Stopping (SIGTERM: the children are killed, the process exits in 3 s): start nothing more,
    // or every task fails at once and the loop spins through the job list until the exit.
    if (wasInterrupted()) await new Promise(() => {});
    try {
      const s = await settings();
      const office = isOffice(new Date(), s);
      state.window = office ? "office" : "free";
      process.env.WATA_SD_THREADS = office ? String(s.officeThreads) : "";
      state.lastTick = new Date().toISOString();
      const task = await next(await listJobs(), office, s);
      if (task) {
        state.task = { slug: task.slug ?? "", what: task.what, since: new Date().toISOString() };
        await save();
        await log(`→ ${task.what}${task.slug ? ` ${task.slug}` : ""}${office ? " (giờ hành chính)" : ""}`);
        await task.run();
        state.task = undefined;
        await save();
        continue;
      }
      await save();
    } catch (err) {
      state.lastError = (err as Error).message;
      state.task = undefined;
      await save();
      await log(`✘ ${state.lastError}`);
    }
    await new Promise((r) => setTimeout(r, 30_000));
  }
}

/** One step of a job's English version; its result is kept on the job (never fails the film). */
async function english(slug: string, step: "prepare" | "render", log: (s: string) => void): Promise<void> {
  try {
    if (step === "prepare") await prepareEnglish(slug, log);
    else {
      // (marked first: a render started by hand at the same time sees it and leaves it)
      const j = await loadJob(slug); j.english = "rendering"; await saveJob(j);
      await renderEnglish(slug, log);
    }
    const job = await loadJob(slug);
    job.english = step === "prepare" ? "ready" : "done";
    await saveJob(job);
    await setStatus(job, job.status, step === "prepare" ? "bản tiếng Anh: giọng xong" : "bản tiếng Anh: xong");
  } catch (err) {
    const job = await loadJob(slug);
    // (a render cut short by a restart is ready to render again)
    job.english = wasInterrupted() && step === "render" ? "ready" : `failed: ${(err as Error).message.slice(0, 200)}`;
    await saveJob(job);
  }
}
