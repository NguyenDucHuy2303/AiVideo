/**
 * The studio's web page: what waits for the user (scripts with their
 * costume sheets, finished videos), what is being made, and what the brain has spent. The
 * user's buttons only change a job's status; the scheduler does the work.
 *
 * On this computer at http://127.0.0.1:5175; on the phone (same Wi-Fi) at /m, opened once with
 * the QR code the computer's page shows (phone.ts: a secret key, kept as a cookie).
 *
 *   npm run wata -- studio [--port 5175]
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../config.ts";
import { brainSettings, ledger, saveBrainSettings, spent, weigh } from "../brain/claude.ts";
import { jobDir, listJobs, loadJob, onYouTube, saveJob, setStatus, type JobStatus } from "./jobs.ts";
import { saveLineWeek, schedulerState, settings as scheduleSettings } from "./schedule.ts";
import { lineOf, weekly } from "./pick.ts";
import { artOf, validStyle, validTheme } from "./art.ts";
import { FORMAT_IDS, FORMATS, formatOf, isFormat } from "./formats.ts";
import { costumeSheet } from "./design.ts";
import { BRAND_DIR, BRAND_THEMES } from "../animation/brand/brand.ts";
import { calendar } from "./calendar.ts";
import { driveReady, driveState, KEEP_DAYS } from "./drive.ts";
import { authUrl, EXPORT_DIR, exportJob, reflow, finishAuth, hasClient, markDownloaded, markPublished, markSocial, postState, publishSettings, savePublishSettings, socialPosts, token, type Mode, type What } from "./publish.ts";
import { allowed, hostAllowed, isLoopback, keyCookie, keyMatches, lanAddress, phoneKey, phoneLink } from "./phone.ts";
import { CA_NAME, caCert, ensureCerts } from "./tls.ts";
import { PLATFORMS, type Platform } from "./social.ts";
import { hasApiKey, jobOccasion, seasonal } from "./trends.ts";
import { styles } from "../animation/styles.ts";

const UI = path.join(path.dirname(fileURLToPath(import.meta.url)), "ui.html");
const PHONE = path.join(path.dirname(fileURLToPath(import.meta.url)), "phone.html");
let PORT = 5175, HTTPS_PORT = 5176;
let secure: https.Server | undefined;
const SAMPLES = path.join(ROOT, "vendor", "vieneu", "samples");
const SLUG = /^[a-z0-9-]+$/;
const STYLE_SAMPLES = path.join(ROOT, "assets", "styles");
/** Costume sheets being drawn again in a new style (by slug). */
const redrawing = new Set<string>();
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png", ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8", ".json": "application/json; charset=utf-8" };

/** What each button does, by the job's status. */
const ACTIONS: Record<string, Partial<Record<JobStatus, JobStatus>>> = {
  approve: { review: "approved", video: "done" },
  fix: { review: "rewrite", video: "fix" },
  reject: { review: "rejected", video: "rejected", approved: "rejected", failed: "rejected" },
  retry: { failed: "writing", rejected: "review" },
};

async function readJson(file: string): Promise<unknown> {
  try { return JSON.parse(await fsp.readFile(file, "utf8")); } catch { return undefined; }
}

/** A file, with byte ranges (the browser seeks videos this way). */
function sendFile(req: http.IncomingMessage, res: http.ServerResponse, file: string, download?: string): void {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404).end(); return; }
    const type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
    // ?dl=<name>: saved, not played (the phone keeps it in Downloads / Files).
    if (download) res.setHeader("Content-Disposition", `attachment; filename="${download.replace(/[^\w.-]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(download)}`);
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
    if (range) {
      const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Number(range[2]) : st.size - 1;
      res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Accept-Ranges": "bytes" });
      fs.createReadStream(file).pipe(res);
    }
  });
}

const json = (res: http.ServerResponse, data: unknown, code = 200) => {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify(data));
};

async function body(req: http.IncomingMessage): Promise<Record<string, string>> {
  let raw = "";
  for await (const chunk of req) { raw += chunk; if (raw.length > 100_000) break; }
  try { return JSON.parse(raw || "{}"); } catch { return {}; }
}

async function handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const local = isLoopback(req.socket.remoteAddress);
  if (!hostAllowed(req.headers.host)) { res.writeHead(403).end(); return; }
  // The studio's certificate authority, for the phone to trust (public: no key needed).
  if (req.method === "GET" && parts.length === 1 && parts[0] === "ca.crt") {
    res.writeHead(200, { "Content-Type": "application/x-x509-ca-cert", "Content-Disposition": 'attachment; filename="wata-studio.crt"' }).end(await caCert());
    return;
  }
  if (req.method === "GET" && parts.length === 1 && parts[0] === "ca") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(caPage(lanAddress()));
    return;
  }
  // The phone's first visit, from the QR code: the key becomes a cookie, the link loses it.
  if (req.method === "GET" && parts[0] === "m" && url.searchParams.has("k")) {
    if (!(await keyMatches(url.searchParams.get("k")))) { res.writeHead(403, { "Content-Type": "text/html; charset=utf-8" }).end(LOCKED); return; }
    res.writeHead(302, { "Set-Cookie": keyCookie(await phoneKey(), !!(req.socket as { encrypted?: boolean }).encrypted), Location: "/m" }).end();
    return;
  }
  if (!(await allowed(req))) { res.writeHead(403, { "Content-Type": "text/html; charset=utf-8" }).end(LOCKED); return; }
  if (req.method === "GET" && parts.length === 0) return sendFile(req, res, UI);
  if (req.method === "GET" && parts.length === 1 && parts[0] === "m") return sendFile(req, res, PHONE);

  // Connecting a YouTube channel (publish.ts): to Google and back, on the computer only.
  if (req.method === "GET" && parts[0] === "oauth" && local) {
    const page = (msg: string): void => void res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(`<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;padding:40px"><h2>${msg.replace(/</g, "&lt;")}</h2><p><a href="/">← Về trang duyệt</a></p>`);
    const redirect = `http://${req.headers.host ?? "127.0.0.1:5175"}/oauth/callback`;
    try {
      if (parts[1] === "start") { res.writeHead(302, { Location: await authUrl(url.searchParams.get("channel") ?? "", redirect) }).end(); return; }
      if (parts[1] === "callback") {
        if (url.searchParams.get("error")) return page(`Google từ chối: ${url.searchParams.get("error")}`);
        const r = await finishAuth(url.searchParams.get("state") ?? "", url.searchParams.get("code") ?? "");
        return page(`✔ Đã kết nối "${r.channel}" với kênh YouTube: ${r.title}`);
      }
    } catch (err) { return page(`✘ ${(err as Error).message}`); }
  }

  if (parts[0] === "api") {
    if (req.method === "GET" && parts[1] === "jobs") {
      const all = await ledger();
      const jobs = await Promise.all((await listJobs()).map(async (j) => ({
        ...j, tokens: all.filter((e) => e.job === j.slug).reduce((n, e) => n + weigh(e), 0),
        post: j.status === "done" ? postState(j, await fsp.readdir(jobDir(j.slug)).catch(() => [] as string[])) : undefined,
        occasion: j.status === "rejected" ? undefined : jobOccasion(j),
        lessonFormat: j.kind === "lesson" ? (({ id, name, icon }) => ({ id, name, icon }))(formatOf(j.format)) : undefined,
      })));
      return json(res, { jobs, scheduler: await schedulerState(), reviewHours: (await scheduleSettings()).review.videoHours });
    }
    if (req.method === "GET" && parts.length === 3 && parts[1] === "job" && SLUG.test(parts[2] ?? "")) {
      const slug = parts[2]!, dir = jobDir(slug);
      const files = await fsp.readdir(dir).catch(() => [] as string[]);
      const job = await loadJob(slug);
      return json(res, {
        job, art: artOf(job), redrawing: redrawing.has(slug),
        ...(job.kind === "lesson" ? { format: formatOf(job.format).id, formats: FORMAT_IDS.map((id) => ({ id, name: FORMATS[id].name, icon: FORMATS[id].icon, fits: FORMATS[id].fits })) } : {}),
        plan: await readJson(path.join(dir, "plan.json")),
        project: await readJson(path.join(dir, "project.json")),
        sources: await readJson(path.join(dir, "sources.json")),
        topic: await readJson(path.join(dir, "topic.json")),
        files,
        tokens: (await ledger()).filter((e) => e.job === slug),
      });
    }
    if (req.method === "GET" && parts[1] === "art") {
      // The styles and intro/outro themes to choose from, with their samples when drawn.
      const have = new Set([...(await fsp.readdir(STYLE_SAMPLES).catch(() => [])), ...(await fsp.readdir(path.join(BRAND_DIR, "clips")).catch(() => []))]);
      return json(res, {
        styles: Object.entries(styles()).map(([key, s]) => ({ key, name: s.name, for: s.for, sample: have.has(`${key}.jpg`) ? `/art/style/${key}.jpg` : null })),
        themes: Object.entries(BRAND_THEMES).map(([key, t]) => ({ key, name: t.name, for: t.for, intro: have.has(`intro_${key}_16x9.mp4`) ? `/art/clip/intro_${key}_16x9.mp4` : null, outro: have.has(`outro_${key}_16x9.mp4`) ? `/art/clip/outro_${key}_16x9.mp4` : null })),
      });
    }
    if (req.method === "POST" && parts[1] === "job" && SLUG.test(parts[2] ?? "") && parts[3] === "art") {
      // The user's choice of style, intro and outro; a new style redraws the costume sheet.
      const slug = parts[2]!, job = await loadJob(slug), b = await body(req) as Record<string, unknown>;
      if (job.status === "writing" || job.status === "rejected") return json(res, { error: `không đổi được khi đang "${job.status}"` }, 400);
      const art = artOf(job), before = art.style;
      if (b.style !== undefined) { if (!validStyle(b.style)) return json(res, { error: "phong cách không có" }, 400); art.style = b.style; }
      for (const k of ["intro", "outro"] as const) if (b[k] !== undefined) { if (!validTheme(b[k])) return json(res, { error: `${k} không có` }, 400); art[k] = b[k] as string; }
      job.art = art;
      await saveJob(job);
      if (art.style !== before && (await fsp.stat(path.join(jobDir(slug), "cast.json")).catch(() => null)) && !redrawing.has(slug)) {
        redrawing.add(slug);
        costumeSheet(slug).catch((e) => console.error(`sheet ${slug}: ${(e as Error).message}`)).finally(() => redrawing.delete(slug));
      }
      return json(res, { job, art, redrawing: redrawing.has(slug) });
    }
    if (req.method === "POST" && parts[1] === "job" && SLUG.test(parts[2] ?? "") && parts[3] === "format") {
      // Another format for an English lesson: the script is written again in it (one writing).
      const slug = parts[2]!, job = await loadJob(slug), b = await body(req) as Record<string, unknown>;
      if (job.kind !== "lesson") return json(res, { error: "chỉ bài Học tiếng Anh có khuôn" }, 400);
      if (!isFormat(b.format)) return json(res, { error: "khuôn không có" }, 400);
      if (!["review", "rewrite", "failed"].includes(job.status)) return json(res, { error: `không đổi khuôn được khi đang "${job.status}"` }, 400);
      if (formatOf(job.format).id === b.format) return json(res, { job });
      job.format = b.format;
      delete job.score;
      await setStatus(job, "writing", `đổi khuôn: ${FORMATS[b.format].name}`);
      return json(res, { job });
    }
    if (req.method === "POST" && parts[1] === "job" && SLUG.test(parts[2] ?? "") && parts[3] === "rerender") {
      // The finished film again with the new look: no brain, only the render (tonight).
      const job = await loadJob(parts[2]!);
      if (job.status !== "video" && job.status !== "done") return json(res, { error: "chỉ render lại được video đã xong" }, 400);
      if (onYouTube(job)) return json(res, { error: "video đã có link YouTube: không làm lại" }, 400);
      job.stage = "ready";
      await saveJob(job);
      return json(res, { job: await setStatus(job, "producing", "bạn: render lại với phong cách / intro / outro mới") });
    }
    // The review buttons (approve, fix, reject, retry) only: export, published and hold have their own routes below.
    if (req.method === "POST" && parts[1] === "job" && SLUG.test(parts[2] ?? "") && parts[3] && parts[3] in ACTIONS) {
      const job = await loadJob(parts[2]!), to = ACTIONS[parts[3]]?.[job.status];
      if (!to) return json(res, { error: `"${parts[3]}" không áp dụng khi đang "${job.status}"` }, 400);
      const { note } = await body(req);
      if (parts[3] === "fix") {
        if (!note?.trim()) return json(res, { error: "Cần ghi chú cần sửa gì" }, 400);
        job.notes.push({ at: new Date().toISOString(), text: note.trim().slice(0, 4000), on: job.status === "video" ? "video" : "script" });
        await saveJob(job);
      }
      return json(res, { job: await setStatus(job, to, note?.trim() ? `bạn: ${note.trim().slice(0, 200)}` : `bạn: ${parts[3]}`) });
    }
    // The phone: its link and QR code (shown on the computer only).
    if (req.method === "GET" && parts[1] === "phone") {
      if (!local) return json(res, { error: "chỉ xem trên máy tính" }, 403);
      await refreshCert();
      return json(res, await phoneLink(PORT, secure ? HTTPS_PORT : undefined));
    }
    // TikTok and Facebook: every video's words, and the user's ticks.
    if (parts[1] === "job" && parts[3] === "social" && SLUG.test(parts[2] ?? "")) {
      if (req.method === "POST") {
        const b = await body(req) as unknown as { platform: Platform; what: What; index?: number; done: boolean };
        if (!PLATFORMS.includes(b.platform) || !["long", "en", "short"].includes(b.what)) return json(res, { error: "không hợp lệ" }, 400);
        await markSocial(parts[2]!, b.platform, b.what, b.index === undefined || b.index === null ? undefined : Number(b.index), !!b.done);
      }
      const s = await scheduleSettings(), job = await loadJob(parts[2]!);
      const files = await fsp.readdir(jobDir(job.slug)).catch(() => [] as string[]);
      return json(res, { posts: await socialPosts(job, files, s.publish, s.pick.lines) });
    }
    // Content lines: videos a week each (the pick, pick.ts).
    if (parts[1] === "lines") {
      if (req.method === "POST") {
        const b = await body(req) as unknown as { id: string; perWeek: number };
        try { await saveLineWeek(String(b.id), Number(b.perWeek)); } catch (err) { return json(res, { error: (err as Error).message }, 400); }
      }
      const s = await scheduleSettings(), jobs = await listJobs();
      return json(res, { lines: s.pick.lines.map((l) => ({ id: l.id, name: l.name, perWeek: weekly(l), channel: l.channel ?? l.id, waiting: jobs.filter((j) => j.status === "review" && lineOf(j, s.pick.lines) === l).length })) });
    }
    if (req.method === "GET" && parts[1] === "trends") {
      const raw = await readJson(path.join(ROOT, "studio", "trends.json")) as { popular?: unknown; day?: string } | undefined;
      return json(res, { hasKey: await hasApiKey(), seasonal: { vi: seasonal("vi"), en: seasonal("en") }, popular: raw?.popular ?? {}, day: raw?.day });
    }
    // The posting calendar (calendar.ts) and Google Drive's state (drive.ts).
    if (req.method === "POST" && parts[1] === "calendar" && parts[2] === "reflow") {
      const s = await scheduleSettings();
      try { return json(res, await reflow(s.publish, s.pick.lines)); } catch (err) { return json(res, { error: (err as Error).message }, 500); }
    }
    if (req.method === "GET" && parts[1] === "calendar") {
      const days = Math.min(31, Math.max(1, Number(url.searchParams.get("days")) || 7));
      return json(res, { entries: calendar(await listJobs(), await publishSettings(), { days }), drive: { ...driveState, ready: await driveReady() }, keepDays: KEEP_DAYS });
    }
    if (parts[1] === "publish") {
      if (req.method === "POST") {
        const b = await body(req) as unknown as { channel: string; mode?: Mode; long?: string[]; shorts?: string[]; english?: string[] };
        try { await savePublishSettings(b.channel, b); } catch (err) { return json(res, { error: (err as Error).message }, 400); }
      }
      const cfg = await publishSettings();
      const channels = await Promise.all(Object.entries(cfg).map(async ([key, c]) => { const t = await token(key); return { key, ...c, connected: !!t, channelTitle: t?.channelTitle }; }));
      return json(res, { client: await hasClient(), channels, exportDir: EXPORT_DIR() });
    }
    // By hand: lay a job's videos out now (any mode but off), or every approved job's.
    if (req.method === "POST" && (parts[1] === "export-all" || (parts[1] === "job" && parts[3] === "export" && SLUG.test(parts[2] ?? "")))) {
      const s = await scheduleSettings(), jobs = await listJobs(), dirs: string[] = [];
      const which = parts[1] === "export-all" ? jobs.filter((j) => j.status === "done" && !j.publishHold) : [await loadJob(parts[2]!)];
      try { for (const j of which) { const d = await exportJob(j.slug, await listJobs(), s.publish, s.pick.lines, { force: true }); if (d) dirs.push(d); } }
      catch (err) { return json(res, { error: (err as Error).message, dirs }, 400); }
      return json(res, { dirs, exportDir: EXPORT_DIR() });
    }
    // The user uploaded an exported video: its link.
    if (req.method === "POST" && parts[1] === "job" && parts[3] === "published" && SLUG.test(parts[2] ?? "")) {
      const b = await body(req) as unknown as { what: What; index?: number; url: string }, s = await scheduleSettings();
      if (!["long", "en", "short"].includes(b.what)) return json(res, { error: "loại video không hợp lệ" }, 400);
      try {
        const hadFolder = Object.keys((await loadJob(parts[2]!)).exported ?? {}).length > 0;
        const published = await markPublished(parts[2]!, b.what, b.index === undefined ? undefined : Number(b.index), String(b.url ?? ""), s.pick.lines);
        // The topic's sheet again: this video marked published, the film's link in the Shorts.
        if (hadFolder) await exportJob(parts[2]!, await listJobs(), s.publish, s.pick.lines, { force: true });
        // (a long version's link: its "Did you know?" Shorts' posts point to it now)
        if (b.what === "long") for (const f of (await listJobs()).filter((j) => j.longJob === parts[2] && Object.keys(j.exported ?? {}).length)) await exportJob(f.slug, await listJobs(), s.publish, s.pick.lines, { force: true }).catch(() => {});
        return json(res, { published });
      } catch (err) { return json(res, { error: (err as Error).message }, 400); }
    }
    if (req.method === "POST" && parts[1] === "job" && parts[3] === "hold" && SLUG.test(parts[2] ?? "")) {
      const job = await loadJob(parts[2]!), b = await body(req) as unknown as { hold: boolean };
      job.publishHold = !!b.hold;
      if (!b.hold) { delete job.publishRetryAt; delete job.publishError; }
      await saveJob(job);
      return json(res, { ok: true, hold: job.publishHold });
    }
    if (req.method === "POST" && parts[1] === "settings") {
      const b = await body(req) as Record<string, unknown>, change: Record<string, unknown> = {};
      for (const k of ["perDayTokens", "perJobTokens", "perProduceTokens"]) {
        const n = Number(b[k]);
        if (b[k] !== undefined) { if (!Number.isFinite(n) || n < 0 || n > 50_000_000) return json(res, { error: `${k} không hợp lệ` }, 400); change[k] = Math.round(n); }
      }
      if (b.paused !== undefined) change.paused = !!b.paused;
      return json(res, { settings: await saveBrainSettings(change) });
    }
    if (req.method === "GET" && parts[1] === "tokens") {
      const cfg = await brainSettings(), all = await ledger();
      return json(res, { settings: cfg, today: await spent({ today: true }), entries: all.slice(-300).map((e) => ({ ...e, weighted: weigh(e) })) });
    }
    return json(res, { error: "not found" }, 404);
  }

  // Job files (video, thumbnail, costume sheet, script) and voice samples.
  // Job files (and its shorts/ folder): plain names only, no way out of the folder.
  const NAME = /^[\w.-]+$/;
  if (req.method === "GET" && parts[0] === "files" && SLUG.test(parts[1] ?? "") && parts.slice(2).every((x) => NAME.test(x) && x !== ".." && x !== ".")
    && (parts.length === 3 || (parts.length === 4 && parts[2] === "shorts"))) {
    const dl = url.searchParams.get("dl");
    // A download (the pages ask with ?dl=): remembered, once per request start (not each range).
    if (dl && !/bytes=[1-9]/.test(req.headers.range ?? "")) await markDownloaded(parts[1]!, parts.slice(2).join("/")).catch(() => {});
    return sendFile(req, res, path.join(jobDir(parts[1]!), ...parts.slice(2)), dl && NAME.test(dl.replace(/[^\x20-\x7e]/g, "_").replace(/ /g, "_")) ? dl.slice(0, 120) : undefined);
  }
  // Style samples and intro/outro previews.
  if (req.method === "GET" && parts[0] === "art" && parts.length === 3 && NAME.test(parts[2]!) && !parts[2]!.startsWith(".")) {
    if (parts[1] === "style") return sendFile(req, res, path.join(STYLE_SAMPLES, parts[2]!));
    if (parts[1] === "clip") return sendFile(req, res, path.join(BRAND_DIR, "clips", parts[2]!));
  }
  if (req.method === "GET" && parts[0] === "voice" && parts[1] && !parts[1].includes("/") && !parts[1].includes("..")) {
    return sendFile(req, res, path.join(SAMPLES, `${parts[1]}.wav`));
  }
  res.writeHead(404).end();
}

/** What a device without the key sees. */
const LOCKED = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body style="font-family:sans-serif;padding:30px;line-height:1.5"><h2>🔒 Studio Huy Kể Chuyện</h2><p>Mở trang studio trên máy tính, bấm <b>📱 Điện thoại</b> rồi quét mã QR bằng camera điện thoại.</p>`;

/** How to make the phone trust the studio (once): the iPhone's steps, in its Vietnamese words. */
function caPage(lan: string | undefined): string {
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cài chứng chỉ studio</title><body style="font-family:system-ui,sans-serif;padding:18px 20px 40px;line-height:1.55;background:#fbf5e9;color:#2a160a;font-size:17px">
<h2 style="color:#a3261c;margin-top:0">📱 Cho iPhone tin studio (làm một lần)</h2>
<p>Để nút <b>Lưu vào Ảnh</b> chạy, iPhone cần tin chứng chỉ của studio. Chứng chỉ chỉ dùng được cho địa chỉ trong mạng nhà, không ảnh hưởng trang web nào khác.</p>
<ol style="padding-left:22px">
<li>Mở trang này bằng <b>Safari</b> (không dùng Chrome hay Zalo).</li>
<li><a href="/ca.crt" style="display:inline-block;background:#2f7a3a;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:700">⬇ Tải chứng chỉ</a><br>iPhone hỏi “Trang web này đang cố tải xuống một hồ sơ cấu hình” → <b>Cho phép</b> → <b>Đóng</b>.</li>
<li>Mở <b>Cài đặt</b>: dòng <b>Đã tải về hồ sơ</b> ngay dưới tên anh (hoặc Cài đặt chung → VPN &amp; Quản lý thiết bị) → <b>${CA_NAME}</b> → <b>Cài đặt</b> → nhập mật mã → <b>Cài đặt</b> → <b>Xong</b>.</li>
<li><b>Cài đặt</b> → <b>Cài đặt chung</b> → <b>Giới thiệu</b> → kéo xuống cuối → <b>Cài đặt tin cậy chứng nhận</b> → bật <b>${CA_NAME}</b> → <b>Tiếp tục</b>.</li>
<li>Quay lại máy tính, quét <b>mã QR thứ hai</b> (mở studio). Trang mở ra dạng <b>https://${lan ?? "…"}:${HTTPS_PORT}</b> là xong.</li>
</ol>
<p style="color:#7a6650;font-size:14px">Muốn gỡ: Cài đặt → Cài đặt chung → VPN &amp; Quản lý thiết bị → ${CA_NAME} → Xóa hồ sơ.</p>
<script>window.renderFrame = () => {}; window.ready = Promise.resolve(); /* for screenshots */</script>`;
}

/** A new server certificate when the home address changed (DHCP) or the year ran out. */
async function refreshCert(): Promise<void> {
  if (!secure) return;
  const c = await ensureCerts(lanAddress()).catch(() => undefined);
  if (c?.made) secure.setSecureContext({ key: c.key, cert: c.cert });
}

/**
 * Listens on every address (the phone comes over the Wi-Fi) unless WATA_STUDIO_HOST says
 * otherwise (127.0.0.1: the computer only). HTTPS on port+1 for the phone (tls.ts), when
 * openssl could make the certificates.
 */
export async function startServer(port = 5175): Promise<http.Server> {
  PORT = port; HTTPS_PORT = port + 1;
  const host = process.env.WATA_STUDIO_HOST ?? "0.0.0.0";
  const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
    handle(req, res).catch((err) => json(res, { error: (err as Error).message }, 500));
  };
  const server = http.createServer(handler);
  try {
    const c = await ensureCerts(lanAddress());
    secure = https.createServer({ key: c.key, cert: c.cert }, handler);
    secure.on("error", (err) => { console.error(`https: ${err.message}`); secure = undefined; });
    secure.listen(HTTPS_PORT, host);
    setInterval(() => void refreshCert(), 6 * 3600_000).unref();
  } catch (err) { console.error(`https off: ${(err as Error).message}`); }
  return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}
