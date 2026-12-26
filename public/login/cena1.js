/* Cena 1: Vila Real aos pés do castelo. */
(function (root) {
    'use strict';
    const K = root.LoginKit, G = root.LoginPecas, { c, glow, lit, KEY, h2, bay, clamp, mod, lerp, ease } = K, { R, win } = G, fl = Math.floor, rnd = Math.round, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
    const CX = 300, CY = 168;   // meio do portão do castelo e o chão dele
    const hill = (x) => { const d = abs(x - CX); return CY + (d < 100 ? 0 : Math.pow((d - 100) / 26, 2.2) * 2.1) + sin(x * 0.05) * 1.5; };
    /* estrada: do portão até a rua da vila */
    const ROAD = [[300, 168], [302, 178], [322, 188], [340, 198], [326, 208], [290, 216], [262, 226], [262, 240], [280, 254], [292, 268], [296, 284]];
    const seg = (P) => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return S; }, RS = seg(ROAD), RL = RS[RS.length - 1];
    const cr = (a, b, d, e, k) => 0.5 * (2 * b + (d - a) * k + (2 * a - 5 * b + 4 * d - e) * k * k + (3 * b - a - 3 * d + e) * k * k * k);
    const road = (u) => { const s = clamp(u, 0, 1) * RL; let i = 0; while (i < RS.length - 2 && RS[i + 1] < s) i++; const k = (s - RS[i]) / (RS[i + 1] - RS[i]), P = (j) => ROAD[clamp(j, 0, ROAD.length - 1)]; return [cr(P(i - 1)[0], P(i)[0], P(i + 1)[0], P(i + 2)[0], k), cr(P(i - 1)[1], P(i)[1], P(i + 1)[1], P(i + 2)[1], k)]; };
    const LAMPS = [[30, 292, 27], [94, 292, 27], [148, 292, 27], [256, 292, 27], [314, 292, 27], [368, 292, 27], [422, 292, 27], [532, 292, 27], [590, 292, 27], [644, 292, 27], [700, 292, 27]], STONES = ['#ff5a4a', '#ffb03a', '#ffe45a', '#5ae08a', '#5ab4ff', '#c07aff'];
    const smokes = [];

    function castle(L) {
        const P = R.cream, B = R.blue, Y = CY, T = (o) => G.tower(L, Object.assign({ P, base: Y }, o));
        // atrás: torreão central, alto
        T({ x: 262, w: 15, top: 82, seed: 3, roof: { h: 26, P: B }, win: [[0, 92, 4], [0, 110, 7]] });
        T({ x: 340, w: 15, top: 76, seed: 4, roof: { h: 28, P: B }, win: [[0, 86, 5], [0, 106, 2]] });
        G.wall(L, 272, 330, 92, Y, P, 5, { s: 0.74, shadow: [[272, 6]] }); G.gable(L, 270, 332, 90, 20, B, { ins: 7, seed: 4 });
        for (let i = 0; i < 6; i++) { const x = 278 + i * 9; for (let j = 0; j < 11; j++) for (let k = 0; k < 4; k++) { const e = (j === 0 && (k === 0 || k === 3)); if (!e) L.set(x + k, 99 + j, k === 2 && j > 1 ? c('#241a2a') : glow(STONES[i], '#6d80a8', i % 3)); } L.rect(x - 1, 110, 6, 1, P[5]); L.set(x - 1, 99, P[1]); L.set(x + 4, 99, P[1]); }   // seis vitrais, um para cada pedra da coroa
        T({ x: 301, w: 21, top: 60, seed: 9, rh: 6, roof: { h: 36, P: B, over: 5 }, win: [[0, 70, 1, 4, 7], [-5, 72, 6], [5, 72, 6]] });
        G.banner(L, 297, 80, 9, 15, R.red);
        // ala da frente
        G.wall(L, 232, 370, 124, Y, P, 6, { s: 0.7, shadow: [[250, 8], [316, 9], [352, 6]] });
        T({ x: 232, w: 21, top: 104, seed: 7, roof: { h: 27, P: B }, win: [[0, 114, 8], [0, 132, 3]] });
        T({ x: 370, w: 21, top: 104, seed: 8, roof: { h: 27, P: B }, win: [[0, 114, 5], [0, 132, 9]] });
        [[254, 134], [266, 134], [334, 134], [346, 134]].forEach((q, i) => G.slit(L, q[0], q[1], i + 2, 2, 5));
        // casa do portão: duas torres e o arco
        G.wall(L, 286, 316, 116, Y, P, 2, { s: 0.8 }); T({ x: 281, w: 14, top: 110, seed: 11, roof: { h: 19, P: B, over: 3 }, win: [[0, 120, 6], [0, 138, 1]] }); T({ x: 321, w: 14, top: 110, seed: 12, roof: { h: 19, P: B, over: 3 }, win: [[0, 120, 9], [0, 138, 4]] });
        G.gate(L, 293, Y, 16, 22, P); G.banner(L, 290, 122, 6, 14, R.blue); G.banner(L, 306, 122, 6, 14, R.blue); G.slit(L, 301, 124, 0, 3, 5);
        // muralha de fora, mais baixa
        G.wall(L, 188, 226, 142, Y + 6, P, 14, { s: 0.68, shadow: [[214, 6]] }); G.wall(L, 378, 416, 142, Y + 6, P, 15, { s: 0.62 }); T({ x: 188, w: 17, top: 132, base: Y + 9, seed: 16, win: [[0, 142, 2]] }); T({ x: 416, w: 17, top: 132, base: Y + 9, seed: 17, win: [[0, 142, 8]] });
        // hera
        for (let i = 0; i < 260; i++) { const a = h2(i, 1, 2), x = 206 + a * 18 + (h2(i, 5, 2) - 0.5) * 6, y = 172 - Math.pow(h2(i, 2, 2), 1.5) * 26; if (L.get(x, y)) L.set(x, y, R.leaf[1 + fl(h2(i, 3, 2) * 3.4)]); }
        for (let i = 0; i < 200; i++) { const x = 356 + h2(i, 1, 4) * 8, y = 168 - Math.pow(h2(i, 2, 4), 1.4) * 34; if (L.get(x, y)) L.set(x, y, R.leaf[fl(h2(i, 3, 4) * 3.4)]); }
        L.light(301, 164, 22, 14, 1); L.light(288, 152, 9, 10, 0.8); L.light(314, 152, 9, 10, 0.8);
        G.flagpole(L, 188, 128, 12); G.flagpole(L, 416, 128, 12);
    }
    function grassy(L, top, x0, x1, P, seed, o) {   // relva com tufos e faixas de luz
        o = o || {}; L.ground(top, (x, y, d) => { if (d === 0) return P[5]; if (d === 1 && h2(x, 1, seed) > 0.3) return P[4]; const v = h2(fl(x / 3), fl(y / 2), seed), s = 0.56 - d * (o.fall || 0.004) + sin(x * 0.045 + y * 0.09 + seed) * 0.08 + (v - 0.5) * 0.16 + (h2(x, y, seed + 1) - 0.5) * 0.12; return P[clamp(fl(s * P.length), 0, P.length - 1)]; }, x0, x1);
    }
    function paint(S, L) {
        // serras ao longe, com neve
        G.peaks(L.serra, [[40, 92, 120], [150, 70, 130], [250, 104, 100], [372, 100, 110], [470, 62, 150], [590, 84, 130], [700, 70, 140]], ['#9aa8c4', '#8593b2', '#66738f', '#f4f8fc', '#bccbe2'].map(c), 178, 34, 3);
        G.peaks(L.serra, [[-10, 138, 90], [96, 130, 100], [205, 142, 90], [420, 140, 90], [530, 128, 110], [650, 138, 100], [760, 132, 90]], ['#7c9c90', '#6c8b82', '#587670', '#f4f8fc', '#bccbe2'].map(c), 186, 0, 8);
        // colinas do meio, campos lavrados e bosques
        const m3 = (x) => 188 - sin(x * 0.012 + 1) * 13 - sin(x * 0.031) * 5; grassy(L.campo, m3, 0, S.W, R.grass, 21, { fall: 0.001 });
        for (const [x, y, w, h, a, b] of [[96, 200, 66, 13, '#d8b858', '#b8923e'], [440, 190, 80, 13, '#d8b858', '#b8923e'], [520, 206, 70, 12, '#8a6a48', '#6e5238'], [60, 216, 60, 10, '#7cae50', '#5c8e40'], [600, 192, 70, 12, '#7cae50', '#5c8e40']]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = rnd(x + i + j * 0.9), Y = y + j + rnd(sin(i * 0.06) * 2); L.campo.set(X, Y, c((i + fl(j / 2)) % 4 < 2 ? a : b)); }
        for (let i = 0; i < 90; i++) { const x = h2(i, 1, 6) * S.W, b = m3(x) + h2(i, 2, 6) * 26; if (abs(x - CX) < 120) continue; G.pine(L.campo, rnd(x), rnd(b), 9 + h2(i, 3, 6) * 6, R.pine, i); }
        // moinho no campo
        { const x = 104, b = 204; for (let j = 0; j < 26; j++) { const w = 5 + j * 0.16; for (let i = -rnd(w); i <= w; i++) L.campo.set(x + i, b - 26 + j, R.white[clamp(fl((0.85 - (i + w) / (w * 2) * 0.6) * 6), 0, 5)]); } G.cone(L.campo, x, b - 25, 15, 9, R.tile); L.campo.rect(x - 1, b - 6, 3, 6, R.wood[1]); L.campo.rect(x - 1, b - 16, 2, 3, win(3)); }
        // morro do castelo
        const H = L.morro; grassy(H, (x) => (x > 60 && x < 545 ? hill(x) : 999), 0, S.W, R.grass, 31, { fall: 0.003 });
        H.ground((x) => (x > 196 && x < 410 ? CY + 5 + h2(fl(x / 3), 1, 7) * 4 : 999), (x, y, d) => (d < 9 + h2(fl(x / 4), 2, 7) * 9 - abs(x - 300) * 0.02 ? R.rock[clamp(fl((0.72 - d * 0.03 + (h2(fl(x / 4), fl(y / 3), 8) - 0.5) * 0.5) * 6), 0, 5)] : 0));
        castle(H);
        for (let i = 0; i <= 700; i++) { const u = i / 700, q = road(u), w = 3.5 + u * 8; for (let k = -w; k <= w; k += 0.5) for (let j = -0.8 - u; j <= 0.8 + u; j += 0.5) { const x = rnd(q[0] + k), y = rnd(q[1] + j), e = abs(k) > w - 1.2; if (y < CY) continue; H.set(x, y, R.dirt[clamp(fl(((e ? 0.36 : 0.66) + (h2(x, y, 5) - 0.5) * 0.36 - k / w * 0.1) * 5), 0, 4)]); } }
        for (let i = 0; i < 60; i++) { const x = 140 + h2(i, 1, 12) * 330, y = hill(x) + 8 + h2(i, 2, 12) * 60; let near = false; for (let u = 0; u <= 1; u += 0.03) { const q = road(u); if (Math.hypot(q[0] - x, (q[1] - y) * 1.6) < 17) near = true; } if (near || y > 262 || (y < 186 && x > 190 && x < 412)) continue; const k = (y - 160) / 90; if (i % 3) G.tree(H, rnd(x), rnd(y), 4 + k * 5 + h2(i, 3, 12) * 2, R.leaf, i); else G.pine(H, rnd(x), rnd(y), 13 + k * 12, R.pine, i); }
        // ---- a vila ----
        const V = L.vila; const put = (o) => { const s = G.house(V, o); if (s) smokes.push([s[0], s[1], o.seed, o.w > 22]); };
        const far = 'tile slate tile straw slate tile tile slate straw tile slate tile'.split(' ');
        for (let i = 0; i < 26; i++) { const x = 8 + i * 29 + fl(h2(i, 1, 41) * 7), b = 233 + fl(h2(i, 2, 41) * 5) - (i & 1 ? 9 : 0); if (x + 20 > 246 && x < 284) continue; put({ x, base: b, w: 18 + (i % 3), h: 13, roof: R[far[i % 12]], front: i % 3 === 0 ? 1 : 0, seed: i + 1 }); }
        for (let i = 0; i < 24; i++) { const x = 3 + i * 32 + fl(h2(i, 3, 42) * 6), b = 256 + fl(h2(i, 2, 42) * 4); if (x + 30 > 252 && x < 306) continue; put({ x, base: b, w: 25 + (i % 4), h: 18, roof: R[far[(i * 5 + 3) % 12]], front: i % 3 === 1 ? 1 : 0, seed: i + 31, sh: [R.teal, R.red, R.blue][i % 3] }); }
        // capela com sino
        { const x = 474, b = 268; G.wall(V, x, x + 19, b - 62, b, R.white, 4, { crenel: false, s: 0.8 }); G.cone(V, x + 9, b - 61, 27, 30, R.slate); G.slit(V, x + 9.5, b - 55, 2, 7, 9); G.slit(V, x + 9.5, b - 32, 5, 3, 8); }
        const base = 288;
        [[-14, 50, 'slate', 1, 17], [40, 54, 'tile', 0, 16], [98, 50, 'straw', 0, 15], [152, 48, 'tile', 1, 2], [204, 50, 'slate', 0, 3], [318, 50, 'tile', 0, 6], [372, 50, 'slate', 1, 5], [426, 52, 'tile', 0, 4], [482, 50, 'straw', 1, 9], [536, 54, 'slate', 0, 8], [594, 50, 'tile', 1, 11], [648, 52, 'slate', 0, 12], [704, 52, 'tile', 0, 13]].forEach((q) => put({ x: q[0], base, w: q[1], h: 37, rh: q[3] ? 28 : 19, roof: R[q[2]], front: q[3], seed: q[4], sh: [R.teal, R.red, R.blue][q[4] % 3] }));
        for (const [x, r] of [[258, 12], [310, 9]]) G.tree(V, x, base - 1, r, R.leaf, x);
        // rua calçada e praça
        V.ground(() => base, (x, y, d) => { if (d === 0) return R.rock[1]; const row = fl(d / 3), o = (row & 1) * 3, k = h2(fl((x + o) / 6), row, 3), s = 0.56 + (k - 0.5) * 0.3 - (d % 3 === 2 || (x + o) % 6 === 5 ? 0.2 : 0) + (d % 3 === 0 ? 0.06 : 0); return [R.dirt[0], R.dirt[1], c('#8c7a68'), c('#a59480'), c('#bfae98'), c('#d2c4b0')][clamp(fl(s * 6), 0, 5)]; });
        // poças de luz e lampiões
        LAMPS.forEach((q) => G.lamp(V, q[0], q[1], q[2])); LAMPS.forEach((q) => { V.light(q[0], q[1] + 2, 30, 9, 1.1); V.light(q[0], q[1] - 25, 19, 22, 0.75); });
        // barracas da feira e chafariz
        [[196, 302, 'red'], [226, 303, 'teal'], [366, 303, 'blue'], [396, 302, 'red'], [462, 303, 'teal']].forEach((q, n) => stall(V, q[0], q[1], R[q[2]], n)); V.light(211, 300, 32, 8, 0.7); V.light(381, 300, 32, 8, 0.7);
        fountain(V, 304, 309);
        // ---- mirante da frente: relva, pedra e a fogueira ----
        const F = L.frente, kn = (x) => (x < 262 ? 316 + sin(x * 0.07) * 1.5 + Math.pow(max(0, x - 200) / 20, 2.2) * 3.2 : 999), kr = (x) => 336 - sin(x * 0.02 + 2) * 5; grassy(F, (x) => min(kn(x), kr(x)), 0, S.W, R.grass, 41, { fall: 0.006 });
        for (let i = 0; i < 260; i++) { const x = fl(h2(i, 1, 14) * S.W), t = rnd(min(kn(x), kr(x))), hh = 1 + fl(h2(i, 2, 14) * 4); for (let j = 0; j < hh; j++) F.set(x + (j > 1 ? 1 : 0), t - j, R.grass[j > 1 ? 4 : 3]); }
        for (let i = 0; i < 90; i++) { const x = fl(h2(i, 1, 15) * S.W), y = rnd(min(kn(x), kr(x)) + 3 + h2(i, 2, 15) * 40), q = c(['#ffd45a', '#f6f0f0', '#e8505e', '#c07ae0'][i & 3]); F.set(x, y, q); F.set(x, y + 1, R.grass[1]); if (i % 3 === 0) { F.set(x + 1, y, q); F.set(x, y - 1, q); } }
        [[128, 322, 9], [236, 326, 7], [250, 334, 9]].forEach((q, i) => rock(F, q[0], q[1], q[2], i)); F.light(172, 318, 46, 20, 1.15);
        G.tree(F, 108, 330, 26, R.leaf, 5); G.bush(F, 142, 322, 5, R.leaf, 2);
    }
    function rock(L, x, y, r, s) { L.disc(x, y, r, r * 0.66, (X, Y, u, v) => R.rock[clamp(fl((0.56 - u * 0.26 - v * 0.42 + (h2(fl(X / 2), fl(Y / 2), s) - 0.5) * 0.26) * 6), 0, 5)]); }
    function stall(L, x, b, P, n) { L.rect(x, b - 17, 1, 17, R.wood[1]); L.rect(x + 21, b - 17, 1, 17, R.wood[1]); L.rect(x, b - 7, 22, 5, R.wood[2]); L.rect(x, b - 8, 22, 1, R.wood[4]); L.rect(x + 1, b - 2, 20, 1, R.wood[0]); const G2 = [['#e8505e', '#f0a03a', '#7cbc4a'], ['#d8b070', '#a86a38', '#f0d8a0'], ['#5a8ad0', '#c86ac0', '#f0e0c0'], ['#e8c050', '#c0563c', '#8a5aa8'], ['#9ab8c8', '#6a94b0', '#e0ecf0']][n]; for (let i = 0; i < 19; i++) { const q = c(G2[fl(i / 3) % 3]); L.set(x + 1 + i, b - 9, q); if (i % 3 !== 2) L.set(x + 1 + i, b - 10, q); } for (let j = 0; j < 7; j++) for (let i = -2; i < 24; i++) { if (j === 6 && ((i + 2) % 4) > 1) continue; const s = fl((i + 2) / 4) & 1; L.set(x + i, b - 23 + j, s ? c(j < 2 ? '#fff6e4' : j > 4 ? '#cfc0a8' : '#ece0c8') : P[j < 2 ? 4 : j > 4 ? 1 : 3]); } }
    function fountain(L, x, b) { const P = R.white; L.disc(x, b - 3, 17, 5, (X, Y, u, v) => P[clamp(fl((0.66 - u * 0.3) * 6), 0, 5)]); L.rect(x - 17, b - 4, 34, 3, P[3]); L.disc(x, b - 1, 17, 4, (X, Y, u) => P[clamp(fl((0.6 - u * 0.4) * 6), 0, 5)]); L.disc(x, b - 5, 15, 3.4, c('#4a9ad0')); L.rect(x - 1, b - 18, 3, 13, P[4]); L.disc(x + 0.5, b - 15, 7, 2.4, (X, Y, u) => P[clamp(fl((0.7 - u * 0.3) * 6), 0, 5)]); L.disc(x + 0.5, b - 16, 5.6, 1.6, c('#7ac4ea')); L.rect(x, b - 21, 1, 4, P[5]); }

    /* ---------- quem anda ---------- */
    const wag = { x: 560, d: -1, i: 0 }, awn = (S, x, b, P) => { for (let j = 0; j < 7; j++) for (let i = -2; i < 24; i += 4) { if (j === 6 && (i & 4)) continue; const s = fl((i + 2) / 4) & 1; S.rect(x + i, b - 23 + j, j === 6 ? 2 : min(4, 24 - i), 1, s ? c(j < 2 ? '#fff6e4' : j > 4 ? '#cfc0a8' : '#ece0c8') : P[j < 2 ? 4 : j > 4 ? 1 : 3]); } };
    let trip = [], street = [], pass = null, passN = 0, spy = null, fenda = 0, birds = [];
    function resize(S) { trip = []; for (let i = 0; i < 9; i++) trip.push({ k: i / 9, v: 1 / (46 + (i * 7) % 9 * 2), d: i % 3 === 2 ? 1 : -1, what: ['c', 'p', 'h', 'c', 'p', 'c', 'g', 'c', 'p'][i], i: i % 3, n: i }); street = []; const N = ['v1', 'v2', 'v3', 'v4', 'v5', 'gd', 'v2', 'v1', 'v3']; for (let i = 0; i < 9; i++) street.push({ n: N[i], x: S.x + h2(i, 1, 3) * S.w, y: 303 + (i % 4) * 3.4, d: i & 1 ? 1 : -1, v: 9 + h2(i, 2, 3) * 7, st: 0, late: i % 3 === 0 }); street.sort((a, b) => a.y - b.y); birds = [0, 1, 2, 3, 4, 5].map((i) => ({ x: h2(i, 1, 8) * 300, p: i })); }
    const near = (x) => { let k = 0; for (const q of LAMPS) k = max(k, 1 - abs(q[0] - x) / 32); return k > 0.55 ? 3 : k > 0.25 ? 2 : 1; };
    function onRoad(S) {
        for (const o of trip) { o.k = mod(o.k + S.dt * o.v, 1); if (S.T.n > 0.7 && o.n % 3 === 1) continue; const u = o.d < 0 ? 1 - o.k : o.k, q = road(u), a = road(min(1, u + 0.02)), sz = u < 0.3 ? 0 : u < 0.74 ? 1 : 2, fr = fl(S.t * 5 + o.n) & 1, right = (a[0] - q[0]) * (o.d < 0 ? -1 : 1) > 0; if (q[1] < CY + 1.5) continue;
            let n = o.what === 'c' ? (sz === 0 ? (fr ? 'd0' : 'c0') : sz === 1 ? (fr ? 'd1' : 'c1') : (fr ? 'd1' : 'c1')) + o.i : o.what === 'h' ? (sz === 0 ? 'h1' + (fr ? 'b' : '') : 'h1' + (fr ? 'b' : '')) : o.what === 'g' ? (sz === 0 ? 'g0' : fr ? 'g1b' : 'g1') : (sz === 0 ? (fr ? 'q0' : 'p0') : (fr ? 'q1' : 'p1')) + (o.n % 8);
            S.spr(n, q[0], q[1] + 1, { flip: !right, lamp: 1 }); if (o.what === 'c' && S.T.n > 0.3) { const X = q[0] + (right ? 5 : -5) * (sz ? 1.4 : 0.6), Y = q[1] - (sz ? 7 : 4); S.rect(X, Y, 1, 1, '#ffe08a'); S.halo(X, Y, sz ? 8 : 5, '#ffa040', S.T.n * 0.9); } }
    }
    function dragon(S, back) {
        if (!S.has('Av0')) return; if (!pass) { pass = { t: 0, d: passN & 1 ? -1 : 1, y: passN % 3 === 0 ? 0.24 : passN % 3 === 1 ? 0.34 : 0.28, back: passN % 3 === 1, T: passN % 3 === 1 ? 15 : 11, wait: passN ? 3.5 : 0.6 }; passN++; }
        if (!back) pass.t += S.dt; const p = pass, t = p.t - p.wait; if (t < 0 || p.back !== back) { if (!back && t > p.T) pass = null; return; } const k = t / p.T; if (k > 1) { if (!p.back || !back) pass = null; return; }
        const m = 95, x = S.x + (p.d > 0 ? lerp(-m, S.w + m, k) : lerp(S.w + m, -m, k)), y = S.y + S.h * p.y * (S.tall ? 0.9 : 1) + (S.tall ? 60 : 30) + sin(k * 7) * 9 - sin(k * Math.PI) * 10, w = mod(S.t * (0.95 + 0.25 * sin(k * 9)), 1);
        S.spr('Av' + fl(w * 16), x, y, { flip: p.d < 0, fog: p.back ? 0.2 : 0 }); if (!p.back && S.T.n < 0.5) p.sh = x;
    }
    function shadowOf(S) { if (!pass || pass.sh == null || pass.back) return; const x = pass.sh + 26; S.g.globalAlpha = 0.16 * (1 - S.T.n * 2); for (let i = -34; i <= 34; i++) { const h = 3 + (abs(i) < 9 ? 3 : abs(i) < 26 ? 1.6 : 0); S.rect(x + i, 236 - h + abs(i) * 0.12, 1, h * 2, '#101430'); } S.g.globalAlpha = 1; pass.sh = null; }
    /* a Fenda, bem longe, atrás das serras: abre de noite e fecha quando clareia */
    function rift(S) {
        const n = clamp(S.T.n * 1.6 - 0.75, 0, 1); if (n <= 0) return; const x = S.tall ? 356 : 214, y = 74, q = fl(S.t * 7), H = 30 * n; S.halo(x, y, 40, '#7a2ac0', n * (0.75 + 0.15 * sin(S.t * 2)));
        const zz = (j) => { const u = j / 9, k = fl(u), f = u - k; return lerp((h2(k, 1, 6) - 0.5) * 15, (h2(k + 1, 1, 6) - 0.5) * 15, f); };
        for (let j = -H; j <= H; j++) { const f = 1 - abs(j) / (H + 1), z = zz(j), w = Math.pow(f, 0.7) * 5.2 * n + (h2(fl(j / 2), q, 4) > 0.82 ? 1 : 0); S.rect(x + z - w - 1, y + j, w * 2 + 3, 1, '#7a2ac8'); S.rect(x + z - w, y + j, w * 2 + 1, 1, '#d88aff'); if (w > 1.2) S.rect(x + z - w + 1, y + j, w * 2 - 1, 1, h2(fl(j / 2), q >> 1, 9) > 0.86 ? '#4a1478' : '#14041f'); }
        for (let i = 0; i < 9; i++) { const a = i * 2.4 + S.t * 0.12, r = 14 + (i * 7) % 17, X = x + cos(a) * r, Y = y + sin(a) * r * 0.8 + sin(S.t + i) * 1.5, s = 1 + (i % 3); S.g.globalAlpha = n; S.rect(X, Y, s + 1, s, '#3a2856'); S.rect(X, Y, s + 1, 1, '#7a58a8'); S.g.globalAlpha = 1; }
        if (S.t % 5 < 0.12) S.halo(x, y, 60, '#c07aff', 0.6 * n);
    }
    const mote = (S, n) => { for (let i = 0; i < n; i++) { const x = S.x + mod(h2(i, 1, 5) * S.w + sin(S.t * 0.5 + i) * 14, S.w), y = 292 + h2(i, 2, 5) * 46 + cos(S.t * 0.7 + i * 2) * 5, a = sin(S.t * 1.8 + i * 3); if (a > 0) S.rect(x, y, 1, 1, a > 0.6 ? '#fff6a0' : '#b8c050'); } };
    function heroes(S, hx, hy) {
        const n = S.T.n, L = n > 0.12 ? 3 : 0, br = (o) => sin(S.t * 2.1 + o) > 0.2; G.fire(S, hx, hy + 1, 4, 13); S.rect(hx - 7, hy + 1, 15, 2, R.wood[2]); S.rect(hx - 5, hy, 5, 1, R.wood[4]); S.rect(hx + 2, hy, 5, 1, R.wood[4]); S.halo(hx, hy - 5, 46, '#ff9040', (0.25 + n * 0.75) * (0.85 + 0.12 * sin(S.t * 9) + 0.05 * sin(S.t * 23)));
        if (!S.ready) return; const c1 = S.t % 14; // o cavaleiro treina, a elfa olha a cidade, o mago conversa com o fogo
        const sw = c1 > 5 && c1 < 7.4 ? 'a' + (1 + fl((c1 - 5) / 2.4 * 15.9) % 8) : null; S.spr('kn' + (sw || 'w0'), hx - 25, hy + 3, { lamp: L, breathe: !sw && br(0) }); const d = S.t % 11; S.spr(d > 7 ? 'elb' : 'elw0', hx + 25, hy + 3, { flip: d <= 7, lamp: L, breathe: br(1) });
        const e = S.t % 9, cast = e > 5.5 && e < 7.7; S.spr(cast ? 'mgc' + (e < 5.9 ? 2 : e < 7.2 ? 4 : 2) : 'mgf', hx - 1, hy - 7, { lamp: L, breathe: !cast && br(2) }); if (cast) for (let i = 0; i < 8; i++) { const p = mod((e - 5.5) * 0.6 + i / 8, 1), a = i * 0.785 + S.t * 3; S.rect(hx - 12 + cos(a) * 9 * p, hy - 32 - p * 9 + sin(a) * 4, 1, 1, i & 1 ? '#9ae0ff' : '#ffffff'); }
    }
    function frame(S) {
        const T = S.T, tm = S.time; S.stars();
        { const k = mod(tm + 0.02, 1) / 0.6; if (k < 1) { const x = lerp(-0.02, 0.98, k) * S.w, y = S.hz * (1.02 - sin(k * Math.PI) * 0.78), low = 1 - sin(k * Math.PI); S.halo2(x, y, 46, low > 0.6 ? '#ff7a30' : '#ffd890', 0.7 + low * 0.3); S.orb('sun', x, y, S.tall ? 8 : 10, low > 0.6 ? '#ffc060' : '#fff6d0', low > 0.6 ? '#ff9040' : '#ffe48a'); } const m = (mod(tm - 0.56, 1)) / 0.46; if (m < 1) { const x = lerp(0.04, 1, m) * S.w, y = S.hz * (1.0 - sin(m * Math.PI) * 0.74); S.halo2(x, y, 40, '#7088d8', T.moon * 0.8); S.orb('moon', x, y, S.tall ? 9 : 11, '#fff4cc', '#e0d4a4', clamp(T.n * 2, 0, 1)); } }
        S.clouds([[3, 20, 0.08, 92, 30, 1.6], [7, 210, 0.36, 62, 18, 2.3], [11, 400, 0.14, 112, 34, 1.2], [5, 560, 0.5, 70, 18, 2.8], [2, 640, 0.02, 80, 24, 1.9]], 0.95);
        rift(S); S.draw('serra'); if (T.n < 0.5) birds.forEach((b) => { const x = S.x + mod(b.x + S.t * 11, S.w + 60) - 30, y = 84 + sin(S.t * 0.8 + b.p) * 5 + abs(b.p - 2.5) * 3; S.spr('b' + (sin(S.t * 9 + b.p) > 0 ? 0 : 1), x + b.p * 6, y); });
        dragon(S, true); S.draw('campo');
        { const x = 104, y = 178, a = S.t * 0.7; for (let i = 0; i < 4; i++) { const A = a + i * Math.PI / 2, u = cos(A), v = sin(A); for (let r = 2; r < 17; r++) { S.rect(x + u * r, y + v * r, 1, 1, R.wood[2]); if (r > 4) { S.rect(x + u * r - v * 1.4, y + v * r + u * 1.4, 1, 1, R.white[5]); S.rect(x + u * r - v * 2.4, y + v * r + u * 2.4, 1, 1, R.white[r & 1 ? 4 : 3]); } } } S.rect(x - 1, y - 1, 3, 3, R.wood[1]); }
        S.draw('morro'); { const open = 0.62 + 0.38 * ease(clamp(sin(S.t * 0.35) * 1.4 + 0.6, 0, 1)), g = rnd(20 * (1 - open)); for (let i = 0; i < 16; i += 3) S.rect(293 + i + 1, CY - 21 + (i === 0 || i === 15 ? 4 : i === 3 || i === 12 ? 1 : 0), 1, g + 2, '#5a5460'); S.halo(301, CY - 6, 14, '#ff9a40', T.n * 0.9); }   // grade do portão
        for (const [x, y, w, h, P] of [[262, 82 - 38, 9, 5, R.red], [340, 76 - 40, 9, 5, R.red], [301, 60 - 48, 14, 7, R.red], [232, 104 - 38, 9, 5, R.blue], [370, 104 - 38, 9, 5, R.blue], [188, 117, 8, 5, R.red], [416, 117, 8, 5, R.red]]) { G.flag(S, x + 1, y, w, h, P); }
        for (const x of [262, 340, 301, 232, 370]) { const y = { 262: 44, 340: 36, 301: 12, 232: 66, 370: 66 }[x]; S.rect(x, y - 1, 1, 9, R.wood[3]); }
        for (const x of [289, 313]) { G.fire(S, x, CY - 13, 1, 4); S.halo(x, CY - 15, 12, '#ff9040', 0.2 + T.n * 0.8); }
        shadowOf(S); onRoad(S);
        S.draw('vila'); smokes.forEach((q, i) => { if (i % 2 === 0) G.smoke(S, q[0], q[1], q[2], q[3]); }); LAMPS.forEach((q) => { S.halo(q[0], q[1] - 29, 22, '#ffa848', T.n * (0.8 + 0.06 * sin(S.t * 7 + q[0]))); });
        { const x = 304, y = 309; for (let i = 0; i < 26; i++) { const p = mod(S.t * 0.9 + i / 26, 1), s = (i % 13 - 6) / 6, up = i & 1; S.rect(up ? x + s * p * 5 : x + s * 7 + s * p * 6, up ? y - 21 - sin(p * Math.PI) * 5 + p * 5 : y - 14 + p * p * 9, 1, 1, i % 3 ? '#a8e0fa' : '#ffffff'); } }
        if (S.has('v1w0')) { if (T.n < 0.6) [[196, 302, 'v4f'], [226, 303, 'v3f'], [366, 303, 'v2f'], [396, 302, 'v5f'], [462, 303, 'v1f']].forEach((q, i) => { S.g.save(); S.g.beginPath(); S.g.rect(q[0] - S.x, q[1] - 40 - S.y, 24, 31); S.g.clip(); S.spr(q[2], q[0] + 11, q[1] + 5, { breathe: sin(S.t * 1.8 + i * 2) > 0.1 }); S.g.restore(); awn(S, q[0], q[1], [R.red, R.teal, R.blue, R.red, R.teal][i]); }); }
        { wag.x += wag.d * 15 * S.dt; if (wag.x > S.x + S.w + 60 || wag.x < S.x - 60) { wag.d = -wag.d; wag.i = (wag.i + 1) % 3; wag.x = wag.d > 0 ? S.x - 50 : S.x + S.w + 50; } S.spr((fl(S.t * 6) & 1 ? 'd2' : 'c2') + wag.i, wag.x, 303, { flip: wag.d < 0, lamp: near(wag.x) }); if (T.n > 0.3) { S.rect(wag.x + wag.d * 4, 288, 2, 3, '#ffe08a'); S.halo(wag.x + wag.d * 4, 290, 16, '#ffa040', T.n); } }
        if (S.has('v1w0')) for (const o of street) { const home = T.n > 0.75 && o.late; if (!home || (o.x > S.x - 20 && o.x < S.x + S.w + 20)) o.x += o.d * o.v * S.dt; if (!home) { if (o.x > S.x + S.w + 24) o.x = S.x - 22; if (o.x < S.x - 24) o.x = S.x + S.w + 22; } S.spr(o.n + 'w' + (fl(S.t * o.v * 0.42 + o.y) & 3), o.x, o.y + 9, { flip: o.d < 0, lamp: near(o.x) }); if (o.n === 'gd' && T.n > 0.3) { S.rect(o.x + o.d * 8, o.y - 1, 2, 3, '#ffe08a'); S.halo(o.x + o.d * 8, o.y, 16, '#ffa040', T.n); } }
        // um espião da Ordem do Eclipse atravessa a rua, de noite
        if (T.n > 0.6) { if (!spy) spy = { x: S.x + S.w * 0.62, d: -1 }; const st = S.t % 7; if (st < 4.4) spy.x += spy.d * 7 * S.dt; S.g.globalAlpha = clamp((T.n - 0.6) * 5, 0, 1); S.spr(st < 4.4 && fl(S.t * 5) & 1 ? 'u1b' : 'u1', spy.x, 291, { flip: true }); S.g.globalAlpha = 1; } else spy = null;
        dragon(S, false); S.draw('frente'); if (T.n > 0.4) mote(S, 16);
        const hx = S.tall ? clamp(S.x + 46, 172, 222) : 172, hy = 319 + (hx > 190 ? 2 : 0); heroes(S, hx, hy);
    }
    K.scenes[1] = {
        W: 760, H: 460, horizon: 176, day: 56, steps: 280, start: 0.4, stillAt: 0.53, layers: [['serra', 0.5], ['campo', 0.2], ['morro', 0.04], ['vila', 0], ['frente', 0]], paint, resize, frame,
        load: () => Promise.all([K.sheet('login/anciao.png', root.LoginMapa.anciao, 'A'), K.sheet('login/gente.png', root.LoginMapa.gente)]),
        camera: (w, h, tall, free) => (tall ? [CX - w * 0.5, 341 - free] : [CX - w * 0.36, 340 - h]),
        keys: [
            KEY(0, 0.45, 0, [0.72, 0.62, 0.74], [22, 8, 26], '#e8a8a0', '#3a4a86 #6a6ca8 #b888a8 #f0a890 #ffd0a0', '#8a78a8 #b890a8 #e8b0a8 #ffdcc0'),
            KEY(0.07, 0.05, 1, [1.02, 0.9, 0.82], [10, 4, 4], '#d8c8c8', '#4a7cc0 #78a4d8 #a8c4e0 #e8d4c8 #ffe4b8', '#a8a8c8 #d8c8d0 #f8e4d8 #fff8ec'),
            KEY(0.16, 0, 1, [1, 1, 1], [0, 0, 0], '#b4d4ec', '#3f86d4 #5fa4e4 #86c0ee #b0d8f4 #dcf0f8', '#9cb8d8 #c8dcec #ecf6fc #ffffff'),
            KEY(0.4, 0, 1, [1.02, 0.99, 0.94], [2, 0, 0], '#bcd2e4', '#3f82d0 #62a2e0 #8cbeea #bcd8ee #ecebdc', '#a0b4d0 #ccd8e6 #f0f2f4 #fffdf6'),
            KEY(0.5, 0.18, 1, [1.08, 0.82, 0.62], [14, 2, 0], '#f0b080', '#43589c #8a78ac #d8909a #f8ac70 #ffd884', '#8a6a94 #c8848c #f8ac84 #ffe0a8'),
            KEY(0.565, 0.55, 0.3, [0.74, 0.5, 0.6], [20, 4, 22], '#b06a88', '#26305e #4c417c #8c4c84 #cc6070 #f49060', '#4c3e6c #7c4c78 #b8627a #f09478'),
            KEY(0.65, 1, 0, [0.3, 0.36, 0.62], [6, 8, 26], '#2c3a70', '#0a0e26 #101838 #1a2450 #283468 #3c4880', '#1c2448 #2a3460 #3c4a7c #5868a0'),
            KEY(0.9, 1, 0, [0.29, 0.36, 0.64], [6, 8, 26], '#2c3c74', '#0a0e26 #10183a #1a2654 #2a3870 #405088', '#1c2448 #2a3460 #3c4a7c #5868a0')
        ]
    };
})(window);
