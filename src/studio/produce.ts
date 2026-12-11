/**
 * A job from topic to video, in the steps the scheduler runs:
 *
 *   writeJob   (light)  script → cast → costume sheet → review
 *   prepare    (light)  approved → project folder, voices, scene direction, backdrops → ready
 *   render     (heavy)  ready → the film, thumbnail → video (the user's review)
 *
 * A note on the video ("fix") re-directs the scenes with the note and renders again; only the
 * scenes that changed are drawn again.
 */
import { isFact, isQA, profileOf, writeFact, writeQA } from "./qa.ts";
import { writeLesson } from "./lesson.ts";
import { buildEpisode, writeLessonEpisode } from "./episode.ts";
import { formatOf } from "./formats.ts";
import { writeStoryCopy } from "./copy.ts";
import { freshCast, prepareQA, renderQA } from "./qaproduce.ts";
import fs from "node:fs/promises";
import path from "node:path";
import { ROOT } from "../config.ts";
import { exists } from "../utils/fs.ts";
import { run, wasInterrupted } from "../utils/process.ts";
import { BrainPaused, BrainUnavailable, claudeProvider } from "../brain/claude.ts";
import { animate } from "../animation/compile/animate.ts";
import { withBackdrop } from "../animation/backdrops.ts";
import { loadScene } from "../animation/render.ts";
import { renderStory } from "../animation/story.ts";
import { inspectFilm } from "../animation/inspect.ts";
import { costumeSheet, designCast, type Designed } from "./design.ts";
import { jobDir, loadJob, saveJob, setStatus, type Job, type JobStatus } from "./jobs.ts";
import { writeScript, type Plan } from "./write.ts";
import { linkShorts, makeShorts, SHORTS_PER_LONG } from "./shorts.ts";
import { buildEra, loadEras } from "./era.ts";
import { artOf, syncArt } from "./art.ts";
import { isBuild, prepareBuild, renderBuild, writeBuild } from "./buildshort.ts";

export const projectOf = (slug: string) => path.join(ROOT, "projects", slug);

async function fail(slug: string, err: unknown, back?: JobStatus): Promise<Job> {
  const job = await loadJob(slug);
  // A render cut short is ready to render again (not "rendering" for ever).
  if (job.stage === "rendering") { job.stage = "ready"; await saveJob(job); }
  // The studio is stopping: leave the job as it was; the next start picks it up again.
  if (wasInterrupted()) return back && job.status !== back ? setStatus(job, back, "dừng giữa chừng, sẽ làm tiếp") : job;
  // Paused by the user: the job waits where it was, it has not failed.
  if (err instanceof BrainPaused) return back && job.status !== back ? setStatus(job, back, "chờ: Claude tạm dừng") : job;
  // Claude unavailable for now: wait half an hour, then the scheduler tries again.
  if (err instanceof BrainUnavailable) {
    job.retryAt = new Date(Date.now() + 30 * 60_000).toISOString();
    await saveJob(job);
    return setStatus(job, back ?? job.status, `chờ thử lại: ${(err as Error).message.slice(0, 160)}`);
  }
  job.error = (err as Error).message;
  return setStatus(job, "failed", job.error.slice(0, 300));
}

/** Script, cast and costume sheet, then the job waits for the user. */
export async function writeJob(slug: string, log: (s: string) => void = console.log): Promise<Job> {
  try {
    let job = await loadJob(slug);
    const dir = jobDir(slug);
    // A script already written (an interrupted run) is not written again.
    // (an English lesson whose format was changed is written again in the new one)
    const resume = job.status === "writing" && (await exists(path.join(dir, "plan.json")))
      && (job.kind !== "lesson" || formatOf(JSON.parse(await fs.readFile(path.join(dir, "plan.json"), "utf8")).format).id === formatOf(job.format).id);
    // A "nâng cấp liên tục" Short (buildshort.ts): its own writer, no era or costumes.
    if (isBuild(job.kind)) {
      const problems = job.status === "writing" && (await exists(path.join(dir, "build.json"))) ? [] : await writeBuild(slug, log);
      return setStatus(await loadJob(slug), "review", problems.length ? `${problems.length} vấn đề còn lại: ${problems.slice(0, 3).join(" ")}` : undefined);
    }
    // An English lesson (16/11/2026): an episode, a story of its own (episode.ts), not a board lesson.
    if (job.kind === "lesson") {
      const written = job.status === "writing" && (await exists(path.join(dir, "episode.json"))) && (await exists(path.join(dir, "plan.json")));
      const problems = written ? [] : await writeLessonEpisode(slug, log);
      return setStatus(await loadJob(slug), "review", problems.length ? `${problems.length} vấn đề còn lại: ${problems.slice(0, 3).join(" ")}` : undefined);
    }
    // A question for the English question channel (qa.ts): its own writer, no era or costumes.
    if (isQA(job.kind)) {
      const problems = resume ? [] : await (job.kind === "lesson" ? writeLesson : isFact(job.kind) ? writeFact : writeQA)(slug, log);
      return setStatus(await loadJob(slug), "review", problems.length ? `${problems.length} vấn đề còn lại: ${problems.slice(0, 3).join(" ")}` : undefined);
    }
    const problems = resume ? [] : await writeScript(slug, log);
    // An era the library lacks is researched and built before the cast is designed in it.
    if (job.era && !(await loadEras())[job.era]) {
      const topicFile = path.join(dir, "topic.json");
      const topic = (await exists(topicFile)) ? JSON.parse(await fs.readFile(topicFile, "utf8")) : {};
      log(`  new era: ${job.era}`);
      await buildEra(job.era, { eraName: topic.eraName, topic: job.topic, job: `era-${job.era}` }, log); // its own budget, once per era
    }
    log(`  cast and costume sheet`);
    await designCast(slug, log);
    await costumeSheet(slug);
    job = await loadJob(slug);
    return setStatus(job, "review", problems.length ? `${problems.length} vấn đề còn lại: ${problems.slice(0, 3).join(" ")}` : undefined);
  } catch (err) {
    return fail(slug, err);
  }
}

/**
 * Everything but the film, into a project folder: the cartoon tools' project (script lines
 * as scenes, voices, speakers), the voice build, scene direction by the brain with the
 * approved cast, and the backdrops. `scenes` keeps only the first n (a test run).
 */
async function buildProject(job: Job, proj: string, opts: { scenes?: number; notes?: string[]; redirect?: boolean; revoice?: boolean }, log: (s: string) => void): Promise<void> {
  const dir = jobDir(job.slug), anim = path.join(proj, "anim");
  const plan: Plan = JSON.parse(await fs.readFile(path.join(dir, "plan.json"), "utf8"));
  const cast: Designed[] = JSON.parse(await fs.readFile(path.join(dir, "cast.json"), "utf8"));
  await fs.mkdir(anim, { recursive: true });
  const script = await fs.readFile(path.join(dir, "script.txt"), "utf8");
  const lines = script.trim().split("\n").slice(1, opts.scenes ? opts.scenes + 1 : undefined);
  await fs.writeFile(path.join(proj, "script.txt"), [plan.title, ...lines].join("\n") + "\n");
  await fs.writeFile(path.join(proj, "storyboard.json"), JSON.stringify({
    title: plan.title, kind: "story",
    scenes: lines.map((narration) => ({ narration, chapter: plan.title.slice(0, 80), onScreen: {}, visual: { description: "ancient Vietnam", mood: "calm" }, camera: "ken_burns", transition: "cut" })),
  }, null, 2));
  const speakers: Record<string, string[]> = {};
  for (const c of cast) for (const name of c.speaks) (speakers[name] ??= []).push(c.id);
  const project = JSON.parse(await fs.readFile(path.join(dir, "project.json"), "utf8"));
  const subtitle = { "lịch sử": "Lịch sử Việt Nam", "truyền thuyết": "Truyền thuyết Việt Nam", "ngụ ngôn": "Truyện ngụ ngôn Việt Nam" }[job.kind ?? ""] ?? "Truyện cổ tích Việt Nam";
  const art = artOf(job);
  await fs.writeFile(path.join(proj, "project.json"), JSON.stringify({ ...project, speakers, thumbnail: { title: plan.title.replace(/\s*[–-]\s*/g, " "), subtitle }, style: art.style, brand: { intro: art.intro, outro: art.outro } }, null, 2));
  // Voices (the timing of everything else).
  if (opts.revoice !== false || !(await exists(path.join(proj, "timeline.json")))) {
    log("  voices");
    await run(process.execPath, [path.join(ROOT, "src", "cli.ts"), "build", path.join(proj, "storyboard.json"), "--voice-only"], { cwd: ROOT, timeoutMs: 60 * 60_000 });
  }
  // Scene direction by the brain, with the approved cast; a video note goes to the director.
  await fs.writeFile(path.join(anim, "cast.auto.json"), JSON.stringify(cast.map(({ speaks: _s, role: _r, ...c }) => c), null, 2));
  if (opts.redirect) for (const f of await fs.readdir(anim)) if (/^s\d.*\.json$|^plans\.auto\.json$/.test(f)) await fs.rm(path.join(anim, f));
  log("  scene direction");
  await animate(proj, { provider: claudeProvider(job.slug, "produce", "sonnet", log, opts.notes ?? []), log: (l) => log(`  ${l.trim()}`) });
  // Backdrops painted now (light hours: few threads), so the night only renders.
  log("  backdrops");
  for (const f of (await fs.readdir(anim)).filter((f) => /^s\d.*\.json$/.test(f)).sort()) await withBackdrop(await loadScene(path.join(anim, f)));
}

/** Approved (or sent back with a note on the video): everything but the film itself. */
export async function prepare(slug: string, log: (s: string) => void = console.log): Promise<Job> {
  let from: JobStatus | undefined;
  try {
    let job = await loadJob(slug);
    const fixing = job.status === "fix";
    from = job.status;
    job = await setStatus(job, "producing", fixing ? "sửa theo góp ý" : "chuẩn bị");
    // A question (Ask Huy): its own voices, direction and paintings (qaproduce.ts).
    // An English lesson's episode: voices (its English heard back), staging, paintings (episode.ts).
    if (isBuild(job.kind)) await prepareBuild(slug, log);
    else if (job.kind === "lesson") await buildEpisode(projectOf(slug), JSON.parse(await fs.readFile(path.join(jobDir(slug), "episode.json"), "utf8")), log);
    else if (isQA(job.kind)) await prepareQA(slug, log);
    else {
      await buildProject(job, projectOf(slug), { notes: job.notes.filter((n) => n.on === "video").map((n) => n.text), redirect: fixing, revoice: !fixing }, log);
      // The YouTube words for viewers (copy.ts, ~8k tokens): a failure only leaves the plainer ones.
      await writeStoryCopy(slug, log).catch((err) => log(`  mô tả YouTube: chưa viết được (${(err as Error).message.slice(0, 120)})`));
    }
    job = await loadJob(slug);
    job.stage = "ready";
    await saveJob(job);
    return setStatus(job, "producing", "sẵn sàng render");
  } catch (err) {
    return fail(slug, err, from);
  }
}

/**
 * A test of the whole production on the first scenes of a job, in projects/<slug>-thu: the
 * job's own status is not touched (it can still be waiting for review). Returns the film.
 */
export async function testRun(slug: string, scenes: number, log: (s: string) => void = console.log): Promise<string> {
  const proj = path.join(ROOT, "projects", `${slug}-thu`);
  await buildProject(await loadJob(slug), proj, { scenes }, log);
  log("  render");
  return renderStory(proj, { onLog: log });
}

/** Shorts from the finished film (heavy: nights and weekends); the job's status stays. */
export async function shorts(slug: string, log: (s: string) => void = console.log): Promise<Job> {
  try {
    const job0 = await loadJob(slug);
    const planned = isQA(job0.kind) ? (JSON.parse(await fs.readFile(path.join(jobDir(slug), "plan.json"), "utf8")).shorts as number[] | undefined) : undefined;
    const files = await makeShorts(projectOf(slug), SHORTS_PER_LONG, log, planned);
    const job = await loadJob(slug);
    job.shorts = await linkShorts(files, jobDir(slug));
    await saveJob(job);
    return setStatus(job, job.status, `${files.length} shorts`);
  } catch (err) {
    // A failed short must not fail the film: note it and move on.
    const job = await loadJob(slug);
    job.shorts = [];
    await saveJob(job);
    return setStatus(job, job.status, `shorts lỗi: ${(err as Error).message.slice(0, 200)}`);
  }
}

/** The film (heavy: nights and weekends). */
export async function render(slug: string, log: (s: string) => void = console.log): Promise<Job> {
  try {
    let job = await loadJob(slug);
    // (marked as rendering: the scheduler takes "ready" jobs, so a render started by hand is not started twice)
    job.stage = "rendering";
    job = await setStatus(job, "producing", "đang render");
    // (Huy, Hùng, Bối and Beo as they look today, also in a film prepared before a change)
    if (await freshCast(projectOf(slug))) log("  nhân vật: bộ mới nhất");
    let out: string;
    if (isBuild(job.kind)) {
      // a Short of its own (buildshort.ts): its video linked in the job, no thumbnail, nothing to cut
      await renderBuild(slug, log);
      job = await loadJob(slug);
      delete job.stage; job.shorts = [];
      await saveJob(job);
      return setStatus(job, "video");
    }
    if (job.kind === "lesson") out = await renderStory(projectOf(slug), { onLog: log });
    else if (isQA(job.kind)) out = await renderQA(slug, log);
    else {
      await syncArt(job, projectOf(slug)); // a style or intro changed on the review page since
      out = await renderStory(projectOf(slug), { onLog: log });
    }
    const dir = jobDir(slug);
    for (const [from, to] of [[out, "video.mp4"], ...[1, 2, 3].map((k) => [out.replace(/\.mp4$/, `_thumbnail${k > 1 ? `-${k}` : ""}.jpg`), `thumbnail${k > 1 ? `-${k}` : ""}.jpg`] as const)] as const) {
      // A film without the channel's brand has no thumbnail (and none left from before).
      const target = path.join(dir, to);
      await fs.rm(target, { force: true });
      if (!(await exists(from))) continue;
      await fs.link(from, target).catch(() => fs.copyFile(from, target));
    }
    // The naturalness check (inspect.ts: half a minute, no tokens), shown on the review page.
    let inspect: Job["inspect"];
    try {
      const qa = isQA((await loadJob(slug)).kind), kind = (await loadJob(slug)).kind;
      const r = await inspectFilm(projectOf(slug), { lang: qa && profileOf(kind).lang === "en" ? "en" : undefined, vertical: isFact(kind) });
      inspect = { at: new Date().toISOString(), perMinute: r.perMinute, byKind: r.byKind as NonNullable<Job["inspect"]>["byKind"] };
      log(`  soi tự nhiên: ${r.perMinute} lỗi/phút`);
    } catch (err) { log(`  soi tự nhiên: không chạy được (${(err as Error).message.slice(0, 120)})`); }
    job = await loadJob(slug);
    if (inspect) job.inspect = inspect;
    delete job.stage;
    delete job.shorts; // the film changed: its shorts are cut again
    if (isFact(job.kind)) job.shorts = []; // a Short itself: nothing to cut from it
    await saveJob(job);
    return setStatus(job, "video");
  } catch (err) {
    return fail(slug, err);
  }
}
