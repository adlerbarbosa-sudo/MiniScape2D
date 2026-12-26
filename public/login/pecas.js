/* MiniScape 2D: peças da cena de entrada (torres, muralhas, casas, árvores, gente miúda), pintadas com o motor.js. */
(function (root) {
    'use strict';
    const K = root.LoginKit, { c, glow, lit, ramp, Layer, def, h2, bay, clamp } = K, fl = Math.floor, rnd = Math.round, abs = Math.abs, sin = Math.sin, min = Math.min, max = Math.max;
    /* rampas: do escuro para o claro */
    const R = {
        cream: ramp('#4a3f55 #75647a #9c8a8c #c0ad9c #dccbaa #f3e6c4'), white: ramp('#4c5474 #7683a0 #9fadc0 #c3cfd8 #e0e8ea #fafcf6'), dark: ramp('#1f1c2c #322e42 #474459 #605e72 #7e7d8c #a3a3aa'),
        blue: ramp('#1d2550 #2c3d7a #3c5ba4 #5380c8 #7fabe2'), teal: ramp('#0f3a48 #17565e #237a78 #3aa08e #72c8a8'), red: ramp('#451428 #6e1f30 #9a3038 #c24a42 #e07a5c'), tile: ramp('#5a2a2c #854034 #ae5a3c #d07c4c #eaa468'), slate: ramp('#2a2c44 #3d425e #545b7a #707a98 #98a4b8'), straw: ramp('#6a4a24 #92682e #ba8c3e #dab058 #f0d484'),
        wood: ramp('#2e1c18 #4a2f22 #6b462e #8f6440 #b58a5a'), plaster: ramp('#8a7468 #b39c84 #d6c2a0 #ecdcbc #fbf2da'), grass: ramp('#274a34 #35643a #4a8242 #68a24c #92c05c #bcd878'), leaf: ramp('#1c3a34 #27543a #3a7440 #589648 #84b856'), pine: ramp('#142e34 #1c443c #2a5e46 #417c50 #64985a'), dirt: ramp('#5a4434 #7a5e44 #9c7e58 #bc9e74 #d8be94'), rock: ramp('#2e2f42 #474a5e #64687c #868b9a #aeb3ba #d2d5d4'), gold: ramp('#7a4a18 #b8802a #e8b840 #ffe68a')
    };
    const DK = c('#241a2a'), GLASS = '#5a6c94';
    const win = (g, day) => glow('#ffcb62', day || GLASS, g), winHi = (g, day) => glow('#fff2b0', day || '#7f95b8', g);

    /* pedra: u = 0 (lado da luz) a 1; textura de blocos */
    const tone = (P, s, x, y) => P[clamp(fl(s * (P.length - 1) + bay(x, y) * 0.9 + 0.05), 0, P.length - 1)];
    function brick(P, s, x, y, seed, ch, bl) { ch = ch || 4; bl = bl || 7; const row = fl(y / ch), ox = x + (row & 1 ? bl >> 1 : 0) + 700, col = fl(ox / bl), r = h2(col, row, seed); let k = s; if (r < 0.13) k -= 0.14; else if (r > 0.9) k += 0.12; if (y % ch === ch - 1) k -= h2(x >> 1, row, seed + 5) > 0.35 ? 0.13 : 0; else if (ox % bl === 0 && h2(col, row, seed + 9) > 0.3) k -= 0.12; else if (y % ch === 0 && r > 0.6) k += 0.05; return P[clamp(fl(k * P.length), 0, P.length - 1)]; }

    /* ameias em cima de um trecho reto */
    function crenel(L, x, w, top, P, s, o) { o = o || {}; const m = o.m || 3, g = o.g || 2, h = o.h || 4; for (let i = 0; i * (m + g) < w; i++) { const X = x + i * (m + g), ww = min(m, w - i * (m + g)); for (let k = 0; k < ww; k++) for (let j = 1; j <= h; j++) L.set(X + k, top - j, P[clamp(fl((s(X + k) + (j === h ? 0.16 : k === 0 ? 0.06 : 0)) * P.length), 0, P.length - 1)]); } }
    /* torre redonda; o: { x: meio, w, top, base, P, seed, roof: { h, P, over }, win: [[dx, y, turma]], ring } */
    function tower(L, o) {
        const { x, w, top, base, P } = o, x0 = rnd(x - w / 2), sh = (i, ww) => { const u = (i + 0.5) / ww; return 0.95 - Math.pow(abs(u - 0.28) / 0.72, 1.35) * 0.82; }, seed = o.seed || 1;
        for (let y = top; y < base; y++) for (let i = 0; i < w; i++) L.set(x0 + i, y, brick(P, sh(i, w) - (y - top) / max(1, base - top) * 0.1, i, y, seed, o.ch, o.bl));
        const r = o.ring == null ? 2 : o.ring, rh = o.rh || 5;
        if (r) { for (let i = -r; i < w + r; i++) { const s = sh(i + r, w + r * 2); for (let j = 0; j < rh; j++) L.set(x0 + i, top - j, P[clamp(fl((s + (j === rh - 1 ? 0.12 : 0)) * P.length), 0, P.length - 1)]); const cor = mod3(i); if (i >= 0 && i < w) { L.set(x0 + i, top + 1, P[0]); L.set(x0 + i, top + 2, cor ? P[1] : tone(P, s * 0.8, i, 0)); L.set(x0 + i, top + 3, cor ? tone(P, s * 0.62, i, 1) : tone(P, s * 0.75, i, 1)); } } }
        const t2 = r ? top - rh + 1 : top; if (o.crenel !== false) crenel(L, x0 - r, w + r * 2, t2, P, (X) => sh(X - x0 + r, w + r * 2), o.cr);
        if (o.roof) cone(L, x, t2 - (o.roof.lift == null ? 1 : o.roof.lift), w + r * 2 + (o.roof.over == null ? 4 : o.roof.over), o.roof.h, o.roof.P, o.roof);
        (o.win || []).forEach((q) => slit(L, x + q[0], q[1], q[2], q[3], q[4]));
    }
    const mod3 = (i) => ((i % 3) + 3) % 3 === 0;
    function slit(L, x, y, g, w, h) { w = w || 2; h = h || 5; x = rnd(x - w / 2); for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const e = i < 0 || j < 0 || i === w || j === h; if (e) { if (!(j < 0 && (i < 0 || i === w))) L.set(x + i, y + j, j === h ? R.cream[4] : DK); } else L.set(x + i, y + j, j === 0 && w > 2 && (i === 0 || i === w - 1) ? DK : j < h / 2 ? winHi(g) : win(g)); } }
    /* telhado em cone, com fileiras de telha */
    function cone(L, x, y, w, h, P, o) {
        o = o || {}; for (let j = 0; j <= h; j++) { const f = j / h, ww = max(1, (w / 2) * Math.pow(f, o.pow || 1.12) + (j > h - 3 ? 1 : 0)), Y = rnd(y - h + j); for (let i = -Math.ceil(ww); i <= ww; i++) { if (abs(i) > ww) continue; const u = (i + ww) / (ww * 2 || 1); let s = 0.98 - Math.pow(abs(u - 0.27) / 0.73, 1.25) * 0.86; const row = fl((j + abs(i) * 0.12) / 3); if (rnd(j + abs(i) * 0.12) % 3 === 2) s -= 0.18; else if (h2(fl((i + (row & 1) * 2) / 3), row, 5) > 0.78) s -= 0.1; if (j === h) s -= 0.3; L.set(rnd(x + i), Y, P[clamp(fl(s * P.length), 0, P.length - 1)]); } }
        L.set(rnd(x), rnd(y - h) - 1, R.gold[2]); L.set(rnd(x), rnd(y - h) - 2, R.gold[3]); L.set(rnd(x), rnd(y - h) - 3, R.gold[1]);
    }
    /* muralha reta */
    function wall(L, x0, x1, top, base, P, seed, o) {
        o = o || {}; const s0 = o.s || 0.7; for (let y = top; y < base; y++) for (let x = x0; x < x1; x++) { let s = s0 - (y - top) / max(1, base - top) * 0.16; if (y - top < 2) s += 0.14; else if (y - top === 2) s -= 0.3; if (o.shadow) for (const q of o.shadow) if (x >= q[0] && x < q[0] + q[1] - (y - top) * 0.12) s -= 0.2; L.set(x, y, brick(P, s, x, y, seed, o.ch, o.bl)); }
        if (o.crenel !== false) crenel(L, x0, x1 - x0, top, P, () => s0 + 0.08, o.cr);
    }
    /* corpo de prédio com telhado de duas águas visto de lado: linha de cima mais curta */
    function gable(L, x0, x1, y, h, P, o) { o = o || {}; const ins = o.ins == null ? h * 0.45 : o.ins; for (let j = 0; j <= h; j++) { const f = j / h, a = rnd(x0 + ins * (1 - f)), b = rnd(x1 - ins * (1 - f)), Y = y - h + j; for (let x = a; x < b; x++) { let s = 0.86 - f * 0.22 - (x - a) / (b - a) * 0.12; const row = fl(j / 3); if (j % 3 === 2) s -= 0.17; else if (h2(fl((x + (row & 1) * 2) / 4), row, o.seed || 3) > 0.8) s -= 0.12; if (j === 0) s = 1; if (j === h) s -= 0.25; L.set(x, Y, P[clamp(fl(s * P.length), 0, P.length - 1)]); } } }
    /* frente triangular */
    function front(L, x0, x1, y, h, wallF, P) { const w = x1 - x0, cx = (x0 + x1) / 2; for (let j = 0; j <= h; j++) { const hw = (w / 2) * (j / h); for (let x = Math.ceil(cx - hw); x < cx + hw; x++) L.set(x, y - h + j, wallF(x, y - h + j)); } for (let j = 0; j <= h + 1; j++) { const hw = (w / 2 + 1.5) * (j / h); for (let k = 0; k < 3; k++) { L.set(cx - hw + k - 1, y - h + j - 1, P[k === 0 ? 4 : 3]); L.set(cx + hw - k, y - h + j - 1, P[k === 0 ? 1 : 2]); } } }
    function flagpole(L, x, y, h) { for (let j = 0; j < h; j++) L.set(x, y - j, j === h - 1 ? R.gold[3] : R.wood[3]); }
    /* estandarte pendurado na parede, com a coroa */
    function banner(L, x, y, w, h, P, gold) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (j > h - 3 && abs(i - (w - 1) / 2) < (j - h + 3) * 1.2) continue; L.set(x + i, y + j, i === 0 || i === w - 1 ? R.gold[1] : P[j < 1 ? 1 : i < w / 2 ? 3 : 2]); } const m = x + fl(w / 2), Y = y + fl(h * 0.36); if (w >= 7) { [[-2, 0], [0, 0], [2, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 2], [0, 2], [1, 2]].forEach((q) => L.set(m + q[0], Y + q[1], gold || R.gold[2])); } else { L.set(m, Y, R.gold[2]); L.set(m - 1, Y + 1, R.gold[2]); L.set(m + 1, Y + 1, R.gold[2]); L.set(m, Y + 1, R.gold[3]); } }
    /* portão em arco com grade; devolve o vão */
    function gate(L, x, base, w, h, P) { for (let j = -2; j < h; j++) for (let i = -2; i < w + 2; i++) { const cx = (w - 1) / 2, arch = (ii, jj, ww) => { const y = h - 1 - jj, r = ww / 2; return y < h - r ? true : Math.hypot(ii - cx, y - (h - r)) <= r; }, X = x + i, Y = base - h + j; if (i >= 0 && i < w && j >= 0 && arch(i, j, w)) L.set(X, Y, c('#120d18')); else if (Y < base && Math.hypot(i - cx, max(0, h - 1 - j - (h - w / 2))) <= w / 2 + 2.2) L.set(X, Y, ((i + j) & 3) === 0 ? P[2] : i < cx ? P[5] : P[4]); } }

    /* casa. o: { x, base, w, h, roof, seed, side: telhado de lado, tim: madeirame, g: turma de luz, chim } → devolve a boca da chaminé */
    function house(L, o) {
        const { x, base, w, h } = o, seed = o.seed || 1, top = base - h, P = o.wall || R.plaster, T = R.wood, big = w > 22;
        const wf = (X, Y) => { let s = 0.8 - (X - x) / w * 0.26 - (Y < top + 2 && !o.front ? 0.25 : 0); if (Y >= base - (big ? 3 : 2)) return R.rock[clamp(fl(1.5 + h2(X >> 1, Y, seed) * 2.4), 0, 5)]; return P[clamp(fl(s * P.length + (h2(X, Y, seed) > 0.93 ? -1 : 0)), 0, P.length - 1)]; };
        for (let Y = top; Y < base; Y++) for (let X = x; X < x + w; X++) L.set(X, Y, wf(X, Y));
        const beam = (X0, Y0, X1, Y1) => { L.line(X0, Y0, X1, Y1, T[1]); if (w > 42) { if (X0 === X1) L.line(X0 + 1, Y0, X1 + 1, Y1, T[2]); else if (Y0 === Y1) L.line(X0, Y0 + 1, X1, Y1 + 1, T[0]); else L.line(X0 + 1, Y0, X1 + 1, Y1, T[1]); } }; if (o.tim !== 0) { beam(x, top, x, base - 1); beam(x + w - 1, top, x + w - 1, base - 1); beam(x, top, x + w - 1, top); if (big) { const m = x + rnd(w * 0.36), q = x + rnd(w * 0.68); beam(m, top, m, base - 3); beam(q, top, q, base - 3); beam(x, top + rnd(h * 0.5), x + w - 1, top + rnd(h * 0.5)); if (seed & 1) beam(x + 1, top + rnd(h * 0.5), m, base - 4); else beam(q, base - 4, x + w - 1, top + rnd(h * 0.5)); } }
        const hg = w > 42, dw = hg ? 10 : big ? 6 : 4, dh = hg ? 21 : big ? min(12, h - 3) : min(8, h - 2), dx = x + rnd(w * (o.door == null ? (seed & 1 ? 0.12 : 0.66) : o.door)); L.rect(dx - 1, base - dh - 1, dw + 2, dh + 1, T[0]); for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) L.set(dx + i, base - dh + j, hg && (j === 4 || j === dh - 5) ? T[1] : i % 3 === 2 ? T[1] : T[i < 2 ? 3 : 2]); if (hg) { L.set(dx, base - dh, T[0]); L.set(dx + dw - 1, base - dh, T[0]); L.rect(dx - 2, base - 1, dw + 4, 1, R.rock[4]); } L.set(dx + dw - 2, base - rnd(dh / 2), R.gold[2]);
        const ws = hg ? 7 : big ? 5 : 3, wh = hg ? 8 : big ? 5 : 4, spots = big ? [0.12, 0.43, 0.75] : [0.16, 0.66], wy = hg ? [top + 5, top + rnd(h * 0.5) + 5] : big ? [top + 3, top + rnd(h * 0.5) + 3] : [top + 3];
        wy.forEach((Y, r) => spots.forEach((u, i) => { const X = x + rnd(u * w); if (X + ws > x + w - 1 || Y + wh > base - 2) return; if (Y + wh > base - dh - 2 && X < dx + dw + 2 && X + ws > dx - 2) return; const g = (o.g || seed) * 3 + r * 5 + i; L.rect(X - 1, Y - 1, ws + 2, wh + 2, T[1]); for (let b = 0; b < wh; b++) for (let a = 0; a < ws; a++) L.set(X + a, Y + b, a === ws >> 1 || (big && b === wh >> 1) ? T[1] : b < 2 ? winHi(g) : win(g)); if (big) { const sw = hg ? 2 : 1, A = o.sh || R.teal; L.rect(X - 1 - sw, Y, sw, wh, A[3]); L.rect(X + ws + 1, Y, sw, wh, A[2]); if (hg) for (let b = 1; b < wh; b += 2) { L.set(X - 2, Y + b, A[2]); L.set(X + ws + 2, Y + b, A[1]); } if (h2(X, Y, 3) > 0.35) { if (hg) L.rect(X - 1, Y + wh + 2, ws + 2, 1, T[2]); for (let a = -1; a <= ws; a++) { L.set(X + a, Y + wh + 1, R.leaf[a & 1 ? 2 : 3]); if (h2(X + a, Y, 8) > 0.45) L.set(X + a, Y + wh, c(['#e8505e', '#ffd45a', '#f6f0f0', '#d070d8'][(X + a) & 3])); } } } }));
        const rh = o.rh || rnd(w * (o.front ? 0.62 : 0.46)); let chX = x + rnd(w * (seed % 3 ? 0.74 : 0.2));
        const chim = () => { const cy = top - rh * (o.front ? 0.55 : 0.8), ch = hg ? 14 : big ? 9 : 5, cw = hg ? 7 : big ? 5 : 3; for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) L.set(chX + i, cy - ch / 2 + j - 2, j < 1 ? R.rock[4] : brick(R.tile, 0.75 - i / cw * 0.5, i, j, seed, 2, 3)); return [chX + (cw >> 1), rnd(cy - ch / 2) - 3]; };
        let out = null; if (o.chim !== 0) out = chim();
        if (o.front) front(L, x - 2, x + w + 2, top + 1, rh, (X, Y) => (Y > top - 1 ? T[1] : abs(X - (x + w / 2)) < 0.6 ? T[1] : P[clamp(fl((0.72 - (X - x) / w * 0.3) * P.length), 0, P.length - 1)]), o.roof); else gable(L, x - 3, x + w + 3, top + 1, rh, o.roof, { seed, ins: o.ins == null ? rnd(w * 0.14) : o.ins });
        if (o.front && big) slit(L, x + w / 2, top - rnd(rh * 0.46), (o.g || seed) * 3 + 2, hg ? 5 : 3, hg ? 7 : 4);
        return out;
    }
    /* serra: picos com face clara e face escura, e neve no alto. A = [[x, y do pico, meia largura]] · C = [luz, meio, sombra, neve clara, neve na sombra] */
    function peaks(L, A, C, base, snow, seed) {
        const H = (q, x) => { const u = abs(x - q[0]) / q[2]; return q[1] + (base - q[1]) * Math.pow(u, 0.86) + (h2(fl(x / 3), q[0], seed) - 0.5) * 5 + sin(x * 0.35 + q[0]) * 1.6; };
        A.slice().sort((a, b) => a[1] - b[1]).forEach((q, n) => { for (let x = fl(q[0] - q[2] * 1.15); x < q[0] + q[2] * 1.15; x++) { const t = rnd(H(q, x)); for (let y = max(0, t); y < base + 30 && y < L.h; y++) { const d = y - q[1], rid = q[0] + sin(d * 0.16 + n) * d * 0.09 + (h2(fl(d / 4), n, seed) - 0.5) * 5 + d * 0.14, sp = q[0] - d * 0.62 + sin(d * 0.2 + n * 2) * 4, sq = q[0] + d * 0.72 + sin(d * 0.23 + n) * 4, li = x < rid, k = li ? (x < sp && x > sp - 5 - d * 0.1 ? 1 : 0) : (x > sq && x < sq + 4 + d * 0.12 ? 1 : 2), zig = snow - 6 + (h2(fl(x / 4), n, 5) * 13) + sin(x * 0.6) * 3 + (li ? 0 : 5), s = d < zig && (y - t < 26 || d < zig * 0.8); L.set(x, y, s ? C[li ? (k ? 4 : 3) : (k === 1 ? 3 : 4)] : C[bay(x, y) > 0.86 && k < 2 ? k + 1 : k]); } } });
    }
    /* copa redonda feita de tufos */
    function tree(L, x, base, r, P, seed) { P = P || R.leaf; const th = rnd(r * 0.9); for (let j = 0; j < th; j++) { const w = max(1, rnd(r * 0.16)) + (j < 2 ? 1 : 0); for (let i = -w; i <= w; i++) L.set(x + i, base - j, R.wood[i < 0 ? 2 : i === 0 ? 1 : 0]); } const cy = base - th - r * 0.72, B = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, q = i ? 0.55 : 0; B.push([x + Math.cos(a) * r * q * 1.1, cy + sin(a) * r * q * 0.8, r * (0.42 + h2(i, seed, 2) * 0.16)]); } for (let Y = fl(cy - r * 1.2); Y <= cy + r * 1.1; Y++) for (let X = fl(x - r * 1.3); X <= x + r * 1.3; X++) { let b = -9; for (const q of B) { const u = (X + 0.5 - q[0]) / q[2], v = (Y + 0.5 - q[1]) / q[2]; if (u * u + v * v < 1) b = max(b, 0.5 - u * 0.24 - v * 0.42); } if (b < -5) continue; b = b * 0.6 + (0.5 - (X - x) / r * 0.2 - (Y - cy) / r * 0.34) * 0.5 + (h2(X, Y, seed) - 0.5) * 0.26; L.set(X, Y, P[clamp(fl(b * P.length), 0, P.length - 1)]); } }
    function pine(L, x, base, h, P, seed) { P = P || R.pine; for (let j = 0; j < 3; j++) L.rect(x - 1, base - 3 + j, 2, 1, R.wood[1]); const n = 4; for (let k = 0; k < n; k++) { const t0 = base - 3 - h * (0.2 + 0.2 * k) - h * 0.26, hh = h * 0.36, W = h * (0.27 - k * 0.05); for (let j = 0; j < hh; j++) { const w = max(0.5, W * j / hh + (h2(j, k, seed) - 0.5) * 1.4); for (let i = -rnd(w); i <= w; i++) { const s = 0.62 - i / (W * 2) * 0.8 - (j / hh < 0.2 && k < n - 1 ? 0.3 : 0) + (h2(x + i, j, seed + k) - 0.5) * 0.3; L.set(x + i, rnd(t0 + j), P[clamp(fl(s * P.length), 0, P.length - 1)]); } } } }
    function bush(L, x, base, r, P, seed) { for (let y = -r; y <= 0; y++) for (let i = -r * 1.5; i <= r * 1.5; i++) if ((i / (r * 1.5)) ** 2 + (y / r) ** 2 < 1 - h2(x + i, y, seed) * 0.2) { const s = 0.45 - i / r * 0.12 - y / r * 0.4 + (h2(x + i, y, seed + 1) - 0.5) * 0.3; L.set(x + i, base + y, (P || R.leaf)[clamp(fl(s * 5), 0, 4)]); } }
    /* poste com lampião; a luz do chão é L.light */
    function lamp(L, x, base, h) { L.rect(x, base - h, 1, h, R.wood[0]); L.set(x - 1, base - 1, R.wood[0]); L.set(x + 1, base - 1, R.wood[0]); L.rect(x - 1, base - h - 4, 3, 4, glow('#ffd878', '#d8c890', 2)); L.set(x, base - h - 3, glow('#fffbe0', '#f0e6b8', 2)); L.rect(x - 1, base - h - 5, 3, 1, R.wood[0]); L.set(x, base - h - 6, R.wood[0]); }

    /* ---------- gente e carroças, em três tamanhos ---------- */
    const SK = ['#f0c298', '#d89a6a', '#a86c44', '#f6dcc0'], HR = ['#5a3a22', '#2a2020', '#c89a48', '#8a4a24', '#cfc8be'], CL = ['#c0563c', '#3f7fa8', '#5f9a5a', '#a87a38', '#7a5a9a', '#d8c8a0', '#8a3a50', '#3a6a70'];
    const N = 8; for (let i = 0; i < N; i++) {
        const P = { h: HR[i % 5], s: SK[i % 4], a: CL[i], b: CL[(i * 3 + 2) % 8], d: '#3a2c30', o: '#2a1e2a', w: '#f2ead8', y: '#c89a50' }, hat = i % 3 === 0;
        def('p0' + i, '.s.|.a.|.a.|.d.', P); def('q0' + i, '.s.|.a.|.a.|d.d', P);
        def('p1' + i, (hat ? '.yyy.' : '.hhh.') + '|' + (hat ? 'yyyyy' : '.hss.') + '|.sss.|.aaa.|aaaab|.aaa.|.aaa.|.dd..|.dd..', P); def('q1' + i, (hat ? '.yyy.' : '.hhh.') + '|' + (hat ? 'yyyyy' : '.hss.') + '|.sss.|.aaa.|.aaab|.aaa.|.aaa.|.d.d.|d...d', P);
    }
    const kn = { m: '#c8d0dc', n: '#8a93a6', r: '#b8323a', d: '#3a3040', g: '#e8c050', o: '#20182a', t: '#8a6238' };
    def('g1', '..r..t|.mmm.t|.mnn.t|.mmm.t|rmrmnt|rmrm.t|rmmm.t|.dd..t|.dd..t', kn, 2); def('g1b', '..r..t|.mmm.t|.mnn.t|.mmm.t|rmrmnt|rmrm.t|rmmm.t|.d.d.t|d...dt', kn, 2); def('g0', '.m.|rmt|rmt|.dt', kn);
    /* cavalo com cavaleiro e carroças: a = longe, b = meio, c = perto */
    const cart = (i) => ({ H: ['#7a4a2a', '#4a3630', '#b8a088'][i], h: ['#5a3420', '#2e2224', '#8a7460'][i], m: ['#2e1c18', '#1a1418', '#e8dcc4'][i], W: '#b58a5a', w: '#6b462e', k: '#2e1c18', c: ['#e8dcc0', '#c0563c', '#5f8a5a'][i], C: ['#c0ae90', '#8a3a30', '#3f6644'][i], s: '#f0c298', a: ['#3f7fa8', '#a87a38', '#7a5a9a'][i], y: '#e8c050', g: '#a8743a' });
    for (let i = 0; i < 3; i++) {
        const P = cart(i); const load = ['.ccccccc', '.gygygyg', '.CcCcCcC'][i];
        def('c0' + i, '.ccc....|ccccs.HH|WWWwaHHH|k..k.h.h', P, 4); def('d0' + i, '.ccc....|ccccs.HH|WWWwaHHH|k..k..hh', P, 4);
        for (const f of [0, 1]) {
            def((f ? 'd1' : 'c1') + i, ['...ccccc............', '..cccccccc.......mH.', '.ccCcccCcc.ss...mHHH', '.ccCcccCcc.aa..mHHHH', '.ccCcccCccwaaHHHHH..', '.WWWWWWWWWWwHHHHHH..', '..wkkwwwkkwkhHHHHh..', '..kWWk.kWWk.h.h.h.h.', '..kWWk.kWWk' + (f ? 'h..h..hh.' : '.hh...h.h'), '...kk...kk..........'].join('|'), P, 10);
            def((f ? 'd2' : 'c2') + i, ['......cccccccc..................', '....cccccccccccc.........m......', '...ccccccccccccccc......mmHH....', '...ccCcccccCccccCc..ss..mHHHH...', '...ccCcccccCccccCc.sss.mmHkHHH..', '...ccCcccccCccccCc.aaa.mHHHHHH..', '...ccCcccccCccccCcaaaammHHH.....', '...ccCcccccCccccCcaasHHHHHH.....', '..WWWWWWWWWWWWWWWWWWHHHHHHH.....', '..WwWwWwWwWwWwWwWwWwHHHHHHHm....'.replace('m....', '.....'), '...wkkkkwwwwwkkkkwkkkHHHHHH.....', '...kkWWkk...kkWWkk..hHHhHHh.....', '...kWkkWk...kWkkWk..' + (f ? 'hh..h..h....' : 'h.h...hh....'), '...kWkkWk...kWkkWk..' + (f ? 'h....hh.....' : 'h..h..h.h...'), '...kkWWkk...kkWWkk..' + (f ? 'h.....h.....' : '.h.h..h.h...'), '....kkkk.....kkkk...............'].join('|'), P, 16);
        }
    }
    for (const f of [0, 1]) def('h2' + f, ['.........r............', '........mmm...........', '........mnn......k....', '........mmm.....kHH...', '.......rmmmm...kHHHH..', '......rrmrmmm..kHHkHH.', '......rrmrm.g.kkHHHHH.', '.....rr.mmmggkkHHH....', '....rr..ddHHHHHHH.....', '.k.HHHHgddgHHHHHH.....', 'k.HHHHHgddgHHHHHH.....', 'k.HHHHHHHdHHHHHH......', 'k.HHHH.HdHH.HHHH......', '..hH.........hH.......', f ? '.hh.hh......h.hh......' : '..h.h.......hh.h......', f ? 'hh...h.....hh..h......' : '..h.h........h.h......', f ? 'h....hh....h....h.....' : '..hhhh.......hhhh.....'].join('|'), Object.assign({ H: '#e0d8cc', h: '#a89c94', k: '#7a6e74' }, kn), 10);
    def('h1', '...r......|...mm..H.|..rmm.HHH|.rrddHHH.|HHHddHHH.|HHHHHHH..|h.h..h.h.', Object.assign({ H: '#e0d8cc', h: '#a89c94' }, kn), 5); def('h1b', '...r......|...mm..H.|..rmm.HHH|.rrddHHH.|HHHddHHH.|HHHHHHH..|.hh...hh.', Object.assign({ H: '#e0d8cc', h: '#a89c94' }, kn), 5);
    /* cultista da Ordem do Eclipse: manto escuro e o broche de sol apagado */
    const cu = { k: '#1c1428', K: '#34244c', v: '#4c3468', y: glow('#ffb03a', '#a87830', 0, 1), e: glow('#d86aff', '#5a3a70', 0, 1) };
    def('u1', '.kKk..|kKKKk.|kkekk.|.kKk..|kKyKk.|kKKKvk|kKKKk.|kKKKk.|kkKkk.', cu, 2); def('u1b', '.kKk..|kKKKk.|kkekk.|.kKk..|kKyKk.|kKKKvk|kKKKk.|kKKKkk|kkKk..', cu, 2);
    /* bichos do ar */
    const bd = { b: '#3a3a52', w: '#f4f4f0', g: '#a8b0c0', k: '#1a1424' }; def('b0', 'b...b|.b.b.|..b..', bd, 2, 1); def('b1', '.....|bbbbb|..b..', bd, 2, 1); def('b2', '..b..|.bbb.|b...b', bd, 2, 1); def('t0', 'k...k|kk.kk|.kkk.', bd, 2, 1); def('t1', '.....|.kkk.|kk.kk', bd, 2, 1); def('gv0', 'w...w|gw.wg|..w..', bd, 2, 1); def('gv1', '.....|wgwgw|..w..', bd, 2, 1);

    /* ---------- por quadro ---------- */
    /* bandeira ao vento */
    function flag(S, x, y, w, h, P, sp) { for (let i = 0; i < w; i++) { const d = rnd(sin(S.t * (sp || 5) - i * 0.75) * min(1.4, i * 0.32)), s = sin(S.t * (sp || 5) - i * 0.75 + 1.2), hh = h - (i > w * 0.6 ? 1 : 0); S.rect(x + i, y + d, 1, hh, P[s > 0.35 ? 3 : s < -0.45 ? 1 : 2]); } }
    /* fumaça de chaminé: poucos quadradinhos que sobem e somem */
    function smoke(S, x, y, seed, big, col) { const n = big ? 7 : 5, H = big ? 26 : 15, k0 = S.T.n; for (let i = 0; i < n; i++) { const p = K.mod(S.t * 0.16 + i / n + seed * 0.37, 1), r = max(1, rnd((big ? 1.4 : 0.8) + p * (big ? 3 : 1.6))); S.g.globalAlpha = (1 - p) * 0.5; S.rect(x + sin(p * 5 + seed + S.t * 0.3) * 2 + p * (big ? 9 : 5) - r / 2, y - p * H - r, r, r, col || (k0 > 0.5 ? '#6a7098' : '#f2ece6')); } S.g.globalAlpha = 1; }
    const FIRE = ['#fff8c8', '#ffd84a', '#ff9a30', '#e8501e', '#8a2414'];
    function fire(S, x, y, w, h) { const q = fl(S.t * 12); for (let i = -w; i <= w; i++) { const hh = max(1, rnd((h - abs(i) * h / (w + 1.4)) * (0.72 + 0.34 * sin(q * 1.3 + i * 2.1) * (0.6 + 0.4 * h2(i, q, 3))))); for (let j = 0; j < hh; j++) S.rect(x + i, y - j, 1, 1, FIRE[min(4, fl(j / hh * 3 + abs(i) / (w + 1) * 2.2))]); } for (let i = 0; i < 4; i++) { const p = K.mod(S.t * 0.55 + i / 4, 1); if (p < 0.85) S.rect(x + sin(S.t * 2 + i * 4) * 3.5 * p, y - h * 0.7 - p * h * 1.7, 1, 1, p < 0.4 ? FIRE[1] : p < 0.65 ? FIRE[2] : FIRE[3]); } }
    root.LoginPecas = { R, DK, win, winHi, brick, tone, crenel, tower, slit, cone, wall, gable, front, flagpole, banner, gate, house, peaks, tree, pine, bush, lamp, flag, smoke, fire, N };
})(window);
