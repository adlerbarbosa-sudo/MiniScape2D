/* ============================================================
   MiniScape 2D - PIXEL ART: GOLENS, TROLLS E OGROS
   Parentes menores do Colosso (pixelcolosso.js): o corpo é montado com peças presas a juntas, que giram e andam inteiras.
   Golem = pedra lascada; troll e ogro = as mesmas juntas com carne (peça macia, sem facetas), braço comprido e porrete.
   st.v escolhe o tipo: '' pedra com musgo · sand arenito em camadas · arcane pedras flutuando com runas · lava crosta rachada ·
     basalt colunas nas costas · obsidian lascas de vidro · jade guardião com máscara e penacho · solar estátua com disco do sol
   troll: '' · elder · king      ogre: '' · storm
   1 pixel do desenho = 2 unidades do mundo. x = 0 no meio, y = 0 no chão. Perfil olha para a DIREITA.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Stone || !PX.Mob) return;
    const { stone, put, ramp6, h1 } = PX.Stone, { NW } = PX.Mob, M = PX.M, PI = Math.PI, sin = Math.sin, cos = Math.cos, rnd = Math.round, max = Math.max, min = Math.min, DEG = PI / 180, OX = 60, OY = 82;
    const mix = (a, b, k) => a + (b - a) * k, ease = (u) => u * u * (3 - 2 * u), GOLD = PX.ramp('#e0a83a');

    /* ---------- peças ---------- */
    const GP = {
        H: 13, sx: 15, sy: 16, a1: 9, a2: 10, hd: -22, hs: [9, -20], S: 9, lx: 6, fx: 7, top: 12,   // H = altura do quadril; sx, sy = ombro; a1, a2 = braço; hd, hs = cabeça de frente e de lado
        torso: stone([[-7, 2], [7, 2], [11, -5], [15, -11], [16, -17], [10, -22], [-10, -22], [-16, -17], [-15, -11], [-11, -5]], 9),
        trunk: stone([[-7, 2], [5, 2], [9, -4], [12, -11], [12, -17], [7, -22], [-1, -24], [-9, -21], [-13, -15], [-12, -8]], 8, { moss: 0.35 }),
        hip: stone([[-8, -4], [8, -4], [8, 2], [4, 5], [-4, 5], [-8, 2]], 3),
        ball: stone([[-7, -1], [-5, -6], [1, -8], [6, -5], [7, 0], [5, 5], [-2, 6], [-6, 4]], 4, { moss: 0.6 }),
        arm: stone([[-4, 0], [3, 0], [4, 4], [3, 10], [-3, 10], [-4, 5]], 2),
        fore: stone([[-4, -2], [3, -2], [6, 3], [6, 8], [4, 11], [-5, 11], [-7, 7], [-5, 1]], 4),
        fist: stone([[-5, -2], [4, -2], [6, 1], [6, 6], [4, 8], [-4, 8], [-6, 5], [-6, 1]], 3),
        thigh: stone([[-4, -2], [4, -2], [5, 3], [4, 7], [-4, 7], [-5, 3]], 2),
        foot: stone([[-5, -7], [4, -7], [6, -3], [7, 0], [-7, 0], [-6, -3]], 3),
        footS: stone([[-5, -7], [4, -7], [6, -3], [9, -2], [9, 0], [-6, 0], [-6, -3]], 3),
        head: stone([[-5, -6], [-2, -8], [3, -8], [5, -6], [6, -1], [5, 4], [3, 6], [-3, 6], [-5, 4], [-6, -1]], 4),
        headS: stone([[-6, -4], [-3, -8], [2, -8], [5, -6], [7, -1], [6, 2], [7, 4], [4, 6], [-3, 5], [-6, 2]], 4)
    };
    const spike = stone([[-3, 3], [-2, -6], [1, -12], [3, -5], [3, 3]], 2), column = stone([[-3, 4], [-3, -9], [-1, -11], [2, -11], [3, -9], [3, 4]], 1);
    const soft = (p) => stone(p, 1, { soft: true });
    const TP = {
        H: 17, sx: 13, sy: 15, a1: 11, a2: 11, hd: -20, hs: [10, -16], S: 11, lx: 6, fx: 7, top: 20, flesh: true,
        torso: soft([[-9, 3], [9, 3], [12, -2], [12, -8], [14, -14], [10, -20], [-10, -20], [-14, -14], [-12, -8], [-12, -2]]),
        trunk: soft([[-8, 3], [5, 3], [10, -1], [11, -7], [9, -14], [8, -19], [1, -22], [-7, -20], [-11, -13], [-10, -5]]),
        hip: soft([[-9, -4], [9, -4], [9, 2], [6, 5], [-6, 5], [-9, 2]]),
        ball: soft([[-5, 0], [-4, -5], [0, -6], [4, -5], [5, 0], [4, 4], [-3, 4]]),
        arm: soft([[-4, -1], [3, -1], [4, 4], [3, 12], [-3, 12], [-4, 5]]),
        fore: soft([[-3, -2], [3, -2], [5, 4], [4, 12], [-4, 12], [-5, 4]]),
        fist: soft([[-4, -1], [3, -1], [5, 2], [4, 6], [-3, 6], [-5, 3]]),
        thigh: soft([[-5, -3], [5, -3], [5, 4], [4, 11], [-4, 11], [-5, 4]]),
        foot: soft([[-4, -8], [3, -8], [4, -3], [6, 0], [-6, 0], [-5, -3]]),
        footS: soft([[-4, -8], [3, -8], [4, -3], [8, -2], [9, 0], [-5, 0], [-5, -3]])
    };
    const OP = Object.assign({}, TP, {   // ogro: barriga grande, pernas curtas
        H: 15, sx: 14, hd: -21, hs: [8, -18],
        torso: soft([[-9, 4], [9, 4], [14, -1], [15, -7], [13, -14], [9, -20], [-9, -20], [-13, -14], [-15, -7], [-14, -1]]),
        trunk: soft([[-8, 4], [7, 4], [14, -1], [15, -7], [11, -14], [7, -20], [-1, -22], [-8, -19], [-11, -12], [-10, -4]])
    });

    /* ---------- textura e enfeite de cada golem ---------- */
    const seam = (hotAt) => (c, v, lx, ly, edge, S, C) => (edge ? C.G[C.hot > 1 || h1(rnd(lx / 3) * 3 + rnd(ly / 3) * 7 + S.id) > hotAt ? 2 : 1] : null);
    const GV = {
        '': {},
        sand: { tex: (c, v, lx, ly, e, S, C, rim) => { const k = ((rnd(ly + S.id) % 5) + 5) % 5; return rim ? null : k === 0 ? C.R[1] : k === 3 && h1(rnd(lx / 2) + S.id) > 0.5 ? C.R[5] : null; }, noMoss: 1 },
        arcane: { noMoss: 1, gap: 2, rune: 1 },
        lava: { noMoss: 1, tex: seam(0.55), flame: 1 },
        basalt: { noMoss: 1, tex: (c, v, lx, ly, e, S, C) => (e && h1(rnd(lx / 4) * 5 + rnd(ly / 4) * 3 + S.id) > 0.72 ? C.G[1] : null), cols: 1 },
        obsidian: { noMoss: 1, tex: (c, v, lx, ly, e, S, C) => (e ? (v > 2.6 ? C.shine : C.G[0]) : null), spikes: 1 },
        jade: { noMoss: 1, carved: 1, mask: 1 },
        solar: { noMoss: 1, carved: 1, disc: 1 }
    };
    const glyph = (B, x, y, k, c) => { x = rnd(x); y = rnd(y); [[[0, -2], [0, -1], [0, 0], [0, 1], [-1, -1], [1, 0]], [[-1, -1], [0, -2], [1, -1], [0, 0], [0, 1]], [[-1, -2], [-1, -1], [0, 0], [1, 1], [1, -1]]][k % 3].forEach((q) => B.set(x + q[0], y + q[1], c)); };
    function gem(B, x, y, r, C) { x = rnd(x); y = rnd(y); for (let j = -r - 1; j <= r + 1; j++) for (let i = -r; i <= r; i++) { const d = Math.abs(i) / (r + 0.3) + Math.abs(j) / (r + 1.2); if (d <= 1) B.set(x + i, y + j, d > 0.75 ? C.G[1] : i + j < 0 ? C.G[3] : C.G[2]); } B.set(x, y - 1, '#ffffff'); }
    const flame = (B, x, y, h, k, G) => { for (let i = 0; i < h; i++) { const w = max(1, rnd((1 - i / h) * 4)), dx = rnd(sin(k * PI / 2 + i * 0.7) * (i / h) * 1.6); B.rect(rnd(x - w / 2 + dx), rnd(y - i), w, 1, i < h * 0.35 ? '#ffe9a0' : i < h * 0.7 ? G[2] : G[1]); } };

    /* ---------- cabeças de troll e ogro ---------- */
    const T_F = M(`
|.....hh.h......|
|...hhhHhhhh....|
|..hhcCCCCchh...|
|c..cCCCCCCc..c.|
|cc.bbbbbbbb.cc.|
|.cCbYecceYbCc..|
|..cCCCnnCCCc...|
|...cCcnNnCc....|
|...ccnnNncc....|
|...wcCnncCw....|
|...wrrrrrrw....|
|...cwCCCCwc....|
|....ccCCcc.....|`), T_B = M(`
|.....hh.h......|
|...hhhHhhhh....|
|..hhHhhHhHhh...|
|c.hhhHhhhhhh.c.|
|cchHhhhHhhHhcc.|
|.chhhHhhhhhhc..|
|..hhHhhHhHhh...|
|..chhhhhhhhc...|
|...chhHhhhc....|
|....chhhhc.....|
|.....ccccc.....|`), T_S = M(`
|....hh.h.......|
|..hhhHhhh......|
|.hhhHhcCCCc....|
|.hhhcCCCCCCc...|
|hhhccCCCCbbbb..|
|.hccccCCCbYec..|
|.hccCCcCCCCCnn.|
|..hccCCCCCcnnNn|
|..hcCCCCCCwcnNn|
|...cCCCrrrw..n.|
|...ccCCCCwc....|
|....cCCCCCc....|
|.....cccc......|`), O_F = M(`
|......HH.......|
|......hh.......|
|....cCCCCc.....|
|...cCCCCCCc....|
|.c.cCCCCCCc.c..|
|ccccbbCCbbcccc.|
|.cCcYebbeYcCc..|
|...cCCnnCCc....|
|..cCCnnnnCCc...|
|..cCrrrrrrCc...|
|..ccwCCCCwcc...|
|...ccCCCCcc....|`), O_B = M(`
|......HH.......|
|......hh.......|
|....cCCCCc.....|
|...cCCCCCCc....|
|.c.cCCCCCCc.c..|
|ccccCCCCCCcccc.|
|.cCcCCCCCCcCc..|
|...cCcCCcCc....|
|..cCCCccCCCc...|
|..ccCCCCCCcc...|
|...cccccccc....|`), O_S = M(`
|....HH.........|
|....hh.........|
|...cCCCCc......|
|..cCCCCCCc.....|
|..cCCCCCCCc....|
|..ccccCCbbbc...|
|..cCccCCbYec...|
|..cCCCCCCCCnn..|
|..cCCCCCCCcnnn.|
|..cCCCCrrrrrc..|
|...cCCCCCwCCc..|
|...ccCCCCCcc...|`);
    const CROWN = M(`
|Y..Y..Y..Y|
|yY.yY.yY.y|
|yyyyRyyyyy|`);

    /* ---------- movimento ---------- */
    const DUTY = 0.66;
    function gait(ph, S) { ph = ((ph % 1) + 1) % 1; if (ph < DUTY) return [S / 2 - S * ph / DUTY, 0]; const u = (ph - DUTY) / (1 - DUTY); return [-S / 2 + S * ease(u), 3 * sin(PI * u)]; }
    // golpe: ergue os punhos (ou o porrete) e desaba com o corpo. [corpo x, corpo y, inclinação, braço, antebraço, impacto]
    const KEY = [[0, [0, 0, 0, 0, 0, 0]], [1.5, [-1, 0, -3, 0.4, 0.65, 0]], [3, [-2, -1, -6, 1, 1, 0]], [4, [-1, -1.5, -3, 0.95, 0.9, 0]], [5, [3, 0, 7, 0.36, 0.5, 0]], [6, [5, 3, 13, 0, 0, 1]], [7, [5, 2.6, 12, 0, 0, 2]], [8, [3, 2, 8, 0, 0, 3]], [10, [0, 0, 0, 0, 0, 0]]];
    function strike(a) { if (!a) return KEY[0][1]; for (let i = 1; i < KEY.length; i++) if (a <= KEY[i][0]) { const p = KEY[i - 1], q = KEY[i], u = (a - p[0]) / (q[0] - p[0]); return p[1].map((v, j) => (j === 5 ? (a === q[0] ? q[1][5] : 0) : v + (q[1][j] - v) * u)); } return KEY[0][1]; }
    function debris(B, x, y, n, C, w) { for (let i = 0; i < 9; i++) { if (n === 3 && i % 2) continue; const d = (h1(i * 3.3) - 0.5) * 2, px = x + d * w * (0.6 + n * 0.2), py = y - h1(i * 7.7) * (2 + n * 3), s = i % 3 === 0 && n < 3 ? 2 : 1; B.rect(rnd(px), rnd(py), s, s, C.D[2 + (i % 3)]); } }

    /* ---------- o corpo ---------- */
    function body(K) {
        return function (B, P0, st) {
            const set = PX.Buf.prototype.set; B.set = (x, y, c) => set.call(B, Math.floor(x) + OX, Math.floor(y) + OY, c);
            const Q = K.P, V = K.V(st.v), walk = st.w >= 0, a = st.act | 0, t = walk ? st.w / NW : 0, idle = !walk && !a, puff = idle ? [0, 0, 1, 1][(st.fl | 0) % 4] : 0, back = st.view === 'back';
            const R1 = PX.ramp(st.c1), C = { R: ramp6(st.c1), G: PX.ramp(V.glow || st.c2), M: PX.ramp('#6f8a3e'), hot: a >= 3 && a <= 7 ? 2 : 1, shine: PX.mix(R1[3], '#ffffff', 0.45) }; C.D = Q.flesh ? ramp6('#8a7a64') : C.R;
            if (V.tex) C.tex = (c, v, lx, ly, e, S, rim) => V.tex(c, v, lx, ly, e, S, C, rim);
            const F = Object.assign({}, C, { R: ramp6(PX.mix(R1[1], R1[0], 0.15)), far: true }); if (V.tex) F.tex = (c, v, lx, ly, e, S, rim) => V.tex(c, v, lx, ly, e, S, F, rim); if (V.noMoss || Q.flesh) { C.far = true; }
            const k = strike(a), S = st.run ? Q.S * 1.35 : Q.S, bob = walk ? -0.9 * cos(4 * PI * (t - 0.33)) : 0, c = walk ? cos(2 * PI * t) : 0, gp = V.gap ? 1 + (idle ? puff : 0) : 0;
            const X = { B, C, F, V, st, a, k, t, walk, back, H: Q.H, open: a >= 3 && a <= 7, fl: st.fl | 0 };
            if (st.view === 'side') side(); else face();
            delete B.set;

            function face() {
                const sg = back ? -1 : 1, sw = walk ? sin(2 * PI * (t - 0.08)) * -1.4 : 0, dy = bob + k[1] + k[0] * 0.4 * sg, y0 = dy - puff, lean = max(0, k[2]) * 0.3 * (back ? 0.4 : 1), ty = -Q.H + y0 + lean * 0.5;
                const leg = (g, m) => { const d = g[0] * 0.3 * sg, D = m > 0 && !back ? F : C; put(B, Q.thigh, m * Q.lx + sw * 0.6, -Q.H + 2 + dy * 0.5 - g[1] * 0.6 + d * 0.4, 0, D, m > 0); const f = put(B, Q.foot, m * Q.fx, d - g[1] * 0.8, 0, D, m > 0); if (Q.flesh && !back) [-3, 0, 3].forEach((q) => { const p = f([q, -1]); B.set(p[0], p[1], '#e8dcc0'); }); };
                const arm = (m, part) => {
                    const only = K.club && m > 0 && a, hold = K.club && m > 0, sw2 = c * m * 2 * sg, A = k[5] ? [0, 50, 46, 34][k[5]] : K.club && m < 0 ? mix(16, 40, k[3]) : mix(hold ? 20 : 16, 142, k[3]), E = k[5] ? [0, -24, -20, -10][k[5]] : K.club && m < 0 ? mix(-2, 20, k[4]) : mix(-4, 178, k[4]);
                    const sx = m * Q.sx + sw, sy = -Q.H - Q.sy + y0 + lean, d = k[5] ? 5 * (back ? 0.2 : 1) : 0, A1 = Q.a1 + gp, A2 = Q.a2 + gp, ax = sx + m * sin(A * DEG) * A1, ay = sy + cos(A * DEG) * A1 + sw2 * 0.4, wx = ax + m * sin(E * DEG) * A2, wy = min(ay + cos(E * DEG) * A2 + sw2 * 0.5 + d, -8 + max(0, sw2 * 0.5)), D = m > 0 && !back ? F : C;
                    put(B, Q.arm, sx, sy, -m * A * DEG, D, m > 0); if (hold && back) K.club(X, wx, wy + 3, back ? 1 : 0, k, m); put(B, Q.fore, ax, ay + d * 0.3, -m * E * DEG, D, m > 0); if (V.band) V.band(X, ax, ay, -m * E * DEG);
                    if (hold && !back) K.club(X, wx, wy + 3, 0, k, m); put(B, Q.fist, wx, wy, -m * E * DEG, D, m > 0); if (V.rune) glyph(B, (ax + wx) / 2, (ay + wy) / 2, m + 1, C.G[X.open ? 3 : 2]);
                    put(B, Q.ball, sx, sy - 1 - k[3] - gp, 0, D, m > 0); if (V.spikes) put(B, spike, sx + m * 2, sy - 5, m * 0.5, D, m > 0); if (V.flame) flame(B, sx, sy - 7, 5, X.fl + m, C.G);
                };
                const g1 = walk ? gait(t, S) : [0, 0], g2 = walk ? gait(t + 0.5, S) : [0, 0], hx = sw * 1.4, hy = -Q.H + Q.hd + y0 + lean * 2 - (V.gap ? 2 : 0);
                const head = () => K.head(X, hx, hy, back ? 'back' : 'front');
                if (V.behind && !back) V.behind(X, sw, ty, hx, hy);
                if (back) { head(); arm(-1); arm(1); }
                leg(g1, -1); leg(g2, 1); if (!V.gap) put(B, Q.hip, sw * 0.7, -Q.H + 1 + dy * 0.8, 0, C); if (K.loin) K.loin(X, sw * 0.7, -Q.H + 1 + dy * 0.8, 'front');
                put(B, Q.torso, sw, ty, 0, C); K.chest(X, sw, ty, back ? 'back' : 'front');
                if (V.behind && back) V.behind(X, sw, ty, hx, hy);
                if (!back) { if (k[5]) { head(); arm(-1); arm(1); } else { arm(-1); arm(1); head(); } if (k[5]) debris(B, 0, 0, k[5], C, 24); }
            }
            function side() {
                const g1 = walk ? gait(t, S) : [-2, 0], g2 = walk ? gait(t + 0.5, S) : [4, 0], x = k[0] + (walk ? 1 : 0), y0 = bob + k[1] - puff, th = ((walk ? 5 : 3) + (Q.flesh ? 5 : 0) + k[2]) * DEG, up = (px, py) => [x + px * cos(th) - py * sin(th), -Q.H + y0 + px * sin(th) + py * cos(th)];
                const leg = (g, dx, D) => { put(B, Q.thigh, dx * 0.6 + g[0] * 0.45 + x * 0.3, -Q.H + 2 + bob * 0.5 + k[1] * 0.4 - g[1] * 0.7, -g[0] * 0.03, D); const f = put(B, Q.footS, dx + g[0], -g[1], 0, D); if (Q.flesh) [4, 7].forEach((q) => { const p = f([q, -1]); B.set(p[0], p[1], '#e8dcc0'); }); };
                const arm = (sx, sy, swg, D, club) => {
                    const j = up(sx, sy), wk = K.club && !club, A = a ? (wk ? mix(-6, 30, k[3]) : mix(k[5] ? 32 : -4, 155, k[3])) : (club ? 6 : -6) + swg, E = a ? (wk ? mix(20, 50, k[4]) : mix(k[5] ? 18 : 10, 205, k[4])) : (club ? 40 : 14) + swg * 1.2, ax = j[0] + sin(A * DEG) * (Q.a1 + gp), ay = j[1] + cos(A * DEG) * (Q.a1 + gp), wx = ax + sin(E * DEG) * (Q.a2 + gp), wy = min(-8, ay + cos(E * DEG) * (Q.a2 + gp));
                    put(B, Q.arm, j[0], j[1], -A * DEG, D); put(B, Q.fore, ax, ay, -E * DEG, D); if (V.band) V.band(X, ax, ay, -E * DEG); if (club) K.club(X, wx + 1, wy + 2, 2, k, 1); put(B, Q.fist, wx, wy, -E * DEG, D); if (V.rune && D === C) glyph(B, (ax + wx) / 2, (ay + wy) / 2, 1, C.G[X.open ? 3 : 2]); return j;
                };
                const s1 = c * 16, h = up(Q.hs[0], Q.hs[1]), hx = h[0] + max(0, k[2]) * 0.1, hy = h[1] + max(0, k[2]) * 0.15;
                if (V.behind) V.behind(X, x, -Q.H + y0, hx, hy, th, up);
                arm(3, -Q.sy + 1, s1, F); if (!Q.flesh) put(B, Q.ball, ...up(3, -Q.sy - 1), 0, F); leg(g2, 2, F);
                leg(g1, -1, C); if (!V.gap) put(B, Q.hip, x * 0.6, -Q.H + 1 + bob * 0.8 + k[1] * 0.7, 0, C); if (K.loin) K.loin(X, x * 0.6, -Q.H + 1 + bob * 0.8 + k[1] * 0.7, 'side'); put(B, Q.trunk, x, -Q.H + y0, th, C); K.chest(X, x, -Q.H + y0, 'side', up);
                if (V.shell) V.shell(X, up, th);
                K.head(X, hx, hy - (V.gap ? 2 : 0), 'side');
                const j = arm(-2, -Q.sy + 1, -s1, C, !!K.club); put(B, Q.ball, j[0], j[1] - 1 - gp, 0, C); if (V.spikes) put(B, spike, j[0] - 2, j[1] - 5, -0.5, C); if (V.flame) flame(B, j[0], j[1] - 7, 5, X.fl, C.G);
                if (k[5]) debris(B, K.club ? 26 : 19, 0, k[5], C, 12);
            }
        };
    }

    /* ---------- GOLEM ---------- */
    const eyes = (B, l, y, C) => l.forEach((x) => { B.rect(x - 1, y - 1, 4, 3, C.R[0]); B.rect(x, y, 2, 1, C.G[2]); B.set(x, y, C.G[3]); });
    const G_MASK = M(`
|.yYyyyyYy.|
|yyyyRRyyyy|
|yoooyyoooy|
|yoGGyyGGoy|
|.yyyyyyyy.|
|.yoooooyy.|
|..yyyyyy..|`), G_MASKS = M(`
|.yYyyyY|
|yyyyyyR|
|.yyoooy|
|.yyoGGy|
|.yyyyyyY|
|..yooooy|
|..yyyyy|`);
    // disco do sol e cocar, atrás da cabeça
    function sunDisc(X, x, y) { const { B, C } = X, G = GOLD, r = 11; for (let i = 0; i < 12; i++) { const q = i / 12 * PI * 2 + (X.fl % 2 ? 0.1 : 0); if (X.st.view === 'side' && cos(q) > 0.45) continue; const l = i & 1 ? 14 : 16; B.line(x + cos(q) * r, y + sin(q) * r, x + cos(q) * l, y + sin(q) * l, i & 1 ? G[2] : G[3]); } B.disc(x, y, r, r, G[1]); B.disc(x, y, r - 1, r - 1, G[2]); B.disc(x, y, r - 4, r - 4, C.G[2]); }
    function plume(X, x, y, w) { const { B } = X; [-2, -1, 0, 1, 2].forEach((i) => { const c = PX.ramp(['#c8402a', '#2a8ac8', '#e0a83a', '#2a8ac8', '#c8402a'][i + 2]), l = 11 - Math.abs(i) * 2, tx = x + i * w, ty = y - l; B.line(x + i * w * 0.4, y, tx, ty, c[1]); B.line(x + i * w * 0.4 + 1, y, tx + 1, ty, c[2]); B.rect(rnd(tx), rnd(ty) - 1, 2, 2, c[3]); }); }
    GV.jade.behind = (X, sx, ty, hx, hy) => plume(X, rnd(hx) - (X.st.view === 'side' ? 3 : 0), rnd(hy) - 5, X.st.view === 'side' ? 2 : 4);
    GV.solar.behind = (X, sx, ty, hx, hy) => sunDisc(X, rnd(hx) - (X.st.view === 'side' ? 4 : 0), rnd(hy) - 1);
    GV.jade.band = GV.solar.band = (X, x, y, r) => { const f = (q, s) => [x + q * cos(r) - s * sin(r), y + q * sin(r) + s * cos(r)]; [2, 3].forEach((s) => { const p = f(-5, s + 3), q = f(5, s + 3); X.B.line(p[0], p[1], q[0], q[1], GOLD[s]); }); };
    GV.arcane.behind = (X, sx, ty, hx, hy) => { const s = X.st.view === 'side'; [[-13, -4], [13, -1], [0, -14]].forEach((q, i) => { const w = sin((X.fl + i * 1.3) * PI / 2) * 1.2; gem(X.B, hx + q[0] - (s ? 3 : 0), hy + q[1] + w, 1, X.C); }); };
    const back3 = (P, L) => ({ shell: (X, up, th) => L.forEach((q) => put(X.B, P, ...up(q[0] - 6, q[1]), th + q[2] - 0.5, X.C)), behind: (X, sx, ty, hx, hy, th, up) => { if (up) return; L.forEach((q, i) => put(X.B, P, sx + [-9, 0, 9][i], ty - 19 - (i === 1 ? 2 : 0), [-0.3, 0, 0.3][i], X.back ? X.C : X.F)); } });
    Object.assign(GV.basalt, back3(column, [[-4, -10, -0.5], [-2, -16, -0.25], [2, -20, 0]])); Object.assign(GV.obsidian, back3(spike, [[-4, -8, -0.7], [-3, -14, -0.4], [2, -19, -0.1]]));
    const golem = {
        P: GP, V: (v) => GV[v || ''] || GV[''],
        head(X, x, y, view) {
            const { B, C, V } = X; if (V.flame) flame(B, x, y - 6, 9, X.fl, C.G);
            const o = put(B, view === 'side' ? GP.headS : GP.head, x, y, 0, C)([0, 0]).map(rnd); if (V.carved) { B.rect(o[0] - 6, o[1] - 7, view === 'side' ? 11 : 12, 2, GOLD[2]); B.rect(o[0] - 6, o[1] - 7, view === 'side' ? 11 : 12, 1, GOLD[3]); }
            if (view === 'back') return; const P = { y: GOLD[2], Y: GOLD[3], o: '#1c1220', G: C.G[3], R: '#c8402a' };
            if (V.mask) { B.map(view === 'side' ? G_MASKS : G_MASK, view === 'side' ? o[0] : o[0] - 5, o[1] - 4, P); return; }
            if (view === 'side') { B.rect(o[0] + 1, o[1] - 4, 6, 1, C.R[5]); eyes(B, [o[0] + 3], o[1] - 2, C); B.rect(o[0] + 3, o[1] + 3, 4, X.open ? 2 : 1, C.R[0]); }
            else { B.rect(o[0] - 5, o[1] - 4, 10, 1, C.R[5]); eyes(B, [o[0] - 4, o[0] + 2], o[1] - 2, C); B.rect(o[0] - 3, o[1] + 3, 6, X.open ? 2 : 1, C.R[0]); }
        },
        chest(X, x, y, view, up) {
            const { B, C, V } = X; x = rnd(x); y = rnd(y);
            if (view === 'back') { if (V.rune) [0, 1, 2].forEach((i) => glyph(B, x, y - 4 - i * 6, i, C.G[2])); return; }
            if (view === 'side') { const p = up(7, -10); if (V.carved) { const a = up(-9, -4), b = up(8, -4); B.line(a[0], a[1], b[0], b[1], GOLD[2]); B.line(a[0], a[1] + 1, b[0], b[1] + 1, GOLD[1]); } if (V.rune) glyph(B, ...up(-3, -9), 0, C.G[2]); B.disc(p[0], p[1], 2.4, 3, C.R[0]); gem(B, p[0], p[1], 1, C); return; }
            if (V.carved) { B.rect(x - 9, y - 4, 18, 1, GOLD[3]); B.rect(x - 9, y - 3, 18, 1, GOLD[1]); [-10, 9].forEach((q) => B.line(x + q, y - 18, x + (q < 0 ? -3 : 2), y - 13, GOLD[2])); }
            if (V.rune) { glyph(B, x - 8, y - 11, 0, C.G[2]); glyph(B, x + 8, y - 11, 1, C.G[2]); }
            B.disc(x + 0.5, y - 9.5, 4.4, 4.8, C.R[1]); B.disc(x + 0.5, y - 9.5, 3.6, 4, C.R[0]); gem(B, x, y - 10, X.C.hot > 1 ? 3 : 2, C);
        }
    };

    /* ---------- TROLL E OGRO ---------- */
    const TV = {
        troll: { '': { hair: '#3a4a26' }, elder: { hair: '#c8c4b0', moss: 1, beard: 1 }, king: { hair: '#4a3a5a', crown: 1, cape: '#7a1f2a' } },
        ogre: { '': { hair: '#4a2a1a' }, storm: { hair: '#e8f4ff', bolt: 1 } }
    };
    const wood = PX.ramp('#7a5230'), hide = PX.ramp('#8a6238');
    Object.values(TV).forEach((g) => Object.values(g).forEach((V) => { if (V.cape) V.behind = (X, sx, ty, hx, hy, th, up) => { const R = PX.ramp(V.cape), s = !!up, x0 = s ? rnd(sx) - 13 : rnd(sx) - 11, w = s ? 9 : 22, y0 = rnd(ty) - 17, w2 = X.walk ? sin(X.t * 2 * PI) : 0; for (let j = 0; j < min(30, -y0 - 1); j++) { const g2 = j / 30 * (s ? 4 : 2), xx = rnd(x0 - g2 + (s ? -w2 * j / 14 : 0)); for (let i = 0; i < w + g2; i++) X.B.set(xx + i, y0 + j, j > 26 ? GOLD[2] : i === 0 ? R[3] : i % 5 === 3 ? R[1] : R[2]); } }; }));
    function club(X, x, y, view, k, m) {   // porrete com pregos: em repouso apoiado para cima; no golpe sobe por trás e desce até o chão
        const { B, st } = X, side = view === 2, q = X.a ? (k[5] ? (side ? 100 : 112) : side ? mix(70, -60, k[3]) : mix(120, 10, k[3])) : side ? 18 : 12, r = q * DEG, d = side ? 1 : m, ux = sin(r) * d, uy = -cos(r), at = (l, w) => [x + ux * l - uy * w, y + uy * l + ux * w];
        const L = 21; for (let l = -4; l <= L; l += 0.5) { const w = l < 5 ? 1 : 1 + min(2.6, (l - 5) * 0.24); for (let i = -w; i <= w; i += 0.5) { const p = at(l, i), n = i * d * (uy < 0 ? 1 : -1); B.set(rnd(p[0]), min(0, rnd(p[1])), l > L - 1 ? wood[1] : n < -w * 0.35 ? wood[3] : n > w * 0.5 ? wood[1] : wood[2]); } }
        [[11, -3], [14, 3.4], [18, -3.8], [19, 3.8], [15, 0]].forEach((s) => { const p = at(s[0], s[1]); B.set(rnd(p[0]), min(0, rnd(p[1])), X.V.bolt ? '#7fe3ff' : '#d8dce0'); });
    }
    const flesh = (kind, P, F0, B0, S0) => ({
        P, club, V: (v) => TV[kind][v || ''] || TV[kind][''],
        head(X, x, y, view) {
            const { B, C, V, st } = X, H = PX.ramp(V.hair), R = PX.ramp(st.c1), Pl = { C: R[2], c: R[1], b: R[0], h: H[1], H: H[2], n: R[1], N: R[3], Y: '#ffd23a', e: '#1a1424', w: '#f3eee2', r: '#5a1018', y: GOLD[2], R: '#c8402a' }, X0 = rnd(x) - 7, Y0 = rnd(y) - 8, mp = view === 'side' ? S0 : view === 'back' ? B0 : F0;
            B.map(mp, X0, Y0, Pl); if (view !== 'back' && X.open) { const r = mp.findIndex((l) => l.includes('r')); B.rect(X0 + mp[r].indexOf('r'), Y0 + r, mp[r].lastIndexOf('r') - mp[r].indexOf('r') + 1, 2, '#5a1018'); }
            if (V.crown) B.map(CROWN, X0 + (view === 'side' ? 1 : 2), Y0 - 2, { Y: GOLD[3], y: GOLD[2], R: '#c8402a' });
            if (V.beard && view !== 'back') for (let i = 0; i < 7; i++) B.line(X0 + (view === 'side' ? 5 : 4) + i, Y0 + 12, X0 + (view === 'side' ? 5 : 4) + i, Y0 + 15 + (i % 3) + (i === 3 ? 1 : 0), i & 1 ? H[1] : H[2]);
        },
        chest(X, x, y, view, up) {
            const { B, C, V, st } = X, R = PX.ramp(st.c1), L = PX.ramp(PX.mix(st.c1, '#f0e0b0', 0.4)); x = rnd(x); y = rnd(y);
            if (view === 'front') { const w = kind === 'ogre' ? 8 : 6; B.disc(x, y - 5, w, 6, L[2]); B.disc(x - 1, y - 6, w - 2.5, 3.6, L[3]); B.set(x, y - 2, R[1]); B.line(x - 7, y - 13, x - 1, y - 12, R[1]); B.line(x + 1, y - 12, x + 7, y - 13, R[1]); B.line(x - 11, y - 17, x + 9, y + 1, hide[1]); B.line(x - 11, y - 18, x + 9, y, hide[2]); }
            else if (view === 'back') { B.line(x, y - 17, x, y - 3, R[1]); [-5, 4].forEach((q) => { B.set(x + q, y - 10, R[1]); B.set(x + q + 1, y - 6, R[3]); }); B.line(x + 11, y - 17, x - 9, y + 1, hide[2]); }
            else { const p = up(kind === 'ogre' ? 9 : 6, -5); B.disc(p[0], p[1], kind === 'ogre' ? 5 : 3.5, 5, L[2]); B.disc(p[0] + 1, p[1] - 1.5, 2.6, 2.6, L[3]); const q = up(-7, -17), r = up(7, 1); B.line(q[0], q[1], r[0], r[1], hide[1]); B.line(q[0], q[1] - 1, r[0], r[1] - 1, hide[2]); }
            if (V.moss) for (let i = 0; i < 12; i++) { const q = up ? up(-10 + i, -20 + Math.abs(i - 8) * 0.7) : [x - 11 + i * 2, y - 18 + (i % 3)]; B.set(rnd(q[0]), rnd(q[1]), i & 1 ? '#6f8a3e' : '#8fa852'); }
            if (V.bolt && view !== 'back') { const q = up ? up(0, -14) : [x + 6, y - 15]; [[0, 0], [1, 1], [0, 2], [1, 3], [2, 4], [1, 5], [2, 6]].forEach((s) => B.set(rnd(q[0]) + s[0], rnd(q[1]) + s[1], '#bff4ff')); }
        },
        loin(X, x, y, view) { const { B } = X, w = view === 'side' ? 8 : 10, sw = X.walk ? sin(X.t * 2 * PI) : 0; x = rnd(x); y = rnd(y); for (let j = 0; j < 10; j++) for (let i = -w; i < w; i++) { if (j > 6 && (i + 40) % 4 >= 11 - j) continue; B.set(x + i + (view === 'side' ? rnd(-sw * j / 7) : 0), y + j - 1, j < 2 ? hide[0] : i < -w + 2 ? hide[3] : (i * 3 + j * 5) % 11 === 0 ? hide[1] : hide[2]); } B.rect(x - 2, y - 2, 4, 3, '#e8dcc0'); }
    });
    // o arquivo do corpo macio usa a tanga por cima das coxas
    const cell = (K, w) => ({ cw: 124, ch: 92, fx: OX, fy: OY + 1, w, shw: 38, dead: 42, flick: [2.2, 4], cyc: { walk: K.P.S / DUTY, run: K.P.S * 1.35 / DUTY }, draw: body(K) });
    PX.Mob.SP.golem = cell(golem, 66); PX.Mob.SP.troll = cell(flesh('troll', TP, T_F, T_B, T_S), 62); PX.Mob.SP.ogre = cell(flesh('ogre', OP, O_F, O_B, O_S), 66);
})(typeof window !== 'undefined' ? window : globalThis);
