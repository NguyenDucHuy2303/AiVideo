// @ts-nocheck: bản thử, đường dẫn tạm; viết lại khi gắn vào studio
// Ruộng dưa: render the scenes (9:16), lay the voice, music, sounds and big captions over them.
// node compose.ts [--still]
import fs from "node:fs/promises";
import path from "node:path";
import { renderScene } from "/home/huynguyen/WataCreateVideo/src/animation/render.ts";
import { renderSoundtrack } from "/home/huynguyen/WataCreateVideo/src/audio/soundtrack.ts";
import { FFMPEG, FONTS_DIR, TO_BT709, AUDIO_SAMPLE_RATE } from "/home/huynguyen/WataCreateVideo/src/config.ts";
import { run } from "/home/huynguyen/WataCreateVideo/src/utils/process.ts";
import { loudTo } from "/home/huynguyen/WataCreateVideo/src/animation/story.ts";
const LIB = "/tmp/claude-1001/s/343358624688/scratchpad/sfx4/lib";
const WORDS: { w: string; t: [number, number] }[][] = JSON.parse(await fs.readFile("/tmp/claude-1001/s/343358624688/scratchpad/dua4/words.json", "utf8"));
const D = "/tmp/claude-1001/s/343358624688/scratchpad/dua4", OUT = `${D}/out`;
await fs.mkdir(OUT, { recursive: true });
const plan = JSON.parse(await fs.readFile(`${D}/plan.json`, "utf8"));
const n = plan.durs.length, starts = plan.durs.map((_: number, i: number) => plan.durs.slice(0, i).reduce((a: number, b: number) => a + b, 0));
const total = plan.durs.reduce((a: number, b: number) => a + b, 0);
const t0 = Date.now();
const CAPS = process.argv.includes("--caps");
// 1. pictures
if (!CAPS) {
const parts: string[] = [];
for (let i = 0; i < n; i++) {
  const f = `${OUT}/p${i}.mp4`;
  parts.push(f);
  try { await fs.access(f); continue; } catch {}
  await renderScene(`${D}/anim/s${String(i).padStart(2, "0")}.json`, { vertical: true, audio: false, out: f, onProgress: (k, m) => k % 90 === 0 && process.stdout.write(`\r  s${i} ${k}/${m}`) });
}
await fs.writeFile(`${OUT}/list.txt`, parts.map((p) => `file '${p}'`).join("\n"));
await run(FFMPEG, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", `${OUT}/list.txt`, "-c", "copy", `${OUT}/picture.mp4`], { timeoutMs: 120_000 });
console.log(`\npictures ${((Date.now() - t0) / 1000).toFixed(0)} s`);
// 2. voice: each line at its scene's start + lead
const ins = plan.lines.flatMap((_: string, i: number) => ["-i", `${D}/voice/l${i}.wav`]);
const fl = plan.lines.map((_: string, i: number) => `[${i}:a]aresample=${AUDIO_SAMPLE_RATE},adelay=${Math.round((starts[i] + plan.lead) * 1000)}:all=1[v${i}]`).join(";") + ";" + plan.lines.map((_: string, i: number) => `[v${i}]`).join("") + `amix=inputs=${n}:normalize=0,apad,atrim=0:${total}[a]`;
await run(FFMPEG, ["-y", "-v", "error", ...ins, "-filter_complex", fl, "-map", "[a]", "-ac", "1", `${OUT}/voice.wav`], { timeoutMs: 60_000 });
// 3. music (ducked under the voice), synthesized sounds, recorded sounds
await renderSoundtrack([{ start: 0, duration: total, mood: "comic" }], [], total, `${OUT}/bed.wav`);
await renderSoundtrack([], plan.sfx, total, `${OUT}/fxsyn.wav`);
const sm = plan.samples as { name: string; at: number; gain: number }[];
await run(FFMPEG, ["-y", "-v", "error", ...sm.flatMap((x) => ["-i", `${LIB}/${x.name}.wav`]), "-filter_complex",
  sm.map((x, k) => `[${k}:a]aresample=${AUDIO_SAMPLE_RATE},volume=${x.gain},adelay=${Math.round(x.at * 1000)}:all=1[s${k}]`).join(";") + ";" + sm.map((_, k) => `[s${k}]`).join("") + `amix=inputs=${sm.length}:normalize=0,apad,atrim=0:${total}[a]`,
  "-map", "[a]", "-ac", "1", `${OUT}/fxrec.wav`], { timeoutMs: 120_000 });
}
// 4. big captions: 2–4 words at a time, in the soil under the action, popping in
const stamp = (s: number) => { const cs = Math.max(0, Math.round(s * 100)); return `0:${String(Math.floor(cs / 6000)).padStart(2, "0")}:${String(Math.floor((cs % 6000) / 100)).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`; };
const ev: string[] = [];
const HI = "{\\c&H00D7FF&}", NO = "{\\c}";
const capLines = (await fs.readFile(`${D}/caps.txt`, "utf8")).trim().split("\n");
plan.lines.forEach((line: string, i: number) => {
  // hand-cut chunks (caps.txt: " / " between chunks, *…* = key words in yellow)
  const cut = capLines[i].split(" / ");
  let on = false;
  const chunks = cut.map((part) => part.split(/\s+/).map((w) => { const hi = on || w.startsWith("*"); if (w.startsWith("*")) on = true; if (/\*[,.!?…:]*$/.test(w)) on = false; return { w: w.replace(/\*/g, ""), hi }; }));
  if (chunks.map((c) => c.map((x) => x.w).join(" ")).join(" ") !== line.replace(/\*/g, "")) throw new Error(`caps.txt line ${i} does not match the script`);
  let wi = 0;
  for (const c of chunks) {
    const first = WORDS[i][wi], lastW = WORDS[i][wi + c.length - 1]; wi += c.length;
    const t = starts[i] + plan.lead + first.t[0] - 0.04;
    const next = WORDS[i][wi], d = (next ? next.t[0] : lastW.t[1] + 0.35) - first.t[0];
    const text = c.map((x, k) => { const w = (k === c.length - 1 ? x.w.replace(/[.,]$/, "") : x.w).replace(/:$/, "").toUpperCase(); return x.hi ? HI + w + NO : w; }).join(" ");
    ev.push(`Dialogue: 0,${stamp(t)},${stamp(t + d)},cap,,0,0,0,,{\\an5\\pos(540,1480)\\fscx70\\fscy70\\t(0,90,\\fscx108\\fscy108)\\t(90,160,\\fscx100\\fscy100)}${text}`);
  }
});
if (CAPS) { console.log(ev.map((e) => e.replace(/^.*?\}/, "")).join("\n")); process.exit(0); }
const ass = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0", "", "[V4+ Styles]",
  "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
  "Style: cap,Noto Sans ExtraBold,92,&H00FFFFFF,&H00FFFFFF,&H00180C04,&H90000000,-1,0,0,0,100,100,1,0,1,9,4,5,70,70,0,1",
  "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", ...ev, ""].join("\n");
await fs.writeFile(`${OUT}/cap.ass`, ass);
// 5. together
const esc = (p: string) => p.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
await run(FFMPEG, ["-y", "-v", "error", "-i", `${OUT}/voice.wav`, "-i", `${OUT}/bed.wav`, "-i", `${OUT}/fxsyn.wav`, "-i", `${OUT}/fxrec.wav`, "-filter_complex", [
  "[0:a]apad,asplit=2[voice][key]", "[1:a]volume=0.42[bedq]",
  "[bedq][key]sidechaincompress=threshold=0.015:ratio=6:attack=20:release=450[ducked]",
  "[2:a]volume=0.75[fs]", "[3:a]volume=0.6[fr]",
  `[voice][ducked][fs][fr]amix=inputs=4:normalize=0,atrim=0:${total},aresample=${AUDIO_SAMPLE_RATE}[a]`].join(";"),
  "-map", "[a]", "-c:a", "pcm_s24le", `${OUT}/mix.wav`], { timeoutMs: 120_000 });
const loud = await loudTo(`${OUT}/mix.wav`, -14, `${OUT}/mix-14.wav`);
await run(FFMPEG, ["-y", "-v", "error", "-i", `${OUT}/picture.mp4`, "-i", loud, "-filter_complex",
  `[0:v]subtitles='${esc(`${OUT}/cap.ass`)}':fontsdir='${esc(FONTS_DIR)}',${TO_BT709}[v]`,
  "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-t", String(total), "-movflags", "+faststart", `${D}/phao-dai-ban4b.mp4`], { timeoutMs: 600_000 });
console.log(`✔ ${D}/phao-dai-ban4b.mp4 (${total.toFixed(1)} s, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
