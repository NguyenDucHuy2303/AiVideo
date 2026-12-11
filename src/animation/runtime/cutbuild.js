/*
 * The build library of the cutaway Shorts ("nâng cấp liên tục", 11/12/2026): the things a family
 * builds bit by bit against a threat, and the things they protect. Drawn into cutaway sets
 * (cutaway.js hands every type it does not know to here). Ground at y 0, up is negative.
 * Every built thing is made of pieces (`steps: [at…]`, piece k pops in at steps[k]); the order of
 * the pieces is given after each one. Sizes are what the stager (src/studio/buildlib.ts) assumes.
 *
 *   what is protected (no pieces):
 *     corn { w } · rice { w } · veggies { w } · banana { } · tree { h } · cake { } (a table with
 *     bánh chưng) · hive { } · coop_hens { } · crack { w } (dry, cracked earth) ·
 *     flood { w, level, rise: [at, dur] } (water rising over the field)
 *   built, with their pieces:
 *     scarecrow: pole, crossbar, shirt, head and hat, rags · canopy { w }: posts, net ·
 *     coop: stilts, floor, walls, roof, ramp · bunker { w } (under): hole, beams, bench, lamp, hatch ·
 *     stilt_house: posts, floor, walls, roof, ladder · sandbags { w }: rows from the bottom ·
 *     dike { w }: three layers of earth, grass · raft: logs, ties, mast, sail ·
 *     waterwheel { spin }: post, wheel, buckets, trough · windmill { spin }: pole, hub, blades, tail ·
 *     pond { w }: hole, stones, water, lotus · canal { w }: trench, water, planks ·
 *     moat { w }: trench, water, spikes · bridge { w }: posts, planks, rails ·
 *     treehouse (on a tree at the same x): platform, walls, roof, ladder, swing ·
 *     cage: base, bars, lid, door and stick, bait · gong: frame, gong, striker (`ring: [at…]`) ·
 *     torches { n }: one per torch (flames flicker) · wall { w, h }: brick rows from the bottom ·
 *     gate { w }: posts, left door, right door, bar · roof_ties (over a lamp_house): ropes, stones, props ·
 *     shade_house { w }: frame, cover, door · well: ring, posts, roof, pulley and bucket ·
 *     drip { w }: pipe segments (drips fall) · bowls (under the cake table's legs): one per leg ·
 *     rod: pole, tip, wire, earth rod · decoy: post, owl, eyes · slide (from a tower): rails, chute ·
 *     springboard: spring, plank · trapdoor: frame, door · rain_roof { w }: posts, roof ·
 *     kite: pole and string, hawk kite · windbreak { w }: posts, mats
 *   any object: lift [at, dur, dy] floats it up by dy (a raft on the rising flood)
 */
(function () {
  const { el, g, f2, shade, rand, hash, OUT, seg, EASE } = WA.core;
  const sin = Math.sin, cos = Math.cos, PI = Math.PI;
  const WOOD = "#8a6a3a", BAMBOO = "#b89448", BAMBOO2 = "#c9a95a", DARK = "#5a4026", THATCH = "#c9a050", STONE = "#9a978e", WATER = "#3d8fd0";

  const P = () => WA.cutaway.part;
  const d = (pts) => pts.map((p, i) => `${i ? "L" : "M"} ${f2(p[0])} ${f2(p[1])}`).join(" ");
  function pole(S, c, x1, y1, x2, y2, w, col) {
    el("path", { d: `M ${f2(x1)} ${f2(y1)} L ${f2(x2)} ${f2(y2)}`, stroke: "#24150c", "stroke-width": w + 7, "stroke-linecap": "round" }, c);
    el("path", { d: `M ${f2(x1)} ${f2(y1)} L ${f2(x2)} ${f2(y2)}`, stroke: col, "stroke-width": w, "stroke-linecap": "round" }, c);
  }
  const box = (S, c, x, y, w, h, col, rx = 6, light) => el("rect", { x: f2(x), y: f2(y), width: f2(w), height: f2(h), rx, fill: S.mat(col, light), ...OUT }, c);
  function roof(S, c, x, y, w, h, col) { el("path", { d: `M ${f2(x - w / 2)} ${f2(y)} L ${f2(x)} ${f2(y - h)} L ${f2(x + w / 2)} ${f2(y)} Z`, fill: S.mat(col), ...OUT }, c); for (let k = 1; k < 4; k++) el("line", { x1: f2(x - (w / 2) * (1 - k / 4)), y1: f2(y - h * (k / 4)), x2: f2(x + (w / 2) * (1 - k / 4)), y2: f2(y - h * (k / 4)), stroke: shade(col, -0.25), "stroke-width": 3 }, c); }
  function waves(c, x0, x1, y, col, amp = 8) { let s = `M ${f2(x0)} ${f2(y)}`; for (let x = x0; x < x1; x += 40) s += ` q 10 ${-amp} 20 0 q 10 ${amp} 20 0`; el("path", { d: s, stroke: col, "stroke-width": 4, fill: "none", opacity: 0.8 }, c); }
  function cob(S, c, x, y, s) {
    el("ellipse", { cx: f2(x), cy: f2(y), rx: f2(12 * s), ry: f2(30 * s), fill: S.mat("#f2c53a"), ...OUT, "stroke-width": 2.5 }, c);
    el("path", { d: `M ${f2(x - 12 * s)} ${f2(y + 26 * s)} Q ${f2(x - 22 * s)} ${f2(y - 10 * s)} ${f2(x - 4 * s)} ${f2(y - 26 * s)} M ${f2(x + 12 * s)} ${f2(y + 26 * s)} Q ${f2(x + 22 * s)} ${f2(y - 10 * s)} ${f2(x + 4 * s)} ${f2(y - 26 * s)}`, stroke: "#5f9a3a", "stroke-width": 6, fill: "none" }, c);
  }
  function hen(S, c, x, y, s, col) {
    const h = g(c, { transform: `translate(${f2(x)},${f2(y)}) scale(${f2(s)})` });
    el("ellipse", { cx: 0, cy: -30, rx: 38, ry: 28, fill: S.mat(col), ...OUT }, h);
    el("circle", { cx: 26, cy: -56, r: 16, fill: S.mat(col), ...OUT }, h);
    el("path", { d: "M 22 -72 q 4 -12 10 -2 q 6 -10 8 4 Z", fill: "#e0322c", ...OUT, "stroke-width": 2 }, h);
    el("path", { d: "M 40 -56 l 12 4 l -12 4 Z", fill: "#f2b134", ...OUT, "stroke-width": 2 }, h);
    el("circle", { cx: 30, cy: -60, r: 3, fill: "#1a1410" }, h);
  }

  function object(S, o, c) {
    const r = rand(hash(`${o.type}${o.x}`)), night = S.time === "night", part = P();
    switch (o.type) {
      // ——— what is protected ———
      case "corn": {
        const w = o.w ?? 360, n = Math.max(3, Math.round(w / 55));
        for (let i = 0; i < n; i++) {
          const x = -w / 2 + (i + 0.5) * (w / n) + (r() - 0.5) * 14, h = 250 + r() * 60;
          el("path", { d: `M ${f2(x)} 4 Q ${f2(x + 8)} ${f2(-h / 2)} ${f2(x + (r() - 0.5) * 20)} ${f2(-h)}`, stroke: "#4d8f34", "stroke-width": 10, fill: "none", "stroke-linecap": "round" }, c);
          for (let k = 0; k < 4; k++) { const y = -h * (0.3 + k * 0.17), s = k % 2 ? 1 : -1; el("path", { d: `M ${f2(x)} ${f2(y)} q ${f2(s * 40)} -20 ${f2(s * 70)} 16`, stroke: k % 2 ? "#5f9a3a" : "#6fae3e", "stroke-width": 9, fill: "none", "stroke-linecap": "round" }, c); }
          el("path", { d: `M ${f2(x)} ${f2(-h)} l -8 -26 M ${f2(x)} ${f2(-h)} l 8 -24 M ${f2(x)} ${f2(-h)} l 0 -30`, stroke: "#d9b45a", "stroke-width": 4 }, c);
          cob(S, c, x + 14, -h * 0.55, 1);
        }
        return true;
      }
      case "rice": {
        const w = o.w ?? 420;
        el("rect", { x: -w / 2, y: -6, width: w, height: 22, rx: 8, fill: night ? "#2e4a66" : "#6fb3d9", opacity: 0.85 }, c);
        for (let x = -w / 2 + 14; x < w / 2; x += 34) for (let k = -2; k <= 2; k++) el("path", { d: `M ${f2(x)} 4 Q ${f2(x + k * 6)} -40 ${f2(x + k * 14)} ${f2(-70 - r() * 30)}`, stroke: k % 2 ? "#7dbb3e" : "#a5c84a", "stroke-width": 4, fill: "none", "stroke-linecap": "round" }, c);
        for (let x = -w / 2 + 14; x < w / 2; x += 34) el("path", { d: `M ${f2(x + 18)} -94 q 14 10 10 34`, stroke: "#e2c25a", "stroke-width": 7, fill: "none", "stroke-linecap": "round" }, c);
        return true;
      }
      case "veggies": {
        const w = o.w ?? 360;
        el("rect", { x: -w / 2, y: -14, width: w, height: 22, rx: 10, fill: "#7a4f30", ...OUT, "stroke-width": 3 }, c);
        for (let x = -w / 2 + 40; x < w / 2; x += 80) { el("circle", { cx: x, cy: -40, r: 34, fill: S.mat("#8cc45a"), ...OUT }, c); el("path", { d: `M ${x - 20} -46 q 20 -26 40 0 M ${x - 12} -30 q 12 -14 24 0`, stroke: "#5e8f34", "stroke-width": 4, fill: "none" }, c); }
        return true;
      }
      case "banana": {
        el("path", { d: "M -16 4 L -12 -330 L 12 -330 L 16 4 Z", fill: S.mat("#8fa848"), ...OUT }, c);
        for (const [a, s] of [[-150, 1], [-30, 1], [-110, 0.9], [-70, 0.9], [-175, 0.8], [-5, 0.8]]) {
          const g1 = g(c, { transform: `translate(0,-330) rotate(${a}) scale(${s})` });
          el("path", { d: "M 0 0 C 60 -40 160 -40 230 10 C 160 30 60 30 0 0 Z", fill: S.mat("#5fae3a"), ...OUT }, g1);
          el("path", { d: "M 0 0 Q 120 -6 230 10", stroke: "#3f7a2a", "stroke-width": 3, fill: "none" }, g1);
        }
        el("path", { d: "M 10 -300 q 30 -6 34 120", stroke: "#6a5a2a", "stroke-width": 7, fill: "none" }, c);
        for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) { // a hand of bananas, three tiers
          const x = 18 + k * 13 - row * 4, y = -280 + row * 34;
          el("path", { d: `M ${x} ${y} q ${f2(-26 + k * 4)} 18 ${f2(-14 + k * 10)} 48`, stroke: "#5a4a1a", "stroke-width": 19, fill: "none", "stroke-linecap": "round" }, c);
          el("path", { d: `M ${x} ${y} q ${f2(-26 + k * 4)} 18 ${f2(-14 + k * 10)} 48`, stroke: row === 2 ? "#cfe04a" : "#f2d23a", "stroke-width": 13, fill: "none", "stroke-linecap": "round" }, c);
        }
        return true;
      }
      case "tree": {
        const h = o.h ?? 420;
        el("path", { d: `M -40 6 Q -24 ${-h / 2} -30 ${-h} L 30 ${-h} Q 24 ${-h / 2} 40 6 Z`, fill: S.mat("#7a5232"), ...OUT }, c);
        for (const [x, y, rr] of [[-120, -h - 40, 110], [110, -h - 30, 120], [0, -h - 140, 140], [-40, -h - 20, 100], [60, -h + 20, 90]]) el("circle", { cx: x, cy: y, r: rr, fill: S.mat(night ? "#2f5a2a" : "#4d9a3a"), ...OUT }, c);
        return true;
      }
      case "cake": { // a low table with a tray of bánh chưng (the ants' prize)
        box(S, c, -120, -110, 240, 18, WOOD, 4, true);
        for (const x of [-100, 92]) box(S, c, x, -92, 12, 92, DARK, 2);
        for (let i = 0; i < 3; i++) { const x = -78 + i * 56; box(S, c, x, -160, 50, 50, "#4f8f3a", 3); el("path", { d: `M ${x + 25} -160 L ${x + 25} -110 M ${x} -135 L ${x + 50} -135`, stroke: "#e8e0c0", "stroke-width": 4 }, c); }
        return true;
      }
      case "hive": {
        box(S, c, -8, -160, 16, 160, WOOD, 2);
        box(S, c, -70, -260, 140, 100, "#d9a845", 10);
        for (let k = 1; k < 4; k++) el("line", { x1: -70, y1: -260 + k * 25, x2: 70, y2: -260 + k * 25, stroke: "#a87a2a", "stroke-width": 3 }, c);
        el("ellipse", { cx: 0, cy: -180, rx: 14, ry: 8, fill: "#3a2416" }, c);
        roof(S, c, 0, -258, 180, 40, "#a8743e");
        return true;
      }
      case "coop_hens": { for (let i = 0; i < 3; i++) hen(S, c, -90 + i * 90, 0, 0.9, i === 1 ? "#d98a3a" : "#f6f1e6"); return true; }
      case "crack": {
        const w = o.w ?? 600;
        el("rect", { x: -w / 2, y: -6, width: w, height: 30, fill: "#c79a5a" }, c);
        const ls = [];
        for (let x = -w / 2 + 20; x < w / 2; x += 60 + r() * 40) ls.push(`M ${f2(x)} -6 l ${f2(-10 + r() * 20)} 18 l ${f2(-10 + r() * 20)} 20 l ${f2(-8 + r() * 16)} 40`);
        el("path", { d: ls.join(" "), stroke: "#5a3a1e", "stroke-width": 6, fill: "none" }, c);
        for (let x = -w / 2 + 30; x < w / 2; x += 70 + r() * 40) el("path", { d: `M ${f2(x)} -6 l -6 -20 m 6 20 l 4 -24 m -4 24 l 10 -14`, stroke: "#b89a4a", "stroke-width": 3 }, c); // dry grass
        return true;
      }
      case "flood": { // water over the field; rise: [at, dur] it climbs from 0 to -level
        const w = o.w ?? 9000, lv = o.level ?? 160;
        const wt = g(c, { "data-flood": 1 });
        el("rect", { x: -w / 2, y: -lv, width: w, height: lv + 30, fill: night ? "#2a5a86" : "#5aa5d8", opacity: 0.72 }, wt);
        waves(wt, -w / 2, w / 2, -lv, "#dff2ff", 9);
        o._flood = { node: wt, lv };
        return true;
      }
      // ——— built ———
      case "scarecrow": {
        pole(S, part(c, 0, 0, 0), 0, 6, 0, -300, 12, WOOD);
        pole(S, part(c, 1, 0, -220), -110, -220, 110, -220, 10, WOOD);
        const shirt = part(c, 2, 0, -200);
        el("path", { d: "M -70 -236 L 70 -236 L 56 -120 L -56 -120 Z", fill: S.mat("#d0473a"), ...OUT }, shirt);
        el("path", { d: "M -30 -200 l 12 12 M 20 -170 l 10 -8", stroke: "#f2d0a0", "stroke-width": 5 }, shirt);
        const head = part(c, 3, 0, -280);
        el("circle", { cx: 0, cy: -280, r: 40, fill: S.mat("#e8d7a8"), ...OUT }, head);
        el("path", { d: "M -16 -288 l 10 8 m 0 -8 l -10 8 M 8 -288 l 10 8 m 0 -8 l -10 8 M -14 -262 q 14 8 28 0", stroke: "#3a2416", "stroke-width": 4, fill: "none" }, head);
        el("path", { d: "M -80 -306 Q 0 -350 80 -306 Q 0 -300 -80 -306 Z", fill: S.mat(THATCH), ...OUT }, head);
        el("path", { d: "M -30 -312 L 0 -370 L 30 -312 Z", fill: S.mat(THATCH), ...OUT }, head);
        const rags = part(c, 4, 0, -220);
        o._flap = [];
        for (const s of [-1, 1]) { const rg = g(rags, { transform: `translate(${s * 110},-220)` }); el("path", { d: `M 0 0 l ${s * 14} 60 l ${s * -10} -6 l ${s * -4} 40 l ${s * -12} -50 Z`, fill: "#e8c23a", ...OUT, "stroke-width": 3 }, rg); o._flap.push({ node: rg, x: s * 110, y: -220, ph: s }); }
        return true;
      }
      case "canopy": { // a net stretched over the crops on two poles (birds)
        const w = o.w ?? 420, h = 370;
        const posts = part(c, 0, 0, 0);
        for (const s of [-1, 1]) pole(S, posts, s * w / 2, 6, s * w / 2, -h, 10, BAMBOO);
        const net = part(c, 1, 0, -h, true);
        el("path", { d: `M ${-w / 2} ${-h} Q 0 ${-h + 50} ${w / 2} ${-h} L ${w / 2 + 20} ${-h + 140} M ${-w / 2} ${-h} L ${-w / 2 - 20} ${-h + 140}`, stroke: "#4f5a66", "stroke-width": 8, fill: "none" }, net);
        const ls = [];
        for (let k = 0; k <= 12; k++) { const x = -w / 2 + (k * w) / 12; ls.push(`M ${f2(x)} ${f2(-h + 50 * (1 - ((2 * x) / w) ** 2))} L ${f2(x * 1.08)} ${f2(-h + 150)}`); }
        for (let y = 0; y < 4; y++) ls.push(`M ${-w / 2 - 5 * y} ${-h + 20 + y * 36} Q 0 ${-h + 70 + y * 36} ${w / 2 + 5 * y} ${-h + 20 + y * 36}`);
        el("path", { d: ls.join(" "), stroke: "#24150c", "stroke-width": 7, fill: "none", opacity: 0.55 }, net);
        el("path", { d: ls.join(" "), stroke: "#d8dee4", "stroke-width": 3.5, fill: "none" }, net);
        return true;
      }
      case "coop": { // a hen house on stilts with a ramp
        const w = 220, y0 = -90, h = 150;
        const stilts = part(c, 0, 0, 0); for (const x of [-90, 90]) pole(S, stilts, x, 6, x, y0, 12, WOOD);
        box(S, part(c, 1, 0, y0), -w / 2 - 10, y0 - 14, w + 20, 18, WOOD, 4, true);
        const walls = part(c, 2, 0, y0 - h / 2);
        box(S, walls, -w / 2, y0 - h, w, h - 14, BAMBOO2, 4);
        for (let x = -w / 2 + 22; x < w / 2; x += 22) el("line", { x1: x, y1: y0 - h + 4, x2: x, y2: y0 - 18, stroke: shade(BAMBOO2, -0.25), "stroke-width": 3 }, walls);
        el("path", { d: `M -30 ${y0 - 14} L -30 ${y0 - 80} Q 0 ${y0 - 104} 30 ${y0 - 80} L 30 ${y0 - 14} Z`, fill: "#3a2416" }, walls);
        roof(S, part(c, 3, 0, y0 - h), 0, y0 - h + 6, w + 70, 90, THATCH);
        const ramp = part(c, 4, w / 2, y0);
        el("path", { d: `M 20 ${y0 - 12} L 190 6`, stroke: "#24150c", "stroke-width": 20, "stroke-linecap": "round" }, ramp);
        el("path", { d: `M 20 ${y0 - 12} L 190 6`, stroke: BAMBOO, "stroke-width": 13, "stroke-linecap": "round" }, ramp);
        for (let k = 1; k < 6; k++) { const x = 20 + k * 28, y = y0 - 12 + (k * (18 - y0)) / 6; el("line", { x1: x - 4, y1: y - 7, x2: x + 4, y2: y + 7, stroke: DARK, "stroke-width": 4 }, ramp); }
        return true;
      }
      case "bunker": { // a storm shelter dug under the ground
        const w = o.w ?? 340, top = 60, h = 230, c0 = c;
        c = part(c0, 0, 0, top + h / 2);
        el("rect", { x: -w / 2 - 14, y: top - 14, width: w + 28, height: h + 28, rx: 26, fill: "#3a2416" }, c);
        el("rect", { x: -w / 2, y: top, width: w, height: h, rx: 18, fill: S.grad("#d9a86a", "#9a6a3a", 0.9) }, c);
        c = part(c0, 1, 0, top + h / 2);
        for (const x of [-w / 2 + 16, w / 2 - 16]) el("rect", { x: x - 9, y: top, width: 18, height: h, fill: WOOD, ...OUT, "stroke-width": 3 }, c);
        el("rect", { x: -w / 2, y: top, width: w, height: 18, fill: WOOD, ...OUT, "stroke-width": 3 }, c);
        c = part(c0, 2, 0, top + h);
        box(S, c, -w / 2 + 30, top + h - 60, 160, 20, "#7a4f30", 4); for (const x of [-w / 2 + 40, -w / 2 + 170]) el("rect", { x, y: top + h - 40, width: 10, height: 40, fill: DARK }, c);
        el("rect", { x: -w / 2 + 50, y: top + h - 84, width: 90, height: 26, rx: 10, fill: "#e8e0d0", ...OUT, "stroke-width": 3 }, c);
        c = part(c0, 3, 0, top + 20);
        el("line", { x1: 30, y1: top + 18, x2: 30, y2: top + 50, stroke: "#3a2416", "stroke-width": 3 }, c);
        el("path", { d: `M 16 ${top + 50} L 44 ${top + 50} L 40 ${top + 80} L 20 ${top + 80} Z`, fill: "#ffd77a", ...OUT, "stroke-width": 3 }, c);
        el("circle", { cx: 30, cy: top + 66, r: 40, fill: "#ffd77a", opacity: 0.35 }, c);
        const lx = w / 2 - 70; c = part(c0, 4, lx, 0);
        el("rect", { x: lx - 40, y: -12, width: 80, height: 16, rx: 4, fill: S.mat(WOOD, true), ...OUT, "stroke-width": 3 }, c);
        for (const s of [-1, 1]) el("line", { x1: lx + s * 20, y1: 0, x2: lx + s * 20, y2: top + h, stroke: "#8a5a32", "stroke-width": 7 }, c);
        for (let y = 30; y < top + h; y += 36) el("line", { x1: lx - 20, y1: y, x2: lx + 20, y2: y, stroke: "#8a5a32", "stroke-width": 6 }, c);
        return true;
      }
      case "stilt_house": { // a house up on stilts, out of the flood's reach
        const w = 260, y0 = -200;
        const posts = part(c, 0, 0, 0); for (const x of [-110, -10, 110]) pole(S, posts, x, 6, x, y0, 14, WOOD);
        box(S, part(c, 1, 0, y0), -w / 2 - 20, y0 - 16, w + 40, 20, WOOD, 4, true);
        const walls = part(c, 2, 0, y0 - 70);
        box(S, walls, -w / 2, y0 - 150, w, 136, BAMBOO2, 4);
        box(S, walls, -40, y0 - 120, 60, 60, "#3a2416", 4);
        el("path", { d: `M -40 ${y0 - 90} L 20 ${y0 - 90} M -10 ${y0 - 120} L -10 ${y0 - 60}`, stroke: BAMBOO, "stroke-width": 5 }, walls);
        roof(S, part(c, 3, 0, y0 - 150), 0, y0 - 144, w + 90, 120, THATCH);
        const lad = part(c, 4, w / 2 + 30, y0 / 2);
        for (const s of [-1, 1]) el("line", { x1: w / 2 + 10 + s * 22, y1: y0, x2: w / 2 + 50 + s * 22, y2: 6, stroke: "#8a5a32", "stroke-width": 8 }, lad);
        for (let k = 1; k < 6; k++) { const y = y0 + (k * (6 - y0)) / 6, x = w / 2 + 10 + (40 * k) / 6; el("line", { x1: x - 22, y1: y, x2: x + 22, y2: y, stroke: "#8a5a32", "stroke-width": 6 }, lad); }
        return true;
      }
      case "sandbags": {
        const w = o.w ?? 260, rows = 4, bh = 40;
        for (let k = 0; k < rows; k++) {
          const p = part(c, k, 0, -k * bh - bh / 2), n = Math.round(w / 64) - (k % 2);
          for (let i = 0; i < n; i++) { const x = -((n - 1) * 64) / 2 + i * 64; el("rect", { x: x - 32, y: -(k + 1) * bh, width: 64, height: bh + 2, rx: 16, fill: S.mat(i % 2 ? "#d9c08a" : "#cbb07a"), ...OUT, "stroke-width": 3 }, p); el("path", { d: `M ${x - 8} ${-(k + 1) * bh + 6} l 8 8 l 8 -8`, stroke: "#8a6a3a", "stroke-width": 3, fill: "none" }, p); }
        }
        return true;
      }
      case "dike": {
        const w = o.w ?? 360;
        for (let k = 0; k < 3; k++) { const y = -k * 50, ww = w - k * 70; el("path", { d: `M ${-ww / 2} ${y + 6} Q ${-ww / 2 + 30} ${y - 52} 0 ${y - 54} Q ${ww / 2 - 30} ${y - 52} ${ww / 2} ${y + 6} Z`, fill: S.mat(shade("#9a6a3e", k * 0.06), true), ...OUT }, part(c, k, 0, y)); }
        const gr = part(c, 3, 0, -150);
        for (let x = -(w - 140) / 2 + 10; x < (w - 140) / 2; x += 18) el("path", { d: `M ${x} -150 l -4 -18 l 8 12 l 4 -16 l 3 20`, fill: "#6fae3e" }, gr);
        return true;
      }
      case "raft": {
        const logs = part(c, 0, 0, -20);
        for (let i = 0; i < 6; i++) { const x = -150 + i * 60; el("rect", { x: x - 30, y: -40, width: 60, height: 36, rx: 18, fill: S.mat("#9fbf52"), ...OUT, "stroke-width": 3 }, logs); }
        const ties = part(c, 1, 0, -22); for (const x of [-120, 120]) el("path", { d: `M ${x} -42 l 0 40 M ${x + 8} -42 l 0 40`, stroke: "#6a4a2a", "stroke-width": 5 }, ties);
        pole(S, part(c, 2, 0, -40), 0, -40, 0, -320, 10, WOOD);
        el("path", { d: "M 6 -310 Q 120 -230 6 -90 Z", fill: S.mat("#e8dcc0"), ...OUT }, part(c, 3, 0, -200));
        return true;
      }
      case "waterwheel": {
        const R0 = 130, y = -R0 - 30;
        const post = part(c, 0, 0, 0); for (const s of [-1, 1]) pole(S, post, s * 60, 6, 0, y, 12, WOOD);
        const wheel = part(c, 1, 0, y), rot = g(wheel, { transform: `translate(0,${y})` });
        el("circle", { cx: 0, cy: 0, r: R0, fill: "none", stroke: "#24150c", "stroke-width": 16 }, rot); el("circle", { cx: 0, cy: 0, r: R0, fill: "none", stroke: BAMBOO, "stroke-width": 10 }, rot);
        for (let k = 0; k < 8; k++) { const a = (k * PI) / 4; el("line", { x1: 0, y1: 0, x2: f2(R0 * cos(a)), y2: f2(R0 * sin(a)), stroke: BAMBOO, "stroke-width": 7 }, rot); }
        el("circle", { cx: 0, cy: 0, r: 16, fill: DARK, ...OUT }, rot);
        const bk = g(part(c, 2, 0, y), { transform: `translate(0,${y})` });
        for (let k = 0; k < 8; k++) { const a = (k * PI) / 4 + PI / 8; el("rect", { x: f2(R0 * cos(a) - 14), y: f2(R0 * sin(a) - 12), width: 28, height: 24, rx: 5, fill: "#9fbf52", ...OUT, "stroke-width": 3 }, bk); }
        const tr = part(c, 3, 110, y - R0);
        el("path", { d: `M 40 ${y - R0 - 10} L 260 ${y - R0 + 30}`, stroke: "#24150c", "stroke-width": 24, "stroke-linecap": "round" }, tr);
        el("path", { d: `M 40 ${y - R0 - 10} L 260 ${y - R0 + 30}`, stroke: "#9fbf52", "stroke-width": 16, "stroke-linecap": "round" }, tr);
        o._spin = [{ node: rot, x: 0, y, speed: 70 }, { node: bk, x: 0, y, speed: 70 }];
        return true;
      }
      case "windmill": {
        const h = 380;
        pole(S, part(c, 0, 0, 0), 0, 6, 0, -h, 14, BAMBOO);
        el("circle", { cx: 0, cy: -h, r: 20, fill: S.mat(WOOD), ...OUT }, part(c, 1, 0, -h));
        const bl = part(c, 2, 0, -h), rot = g(bl, { transform: `translate(0,${-h})` });
        for (let k = 0; k < 4; k++) { const gg = g(rot, { transform: `rotate(${k * 90})` }); el("path", { d: "M 0 -10 L 0 -170 L 50 -150 L 40 -24 Z", fill: S.mat(k % 2 ? "#f2ead8" : "#e0d0b0"), ...OUT, "stroke-width": 3 }, gg); }
        el("circle", { cx: 0, cy: -h, r: 12, fill: DARK }, bl);
        el("path", { d: `M 0 ${-h} L -120 ${-h + 10} L -150 ${-h - 30} L -150 ${-h + 40} Z`, fill: S.mat("#d0473a"), ...OUT, "stroke-width": 3 }, part(c, 3, -100, -h));
        o._spin = [{ node: rot, x: 0, y: -h, speed: 220 }];
        return true;
      }
      case "pond": {
        const w = o.w ?? 400, dep = 120;
        el("path", { d: `M ${-w / 2} 0 Q ${-w / 2 + 30} ${dep} 0 ${dep} Q ${w / 2 - 30} ${dep} ${w / 2} 0 Z`, fill: "#4a3020", ...OUT }, part(c, 0, 0, dep / 2));
        const st = part(c, 1, 0, 0); for (let x = -w / 2 - 10; x <= w / 2 + 10; x += 46) if (Math.abs(x) > w / 2 - 60) el("ellipse", { cx: x, cy: -6, rx: 26, ry: 16, fill: S.mat(STONE), ...OUT, "stroke-width": 3 }, st);
        const wt = part(c, 2, 0, dep, true);
        el("path", { d: `M ${-w / 2 + 14} 8 Q ${-w / 2 + 40} ${dep - 14} 0 ${dep - 14} Q ${w / 2 - 40} ${dep - 14} ${w / 2 - 14} 8 Z`, fill: WATER, opacity: 0.9 }, wt);
        waves(wt, -w / 2 + 30, w / 2 - 50, 14, "#bfe4fa", 5);
        const lo = part(c, 3, 40, 0);
        el("ellipse", { cx: -50, cy: 8, rx: 40, ry: 10, fill: "#4d9a3a", ...OUT, "stroke-width": 2.5 }, lo);
        el("path", { d: "M 40 6 q -18 -30 0 -50 q 18 20 0 50 Z M 40 6 q -34 -16 -30 -40 q 22 10 30 40 Z M 40 6 q 34 -16 30 -40 q -22 10 -30 40 Z", fill: "#f29ab8", ...OUT, "stroke-width": 2.5 }, lo);
        return true;
      }
      case "canal": {
        const w = o.w ?? 400;
        el("rect", { x: -w / 2, y: -4, width: w, height: 60, rx: 22, fill: "#4a3020", ...OUT, "stroke-width": 3 }, part(c, 0, 0, 20));
        const wt = part(c, 1, -w / 2, 20); el("rect", { x: -w / 2 + 6, y: 6, width: w - 12, height: 40, rx: 18, fill: WATER }, wt); waves(wt, -w / 2 + 20, w / 2 - 40, 12, "#bfe4fa", 4);
        const pl = part(c, 2, 0, 0); for (const x of [-w / 4, w / 4]) el("rect", { x: x - 40, y: -12, width: 80, height: 14, rx: 4, fill: S.mat(WOOD, true), ...OUT, "stroke-width": 3 }, pl);
        return true;
      }
      case "moat": {
        const w = o.w ?? 200, dep = 160;
        el("path", { d: `M ${-w / 2} 0 L ${-w / 2 + 20} ${dep} L ${w / 2 - 20} ${dep} L ${w / 2} 0 Z`, fill: "#3a2416", ...OUT }, part(c, 0, 0, dep / 2));
        const wt = part(c, 1, 0, dep, true); el("path", { d: `M ${-w / 2 + 8} 20 L ${-w / 2 + 24} ${dep - 6} L ${w / 2 - 24} ${dep - 6} L ${w / 2 - 8} 20 Z`, fill: WATER, opacity: 0.9 }, wt); waves(wt, -w / 2 + 10, w / 2 - 40, 24, "#bfe4fa", 4);
        const sp = part(c, 2, 0, dep); for (let x = -w / 2 + 40; x < w / 2 - 20; x += 36) el("path", { d: `M ${x - 10} ${dep} L ${x} ${dep - 60} L ${x + 10} ${dep} Z`, fill: S.mat(BAMBOO2), ...OUT, "stroke-width": 3 }, sp);
        return true;
      }
      case "bridge": {
        const w = o.w ?? 360;
        const ps = part(c, 0, 0, 0); for (const x of [-w / 2 + 20, w / 2 - 20]) pole(S, ps, x, 60, x, -60, 12, WOOD);
        const pl = part(c, 1, 0, -60); box(S, pl, -w / 2, -72, w, 18, WOOD, 4, true); for (let x = -w / 2 + 30; x < w / 2; x += 30) el("line", { x1: x, y1: -72, x2: x, y2: -54, stroke: DARK, "stroke-width": 3 }, pl);
        const rl = part(c, 2, 0, -120); for (const x of [-w / 2 + 20, 0, w / 2 - 20]) pole(S, rl, x, -72, x, -150, 7, BAMBOO); pole(S, rl, -w / 2 + 20, -146, w / 2 - 20, -146, 7, BAMBOO);
        return true;
      }
      case "treehouse": { // on the branches of a tree standing at the same x (tree h ≈ 420)
        const y0 = -300, w = 240;
        box(S, part(c, 0, 0, y0), -w / 2 - 10, y0 - 10, w + 20, 20, WOOD, 4, true);
        const walls = part(c, 1, 0, y0 - 60); box(S, walls, -w / 2, y0 - 130, w, 120, BAMBOO2, 4); box(S, walls, -30, y0 - 104, 60, 50, "#3a2416", 4);
        roof(S, part(c, 2, 0, y0 - 130), 0, y0 - 124, w + 60, 100, THATCH);
        const lad = part(c, 3, -w / 2 - 30, y0 / 2);
        for (const s of [-1, 1]) el("line", { x1: -w / 2 - 30 + s * 20, y1: y0, x2: -w / 2 - 30 + s * 20, y2: 6, stroke: "#8a5a32", "stroke-width": 7 }, lad);
        for (let y = y0 + 30; y < 0; y += 40) el("line", { x1: -w / 2 - 50, y1: y, x2: -w / 2 - 10, y2: y, stroke: "#8a5a32", "stroke-width": 6 }, lad);
        const sw = part(c, 4, w / 2, y0); for (const s of [0, 40]) el("line", { x1: w / 2 + 10 + s, y1: y0, x2: w / 2 + 10 + s, y2: y0 + 190, stroke: "#c8a870", "stroke-width": 4 }, sw); box(S, sw, w / 2 + 2, y0 + 186, 56, 12, WOOD, 3);
        return true;
      }
      case "cage": { // a trap: a bamboo cage propped up on a stick over some bait
        const w = 200, h = 140;
        box(S, part(c, 0, 0, 0), -w / 2, -14, w, 16, WOOD, 4);
        const bars = part(c, 1, 0, -h / 2); for (let x = -w / 2 + 10; x <= w / 2 - 10; x += 26) pole(S, bars, x, -12, x, -h, 5, BAMBOO);
        box(S, part(c, 2, 0, -h), -w / 2 - 6, -h - 14, w + 12, 16, WOOD, 4);
        const dr = part(c, 3, w / 2, -h); el("path", { d: `M ${w / 2} ${-h} L ${w / 2 + 110} ${-h - 60}`, stroke: "#8a5a32", "stroke-width": 8 }, dr); pole(S, dr, w / 2 + 110, 6, w / 2 + 110, -h - 60, 5, DARK);
        const bait = part(c, 4, 0, -20); el("circle", { cx: 0, cy: -34, r: 20, fill: S.mat("#f2c53a"), ...OUT, "stroke-width": 3 }, bait);
        return true;
      }
      case "gong": {
        const fr = part(c, 0, 0, 0); for (const s of [-1, 1]) pole(S, fr, s * 80, 6, s * 80, -260, 10, WOOD); pole(S, fr, -96, -250, 96, -250, 10, WOOD);
        const gg = part(c, 1, 0, -250), sw = g(gg);
        el("line", { x1: 0, y1: -250, x2: 0, y2: -210, stroke: "#3a2416", "stroke-width": 3 }, sw);
        el("circle", { cx: 0, cy: -150, r: 62, fill: S.mat("#d9a845"), ...OUT }, sw); el("circle", { cx: 0, cy: -150, r: 22, fill: S.mat("#b8872a"), ...OUT, "stroke-width": 3 }, sw);
        const st = part(c, 2, 110, -120); pole(S, st, 110, -40, 150, -160, 7, WOOD); el("circle", { cx: 150, cy: -164, r: 14, fill: "#e0322c", ...OUT, "stroke-width": 3 }, st);
        o._gong = { node: sw };
        return true;
      }
      case "torches": {
        const n = o.n ?? 3, w = o.w ?? 300; o._flames = [];
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? 0 : -w / 2 + (i * w) / (n - 1), p = part(c, i, x, 0);
          pole(S, p, x, 6, x, -220, 9, BAMBOO);
          el("path", { d: `M ${x - 16} -220 L ${x + 16} -220 L ${x + 12} -250 L ${x - 12} -250 Z`, fill: "#6a4a2a", ...OUT, "stroke-width": 3 }, p);
          const fl = g(p, { transform: `translate(${x},-250)` });
          el("circle", { cx: 0, cy: -30, r: 60, fill: "#ffcf5a", opacity: 0.25 }, fl);
          el("path", { d: "M -18 0 Q -24 -40 0 -76 Q 24 -40 18 0 Z", fill: "#ff8a2a", ...OUT, "stroke-width": 3 }, fl);
          el("path", { d: "M -8 0 Q -10 -24 0 -44 Q 10 -24 8 0 Z", fill: "#ffe07a" }, fl);
          o._flames.push({ node: fl, x, ph: i * 1.7 });
        }
        return true;
      }
      case "wall": {
        const w = o.w ?? 220, h = o.h ?? 240, rows = 5, bh = h / rows;
        for (let k = 0; k < rows; k++) {
          const p = part(c, k, 0, -k * bh - bh / 2), off = k % 2 ? 30 : 0;
          for (let x = -w / 2 - off; x < w / 2; x += 60) { const x0 = Math.max(-w / 2, x), x1 = Math.min(w / 2, x + 60); if (x1 - x0 < 10) continue; el("rect", { x: x0, y: f2(-(k + 1) * bh), width: x1 - x0, height: f2(bh), fill: S.mat(k % 2 ? "#c0603a" : "#b4573a"), ...OUT, "stroke-width": 3 }, p); }
        }
        return true;
      }
      case "gate": {
        const w = o.w ?? 220, h = 240;
        const ps = part(c, 0, 0, 0); for (const s of [-1, 1]) pole(S, ps, s * (w / 2 + 12), 6, s * (w / 2 + 12), -h - 30, 16, WOOD);
        for (const [k, s] of [[1, -1], [2, 1]]) { const p = part(c, k, s * (w / 2), -h / 2); el("rect", { x: s < 0 ? -w / 2 : 0, y: -h, width: w / 2, height: h, fill: S.mat(BAMBOO2), ...OUT }, p); for (let x = 22; x < w / 2; x += 22) el("line", { x1: s * x, y1: -h + 6, x2: s * x, y2: -6, stroke: shade(BAMBOO2, -0.3), "stroke-width": 3 }, p); }
        box(S, part(c, 3, 0, -h / 2), -w / 2 - 30, -h / 2 - 12, w + 60, 24, DARK, 6);
        return true;
      }
      case "roof_ties": { // ropes over the house roof (a lamp_house at the same x), weighed down by stones, props
        const rp = part(c, 0, 0, -200);
        for (const x of [-140, 0, 140]) { el("path", { d: `M ${x - 250} -10 Q ${x} -700 ${x + 250} -10`, stroke: "#24150c", "stroke-width": 11, fill: "none" }, rp); el("path", { d: `M ${x - 250} -10 Q ${x} -700 ${x + 250} -10`, stroke: "#d8b878", "stroke-width": 6, fill: "none" }, rp); }
        const st = part(c, 1, 0, 0); for (const x of [-390, -250, -110, 110, 250, 390]) el("ellipse", { cx: x, cy: -18, rx: 30, ry: 20, fill: S.mat(STONE), ...OUT, "stroke-width": 3 }, st);
        const pr = part(c, 2, 0, -120); for (const s of [-1, 1]) pole(S, pr, s * 330, 6, s * 215, -200, 12, WOOD);
        return true;
      }
      case "shade_house": {
        const w = o.w ?? 420, h = 260;
        const fr = part(c, 0, 0, 0); for (const x of [-w / 2, 0, w / 2]) pole(S, fr, x, 6, x, -h, 8, BAMBOO); el("path", { d: `M ${-w / 2} ${-h} Q 0 ${-h - 90} ${w / 2} ${-h}`, stroke: BAMBOO, "stroke-width": 8, fill: "none" }, fr);
        const cv = part(c, 1, 0, -h); el("path", { d: `M ${-w / 2} 0 L ${-w / 2} ${-h} Q 0 ${-h - 90} ${w / 2} ${-h} L ${w / 2} 0 Z`, fill: "#e8f2f0", opacity: 0.55, ...OUT, "stroke-width": 3 }, cv);
        for (let x = -w / 2 + 40; x < w / 2; x += 40) el("line", { x1: x, y1: -h - 40 * (1 - ((2 * x) / w) ** 2), x2: x, y2: 0, stroke: "#c8d8d4", "stroke-width": 2 }, cv);
        el("rect", { x: w / 2 - 90, y: -150, width: 70, height: 150, fill: "#d8e8e4", opacity: 0.8, ...OUT, "stroke-width": 3 }, part(c, 2, w / 2 - 55, -75));
        return true;
      }
      case "well": {
        const ring = part(c, 0, 0, -40); box(S, ring, -80, -90, 160, 96, STONE, 10); for (let y = -70; y < 0; y += 24) el("line", { x1: -80, y1: y, x2: 80, y2: y, stroke: shade(STONE, -0.3), "stroke-width": 3 }, ring);
        el("ellipse", { cx: 0, cy: -90, rx: 70, ry: 14, fill: "#1e3a5a" }, ring);
        const ps = part(c, 1, 0, -90); for (const s of [-1, 1]) pole(S, ps, s * 90, -40, s * 90, -280, 9, WOOD);
        roof(S, part(c, 2, 0, -280), 0, -270, 260, 80, THATCH);
        const pu = part(c, 3, 0, -240); pole(S, pu, -90, -240, 90, -240, 7, WOOD); el("line", { x1: 0, y1: -240, x2: 0, y2: -150, stroke: "#c8a870", "stroke-width": 3 }, pu); box(S, pu, -20, -152, 40, 34, "#6a8ab0", 5);
        return true;
      }
      case "drip": { // a perforated bamboo pipe along the field; water drips from it
        const w = o.w ?? 420, n = 4; o._drips = [];
        for (let k = 0; k < n; k++) { const x0 = -w / 2 + (k * w) / n, p = part(c, k, x0 + w / n / 2, -30); el("rect", { x: x0, y: -40, width: w / n + 2, height: 18, rx: 8, fill: S.mat("#9fbf52"), ...OUT, "stroke-width": 3 }, p); const dr = g(p); o._drips.push({ node: dr, x: x0 + w / n / 2, ph: k * 0.37 }); el("path", { d: "M 0 0 q -6 10 0 14 q 6 -4 0 -14 Z", fill: "#5ab0e8" }, dr); }
        return true;
      }
      case "bowls": { // bowls of water under the cake table's legs (ants cannot cross)
        for (const [k, x] of [[0, -94], [1, 98]]) { const p = part(c, k, x, 0); el("path", { d: `M ${x - 34} -30 L ${x + 34} -30 Q ${x + 30} 4 ${x} 4 Q ${x - 30} 4 ${x - 34} -30 Z`, fill: S.mat("#e8e0d0"), ...OUT, "stroke-width": 3 }, p); el("ellipse", { cx: x, cy: -28, rx: 30, ry: 6, fill: WATER }, p); }
        return true;
      }
      case "rod": {
        pole(S, part(c, 0, 0, 0), 0, 6, 0, -460, 10, BAMBOO);
        el("path", { d: "M -8 -460 L 0 -520 L 8 -460 Z", fill: S.mat("#c0c4ca"), ...OUT, "stroke-width": 3 }, part(c, 1, 0, -470));
        el("path", { d: "M 6 -456 Q 30 -200 20 0", stroke: "#c07a3a", "stroke-width": 5, fill: "none" }, part(c, 2, 20, -230));
        el("path", { d: "M 20 0 L 20 260 M 0 260 L 40 260", stroke: "#c07a3a", "stroke-width": 7, fill: "none" }, part(c, 3, 20, 130));
        return true;
      }
      case "decoy": { // a fake owl on a post (mice and birds keep away)
        pole(S, part(c, 0, 0, 0), 0, 6, 0, -220, 10, WOOD);
        const ow = part(c, 1, 0, -280); el("ellipse", { cx: 0, cy: -290, rx: 56, ry: 74, fill: S.mat("#8a6a4a"), ...OUT }, ow); el("path", { d: "M -50 -350 l 10 -30 l 20 24 M 50 -350 l -10 -30 l -20 24", fill: "#8a6a4a", ...OUT, "stroke-width": 3 }, ow); el("path", { d: "M -8 -300 L 0 -284 L 8 -300 Z", fill: "#f2b134", ...OUT, "stroke-width": 2 }, ow);
        const ey = part(c, 2, 0, -320); for (const s of [-1, 1]) { el("circle", { cx: s * 24, cy: -320, r: 20, fill: "#ffe07a", ...OUT, "stroke-width": 3 }, ey); el("circle", { cx: s * 24, cy: -320, r: 9, fill: "#1a1410" }, ey); }
        return true;
      }
      case "slide": { // down from the watchtower's floor (a tower at the same x, h 380)
        const rl = part(c, 0, 120, -190); for (const dy of [0, -26]) el("path", { d: `M 70 ${-380 + dy} Q 200 ${-200 + dy} 330 ${-10 + dy}`, stroke: "#24150c", "stroke-width": 12, fill: "none" }, rl);
        el("path", { d: "M 70 -380 Q 200 -200 330 -10 L 330 -36 Q 200 -226 70 -406 Z", fill: S.mat("#e0322c"), ...OUT }, part(c, 1, 200, -200));
        return true;
      }
      case "springboard": {
        const sp = part(c, 0, 0, -30); el("path", { d: "M -20 0 l 40 -10 l -40 -10 l 40 -10 l -40 -10 l 40 -10", stroke: "#9aa4ad", "stroke-width": 7, fill: "none" }, sp);
        box(S, part(c, 1, 0, -66), -130, -76, 260, 18, WOOD, 6, true);
        return true;
      }
      case "trapdoor": {
        el("rect", { x: -90, y: -6, width: 180, height: 20, fill: "#3a2416" }, part(c, 0, 0, 0));
        const dr = part(c, 1, 0, 0); box(S, dr, -84, -12, 168, 14, WOOD, 3, true); for (const x of [-40, 40]) el("line", { x1: x, y1: -12, x2: x, y2: 2, stroke: DARK, "stroke-width": 3 }, dr);
        return true;
      }
      case "rain_roof": {
        const w = o.w ?? 420, h = 280;
        const ps = part(c, 0, 0, 0); for (const x of [-w / 2 + 10, w / 2 - 10]) pole(S, ps, x, 6, x, -h, 10, BAMBOO);
        const rf = part(c, 1, 0, -h); el("path", { d: `M ${-w / 2 - 40} ${-h + 20} L ${-w / 2 + 20} ${-h - 50} L ${w / 2 - 20} ${-h - 50} L ${w / 2 + 40} ${-h + 20} Z`, fill: S.mat(THATCH), ...OUT }, rf);
        for (let x = -w / 2; x < w / 2; x += 34) el("line", { x1: x, y1: -h - 46, x2: x - 10, y2: -h + 16, stroke: shade(THATCH, -0.25), "stroke-width": 3 }, rf);
        return true;
      }
      case "kite": { // a hawk-shaped kite tied to a pole: birds keep away
        const ps = part(c, 0, 0, 0); pole(S, ps, 0, 6, 0, -160, 8, WOOD); el("path", { d: "M 0 -160 Q 120 -360 180 -560", stroke: "#c8b890", "stroke-width": 2.5, fill: "none" }, ps);
        const kt = part(c, 1, 180, -580), k = g(kt, { transform: "translate(180,-580)" });
        el("path", { d: "M 0 -10 C -60 -40 -140 -30 -170 0 C -110 -6 -60 6 0 20 C 60 6 110 -6 170 0 C 140 -30 60 -40 0 -10 Z", fill: S.mat("#6a4a32"), ...OUT }, k);
        el("path", { d: "M -14 14 L 0 70 L 14 14 Z", fill: "#6a4a32", ...OUT, "stroke-width": 3 }, k); el("circle", { cx: 0, cy: -8, r: 14, fill: "#f2ead8", ...OUT, "stroke-width": 2.5 }, k); el("circle", { cx: 4, cy: -10, r: 4, fill: "#1a1410" }, k);
        o._kite = { node: k };
        return true;
      }
      case "windbreak": {
        const w = o.w ?? 320, h = 280;
        const ps = part(c, 0, 0, 0); for (const x of [-w / 2, 0, w / 2]) pole(S, ps, x, 6, x, -h, 10, WOOD);
        const mt = part(c, 1, 0, -h / 2); el("rect", { x: -w / 2, y: -h + 10, width: w, height: h - 30, fill: S.mat("#d9b87a"), ...OUT }, mt);
        const ls = []; for (let y = -h + 30; y < -20; y += 20) ls.push(`M ${-w / 2} ${y} L ${w / 2} ${y}`); for (let x = -w / 2 + 20; x < w / 2; x += 20) ls.push(`M ${x} ${-h + 10} L ${x} -20`);
        el("path", { d: ls.join(" "), stroke: "#b8955a", "stroke-width": 2, fill: "none" }, mt);
        return true;
      }
    }
    return false;
  }

  /** Per frame: wheels and blades turning, rags and kites flapping, flames, drips, the flood rising. */
  function tick(o, node, t) {
    if (o.lift && node.dataset.base) { // floating up with the flood: lift [at, dur, dy]
      const [x, y, sx, sy] = JSON.parse(node.dataset.base), [at, dur, dy] = o.lift, k = EASE.inOut(seg(t, at, at + dur));
      node.setAttribute("transform", `translate(${x},${f2(y - dy * k + (k > 0 ? 4 * sin(t * 2.6) : 0))}) scale(${sx},${sy})`);
    }
    if (o._spin) for (const s of o._spin) { const on = o.spin === undefined ? 0 : o.spin; const a = t < on ? 0 : (t - on) * s.speed; s.node.setAttribute("transform", `translate(${s.x},${s.y}) rotate(${f2(a)})`); }
    if (o._flap) for (const s of o._flap) s.node.setAttribute("transform", `translate(${s.x},${s.y}) rotate(${f2(s.ph * 10 * sin(t * 7 + s.ph))})`);
    if (o._flames) for (const s of o._flames) s.node.setAttribute("transform", `translate(${s.x},-250) scale(${f2(1 + 0.08 * sin(t * 13 + s.ph))},${f2(1 + 0.14 * sin(t * 9 + s.ph))})`);
    if (o._kite) o._kite.node.setAttribute("transform", `translate(${f2(180 + 14 * sin(t * 1.7))},${f2(-580 + 10 * sin(t * 2.3))}) rotate(${f2(6 * sin(t * 2.1))})`);
    if (o._drips) for (const s of o._drips) { const u = ((t + s.ph) % 0.6) / 0.6; s.node.setAttribute("transform", `translate(${f2(s.x)},${f2(-22 + u * 40)})`); s.node.setAttribute("opacity", f2(1 - u)); }
    if (o._gong) { let a = 0; for (const at of o.ring || []) if (t >= at) a = 14 * Math.exp(-(t - at) * 2.5) * sin((t - at) * 18); o._gong.node.setAttribute("transform", `rotate(${f2(a)} 0 -250)`); }
    if (o._flood) { const [at, dur] = o.rise || [-1, 0.001]; const k = EASE.inOut ? EASE.inOut(seg(t, at, at + dur)) : seg(t, at, at + dur); const lv = o._flood.lv, y = lv * (1 - k); o._flood.node.setAttribute("transform", `translate(${f2(20 * sin(t * 1.3))},${f2(y + 3 * sin(t * 2.6))})`); }
  }

  WA.cutbuild = { object, tick };
})();
