/**
 * The "nâng cấp liên tục" Shorts (job kind "build", Huy Kể Chuyện, 7 a week from 11/12/2026):
 * a 40–50 second vertical cartoon, the ground cut open, where Bối (and Beo, who messes up)
 * build one upgrade after another by hand against a threat that keeps getting smarter.
 *
 *   proposeBuilds  premises for the next ones (brain, ~3k tokens a batch)
 *   writeBuild     the script, as lines with their beats (brain, ~6–9k tokens; checked by
 *                  checkScript in buildstage.ts, sent back once with the problems)
 *   prepareBuild   the narrator's voice (VieNeu "Adam bựa"), when each word is said (Whisper),
 *                  the scenes (buildstage.ts): no tokens
 *   renderBuild    the scenes (3 Chromes at once), music ducked under the voice, synthesized and
 *                  recorded sounds (assets/sfx), big word-timed captions, -14 LUFS
 */
import fs from "node:fs/promises";
import path from "node:path";
import { think } from "../brain/claude.ts";
import { ROOT, FFMPEG, FONTS_DIR, TO_BT709, AUDIO_SAMPLE_RATE } from "../config.ts";
import { run } from "../utils/process.ts";
import { exists } from "../utils/fs.ts";
import { say } from "../commands/tts.ts";
import { probe } from "../utils/probe.ts";
import { renderScene } from "../animation/render.ts";
import { renderSoundtrack } from "../audio/soundtrack.ts";
import { loudTo } from "../animation/story.ts";
import { BUILDS, ENDINGS, GAGS, THREATS, TREASURES, VILLAINS, catalogue } from "./buildlib.ts";
import { checkScript, spoken, stage, type BuildScript, type Staged, type Words } from "./buildstage.ts";
import { jobDir, loadJob, saveJob } from "./jobs.ts";
import { LOOKS } from "./qaproduce.ts";

export const isBuild = (kind?: string) => kind === "build";
export const buildProject = (slug: string) => path.join(ROOT, "projects", slug);
const SFX_DIR = path.join(ROOT, "assets", "sfx");
const VOICE = { engine: "vieneu" as const, voice: "Adam bựa", speed: 1.12 };

const SYSTEM = [
  "Bạn viết kịch bản cho loạt Shorts hoạt hình \"Nâng cấp liên tục\" của kênh YouTube Huy Kể Chuyện (trẻ 4–10 tuổi và bố mẹ, tiếng Việt).",
  "Hình: mặt đất bổ đôi (thấy cả trên mặt đất và dưới lòng đất). Bé Bối (8 tuổi, gái) tự tay dựng từng nâng cấp bằng vồ gỗ, xẻng, xô nước; em trai Beo (5 tuổi) phụ và hay bị vạ lây cho vui.",
  "Một người dẫn chuyện giọng hài, nói với người xem là \"bạn\" (\"Bạn cắm rào tre!\"), như thể người xem đang tự xây.",
].join(" ");

const LINE_SCHEMA = {
  type: "object",
  properties: {
    say: { type: "string" },
    beat: { enum: ["hook", "threat", "build", "end"] },
    threat: { enum: ["", ...THREATS] },
    build: { enum: ["", ...Object.keys(BUILDS)] },
    beo: { enum: ["", ...GAGS] },
    time: { enum: ["day", "dusk", "night", "storm"] },
  },
  required: ["say", "beat", "threat", "build", "beo", "time"],
};
const SCRIPT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    treasure: { enum: Object.keys(TREASURES) },
    villain: { enum: ["", ...Object.keys(VILLAINS)] },
    ending: { enum: [...ENDINGS] },
    lines: { type: "array", items: LINE_SCHEMA },
  },
  required: ["title", "description", "treasure", "villain", "ending", "lines"],
};

type Raw = { title: string; description: string; treasure: string; villain: string; ending: string; lines: { say: string; beat: string; threat: string; build: string; beo: string; time: string }[] };
const toScript = (r: Raw): BuildScript => ({
  title: r.title, treasure: r.treasure, ...(r.villain ? { villain: r.villain } : {}), ending: r.ending as BuildScript["ending"],
  lines: r.lines.map((l) => ({ say: l.say.trim(), beat: l.beat as never, ...(l.threat ? { threat: l.threat as never } : {}), ...(l.build ? { build: l.build } : {}), ...(l.beo ? { beo: l.beo as never } : {}), ...(l.time && l.time !== "day" ? { time: l.time as never } : {}) })),
});

const RULES = [
  "Khuôn (theo clip mẫu 8 triệu lượt xem): một MỐI NGUY THẬT, có cái để mất (mai là phiên chợ Tết, cả nhà trông vào vụ này; bão sắp vào…), nói ngay câu 2. Mỗi câu là một nguy mới khôn hơn và một nâng cấp mới trả lời đúng nguy đó. Kết bất ngờ, dễ thương.",
  "9–11 câu, mỗi câu tối đa 14 chữ, nói nhanh, vui. Tổng 40–50 giây.",
  "Câu 1 (beat hook): khoe thành quả cuối (\"Pháo đài chống chuột này… được xây thế nào?\").",
  "Câu 2 (beat threat, threat arrive): kẻ phá xuất hiện, nêu cái để mất.",
  "Câu build: \"<nguy mới>? Bạn <làm gì> *<tên thứ dựng>*!\" Đúng một dấu ? trước phần dựng; tên thứ dựng đặt trong *…* ở cuối câu (từ khóa tô vàng, lúc đó nhát vồ cuối rơi xuống).",
  "Câu cuối (beat end): kết bất ngờ (ending stall: kẻ phá đành xếp hàng mua; friends: làm lành; party: cả nhà ăn mừng; sleep: ngủ ngon dưới trời sao).",
  "Ngắt phụ đề bằng \" / \" sau mỗi 2–4 chữ, không cắt giữa từ ghép (\"đánh hơi\", \"ruộng dưa\").",
  "build: chỉ chọn trong danh sách, mỗi thứ một lần, chỉ một thứ trùm lên chỗ cần bảo vệ (canopy, shade_house, rain_roof), đúng thứ chặn được threat của câu đó (xem cột chặn). threat: chỉ chọn thứ villain làm được, hoặc thời tiết. Có thể trộn: kẻ phá + một câu thời tiết.",
  "beo: trò vạ lây của Beo trong câu (dirt khi đào, soaked khi có nước, startle, fall, dizzy, cheer, copy, sleep ban đêm, hide); để trống thì máy tự chọn. time: night cho câu ban đêm, storm cho bão.",
  "Không bạo lực thật, không ai bị thương; kẻ phá chỉ bị bật ra, trượt xuống, ướt, sợ chạy. Từ ngữ thuần Việt, hợp trẻ nhỏ.",
  "title: tên Short ngắn, gây tò mò (dưới 60 ký tự). description: 1–2 câu cho bố mẹ.",
];

/** Premises for the next Shorts (~3k tokens a batch). */
export async function proposeBuilds(count: number, made: { topic: string }[], log?: (s: string) => void, hints: string[] = []): Promise<{ question: string; why: string }[]> {
  const { data } = await think<{ ideas: { title: string; why: string }[] }>({
    job: "topics-build", step: "propose-builds", model: "sonnet", system: SYSTEM,
    schema: { type: "object", properties: { ideas: { type: "array", items: { type: "object", properties: { title: { type: "string" }, why: { type: "string" } }, required: ["title", "why"] } } }, required: ["ideas"] },
    prompt: [
      `Đề xuất ${count} ý cho các Short tiếp theo. title: tên Short (\"Pháo đài chống chuột\", \"Nhà sàn chống lũ\"…). why: cái để mất và mối nguy leo thang ra sao, một câu.`,
      "- Mỗi ý phải dựng được bằng danh sách dưới đây; trộn các thứ cần bảo vệ, kẻ phá, thời tiết; không trùng các ý đã có.",
      ...made.map((m) => `  - đã có: ${m.topic}`),
      ...(hints.length ? ["- Hợp mùa, hợp dịp (khi hợp):", ...hints.map((h) => `  - ${h}`)] : []),
      "", catalogue(),
    ].join("\n"),
  }, log);
  const seen = new Set(made.map((m) => m.topic.toLowerCase().trim()));
  return data.ideas.filter((i) => !seen.has(i.title.toLowerCase().trim())).slice(0, count).map((i) => ({ question: i.title, why: i.why }));
}

/** The script (build.json, script.txt, plan.json): problems the checker still finds, if any. */
export async function writeBuild(slug: string, log: (s: string) => void = console.log): Promise<string[]> {
  const job = await loadJob(slug), dir = jobDir(slug);
  const notes = job.notes.filter((n) => n.on === "script").map((n) => n.text);
  const ask = { job: slug, system: SYSTEM, schema: SCRIPT_SCHEMA, model: "sonnet" as const };
  const prompt = [
    `Viết kịch bản Short \"${job.topic}\"${job.summary ? ` (${job.summary})` : ""}.`, "", ...RULES.map((r) => `- ${r}`),
    ...(notes.length ? ["", "Góp ý của người duyệt:", ...notes.map((n) => `- ${n}`)] : []),
    "", "Kịch bản mẫu (Pháo đài chống chuột):",
    "Pháo đài chống chuột này… / được xây thế nào?", "Lũ chuột / đã đánh hơi thấy / *ruộng dưa* của bạn!", "Chúng lách qua rào? / Bạn cắm / *rào tre* dày cộp!",
    "Chúng đào hầm? / Bạn chôn / *lưới sắt*!", "Chúng trèo rào? / Bạn bọc / *ống tre* trơn tuột!", "Đêm xuống, / chúng lẻn vào? / *Chuông vỏ ốc* / kêu leng keng!",
    "Còn lũ chuột? / Chúng đành… / *xếp hàng mua dưa*!", "", catalogue(),
  ].join("\n");
  let { data, by } = await think<Raw>({ ...ask, step: "build-write", prompt }, log);
  let script = toScript(data), problems = checkScript(script);
  if (problems.length) {
    log(`  kịch bản: ${problems.length} chỗ chưa đúng, viết lại`);
    ({ data } = await think<Raw>({ ...ask, step: "build-fix", prompt: [prompt, "", "Bản trước:", JSON.stringify(data), "", "Sửa các lỗi này, giữ phần còn lại:", ...problems.map((p) => `- ${p}`)].join("\n") }, log));
    script = toScript(data); problems = checkScript(script);
  }
  await fs.writeFile(path.join(dir, "build.json"), JSON.stringify(script, null, 2));
  await fs.writeFile(path.join(dir, "plan.json"), JSON.stringify({ title: data.title, description: data.description, kind: "build" }, null, 2));
  await fs.writeFile(path.join(dir, "script.txt"), [data.title, ...script.lines.map((l) => spoken(l.say))].join("\n") + "\n");
  const j = await loadJob(slug); j.by = by; await saveJob(j);
  return problems;
}

/** Voices, word times, scenes: everything but the pictures (no tokens). */
export async function prepareBuild(slug: string, log: (s: string) => void = console.log): Promise<void> {
  const script: BuildScript = JSON.parse(await fs.readFile(path.join(jobDir(slug), "build.json"), "utf8"));
  const proj = buildProject(slug), vdir = path.join(proj, "voice"), anim = path.join(proj, "anim");
  await fs.mkdir(vdir, { recursive: true }); await fs.mkdir(anim, { recursive: true });
  const lines = script.lines.map((l) => spoken(l.say));
  // The voice of each line, made again only when its words changed.
  const voice: number[] = [];
  for (const [i, text] of lines.entries()) {
    const wav = path.join(vdir, `l${i}.wav`), side = `${wav}.txt`;
    if (!((await exists(wav)) && (await fs.readFile(side, "utf8").catch(() => "")) === text)) {
      log(`  giọng ${i + 1}/${lines.length}`);
      await say(text, { ...VOICE, output: wav });
      await fs.writeFile(side, text);
    }
    voice.push((await probe(wav)).durationSec);
  }
  // When each word is said (Whisper; also a check that the voice read the line right).
  log("  khớp từng chữ (Whisper)");
  const PY = path.join(ROOT, "vendor", "whisper", "venv", "bin", "python");
  const r = await run(PY, [path.join(ROOT, "src", "tts", "words_worker.py"), "vi"], {
    input: JSON.stringify(lines.map((text, i) => ({ id: String(i), wav: path.join(vdir, `l${i}.wav`), text }))),
    env: { ...process.env, WATA_ASR_HOME: path.join(ROOT, "vendor", "whisper", "hf"), HF_HUB_OFFLINE: "1" }, timeoutMs: 30 * 60_000,
  });
  const words: Words[] = [];
  let matched = 0, total = 0;
  for (const row of r.stdout.split("\n").filter((x) => x.startsWith("{"))) { const o = JSON.parse(row); words[Number(o.id)] = o.words; matched += o.matched; total += o.words.length; }
  if (words.length !== lines.length || words.some((w) => !w)) throw new Error("Whisper không trả đủ các câu");
  log(`  Whisper khớp ${matched}/${total} chữ`);
  await fs.writeFile(path.join(proj, "words.json"), JSON.stringify(words));
  const staged = stage(script, words, voice, LOOKS as unknown as Record<string, object>);
  for (const f of await fs.readdir(anim)) if (/^s\d+\.json$/.test(f)) await fs.rm(path.join(anim, f));
  staged.scenes.forEach((sc, i) => void fs.writeFile(path.join(anim, `s${String(i).padStart(2, "0")}.json`), JSON.stringify(sc)));
  await fs.writeFile(path.join(proj, "plan.json"), JSON.stringify({ ...staged, scenes: undefined, says: script.lines.map((l) => l.say), voice, matched, total }, null, 1));
}

/** The Short itself (heavy: nights, weekends, or the user away). Returns the video's path. */
export async function renderBuild(slug: string, log: (s: string) => void = console.log): Promise<string> {
  const proj = buildProject(slug), out = path.join(proj, "out"), anim = path.join(proj, "anim");
  await fs.mkdir(out, { recursive: true });
  const plan: Omit<Staged, "scenes"> & { says: string[] } = JSON.parse(await fs.readFile(path.join(proj, "plan.json"), "utf8"));
  const words: Words[] = JSON.parse(await fs.readFile(path.join(proj, "words.json"), "utf8"));
  const n = plan.durs.length, starts = plan.durs.map((_, i) => plan.durs.slice(0, i).reduce((a, b) => a + b, 0)), total = plan.durs.reduce((a, b) => a + b, 0);
  // 1. the pictures, three scenes at a time (a scene's clip is kept while its scene is unchanged)
  const jobs = Math.max(1, Number(process.env.WATA_RENDER_JOBS ?? 3));
  const parts = Array.from({ length: n }, (_, i) => path.join(out, `p${i}.mp4`));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, n) }, async () => {
    while (next < n) {
      const i = next++, f = parts[i]!, scene = path.join(anim, `s${String(i).padStart(2, "0")}.json`), side = `${f}.scene`;
      const text = await fs.readFile(scene, "utf8");
      if ((await exists(f)) && (await fs.readFile(side, "utf8").catch(() => "")) === text) continue;
      log(`  cảnh ${i + 1}/${n}`);
      await renderScene(scene, { vertical: true, audio: false, out: f });
      await fs.writeFile(side, text);
    }
  }));
  await fs.writeFile(path.join(out, "list.txt"), parts.map((p) => `file '${p}'`).join("\n"));
  await run(FFMPEG, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", path.join(out, "list.txt"), "-c", "copy", path.join(out, "picture.mp4")], { timeoutMs: 120_000 });
  // 2. the voice, each line at its scene's start
  const vdir = path.join(proj, "voice");
  await run(FFMPEG, ["-y", "-v", "error", ...plan.says.flatMap((_, i) => ["-i", path.join(vdir, `l${i}.wav`)]), "-filter_complex",
    plan.says.map((_, i) => `[${i}:a]aresample=${AUDIO_SAMPLE_RATE},adelay=${Math.round((starts[i]! + plan.lead) * 1000)}:all=1[v${i}]`).join(";") + ";" + plan.says.map((_, i) => `[v${i}]`).join("") + `amix=inputs=${n}:normalize=0,apad,atrim=0:${total}[a]`,
    "-map", "[a]", "-ac", "1", path.join(out, "voice.wav")], { timeoutMs: 60_000 });
  // 3. music (ducked under the voice), synthesized sounds, recorded ones (those we have)
  await renderSoundtrack([{ start: 0, duration: total, mood: "comic" }], [], total, path.join(out, "bed.wav"));
  await renderSoundtrack([], plan.sfx as never, total, path.join(out, "fxsyn.wav"));
  const have = new Set((await fs.readdir(SFX_DIR)).filter((f) => f.endsWith(".wav")).map((f) => f.slice(0, -4)));
  const sm = plan.samples.filter((x) => have.has(x.name) && x.at < total);
  if (sm.length) await run(FFMPEG, ["-y", "-v", "error", ...sm.flatMap((x) => ["-i", path.join(SFX_DIR, `${x.name}.wav`)]), "-filter_complex",
    sm.map((x, k) => `[${k}:a]aresample=${AUDIO_SAMPLE_RATE},volume=${x.gain},adelay=${Math.round(x.at * 1000)}:all=1[s${k}]`).join(";") + ";" + sm.map((_, k) => `[s${k}]`).join("") + `amix=inputs=${sm.length}:normalize=0,apad,atrim=0:${total}[a]`,
    "-map", "[a]", "-ac", "1", path.join(out, "fxrec.wav")], { timeoutMs: 120_000 });
  else await run(FFMPEG, ["-y", "-v", "error", "-f", "lavfi", "-i", `anullsrc=r=${AUDIO_SAMPLE_RATE}:cl=mono`, "-t", String(total), path.join(out, "fxrec.wav")], { timeoutMs: 60_000 });
  // 4. big captions, 2–4 words at a time, in the soil under the action
  await fs.writeFile(path.join(out, "cap.ass"), captions(plan.says, words, starts, plan.lead));
  // 5. together, -14 LUFS
  const esc = (p: string) => p.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
  await run(FFMPEG, ["-y", "-v", "error", "-i", path.join(out, "voice.wav"), "-i", path.join(out, "bed.wav"), "-i", path.join(out, "fxsyn.wav"), "-i", path.join(out, "fxrec.wav"), "-filter_complex", [
    "[0:a]apad,asplit=2[voice][key]", "[1:a]volume=0.42[bedq]", "[bedq][key]sidechaincompress=threshold=0.015:ratio=6:attack=20:release=450[ducked]",
    "[2:a]volume=0.75[fs]", "[3:a]volume=0.6[fr]", `[voice][ducked][fs][fr]amix=inputs=4:normalize=0,atrim=0:${total},aresample=${AUDIO_SAMPLE_RATE}[a]`].join(";"),
    "-map", "[a]", "-c:a", "pcm_s24le", path.join(out, "mix.wav")], { timeoutMs: 120_000 });
  const loud = await loudTo(path.join(out, "mix.wav"), -14, path.join(out, "mix-14.wav"));
  const video = path.join(out, `${slug}.mp4`);
  await run(FFMPEG, ["-y", "-v", "error", "-i", path.join(out, "picture.mp4"), "-i", loud, "-filter_complex",
    `[0:v]subtitles='${esc(path.join(out, "cap.ass"))}':fontsdir='${esc(FONTS_DIR)}',${TO_BT709}[v]`,
    "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-t", String(total), "-movflags", "+faststart", video], { timeoutMs: 600_000 });
  const target = path.join(jobDir(slug), "video.mp4");
  await fs.rm(target, { force: true });
  await fs.link(video, target).catch(() => fs.copyFile(video, target));
  return video;
}

/** The captions (ASS): the script's " / " chunks, each shown from its first word to the next. */
export function captions(says: string[], words: Words[], starts: number[], lead: number): string {
  const stamp = (s: number) => { const cs = Math.max(0, Math.round(s * 100)); return `0:${String(Math.floor(cs / 6000)).padStart(2, "0")}:${String(Math.floor((cs % 6000) / 100)).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`; };
  const HI = "{\\c&H00D7FF&}", NO = "{\\c}", ev: string[] = [];
  says.forEach((say, i) => {
    let on = false;
    const chunks = say.split(/\s*\/\s*/).map((part) => part.trim().split(/\s+/).filter(Boolean).map((w) => {
      const hi = on || w.startsWith("*");
      if (w.startsWith("*")) on = true;
      if (/\*[,.!?…:]*$/.test(w)) on = false;
      return { w: w.replace(/\*/g, ""), hi };
    })).filter((c) => c.length);
    let wi = 0;
    for (const c of chunks) {
      const first = words[i]![wi], last = words[i]![wi + c.length - 1];
      wi += c.length;
      if (!first || !last) break;
      const t = starts[i]! + lead + first.t[0] - 0.04, nxt = words[i]![wi], d = (nxt ? nxt.t[0] : last.t[1] + 0.35) - first.t[0];
      const text = c.map((x, k) => { const w = (k === c.length - 1 ? x.w.replace(/[.,]$/, "") : x.w).replace(/:$/, "").toUpperCase(); return x.hi ? HI + w + NO : w; }).join(" ");
      ev.push(`Dialogue: 0,${stamp(t)},${stamp(t + d)},cap,,0,0,0,,{\\an5\\pos(540,1480)\\fscx70\\fscy70\\t(0,90,\\fscx108\\fscy108)\\t(90,160,\\fscx100\\fscy100)}${text}`);
    }
  });
  return ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0", "", "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: cap,Noto Sans ExtraBold,92,&H00FFFFFF,&H00FFFFFF,&H00180C04,&H90000000,-1,0,0,0,100,100,1,0,1,9,4,5,70,70,0,1",
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", ...ev, ""].join("\n");
}

// node src/studio/buildshort.ts <slug> write|prepare|render
if (process.argv[1]?.endsWith("buildshort.ts")) {
  const [slug, what] = process.argv.slice(2);
  if (!slug || !["write", "prepare", "render"].includes(what ?? "")) { console.error("node src/studio/buildshort.ts <slug> write|prepare|render"); process.exit(2); }
  const t0 = Date.now();
  if (what === "write") console.log(await writeBuild(slug));
  else if (what === "prepare") await prepareBuild(slug);
  else console.log(await renderBuild(slug));
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
