/**
 * Clothes put together from parts, for every era after Văn Lang: a look's outfit
 * { type: "parts", top, inner, lower, belt } instead of one fixed costume. New eras are
 * described with these words (by the era builder, from research), so an era needs no new code
 * unless it brings a garment the parts cannot make.
 *
 *   top:   { cut, color, trim, length, sleeves, pattern }
 *          cut:     chui (áo chui đầu) · canh (áo cánh, cài khuy) · tu_than (áo tứ thân, mở ngực,
 *                   thắt vạt, mặc ngoài yếm) · giao_linh (cổ chéo) · vien_linh (cổ tròn, quan lại) ·
 *                   ngu_than (áo ngũ thân, cổ đứng, cài chéo) · yem (chỉ mặc yếm)
 *          length:  waist · hip · knee · shin · ankle      sleeves: none · short · long · wide
 *          pattern: none · dongson · dragon (rồng, của vua) · flowers · dots
 *   inner: { color }                  the yếm under an open top (tu_than)
 *   lower: { type, color, length }    type: skirt (váy) · pants (quần; length knee = shorts) · loincloth (khố) · none
 *   belt:  { color, ends }            thắt lưng; ends: true = tied, the ends hang in front
 *
 * Headwear (look.headwear): khan_mo_qua · khan_van · khan_xep · non_quai_thao · non_chop ·
 * mu_canh_chuon · binh_thien · khan_chit (khăn chít đầu, đàn ông).
 */
(function () {
  const { el, g, f2, shade, INK, OUT } = WA.core;
  const LEN = { waist: 0, hip: 0.12, knee: 0.38, shin: 0.68, ankle: 0.92 };

  /** Colours and lengths the body needs before it is drawn (legs, arms, skirt, coat tail). */
  function resolve(outfit, look, B, skin) {
    const top = outfit.top || { cut: "canh", color: "#6a4a2a" }, lower = outfit.lower || { type: look.body === "woman" ? "skirt" : "pants", color: "#2e2420" };
    const color = top.color || "#6a4a2a";
    const sleeves = top.sleeves || (top.cut === "yem" ? "none" : "long");
    const legLen = B.thigh + B.shin;
    const pants = lower.type === "pants" ? lower.color || "#2e2a24" : null;
    // A skirt hangs from the hips; a long top hangs over it as a coat tail.
    const skirtL = lower.type === "skirt" ? B.thigh + B.shin * (LEN[lower.length || "ankle"] ?? 0.85) : 0;
    const coatL = ["knee", "shin", "ankle"].includes(top.length) && top.cut !== "yem" ? B.thigh * 0.5 + legLen * (LEN[top.length] - 0.05) : 0;
    return {
      pantsHex: pants || skin,
      // Shorts (pants to the knee): the shins are bare.
      legHex: pants && lower.length !== "knee" ? pants : skin,
      feetHex: shade(skin, -0.1),
      sleeveHex: sleeves === "none" ? skin : color,
      foreHex: sleeves === "long" || sleeves === "wide" ? color : skin,
      wide: sleeves === "wide",
      skirt: skirtL ? { len: skirtL, color: lower.color || "#2e2420" } : null,
      coat: coatL ? { len: coatL, color, trim: top.trim } : null,
      loincloth: lower.type === "loincloth" ? lower.color || "#6a4a2a" : null,
    };
  }

  /** A wide sleeve hangs from the forearm (officials, kings, ceremonial dress). */
  function sleeve(S, elbow, B, color, front) {
    const L = B.fore, w = B.armW;
    el("path", { d: `M ${f2(-w * 0.55)} ${f2(L * 0.15)} L ${f2(-w * 1.4)} ${f2(L * 0.95)} Q ${f2(-w * 0.2)} ${f2(L * 1.15)} ${f2(w * 0.6)} ${f2(L * 0.9)} L ${f2(w * 0.5)} ${f2(L * 0.15)} Z`, fill: S.mat(front ? color : shade(color, -0.25), true), ...OUT }, elbow);
  }

  function pattern(t, kind, w, T, color) {
    const gold = "#f1d08a";
    if (kind === "dongson") WA.human.dongsonBand(t, -w / 2 + 2, w / 2 + 2, -T * 0.2, 16, color);
    if (kind === "dots" || kind === "flowers") for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const x = -w * 0.3 + c * w * 0.28 + (r % 2) * w * 0.14, y = -T * 0.8 + r * T * 0.2;
      if (kind === "dots") el("circle", { cx: f2(x), cy: f2(y), r: 3, fill: gold, opacity: 0.8 }, t);
      else for (let k = 0; k < 5; k++) el("circle", { cx: f2(x + Math.cos(k * 1.256) * 4.5), cy: f2(y + Math.sin(k * 1.256) * 4.5), r: 2.6, fill: gold, opacity: 0.85 }, t);
    }
    if (kind === "dragon") {
      // A dragon coiled on the chest: an S-shaped body (gold, edged in ink) with spines along
      // its back, a head with an eye, a horn and a whisker, and two small clouds.
      const body = `M ${f2(-w * 0.32)} ${f2(-T * 0.18)} C ${f2(-w * 0.5)} ${f2(-T * 0.5)} ${f2(w * 0.36)} ${f2(-T * 0.38)} ${f2(w * 0.22)} ${f2(-T * 0.66)} C ${f2(w * 0.14)} ${f2(-T * 0.82)} ${f2(-w * 0.12)} ${f2(-T * 0.84)} ${f2(-w * 0.06)} ${f2(-T * 0.7)}`;
      el("path", { d: body, stroke: INK, "stroke-width": 10, fill: "none", "stroke-linecap": "round" }, t);
      el("path", { d: body, stroke: gold, "stroke-width": 6.5, fill: "none", "stroke-linecap": "round" }, t);
      const probe = el("path", { d: body, fill: "none" }, t);
      let len = 0;
      try { len = probe.getTotalLength(); } catch { /* not laid out: no spines */ }
      if (len) for (let i = 1; i < 9; i++) {
        const a = probe.getPointAtLength((len * i) / 10), b = probe.getPointAtLength(Math.min(len, (len * i) / 10 + 2));
        const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n;
        el("path", { d: `M ${f2(a.x - dx * 1.2 + nx * 3)} ${f2(a.y - dy * 1.2 + ny * 3)} L ${f2(a.x + nx * 8)} ${f2(a.y + ny * 8)} L ${f2(a.x + dx * 1.2 + nx * 3)} ${f2(a.y + dy * 1.2 + ny * 3)} Z`, fill: "#c0392b", stroke: INK, "stroke-width": 1.2 }, t);
      }
      probe.remove();
      const hx = -w * 0.06, hy = -T * 0.7;
      el("path", { d: `M ${f2(hx - 6)} ${f2(hy - 5)} Q ${f2(hx + 4)} ${f2(hy - 10)} ${f2(hx + 12)} ${f2(hy - 3)} L ${f2(hx + 9)} ${f2(hy + 4)} Q ${f2(hx)} ${f2(hy + 7)} ${f2(hx - 6)} ${f2(hy + 3)} Z`, fill: gold, stroke: INK, "stroke-width": 1.5 }, t);
      el("circle", { cx: f2(hx + 3), cy: f2(hy - 3), r: 1.6, fill: INK }, t);
      el("path", { d: `M ${f2(hx - 3)} ${f2(hy - 6)} q -3 -7 -9 -8 M ${f2(hx + 10)} ${f2(hy + 2)} q 8 2 10 9`, stroke: gold, "stroke-width": 2, fill: "none", "stroke-linecap": "round" }, t);
      for (const [cx2, cy2] of [[w * 0.28, -T * 0.28], [-w * 0.3, -T * 0.6]]) el("path", { d: `M ${f2(cx2 - 8)} ${f2(cy2)} q 0 -6 6 -5 q 2 -5 7 -2 q 6 -1 5 5 Z`, fill: "none", stroke: gold, "stroke-width": 2, opacity: 0.85 }, t);
    }
  }

  /**
   * Today's clothes on a chui top: a shoulder yoke in another colour (top.yoke), a polo collar with
   * a buttoned placket (top.collar: "polo", top.collarColor), a print on the chest (top.print:
   * badge · bear · dino · star, top.printColor). The prints are our own simple drawings, never a
   * brand's character.
   */
  function modern(S, t, top, w, T, look, skin) {
    const front = look.view === "front", color = top.color || "#6a4a2a";
    // Front view: the chest's middle is x 2; three-quarter: the chest is towards +x.
    const mx = front ? 2 : -w * 0.04;
    if (top.yoke && look.appeal) {
      // On the soft tee the yoke is cut to the tee's own outline (a clip), its lower edge a curve.
      const id = S.id("yk"), cxm = front ? 2 : 0, yb = -T + T * 0.17;
      S.addDefs(`<clipPath id="${id}"><path d="${softTop(w, T, look)}"/></clipPath>`);
      const yg = g(t, { "clip-path": `url(#${id})` });
      el("path", { d: `M ${f2(-w)} ${f2(-T - 30)} L ${f2(w)} ${f2(-T - 30)} L ${f2(w)} ${f2(yb)} Q ${f2(cxm)} ${f2(yb - T * 0.14)} ${f2(-w)} ${f2(yb)} Z`, fill: S.mat(top.yoke) }, yg);
      el("path", { d: `M ${f2(w)} ${f2(yb)} Q ${f2(cxm)} ${f2(yb - T * 0.14)} ${f2(-w)} ${f2(yb)}`, stroke: INK, "stroke-width": 2.5, fill: "none" }, yg);
      el("path", { d: softTop(w, T, look), fill: "none", ...OUT }, t);
    } else if (top.yoke) {
      el("path", { d: `M ${f2(-w * 0.46)} ${f2(-T + 6)} Q ${f2(front ? 2 : 0)} ${f2(-T - 14)} ${f2(w * 0.48)} ${f2(-T + 6)} L ${f2(w * 0.49)} ${f2(-T + T * 0.16)} Q ${f2(front ? 2 : 0)} ${f2(-T + T * 0.02)} ${f2(-w * 0.47)} ${f2(-T + T * 0.16)} Z`, fill: S.mat(top.yoke), ...OUT, "stroke-width": 2.5 }, t);
    }
    if (top.collar === "polo") {
      const cc = top.collarColor || shade(color, -0.3);
      // The placket: a strip down from the neck with two buttons.
      const px = front ? 2 : w * 0.16, pw = w * 0.07;
      el("rect", { x: f2(px - pw), y: f2(-T * 0.9), width: f2(pw * 2), height: f2(T * 0.26), rx: 3, fill: S.mat(color), ...OUT, "stroke-width": 2 }, t);
      for (const k of [0.78, 0.7]) el("circle", { cx: f2(px), cy: f2(-T * k), r: 2.4, fill: shade(color, -0.25) }, t);
      if (front) {
        // The open V of skin, then a flap on each side lying on the shoulders, pointing down.
        el("path", { d: `M ${f2(2 - w * 0.12)} ${f2(-T - 2)} L 2 ${f2(-T * 0.88)} L ${f2(2 + w * 0.12)} ${f2(-T - 2)} Z`, fill: S.mat(shade(skin, -0.1)) }, t);
        for (const s of [-1, 1]) el("path", { d: `M ${f2(2 + s * w * 0.1)} ${f2(-T - 8)} L ${f2(2 + s * w * 0.3)} ${f2(-T - 2)} L ${f2(2 + s * w * 0.14)} ${f2(-T * 0.8)} L 2 ${f2(-T * 0.88)} L ${f2(2 + s * w * 0.12)} ${f2(-T - 2)} Z`, fill: S.mat(cc, true), ...OUT, "stroke-width": 2.5 }, t);
      } else {
        // Three-quarter: the band round the back of the neck and the near flap on the chest.
        el("path", { d: `M ${f2(-w * 0.24)} ${f2(-T + 2)} Q ${f2(-w * 0.2)} ${f2(-T - 12)} ${f2(w * 0.04)} ${f2(-T - 10)} L ${f2(w * 0.3)} ${f2(-T - 3)} L ${f2(w * 0.22)} ${f2(-T * 0.84)} L ${f2(w * 0.1)} ${f2(-T * 0.9)} L ${f2(w * 0.02)} ${f2(-T - 2)} Q ${f2(-w * 0.12)} ${f2(-T - 3)} ${f2(-w * 0.24)} ${f2(-T + 2)} Z`, fill: S.mat(cc, true), ...OUT, "stroke-width": 2.5 }, t);
      }
    }
    const pc = top.printColor || shade(color, -0.4);
    // Three-quarter: the print sits beside the near arm, which hangs over the front of the chest.
    const r = w * (front ? 0.15 : 0.12), py = -T * 0.5;
    switch (top.print) {
      case "badge": {
        // A small crest on the left breast (the viewer's right from the front).
        const bx = front ? 2 + w * 0.2 : w * 0.3, by = -T * 0.7, s = w * 0.07;
        el("path", { d: `M ${f2(bx - s)} ${f2(by - s)} L ${f2(bx + s)} ${f2(by - s)} L ${f2(bx + s)} ${f2(by + s * 0.2)} Q ${f2(bx + s * 0.8)} ${f2(by + s)} ${f2(bx)} ${f2(by + s * 1.4)} Q ${f2(bx - s * 0.8)} ${f2(by + s)} ${f2(bx - s)} ${f2(by + s * 0.2)} Z`, fill: pc, stroke: INK, "stroke-width": 1.5 }, t);
        el("circle", { cx: f2(bx), cy: f2(by + s * 0.1), r: f2(s * 0.42), fill: "#ffffff" }, t);
        break;
      }
      case "bear": {
        // A round little bear face: ears, eyes, a muzzle with a nose.
        const bx = mx, ink = shade(pc, -0.55);
        for (const s of [-1, 1]) el("circle", { cx: f2(bx + s * r * 0.72), cy: f2(py - r * 0.72), r: f2(r * 0.36), fill: pc, stroke: ink, "stroke-width": 2 }, t);
        el("circle", { cx: f2(bx), cy: f2(py), r: f2(r), fill: pc, stroke: ink, "stroke-width": 2 }, t);
        el("ellipse", { cx: f2(bx), cy: f2(py + r * 0.3), rx: f2(r * 0.42), ry: f2(r * 0.3), fill: "#ffffff", opacity: 0.85 }, t);
        el("ellipse", { cx: f2(bx), cy: f2(py + r * 0.2), rx: f2(r * 0.14), ry: f2(r * 0.1), fill: ink }, t);
        for (const s of [-1, 1]) el("circle", { cx: f2(bx + s * r * 0.38), cy: f2(py - r * 0.18), r: f2(r * 0.11), fill: ink }, t);
        break;
      }
      case "dino": {
        // A long-necked dinosaur walking to the left: body, neck and head, tail, four legs.
        const u = r * 1.05, bx = mx - u * 0.3;
        el("path", { d: `M ${f2(bx - u * 1.0)} ${f2(py - u * 1.1)} q ${f2(-u * 0.35)} ${f2(u * 0.02)} ${f2(-u * 0.4)} ${f2(u * 0.28)} q ${f2(u * 0.2)} ${f2(u * 0.1)} ${f2(u * 0.4)} ${f2(u * 0.02)}`
          + ` Q ${f2(bx - u * 0.6)} ${f2(py - u * 0.3)} ${f2(bx - u * 0.5)} ${f2(py + u * 0.05)} Q ${f2(bx + u * 0.3)} ${f2(py - u * 0.55)} ${f2(bx + u * 0.75)} ${f2(py + u * 0.1)}`
          + ` Q ${f2(bx + u * 1.2)} ${f2(py + u * 0.25)} ${f2(bx + u * 1.6)} ${f2(py + u * 0.05)} Q ${f2(bx + u * 1.2)} ${f2(py + u * 0.5)} ${f2(bx + u * 0.7)} ${f2(py + u * 0.5)}`
          + ` L ${f2(bx + u * 0.7)} ${f2(py + u * 0.85)} L ${f2(bx + u * 0.45)} ${f2(py + u * 0.85)} L ${f2(bx + u * 0.45)} ${f2(py + u * 0.55)} L ${f2(bx - u * 0.2)} ${f2(py + u * 0.55)}`
          + ` L ${f2(bx - u * 0.2)} ${f2(py + u * 0.85)} L ${f2(bx - u * 0.45)} ${f2(py + u * 0.85)} L ${f2(bx - u * 0.45)} ${f2(py + u * 0.4)} Q ${f2(bx - u * 0.75)} ${f2(py - u * 0.2)} ${f2(bx - u * 0.82)} ${f2(py - u * 0.8)} Z`,
          fill: pc, stroke: shade(pc, -0.45), "stroke-width": 2, "stroke-linejoin": "round" }, t);
        el("circle", { cx: f2(bx - u * 1.12), cy: f2(py - u * 0.98), r: 1.8, fill: "#ffffff" }, t);
        for (const [dx, dy] of [[0.0, -0.1], [0.3, -0.05], [-0.25, 0.1]]) el("circle", { cx: f2(bx + u * dx), cy: f2(py + u * dy), r: f2(u * 0.08), fill: shade(pc, 0.3) }, t);
        break;
      }
      case "star":
        el("path", { d: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; return `${i ? "L" : "M"} ${f2(mx + Math.cos(a) * rr)} ${f2(py + Math.sin(a) * rr)}`; }).join(" ") + " Z", fill: pc, stroke: shade(pc, -0.45), "stroke-width": 2, "stroke-linejoin": "round" }, t);
        break;
    }
  }

  /**
   * A soft tee (look.appeal, 11/12/2026): rounded shoulders, the chest curving out, grown-ups a
   * little narrower at the hem than at the chest, the hem a gentle curve, instead of a box.
   */
  function softTop(w, T, look) {
    const kid = look.body === "child" || look.body === "small", hem = kid ? 0.5 : 0.46;
    if (look.view === "front") {
      const X = (k) => f2(2 + w * k);
      return `M ${X(-hem)} -2 C ${X(-0.53)} ${f2(-T * 0.4)} ${X(-0.53)} ${f2(-T * 0.74)} ${X(-0.46)} ${f2(-T + 8)}`
        + ` Q ${X(-0.4)} ${f2(-T - 5)} ${X(-0.16)} ${f2(-T - 8)} Q 2 ${f2(-T - 11)} ${X(0.16)} ${f2(-T - 8)} Q ${X(0.4)} ${f2(-T - 5)} ${X(0.46)} ${f2(-T + 8)}`
        + ` C ${X(0.53)} ${f2(-T * 0.74)} ${X(0.53)} ${f2(-T * 0.4)} ${X(hem)} -2 Q 2 9 ${X(-hem)} -2 Z`;
    }
    // Three-quarter, facing +x: the back gently curved, the chest rounder.
    return `M ${f2(-w * (hem + 0.02))} -2 C ${f2(-w * 0.55)} ${f2(-T * 0.35)} ${f2(-w * 0.53)} ${f2(-T * 0.75)} ${f2(-w * 0.43)} ${f2(-T + 6)}`
      + ` Q ${f2(-w * 0.32)} ${f2(-T - 8)} ${f2(-w * 0.04)} ${f2(-T - 10)} Q ${f2(w * 0.32)} ${f2(-T - 11)} ${f2(w * 0.45)} ${f2(-T + 5)}`
      + ` C ${f2(w * 0.57)} ${f2(-T * 0.74)} ${f2(w * 0.57)} ${f2(-T * 0.42)} ${f2(w * (hem + 0.04))} -2 Q 2 9 ${f2(-w * (hem + 0.02))} -2 Z`;
  }

  /** The upper body: top, yếm, collar, buttons, belt (torso coordinates: hips 0, shoulders -T). */
  function torso(S, t, B, outfit, skin, look) {
    const T = B.torsoH, w = B.torsoW, belly = (B.belly || 0) * w;
    const top = outfit.top || { cut: "canh", color: "#6a4a2a" }, color = top.color || "#6a4a2a", trim = top.trim || shade(color, -0.35);
    const female = look.body === "woman";
    const body = `M ${f2(-w / 2)} 8 C ${f2(-w * 0.56)} ${f2(-T * 0.4)} ${f2(-w * 0.52)} ${f2(-T * 0.8)} ${f2(-w * 0.44)} ${f2(-T + 6)} Q 0 ${f2(-T - 14)} ${f2(w * 0.46)} ${f2(-T + 6)} C ${f2(w * 0.56 + belly * 0.3)} ${f2(-T * 0.7)} ${f2(w * 0.5 + belly)} ${f2(-T * 0.3)} ${f2(w / 2 + 4)} 8 Q 2 20 ${f2(-w / 2)} 8 Z`;
    const folds = () => el("path", { d: `M ${f2(-w * 0.3)} ${f2(-T * 0.62)} q ${f2(w * 0.1)} ${f2(T * 0.12)} ${f2(w * 0.04)} ${f2(T * 0.3)} M ${f2(w * 0.18)} ${f2(-T * 0.35)} q ${f2(w * 0.08)} ${f2(T * 0.1)} ${f2(w * 0.02)} ${f2(T * 0.25)}`, stroke: shade(color, -0.3), "stroke-width": 2.5, fill: "none", opacity: 0.6, "stroke-linecap": "round" }, t);
    const lower = outfit.lower || {};
    if (lower.type === "loincloth") {
      el("path", { d: `M ${f2(-w / 2)} -12 L ${f2(w / 2 + 4)} -12 L ${f2(w / 2 + 2)} 12 L ${f2(w * 0.22)} 46 L ${f2(-w * 0.08)} 12 L ${f2(-w / 2)} 10 Z`, fill: S.mat(lower.color || "#6a4a2a", true), ...OUT }, t);
    }
    switch (top.cut) {
      case "yem": {
        el("path", { d: body, fill: S.mat(skin), ...OUT }, t);
        // The yếm: a diamond of cloth on the chest, tied at the neck and round the back.
        el("path", { d: `M ${f2(-w * 0.1)} ${f2(-T * 0.86)} L ${f2(w * 0.5)} ${f2(-T * 0.62)} L ${f2(w * 0.46)} ${f2(-T * 0.06)} L ${f2(-w * 0.36)} ${f2(-T * 0.08)} Z`, fill: S.mat((outfit.inner || {}).color || color), ...OUT }, t);
        el("path", { d: `M ${f2(-w * 0.1)} ${f2(-T * 0.86)} L ${f2(-w * 0.05)} ${f2(-T - 4)} M ${f2(-w * 0.36)} ${f2(-T * 0.5)} L ${f2(-w * 0.5)} ${f2(-T * 0.48)}`, stroke: INK, "stroke-width": 2.5 }, t);
        break;
      }
      case "chui": {
        el("path", { d: look.appeal ? softTop(w, T, look) : `M ${f2(-w / 2)} -2 L ${f2(-w * 0.46)} ${f2(-T + 6)} Q 0 ${f2(-T - 14)} ${f2(w * 0.48)} ${f2(-T + 6)} L ${f2(w / 2 + 4)} -2 Q 2 8 ${f2(-w / 2)} -2 Z`, fill: S.mat(color), ...OUT }, t);
        folds();
        // (seen from the front: the neck opening in the middle, the skin showing in it)
        if (look.view === "front") {
          const nd = `M ${f2(2 - w * 0.22)} ${f2(-T - 1)} Q 2 ${f2(-T * 0.72)} ${f2(2 + w * 0.22)} ${f2(-T - 1)}`;
          if (look.body !== "child" && look.body !== "small") el("path", { d: nd + " Z", fill: S.mat(shade(skin, -0.1)) }, t);
          el("path", { d: nd, stroke: trim, "stroke-width": 5, fill: "none" }, t);
        } else el("path", { d: `M ${f2(-w * 0.18)} ${f2(-T - 1)} Q 4 ${f2(-T * 0.72)} ${f2(w * 0.26)} ${f2(-T - 1)}`, stroke: trim, "stroke-width": 5, fill: "none" }, t);
        modern(S, t, top, w, T, look, skin);
        break;
      }
      case "tu_than": {
        // The yếm shows in the V of the open front; the panels cross at the waist under the belt.
        el("path", { d: body, fill: S.mat(color), ...OUT }, t);
        folds();
        el("path", { d: `M ${f2(w * 0.02)} ${f2(-T - 4)} L ${f2(w * 0.5)} ${f2(-T * 0.86)} L ${f2(w * 0.52)} ${f2(-T * 0.12)} Z`, fill: S.mat((outfit.inner || {}).color || "#c0392b"), ...OUT, "stroke-width": 2.5 }, t);
        el("path", { d: `M ${f2(w * 0.02)} ${f2(-T - 4)} L ${f2(w * 0.5)} ${f2(-T * 0.12)}`, stroke: trim, "stroke-width": 6, fill: "none" }, t);
        break;
      }
      case "giao_linh": {
        // The cross collar: a wide band from the back of the neck down to the front of the waist.
        el("path", { d: body, fill: S.mat(color), ...OUT }, t);
        folds();
        el("path", { d: `M ${f2(-w * 0.2)} ${f2(-T - 3)} Q ${f2(w * 0.1)} ${f2(-T * 0.9)} ${f2(w * 0.5)} ${f2(-T * 0.3)}`, stroke: trim, "stroke-width": 11, fill: "none" }, t);
        el("path", { d: `M ${f2(w * 0.14)} ${f2(-T - 4)} L ${f2(w * 0.36)} ${f2(-T * 0.72)}`, stroke: shade(trim, 0.2), "stroke-width": 7, fill: "none" }, t);
        break;
      }
      case "vien_linh": {
        // The round collar of officials and kings.
        el("path", { d: body, fill: S.mat(color), ...OUT }, t);
        folds();
        el("path", { d: `M ${f2(-w * 0.24)} ${f2(-T - 2)} Q 4 ${f2(-T * 0.62)} ${f2(w * 0.34)} ${f2(-T - 2)}`, stroke: trim, "stroke-width": 9, fill: "none" }, t);
        break;
      }
      case "ngu_than": {
        // Áo ngũ thân: a standing collar and buttons running from the neck to under the arm.
        el("path", { d: body, fill: S.mat(color), ...OUT }, t);
        folds();
        el("rect", { x: f2(-w * 0.14), y: f2(-T - 12), width: f2(w * 0.4), height: 12, rx: 4, fill: S.mat(trim), ...OUT, "stroke-width": 2 }, t);
        el("path", { d: `M ${f2(w * 0.24)} ${f2(-T)} Q ${f2(w * 0.42)} ${f2(-T * 0.85)} ${f2(w * 0.5)} ${f2(-T * 0.62)}`, stroke: shade(color, -0.4), "stroke-width": 3, fill: "none" }, t);
        for (let i = 0; i < 3; i++) el("circle", { cx: f2(w * (0.3 + i * 0.08)), cy: f2(-T * (0.93 - i * 0.1)), r: 3, fill: "#f1d08a", stroke: INK, "stroke-width": 1.2 }, t);
        break;
      }
      default: { // canh: a short jacket buttoned down the front
        el("path", { d: body, fill: S.mat(color), ...OUT }, t);
        folds();
        el("path", { d: `M 6 ${f2(-T + 2)} L 10 6`, stroke: shade(color, -0.3), "stroke-width": 3 }, t);
        for (let i = 0; i < 4; i++) el("circle", { cx: 12, cy: f2(-T * 0.8 + i * T * 0.2), r: 3, fill: "#f1d08a", stroke: INK, "stroke-width": 1.5 }, t);
        el("path", { d: `M ${f2(-w * 0.2)} ${f2(-T - 1)} Q 4 ${f2(-T * 0.72)} ${f2(w * 0.28)} ${f2(-T - 1)}`, stroke: trim, "stroke-width": 4, fill: "none" }, t);
      }
    }
    if (top.pattern && top.pattern !== "none" && top.cut !== "yem") pattern(t, top.pattern, w, T, top.trim || "#c9902a");
    // The belt (thắt lưng bao), tied in front with its ends hanging.
    const belt = outfit.belt;
    if (belt || top.cut === "tu_than") {
      const bc = (belt && belt.color) || (female ? "#3f8f5a" : "#6a3a22");
      el("rect", { x: f2(-w / 2 - 1), y: -12, width: f2(w + 6), height: 14, rx: 6, fill: S.mat(bc, true), ...OUT, "stroke-width": 2.5 }, t);
      // The belt's cel shadow on the cloth just under it.
      if (!S.flat) el("path", { d: `M ${f2(-w / 2 + 1)} 2 L ${f2(w / 2 + 4)} 2 L ${f2(w / 2 + 4)} 7 Q 2 12 ${f2(-w / 2 + 1)} 7 Z`, fill: shade(color, -0.35), opacity: 0.5 }, t);
      if (!belt || belt.ends !== false) el("path", { d: `M ${f2(w * 0.3)} 0 q -6 22 -2 42 l 9 0 q -2 -20 4 -42 M ${f2(w * 0.42)} 0 q 4 18 10 34 l 8 -3 q -6 -16 -8 -31`, fill: S.mat(bc, true), ...OUT, "stroke-width": 2 }, t);
    }
  }

  /** Era headwear; false when the type is not one of these. */
  function headwear(S, h, type, cx, cy, R) {
    const black = "#1f1a18";
    switch (type) {
      case "khan_van": // a black cloth wound round the hair like a ring
        el("path", { d: `M ${f2(cx - R * 1.02)} ${f2(cy - R * 0.2)} Q ${f2(cx)} ${f2(cy - R * 1.45)} ${f2(cx + R * 0.96)} ${f2(cy - R * 0.42)} L ${f2(cx + R * 0.86)} ${f2(cy - R * 0.08)} Q ${f2(cx)} ${f2(cy - R * 1.0)} ${f2(cx - R * 0.95)} ${f2(cy + R * 0.12)} Z`, fill: S.mat(black, true), ...OUT }, h);
        for (let i = 0; i < 3; i++) el("path", { d: `M ${f2(cx - R * 0.8)} ${f2(cy - R * (0.35 + i * 0.22))} Q ${f2(cx)} ${f2(cy - R * (1.0 + i * 0.12))} ${f2(cx + R * 0.75)} ${f2(cy - R * (0.5 + i * 0.12))}`, stroke: "#4a403a", "stroke-width": 2, fill: "none" }, h);
        return true;
      case "khan_mo_qua": // the "crow's beak" scarf: black, folded to a point over the forehead
        el("path", { d: `M ${f2(cx - R * 1.08)} ${f2(cy + R * 0.3)} Q ${f2(cx - R * 1.2)} ${f2(cy - R * 1.2)} ${f2(cx + R * 0.1)} ${f2(cy - R * 1.22)} L ${f2(cx + R * 1.25)} ${f2(cy - R * 0.85)} L ${f2(cx + R * 0.7)} ${f2(cy - R * 0.55)} Q ${f2(cx)} ${f2(cy - R * 0.8)} ${f2(cx - R * 0.55)} ${f2(cy - R * 0.4)} L ${f2(cx - R * 0.72)} ${f2(cy + R * 0.55)} Z`, fill: S.mat(black, true), ...OUT }, h);
        return true;
      case "khan_chit": // a plain cloth tied round a man's head, the knot at the back
        el("path", { d: `M ${f2(cx - R * 1.0)} ${f2(cy - R * 0.25)} Q ${f2(cx)} ${f2(cy - R * 0.85)} ${f2(cx + R * 0.95)} ${f2(cy - R * 0.5)} L ${f2(cx + R * 0.92)} ${f2(cy - R * 0.25)} Q ${f2(cx)} ${f2(cy - R * 0.6)} ${f2(cx - R * 0.98)} ${f2(cy + R * 0.02)} Z`, fill: S.mat("#5a4632", true), ...OUT }, h);
        el("path", { d: `M ${f2(cx - R * 0.98)} ${f2(cy - R * 0.1)} l ${f2(-R * 0.4)} ${f2(R * 0.3)} l ${f2(R * 0.1)} ${f2(R * 0.12)} Z`, fill: "#5a4632", ...OUT, "stroke-width": 2 }, h);
        return true;
      case "khan_xep": // the pleated, round headwrap of men in later times
        el("path", { d: `M ${f2(cx - R * 1.04)} ${f2(cy - R * 0.1)} Q ${f2(cx - R * 1.1)} ${f2(cy - R * 1.25)} ${f2(cx)} ${f2(cy - R * 1.3)} Q ${f2(cx + R * 1.05)} ${f2(cy - R * 1.2)} ${f2(cx + R * 0.98)} ${f2(cy - R * 0.35)} L ${f2(cx + R * 0.86)} ${f2(cy - R * 0.2)} Q ${f2(cx)} ${f2(cy - R * 0.75)} ${f2(cx - R * 0.95)} ${f2(cy + R * 0.12)} Z`, fill: S.mat(black, true), ...OUT }, h);
        for (let i = 0; i < 4; i++) el("path", { d: `M ${f2(cx - R * 0.95)} ${f2(cy - R * (0.15 + i * 0.27))} Q ${f2(cx)} ${f2(cy - R * (0.82 + i * 0.12))} ${f2(cx + R * 0.92)} ${f2(cy - R * (0.4 + i * 0.2))}`, stroke: "#4a403a", "stroke-width": 2, fill: "none" }, h);
        return true;
      case "non_quai_thao": { // a wide, flat palm-leaf hat with fringed straps
        el("path", { d: `M ${f2(cx - R * 2.2)} ${f2(cy - R * 0.75)} Q ${f2(cx)} ${f2(cy - R * 1.25)} ${f2(cx + R * 2.2)} ${f2(cy - R * 0.75)} Q ${f2(cx)} ${f2(cy - R * 0.45)} ${f2(cx - R * 2.2)} ${f2(cy - R * 0.75)} Z`, fill: S.mat("#e2c27a", true), ...OUT }, h);
        el("path", { d: `M ${f2(cx - R * 0.8)} ${f2(cy - R * 0.85)} Q ${f2(cx)} ${f2(cy - R * 1.35)} ${f2(cx + R * 0.8)} ${f2(cy - R * 0.85)}`, fill: "#d4b066", ...OUT, "stroke-width": 2.5 }, h);
        for (const s of [-1, 1]) el("path", { d: `M ${f2(cx + s * R * 0.7)} ${f2(cy - R * 0.7)} q ${f2(s * R * 0.1)} ${f2(R * 1.0)} 0 ${f2(R * 1.6)}`, stroke: "#2a2a2a", "stroke-width": 3, fill: "none", "stroke-dasharray": "3 3" }, h);
        return true;
      }
      case "non_chop": // the tall conical hat with a knob on top (soldiers, villagers)
        el("path", { d: `M ${f2(cx - R * 1.35)} ${f2(cy - R * 0.45)} L ${f2(cx + R * 0.05)} ${f2(cy - R * 2.1)} L ${f2(cx + R * 1.4)} ${f2(cy - R * 0.45)} Q ${f2(cx)} ${f2(cy - R * 0.25)} ${f2(cx - R * 1.35)} ${f2(cy - R * 0.45)} Z`, fill: S.mat("#b88a4a", true), ...OUT }, h);
        el("circle", { cx: f2(cx + R * 0.05), cy: f2(cy - R * 2.15), r: f2(R * 0.16), fill: "#8a5a2a", ...OUT, "stroke-width": 2 }, h);
        return true;
      case "mu_canh_chuon": { // the official's hat: a rounded crown, a raised back, two flat wings behind
        const wing = (x, y, rx, rot, front) => el("ellipse", { cx: f2(x), cy: f2(y), rx: f2(rx), ry: f2(R * 0.15), fill: S.mat(front ? black : "#2e2824", true), ...OUT, "stroke-width": 2.5, transform: `rotate(${rot} ${f2(x)} ${f2(y)})` }, h);
        wing(cx + R * 0.55, cy - R * 1.12, R * 0.5, 10, false);   // the far wing, mostly hidden
        el("path", { d: `M ${f2(cx - R * 0.95)} ${f2(cy - R * 0.6)} Q ${f2(cx - R * 1.0)} ${f2(cy - R * 1.82)} ${f2(cx - R * 0.25)} ${f2(cy - R * 1.82)} Q ${f2(cx + R * 0.2)} ${f2(cy - R * 1.8)} ${f2(cx + R * 0.2)} ${f2(cy - R * 1.2)} Z`, fill: S.mat(black, true), ...OUT }, h);
        wing(cx - R * 1.45, cy - R * 1.2, R * 0.62, -8, true);
        el("path", { d: `M ${f2(cx - R * 1.0)} ${f2(cy - R * 0.25)} Q ${f2(cx - R * 1.05)} ${f2(cy - R * 1.4)} ${f2(cx)} ${f2(cy - R * 1.42)} Q ${f2(cx + R * 1.0)} ${f2(cy - R * 1.35)} ${f2(cx + R * 0.95)} ${f2(cy - R * 0.4)} Q ${f2(cx)} ${f2(cy - R * 0.75)} ${f2(cx - R * 1.0)} ${f2(cy - R * 0.25)} Z`, fill: S.mat(black, true), ...OUT }, h);
        el("path", { d: `M ${f2(cx - R * 0.98)} ${f2(cy - R * 0.5)} Q ${f2(cx)} ${f2(cy - R * 1.0)} ${f2(cx + R * 0.96)} ${f2(cy - R * 0.62)}`, stroke: "#c9a04a", "stroke-width": 3, fill: "none" }, h);
        el("path", { d: `M ${f2(cx - R * 0.6)} ${f2(cy - R * 1.24)} Q ${f2(cx)} ${f2(cy - R * 1.36)} ${f2(cx + R * 0.55)} ${f2(cy - R * 1.2)}`, stroke: "#4a403a", "stroke-width": 2, fill: "none" }, h);
        return true;
      }
      case "binh_thien": { // the king's crown: a flat board on top, strings of beads front and back
        el("path", { d: `M ${f2(cx - R * 0.95)} ${f2(cy - R * 0.35)} Q ${f2(cx - R * 1.0)} ${f2(cy - R * 1.35)} ${f2(cx)} ${f2(cy - R * 1.4)} Q ${f2(cx + R * 0.95)} ${f2(cy - R * 1.3)} ${f2(cx + R * 0.9)} ${f2(cy - R * 0.45)} Q ${f2(cx)} ${f2(cy - R * 0.75)} ${f2(cx - R * 0.95)} ${f2(cy - R * 0.35)} Z`, fill: S.mat(black, true), ...OUT }, h);
        el("rect", { x: f2(cx - R * 1.5), y: f2(cy - R * 1.62), width: f2(R * 3.0), height: f2(R * 0.22), rx: 3, fill: S.mat("#2a2a2a", true), ...OUT, "stroke-width": 2.5, transform: `rotate(-6 ${f2(cx)} ${f2(cy - R * 1.5)})` }, h);
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
          const x = cx + s * R * (1.1 + i * 0.1);
          el("path", { d: `M ${f2(x)} ${f2(cy - R * (1.45 + s * 0.1))} l 0 ${f2(R * 0.6)}`, stroke: "#c9a04a", "stroke-width": 2, "stroke-dasharray": "3 3" }, h);
        }
        el("circle", { cx: f2(cx), cy: f2(cy - R * 1.05), r: f2(R * 0.13), fill: "url(#gold)", ...OUT, "stroke-width": 1.5 }, h);
        return true;
      }
    }
    return false;
  }

  /** Extra height a hat adds above the head (camera framing). */
  const TALL = { non_chop: 1.6, binh_thien: 1.1, mu_canh_chuon: 0.9, khan_xep: 0.6, khan_mo_qua: 0.5, non_quai_thao: 0.5 };

  WA.garments = { resolve, sleeve, torso, headwear, TALL };
})();
