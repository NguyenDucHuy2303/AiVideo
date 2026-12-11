import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Local secrets such as PEXELS_API_KEY=… live in .env (git-ignored). Real env vars win.
try {
  process.loadEnvFile(path.join(ROOT, ".env"));
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
}
export const FONTS_DIR = path.join(ROOT, "assets", "fonts");
export const FONT_FAMILY = "Noto Sans";

/** Bump when renderer output changes for the same input, so cached clips are rebuilt. */
export const RENDERER_VERSION = "3";

export const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";
export const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";

/**
 * Last video filter of every finished film: BT.709 colour, tagged. The clips, brand clips and
 * pictures in between stay as ffmpeg makes them from Chrome's frames (BT.601 matrix, untagged), so
 * cached clips keep working; this one step turns the whole film to BT.709 and says so in the file.
 * Before (until 11/12/2026) films were BT.601 with no tag, and players that assume BT.709 for HD
 * showed greens and reds a little off. The colorspace filter, not scale: scale's matrix change
 * darkened the picture by ~1% (grey 808080 came out 7c7e7e), colorspace keeps it exact.
 */
export const TO_BT709 = "format=yuv420p,colorspace=space=bt709:trc=bt709:primaries=bt709:range=tv:ispace=bt470bg:itrc=bt709:iprimaries=bt709:irange=tv,format=yuv420p";

export const AUDIO_SAMPLE_RATE = 48_000;

/** Image backgrounds are upscaled by this factor before zoompan to avoid sub-pixel jitter. */
export const ZOOMPAN_SUPERSAMPLE = 3;

export const TIMEOUTS = {
  probeMs: 30_000,
  sceneMs: 10 * 60_000,
  assembleMs: 30 * 60_000,
};
