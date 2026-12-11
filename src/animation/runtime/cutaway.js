/*
 * Cutaway sets (Shorts "nâng cấp liên tục", 11/12/2026): the ground cut open like a slice of
 * cake, so the field above and the burrows below are seen at once, and the things a family
 * builds bit by bit, each popping in with a bounce when it is added (`pop`), staying after.
 *
 *   set: { name: "cutaway", soil: "#b07a4c" }   grass edge at y 0, soil down to y 3000
 *   objects (with from / until / pop like every set object):
 *     melons { w }              a melon patch: vines, leaves and striped watermelons
 *     melon { size }            one watermelon on the ground (size 1 = a child's armful)
 *     fence_old { w }           a few thin sticks with gaps (the mice get through)
 *     fence { w, h }            a thick bamboo palisade
 *     net { w, depth }          a wire net buried under the fence
 *     slick { w, h }            the fence wrapped in smooth bamboo, shining
 *     chime { w, h }            a pole and a line of shells over the fence (`ring`: [at…] they jingle)
 *     tunnel { pts, r, grow }   a burrow: points [[x,y]…] from the surface down; grow [at, dur] digs it
 *     mound { }                 the heap of earth at a burrow's mouth
 *     lamp_house { }            the family's thatched house, its window lit at night
 *     pipe { pts }              a water jar and a bamboo pipe from it down into the earth
 *     water { pts, r, grow }    water rushing down a burrow
 *     tower { h }               a bamboo watchtower (a cat can sit on its floor at y -h)
 *     cellar { w, h }           a secret melon cellar under the patch, lamp-lit, with a ladder
 *     stall { w, text }         a melon stand with an awning and a sign ("BÁN DƯA")
 *
 *   …and the build library in cutbuild.js (scarecrow, coop, bunker, waterwheel, flood…).
 *
 *   steps: [at…]  built piece by piece (12/2026): piece k pops in at steps[k] (a stake per hammer
 *                 blow, a wrap of bamboo, a shell…); pieces past the list are there from the start.
 *                 fence: stakes then rails · net: unrolls · slick: 4 wraps then the shine ·
 *                 chime: pole then shells · tower: legs, braces, floor, roof, flag · cellar: hole,
 *                 shelves, lamp, ladder · stall: posts, counter, slices, awning, sign · pipe: jar, joints
 */
(function () {
  const { el, g, f2, shade, rand, hash, OUT, seg, smooth, EASE } = WA.core;
  const X0 = -6000, X1 = 20000, DEEP = 3000;

  function set(S, opts) {
    const G = S.layer("ground"), R = rand(opts.seed ?? 7), night = S.time === "night";
    const soil = opts.soil || (night ? "#5e4632" : "#b07a4c");
    el("rect", { x: X0, y: 0, width: X1 - X0, height: DEEP, fill: S.grad(soil, shade(soil, -0.3), 0.7) }, G);
    // Bands of earth, darker the deeper, and pebbles scattered through them.
    for (let i = 0; i < 6; i++) {
      const y = 260 + i * 300 + R() * 60;
      el("path", { d: `M ${X0} ${f2(y)} C ${X0 / 2} ${f2(y - 40)} 0 ${f2(y + 40)} ${X1} ${f2(y)} L ${X1} ${f2(y + 140)} L ${X0} ${f2(y + 140)} Z`, fill: shade(soil, -0.06 - i * 0.025), opacity: 0.5 }, G);
    }
    const dots = [];
    for (let i = 0; i < 900; i++) {
      const x = -2500 + R() * 6000, y = 60 + R() * 2200, r = 4 + R() * 9;
      dots.push(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(r * 1.3)}" ry="${f2(r)}" fill="${shade(soil, R() < 0.5 ? 0.16 : -0.2)}" opacity="0.8"/>`);
    }
    G.insertAdjacentHTML("beforeend", dots.join(""));
    // The grass edge: a green band on top with tufts, and roots hanging into the soil.
    const grass = night ? "#3d5a32" : "#6fae3e";
    el("path", { d: `M ${X0} -8 L ${X1} -8 L ${X1} 26 L ${X0} 26 Z`, fill: grass }, G);
    const tufts = [];
    for (let x = -2500; x < 3500; x += 26 + R() * 20) {
      const h = 14 + R() * 22;
      tufts.push(`<path d="M ${f2(x)} -6 l ${f2(-4)} ${f2(-h)} l ${f2(9)} ${f2(h * 0.7)} l ${f2(5)} ${f2(-h * 0.9)} l ${f2(4)} ${f2(h * 0.9 + 2)} Z" fill="${shade(grass, R() < 0.5 ? 0.12 : -0.12)}"/>`);
    }
    for (let x = -2500; x < 3500; x += 60 + R() * 80) tufts.push(`<path d="M ${f2(x)} 24 q ${f2(6 + R() * 10)} ${f2(20 + R() * 30)} ${f2(-4 + R() * 8)} ${f2(40 + R() * 50)}" stroke="${shade(soil, -0.32)}" stroke-width="3" fill="none" opacity="0.7"/>`);
    G.insertAdjacentHTML("beforeend", tufts.join(""));
    el("path", { d: `M ${X0} 26 L ${X1} 26`, stroke: shade(soil, -0.35), "stroke-width": 6 }, G);
  }

  function melon(S, c, x, s, seed) {
    const r = rand(seed), m = g(c, { transform: `translate(${f2(x)},0) scale(${f2(s)})` });
    el("ellipse", { cx: 0, cy: -44, rx: 66, ry: 48, fill: S.mat("#3f8a32"), ...OUT }, m);
    for (let k = -2; k <= 2; k++) el("path", { d: `M ${k * 22} -90 Q ${k * 30 + (r() - 0.5) * 8} -44 ${k * 22} 2`, stroke: "#245a1e", "stroke-width": 9, fill: "none", opacity: 0.85 }, m);
    el("ellipse", { cx: -22, cy: -70, rx: 18, ry: 9, fill: "#ffffff", opacity: 0.28, transform: "rotate(-24 -22 -70)" }, m);
    el("path", { d: "M 6 -90 q 6 -18 22 -20", stroke: "#5a7a2a", "stroke-width": 5, fill: "none", "stroke-linecap": "round" }, m);
    return m;
  }

  function leaf(c, x, y, s, a, col) {
    el("path", { d: "M 0 0 C 14 -26 44 -30 56 -10 C 48 -2 60 10 44 18 C 26 26 8 16 0 0 Z", fill: col, ...OUT, "stroke-width": 2.5, transform: `translate(${f2(x)},${f2(y)}) rotate(${f2(a)}) scale(${f2(s)})` }, c);
  }

  /** A piece of a thing built step by step: it pops in about (ax, ay) at steps[k] (tick). */
  function part(c, k, ax, ay, unroll) {
    const p = g(c);
    p.dataset.part = k; p.dataset.ax = ax; p.dataset.ay = ay;
    if (unroll) p.dataset.unroll = 1;
    return p;
  }

  function stake(S, c, x, h, w, col, r) {
    const top = -h - r() * 30;
    el("path", { d: `M ${f2(x - w / 2)} 20 L ${f2(x - w / 2)} ${f2(top + w * 0.6)} L ${f2(x)} ${f2(top)} L ${f2(x + w / 2)} ${f2(top + w * 0.6)} L ${f2(x + w / 2)} 20 Z`, fill: S.mat(col), ...OUT, "stroke-width": 3 }, c);
    for (let k = 1; k < 4; k++) el("line", { x1: f2(x - w / 2), y1: f2((top * k) / 4), x2: f2(x + w / 2), y2: f2((top * k) / 4), stroke: shade(col, -0.35), "stroke-width": 3 }, c);
  }

  /** Draw a cutaway object into its group c (already placed at o.x, o.y), or return false. */
  function object(S, o, c) {
    const r = rand(hash(`${o.type}${o.x}`)), night = S.time === "night";
    switch (o.type) {
      case "melons": {
        const w = o.w ?? 500, vine = night ? "#2f5a2a" : "#4d8f34";
        el("path", { d: `M ${-w / 2} -6 C ${-w / 4} -40 ${w / 4} 20 ${w / 2} -10`, stroke: shade(vine, -0.2), "stroke-width": 6, fill: "none" }, c);
        for (let i = 0; i < Math.round(w / 40); i++) leaf(c, -w / 2 + r() * w, -4 - r() * 40, 0.7 + r() * 0.6, -60 + r() * 120 + (r() < 0.5 ? 180 : 0), r() < 0.5 ? vine : shade(vine, 0.15));
        const n = Math.max(1, Math.round(w / 180));
        for (let i = 0; i < n; i++) melon(S, c, -w / 2 + ((i + 0.5) * w) / n + (r() - 0.5) * 40, 0.8 + r() * 0.4, hash(`m${o.x}${i}`));
        for (let i = 0; i < Math.round(w / 70); i++) leaf(c, -w / 2 + r() * w, -2 - r() * 16, 0.6 + r() * 0.5, -40 + r() * 80 + (r() < 0.5 ? 180 : 0), shade(vine, 0.08));
        return true;
      }
      case "melon": melon(S, c, 0, o.size ?? 1, hash(`m1${o.x}`)); return true;
      case "fence_old": {
        const w = o.w ?? 120, h = o.h ?? 190;
        for (let i = 0; i < 3; i++) stake(S, c, -w / 2 + (i * w) / 2, h - 30 + r() * 30, 14, "#a58450", r);
        el("path", { d: `M ${-w / 2 - 20} ${-h * 0.55} L ${w / 2 + 20} ${-h * 0.62}`, stroke: S.mat("#8a6a3a"), "stroke-width": 9, "stroke-linecap": "round" }, c);
        return true;
      }
      case "fence": {
        const w = o.w ?? 130, h = o.h ?? 250, n = Math.round(w / 22);
        for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); stake(S, part(c, i, x, 20), x, h, 30, i % 2 ? "#c9a95a" : "#b89448", r); }
        const rails = part(c, n, 0, -h / 2);
        for (const y of [-h * 0.3, -h * 0.72]) el("rect", { x: -w / 2 - 26, y: f2(y - 9), width: w + 52, height: 18, rx: 8, fill: S.mat("#8a6a3a", true), ...OUT, "stroke-width": 3 }, rails);
        return true;
      }
      case "net": {
        const w = o.w ?? 170, d = o.depth ?? 360, wire = "#8f98a3";
        c = part(c, 0, 0, 26, true);
        el("rect", { x: -w / 2, y: 26, width: w, height: d, fill: "#3a2a1e", opacity: 0.18 }, c);
        const lines = [];
        for (let x = -w / 2; x <= w / 2 + 1; x += 24) lines.push(`M ${f2(x)} 26 L ${f2(x)} ${f2(26 + d)}`);
        for (let y = 26; y <= 26 + d + 1; y += 24) lines.push(`M ${f2(-w / 2)} ${f2(y)} L ${f2(w / 2)} ${f2(y)}`);
        el("path", { d: lines.join(" "), stroke: wire, "stroke-width": 4, fill: "none" }, c);
        el("rect", { x: -w / 2, y: 26, width: w, height: d, fill: "none", stroke: shade(wire, -0.35), "stroke-width": 7 }, c);
        return true;
      }
      case "slick": {
        const w = o.w ?? 150, h = o.h ?? 250;
        // four wraps of split bamboo from the ground up, then the shine
        for (let k = 0; k < 4; k++) {
          const y0 = 20 - ((k + 1) * (h + 30)) / 4, hh = (h + 30) / 4;
          const p = part(c, k, 0, y0 + hh / 2);
          el("rect", { x: -w / 2, y: f2(y0), width: w, height: f2(hh + 2), rx: k === 3 ? 22 : 6, fill: S.mat("#8fc45a"), ...OUT }, p);
          el("line", { x1: -w / 2, y1: f2(y0 + hh), x2: w / 2, y2: f2(y0 + hh), stroke: "#5e8f34", "stroke-width": 5 }, p);
        }
        c = part(c, 4, 0, -h / 2);
        // shine: long white streaks and a drip
        el("rect", { x: -w / 2 + 16, y: -h + 10, width: 14, height: h - 30, rx: 7, fill: "#ffffff", opacity: 0.7 }, c);
        el("rect", { x: -w / 2 + 40, y: -h + 30, width: 6, height: h * 0.5, rx: 3, fill: "#ffffff", opacity: 0.5 }, c);
        el("path", { d: `M ${w / 2 - 30} ${-h * 0.4} q 8 16 0 26 q -8 -10 0 -26 Z`, fill: "#ffffff", opacity: 0.75 }, c);
        return true;
      }
      case "chime": {
        const w = o.w ?? 200, h = o.h ?? 300;
        const pole = part(c, 0, -w / 2, 20);
        el("rect", { x: -w / 2 - 10, y: -h, width: 16, height: h + 20, fill: S.mat("#7a5a32"), ...OUT, "stroke-width": 3 }, pole);
        el("path", { d: `M ${-w / 2} ${-h + 8} Q 0 ${-h + 40} ${w / 2 + 40} ${-h + 4}`, stroke: "#5a4026", "stroke-width": 4, fill: "none" }, pole);
        o._shells = [];
        for (let i = 0; i < 5; i++) {
          const k = (i + 0.5) / 5, x = -w / 2 + k * (w + 40), y = -h + 8 + Math.sin(Math.PI * k) * 26;
          const sh = g(part(c, i + 1, x, y), { transform: `translate(${f2(x)},${f2(y)})` });
          el("line", { x1: 0, y1: 0, x2: 0, y2: 40, stroke: "#5a4026", "stroke-width": 3 }, sh);
          el("path", { d: "M -16 40 Q 0 30 16 40 Q 18 64 0 74 Q -18 64 -16 40 Z", fill: S.mat(i % 2 ? "#f6e6d0" : "#f2d2c0"), ...OUT, "stroke-width": 2.5 }, sh);
          for (let j = -1; j <= 1; j++) el("line", { x1: j * 6, y1: 44, x2: j * 4, y2: 70, stroke: "#c8a890", "stroke-width": 2 }, sh);
          o._shells.push({ node: sh, x, y, phase: i * 1.3 });
        }
        return true;
      }
      case "tunnel": {
        const pts = o.pts || [[0, 0], [0, 200]], rr = o.r ?? 46;
        const d = pts.map((p, i) => `${i ? "L" : "M"} ${f2(p[0])} ${f2(p[1])}`).join(" ");
        el("path", { d, stroke: night ? "#2a1c12" : "#4a3020", "stroke-width": f2(rr * 2), fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", pathLength: 1, "data-grow": 1 }, c);
        el("path", { d, stroke: night ? "#1c120a" : "#33200f", "stroke-width": f2(rr * 1.5), fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", pathLength: 1, "data-grow": 1 }, c);
        return true;
      }
      case "mound": {
        el("path", { d: "M -80 4 Q -50 -46 0 -50 Q 50 -46 80 4 Z", fill: S.mat("#8a5e38", true), ...OUT, "stroke-width": 3 }, c);
        for (let i = 0; i < 6; i++) el("circle", { cx: f2(-50 + r() * 100), cy: f2(-10 - r() * 30), r: f2(4 + r() * 5), fill: "#6a4428" }, c);
        return true;
      }
      case "lamp_house": WA.scenery.thatchHouse(S, c, 0, 1, night); return true;
      case "pipe": { // a water jar (chum) on the ground and a bamboo pipe from it down into the earth
        const pts = o.pts || [[60, -60], [60, 300]];
        const d = pts.map((p, i) => `${i ? "L" : "M"} ${f2(p[0])} ${f2(p[1])}`).join(" ");
        el("path", { d, stroke: "#24150c", "stroke-width": 30, fill: "none", "stroke-linejoin": "round" }, c);
        el("path", { d, stroke: "#9fbf52", "stroke-width": 21, fill: "none", "stroke-linejoin": "round" }, c);
        el("path", { d, stroke: "#c9e07a", "stroke-width": 6, fill: "none", "stroke-linejoin": "round", transform: "translate(-5,0)" }, c);
        const joints = part(c, 1, pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i]; el("rect", { x: x - 16, y: y - 5, width: 32, height: 10, rx: 4, fill: "#6e8a2e" }, joints); }
        const jar = part(c, 0, 0, 0);
        el("path", { d: "M -70 0 Q -90 -80 -50 -120 L 50 -120 Q 90 -80 70 0 Z", fill: S.mat("#8a5634"), ...OUT }, jar); // the jar
        el("ellipse", { cx: 0, cy: -120, rx: 52, ry: 12, fill: "#4a8ec0", ...OUT, "stroke-width": 3 }, jar);
        el("path", { d: "M -60 -60 Q 0 -48 60 -60", stroke: "#6a3e22", "stroke-width": 4, fill: "none" }, jar);
        return true;
      }
      case "water": { // water running down a burrow (grow: [at, dur])
        const pts = o.pts || [[0, 0], [0, 200]], rr = (o.r ?? 46) * 0.8;
        const d = pts.map((p, i) => `${i ? "L" : "M"} ${f2(p[0])} ${f2(p[1])}`).join(" ");
        el("path", { d, stroke: "#3d8fd0", "stroke-width": f2(rr * 2), fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", pathLength: 1, "data-grow": 1, opacity: 0.92 }, c);
        el("path", { d, stroke: "#9fd4f5", "stroke-width": f2(rr * 0.5), fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", pathLength: 1, "data-grow": 1, opacity: 0.8, "stroke-dasharray": "0.03 0.05" }, c);
        return true;
      }
      case "tower": { // a bamboo watchtower with a thatched lid; something can sit on its floor (y -h)
        const h = o.h ?? 380, w = 150;
        const legs = part(c, 0, 0, 10), braces = part(c, 1, 0, -h / 2), floor = part(c, 2, 0, -h), roof = part(c, 3, 0, -h), flag = part(c, 4, 0, -h - 220);
        for (const s of [-1, 1]) el("path", { d: `M ${s * w * 0.62} 10 L ${s * w * 0.42} ${-h}`, stroke: "#24150c", "stroke-width": 22, "stroke-linecap": "round" }, legs);
        for (const s of [-1, 1]) el("path", { d: `M ${s * w * 0.62} 10 L ${s * w * 0.42} ${-h}`, stroke: "#b89448", "stroke-width": 14, "stroke-linecap": "round" }, legs);
        for (let k = 1; k < 4; k++) { const y = (-h * k) / 4, x = w * (0.62 - 0.2 * (k / 4)); el("line", { x1: -x, y1: y, x2: x, y2: y + 40, stroke: "#9a7a3a", "stroke-width": 8 }, braces); el("line", { x1: x, y1: y, x2: -x, y2: y + 40, stroke: "#9a7a3a", "stroke-width": 8 }, braces); }
        el("rect", { x: -w * 0.62, y: -h - 6, width: w * 1.24, height: 20, rx: 6, fill: S.mat("#8a6a3a", true), ...OUT }, floor); // floor
        for (const s of [-1, 1]) el("rect", { x: s * w * 0.55 - 6, y: -h - 150, width: 12, height: 150, fill: "#8a6a3a", ...OUT, "stroke-width": 3 }, roof);
        el("path", { d: `M ${-w * 0.85} ${-h - 140} L 0 ${-h - 220} L ${w * 0.85} ${-h - 140} Z`, fill: S.mat(night ? "#9a7a3e" : "#c9a050"), ...OUT }, roof);
        el("path", { d: `M 0 ${-h - 220} L 0 ${-h - 290}`, stroke: "#5a4026", "stroke-width": 5 }, flag);
        el("path", { d: `M 0 ${-h - 290} L 56 ${-h - 272} L 0 ${-h - 254} Z`, fill: "#e0322c", ...OUT, "stroke-width": 3 }, flag); // a little flag
        return true;
      }
      case "cellar": { // a secret melon cellar under the patch: lit by an oil lamp, melons on shelves, a ladder up
        const w = o.w ?? 380, top = 70, h = o.h ?? 250, c0 = c;
        const cy0 = top + h / 2;
        c = part(c0, 0, 0, cy0);
        el("rect", { x: -w / 2 - 14, y: top - 14, width: w + 28, height: h + 28, rx: 40, fill: "#3a2416" }, c);
        el("rect", { x: -w / 2, y: top, width: w, height: h, rx: 32, fill: S.grad("#f2c27a", "#b9783e", 0.9) }, c);
        el("circle", { cx: 0, cy: top + 60, r: 120, fill: "#fff3c0", opacity: 0.35 }, c); // lamplight
        c = part(c0, 1, 0, cy0);
        for (const y of [top + 120, top + h - 10]) el("rect", { x: -w / 2 + 20, y, width: w - 120, height: 12, rx: 4, fill: "#7a4f30", ...OUT, "stroke-width": 3 }, c);
        for (let i = 0; i < 4; i++) melon(S, c, -w / 2 + 70 + i * 62, 0.42, hash(`cel${i}`)).setAttribute("transform", `translate(${f2(-w / 2 + 70 + i * 62)},${top + 120}) scale(0.42)`);
        for (let i = 0; i < 3; i++) melon(S, c, 0, 0.5, hash(`cel2${i}`)).setAttribute("transform", `translate(${f2(-w / 2 + 80 + i * 76)},${top + h - 10}) scale(0.5)`);
        // the lamp hanging from the ceiling
        c = part(c0, 2, 0, top);
        el("line", { x1: 0, y1: top, x2: 0, y2: top + 34, stroke: "#3a2416", "stroke-width": 3 }, c);
        el("path", { d: `M -14 ${top + 34} L 14 ${top + 34} L 10 ${top + 66} L -10 ${top + 66} Z`, fill: "#ffd77a", ...OUT, "stroke-width": 3 }, c);
        el("circle", { class: "glow", cx: 0, cy: top + 52, r: 30, fill: "#ffd77a", opacity: 0.5 }, c);
        // the ladder up to a trapdoor
        const lx = w / 2 - 60;
        c = part(c0, 3, lx, top + h);
        for (const s of [-1, 1]) el("line", { x1: lx + s * 22, y1: -4, x2: lx + s * 22, y2: top + h - 4, stroke: "#8a5a32", "stroke-width": 8 }, c);
        for (let y = top - 40; y < top + h; y += 38) el("line", { x1: lx - 22, y1: y, x2: lx + 22, y2: y, stroke: "#8a5a32", "stroke-width": 7 }, c);
        return true;
      }
      case "stall": { // a little melon stand with a sign
        const w = o.w ?? 220, c0 = c;
        c = part(c0, 0, 0, 0);
        for (const s of [-1, 1]) el("rect", { x: s * (w / 2 - 14) - 6, y: -230, width: 12, height: 230, fill: "#7a5a32", ...OUT, "stroke-width": 3 }, c);
        c = part(c0, 1, 0, 0);
        el("rect", { x: -w / 2, y: -110, width: w, height: 22, rx: 6, fill: S.mat("#a8743e", true), ...OUT }, c);
        el("rect", { x: -w / 2 + 10, y: -88, width: w - 20, height: 88, fill: "#c99a5a", ...OUT, "stroke-width": 3 }, c);
        c = part(c0, 2, 0, -110);
        for (let i = 0; i < 3; i++) { // melon slices on the counter
          const x = -w / 2 + 40 + i * ((w - 80) / 2);
          el("path", { d: `M ${x - 30} -110 A 30 30 0 0 1 ${x + 30} -110 Z`, fill: "#e8423c", ...OUT, "stroke-width": 3 }, c);
          el("path", { d: `M ${x - 30} -110 A 30 30 0 0 1 ${x + 30} -110`, stroke: "#3f8a32", "stroke-width": 6, fill: "none" }, c);
          for (let k = -1; k <= 1; k++) el("ellipse", { cx: x + k * 10, cy: -122 + Math.abs(k) * 4, rx: 2.5, ry: 4, fill: "#2a1a0a" }, c);
        }
        // striped awning and the sign
        c = part(c0, 3, 0, -230);
        for (let i = 0; i < 6; i++) el("path", { d: `M ${f2(-w / 2 - 20 + (i * (w + 40)) / 6)} -230 l ${f2((w + 40) / 6)} 0 l 0 34 q ${f2(-(w + 40) / 12)} 16 ${f2(-(w + 40) / 6)} 0 Z`, fill: i % 2 ? "#ffffff" : "#e0322c", ...OUT, "stroke-width": 2.5 }, c);
        c = part(c0, 4, 0, -270);
        el("rect", { x: -w / 2 + 10, y: -300, width: w - 20, height: 62, rx: 10, fill: "#fff6d8", ...OUT }, c);
        const tx = el("text", { x: 0, y: -256, "text-anchor": "middle", "font-family": "Noto Sans, sans-serif", "font-weight": 800, "font-size": 40, fill: "#c0281e" }, c);
        tx.textContent = o.text || "BÁN DƯA";
        return true;
      }
    }
    return WA.cutbuild ? WA.cutbuild.object(S, o, c) : false;
  }

  /** Per frame: popping in with a bounce, burrows digging themselves, shells jingling. */
  function tick(objects, t) {
    for (const { o, node } of objects) {
      if (o.pop && o.from !== undefined && node.dataset.base) {
        const [x, y, sx, sy] = JSON.parse(node.dataset.base);
        // grows with an overshoot, squashing and stretching as it settles (cartoon pop)
        const k = seg(t, o.from, o.from + 0.5), s = k >= 1 ? 1 : k <= 0 ? 0.001 : EASE.backOut(k);
        const sq = k > 0 && k < 1 ? 0.22 * Math.sin(2 * Math.PI * k) * (1 - k) : 0;
        node.setAttribute("transform", `translate(${x},${f2(y)}) scale(${f2(sx * s * (1 + sq))},${f2(sy * s * (1 - sq))})`);
        node.setAttribute("opacity", t < o.from ? 0 : 1);
      }
      if (o.steps) {
        // pieces popping in one by one, each about its own anchor, with a little squash
        for (const p of node.querySelectorAll("[data-part]")) {
          const k = +p.dataset.part, at = o.steps[k];
          if (at === undefined) continue;
          const ax = +p.dataset.ax, ay = +p.dataset.ay, u = seg(t, at, at + 0.32);
          if (t < at) { p.setAttribute("opacity", 0); continue; }
          p.setAttribute("opacity", 1);
          if (u >= 1) { p.removeAttribute("transform"); continue; }
          const s = Math.max(0.001, EASE.backOut(u)), sq = 0.2 * Math.sin(2 * Math.PI * u) * (1 - u);
          const sx = p.dataset.unroll ? 1 : s * (1 + sq), sy = s * (1 - sq);
          p.setAttribute("transform", `translate(${f2(ax)},${f2(ay)}) scale(${f2(sx)},${f2(sy)}) translate(${f2(-ax)},${f2(-ay)})`);
        }
      }
      if (o.grow) {
        const k = smooth(seg(t, o.grow[0], o.grow[0] + o.grow[1]));
        for (const p of node.querySelectorAll("[data-grow]")) { p.setAttribute("stroke-dasharray", "1 1"); p.setAttribute("stroke-dashoffset", f2(1 - Math.max(0.0001, k))); }
      }
      if (WA.cutbuild) WA.cutbuild.tick(o, node, t);
      if (o._shells) {
        // A jingle: a quick swing that dies away after each `ring`; a breeze otherwise.
        let amp = 3;
        for (const at of o.ring || []) if (t >= at) amp = Math.max(amp, 28 * Math.exp(-(t - at) * 2.2));
        for (const s of o._shells) s.node.setAttribute("transform", `translate(${f2(s.x)},${f2(s.y)}) rotate(${f2(amp * Math.sin(t * 14 + s.phase))})`);
      }
    }
  }

  WA.cutaway = { set, object, tick, part, stake, melon, leaf };
})();
