/* Cena 2: o castelo no lago. De noite a água mostra Solaris, a cidade afundada, virada para um sol que não está mais no céu. */
(function (root) {
    'use strict';
    const K = root.LoginKit, G = root.LoginPecas, { c, glow, lit, wet, KEY, h2, bay, clamp, mod, lerp, ease } = K, { R, win } = G, fl = Math.floor, rnd = Math.round, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
    const CX = 505, FAR = 196, ISL = 236, W = 760, H = 460;   // meio do castelo, margem ao longe, linha d'água da ilha
    const deck = (x) => 212 + (430 - x) * 0.022;   // tabuleiro da ponte
    const PILL = [404, 364, 321, 275, 226, 174, 119, 61, 0], foot = (x) => 240 + (430 - x) * 0.03;
    const smokes = [], LANT = [];

    function castle(L) {
        const P = R.white, B = R.teal, Y = 206, T = (o) => G.tower(L, Object.assign({ P, base: Y, bl: 6, ch: 4 }, o)), cone = (h, over) => ({ h, P: B, over: over || 3, pow: 1.35 });
        // rochedo
        const top = (x) => { const d = x - CX; return Math.abs(d) < 74 ? 200 + abs(d) * 0.06 + h2(fl(x / 4), 1, 3) * 3 : 204 + Math.pow((abs(d) - 70) / 5, 1.75) * 1.7 + h2(fl(x / 3), 1, 3) * 4; };
        L.ground((x) => { const t = top(x); return t < ISL + 3 ? t : 999; }, (x, y, d) => { if (y > ISL + 1 + h2(fl(x / 3), 4, 4) * 2.4) return 0; const col = fl((x + sin(y * 0.2) * 2) / 6), f = h2(col, fl((y + col * 5) / 9), 5), s = 0.74 - (x - CX) / 260 - d * 0.008 + (f - 0.5) * 0.46 - (fl(x + sin(y * 0.2) * 2) % 6 === 0 ? 0.16 : 0); return d < 3 && h2(x, 2, 6) > 0.2 ? R.grass[clamp(fl(4.6 - d + h2(x, d, 1)), 1, 5)] : y > ISL - 3 ? R.rock[0] : R.rock[clamp(fl(s * 6), 0, 5)]; }, CX - 100, CX + 104);
        // atrás
        T({ x: 477, w: 11, top: 86, seed: 1, ring: 1, roof: cone(30), win: [[0, 96, 4], [0, 118, 7]] }); T({ x: 540, w: 11, top: 74, seed: 2, ring: 1, roof: cone(32), win: [[0, 84, 5], [0, 108, 1]] }); T({ x: 457, w: 9, top: 112, seed: 3, ring: 1, roof: cone(22), win: [[0, 120, 2]] }); T({ x: 561, w: 9, top: 104, seed: 4, ring: 1, roof: cone(24), win: [[0, 113, 9]] });
        // salão com rosácea
        G.wall(L, 484, 530, 118, Y, P, 5, { crenel: false, s: 0.8, shadow: [[484, 7]] }); G.front(L, 481, 533, 119, 34, (x, y) => P[clamp(fl((0.84 - (x - 481) / 52 * 0.24) * 6), 0, 5)], B);
        for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = Math.hypot(x, y); if (d > 9.4) continue; const a = Math.atan2(y, x) / 6.283 * 6 + 6, k = fl(a) % 6; L.set(507 + x, 112 + y, d > 8 ? P[5] : d > 7 ? P[1] : abs(a - rnd(a)) < 0.07 * 9 / max(2, d) ? c('#2a3450') : d < 2.4 ? glow('#fff2b0', '#8aa4c8', 1) : glow(['#ff7a5a', '#ffb84a', '#ffe87a', '#6ae0a0', '#6ac0ff', '#c890ff'][k], ['#7a7aa8', '#8890a8', '#90a0a8', '#6a94a8', '#6a8ab8', '#7a7ab0'][k], 1)); }
        for (const x of [488, 497, 512, 521]) G.slit(L, x + 2, 132, x % 5 + 1, 3, 14);
        // torre alta do meio
        T({ x: 494, w: 15, top: 58, base: 118, seed: 7, ring: 2, rh: 6, roof: cone(46, 5), win: [[0, 68, 3, 3, 8], [0, 90, 6]] });
        // passadiços entre as torres
        const arc = (x0, x1, y) => { for (let x = x0; x < x1; x++) { const u = (x - x0) / (x1 - x0), s = rnd(4 + (abs(u - 0.5) * 2) ** 2 * 8); for (let j = 0; j < s; j++) L.set(x, y + j, j < 1 ? P[5] : j === s - 1 ? P[1] : P[3]); if (x % 4 < 2) L.set(x, y - 1, P[4]); } }; arc(463, 474, 128); arc(546, 558, 122);
        // frente: torres da esquerda e da direita, terraços com jardim
        T({ x: 472, w: 17, top: 132, seed: 8, roof: cone(32, 4), win: [[0, 143, 5], [0, 164, 8]] }); T({ x: 543, w: 17, top: 126, seed: 9, roof: cone(34, 4), win: [[0, 137, 2], [0, 158, 3], [0, 178, 7]] });
        G.wall(L, 452, 564, 176, Y, P, 10, { s: 0.74, shadow: [[480, 7]] }); T({ x: 566, w: 13, top: 160, seed: 11, roof: cone(20), win: [[0, 170, 4]] });
        for (let i = 0; i < 9; i++) G.bush(L, 486 + i * 5, 173, 3 + (i % 2), R.leaf, i); for (const x of [490, 526]) G.pine(L, x, 173, 17, R.pine, x);
        // portão da ponte
        T({ x: 432, w: 13, top: 172, base: 214, seed: 12, roof: cone(20), win: [[0, 182, 6]] }); T({ x: 456, w: 13, top: 172, base: 214, seed: 13, roof: cone(20), win: [[0, 182, 1]] }); G.wall(L, 438, 450, 182, 214, P, 14, { s: 0.7 }); G.gate(L, 439, 213, 11, 17, P);
        G.banner(L, 503, 152, 9, 17, R.teal); G.wall(L, 422, 468, 212, 219, R.rock, 3, { crenel: false, s: 0.6 }); L.light(444, 206, 18, 14, 1.1);
        for (let i = 0; i < 40; i++) { const x = CX - 86 + h2(i, 1, 9) * 172, y = top(x) + 4 + h2(i, 2, 9) * 14; if (y < ISL - 4 && (x < 420 || x > 470)) (i % 3 ? G.bush(L, rnd(x), rnd(y), 3, R.leaf, i) : G.pine(L, rnd(x), rnd(y), 10 + (i % 4) * 2, R.pine, i)); }
    }
    function bridge(L) {
        const P = R.white; for (let i = 0; i < PILL.length - 1; i++) { const a = PILL[i + 1], b = PILL[i], pw = 5 + i; for (let x = a; x <= b; x++) { const t = rnd(deck(x)), u = (x - a - pw / 2) / (b - a), v = (u - 0.5) * 2, arch = abs(v) < 0.86 ? t + 6 + (1 - Math.sqrt(max(0, 1 - (v / 0.86) ** 2))) * (foot(x) - t - 4) : 999; for (let y = t - 3; y < min(arch, foot(x)); y++) { const j = y - t; let s = j === -3 ? 1 : j < 0 ? (x % 5 === 0 ? 0.55 : 0.82) : j === 0 ? 0.42 : j < 3 ? 0.78 : 0.6 - (y > arch - 3 ? -0.2 : 0); if (abs(v) >= 0.86) s = v < 0 ? 0.76 : 0.44; L.set(x, y, j > 2 ? G.brick(P, s, x, y, 7, 4, 6) : P[clamp(fl(s * 6), 0, 5)]); } } const lx = b - 3, t = rnd(deck(lx)); LANT.push([lx, t - 11]); L.rect(lx, t - 10, 1, 8, R.wood[0]); L.rect(lx - 1, t - 12, 3, 3, glow('#ffe08a', '#d8c890', 2)); L.set(lx, t - 13, R.wood[0]); L.light(lx, t + 4, 20, 14, 0.85); }
    }
    const shore = (x) => 188 - max(0, sin(x * 0.021 + 1)) * 7 - max(0, sin(x * 0.05)) * 3;
    function paint(S, L) {
        G.peaks(L.serra, [[30, 70, 150], [170, 96, 120], [300, 60, 150], [420, 98, 110], [610, 52, 170], [730, 88, 130]], ['#9cb0cc', '#8498b8', '#64789a', '#f6fafc', '#bed0e6'].map(c), 190, 44, 5);
        G.peaks(L.serra, [[-20, 130, 100], [110, 140, 110], [240, 134, 90], [350, 142, 90], [690, 120, 130]], ['#7a9ca0', '#648890', '#4e707c', '#f6fafc', '#bed0e6'].map(c), 194, 0, 9);
        // margem ao longe: mata e um vilarejo de pescadores
        const M = L.margem; M.ground(shore, (x, y, d) => (y >= FAR ? 0 : y > FAR - 2 ? c('#c8b48c') : R.grass[clamp(fl(3 + (h2(x, y, 2) - 0.5) * 2.4), 0, 5)]));
        for (let i = 0; i < 230; i++) { const x = h2(i, 1, 3) * W, y = min(FAR - 1, shore(x) + 2 + h2(i, 2, 3) * 6); if ((x > 596 && x < 700) || (x > 318 && x < 392)) { if (i % 4) continue; } if (i % 5) G.pine(M, rnd(x), rnd(y), 10 + h2(i, 3, 3) * 9, R.pine, i); else G.tree(M, rnd(x), rnd(y), 4 + h2(i, 3, 3) * 2, R.leaf, i); }
        [[604, 192, 0], [628, 194, 1], [651, 191, 0], [675, 194, 1], [326, 193, 0], [348, 192, 1], [370, 194, 0]].forEach((q, i) => { const s = G.house(M, { x: q[0], base: q[1], w: 17 + (i % 3), h: 11, roof: [R.tile, R.slate, R.straw][i % 3], front: q[2], seed: i + 1 }); if (s) smokes.push([s[0], s[1], i, 0]); });
        for (const x of [622, 646, 670, 366]) { M.rect(x, FAR - 2, 9, 1, R.wood[3]); }
        castle(L.castelo); bridge(L.castelo);
        // torre da outra ponta da ponte e a mata dela
        const E = L.castelo; for (let i = 0; i < 60; i++) { const x = -10 + h2(i, 1, 21) * 120, y = 226 + h2(i, 2, 21) * 16; if (i % 3) G.pine(E, rnd(x), rnd(y), 22 + h2(i, 3, 21) * 14, R.pine, i); }
        // reflexos: cada coisa espelhada na sua linha d'água
        const A = L.agua, mir = (B, y0, lim) => { for (let x = 0; x < W; x++) { const f = typeof y0 === 'function' ? y0(x) : y0; if (f > 900) continue; for (let y = 0; y < lim; y++) { const i = B.get(x, f - 1 - y); if (i && f + y < H) A.set(x, f + y, wet(i)); } } };
        mir(L.serra, FAR, 200); mir(M, FAR, 40); mir(E, (x) => (x > CX - 96 && x < CX + 100 ? ISL : x < 430 ? rnd(foot(x)) : 999), 215);
        // Solaris: templo em degraus, obeliscos e uma torre partida, no fundo do lago. O disco do sol fica no alto
        const Z = L.solaris, gd = (s) => glow(['#2a6a78', '#5a9a80', '#c8a850', '#ffd878', '#fff4c0'][clamp(fl(s * 5), 0, 4)], '#2a5a78', 0, 1), fade = (y) => clamp((330 - y) / 26, 0, 1), dot = (x, y, s) => { if (fade(y) > bay(x, y)) Z.set(x, y, gd(s)); };
        const box = (x, y, w, h, s) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, j === 0 ? s + 0.3 : (j % 5 === 4 ? s - 0.16 : s) - i / w * 0.2 + (h2(fl((x + i + (fl(j / 5) & 1) * 3) / 6), fl(j / 5), 7) - 0.5) * 0.2); };
        for (let k = 0; k < 6; k++) box(384 - 14 - k * 9, 290 + k * 7, 28 + k * 18, 7, 0.46 - k * 0.04); for (let y = 290; y < 332; y++) for (let i = -5; i <= 5; i++) dot(384 + i, y, abs(i) === 5 ? 0.2 : (y & 1) ? 0.78 : 0.5);   // escadaria
        for (const x of [373, 378, 389, 394]) box(x, 277, 2, 13, 0.72); box(370, 273, 28, 4, 0.62); box(380, 281, 8, 9, 0.05);
        const obel = (x, y, h, w) => { for (let j = 0; j < h; j++) { const ww = j < 5 ? 0.5 + j * w / 10 : w / 2 + j * 0.02; for (let i = -Math.ceil(ww); i < ww; i++) dot(x + i, y + j, i < 0 ? 0.76 : 0.34); if (j > 7 && j % 7 === 0) dot(x, y + j, 0.95); } }; obel(338, 270, 58, 6); obel(430, 270, 58, 6); obel(318, 288, 42, 4); obel(451, 288, 42, 4);
        box(349, 296, 9, 34, 0.42); for (let i = 0; i < 9; i++) for (let j = 0; j < [5, 7, 3, 4, 8, 2, 1, 3, 1][i]; j++) dot(349 + i, 295 - j, 0.5 - i * 0.03); box(410, 306, 12, 24, 0.36); box(300, 312, 14, 18, 0.3); box(458, 310, 16, 20, 0.3);
        for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) { const d = Math.hypot(x, y), a = Math.atan2(y, x); if (d <= 6.3) Z.set(384 + x, 257 + y, gd(d < 4.4 ? 0.98 : 0.7)); else if (d < 12.6 && d > 7.6 && abs(sin(a * 6)) < 0.45 - (d - 7.6) * 0.05) Z.set(384 + x, 257 + y, gd(0.66)); }
        // ilhota doente: a árvore que o Abismo tocou pela raiz
        const I = L.ilhota, VO = glow('#d86aff', '#5a3a78', 0, 1); I.disc(664, 271, 27, 6, (x, y, u, v) => (y > 273 ? 0 : [c('#2a2430'), c('#3c3440'), c('#4e4654')][clamp(fl(1.6 - u + h2(x, y, 2) - v), 0, 2)]));
        const dead = (x, y, a, l, w) => { let X = x, Y = y; for (let i = 0; i < l; i++) { X += cos(a + sin(i * 0.4 + a) * 0.3); Y += sin(a + sin(i * 0.4 + a) * 0.3); const ww = w * (1 - i / l * 0.6); for (let k = 0; k < max(1, ww); k++) I.set(X + k - ww / 2, Y, k < ww * 0.4 ? c('#6a5c70') : c('#30283a')); if (i % 5 === 2 && w > 2) I.set(X, Y, VO); } if (l > 7) { dead(X, Y, a - 0.6, l * 0.62, w * 0.6); dead(X, Y, a + 0.5, l * 0.66, w * 0.6); } }; dead(664, 269, -1.62, 19, 5);
        for (let k = 0; k < 7; k++) { let x = 664 + (k - 3) * 2, y = 268; const d = (k - 3) / 3; for (let i = 0; i < 16; i++) { x += d * 1.4 + (h2(i, k, 5) - 0.5); y += 0.22 + (i > 9 ? 0.2 : 0); I.set(x, y, i % 3 === 1 ? VO : c('#30283a')); } }
        for (const x of [645, 650, 682]) { const h = 5 + (x % 4); for (let j = 0; j < h; j++) for (let i = -1; i <= 1; i++) if (abs(i) < (j + 2) / 2.2) I.set(x + i, 270 - h + j, i < 0 ? glow('#f0b8ff', '#8a6aa8', 0, 1) : VO); }
        // frente: trapiche, juncos e nenúfares
        const F = L.frente; const pier = (x0, x1, y) => { for (let x = x0; x < x1; x++) for (let j = 0; j < 12; j++) { const pl = fl((x + j * 0.6) / 9), s = 0.66 + (h2(pl, 1, 3) - 0.5) * 0.3 - (fl(x + j * 0.6) % 9 === 0 ? 0.3 : 0) - j * 0.012 + (h2(fl(x / 3), j, 5) - 0.5) * 0.12; F.set(x, y + j, j > 9 ? R.wood[j > 10 ? 0 : 1] : R.wood[clamp(fl(s * 5), 0, 4)]); } for (let x = x0 + 4; x < x1; x += 34) { for (let j = -7; j < 30; j++) for (let i = 0; i < 5; i++) F.set(x + i, y + 5 + j, R.wood[j > 16 ? 0 : i < 1 ? 4 : i < 3 ? 2 : 1]); F.rect(x, y - 3, 5, 1, R.wood[4]); } };
        pier(528, W, 318); F.light(620, 323, 60, 16, 1); for (let j = -26; j < 1; j++) F.rect(700, 318 + j, 2, 1, R.wood[1]); F.rect(692, 292, 9, 1, R.wood[1]); G.lamp(F, 692, 305, 7); F.light(692, 322, 40, 12, 1.1);
        const reed = (x, y, h, s) => { for (let j = 0; j < h; j++) F.set(x + rnd(sin(j / h * 1.4) * s), y - j, R.leaf[j > h * 0.6 ? 4 : j > h * 0.3 ? 3 : 2]); if (h > 17) for (let j = 0; j < 6; j++) { F.set(x + rnd(sin(1.3) * s), y - h - j + 3, c('#7a4a28')); F.set(x + rnd(sin(1.3) * s) + 1, y - h - j + 3, c('#5a3420')); } };
        for (let i = 0; i < 130; i++) { const s = h2(i, 1, 31), x = s < 0.5 ? s * 2 * 180 : 250 + (s - 0.5) * 2 * 250; reed(rnd(x), 344 + fl(h2(i, 2, 31) * 12) + (x > 250 ? 8 : 0), 8 + h2(i, 3, 31) * 20, (h2(i, 4, 31) - 0.4) * 9); }
        for (let i = 0; i < 26; i++) { const x = 230 + h2(i, 1, 33) * 290, y = 316 + h2(i, 2, 33) * 26, r = 4 + h2(i, 3, 33) * 4; F.disc(x, y, r, r * 0.36, (X, Y, u, v) => (u > 0.2 && abs(v) < 0.3 ? 0 : R.leaf[v < -0.2 ? 4 : v < 0.4 ? 3 : 1])); if (i % 3 === 0) { F.set(x, y - 2, c('#ffe0ee')); F.set(x - 1, y - 1, c('#f09ac0')); F.set(x + 1, y - 1, c('#f09ac0')); F.set(x, y - 1, c('#fff4c0')); } }
        // barcos: casco pintado numa camada pequena
        const b1 = S.layer(30, 34); b1.poly([[2, 26], [28, 26], [24, 32], [6, 32]], (x, y) => R.wood[y < 27 ? 4 : y < 29 ? 3 : 2]); b1.rect(14, 4, 1, 23, R.wood[1]); b1.poly([[15, 5], [15, 23], [26, 22]], (x, y, u) => c(u < 0.5 ? '#fbf2da' : '#e0d0b0')); b1.poly([[13, 8], [13, 23], [5, 23]], () => c('#d8c49c')); b1.outline(c('#241a2a')); K.fromLayer('vela', b1, 15, 32);
        const b2 = S.layer(34, 14); b2.poly([[1, 5], [33, 5], [27, 12], [7, 12]], (x, y) => R.wood[y < 6 ? 4 : y < 9 ? 3 : 1]); b2.outline(c('#241a2a')); K.fromLayer('bote', b2, 17, 12);
    }

    let trip = [], pass = null, passN = 0, buf = null, sails = [], lev = null;
    function resize(S) { buf = S.canvas(S.w, max(1, S.h - (FAR - S.y))); buf._g = buf.getContext('2d'); buf._g.imageSmoothingEnabled = false; trip = []; for (let i = 0; i < 9; i++) trip.push({ x: 20 + h2(i, 1, 6) * 410, d: i % 3 === 2 ? -1 : 1, v: 7 + h2(i, 2, 6) * 5, w: 'chpcpgchp'[i], i }); sails = [{ x: 620, y: 206, v: -3.2, s: 'vela', h: 1 }, { x: 330, y: 214, v: 2.6, s: 'vela', h: 1 }]; }
    const wing = (S, t) => mod(S.t * 0.8 + t, 1);
    function where(S) {   // o Celestial dá a volta no castelo e passa rente à água
        if (!S.has('Cv0')) return null; if (!pass) { pass = { t: passN ? -3 : -0.4, n: passN % 3, T: passN % 3 === 1 ? 14 : 12.5 }; passN++; } const k = pass.t / pass.T; if (k > 1) { pass = null; return null; } if (k < 0) return null; const d = pass.n === 1 ? -1 : 1, m = 95, y = pass.n === 0 ? 150 + sin(k * Math.PI) * 78 : pass.n === 1 ? 128 - sin(k * Math.PI) * 20 : 118 + sin(k * 6) * 22;
        return { x: S.x + (d > 0 ? lerp(-m, S.w + m, k) : lerp(S.w + m, -m, k)), y: y + sin(S.t * 1.6) * 3, flip: d < 0, half: pass.n === 1, f: 'Cv' + fl(wing(S, 0) * 16), low: pass.n === 0 };
    }
    function water(S, D) {
        const g = buf._g, top = FAR - S.y, h = buf.height, T = S.T, sk = S.skyCanvas(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
        g.save(); g.scale(1, -1); g.drawImage(sk, 0, max(0, top - h), S.w, min(h, top), 0, -min(h, top), S.w, min(h, top)); if (h > top) { g.drawImage(sk, 0, 0, S.w, 1, 0, -h, S.w, h - top); } g.restore();
        g.globalAlpha = 0.34 + T.n * 0.1; g.fillStyle = T.n > 0.5 ? '#0c2038' : '#2a78a0'; g.fillRect(0, 0, S.w, h); g.globalAlpha = 1;
        g.drawImage(S.view.agua.q, 0, top, S.w, h, 0, 0, S.w, h);
        if (D && !D.half) { const s = S.sprite(D.f), q = s.canvas(S, 0), wl = 262 - S.y - top; g.globalAlpha = 0.42; g.save(); g.translate(rnd(D.x) - S.x, wl + (262 - rnd(D.y)) * 0.55); if (D.flip) g.scale(-1, 1); g.scale(1, -0.8); g.drawImage(q, s.ox, s.oy); g.restore(); g.globalAlpha = 1; }
        g.fillStyle = T.n > 0.5 ? '#081428' : '#14506e'; for (let i = 0; i < 5; i++) { g.globalAlpha = 0.07; g.fillRect(0, h * (0.3 + i * 0.14), S.w, h); } g.globalAlpha = 1;
        const out = S.g, sl = S.t; for (let y = 0; y < h; y++) { const a = 0.4 + y / h * 3.2, o = rnd(sin(y * 0.9 / (1 + y * 0.018) + sl * 2.1) * a * 0.55 + sin(y * 0.31 + sl * 1.1) * a * 0.5); out.drawImage(buf, 0, y, S.w, 1, o, top + y, S.w, 1); if (o > 0) out.drawImage(buf, 0, y, 1, 1, 0, top + y, o, 1); else if (o < 0) out.drawImage(buf, S.w - 1, y, 1, 1, S.w + o, top + y, -o, 1); }
        // Solaris acende de noite
        const n = clamp(T.n * 1.8 - 0.9, 0, 1); if (n > 0) { const q = S.view.solaris.q, y0 = 243 - S.y; S.halo(384, 258, 34, '#e0a840', n * (0.55 + 0.12 * sin(S.t * 0.9))); S.halo(384, 296, 80, '#2a8a9a', n * 0.4); out.globalAlpha = n * (0.5 + 0.12 * sin(S.t * 0.8)); for (let y = 0; y < 90; y++) { const o = rnd(sin(y * 0.26 + S.t * 1.5) * 1.7 + sin(y * 0.11 - S.t) * 0.8); if (((y + fl(S.t * 5)) % 8) === 0) continue; if (y0 + y < S.h) out.drawImage(q, 0, y0 + y, S.w, 1, o, y0 + y, S.w, 1); } out.globalAlpha = 1; for (let i = 0; i < 12; i++) { const p = mod(S.t * 0.12 + h2(i, 1, 3), 1); S.g.globalAlpha = n * (1 - p); S.rect(330 + h2(i, 2, 3) * 110 + sin(p * 9 + i) * 3, 322 - p * 60, 1, 1, '#ffe48a'); S.g.globalAlpha = 1; } }
        // brilho nas ondas
        const lx = S.orbX, day = T.sun > 0.5; for (let i = 0; i < 70; i++) { const k = fl(S.t * 2.4 + h2(i, 1, 4) * 9), v = h2(i, k, 5), y = FAR + 2 + v * v * (S.h - top), sp = 5 + (y - FAR) * 0.42, x = i < 44 && lx != null ? S.x + lx + (h2(i, k, 6) + h2(i, k, 8) - 1) * sp : S.x + h2(i, k, 7) * S.w, w = 1 + fl((y - FAR) / 30 + h2(i, k, 9) * 2); S.g.globalAlpha = i < 44 ? 0.75 : 0.28; S.rect(x, y, w + 1, 1, day ? '#fff6d8' : T.n > 0.6 ? '#cfd8ff' : '#ffc890'); } S.g.globalAlpha = 1;
    }
    /* o Leviatã é só uma sombra comprida que passa por baixo */
    function levi(S) { const p = mod(S.t / 26, 1); if (p > 0.55) return; const k = p / 0.55, x0 = lerp(S.x + S.w + 60, S.x + S.w * 0.2, k), a = 0.26 * sin(k * Math.PI); S.g.globalAlpha = a; for (let i = 0; i < 74; i++) { const x = x0 + i * 1.5, y = 284 + sin(i * 0.15 - S.t * 1.5) * 4, w = i < 8 ? 4 + i * 0.7 : max(1, 10 * (1 - i / 78)); S.rect(x, y - w * 0.5, 2, max(1, w), S.T.n > 0.5 ? '#02060e' : '#0c3448'); if (i % 9 === 3 && i > 8 && i < 60) S.rect(x, y - w * 0.5 - 3, 2, 3, S.T.n > 0.5 ? '#02060e' : '#0c3448'); } S.g.globalAlpha = 1; }
    function traffic(S) {
        for (const o of trip) { o.x += o.d * o.v * S.dt; if (o.x > 441) { o.d = -1; o.x = 440; } if (o.x < S.x - 22) { o.d = 1; o.x = S.x - 20; } if (S.T.n > 0.7 && o.i % 3 === 1) continue; const f = fl(S.t * 5 + o.i) & 1, n = o.w === 'c' ? (f ? 'd1' : 'c1') + o.i % 3 : o.w === 'h' ? (f ? 'h1b' : 'h1') : o.w === 'g' ? (f ? 'g1b' : 'g1') : (f ? 'q1' : 'p1') + o.i % 8; S.spr(n, o.x, deck(o.x) + 1, { flip: o.d < 0, lamp: 2 }); if (o.w === 'c' && S.T.n > 0.3) { S.rect(o.x + o.d * 5, deck(o.x) - 7, 1, 1, '#ffe08a'); S.halo(o.x + o.d * 5, deck(o.x) - 6, 8, '#ffa040', S.T.n * 0.8); } }
        for (let x = S.x; x < min(431, S.x + S.w); x++) { const t = rnd(deck(x)); S.rect(x, t - 3, 1, 1, R.white[5]); S.rect(x, t - 2, 1, 2, R.white[x % 5 === 0 ? 3 : 4]); }
    }
    function heroes(S) {
        const n = S.T.n, L = n > 0.12 ? 3 : 0, y = 325, X = S.tall ? min(600, S.x + S.w - 62) : 612; S.halo(X, y - 24, 40, '#6ab8ff', n * 0.35); if (!S.ready) return;
        const br = (o) => sin(S.t * 2 + o) > 0.2, e = S.t % 12, lift = e > 7 && e < 10;   // o pescador puxa a linha; a elfa olha o castelo; o cavaleiro descansa
        const f = lift ? 'a6' : 's', fx = X - 58; S.spr('fi' + f, fx, y - (lift ? 1 : 0), { flip: true, lamp: L, breathe: !lift && br(0) }); { const bx = fx - 38, by = lift ? 322 - 16 * sin((e - 7) / 3 * Math.PI) : 332 + (sin(S.t * 3) > 0.6 ? 1 : 0); const x0 = fx - 18, y0 = lift ? 296 : 303; S.g.globalAlpha = 0.7; for (let i = 0; i <= 20; i++) { const u = i / 20; S.rect(lerp(x0, bx, u), lerp(y0, by, u) + sin(u * Math.PI) * (lift ? 2 : 6), 1, 1, '#e8f0ff'); } S.g.globalAlpha = 1; S.rect(bx, by, 2, 1, '#e8505e'); S.rect(bx, by + 1, 2, 1, '#ffffff'); if (lift && e > 7.6) { S.rect(bx - 2, by + 2, 4, 2, '#a8d0e8'); S.rect(bx + 2, by + 1 + (fl(S.t * 12) & 1), 1, 2, '#6a9ab8'); } else if (!lift) for (let r = 1; r < 3; r++) { const p = mod(S.t * 0.5 + r / 2, 1); S.g.globalAlpha = 0.5 * (1 - p); S.rect(bx - 4 * p - 1, by + 2, 8 * p + 3, 1, '#ffffff'); S.g.globalAlpha = 1; } }
        S.spr('elb', X - 20, y - 2, { lamp: L, breathe: br(1) }); const c1 = S.t % 10, cast = c1 > 6 && c1 < 9; S.spr(cast ? 'mgc' + (c1 < 6.3 ? 2 : c1 < 8.6 ? 4 : 2) : 'mgf', X + 6, y - 1, { lamp: L, breathe: !cast && br(2) }); S.spr(S.t % 17 > 12 ? 'knb' : 'knf', X + 34, y, { lamp: L, breathe: br(3) });
        { const a = S.t * 1.1, k = cast ? 1 : 0.45; for (let i = 0; i < (cast ? 9 : 3); i++) { const q = a + i * 0.7, ox = X - 6 + cos(q) * (5 + i) * k, oy = y - 34 + sin(q * 1.3) * 5 * k - (cast ? i : 0); S.rect(ox, oy, 1, 1, i % 3 ? '#9ae0ff' : '#ffffff'); } if (cast) S.halo(X - 6, y - 32, 20, '#6ac8ff', 0.7); }
    }
    function frame(S) {
        const T = S.T, tm = S.time; S.stars(); S.orbX = null; const k = mod(tm + 0.02, 1) / 0.6; if (k < 1) { const x = lerp(-0.02, 0.98, k) * S.w, y = S.hz * (1.04 - sin(k * Math.PI) * 0.8), low = 1 - sin(k * Math.PI); S.halo2(x, y, 48, low > 0.6 ? '#ff7a30' : '#ffd890', 0.7 + low * 0.3); S.orb('sun', x, y, S.tall ? 8 : 10, low > 0.6 ? '#ffc060' : '#fff6d0', low > 0.6 ? '#ff9040' : '#ffe48a'); S.orbX = x; } const m = mod(tm - 0.56, 1) / 0.46; if (m < 1) { const x = lerp(0.96, 0.3, m) * S.w, y = S.hz * (1.02 - sin(m * Math.PI) * 0.8); S.halo2(x, y, 46, '#7088d8', T.moon * 0.9); S.orb('moon', x, y, S.tall ? 11 : 15, '#fff4cc', '#e0d4a4', clamp(T.n * 2, 0, 1)); if (T.n > 0.4) S.orbX = x; }
        S.clouds([[4, 60, 0.12, 100, 30, 1.4], [9, 260, 0.38, 70, 18, 2.2], [12, 450, 0.06, 116, 32, 1.1], [6, 610, 0.44, 74, 18, 2.6]], 0.95);
        S.draw('serra'); { const D0 = where(S); if (pass) pass.t += S.dt; S.D = D0; if (D0 && D0.half) S.spr(D0.f, D0.x, D0.y, { flip: D0.flip, fog: 0.2 }); }
        // névoa da cachoeira ao longe
        S.draw('margem'); smokes.forEach((q) => G.smoke(S, q[0], q[1], q[2], 0)); water(S, S.D);
        if (T.n < 0.5) for (let i = 0; i < 5; i++) { const x = S.x + mod(i * 60 + S.t * (9 + i), S.w + 60) - 30; S.spr('gv' + (sin(S.t * 7 + i * 2) > 0 ? 0 : 1), x, 150 + i * 9 + sin(S.t + i) * 6); }
        for (const o of sails) { o.x += o.v * S.dt; if (o.x < 300) o.v = abs(o.v); if (o.x > 720) o.v = -abs(o.v); const b = rnd(sin(S.t * 1.2 + o.x) * 0.6); S.spr(o.s, o.x, o.y + b, { half: true, flip: o.v < 0, fog: 0.16 }); if (T.n > 0.3) { S.rect(o.x, o.y - 4, 1, 1, '#ffe08a'); S.halo(o.x, o.y - 3, 9, '#ffa040', T.n * 0.9); } }
        levi(S); S.draw('castelo');
        // cachoeira que sai da rocha do castelo
        for (let j = 0; j < 34; j++) { const y = 206 + j; for (let i = 0; i < 5; i++) S.rect(527 + i + rnd(sin(j * 0.2) * 0.6), y, 1, 1, h2(i, fl(j - S.t * 24), 3) > 0.45 ? (T.n > 0.5 ? '#b4c8f4' : '#f0faff') : S.css(wet(R.white[4]))); } for (let i = 0; i < 12; i++) S.rect(523 + h2(i, fl(S.t * 9), 2) * 13, 238 + h2(i, fl(S.t * 9), 4) * 4, 2, 1, T.n > 0.5 ? '#c8d6f8' : '#ffffff');
        for (const [x, y, w, h, P] of [[494, 5, 12, 6, R.gold], [477, 47, 8, 4, R.teal], [540, 33, 8, 4, R.teal], [472, 91, 9, 5, R.gold], [543, 83, 9, 5, R.gold], [432, 143, 7, 4, R.teal], [456, 143, 7, 4, R.teal]]) { S.rect(x, y - 1, 1, 9, R.wood[3]); G.flag(S, x + 1, y, w, h, P); }
        traffic(S); LANT.forEach((q) => S.halo(q[0], q[1], 15, '#ffa848', T.n * 0.75));
        const D = S.D; if (D && !D.half) { S.spr(D.f, D.x, D.y, { flip: D.flip, fog: 0 }); if (D.low && D.y > 196) for (let i = 0; i < 9; i++) S.rect(D.x - 20 + h2(i, fl(S.t * 8), 3) * 44, 261 + h2(i, fl(S.t * 8), 5) * 4, 2, 1, '#ffffff'); }
        S.draw('ilhota'); S.halo(664, 262, 26, '#8a2ad0', (0.15 + T.n * 0.55) * (0.8 + 0.2 * sin(S.t * 1.7))); for (let i = 0; i < 6; i++) { const p = mod(S.t * 0.13 + i / 6, 1); S.g.globalAlpha = 1 - p; S.rect(650 + h2(i, 1, 2) * 30 + sin(p * 8 + i) * 3, 266 - p * 34, 1, 1, i & 1 ? '#d88aff' : '#6a3a9a'); S.g.globalAlpha = 1; }
        // bote do pescador, no meio do lago
        { const x = (S.tall ? 420 : 452) + sin(S.t * 0.13) * 14, y = 292 + sin(S.t * 1.1) * 0.8; if (S.ready) { S.g.save(); S.g.beginPath(); S.g.rect(0, 0, S.w, rnd(y) - 7 - S.y); S.g.clip(); S.spr('v3w0', x + 3, y + 5, { flip: true, lamp: 2 }); S.g.restore(); } S.spr('bote', x, y, { lamp: 2 }); S.rect(x - 14, y - 13, 1, 7, R.wood[1]); S.rect(x - 15, y - 15, 3, 3, T.n > 0.3 ? '#ffe08a' : '#d8c890'); S.halo(x - 14, y - 13, 24, '#ffa040', T.n * 0.9); S.g.globalAlpha = 0.35; S.rect(x - 15 + sin(S.t * 2) * 2, y + 1, 30, 1, '#ffffff'); S.g.globalAlpha = 1; }
        S.draw('frente'); S.halo(692, 296, 26, '#ffa848', T.n * 0.9); heroes(S);
        if (T.n > 0.4) for (let i = 0; i < 18; i++) { const x = S.x + mod(h2(i, 1, 5) * S.w + sin(S.t * 0.5 + i) * 14, S.w), y = 276 + h2(i, 2, 5) * 64 + cos(S.t * 0.7 + i * 2) * 5, a = sin(S.t * 1.8 + i * 3); if (a > 0) S.rect(x, y, 1, 1, a > 0.6 ? '#fff6a0' : '#b8c050'); }
    }
    K.scenes[2] = {
        W, H, horizon: FAR, day: 56, steps: 280, start: 0.42, stillAt: 0.54, layers: [['serra', 0.48], ['margem', 0.22], ['agua', 0.06], ['solaris', 0], ['castelo', 0.03], ['ilhota', 0], ['frente', 0]], paint, resize, frame,
        load: () => Promise.all([K.sheet('login/celestial.png', root.LoginMapa.celestial, 'C'), K.sheet('login/gente.png', root.LoginMapa.gente)]),
        camera: (w, h, tall, free) => (tall ? [CX - w * 0.54, 341 - free] : [CX - w * 0.66, 340 - h]),
        keys: [
            KEY(0, 0.45, 0, [0.7, 0.66, 0.8], [18, 10, 26], '#d8b0b8', '#2c4a86 #5a74ac #a894b8 #e8b0a4 #ffd8b0', '#7a80ac #a89ab8 #e0b8b8 #ffe0cc'),
            KEY(0.07, 0.05, 1, [1, 0.93, 0.88], [8, 6, 6], '#c8d4dc', '#4488c4 #70a8d8 #a0cce4 #e0dccc #ffecc4', '#a0b0cc #d0d0d8 #f4ecdc #fffaf0'),
            KEY(0.16, 0, 1, [1, 1, 1], [0, 0, 0], '#b8dcee', '#3892cc #58b0de #84cbea #b4e2f2 #e2f6f6', '#98c0d8 #c4e2ee #ecf8fc #ffffff'),
            KEY(0.4, 0, 1, [1.02, 0.99, 0.95], [2, 0, 0], '#c0d8e2', '#3a8cc8 #5caadc #8cc6e6 #c0dcea #f0ecda', '#a0bad0 #ccdce6 #f0f4f2 #fffdf6'),
            KEY(0.5, 0.18, 1, [1.06, 0.84, 0.68], [14, 3, 2], '#f0bc94', '#3e64a0 #7c84b4 #d09ca4 #f8b880 #ffe09a', '#847098 #c08c94 #f8b894 #ffe6b8'),
            KEY(0.565, 0.55, 0.3, [0.68, 0.52, 0.68], [16, 5, 26], '#a87098', '#22346a #484a88 #844e90 #c86880 #f49c70', '#48446c #74507c #b06a84 #f0a08c'),
            KEY(0.65, 1, 0, [0.3, 0.4, 0.64], [4, 10, 26], '#28466e', '#081228 #0e1e3c #163052 #22466a #386484', '#182a48 #243c60 #365478 #54789a'),
            KEY(0.9, 1, 0, [0.29, 0.4, 0.66], [4, 10, 26], '#28486e', '#081228 #0e1e3e #163256 #244a70 #3c6a8c', '#182a48 #243c60 #365478 #54789a')
        ]
    };
})(window);
