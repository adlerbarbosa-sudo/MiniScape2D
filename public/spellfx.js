/* MiniScape 2D — base dos efeitos de magia em pixel (só visual). 1 pixel da arte = 2 unidades do mundo, como em pixel.js.
   Camadas: marcas no chão (drawGround, dentro do chão da cena), peças em pé (queue, na fila por y) e partículas/clarões (drawTop, por cima).
   Uso: SpellFx.define('nome', (o, F) => {...}) e SpellFx.play('nome', {x, y, tx, ty, r, c}); com {net:true} os outros jogadores também veem.
   Cada efeito compõe: F.fire, F.smoke, F.ember, F.rock, F.ice, F.spark, F.dust, F.wave, F.boom, F.bolt, F.cone, F.mark, F.light, F.shake, F.stand, F.top, F.after, F.over. */
(function () {
    'use strict';
    const U = 2, TAU = Math.PI * 2, R = Math.random, rnd = (a, b) => a + R() * (b - a), snap = (v) => Math.round(v / U) * U, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const lvl = () => (typeof Quality !== 'undefined' && Quality ? Quality.level : 2), cap = () => [90, 420, 900][lvl()] || 420, few = (n) => Math.max(1, Math.round(n * ([0.3, 0.7, 1][lvl()] || 0.7)));
    let calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }

    /* ============ cores ============ */
    const hx = (h) => { h = /^#[0-9a-f]{6}$/i.test(h) ? h : '#ff8a2a'; return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
    const mix = (a, b, t) => { const p = hx(a), q = hx(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const RAMP = {   // do mais quente (nasce) ao mais frio (morre)
        fire: ['#fffbe0', '#ffe680', '#ffb52e', '#f2701d', '#b8321a', '#4f1a1c'], smoke: ['#6b6470', '#585260', '#46414e', '#35313c'], dust: ['#d9c7a0', '#bda67c', '#96805c', '#6e5c43'],
        ice: ['#ffffff', '#d8f6ff', '#9fe2fb', '#5cb4e6', '#2f74b8', '#1c3f78'], spark: ['#ffffff', '#fff6b0', '#ffe04a', '#d99a1c'], steam: ['#ffffff', '#e6eef4', '#c3cfda', '#98a5b3']
    };
    const tints = Object.create(null);
    function ramp(c) { if (Array.isArray(c)) return c; if (RAMP[c]) return RAMP[c]; return tints[c] || (tints[c] = [mix(c, '#ffffff', 0.88), mix(c, '#ffffff', 0.58), mix(c, '#ffffff', 0.24), hx(c) && c, mix(c, '#140a1c', 0.38), mix(c, '#140a1c', 0.7)]); }

    /* ============ bolhas de pixel (cache): borda irregular, miolo mais claro ============ */
    const blobs = Object.create(null); let blobN = 0;
    function blob(r, out, inn, v) {
        const k = r + out + inn + v; let c = blobs[k]; if (c) return c;
        if (++blobN > 900) { for (const q in blobs) delete blobs[q]; blobN = 1; }
        const s = r * 2 + 3, m = r + 1; c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
        for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
            const dx = x - m, dy = y - m, a = Math.atan2(dy, dx), e = r + (r > 1 ? Math.sin(a * 3 + v * 2.1) * 0.35 * Math.min(2, r * 0.4) + Math.sin(a * 5 + v * 4.7) * 0.4 : 0), d = Math.hypot(dx, dy); if (d > e + 0.25) continue;
            g.fillStyle = r > 1 && Math.hypot(dx + r * 0.18, dy - r * 0.22) < e * 0.62 ? inn : out; g.fillRect(x, y, 1, 1);
        }
        return blobs[k] = c;
    }

    /* ============ partículas ============ */
    const parts = [], jobs = [], stands = [], tops = [], marks = [], lights = []; let last = 0, map = null, shk = 0, shkT = 0, shkM = 1;
    /* k: 'b' bolha (some encolhendo) · 'p' pixel · 's' risco na direção do movimento · 'r' pedra que quica */
    function part(k, x, y, o) { if (parts.length >= cap()) return null; const p = Object.assign({ k, x, y, z: 0, vx: 0, vy: 0, vz: 0, g: 0, dr: 0, r: 2, r1: null, life: 0.6, t: 0, v: (R() * 4) | 0, a: 1, rm: RAMP.fire }, o); parts.push(p); return p; }
    const F = {
        U, R: rnd, ramp, mix, few, snap, part, level: lvl,
        fire(x, y, o) { o = o || {}; const n = few(o.n || 6), sp = o.sp || 14, s = o.s || 3; for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * (o.r || 6); part('b', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, { z: o.z || 0, vx: Math.cos(a) * sp * R() + (o.vx || 0), vy: Math.sin(a) * sp * 0.5 * R() + (o.vy || 0), vz: rnd(20, 62) * (o.up == null ? 1 : o.up), dr: 1.6, r: rnd(s * 0.7, s * 1.35), r1: 0.4, life: rnd(0.3, 0.7) * (o.life || 1), rm: ramp(o.c || 'fire') }); } },
        smoke(x, y, o) { o = o || {}; const n = few(o.n || 4); for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * (o.r || 8), s = o.s || 4; part('b', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, { z: (o.z || 0) + R() * 8, vx: Math.cos(a) * (o.sp || 10) + rnd(-4, 8), vz: rnd(16, 34), dr: 0.7, r: s * 0.6, r1: s * rnd(1, 1.6), life: rnd(0.7, 1.5) * (o.life || 1), rm: ramp(o.c || 'smoke'), a: o.a || 0.6, fade: 1 }); } },
        ember(x, y, o) { o = o || {}; const n = few(o.n || 10), sp = o.sp || 70; for (let i = 0; i < n; i++) { const a = R() * TAU, s = rnd(0.3, 1) * sp; part('p', x + rnd(-3, 3), y + rnd(-2, 2), { z: o.z || 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.55, vz: rnd(30, 110) * (o.up == null ? 1 : o.up), g: o.g == null ? 90 : o.g, dr: 0.9, r: R() < 0.3 ? 2 : 1, life: rnd(0.5, 1.2) * (o.life || 1), rm: ramp(o.c || 'fire'), flick: 1 }); } },
        spark(x, y, o) { o = o || {}; const n = few(o.n || 8), sp = o.sp || 170; for (let i = 0; i < n; i++) { const a = o.a == null ? R() * TAU : o.a + rnd(-1, 1) * (o.w || 0.5), s = rnd(0.4, 1) * sp; part('s', x, y, { z: o.z || 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, dr: 5, len: o.len || 0.05, life: rnd(0.16, 0.38), rm: ramp(o.c || 'spark') }); } },
        rock(x, y, o) { o = o || {}; const n = few(o.n || 7), sp = o.sp || 90; for (let i = 0; i < n; i++) { const a = R() * TAU, s = rnd(0.3, 1) * sp; part('r', x, y, { z: 3, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.55, vz: rnd(80, 190), g: 420, r: rnd(1, o.s || 3), life: rnd(0.8, 1.5), rm: ramp(o.c || ['#a59a90', '#7b7169', '#544c48']) }); } },
        dust(x, y, o) { o = o || {}; const n = few(o.n || 10), sp = o.sp || 70; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.2, 0.2); part('b', x + Math.cos(a) * 6, y + Math.sin(a) * 4, { vx: Math.cos(a) * sp * rnd(0.6, 1.1), vy: Math.sin(a) * sp * 0.55 * rnd(0.6, 1.1), vz: rnd(4, 18), dr: 3, r: o.s || 3, r1: (o.s || 3) * 1.6, life: rnd(0.4, 0.8), rm: ramp(o.c || 'dust'), a: 0.7, fade: 1 }); } },
        ice(x, y, o) { o = o || {}; F.ember(x, y, Object.assign({ c: 'ice', g: 160 }, o)); },
        /* onda no chão: anel de pixels que se abre */
        wave(x, y, r, c, o) { o = o || {}; const rm = ramp(c || 'fire'), ms = o.ms || 420, r0 = o.r0 || 6, th = o.th || 3; jobs.push({ g: 1, t: 0, ms, d(ctx, u) { const e = 1 - (1 - u) * (1 - u), rr = r0 + (r - r0) * e, w = Math.max(1, Math.round(th * (1 - u))); for (let i = 0; i < w; i++) pring(ctx, x, y, rr - i * U, rm[clamp((u * 3 + i) | 0, 0, rm.length - 1)], 1 - u * u, u > 0.55 ? 0.5 : 1); } }); },
        light(x, y, r, c, ms, a) { if (lights.length < 24) { const l = { x, y, r: r || 120, c: ramp(c || 'fire')[2], ms: ms || 400, t: 0, a: a || 1 }; lights.push(l); return l; } return null; },
        shake(p, ms) { if (calm || lvl() === 0) return; if (p >= shk * (1 - shkT / shkM)) { shk = Math.min(9, p); shkT = 0; shkM = ms || 260; } },
        shakeAt(x, y, p, ms) { try { const d = Math.hypot(player.x - x, player.y - y); if (d < 520) F.shake(p * (1 - d / 620), ms); } catch (e) { } },
        after(ms, fn) { jobs.push({ t: 0, ms, end: fn }); },
        over(ms, fn, end, per) { jobs.push({ t: 0, ms, f: fn, end, per }); },   // per: solta peças a cada chamada (não por dt); roda no máximo 60 vezes por segundo, para não encher a tela em monitor rápido
        /* peça em pé: fn(ctx, u 0..1, s) entra na fila por y; top: igual, por cima de tudo; floor: no chão */
        stand(y, ms, fn) { const s = { y, ms, t: 0, fn }; stands.push(s); return s; }, top(ms, fn) { const s = { ms, t: 0, fn }; tops.push(s); return s; }, floor(ms, fn) { jobs.push({ g: 1, t: 0, ms, d: fn }); },
        /* marca no chão: 'burn' | 'crater' | 'crack' | 'frost' | 'glow' */
        mark(kind, x, y, r, o) { o = o || {}; while (marks.length > (lvl() ? 46 : 14)) marks.shift(); marks.push({ cv: markArt(kind, r, o.c), hot: kind === 'burn' || kind === 'crater' ? markArt('hot', r, o.c || 'fire') : null, x, y, r, t: 0, ms: o.ms || 7000 }); },
        boom(x, y, r, o) {   // explosão completa: clarão, bola de fogo, brasas, fumaça, onda, marca
            o = o || {}; const c = o.c || 'fire', k = r / 60; F.light(x, y - 8, r * 2.6, c, 520, 1); F.wave(x, y, r * 1.05, c, { th: 4, ms: 420 }); flashDisc(x, y - 6, r * 0.7, c);
            for (let i = 0; i < few(16 * k + 8); i++) { const a = R() * TAU, s = rnd(0.2, 1) * r * 3; part('b', x, y, { z: 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vz: rnd(10, 90), dr: 5, r: rnd(3, 5.5) * Math.sqrt(k), r1: 0.5, life: rnd(0.35, 0.75), rm: ramp(c) }); }
            F.ember(x, y, { n: 14 * k + 6, c, sp: r * 1.9 }); F.after(90, () => F.smoke(x, y - 6, { n: 8 * k + 3, r: r * 0.5, s: 4 + 2 * k, sp: 18 })); if (o.rock !== false) F.rock(x, y, { n: 6 * k + 3, sp: r * 1.6 }); if (o.mark !== false) F.mark(o.mark || 'burn', x, y, r * 0.72, { c: c === 'fire' ? null : c }); F.shakeAt(x, y, o.shake == null ? 2.5 + 2.5 * k : o.shake, 300);
        },
        /* raio quebrado em pixels, com ramos */
        bolt(x, y, tx, ty, c, o) {
            o = o || {}; const rm = ramp(c || 'spark'), mk = () => { const n = Math.max(3, Math.round(Math.hypot(tx - x, ty - y) / 22)), a = [[x, y]]; const nx = -(ty - y), ny = tx - x, L = Math.hypot(nx, ny) || 1; for (let i = 1; i < n; i++) { const j = rnd(-1, 1) * (o.j || 12); a.push([x + (tx - x) * i / n + nx / L * j, y + (ty - y) * i / n + ny / L * j]); } a.push([tx, ty]); return a; };
            let pts = mk(), br = null, fr = -1; F.light((x + tx) / 2, (y + ty) / 2, 130, c || 'spark', 220, 0.9);
            tops.push({ ms: o.ms || 240, t: 0, fn(ctx, u) { const q = (u * 5) | 0; if (q !== fr) { fr = q; pts = mk(); const b = pts[(1 + R() * (pts.length - 2)) | 0]; br = b ? [b, [b[0] + rnd(-34, 34), b[1] + rnd(8, 34)]] : null; } ctx.globalAlpha = u > 0.7 ? 0.6 : 1; for (let i = 1; i < pts.length; i++) { pline(ctx, pts[i - 1], pts[i], rm[3], 3); } if (br) pline(ctx, br[0], br[1], rm[2], 1); for (let i = 1; i < pts.length; i++) pline(ctx, pts[i - 1], pts[i], rm[0], 1); } });
            F.spark(tx, ty, { n: 9, c: c || 'spark' });
        },
        /* jato em cone: sopro contínuo de fogo/gelo/etc. o: {ms, w (meia abertura), c, z} */
        cone(x, y, ang, r, o) {
            o = o || {}; const c = o.c || 'fire', ms = o.ms || 700, w = o.w || 0.42, rm = ramp(c), z = o.z || 0; let acc = 0; const L = F.light(x + Math.cos(ang) * r * 0.45, y + Math.sin(ang) * r * 0.45, r * 1.25, c, ms + 250, 1);
            F.over(ms, (u, dt, ps) => { const px = ps && o.from ? o.from() : null; if (px) { x = px.x; y = px.y; if (L) { L.x = x + Math.cos(ang) * r * 0.45; L.y = y + Math.sin(ang) * r * 0.45; } } acc += dt * (o.rate || 130) * ([0.35, 0.7, 1][lvl()] || 0.7); while (acc > 1) { acc--; const q = (R() + R() - 1) * w, a = ang + q, life = rnd(0.34, 0.6), sp = r / life * rnd(0.75, 1.05); part('b', x + Math.cos(a) * 6, y + Math.sin(a) * 6, { z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rnd(-z * 0.8, 16), r: 1.2, r1: rnd(4, 7.5) * (o.s || 1), grow: 1, life, rm, dr: 0.6 }); if (R() < 0.22) part('p', x, y, { z, vx: Math.cos(a) * sp * 1.1, vy: Math.sin(a) * sp * 1.1, vz: rnd(0, 50), g: 60, r: 1, life: life * 1.5, rm, flick: 1, dr: 1 }); } });
            F.after(ms, () => F.smoke(x + Math.cos(ang) * r * 0.6, y + Math.sin(ang) * r * 0.6, { n: 6, r: r * 0.35, s: 5 }));
        },
        pline, pring, blob, flash: flashDisc
    };
    function flashDisc(x, y, r, c) { const rm = ramp(c); tops.push({ ms: 170, t: 0, fn(ctx, u) { const k = Math.max(1, Math.round(r / U * (0.55 + u * 0.5))), b = blob(Math.min(48, k), rm[u < 0.4 ? 1 : 2], rm[0], 1); ctx.globalAlpha = u < 0.5 ? 0.95 : 0.55; put(ctx, b, x, y); } }); }
    function put(ctx, b, x, y) { ctx.drawImage(b, snap(x - b.width), snap(y - b.height), b.width * U, b.height * U); }
    function pline(ctx, a, b, c, w) { ctx.fillStyle = c; const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / U) || 1, s = w * U, h = ((w - 1) / 2) * U; for (let i = 0; i <= n; i++) ctx.fillRect(snap(a[0] + (b[0] - a[0]) * i / n - h), snap(a[1] + (b[1] - a[1]) * i / n - h), s, s); }
    function pring(ctx, x, y, r, c, a, dens) { if (r < 2) return; ctx.globalAlpha = a; ctx.fillStyle = c; const n = Math.min(520, Math.ceil(TAU * r / U)); for (let i = 0; i < n; i++) { if (dens < 1 && ((i * 7) % 10) / 10 > dens) continue; const q = i / n * TAU; ctx.fillRect(snap(x + Math.cos(q) * r), snap(y + Math.sin(q) * r * 0.6), U, U); } }

    /* ============ marcas no chão (cache por tipo, tamanho e cor) ============ */
    const mc = Object.create(null); let mcN = 0;
    function markArt(kind, r, c) {
        const q = Math.max(6, Math.round(r / U / 3) * 3), v = (R() * 3) | 0, k = kind + q + '|' + (c || '') + v; if (mc[k]) return mc[k]; if (++mcN > 90) { for (const z in mc) delete mc[z]; mcN = 1; }
        const W = q * 2 + 5, H = Math.ceil(q * 1.2) + 5, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), cx = W / 2, cy = H / 2, px = (x, y, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); }, rm = ramp(c || (kind === 'frost' ? 'ice' : 'fire'));
        let s = 77 + q * 13 + v * 991; const rr = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, ph = v * 2.3;
        const edge = (a) => 0.82 + 0.1 * Math.sin(a * 3 + ph) + 0.08 * Math.sin(a * 7 + ph * 3);
        if (kind === 'burn' || kind === 'crater' || kind === 'frost' || kind === 'glow') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const dx = (x + 0.5 - cx) / q, dy = (y + 0.5 - cy) / (q * 0.6), d = Math.hypot(dx, dy), e = edge(Math.atan2(dy, dx)); if (d > e) continue; const t = d / e, n = rr();
            if (kind === 'burn') { if (t > 0.72 && n < (t - 0.72) * 3.2) continue; px(x, y, t < 0.45 ? 'rgba(18,12,14,.82)' : t < 0.75 ? 'rgba(30,20,18,.66)' : 'rgba(44,30,22,.42)'); if (n > 0.95) px(x, y, 'rgba(120,108,100,.6)'); }
            else if (kind === 'crater') { if (t > 0.86) { if (n < 0.55) px(x, y, dy < 0 ? 'rgba(168,146,116,.85)' : 'rgba(110,90,68,.85)'); } else px(x, y, dy < -0.25 * (1 - t) - 0.3 ? 'rgba(26,18,18,.9)' : t < 0.5 ? 'rgba(48,34,28,.88)' : 'rgba(70,52,40,.85)'); }
            else if (kind === 'frost') { if (t > 0.6 && n < (t - 0.6) * 1.8) continue; px(x, y, n > 0.9 ? '#ffffff' : t < 0.5 ? 'rgba(200,240,255,.72)' : 'rgba(150,212,244,.55)'); }
            else { if (n < t * 0.9) continue; px(x, y, rm[clamp((t * 4) | 0, 1, 4)]); }
        }
        if (kind === 'hot' || kind === 'crack') { const n = 7; for (let i = 0; i < n; i++) { let a = i / n * TAU + rr() * 0.6, x = cx, y = cy; const L = q * (0.5 + rr() * 0.38); for (let j = 0; j < L; j++) { a += (rr() - 0.5) * 0.7; x += Math.cos(a); y += Math.sin(a) * 0.6; if (kind === 'crack') { px(x, y, 'rgba(22,16,18,.88)'); px(x, y + 1, 'rgba(190,170,140,.35)'); } else px(x, y, rm[j < L * 0.35 ? 1 : j < L * 0.7 ? 2 : 3]); } } }
        return mc[k] = cv;
    }

    /* ============ tempo ============ */
    const STEP = 1 / 60;
    function clear() { parts.length = jobs.length = stands.length = tops.length = marks.length = lights.length = 0; shk = 0; }
    function tick() {
        const now = performance.now(); let dt = (now - last) / 1000; last = now; if (typeof currentMap !== 'undefined' && currentMap !== map) { map = currentMap; clear(); } if (!(dt > 0)) return; if (dt > 0.1) dt = 0.1; const ms = dt * 1000;
        for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; j.t += ms; if (j.f) try { if (!j.per) j.f(Math.min(1, j.t / j.ms), dt, true); else { j.s = (j.s || 0) + dt; j.a = (j.a === undefined ? STEP : j.a + dt); if (j.a >= STEP - 0.001) { j.a = Math.min(j.a - STEP, STEP); const s = j.s; j.s = 0; j.f(Math.min(1, j.t / j.ms), s, true); } } } catch (e) { j.t = j.ms; } if (j.t >= j.ms) { jobs.splice(i, 1); if (j.end) try { j.end(); } catch (e) { console.error('SpellFx', e); } } }
        for (const L of [stands, tops, marks, lights]) for (let i = L.length - 1; i >= 0; i--) { L[i].t += ms; if (L[i].t >= L[i].ms) L.splice(i, 1); }
        const rub = Math.pow(0.7, dt * 60); let w = 0; for (let i = 0; i < parts.length; i++) {
            const p = parts[i]; p.t += dt; if (p.t >= p.life) continue; const k = p.dr ? Math.exp(-p.dr * dt) : 1; p.vx *= k; p.vy *= k; p.vz = p.vz * (p.g ? 1 : k) - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            if (p.z < 0) { p.z = 0; if (p.k === 'r' && p.vz < -40) { p.vz *= -0.38; p.vx *= 0.6; p.vy *= 0.6; } else { p.vz = 0; if (p.g) { p.vx *= rub; p.vy *= rub; } } } parts[w++] = p;
        } parts.length = w; if (shk) { shkT += ms; if (shkT >= shkM) shk = 0; }
    }
    const safe = (ctx, f) => { ctx.save(); ctx.imageSmoothingEnabled = false; try { f(); } catch (e) { console.error('SpellFx', e); } ctx.restore(); };
    const seen = (V, x, y, m) => !V || (x > V.x - m && x < V.x + V.w + m && y > V.y - m && y < V.y + V.h + m);
    const S = {
        F, get list() { return defs; }, clear, ramp, mix,
        define(name, fn) { defs[name] = fn; },
        has: (name) => !!defs[name],
        play(name, o) {
            o = o || {}; const fn = defs[name]; if (!fn) return false; if (o.tx == null) o.tx = o.x; if (o.ty == null) o.ty = o.y; if (typeof document !== 'undefined' && document.hidden) return true;
            if (o.net && window.RemoteFx) RemoteFx.out('sp', o.c, o.x, o.y, o.tx, o.ty, o.r, name);
            try { fn(o, F); } catch (e) { console.error('SpellFx ' + name, e); } return true;
        },
        shake: F.shake, shakeAt: F.shakeAt,   // tremor de fora das magias (Fenda Instável)
        frame: tick,   // uma vez por quadro, no começo do draw()
        shakeCam(off) { if (!shk) return off; const k = shk * (1 - shkT / shkM), t = shkT / 1000; off.x += Math.round(Math.sin(t * 71) * k); off.y += Math.round(Math.cos(t * 87) * k * 0.8); return off; },
        drawGround(ctx, V) {
            if (!marks.length && !jobs.length) return;
            safe(ctx, () => {
                for (const m of marks) { if (!seen(V, m.x, m.y, m.r + 20)) continue; const u = m.t / m.ms; ctx.globalAlpha = u > 0.7 ? Math.ceil((1 - u) / 0.3 * 5) / 5 : Math.min(1, m.t / 60); ctx.drawImage(m.cv, snap(m.x - m.cv.width), snap(m.y - m.cv.height), m.cv.width * U, m.cv.height * U); if (m.hot && u < 0.34) { ctx.globalAlpha = Math.max(0, 1 - u / 0.34) * (0.8 + 0.2 * Math.sin(m.t / 90)); ctx.drawImage(m.hot, snap(m.x - m.hot.width), snap(m.y - m.hot.height), m.hot.width * U, m.hot.height * U); } }
                for (const j of jobs) if (j.g) { ctx.globalAlpha = 1; j.d(ctx, Math.min(1, j.t / j.ms), j); }
            });
        },
        queue(q) { for (const s of stands) q.push({ type: 'fn', sortY: s.y, fn: (ctx) => safe(ctx, () => s.fn(ctx, s.t / s.ms, s)) }); },
        /* gl (0..1): segunda passada por cima da noite, só do que brilha, para o fogo não apagar no escuro */
        drawTop(ctx, V, gl) {
            if ((!parts.length && !tops.length && !lights.length) || (gl && window.Tilt && Tilt.on())) return;
            safe(ctx, () => {
                const m = gl || 1; if (!gl && lvl() > 0) { ctx.globalCompositeOperation = 'lighter'; for (const l of lights) if (seen(V, l.x, l.y, l.r)) { ctx.globalAlpha = 0.2 * l.a * lk(l); ctx.drawImage(glow(l.c), l.x - l.r, l.y - l.r * 0.8, l.r * 2, l.r * 1.6); } ctx.globalCompositeOperation = 'source-over'; }
                for (const p of parts) {
                    if (!seen(V, p.x, p.y - p.z, 24) || (gl && (p.fade || p.k === 'r'))) continue; const u = p.t / p.life, n = p.rm.length, i = Math.min(n - 1, (u * n) | 0), X = p.x, Y = p.y - p.z; ctx.globalAlpha = p.fade ? p.a * Math.ceil((1 - u) * 4) / 4 : p.a * m;
                    if (p.k === 'b') { const e = p.grow ? (u < 0.7 ? p.r + (p.r1 - p.r) * u / 0.7 : p.r1 * (1 - (u - 0.7) / 0.3)) : p.r1 == null ? p.r : p.r + (p.r1 - p.r) * u, r = Math.round(e); if (r < 1) { ctx.fillStyle = p.rm[i]; ctx.fillRect(snap(X), snap(Y), U, U); } else put(ctx, blob(Math.min(20, r), p.rm[i], p.rm[Math.max(0, i - 1)], p.v), X, Y); }
                    else if (p.k === 'p') { if (p.flick && u > 0.5 && ((p.t * 24) | 0) % 2) continue; ctx.fillStyle = p.rm[i]; const s = Math.max(1, Math.round(p.r)) * U; ctx.fillRect(snap(X), snap(Y), s, s); }
                    else if (p.k === 's') pline(ctx, [X, Y], [X - p.vx * p.len, Y - p.vy * p.len], p.rm[i], 1);
                    else { const s = Math.round(p.r) * U; ctx.globalAlpha = u > 0.8 ? 0.5 : 1; ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(snap(X), snap(p.y + s), s, U); ctx.fillStyle = p.rm[2] || p.rm[1]; ctx.fillRect(snap(X), snap(Y), s, s); ctx.fillStyle = p.rm[0]; ctx.fillRect(snap(X), snap(Y), Math.max(U, s - U), Math.max(U, s - U)); }
                }
                for (const s of tops) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; s.fn(ctx, s.t / s.ms, s); }
            });
        },
        /* luz das magias à noite (env.js): each(x, y, raio, cor, força 0..1) */
        lights(each) { for (const l of lights) each(l.x, l.y, l.r, 'rgba(' + hx(l.c).join(',') + ',0.95)', l.a * lk(l)); },
        addLight: F.light, count: () => ({ parts: parts.length, jobs: jobs.length, marks: marks.length, stands: stands.length, tops: tops.length, lights: lights.length })
    };
    const lk = (l) => { const u = l.t / l.ms; return Math.min(1, u * 12) * (u < 0.5 ? 1 : (1 - u) * 2); };
    const gl = Object.create(null); function glow(c) { if (gl[c]) return gl[c]; const v = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, c); q.addColorStop(1, mix(c, '#000000', 1) + '00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return gl[c] = v; }
    const defs = Object.create(null);

    /* ============ formas prontas ============ */
    S.define('boom', (o, F) => F.boom(o.x, o.y, o.r || 60, { c: o.c || 'fire' }));
    S.define('wave', (o, F) => { F.wave(o.x, o.y, o.r || 80, o.c || 'fire'); F.dust(o.x, o.y, { sp: (o.r || 80) * 1.5 }); });
    S.define('cone', (o, F) => F.cone(o.x, o.y, Math.atan2(o.ty - o.y, o.tx - o.x), o.r || 120, { c: o.c || 'fire' }));
    S.define('bolt', (o, F) => F.bolt(o.x, o.y, o.tx, o.ty, o.c || 'spark'));
    window.SpellFx = S;
})();
