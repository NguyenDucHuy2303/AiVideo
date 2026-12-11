/**
 * Painted backdrops for the cartoon: the sky, the distant land and the fields, painted by the
 * local image model (FLUX.2 klein) in the film's drawing style (library/styles.json). The architecture of the era
 * (boat-roofed stilt houses, the Văn Lang palace) and everything near the camera stay vector,
 * so the paintings never show buildings of the wrong period: they are pure landscape.
 *
 * One painting per set (and view of it) × time of day × era × style, kept in assets/library/generated/backdrops and
 * reused by every story.
 */
import { readFileSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bestImageGen, SIZES, type ImageGen } from "../imagegen/sd.ts";
import { LIBRARY_DIR } from "../storyboard/assets.ts";
import { styleOf } from "./styles.ts";
import { FFMPEG } from "../config.ts";
import { execFile } from "node:child_process";

const DIR = path.join(LIBRARY_DIR, "generated", "backdrops");
/** What every backdrop is, whatever the style (library/styles.json gives the painting's look). */
const FRAME = "wide landscape, horizon in the lower third, empty foreground, no buildings, no people, no animals, no text";
const paintStyle = (style?: string) => `${styleOf(style).backdrop}, ${FRAME}`;
const NEGATIVE = "house, building, hut, roof, temple, pagoda, tower, boat, ship, bridge, island, people, person, figure, animal, text, letters, watermark, signature, frame, border, photo, realistic, 3d render, blurry, deformed, modern, car, road sign";

const SETS: Record<string, string> = {
  village: "empty unspoiled countryside, bamboo groves and areca palms around green rice paddies, distant limestone karst mountains, nature only",
  field: "wide open rice paddies with water reflecting the sky, low bamboo hedges, distant limestone karst mountains",
  // Open land only: the grove itself is drawn by the library (the model paints bamboo as palms).
  bamboo: "an open green meadow beside rice paddies, gentle green hills, distant limestone karst mountains, open land without trees",
  palace: "open royal grounds with old banyan trees and bamboo, green hills and distant mountains",
  mountain: "a tall forested mountain peak rising above rice fields and hills",
  // The water near the camera, the wharf and the boats are drawn by the library (scenery.js).
  river: "a wide calm river flowing through the countryside, low green banks with reeds and bamboo, the far bank with rice fields, distant limestone karst mountains, nature only",
  sky: "fluffy white and golden clouds filling the whole picture, a heavenly sky high above the clouds, rays of divine light, no ground, no land, no water",
};
/**
 * Other views of a set, so a film that stays in its village is not one painting from start to end
 * (the user's review, 9/12/2026): view 0 is the set's words above, view n the n-th line here.
 * Landscape only, like the sets.
 */
export const VIEWS: Record<string, string[]> = {
  village: [
    "a village pond with pink lotus flowers and a big old banyan tree on its bank, rice paddies beyond, distant limestone karst mountains, nature only",
    "a path between bamboo hedges and areca palms, a vegetable garden, rolling green hills beyond, nature only",
  ],
  field: [
    "terraced rice fields stepping down green hills, a small stream between them, distant mountains",
    "rice paddies with a lone banyan tree on a grassy dyke, water buffalo grass, low hills far away",
  ],
  bamboo: ["a gentle green hillside meadow with wildflowers, rice paddies below, distant mountains, open land without trees"],
  palace: [
    "a quiet lotus pond with old trees in royal grounds, green hills beyond",
    "open royal grounds at the foot of green hills, frangipani and banyan trees, distant mountains",
  ],
  mountain: [
    "a misty mountain pass with pine trees, green valleys far below",
    "a waterfall pouring down a green mountainside into a clear pool, forest around",
  ],
  river: [
    "a river bend with white sandbanks and reeds, bamboo on the banks, distant limestone karst mountains, nature only",
    "a wide river under steep green karst cliffs, calm water, nature only",
  ],
};

/**
 * The view of each scene's set through a film: a set the film comes back to (after another set,
 * or in a new chapter) is seen from its next view; within a chapter the place stays the same
 * picture. View 0 first.
 */
export function viewsOf(scenes: { set: string; chapter?: string | number }[]): number[] {
  const visits = new Map<string, number>();
  return scenes.map((sc, i) => {
    const before = scenes[i - 1];
    if (!before || before.set !== sc.set || before.chapter !== sc.chapter) visits.set(sc.set, (visits.get(sc.set) ?? -1) + 1);
    return visits.get(sc.set)! % (1 + (VIEWS[sc.set]?.length ?? 0));
  });
}

const TIMES: Record<string, string> = {
  dawn: "early morning, soft pink and gold sky, light mist",
  day: "bright day, blue sky with white clouds",
  dusk: "sunset, orange and purple sky, warm light",
  night: "night, moonlit, deep blue sky with stars",
};
const ERAS: Record<string, string> = {
  van_lang: "ancient Vietnam, the Red River delta in the Bronze Age",
};
/** An era's landscape: the words above, else what the era builder wrote (library/eras.json). */
function eraWords(era?: string): string {
  if (!era) return "Vietnam";
  if (ERAS[era]) return ERAS[era];
  try {
    const e = JSON.parse(readFileSync(new URL("./library/eras.json", import.meta.url), "utf8"))[era];
    if (e?.backdrop) return `Vietnam, ${e.backdrop}`;
  } catch {}
  return "Vietnam";
}

export function backdropPrompt(set: string, time: string, era?: string, style?: string, view = 0): string {
  // A style may paint its own sky (lacquer, silk…); else the light of the time of day.
  const sky = styleOf(style).sky?.[time] ?? TIMES[time] ?? TIMES.day;
  // The sky realm is above any country: no land words in its prompt.
  if (set === "sky") return [SETS.sky, sky].join(", ");
  const land = (view > 0 && VIEWS[set]?.[view - 1]) || SETS[set] || SETS.village;
  return [eraWords(era), land, sky].join(", ");
}

let generator: Promise<ImageGen | undefined> | undefined;

/** The painting for a scene, or undefined when the image model is not installed. */
export async function backdropFor(scene: { set?: { name?: string; view?: number }; time?: string; era?: string; style?: string }): Promise<string | undefined> {
  generator ??= bestImageGen();
  const gen = await generator;
  if (!gen) return undefined;
  await fs.mkdir(DIR, { recursive: true });
  const { file } = await gen.generate(backdropPrompt(scene.set?.name ?? "village", scene.time ?? "day", scene.era, scene.style, scene.set?.view), DIR, { style: paintStyle(scene.style), negative: NEGATIVE, shape: "landscape" });
  return file;
}

/**
 * A painting of any place, described in words (the question channel: a studio, a beach, Mars…),
 * cached like the others. Unlike the story backdrops, buildings and modern things are allowed.
 */
export async function backdropOfPlace(place: string, time = "day", style?: string): Promise<string | undefined> {
  generator ??= bestImageGen();
  const gen = await generator;
  if (!gen) return undefined;
  await fs.mkdir(DIR, { recursive: true });
  const sky = styleOf(style).sky?.[time] ?? TIMES[time] ?? TIMES.day;
  const { file } = await gen.generate(`${place}, ${sky}`, DIR, {
    style: `${styleOf(style).backdrop}, children's cartoon background, wide view, empty floor in the foreground, no people, no animals, no text`,
    negative: "people, person, figure, character, animal, text, letters, words, watermark, signature, frame, border, photo, realistic, 3d render, blurry, deformed",
    shape: "landscape",
  });
  return file;
}

/**
 * The colour of a painting's light: the average of its sky (the top third), with the brightness taken out (the hue only, the largest channel at full). The
 * player tints the characters towards it so they stand in the painting's light (10/12/2026).
 * Kept beside the painting (<file>.light.json); undefined when ffmpeg cannot read it.
 */
export async function toneOf(file: string): Promise<string | undefined> {
  const cache = `${file}.light.json`;
  try { return JSON.parse(await fs.readFile(cache, "utf8")).tone; } catch {}
  try {
    const out = await new Promise<Buffer>((resolve, reject) => execFile(FFMPEG, ["-v", "error", "-i", file, "-vf", "crop=iw:ih*0.33:0:0,scale=1:1:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { encoding: "buffer", timeout: 20_000 }, (err, stdout) => (err ? reject(err) : resolve(stdout))));
    const px = [...out.subarray(0, 3)];
    if (px.length !== 3) return undefined;
    const top = Math.max(...px, 1), tone = "#" + px.map((v) => Math.round((v / top) * 255).toString(16).padStart(2, "0")).join("");
    await fs.writeFile(cache, JSON.stringify({ tone }));
    return tone;
  } catch { return undefined; }
}

/** Give a scene its painted backdrop (unless it has one, or says "backdrop": false). */
export async function withBackdrop<T extends object>(scene: T): Promise<T> {
  const s = scene as { set?: { name?: string }; time?: string; era?: string; style?: string; backdrop?: unknown };
  if (s.backdrop !== undefined) return scene;
  const file = await backdropFor(s);
  if (!file) return scene;
  const tone = await toneOf(file);
  return { ...scene, backdrop: { src: pathToFileURL(file).href, size: SIZES.landscape, ...(tone ? { tone } : {}) } };
}
