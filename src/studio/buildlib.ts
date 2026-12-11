/**
 * What the "nâng cấp liên tục" Shorts can show (11/12/2026): the things Bối and Beo protect,
 * who or what comes for them, and the things they build bit by bit to stop it. The brain
 * writes a script from these lists (buildshort.ts), the stager (buildstage.ts) turns it into
 * scenes, and runtime/cutaway.js + cutbuild.js draw them. Adding a thing: draw it in
 * cutbuild.js (pieces with `part`), then describe it here.
 */

/** What comes for the treasure in one line. */
export const THREATS = ["arrive", "walk", "charge", "dig", "climb", "jump", "fly", "sneak", "swarm", "wind", "rain", "hail", "flood", "drought", "lightning"] as const;
export type Threat = (typeof THREATS)[number];
export const WEATHER: readonly Threat[] = ["wind", "rain", "hail", "flood", "drought", "lightning"];

/** How a threat is stopped once the thing is built. */
export type Fail = "bounce" | "slide" | "bonk" | "splash" | "fall" | "stuck" | "flee" | "guard" | "shelter" | "water";

/** Where a built thing stands. */
export type Place =
  | "slot"      // its own spot on the ground between the treasure and where the threat comes from
  | "on"        // over the last thing built in a slot (bamboo wrapped round the fence, a slide on the tower)
  | "under"     // under the ground, below the last slot (a net against diggers)
  | "treasure"  // over or round the treasure itself
  | "house"     // over or under the family's house
  | "tree";     // up the tree by the house

export interface BuildDef {
  vi: string;                 // its name for the brain
  place: Place;
  w: number;                  // width, height (world units; a child is about 300 tall)
  h: number;
  tool: "hammer" | "dig" | "reach" | "pour";
  pieces: number;             // how many pieces pop in, one per blow (cutbuild.js)
  stops: Threat[];            // the threats it stops
  fail: Fail;                 // how
  needs?: string;             // another thing that must stand there first
  water?: boolean;            // it gets someone wet (Beo's gag)
}

export const BUILDS: Record<string, BuildDef> = {
  fence: { vi: "hàng rào tre dày", place: "slot", w: 130, h: 230, tool: "hammer", pieces: 7, stops: ["walk", "charge", "arrive"], fail: "bounce" },
  wall: { vi: "bức tường gạch", place: "slot", w: 200, h: 240, tool: "hammer", pieces: 5, stops: ["walk", "charge", "flood"], fail: "bounce" },
  gate: { vi: "cổng tre có then cài", place: "slot", w: 220, h: 240, tool: "hammer", pieces: 4, stops: ["walk", "charge"], fail: "bounce" },
  sandbags: { vi: "tường bao cát", place: "slot", w: 260, h: 160, tool: "hammer", pieces: 4, stops: ["flood", "walk"], fail: "shelter" },
  dike: { vi: "bờ đê đất", place: "slot", w: 320, h: 170, tool: "dig", pieces: 4, stops: ["flood"], fail: "shelter" },
  net: { vi: "lưới sắt chôn dưới đất", place: "under", w: 170, h: 360, tool: "dig", pieces: 1, stops: ["dig"], fail: "bonk" },
  pipe: { vi: "ống tre dẫn nước xuống hang", place: "slot", w: 160, h: 130, tool: "pour", pieces: 2, stops: ["dig"], fail: "splash", water: true },
  moat: { vi: "hào nước có chông tre", place: "slot", w: 200, h: 0, tool: "dig", pieces: 3, stops: ["walk", "jump", "swarm", "charge"], fail: "splash", water: true },
  slick: { vi: "ống tre trơn bọc quanh rào", place: "on", w: 150, h: 232, tool: "hammer", pieces: 5, stops: ["climb"], fail: "slide", needs: "fence" },
  springboard: { vi: "tấm ván lò xo", place: "slot", w: 260, h: 80, tool: "hammer", pieces: 2, stops: ["jump"], fail: "bounce" },
  cage: { vi: "lồng bẫy có mồi", place: "slot", w: 200, h: 150, tool: "hammer", pieces: 5, stops: ["walk", "sneak"], fail: "stuck" },
  trapdoor: { vi: "cửa sập", place: "slot", w: 180, h: 20, tool: "dig", pieces: 2, stops: ["walk", "sneak", "charge"], fail: "fall" },
  chime: { vi: "chuông vỏ ốc", place: "slot", w: 200, h: 330, tool: "reach", pieces: 6, stops: ["sneak"], fail: "flee" },
  gong: { vi: "kẻng báo động", place: "slot", w: 200, h: 260, tool: "hammer", pieces: 3, stops: ["sneak"], fail: "flee" },
  torches: { vi: "hàng đuốc sáng", place: "slot", w: 300, h: 330, tool: "reach", pieces: 3, stops: ["sneak"], fail: "flee" },
  scarecrow: { vi: "bù nhìn rơm", place: "slot", w: 220, h: 370, tool: "hammer", pieces: 5, stops: ["fly", "arrive"], fail: "flee" },
  decoy: { vi: "cú mèo giả", place: "slot", w: 130, h: 380, tool: "hammer", pieces: 3, stops: ["fly", "walk", "sneak"], fail: "flee" },
  kite: { vi: "diều hình diều hâu", place: "slot", w: 200, h: 600, tool: "reach", pieces: 2, stops: ["fly"], fail: "flee" },
  canopy: { vi: "lưới phủ trên ruộng", place: "treasure", w: 420, h: 380, tool: "reach", pieces: 2, stops: ["fly"], fail: "bounce" },
  tower: { vi: "tháp canh có mèo gác", place: "slot", w: 190, h: 600, tool: "hammer", pieces: 5, stops: ["sneak", "walk", "fly"], fail: "guard" },
  slide: { vi: "cầu trượt từ tháp canh", place: "on", w: 300, h: 400, tool: "hammer", pieces: 2, stops: [], fail: "shelter", needs: "tower" },
  cellar: { vi: "hầm bí mật dưới đất", place: "treasure", w: 380, h: 250, tool: "dig", pieces: 4, stops: ["walk", "sneak", "hail", "wind"], fail: "shelter" },
  bunker: { vi: "hầm tránh bão", place: "house", w: 340, h: 260, tool: "dig", pieces: 5, stops: ["wind", "hail", "lightning", "rain"], fail: "shelter" },
  stilt_house: { vi: "nhà sàn cao", place: "slot", w: 300, h: 480, tool: "hammer", pieces: 5, stops: ["flood"], fail: "shelter" },
  raft: { vi: "bè chuối có buồm", place: "slot", w: 360, h: 330, tool: "hammer", pieces: 4, stops: ["flood"], fail: "shelter" },
  roof_ties: { vi: "dây chằng mái nhà và đá đè", place: "house", w: 700, h: 360, tool: "reach", pieces: 3, stops: ["wind"], fail: "shelter" },
  windbreak: { vi: "tấm phên chắn gió", place: "slot", w: 320, h: 280, tool: "hammer", pieces: 2, stops: ["wind", "hail"], fail: "shelter" },
  rain_roof: { vi: "mái che mưa", place: "treasure", w: 420, h: 330, tool: "hammer", pieces: 2, stops: ["rain", "hail"], fail: "shelter" },
  shade_house: { vi: "nhà lưới", place: "treasure", w: 420, h: 350, tool: "hammer", pieces: 3, stops: ["hail", "fly", "rain", "swarm"], fail: "shelter" },
  rod: { vi: "cột thu lôi", place: "slot", w: 60, h: 520, tool: "hammer", pieces: 4, stops: ["lightning"], fail: "shelter" },
  canal: { vi: "mương dẫn nước", place: "slot", w: 400, h: 0, tool: "dig", pieces: 3, stops: ["drought"], fail: "water", water: true },
  pond: { vi: "hồ chứa nước", place: "slot", w: 400, h: 60, tool: "dig", pieces: 4, stops: ["drought"], fail: "water", water: true },
  waterwheel: { vi: "guồng nước", place: "slot", w: 300, h: 330, tool: "hammer", pieces: 4, stops: ["drought"], fail: "water", water: true },
  windmill: { vi: "cối xay gió kéo nước", place: "slot", w: 300, h: 560, tool: "hammer", pieces: 4, stops: ["drought"], fail: "water" },
  well: { vi: "giếng nước", place: "slot", w: 260, h: 330, tool: "dig", pieces: 4, stops: ["drought"], fail: "water" },
  drip: { vi: "ống tưới nhỏ giọt", place: "treasure", w: 420, h: 50, tool: "hammer", pieces: 4, stops: ["drought"], fail: "water", water: true },
  bowls: { vi: "bát nước dưới chân bàn", place: "treasure", w: 260, h: 40, tool: "pour", pieces: 2, stops: ["swarm"], fail: "bounce", water: true },
  bridge: { vi: "cầu tre", place: "slot", w: 360, h: 150, tool: "hammer", pieces: 3, stops: [], fail: "shelter" },
  treehouse: { vi: "nhà trên cây", place: "tree", w: 300, h: 560, tool: "hammer", pieces: 5, stops: ["flood", "walk", "charge"], fail: "shelter" },
  coop: { vi: "chuồng gà sàn cao", place: "slot", w: 300, h: 340, tool: "hammer", pieces: 5, stops: ["sneak", "walk", "flood"], fail: "shelter" },
  stall: { vi: "sạp bán hàng", place: "slot", w: 220, h: 300, tool: "hammer", pieces: 5, stops: [], fail: "shelter" },
};

/** What is protected: the cutaway object, its name, how wide it is. */
export const TREASURES: Record<string, { vi: string; w: number; build?: string; text?: string }> = {
  melons: { vi: "ruộng dưa hấu", w: 330, text: "BÁN DƯA" },
  corn: { vi: "ruộng ngô", w: 300, text: "BÁN NGÔ" },
  rice: { vi: "ruộng lúa", w: 360, text: "BÁN GẠO" },
  veggies: { vi: "luống rau", w: 320, text: "BÁN RAU" },
  banana: { vi: "cây chuối trĩu quả", w: 240, text: "BÁN CHUỐI" },
  cake: { vi: "mâm bánh chưng", w: 260, text: "BÁNH CHƯNG" },
  hive: { vi: "tổ ong mật", w: 180, text: "BÁN MẬT" },
  coop_hens: { vi: "đàn gà con", w: 280, text: "BÁN TRỨNG" },
  lamp_house: { vi: "ngôi nhà tranh", w: 460 },
};

/** Who comes for it: the species, how big they are drawn, how many, what they can do. */
export const VILLAINS: Record<string, { vi: string; scale: number; count: number; can: Threat[]; sound: string; critter?: boolean }> = {
  mouse: { vi: "lũ chuột", scale: 0.85, count: 4, can: ["arrive", "walk", "dig", "climb", "jump", "sneak", "charge"], sound: "squeak" },
  crow: { vi: "đàn quạ", scale: 0.95, count: 3, can: ["arrive", "fly", "walk", "sneak"], sound: "caw", critter: true },
  ant: { vi: "đàn kiến lửa", scale: 0.7, count: 6, can: ["arrive", "swarm", "climb", "walk"], sound: "none", critter: true },
  chicken: { vi: "đàn gà nhà hàng xóm", scale: 0.9, count: 3, can: ["arrive", "walk", "jump", "fly"], sound: "cluck", critter: true },
  buffalo: { vi: "con trâu nghịch ngợm", scale: 0.72, count: 1, can: ["arrive", "walk", "charge"], sound: "moo" },
  goat: { vi: "đàn dê", scale: 0.85, count: 2, can: ["arrive", "walk", "charge", "jump", "climb"], sound: "baa" },
  fox: { vi: "con cáo", scale: 0.9, count: 1, can: ["arrive", "walk", "sneak", "dig", "jump"], sound: "none" },
  rabbit: { vi: "lũ thỏ", scale: 0.8, count: 3, can: ["arrive", "walk", "dig", "jump"], sound: "none" },
  frog: { vi: "đàn ếch", scale: 0.8, count: 3, can: ["arrive", "jump", "walk"], sound: "croak", critter: true },
};

/** Beo's gag in a line. */
export const GAGS = ["dirt", "soaked", "startle", "fall", "dizzy", "cheer", "copy", "sleep", "hide"] as const;
export type Gag = (typeof GAGS)[number];

/** How the Short ends. */
export const ENDINGS = ["stall", "friends", "party", "sleep"] as const;
export type Ending = (typeof ENDINGS)[number];

/** The lists as the brain reads them. */
export function catalogue(): string {
  const b = Object.entries(BUILDS).map(([id, d]) => `- ${id}: ${d.vi}; dựng bằng ${{ hammer: "vồ gỗ", dig: "xẻng", reach: "tay (với lên treo)", pour: "xô nước" }[d.tool]}; chặn: ${d.stops.join(", ") || "(không chặn gì, để kết hoặc cho vui)"}${d.needs ? `; cần có ${d.needs} trước` : ""}`).join("\n");
  const t = Object.entries(TREASURES).map(([id, d]) => `- ${id}: ${d.vi}`).join("\n");
  const v = Object.entries(VILLAINS).map(([id, d]) => `- ${id}: ${d.vi}; làm được: ${d.can.join(", ")}`).join("\n");
  return [
    "Thứ cần bảo vệ (treasure):", t,
    "", "Kẻ phá (villain) và những gì chúng làm được:", v,
    "", "Thời tiết (không cần villain): wind (gió lớn), rain (mưa to), hail (mưa đá), flood (nước lũ dâng), drought (hạn hán), lightning (sét).",
    "", "Thứ dựng được (build), mỗi thứ mọc dần từng phần theo nhịp vồ/xẻng:", b,
  ].join("\n");
}
