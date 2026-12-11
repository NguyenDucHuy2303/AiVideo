/*
 * Effects, all stateless: every particle has a fixed birth time and its whole life is a
 * formula, so any frame can be drawn on its own. Effects that follow a character ask the
 * player where it was at the particle's birth (ctx.pointsAt(id, time)).
 *
 *   { fx: "transform", on, at, dur }        aura, rotating beams, spiralling sparks, shockwave
 *   { fx: "fire", from, at, dur, power, up } flames out of a horse's mouth (up: tilt skywards)
 *   { fx: "dust", on, at, dur, rate }        dust kicked up by feet or hooves
 *   { fx: "impact", on, at }                 a ring and a puff of dust where something lands
 *   { fx: "smoke", x, at, dur }              a column of battle smoke
 *   { fx: "embers", x, at, dur }             sparks drifting up
 *   { fx: "sparkle", on, at, dur }           golden sparkles around someone (magic, a blessing)
 *   { fx: "twinkle", x, y, at, dur, size }  sparkles at a spot (something just built)
 *   { fx: "splash", x, y, at, size }         water bursting out of a hole
 *   { fx: "dirt", x, y, at, dir, size }     a shovelful of earth thrown · { fx: "hit", x, y, at, size } a blow landing
 *   { fx: "stream", x, y, x2, y2, at, dur, bend, size }  water poured from one point to another
 *   { fx: "emote", on, at, dur, kind }      a sign over the head: ! ? sweat stars anger heart zzz, or any word
 *   { fx: "glow", on, at, dur }              a soft halo that swells and fades
 *   { fx: "rays", x, at, dur }               light falling from the sky in shafts
 *   { fx: "pop", on, at }                    bits bursting off (threads of a shirt too small)
 *   weather over the whole screen (cutaway Shorts, 12/2026), power 0–1, wind -1…1 slants it:
 *   { fx: "rain", at, dur, power, wind } · { fx: "hail", at, dur, power } · { fx: "wind", at, dur, power, dir }
 *   (leaves and gusts) · { fx: "storm", at, dur, power } (the sky darkens)
 *   { fx: "flash", at, power } · { fx: "shake", at, power, dur } · { fx: "speedlines", at, dur }
 */
(function () {
  const { rand, hash, seg, bump, smooth, EASE, f2, lerp, clamp } = WA.core;

  function render(S, list, t, ctx) {
    let html = "", screen = "", flash = 0, shakeAmp = 0;
    const W = S.W, H = S.H;
    list.forEach((e, idx) => {
      const seed = hash(`${idx}|${e.fx}|${e.at}`);
      const end = e.at + (e.dur ?? 1);
      if (t < e.at - 0.5 || t > end + 2) return;
      switch (e.fx) {
        case "transform": {
          const p = ctx.pointsAt(e.on, t), cy = (p.hips[1] + p.top) / 2, cx = p.hips[0];
          const dur = e.dur ?? 1.3, ga = seg(t, e.at - 0.2, e.at + dur + 0.5);
          const glow = Math.sin(Math.PI * ga);
          html += `<circle class="glow" cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(250 + 1000 * ga)}" fill="url(#aura)" opacity="${f2(glow * 0.95)}"/>`;
          const beams = Math.sin(Math.PI * seg(t, e.at - 0.05, e.at + dur - 0.05)) * 0.8;
          if (beams > 0) {
            let b = "";
            for (let i = 0; i < 14; i++) b += `<path d="M 0 -18 L 1800 -70 L 1800 70 L 0 18 Z" fill="url(#beam)" transform="rotate(${f2(i * (360 / 14) + t * 25)})"/>`;
            html += `<g class="glow" opacity="${f2(beams)}" transform="translate(${f2(cx)},${f2(cy)}) scale(${f2(0.4 + ga * 1.2)})">${b}</g>`;
          }
          const ra = seg(t, e.at + 0.27, e.at + 1.35);
          if (ra > 0 && ra < 1) html += `<ellipse cx="${f2(cx)}" cy="4" rx="${f2(120 + 2200 * EASE.out(ra))}" ry="${f2(18 + 180 * EASE.out(ra))}" fill="none" stroke="#fbe3ad" stroke-width="22" opacity="${f2(0.85 * (1 - ra))}"/>`;
          for (let i = 0; i < 90; i++) {
            const r = rand(seed + i), born = e.at - 0.35 + r() * 1.6, age = t - born, life = 1.3;
            if (age < 0 || age > life) continue;
            const k = age / life, inward = born < e.at + 0.2, a = r() * Math.PI * 2 + (inward ? k * 2.5 : 0);
            const d = inward ? lerp(700 + r() * 500, 60, EASE.in(k)) : 100 + EASE.out(k) * (900 + r() * 900);
            html += `<circle class="glow" cx="${f2(cx + Math.cos(a) * d)}" cy="${f2(cy + Math.sin(a) * d * 0.8)}" r="${f2(14 * (1 - k) + 4)}" fill="url(#ember)" opacity="${f2(1 - k)}"/>`;
          }
          const hit = t > e.at + 0.27 ? Math.exp(-(t - e.at - 0.27) * 5.5) : 0;
          flash = Math.max(flash, 0.55 * hit);
          shakeAmp = Math.max(shakeAmp, hit);
          break;
        }
        case "fire": {
          const dur = e.dur ?? 0.4, power = e.power ?? 1, n = e.n ?? Math.round(110 * dur + 20);
          for (let i = 0; i < n; i++) {
            const r = rand(seed + i), born = e.at + r() * dur, age = t - born, life = 0.65 + r() * 0.3;
            if (age < 0 || age > life) continue;
            const m = ctx.pointsAt(e.from, born), now = ctx.pointsAt(e.from, t), k = age / life;
            // `up` (radians) tilts the jet towards the sky, whichever way the horse faces.
            const toSky = Math.cos(m.mouthAngle) >= 0 ? -1 : 1;
            const v = (1100 + r() * 700) * power, ang = m.mouthAngle + toSky * (e.up ?? 0) + 0.28 * Math.cos(m.mouthAngle) + (r() - 0.5) * 0.35;
            const x = m.mouth[0] + Math.cos(ang) * v * age + (now.feet[0] - m.feet[0]) * 0.75, y = m.mouth[1] + Math.sin(ang) * v * age * 0.8 - age * age * 420;
            const s = (0.5 + k * 2.4) * (0.8 + r() * 0.5) * power;
            html += `<path d="M 0 0 C 30 -26 90 -20 140 0 C 90 20 30 26 0 0 Z" fill="url(#flame)" opacity="${f2(Math.min(1, 1.6 * (1 - k)))}" transform="translate(${f2(x)},${f2(y)}) rotate(${f2((ang * 180) / Math.PI + (r() - 0.5) * 30)}) scale(${f2(s)})"/>`;
          }
          break;
        }
        case "dust": {
          const dur = e.dur ?? 1, rate = e.rate ?? 30, n = Math.round(rate * dur);
          for (let i = 0; i < n; i++) {
            const r = rand(seed + i), born = e.at + (i / n) * dur, age = t - born, life = 1.3;
            if (age < 0 || age > life) continue;
            const p = ctx.pointsAt(e.on, born), k = age / life, feet = p.hooves || [p.feet];
            const src = feet[Math.floor(r() * feet.length)], back = -(p.facing ?? 1), sz = e.size ?? (p.height / 400);
            const x = src[0] + back * age * (300 + r() * 200) * sz, y = -age * (160 + r() * 200) * sz - 10;
            html += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2((50 + k * 170) * sz)}" fill="url(#dust)" opacity="${f2(0.75 * (1 - k))}"/>`;
          }
          break;
        }
        case "impact": {
          const p = ctx.pointsAt(e.on, e.at), ra = seg(t, e.at, e.at + 0.7), sz = p.height / 400;
          if (ra > 0 && ra < 1) html += `<ellipse cx="${f2(p.feet[0])}" cy="4" rx="${f2((80 + 700 * EASE.out(ra)) * sz)}" ry="${f2((12 + 60 * EASE.out(ra)) * sz)}" fill="none" stroke="#f1d6a8" stroke-width="${f2(14 * sz)}" opacity="${f2(0.8 * (1 - ra))}"/>`;
          for (let i = 0; i < 16; i++) {
            const r = rand(seed + i), age = t - e.at, k = age / 0.9;
            if (age < 0 || k > 1) continue;
            const a = Math.PI + r() * Math.PI, d = EASE.out(k) * (200 + r() * 300) * sz;
            html += `<circle cx="${f2(p.feet[0] + Math.cos(a) * d * 1.6)}" cy="${f2(Math.sin(a) * d * 0.5)}" r="${f2((40 + k * 90) * sz)}" fill="url(#dust)" opacity="${f2(0.8 * (1 - k))}"/>`;
          }
          shakeAmp = Math.max(shakeAmp, (e.power ?? 0.4) * (t > e.at ? Math.exp(-(t - e.at) * 8) : 0));
          break;
        }
        case "smoke": {
          const dur = e.dur ?? 3;
          for (let i = 0; i < 40; i++) {
            const r = rand(seed + i), born = e.at + (i / 40) * dur, age = t - born, life = 3;
            if (age < 0 || age > life) continue;
            const k = age / life;
            html += `<circle cx="${f2(e.x + (r() - 0.5) * 200 + age * 60)}" cy="${f2(-age * 420 - 40)}" r="${f2(80 + k * 320)}" fill="url(#smoke)" opacity="${f2(0.7 * bump(k, 0, 1))}"/>`;
          }
          break;
        }
        case "embers": {
          const dur = e.dur ?? 3;
          for (let i = 0; i < 50; i++) {
            const r = rand(seed + i), born = e.at + r() * dur, age = t - born, life = 2;
            if (age < 0 || age > life) continue;
            const k = age / life;
            html += `<circle class="glow" cx="${f2((e.x ?? 0) + (r() - 0.5) * (e.width ?? 1600) + Math.sin(age * 3 + i) * 40)}" cy="${f2(-age * 500 - r() * 200)}" r="${f2(6 + 6 * r())}" fill="url(#ember)" opacity="${f2(bump(k, 0, 1))}"/>`;
          }
          break;
        }
        case "sparkle": {
          const dur = e.dur ?? 1.5;
          for (let i = 0; i < 60; i++) {
            const r = rand(seed + i), born = e.at + r() * dur, age = t - born, life = 0.9;
            if (age < 0 || age > life) continue;
            const p = ctx.pointsAt(e.on, t), k = age / life, a = r() * Math.PI * 2, d = (40 + r() * 1.1 * p.height * 0.5);
            const x = p.hips[0] + Math.cos(a) * d * 0.8, y = (p.hips[1] + p.feet[1]) / 2 - p.height * 0.2 + Math.sin(a) * d - age * 120;
            const sz = (6 + 10 * r()) * (1 - k) * Math.max(0.6, p.height / 400);
            html += `<path class="glow" d="M 0 ${f2(-sz * 2)} L ${f2(sz * 0.4)} ${f2(-sz * 0.4)} L ${f2(sz * 2)} 0 L ${f2(sz * 0.4)} ${f2(sz * 0.4)} L 0 ${f2(sz * 2)} L ${f2(-sz * 0.4)} ${f2(sz * 0.4)} L ${f2(-sz * 2)} 0 L ${f2(-sz * 0.4)} ${f2(-sz * 0.4)} Z" fill="#fff2b0" opacity="${f2(1 - k)}" transform="translate(${f2(x)},${f2(y)})"/>`;
          }
          break;
        }
        case "twinkle": { // sparkles at a spot of the world (a thing just built: cutaway.js)
          const dur = e.dur ?? 0.8, sz0 = e.size ?? 1;
          for (let i = 0; i < 26; i++) {
            const r = rand(seed + i), born = e.at + r() * dur * 0.5, age = t - born, life = 0.7;
            if (age < 0 || age > life) continue;
            const k = age / life, a = r() * Math.PI * 2, d = (60 + r() * 140) * sz0 * (0.4 + EASE.out(k));
            const x = e.x + Math.cos(a) * d, y = (e.y ?? -120) + Math.sin(a) * d * 0.8 - age * 60;
            const sz = (8 + 12 * r()) * (1 - k) * sz0;
            html += `<path d="M 0 ${f2(-sz * 2)} L ${f2(sz * 0.4)} ${f2(-sz * 0.4)} L ${f2(sz * 2)} 0 L ${f2(sz * 0.4)} ${f2(sz * 0.4)} L 0 ${f2(sz * 2)} L ${f2(-sz * 0.4)} ${f2(sz * 0.4)} L ${f2(-sz * 2)} 0 L ${f2(-sz * 0.4)} ${f2(-sz * 0.4)} Z" fill="#fff6b8" stroke="#f0b020" stroke-width="2" opacity="${f2(1 - k)}" transform="translate(${f2(x)},${f2(y)})"/>`;
          }
          break;
        }
        case "splash": { // water bursting out of a hole: blue drops thrown up and falling back
          for (let i = 0; i < 30; i++) {
            const r = rand(seed + i), age = t - e.at - r() * 0.25, life = 0.9;
            if (age < 0 || age > life) continue;
            const a = -Math.PI / 2 + (r() - 0.5) * 1.6, v = (500 + r() * 700) * (e.size ?? 1);
            const x = e.x + Math.cos(a) * v * age, y = (e.y ?? 0) + Math.sin(a) * v * age + 1400 * age * age, rr = (8 + r() * 12) * (e.size ?? 1) * (1 - 0.5 * age / life);
            html += `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rr * 0.8)}" ry="${f2(rr)}" fill="${i % 3 ? "#5fb0ea" : "#bfe6ff"}" stroke="#1d5f9a" stroke-width="2" opacity="${f2(1 - age / life)}"/>`;
          }
          break;
        }
        case "dirt": { // a shovelful of earth thrown (dir 1 right, -1 left): clumps flying in an arc and falling
          const s = e.size ?? 1, dir = e.dir ?? 1;
          for (let i = 0; i < 16; i++) {
            const r = rand(seed + i), age = t - e.at - r() * 0.08, life = 0.75;
            if (age < 0 || age > life) continue;
            const vx = dir * (180 + r() * 320) * s, vy = -(380 + r() * 380) * s;
            const x = e.x + vx * age, y = (e.y ?? 0) + vy * age + 1500 * age * age, rr = (7 + r() * 11) * s;
            html += `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rr)}" ry="${f2(rr * 0.8)}" fill="${i % 3 ? "#8a5e38" : "#6a4428"}" stroke="#3a2416" stroke-width="2" opacity="${f2(Math.min(1, 3 * (1 - age / life)))}" transform="rotate(${f2(age * 400 * (r() - 0.5))} ${f2(x)} ${f2(y)})"/>`;
          }
          break;
        }
        case "stream": { // water pouring from (x,y) to (x2,y2) for dur: a wobbling blue ribbon with drops
          const dur = e.dur ?? 1, k = seg(t, e.at, e.at + 0.15), off = smooth(seg(t, end - 0.2, end));
          if (t < e.at || t > end) break;
          const x1 = e.x, y1 = e.y, x2 = e.x2, y2 = e.y2, mx = (x1 + x2) / 2 + (e.bend ?? 40), my = Math.min(y1, y2) - 30;
          const head = Math.min(1, k), tail = off, wob = 4 * Math.sin(t * 40);
          const P = (u) => [(1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2, (1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2];
          const pts = [];
          for (let u = tail; u <= head + 1e-6; u += 0.08) pts.push(P(Math.min(u, head)));
          if (pts.length > 1) {
            const d = pts.map((p, i) => `${i ? "L" : "M"} ${f2(p[0])} ${f2(p[1] + (i % 2 ? wob : -wob))}`).join(" ");
            const w = 22 * (e.size ?? 1);
            html += `<path d="${d}" stroke="#1d5f9a" stroke-width="${f2(w + 6)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
            html += `<path d="${d}" stroke="#5fb0ea" stroke-width="${f2(w)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
            html += `<path d="${d}" stroke="#d6f0ff" stroke-width="${f2(w * 0.25)}" fill="none" stroke-linecap="round" stroke-dasharray="14 22" stroke-dashoffset="${f2(-t * 600)}"/>`;
          }
          for (let i = 0; i < 6; i++) { // drops splashing where it lands
            const r = rand(seed + i), age = ((t - e.at) * 3 + r()) % 1;
            if (head < 1) break;
            html += `<circle cx="${f2(x2 + (r() - 0.5) * 60 + (r() - 0.5) * 80 * age)}" cy="${f2(y2 - 50 * Math.sin(Math.PI * age))}" r="${f2(5 + r() * 5)}" fill="#bfe6ff" stroke="#1d5f9a" stroke-width="1.5" opacity="${f2(1 - age)}"/>`;
          }
          break;
        }
        case "hit": { // a blow landing (hammer on a stake): a burst of short strokes and a ring
          const age = t - e.at, life = 0.22, s = e.size ?? 1;
          if (age < 0 || age > life) break;
          const k = age / life, R1 = (24 + 70 * EASE.out(k)) * s, R0 = (14 + 40 * EASE.out(k)) * s;
          let b = "";
          for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; b += `M ${f2(e.x + Math.cos(a) * R0)} ${f2(e.y + Math.sin(a) * R0)} L ${f2(e.x + Math.cos(a) * R1)} ${f2(e.y + Math.sin(a) * R1)} `; }
          html += `<path d="${b}" stroke="#fff6c8" stroke-width="${f2(8 * s * (1 - k))}" stroke-linecap="round" fill="none"/>`;
          html += `<circle cx="${f2(e.x)}" cy="${f2(e.y)}" r="${f2(R0)}" fill="none" stroke="#ffffff" stroke-width="${f2(5 * s * (1 - k))}" opacity="${f2(1 - k)}"/>`;
          break;
        }
        case "emote": { // a sign over someone's head: ! ? sweat stars anger heart zzz, or a word ("CHÍT!")
          const dur = e.dur ?? 1, k = seg(t, e.at, end);
          if (t < e.at || t > end) break;
          const p = ctx.pointsAt(e.on, t), R = Math.max(18, p.headR || 40), hx = p.head[0], top = p.top;
          const inn = EASE.backOut(Math.min(1, (t - e.at) / 0.18)), out = 1 - smooth(seg(t, end - 0.15, end)), sc = inn * out;
          const ink = 'stroke="#24150c" stroke-linejoin="round"';
          const at = (x, y, body) => `<g transform="translate(${f2(x)},${f2(y)}) scale(${f2(sc * R / 40)})">${body}</g>`;
          const kind = e.kind || "!";
          if (kind === "!") html += at(hx + R * 0.6, top - R * 0.4, `<path d="M -9 -70 L 9 -70 L 5 -14 L -5 -14 Z" fill="#ffd23a" ${ink} stroke-width="5"/><circle cx="0" cy="2" r="8" fill="#ffd23a" ${ink} stroke-width="5"/>`);
          else if (kind === "?") html += at(hx + R * 0.6, top - R * 0.4, `<path d="M -20 -50 Q -20 -76 2 -76 Q 26 -76 24 -54 Q 22 -38 6 -30 L 6 -14" fill="none" stroke="#24150c" stroke-width="17" stroke-linecap="round"/><path d="M -20 -50 Q -20 -76 2 -76 Q 26 -76 24 -54 Q 22 -38 6 -30 L 6 -14" fill="none" stroke="#7ad0ff" stroke-width="9" stroke-linecap="round"/><circle cx="6" cy="4" r="8" fill="#7ad0ff" ${ink} stroke-width="4"/>`);
          else if (kind === "sweat") html += at(hx - R * 0.9, p.head[1] - R * 0.5 + 30 * k, `<path d="M 0 -26 Q 16 0 10 10 Q 0 20 -10 10 Q -16 0 0 -26 Z" fill="#8fd6ff" ${ink} stroke-width="3.5"/><path d="M -4 2 q 0 6 5 8" stroke="#fff" stroke-width="3" fill="none"/>`);
          else if (kind === "anger") html += at(hx - R * 0.5, top - R * 0.1, `<g fill="none" stroke="#e0322c" stroke-width="7" stroke-linecap="round">${[0, 90, 180, 270].map((a) => `<path d="M 6 -18 Q 6 -6 18 -6" transform="rotate(${a})"/>`).join("")}</g>`);
          else if (kind === "heart") html += at(hx + R * 0.4, top - R * 0.3 - 30 * k, `<path d="M 0 12 C -30 -8 -22 -34 0 -20 C 22 -34 30 -8 0 12 Z" fill="#ff5a7a" ${ink} stroke-width="4"/>`);
          else if (kind === "zzz") html += at(hx + R * 0.5, top - R * 0.2 - 30 * k, `<text x="0" y="0" font-family="Noto Sans, sans-serif" font-weight="800" font-size="44" fill="#fff" stroke="#24150c" stroke-width="3" paint-order="stroke">Z z</text>`);
          else if (kind === "stars") { // dizzy: little stars circling the head
            for (let i = 0; i < 3; i++) {
              const a = t * 7 + (i * 2 * Math.PI) / 3, x = hx + Math.cos(a) * R * 1.2, y = top + R * 0.1 + Math.sin(a) * R * 0.3;
              html += `<path d="M 0 -14 L 4 -4 L 14 -4 L 6 3 L 9 13 L 0 7 L -9 13 L -6 3 L -14 -4 L -4 -4 Z" fill="#ffd23a" stroke="#24150c" stroke-width="2.5" transform="translate(${f2(x)},${f2(y)}) scale(${f2(sc * R / 30)})"/>`;
            }
          } else html += at(hx + R * 0.3, top - R * 0.5, `<text x="0" y="0" text-anchor="middle" font-family="Noto Sans, sans-serif" font-weight="800" font-size="40" fill="#fff" stroke="#24150c" stroke-width="7" paint-order="stroke" transform="rotate(-8)">${kind}</text>`);
          break;
        }
        case "glow": {
          const p = ctx.pointsAt(e.on, t), k = seg(t, e.at, end), o = Math.sin(Math.PI * k);
          if (o > 0) html += `<circle class="glow" cx="${f2(p.hips[0])}" cy="${f2((p.hips[1] + p.top) / 2)}" r="${f2(p.height * (0.6 + 0.5 * k))}" fill="url(#aura)" opacity="${f2(o * (e.power ?? 0.8))}"/>`;
          break;
        }
        case "rays": {
          const k = Math.sin(Math.PI * seg(t, e.at, end));
          if (k <= 0) break;
          let r2 = "";
          for (let i = 0; i < 7; i++) r2 += `<path d="M ${-60 + i * 20} -3000 L ${60 + i * 20} -3000 L ${380 - i * 110 + Math.sin(t + i) * 30} 40 L ${120 - i * 110 + Math.sin(t + i) * 30} 40 Z" fill="url(#ray)" opacity="${f2(0.9)}"/>`;
          html += `<g class="glow" opacity="${f2(k)}" transform="translate(${f2(e.x ?? 0)},0) scale(${f2(e.scale ?? 2)})">${r2}</g>`;
          break;
        }
        case "pop": {
          const p = ctx.pointsAt(e.on, e.at);
          for (let i = 0; i < 18; i++) {
            const r = rand(seed + i), age = t - e.at, k = age / 0.8;
            if (age < 0 || k > 1) continue;
            const a = -Math.PI * (0.1 + 0.8 * r()), v = (500 + r() * 600) * Math.max(0.5, p.height / 400);
            const x = p.hips[0] + Math.cos(a) * v * age, y = p.hips[1] - p.height * 0.25 + Math.sin(a) * v * age + 900 * age * age;
            html += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(5 + 4 * r())}" fill="${i % 3 ? "#f1d08a" : "#c06a2c"}" stroke="#24150c" stroke-width="2" opacity="${f2(1 - k * 0.5)}"/>`;
          }
          break;
        }
        case "flash":
          flash = Math.max(flash, (e.power ?? 0.6) * (t > e.at ? Math.exp(-(t - e.at) * 5.5) : 0));
          break;
        case "shake":
          shakeAmp = Math.max(shakeAmp, (e.power ?? 0.5) * (t > e.at && t < end ? Math.exp(-(t - e.at) * (3 / (e.dur ?? 1))) : 0));
          break;
        case "rain": case "hail": case "wind": case "storm": {
          // fades in over 0.4 s and out over 0.4 s; drawn in screen space so it fills any frame
          const k = smooth(seg(t, e.at, e.at + 0.4)) * (1 - smooth(seg(t, end - 0.4, end))), pw = e.power ?? 0.7;
          if (k <= 0) break;
          if (e.fx === "storm") { screen += `<rect x="0" y="0" width="${W}" height="${H}" fill="#1c2836" opacity="${f2(0.55 * k * pw)}"/>`; break; }
          // In the world (x -2500…2500, sky down to the ground line), so nothing falls into the cut-open earth.
          const X0 = (e.x ?? 0) - 2500, SPAN = 5000, TOP = 2600;
          if (e.fx === "rain") {
            const n = Math.round(520 * pw), sl = (e.wind ?? 0.25) * 0.5;
            for (let i = 0; i < n; i++) {
              const r = rand(seed + i), sp = 2600 + r() * 900, len = 70 + r() * 70;
              const y = ((t + r() * 10) * sp) % TOP - TOP, x = X0 + r() * SPAN - (y + TOP) * sl;
              html += `<line x1="${f2(x)}" y1="${f2(y)}" x2="${f2(x + len * sl)}" y2="${f2(Math.max(-TOP, y - len))}" stroke="#d6eaff" stroke-width="${f2(3 + r() * 2)}" opacity="${f2(k * (0.35 + r() * 0.35))}"/>`;
            }
          } else if (e.fx === "hail") {
            const n = Math.round(240 * pw);
            for (let i = 0; i < n; i++) {
              const r = rand(seed + i), sp = 1700 + r() * 700, y = ((t + r() * 10) * sp) % TOP - TOP, x = X0 + r() * SPAN + Math.sin(t * 3 + i) * 10;
              html += `<circle cx="${f2(x)}" cy="${f2(Math.min(-8, y))}" r="${f2(8 + r() * 9)}" fill="#f4fbff" stroke="#7f9fb8" stroke-width="2.5" opacity="${f2(k * 0.95)}"/>`;
            }
          } else {
            const dir = e.dir ?? 1, n = Math.round(40 * pw) + 8;
            for (let i = 0; i < n; i++) { // gust lines
              const r = rand(seed + i), sp = 2200 + r() * 1400, y = -60 - r() * 2000, len = 300 + r() * 500, u = ((t + r() * 7) * sp) % (SPAN + len * 2) - len;
              const x = dir > 0 ? X0 + u : X0 + SPAN - u;
              html += `<path d="M ${f2(x)} ${f2(y)} q ${f2(dir * len * 0.5)} ${f2(-40 - r() * 40)} ${f2(dir * len)} 0" stroke="#ffffff" stroke-width="${f2(5 + r() * 4)}" fill="none" stroke-linecap="round" opacity="${f2(k * (0.3 + r() * 0.3))}"/>`;
            }
            for (let i = 0; i < Math.round(50 * pw); i++) { // leaves tumbling across
              const r = rand(seed + 100 + i), sp = 1400 + r() * 1000, u = ((t + r() * 9) * sp) % (SPAN + 200) - 100, x = dir > 0 ? X0 + u : X0 + SPAN - u, y = Math.min(-30, -40 - r() * 1600 + Math.sin(t * 4 + i) * 80);
              html += `<path d="M 0 0 C 8 -14 24 -16 30 -6 C 26 0 30 6 22 10 C 12 14 4 8 0 0 Z" fill="${i % 2 ? "#6fae3e" : "#c9a03a"}" stroke="#24150c" stroke-width="2" transform="translate(${f2(x)},${f2(y)}) rotate(${f2(t * 400 * (r() + 0.3) + i * 40)}) scale(2)" opacity="${f2(k)}"/>`;
            }
          }
          break;
        }
        case "speedlines": {
          const k = smooth(seg(t, e.at, e.at + 0.5)) * (1 - smooth(seg(t, end - 0.3, end)));
          if (k <= 0) break;
          for (let i = 0; i < 26; i++) {
            const r = rand(seed + i), y = 120 + r() * (H - 240), len = 200 + r() * 500, sp = 2600 + r() * 1400;
            const x = W + 200 - ((t * sp + r() * 4000) % (W + 1400));
            screen += `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(len)}" height="${f2(2 + r() * 3)}" rx="2" fill="#fff3da" opacity="${f2(k * (0.15 + r() * 0.25))}"/>`;
          }
          break;
        }
      }
    });
    S.layer("fx").innerHTML = html;
    S.screen.innerHTML = screen;
    S.flash.setAttribute("opacity", f2(clamp(flash)));
    return [shakeAmp * 18 * Math.sin(t * 93), shakeAmp * 12 * Math.cos(t * 71)];
  }

  WA.fx = { render };
})();
