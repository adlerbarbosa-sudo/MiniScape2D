/* ============================================================
   MiniScape 2D - PIXEL ART: COLOSSO DE PEDRA (chefe de mundo)
   Um gigante de pedregulhos com musgo nos ombros, lajes nas costas e um núcleo em brasa no peito.
   Cada pedaço é uma pedra lascada (contorno + facetas) presa a uma junta: gira e anda inteira, a textura vai junto.
   A luz é recalculada depois do giro (vem de cima e da esquerda, como nos outros bichos).
   1 pixel do desenho = 2 unidades do mundo, igual ao jogador: grande de verdade, sem esticar.
   Coordenadas: x = 0 no meio, y = 0 no chão, para cima é negativo. Perfil olha para a DIREITA.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Mob) return;
    const NW = PX.Mob.NW, PI = Math.PI, sin = Math.sin, cos = Math.cos, rnd = Math.round, DEG = PI / 180, OX = 84, OY = 112;
    const h1 = (n) => { const v = sin(n * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };

    /* ---------- pedra lascada ---------- */
    function inside(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
    let seed = 0;
    function stone(pts, k, o) {   // k = quantas facetas; o: { moss: 0..1, cr: rachaduras acesas [[x, y], ...] }
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, f = []; seed += 17;
        for (let i = 0, n = 0; f.length < k && n < 400; n++) { const x = x0 + h1(seed + n * 2.3) * rx * 2, y = y0 + h1(seed + n * 3.7 + 9) * ry * 2; if (!inside(pts, x, y) || f.some((q) => Math.hypot(q[0] - x, q[1] - y) < Math.sqrt(rx * ry * 2.2 / k))) continue; f.push([x, y, (x - cx) / rx, (y - cy) / ry, (h1(seed + i++ * 5.1) - 0.5) * 0.45]); }
        return Object.assign({ pts, f, r: Math.max(...pts.map((p) => Math.hypot(p[0], p[1]))) + 1, id: seed, cx, cy, rx, ry }, o);
    }
    const RC = {}, ramp6 = (c) => RC[c] || (RC[c] = (() => { const r = PX.ramp(c); return [r[0], PX.mix(r[0], r[1], 0.65), r[1], PX.mix(r[1], r[2], 0.6), r[2], r[3], PX.mix(r[3], '#fff6dc', 0.4)]; })());
    // X, Y = junta; a = giro (rad); flip = espelha a peça (lado direito)
    function put(B, S, X, Y, a, C, flip) {
        const ca = cos(a), sa = sin(a), m = flip ? -1 : 1, r = S.r, R = C.R, on = new Set(), W = 512, L = []; X = rnd(X); Y = rnd(Y);
        const sh = S.f.map((q) => { const nx = q[2] * m, X1 = nx * ca - q[3] * sa, Y1 = nx * sa + q[3] * ca; return 3.35 - (X1 * 0.9 + Y1 * 1.75) + q[4] * 2.4; });
        for (let y = Math.floor(-r); y <= r; y++) for (let x = Math.floor(-r); x <= r; x++) {
            const u = (x + 0.5) * ca + (y + 0.5) * sa, lx = u * m, ly = -(x + 0.5) * sa + (y + 0.5) * ca; if (!inside(S.pts, lx, ly)) continue;
            let d1 = 1e9, d2 = 1e9, i1 = 0, i2 = 0; for (let i = 0; i < S.f.length; i++) { const q = S.f[i], d = Math.hypot(q[0] - lx, q[1] - ly); if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d2 = d; i2 = i; } }
            const edge = d2 - d1 < 0.95; let v = sh[i1]; if (S.soft) { const nx = (u - S.cx * m * ca) / S.rx, ny = (y + 0.5 - S.cy * ca) / S.ry; v = 3.4 - nx * 1.1 - ny * 1.7; } else if (edge) v += sh[i1] >= sh[i2] ? 0.9 : -1.1;   // quina da lasca: um lado pega luz, o outro cai na sombra
            on.add((y + 200) * W + x + 200); L.push([x, y, v, lx, ly, edge]);
        }
        const has = (x, y) => on.has((y + 200) * W + x + 200);
        for (const [x, y, v0, lx, ly, edge] of L) {
            let v = v0; const up = !has(x, y - 1), dn = !has(x, y + 1), rt = !has(x + 1, y), lf = !has(x - 1, y);
            if (dn) v = Math.min(v - 1.4, 1); else if (rt) v -= 1.3; else if (!has(x, y + 2)) v -= 0.6; if (up) v = Math.max(v + 1.2, 4); else if (lf) v += 0.7;
            let c = R[Math.max(0, Math.min(6, rnd(v)))];
            if (S.moss && !C.far) { let k = 0; while (k < 6 && has(x, y - k - 1)) k++; const deep = S.moss * (2.2 + 4.2 * h1(Math.floor(lx / 2) * 3.1 + S.id)); if (k < deep) c = C.M[k === 0 ? 3 : k + 1 >= deep ? 0 : h1(lx * 7 + ly * 3) > 0.6 ? 1 : 2]; }
            if (C.tex) c = C.tex(c, v, lx, ly, edge, S, up || dn || lf || rt) || c;   // textura da variação (pixelgolem.js)
            B.set(X + x, Y + y, c);
        }
        const at = (q) => { const x = q[0] * m; return [X + x * ca - q[1] * sa, Y + x * sa + q[1] * ca]; };
        if (S.cr) for (const c of S.cr) for (let i = 1; i < c.length; i++) { const p = at(c[i - 1]), q = at(c[i]); B.line(p[0], p[1] + 1, q[0], q[1] + 1, R[0]); B.line(p[0], p[1], q[0], q[1], C.far ? C.G[0] : C.G[C.hot > 1 || i === 1 ? 2 : 1]); }
        return at;
    }

    /* ---------- peças ---------- */
    const P = {
        torso: stone([[-14, 3], [14, 3], [20, -8], [29, -22], [31, -33], [22, -41], [9, -45], [-9, -45], [-22, -41], [-31, -33], [-29, -22], [-20, -8]], 17, { cr: [[[-6, -20], [-12, -17], [-15, -10]], [[6, -21], [13, -24], [19, -22]], [[2, -14], [4, -8], [2, -2]]] }),
        back: stone([[-14, 3], [14, 3], [20, -8], [29, -22], [31, -33], [22, -43], [9, -49], [-9, -49], [-22, -43], [-31, -33], [-29, -22], [-20, -8]], 17, { moss: 0.9, cr: [[[-3, -8], [2, -14], [-2, -21]], [[9, -14], [14, -20]]] }),
        trunk: stone([[-15, 3], [9, 3], [17, -6], [24, -20], [25, -32], [15, -42], [0, -47], [-15, -44], [-25, -33], [-26, -18], [-21, -6]], 16, { moss: 0.7, cr: [[[14, -20], [8, -14], [9, -6]], [[-6, -14], [-13, -18], [-15, -25]]] }),
        hip: stone([[-15, -7], [15, -7], [17, 1], [10, 8], [0, 11], [-10, 8], [-17, 1]], 7),
        ball: stone([[-13, -3], [-9, -12], [1, -15], [10, -10], [13, 0], [9, 9], [-2, 12], [-11, 7]], 8, { moss: 1 }),
        arm: stone([[-7, 0], [6, 0], [8, 8], [6, 19], [-5, 19], [-8, 10]], 5),
        fore: stone([[-7, -4], [6, -4], [11, 5], [11, 16], [7, 21], [-8, 21], [-12, 13], [-10, 3]], 8, { cr: [[[-4, 4], [-1, 8], [-4, 12], [0, 16]]] }),
        fist: stone([[-9, -3], [8, -3], [12, 3], [12, 11], [7, 14], [-7, 14], [-12, 10], [-12, 2]], 6),
        thigh: stone([[-8, -3], [8, -3], [10, 6], [8, 13], [-8, 13], [-10, 6]], 5),
        foot: stone([[-9, -13], [8, -13], [12, -6], [14, 0], [-14, 0], [-12, -6]], 7),
        footS: stone([[-9, -13], [7, -13], [11, -7], [17, -4], [17, 0], [-11, 0], [-11, -7]], 7),
        head: stone([[-9, -12], [-4, -15], [5, -15], [9, -12], [12, -4], [10, 4], [6, 9], [-6, 9], [-10, 4], [-12, -4]], 8),
        headS: stone([[-11, -9], [-5, -14], [5, -14], [10, -10], [12, -4], [11, 3], [13, 6], [9, 10], [-3, 9], [-11, 3]], 8),
        horn: stone([[3, 2], [-4, 1], [-10, -6], [-12, -16], [-9, -17], [-5, -9], [1, -5], [5, -3]], 4),
        slab: stone([[-6, 6], [-7, -14], [-3, -23], [2, -20], [6, -24], [7, -10], [6, 6]], 6, { moss: 0.5, cr: [[[-1, -14], [1, -9], [-1, -4]]] }),
        slab2: stone([[-5, 6], [-6, -10], [0, -17], [5, -13], [5, 6]], 4, { moss: 0.5 })
    };

    /* ---------- movimento ---------- */
    const ease = (u) => u * u * (3 - 2 * u), S0 = 15, DUTY = 0.66;
    function gait(ph, S) { ph = ((ph % 1) + 1) % 1; if (ph < DUTY) return [S / 2 - S * ph / DUTY, 0]; const u = (ph - DUTY) / (1 - DUTY); return [-S / 2 + S * ease(u), 5 * sin(PI * u)]; }
    // ataque: ergue os dois punhos acima da cabeça e desaba com o corpo todo. [corpo x, corpo y, inclinação, ângulo do braço, ângulo do antebraço, impacto]
    const KEY = [[0, [0, 0, 0, 0, 0, 0]], [1.5, [-2, -0.5, -3, 0.4, 0.68, 0]], [3, [-3, -2, -5, 1, 1, 0]], [4, [-1, -4, -3, 0.95, 0.9, 0]], [5, [5, 0, 7, 0.36, 0.55, 0]], [6, [7, 7, 13, 0, 0, 1]], [7, [7, 6, 12, 0, 0, 2]], [8, [5, 4, 8, 0, 0, 3]], [10, [0, 0, 0, 0, 0, 0]]];
    function strike(a) { if (!a) return KEY[0][1]; for (let i = 1; i < KEY.length; i++) if (a <= KEY[i][0]) { const p = KEY[i - 1], q = KEY[i], u = (a - p[0]) / (q[0] - p[0]); return p[1].map((v, j) => j === 5 ? (a === q[0] ? q[1][5] : 0) : v + (q[1][j] - v) * u); } return KEY[0][1]; }
    const mix = (a, b, k) => a + (b - a) * k;

    function debris(B, x, y, n, C, w) {   // lascas e poeira do impacto; n = 1, 2, 3 (cada vez mais alto e mais ralo)
        for (let i = 0; i < 16; i++) { const d = (h1(i * 3.3) - 0.5) * 2, k = h1(i * 7.7), px = x + d * w * (0.55 + n * 0.2), py = y - k * (4 + n * 5) * (1.1 - Math.abs(d) * 0.6), s = i % 4 === 0 && n < 3 ? 3 : i % 2 ? 2 : 1; if (n === 3 && i % 3 === 0) continue; B.rect(rnd(px), rnd(py), s, s, C.R[2 + (i % 4)]); if (s > 1) B.set(rnd(px), rnd(py), C.R[6]); }
        for (let i = -1; i <= 1; i += 2) for (let j = 0; j < 9; j++) B.set(rnd(x + i * (w * (0.45 + n * 0.12) + j)), y + (j % 3 === 0 ? 1 : 0), n < 3 ? C.G[j < 4 ? 3 : 1] : C.R[1]);
    }
    function eye(B, x, y, C, w) { x = rnd(x); y = rnd(y); B.rect(x - 1, y - 1, w + 2, 4, C.R[0]); B.rect(x, y, w, 2, C.G[2]); B.rect(x, y, w - 1, 1, C.G[3]); if (C.hot > 1) B.set(x, y, '#fffbe0'); }
    function core(B, x, y, C) {   // o coração: cava escura com um cristal em brasa
        x = rnd(x); y = rnd(y); B.disc(x + 0.5, y + 0.5, 8, 8, C.R[1]); B.disc(x + 0.5, y + 0.5, 7, 7, C.R[0]); const r = 4 + (C.hot > 1 ? 1 : 0);
        for (let j = -r - 1; j <= r + 1; j++) for (let i = -r; i <= r; i++) { const d = Math.abs(i) / r + Math.abs(j) / (r + 1); if (d <= 1.02) B.set(x + i, y + j, d > 0.8 ? C.G[1] : i + j < -1 ? C.G[3] : i < 1 ? C.G[2] : PX.mix(C.G[1], C.G[2], 0.5)); }
        B.rect(x - 1, y - 2, 1, 3, '#fffbe0');
    }

    function draw(B, P0, st) {
        const set = PX.Buf.prototype.set; B.set = (x, y, c) => set.call(B, Math.floor(x) + OX, Math.floor(y) + OY, c);
        const R1 = PX.ramp(st.c1), G = PX.ramp(st.c2), walk = st.w >= 0, a = st.act | 0, t = walk ? st.w / NW : 0, idle = !walk && !a, puff = idle ? [0, 1, 1, 0][(st.fl | 0) % 4] : 0;
        const C = { R: ramp6(st.c1), G, M: PX.ramp('#6f8a3e'), hot: a >= 3 && a <= 7 ? 2 : idle ? [1, 1, 2, 2][(st.fl | 0) % 4] : 1 }, F = Object.assign({}, C, { R: ramp6(PX.mix(R1[1], R1[0], 0.15)), far: true });
        const k = strike(a), S = st.run ? S0 * 1.35 : S0, bob = walk ? -1.4 * cos(4 * PI * (t - 0.08 - 0.25)) : 0, c = walk ? cos(2 * PI * t) : 0;
        if (st.view === 'side') side(); else face(st.view === 'back');
        delete B.set;

        function face(bk) {
            const sg = bk ? -1 : 1, sw = walk ? sin(2 * PI * (t - 0.08)) * -2.4 : 0, dy = bob + k[1] + k[0] * 0.5 * sg, y0 = dy - puff, lean = Math.max(0, k[2]) * 0.55 * (bk ? 0.4 : 1);
            const leg = (g, m) => { const d = g[0] * 0.3 * sg, fy = d - g[1] * 0.8; put(B, P.thigh, m * 11 + sw * 0.6, -21 + dy * 0.5 - g[1] * 0.6 + d * 0.4, 0, C, m > 0); put(B, P.foot, m * 13, fy, 0, C, m > 0); };
            const arm = (m) => {   // m = -1 esquerda da tela, 1 direita. Ângulo a partir de "para baixo", abrindo para fora
                const swg = c * m * 3 * sg, A = k[5] ? [0, 52, 48, 34][k[5]] : mix(14, 142, k[3]), E = k[5] ? [0, -24, -20, -12][k[5]] : mix(-3, 182, k[4]), sx = m * 30 + sw, sy = -53 + y0 + lean, d = k[5] ? 9 * (bk ? 0.2 : 1) : 0, len = 1 - Math.abs(swg) * 0.02;
                const ax = sx + m * sin(A * DEG) * 16, ay = sy + cos(A * DEG) * 16 * len + swg * 0.5, wx = ax + m * sin(E * DEG) * 19, wy = Math.min(ay + cos(E * DEG) * 19 + swg * 0.6 + d, -13 + Math.max(0, swg));
                put(B, P.arm, sx, sy, -m * A * DEG, C, m > 0); put(B, P.fore, ax, Math.min(ay, -25) + d * 0.3, -m * E * DEG, C, m > 0);
                const f = put(B, P.fist, wx, wy, -m * E * DEG, C, m > 0); [-5, 0, 5].forEach((q) => { const p = f([q, 13]), r = f([q, 7]); B.line(p[0], p[1] - 1, r[0], r[1], C.R[1]); });
                put(B, P.ball, sx, sy - 2 - k[3] * 2, 0, C, m > 0);
            };
            const slabs = () => { put(B, P.slab, -15 + sw, -60 + y0 + lean, -0.24, bk ? C : F); put(B, P.slab, 15 + sw, -61 + y0 + lean, 0.2, bk ? C : F, true); put(B, P.slab2, 1 + sw, -66 + y0 + lean, 0.03, bk ? C : F); };
            const head = () => {
                const hx = sw * 1.4, hy = -61 + y0 + lean * 2.2 + (k[3] > 0.5 ? -2 : 0);
                put(B, P.horn, hx - 7, hy - 8, 0, C); put(B, P.horn, hx + 7, hy - 8, 0, C, true); const f = put(B, P.head, hx, hy, 0, C); if (bk) return;
                const o = f([0, 0]); B.rect(o[0] - 9, o[1] - 6, 18, 2, C.R[5]); B.rect(o[0] - 9, o[1] - 4, 18, 1, C.R[1]); eye(B, o[0] - 7, o[1] - 3, C, 4); eye(B, o[0] + 3, o[1] - 3, C, 4); B.rect(o[0] - 1, o[1] - 3, 2, 5, C.R[5]); B.rect(o[0] + 1, o[1] - 3, 1, 5, C.R[2]);
                const op = a >= 3 && a <= 7; B.rect(o[0] - 5, o[1] + 4, 10, op ? 4 : 1, C.R[0]); if (op) { B.rect(o[0] - 3, o[1] + 6, 6, 1, C.G[1]); [-5, -1, 3].forEach((q) => B.rect(o[0] + q, o[1] + 4, 2, 1, C.R[5])); }
            };
            const g1 = walk ? gait(t, S) : [0, 0], g2 = walk ? gait(t + 0.5, S) : [0, 0];
            if (bk) { head(); arm(-1); arm(1); } else slabs();
            leg(g1, -1); leg(g2, 1); put(B, P.hip, sw * 0.7, -22 + dy * 0.8, 0, C);
            put(B, bk ? P.back : P.torso, sw, -24 + y0 + lean * 0.5, 0, C);
            if (bk) slabs(); else { core(B, sw, -44 + y0 + lean * 0.8, C); if (k[5]) { head(); arm(-1); arm(1); } else { arm(-1); arm(1); head(); } }
            if (k[5] && !bk) debris(B, 0, 1, k[5], C, 52);
        }
        function side() {
            const g1 = walk ? gait(t, S) : [-3, 0], g2 = walk ? gait(t + 0.5, S) : [6, 0], x = k[0] + (walk ? 1 : 0), y0 = bob + k[1] - puff, ln = (walk ? 5 : 3) + k[2], th = ln * DEG, up = (px, py) => [x + px * cos(th) - py * sin(th), -24 + y0 + px * sin(th) + py * cos(th)];
            const leg = (g, dx, Q) => { put(B, P.thigh, dx * 0.6 + g[0] * 0.45 + x * 0.3, -21 + bob * 0.5 + k[1] * 0.4 - g[1] * 0.7, -g[0] * 0.025, Q); put(B, P.footS, dx + g[0], -g[1], g[1] ? 0.06 * g[1] : 0, Q); };
            const arm = (sx, sy, swg, Q) => {   // ângulo a partir de "para baixo", para a frente
                const j = up(sx, sy), A = a ? mix(-4 + (k[5] ? 34 : 0), 155, k[3]) : -6 + swg, E = a ? mix(10 + (k[5] ? 6 : 0), 205, k[4]) : 12 + swg * 1.2, ax = j[0] + sin(A * DEG) * 16, ay = j[1] + cos(A * DEG) * 16, wx = ax + sin(E * DEG) * 19, wy = Math.min(-13, ay + cos(E * DEG) * 19);
                put(B, P.arm, j[0], j[1], -A * DEG, Q); put(B, P.fore, ax, ay, -E * DEG, Q); const f = put(B, P.fist, wx, wy, -E * DEG, Q); [-3, 3].forEach((q) => { const p = f([q, 12]), r = f([q, 7]); B.line(p[0], p[1], r[0], r[1], Q.R[1]); }); return j;
            };
            const s1 = c * 16, h = up(18, -38), hx = h[0] + Math.max(0, k[2]) * 0.2, hy = h[1] + Math.max(0, k[2]) * 0.3;
            arm(6, -33, s1, F); put(B, P.ball, ...up(6, -36), 0, F); leg(g2, 3, F);
            put(B, P.slab, ...up(-18, -34), th - 0.75, F); put(B, P.slab, ...up(-9, -40), th - 0.35, C); put(B, P.slab2, ...up(-22, -22), th - 1.1, C);
            leg(g1, -3, C); put(B, P.hip, x * 0.6 - 1, -22 + bob * 0.8 + k[1] * 0.7, 0, C); put(B, P.trunk, x, -24 + y0, th, C);
            put(B, P.horn, hx + 7, hy - 9, -0.1, F); const f = put(B, P.headS, hx, hy, th * 0.4, C), o = f([0, 0]).map(rnd);
            B.rect(o[0] + 1, o[1] - 6, 11, 2, C.R[5]); B.rect(o[0] + 1, o[1] - 4, 10, 1, C.R[1]); eye(B, o[0] + 5, o[1] - 3, C, 4); put(B, P.horn, o[0] - 1, o[1] - 8, -0.25, C); const op = a >= 3 && a <= 7; B.rect(o[0] + 4, o[1] + 4, 9, op ? 4 : 1, C.R[0]); if (op) B.rect(o[0] + 6, o[1] + 6, 5, 1, C.G[1]);
            const j = arm(-3, -31, -s1, C); put(B, P.ball, j[0], j[1] - 2, 0, C);
            if (k[5]) debris(B, 34, 1, k[5], C, 24);
        }
    }
    const Art = root.Art; if (Art && Art.S && Art.creatureTop) {   // desenho clássico: o golem de sempre; em pixel, nome e vida ficam acima dos chifres
        Art.S.colosso = Art.S.golem; const ct = Art.creatureTop;
        Art.creatureTop = function (o, def) { return def && def.species === 'colosso' && PX.on && PX.on() ? o.y + (o.h || 130) - 176 * (o.w || 120) / 120 : ct.apply(this, arguments); };
    }
    PX.Stone = { stone, put, ramp6, h1 };   // pedra lascada, usada também pelos golens e trolls (pixelgolem.js)
    PX.Mob.SP.colosso = { cw: 168, ch: 119, fx: OX, fy: OY + 1, w: 120, shw: 84, dead: 84, flick: [2.2, 4], cyc: { walk: S0 / DUTY, run: S0 * 1.35 / DUTY }, draw };
})(typeof window !== 'undefined' ? window : globalThis);
