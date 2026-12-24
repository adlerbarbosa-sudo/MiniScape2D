/* ============================================================
   MiniScape 2D - PIXEL ART: MORADORES DE MASMORRA (esqueleto, aranha, fantasma e morcego)
   Pernas com joelho calculado (junta): o pé que está no chão fica parado e a perna dobra no meio, sem esticar nem escorregar.
   st.v escolhe a variação:
     skeleton: '' escudo e espada · sand turbante e lâmina curva
     spider: '' · venom · tiger · mist · weaver (cogumelos) · queen · abyss
     ghost: '' · sand · frost · grave (alma penada) · lake · spore · royal
     bat: '' · ice · ash · vampire · crystal
   Perfil olha para a DIREITA. 1 pixel do desenho = 2 unidades do mundo.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Beast || !PX.Wings) return;
    const M = PX.M, SP = PX.Mob.SP, { padded, strike, gait, depth, NW } = PX.Mob, { Mask, paint, hash2 } = PX.Beast, Wg = PX.Wings;
    const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, rnd = Math.round, max = Math.max, min = Math.min, hyp = Math.hypot, DEG = PI / 180;
    const mask = () => new Mask(160, 160, 40, 40), GOLD = PX.ramp('#e0a83a'), BONE = '#efe6cf';
    /* joelho / cotovelo entre dois pontos. bend = para que lado dobra */
    function joint(x0, y0, x1, y1, a, b, bend) { const dx = x1 - x0, dy = y1 - y0, d = max(0.01, min(a + b - 0.01, hyp(dx, dy))), k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(max(0, a * a - k * k)), ux = dx / hyp(dx, dy || 0.001), uy = dy / hyp(dx, dy || 0.001); return [x0 + ux * k + uy * h * bend, y0 + uy * k - ux * h * bend]; }

    /* =====================================================================
       ESQUELETO — caveira, costelas vazadas, bacia e ossos finos com junta
       ===================================================================== */
    const SK_F = M(`
|..CCCCCC..|
|.CWWCCCCc.|
|CWWCCCCCCc|
|CWCCCCCCCc|
|CooCCCooCc|
|CoGoCoGoCc|
|cooCoCooCc|
|.cCCoCCcc.|
|..wCwCwc..|`), SK_J = M(`
|..wcwcw...|
|..cCCCcc..|`), SK_B = M(`
|..CCCCCC..|
|.CWWCCCCc.|
|CWWCCCCCCc|
|CWCCCaCCCc|
|CCCCaCCCCc|
|CCCCCaCCCc|
|cCCCCCCCcc|
|.cCCCCCcc.|
|..cccccc..|`), SK_S = M(`
|...CCCCC..|
|.CCWWCCCC.|
|.CWWCCCCCC|
|CWWCCCCCCC|
|CCCCCCooCC|
|cCCCCCoGoC|
|cCCCcCooCo|
|.cCCccCCCC|
|..ccc.wCwC|`), SK_SJ = M(`
|.wcwcw|
|cCCCCc|`);
    const RIB_F = M(`
|CCCCcCCCC|
|CddCcddCc|
|CCCCcCCCc|
|cddCcddcc|
|.CCCcCCc.|
|.cdCcdcc.|
|..CCcCc..|
|...dcd...|
|...CcC...|
|..CCcCCc.|
|.CCdCdCCc|
|..cc.ccc.|`), RIB_B = M(`
|CCCCWCCCC|
|CcccCcccc|
|CCCCWCCCc|
|cdccCccdc|
|.CCCWCCc.|
|.cdcCcdc.|
|..CCWCc..|
|...dCd...|
|...cWc...|
|..CCCCCc.|
|.CCCcCCCc|
|..cc.ccc.|`), RIB_S = M(`
|.WCCCC..|
|.CcddCC.|
|.WCCCCCC|
|.CcddddC|
|.WCCCCCc|
|.CcdddC.|
|.WCCCCc.|
|..Cdd...|
|..WC....|
|.CCCCc..|
|CCCdCCc.|
|.ccccc..|`);
    const bone = (B, x0, y0, x1, y1, R) => { B.line(x0 + 1, y0, x1 + 1, y1, R[1]); B.line(x0, y0, x1, y1, R[2]); };
    const knob = (B, x, y, R) => { x = rnd(x); y = rnd(y); B.rect(x, y, 2, 2, R[2]); B.set(x, y, R[3]); };
    // golpe de espada: [avanço, corpo y, inclinação, braço, antebraço, lâmina] (ângulos a partir de "para baixo", para a frente)
    const SWING = [[0, [0, 0, 0, -8, 52, 140]], [3, [-2, 0.6, -2, 165, 205, 245]], [5, [4, 1, 3, 95, 105, 120]], [6, [6, 2, 4, 62, 66, 62]], [7, [6, 2, 4, 48, 52, 44]], [10, [0, 0, 0, -8, 52, 140]]];
    function key(K, a) { if (!a) return K[0][1]; for (let i = 1; i < K.length; i++) if (a <= K[i][0]) { const p = K[i - 1], q = K[i], u = (a - p[0]) / (q[0] - p[0]); return p[1].map((v, j) => v + (q[1][j] - v) * u); } return K[0][1]; }
    SP.skeleton = padded({
        cw: 28, ch: 36, fx: 13, fy: 35, w: 32, flick: [2.2, 4], cyc: { walk: 9 / 0.6, run: 13 / 0.5 }, draw(B, P0, st) {
            const R = PX.ramp(st.c1), F = PX.ramp(R[1]), a = st.act | 0, side = st.view === 'side', back = st.view === 'back', walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 13 : 9, duty = st.run ? 0.5 : 0.6, sand = st.v === 'sand', idle = !walk && !a;
            const s = key(SWING, a), breath = idle ? [0, 0, 1, 1][(st.fl | 0) % 4] : 0, bob = (walk ? -cos(4 * PI * (t - 0.05)) * 0.8 : 0) + s[1], open = a >= 4 && a <= 7, W = PX.ramp(sand ? '#c8ccd4' : '#a8acb0'), CL = PX.ramp(sand ? '#b8482e' : '#5a4a3c');
            const P = { C: R[2], c: R[1], W: R[3], a: R[0], d: '#2a2030', o: '#1c1424', G: sand ? '#ffd23a' : '#ff5038', w: R[3] };
            const blade = (hx, hy, ang) => {   // espada: cabo na mão, guarda e lâmina com fio claro
                const u = [sin(ang * DEG), cos(ang * DEG)], n = [u[1], -u[0]]; B.line(hx - u[0] * 2, hy - u[1] * 2, hx, hy, '#6a4a2a'); [-2, -1, 0, 1, 2].forEach((i) => B.set(rnd(hx + u[0] + n[0] * i), rnd(hy + u[1] + n[1] * i), GOLD[1]));
                for (let l = 2; l <= 13; l += 0.5) { const cv = sand ? (l * l) / 40 : 0, x = hx + u[0] * l + n[0] * cv, y = hy + u[1] * l + n[1] * cv; B.set(rnd(x + n[0]), rnd(y + n[1]), l > 12 ? null : hash2(rnd(l), 3) > 0.88 ? '#8a5a3a' : W[1]); B.set(rnd(x), rnd(y), W[3]); }
            };
            const leg = (hx, hy, fx, fy, C, bend) => { const k = joint(hx, hy, fx, fy - 1, 7, 7.4, bend); bone(B, hx, hy, k[0], k[1], C); bone(B, k[0], k[1], fx, fy - 1, C); knob(B, k[0], k[1] - 1, C); };
            const cloth = (x, y, w, d) => { for (let j = 0; j < 6; j++) for (let i = 0; i < w; i++) { if (j > 3 && (i + j) % 3 === 0) continue; B.set(rnd(x + i + d * j / 4), rnd(y + j), j === 0 ? CL[3] : i % 3 === 2 ? CL[1] : CL[2]); } };
            if (side) {
                const x = 12 + s[0] + (walk ? 0.8 : 0), hipY = 20 + bob * 0.7, y0 = 9 + bob - breath * 0.5, ln = s[2] * 0.6 + (walk ? 1 : 0);
                const g1 = walk ? gait(t, S, 3.4, duty) : [a ? -3 : -1.5, 0], g2 = walk ? gait(t + 0.5, S, 3.4, duty) : [a ? 3 + s[0] * 0.8 : 2.5, 0], sw = walk ? cos(TAU * t) * (st.run ? 34 : 24) : 0;
                const foot = (g, dx, C) => { const fx = 12 + dx + g[0], fy = 34 - g[1]; leg(x - 1 + dx, hipY, fx - 0.5, fy, C, 1); B.rect(rnd(fx) - 1, rnd(fy), 5, 1, C[2]); B.set(rnd(fx) + 3, rnd(fy), C[1]); };
                const arm = (sx, sy, A, E, C) => { const ex = sx + sin(A * DEG) * 5.4, ey = sy + cos(A * DEG) * 5.4, hx = ex + sin(E * DEG) * 5.2, hy = ey + cos(E * DEG) * 5.2; bone(B, sx, sy, ex, ey, C); bone(B, ex, ey, hx, hy, C); knob(B, ex, ey - 1, C); return [hx, hy]; };
                const h2 = arm(x + 2 + ln, y0 + 2, a ? 10 : sw * 0.9, a ? 60 : 30 + sw * 0.7, F); if (!sand) { const c = [h2[0] + 2, h2[1]]; B.disc(c[0], c[1], 2.2, 4.6, '#4a3020'); B.disc(c[0] + 0.5, c[1], 1.6, 3.8, '#7a5230'); B.set(rnd(c[0] + 1), rnd(c[1]), '#c8ccd4'); }
                foot(g2, 1, F); foot(g1, 0, R); if (sand) cloth(x - 3, y0 + 10, 6, walk ? -1.5 : 0); B.map(RIB_S, rnd(x - 4 + ln * 0.5), rnd(y0), P); if (!sand) cloth(x - 3, y0 + 10, 6, walk ? -1.2 : 0);
                const hx = rnd(x - 3 + ln * 1.2 + (walk ? 0.6 : 0)), hy = rnd(y0 - 9 + (walk ? sin(TAU * 2 * t) * 0.4 : 0)); B.map(SK_SJ, hx + 4, hy + (open ? 10 : 9), P); B.map(SK_S, hx, hy, P); if (sand) { B.rect(hx, hy - 1, 9, 2, CL[2]); B.rect(hx + 1, hy - 2, 7, 1, CL[3]); B.rect(hx - 1, hy + 1, 10, 1, CL[1]); B.line(hx - 1, hy + 2, hx - 4, hy + 5 + (walk ? sin(TAU * t) : 0), CL[2]); B.line(hx - 1, hy + 3, hx - 3, hy + 7, CL[1]); } else B.line(hx + 4, hy + 1, hx + 3, hy + 3, R[1]);
                const h1 = arm(x - 1 + ln, y0 + 2, s[3] - sw * 0.6, s[4] - sw * 0.5, R); blade(h1[0] + 0.5, h1[1] + 0.5, s[5] - sw * 0.25); B.rect(rnd(h1[0]), rnd(h1[1]), 2, 2, R[3]);
            } else {
                const sg = back ? -1 : 1, swy = walk ? sin(TAU * t) * 0.9 : 0, dy = s[0] * 0.35 * sg, x = 13 + swy, y0 = 9 + bob + dy - breath * 0.5, c = walk ? cos(TAU * t) : 0;
                const g1 = walk ? gait(t, S, 3.4, duty) : [0, 0], g2 = walk ? gait(t + 0.5, S, 3.4, duty) : [0, 0];
                const foot = (g, m) => { const fy = 34 - g[1] * 0.75 + g[0] * 0.22 * sg + (a ? dy * 0.4 * (m < 0 ? 1 : 0) : 0), hx = x + m * 2.4 - (m > 0 ? 0 : 1), fx = 13 + m * 3.2 - (m > 0 ? 0 : 1); const k = [(hx + fx) / 2 + m * 0.4, (20 + y0 * 0 + bob * 0.7 + fy) / 2 - g[1] * 0.35]; const C = m > 0 && !back ? F : R; bone(B, hx, 20 + bob * 0.7 + dy * 0.6, k[0], k[1], C); bone(B, k[0], k[1], fx, fy - 1, C); knob(B, k[0], k[1] - 1, C); B.rect(rnd(fx) - (m < 0 ? 1 : 0), rnd(fy) - 0, 3, 1, C[2]); };
                const arm = (m, sword) => {   // braço da espada: no golpe sobe acima da cabeça e desce na frente
                    const C = m > 0 && !back ? F : R, sx = x + m * 4.6 - (m > 0 ? 0 : 1), sy = y0 + 1, q = a && sword ? s[3] : 0, up = a && sword ? -cos(q * DEG) * 5 : 5, swg = c * m * sg * 1.6;
                    const ex = sx + m * (a && sword ? 1.5 : 1.8), ey = a && sword ? sy - up * 0.9 * -1 * -1 : sy + 5 + swg * 0.3, hx = ex + m * (a && sword ? -0.5 : 0.8), hy = a && sword ? ey - cos((q + 20) * DEG) * -5 : ey + 4.5 + swg; bone(B, sx, sy, ex, ey, C); bone(B, ex, ey, hx, hy, C); knob(B, ex, ey - 1, C); return [hx, hy];
                };
                const sword = () => { const h = arm(-sg, true), ang = a ? (a <= 4 ? 180 - (sg * 14) : mix2(a)) : 180 + 14 * sg; blade(h[0] + 0.5, h[1] + 0.5, a ? ang : ang); B.rect(rnd(h[0]), rnd(h[1]), 2, 2, R[3]); }, mix2 = (q) => (q < 6 ? 60 * -sg : q < 8 ? 14 * sg : 180 + 14 * sg);
                const shield = () => { const h = arm(sg, false); if (sand) return; const cx = h[0] + 1 - sg * 0, cy = h[1] - 0.5; if (back) { B.disc(cx, cy, 4, 4.6, '#4a3020'); return; } B.disc(cx, cy, 4.6, 5, '#4a3020'); B.disc(cx, cy, 3.8, 4.2, '#7a5230'); B.line(cx - 1, cy - 4, cx - 1, cy + 3, '#5e3e24'); B.line(cx + 2, cy - 3, cx + 2, cy + 3, '#5e3e24'); B.rect(rnd(cx - 1), rnd(cy - 1), 2, 2, '#c8ccd4'); B.set(rnd(cx - 3), rnd(cy - 2), '#a07040'); };
                const head = () => { const hx = rnd(x - 5 + swy * 0.3), hy = rnd(y0 - 9 + (back ? 0 : max(0, s[2]) * 0.4)); if (!back) B.map(SK_J, hx, hy + (open ? 10 : 9), P); B.map(back ? SK_B : SK_F, hx, hy, P); if (sand) { B.rect(hx, hy - 1, 10, 3, CL[2]); B.rect(hx + 1, hy - 2, 8, 1, CL[3]); B.rect(hx, hy + 1, 10, 1, CL[1]); if (back) B.rect(hx + 4, hy + 2, 3, 6, CL[2]); else B.set(hx + 4, hy, '#ffd23a'); } else if (!back) { B.set(hx + 6, hy + 1, R[1]); B.set(hx + 7, hy + 2, R[1]); B.set(hx + 6, hy + 3, R[1]); } };
                if (back) { shield(); sword(); } foot(g1, -1); foot(g2, 1); B.map(back ? RIB_B : RIB_F, rnd(x - 4), rnd(y0), P); cloth(x - 3, y0 + 11, 6, swy * 0.5); if (back) head(); else { head(); shield(); sword(); }
            }
        }
    }, [14, 16, 20, 8]);

    /* =====================================================================
       ARANHA — abdome peludo com desenho, cabeça com muitos olhos e quelíceras, 8 patas
       com joelho alto. Anda em tetrápode: 4 patas no chão enquanto as outras 4 avançam
       ===================================================================== */
    const SPV = {
        '': { mark: 'hour' }, venom: { mark: 'drops', drip: 1 }, tiger: { mark: 'stripe', legs: 1 }, mist: { mark: 'skull', hair: 1 },
        weaver: { mark: 'spots', shroom: 1 }, queen: { mark: 'spots', shroom: 1, crown: 1, big: 1 }, abyss: { mark: 'rune', spikes: 1 }
    };
    SP.spider = padded({
        cw: 44, ch: 28, fx: 21, fy: 27, w: 52, flick: [2.2, 4], cyc: { walk: 8 / 0.6, run: 12 / 0.54 }, draw(B, P0, st) {
            const V = SPV[st.v] || SPV[''], R = PX.ramp(st.c1), E = PX.ramp(st.c2), F = PX.ramp(R[1]), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 12 : 8, duty = st.run ? 0.54 : 0.6, br = !walk && !a ? [0, 0, 1, 1][(st.fl | 0) % 4] : 0;
            const s = strike(a, [-3, -1, 6], [6, -2, 4], [8, 1.5, -1]), bob = (walk ? sin(4 * PI * t) * 0.5 : 0) + s[1], open = a >= 3 && a <= 7;   // [avanço, corpo y, patas da frente erguidas]
            const ph = (i, far) => (i % 2 ? 0.5 : 0) + (far ? 0.5 : 0) + i * 0.06, ft = (i, far) => (walk ? gait(t + ph(i, far), S, 4, duty) : [0, 0]);
            const limb = (hx, hy, fx, fy, C, bend, l1, l2, thin) => { const k = joint(hx, hy, fx, fy, l1, l2, bend), m = mask().seg(hx, hy, thin ? 2 : 2.4, k[0], k[1], 2).seg(k[0], k[1], 2, fx, fy, 1); m.each((x, y) => { const d = hyp(x - k[0], y - k[1]); B.set(x, y, V.legs && rnd(d) % 5 > 2 ? E[1] : d < 1.6 ? C[3] : !m.has(x, y - 1) ? C[2] : C[1]); }); B.set(rnd(fx), rnd(fy), C[0]); if (V.hair) B.set(rnd(k[0]), rnd(k[1]) - 2, C[3]); };
            const abdomen = (cx, cy, rx, ry, m0) => {
                if (V.shroom) [[-4, -1, 3], [1, -2, 4], [5, 0, 2.6]].forEach((q, i) => { const X = rnd(cx + q[0]), Y = rnd(cy - ry + 1 + q[1]); B.rect(X - 1, Y - 2, 2, 5, '#e8dcc8'); B.disc(X, Y - 3, q[2], 2, E[1]); B.disc(X, Y - 3.6, q[2] - 0.6, 1.3, E[2]); B.set(X - 1, Y - 4, '#ffffff'); });
                if (V.spikes) [-5, -1, 3].forEach((q) => { B.line(cx + q, cy - ry + 2, cx + q - 1, cy - ry - 3, E[1]); B.line(cx + q + 1, cy - ry + 2, cx + q - 1, cy - ry - 3, R[2]); });
                const m = mask().ell(cx, cy, rx, ry); paint(B, m, R, { fn: (x, y, c, up, dn) => { const u = (x - cx) / rx, v = (y - cy) / ry; if (V.mark === 'stripe') return rnd(x - cx + 30 + (m0 ? 0 : Math.abs(v) * 2)) % 5 < 2 ? E[1] : c; if (u * u + v * v < 0.35 && v < 0.1 && u < 0.1 && c === R[2]) return R[3]; return hash2(x, y) > 0.86 ? R[1] : c; } });
                for (let i = -4; i <= 4; i++) { const q = i / 5; if (hash2(i + 9, 4) > 0.3) B.set(rnd(cx + q * rx), rnd(cy - Math.sqrt(1 - q * q) * ry) - 1, R[1]); }   // pelos na beirada
                const X = rnd(cx), Y = rnd(cy), put = (L, c) => L.forEach((q) => B.set(X + q[0], Y + q[1], c));
                if (V.mark === 'hour') { put([[-2, -3], [-1, -3], [0, -3], [1, -3], [-1, -2], [0, -2], [-1, 1], [0, 1], [-2, 2], [-1, 2], [0, 2], [1, 2]], E[2]); put([[-1, -1], [0, -1], [-1, 0], [0, 0]], E[1]); }
                else if (V.mark === 'drops') { put([[-4, -1], [-3, -2], [-3, -1], [0, 1], [1, 0], [1, 1], [3, -3], [4, -3], [4, -2], [-1, -4]], E[2]); put([[-3, -2], [1, 0], [4, -3]], E[3]); }
                else if (V.mark === 'skull') { put([[-2, -3], [-1, -4], [0, -4], [1, -4], [2, -3], [-2, -2], [0, -2], [2, -2], [-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], E[2]); }
                else if (V.mark === 'spots') { put([[-4, 0], [-3, 1], [2, -1], [3, -1], [0, 2], [4, 2]], E[2]); }
                else if (V.mark === 'rune') { put([[0, -4], [0, -3], [0, -2], [0, -1], [0, 0], [0, 1], [-2, -3], [-1, -2], [1, -1], [2, 0], [-2, 1], [-1, 2]], E[2]); }
            };
            const crown = (x, y) => { x = rnd(x); y = rnd(y); B.rect(x - 3, y, 7, 1, GOLD[2]); [-3, 0, 3].forEach((q) => { B.set(x + q, y - 1, GOLD[3]); B.set(x + q, y - 2, GOLD[2]); }); };
            const k0 = V.big ? 1.18 : 1;
            if (side) {
                const f = s[0], lift = max(0, s[2]) * 0.6, hx = [19, 21, 23, 24], X0 = [0, 13, 31, 42], l1 = [14, 12.5, 12.5, 14], l2 = [18, 16, 16, 18.5], LG = PX.ramp(PX.mix(R[1], R[0], 0.25)), LF = PX.ramp(PX.mix(R[0], '#0c0814', 0.25));
                const leg = (i, far) => { const g = ft(i, far), up = a && i === 3 ? max(0, s[2]) * 1.9 : a && i === 2 ? max(0, s[2]) * 0.5 : 0, fx = X0[i] + (far ? 2.5 : 0) + g[0] * (i === 0 ? 0.9 : 1) + f * (a >= 4 ? (i > 1 ? 0.9 : 0.35) : 0.2), fy = 26 - (far ? 1 : 0) - g[1] - up; limb(hx[i] + f - (far ? 1 : 0), 17 + bob - lift * 0.8 - (far ? 1 : 0), fx, fy, far ? LF : LG, i < 2 ? -1 : 1, l1[i], l2[i], true); };
                for (let i = 0; i < 4; i++) leg(i, true);
                abdomen(9.5 + f * 0.8, 15.5 + bob + lift * 0.4 - br * 0.5, 8 * k0, 6.4 * k0, true); B.set(rnd(2 + f * 0.8), rnd(17 + bob), R[0]); B.set(rnd(1 + f * 0.8), rnd(18 + bob), '#e8e8f0');
                const cx = 21 + f, cy = 17.5 + bob - lift; paint(B, mask().ell(cx, cy, 5, 4), R); for (let i = 3; i >= 0; i--) leg(i, false); const h = [cx + 6, cy + 1]; paint(B, mask().ell(h[0], h[1], 3.6, 3.4), R); B.line(h[0] - 3, h[1] - 3, h[0] - 4, h[1] + 2, R[0]);
                const X = rnd(h[0]), Y = rnd(h[1]); B.set(X + 1, Y - 1, E[3]); B.set(X + 2, Y - 1, E[2]); B.set(X, Y - 2, E[2]); B.set(X + 3, Y, E[2]); B.set(X - 1, Y - 1, E[1]);
                const fg = open ? 2 : 0; B.line(X + 2, Y + 2, X + 3 + fg, Y + 4, R[1]); B.line(X + 3, Y + 2, X + 4 + fg, Y + 4, R[2]); B.line(X + 4 + fg, Y + 5, X + 3 + fg, Y + 7 - (open ? 0 : 1), BONE); if (V.drip) { B.set(X + 3 + fg, Y + 7 + ((st.fl | 0) & 1), E[2]); }
                if (V.crown) crown(h[0] - 1, h[1] - 5);
            } else {
                const LG = PX.ramp(PX.mix(R[1], R[0], 0.25)), LF = PX.ramp(PX.mix(R[0], '#0c0814', 0.25)), sg = back ? -1 : 1, [, oy] = depth(st, s[0]), sw = walk ? sin(TAU * t) * 0.7 : 0, cx = 21.5 + sw, y0 = bob + oy, lift = max(0, s[2]);
                // j: 0 = par mais perto da câmera; a passada anda em profundidade (sobe e desce na tela)
                const leg = (j, m) => { const i = back ? j : 3 - j, g = ft(i, m > 0), front = i === 3, up = a && front ? lift * 1.5 : 0, X0 = [8.5, 15, 18.5, 14][j], Y0 = [26, 24.5, 20.5, 16][j], fx = 21.5 + m * (X0 + (a && front ? -2 : 0)), fy = min(26, Y0 + g[0] * 0.28 * sg - g[1] * 0.8 - up + (a >= 5 && front ? oy : 0)); limb(cx + m * 3, 16 + y0 - j * 0.6, fx, fy, j > 1 ? LF : LG, m, [10, 11.5, 12, 10][j], [15, 16, 14, 11][j], true); };
                [3, 2].forEach((j) => { leg(j, -1); leg(j, 1); });
                const ab = () => abdomen(cx, (back ? 14.5 : 10.5) + y0 - br * 0.5, 8.4 * k0, (back ? 7.6 : 6.8) * k0, false);
                const head = () => {
                    const hy = 17.5 + y0 - (a && !back ? lift * 0.3 : 0); paint(B, mask().ell(cx, hy, 5.4, 4.6), R); const X = rnd(cx) - 1, Y = rnd(hy);
                    if (!back) { [[-3, -1], [3, -1]].forEach((q) => { B.set(X + q[0], Y + q[1], E[2]); }); [-1, 1].forEach((q) => { B.set(X + (q < 0 ? -1 : 1), Y, E[3]); B.set(X + (q < 0 ? -2 : 2), Y, E[2]); B.set(X + q, Y - 2, E[2]); B.set(X + q * 3, Y - 3, E[1]); const w = open ? 1 : 0; B.rect(X + (q < 0 ? -2 - w : 1 + w), Y + 3, 2, 3, R[1]); B.rect(X + (q < 0 ? -1 - w : 1 + w), Y + 6, 1, 2 + w, BONE); }); if (V.drip) B.set(X - 1, Y + 9, E[2]); }
                    if (V.crown) crown(cx - 0.5, hy - 6);
                };
                if (back) { head(); [1, 0].forEach((j) => { leg(j, -1); leg(j, 1); }); ab(); B.set(rnd(cx) - 1, rnd(22 + y0), '#e8e8f0'); } else { ab(); head(); [1, 0].forEach((j) => { leg(j, -1); leg(j, 1); }); }
            }
        }
    }, [14, 16, 20, 10]);

    /* =====================================================================
       FANTASMA — manto rasgado que ondula e fica para trás, capuz fundo com caveira, braços de osso.
       A barra é uma onda contínua de 12 quadros: não pula
       ===================================================================== */
    const GH = {
        '': { chain: 1 }, sand: { wrap: 1, swirl: 1 }, frost: { ice: 1 }, grave: { hair: 1 }, lake: { weed: 1 }, spore: { cap: 1 }, royal: { crown: 1, collar: 1 }
    };
    SP.ghost = padded({
        cw: 30, ch: 38, fx: 15, fy: 37, w: 32, alpha: 0.9, flap: 0.6, nowalk: true, cyc: { walk: 24, run: 32 }, draw(B, P0, st) {
            const V = GH[st.v] || GH[''], R = PX.ramp(st.c1), E = PX.ramp(st.c2), D = PX.mix(R[0], '#140c20', 0.55), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, u = a ? 0 : st.u / 12, ph = u * TAU, mv = st.w >= 0 ? 1 : 0;
            const s = strike(a, [-3, -2, -4], [6, 0, 7], [8, 2, 8]), [ox, oy] = depth(st, s[0]), bob = a ? s[1] : sin(ph) * 1.3, x0 = 15 + ox + (side ? mv : 0), y0 = 1.5 + bob + oy, lag = side ? mv * 3 + max(0, s[0]) * 0.8 + 1 : 0, open = a >= 4 && a <= 7, m = mask();
            const mid = (j) => x0 - lag * Math.pow(max(0, j - 12) / 20, 1.5) + sin(ph - j * 0.32) * max(0, (j - 14) / 20) * 1.8;
            // manto: ombro largo, cintura, barra em farrapos
            for (let j = 11; j < 35; j++) { const w = j < 15 ? 5 + (j - 11) * 0.7 : j < 24 ? 7.6 - (j - 15) * 0.1 : 6.6 - (j - 24) * 0.18, c = mid(j); for (let x = rnd(c - w); x < rnd(c + w); x++) { const k = rnd(x - c + 20), end = 26 + [6, 3, 7, 2, 5, 8, 4][((k >> 1) + 7) % 7] + sin(ph + k) * 0.9; if (j <= end) m.px(x, y0 + j); } }
            if (V.swirl) for (let i = 0; i < 14; i++) { const q = ph + i * 0.9, r = 4 + (i % 5) * 1.6; B.set(rnd(mid(34) + cos(q) * r), rnd(y0 + 30 + (i % 4) + sin(q) * 1.5), i & 1 ? R[1] : R[3]); }
            paint(B, m, R, { fn: (x, y, c, up, dn) => { const j = y - y0, k = rnd(x - mid(j)); if (V.wrap && j < 26 && rnd(j + k * 0.3) % 4 === 0) return R[1]; if (j > 15 && (k === -3 || k === 3 || (k === 0 && j > 20))) return R[1]; if (j > 30) return R[1]; return c; } });
            const arm = (sx, sy, hx, hy, C) => { const k = joint(sx, sy, hx, hy, 6, 6, side ? 1 : hx < sx ? -1 : 1), q = mask().seg(sx, sy, 5, k[0], k[1], 4.4).seg(k[0], k[1], 4.4, hx, hy, 5); q.each((x, y) => B.set(x, y, !q.has(x, y - 1) ? C[3] : !q.has(x, y + 1) ? C[0] : C[1])); [0, 1, 2].forEach((i) => { const dx = side ? 2 + (i === 1 ? 1 : 0) : (hx < sx ? -1 : 1) * (i === 1 ? 2 : 1), dy = side ? i - 1 : i; B.line(hx + (side ? 1 : 0), hy + (side ? (i - 1) * 2 : 1), hx + dx + (side ? 1 : 0), hy + (side ? (i - 1) * 2 : dy + 2), i === 1 ? '#c8bca4' : BONE); }); };
            const hood = () => {
                const hx = x0 + (side ? 1 + max(0, s[2]) * 0.2 : 0), hy = y0 + 7; if (V.hair) for (let i = -5; i <= 5; i++) { if (side && i > 1) continue; const L = 12 + ((i * 5 + 25) % 4); for (let j = 0; j < L; j++) B.set(rnd(hx + i + sin(ph - j * 0.3) * j / 12 - (side ? j * 0.12 : 0)), rnd(hy - 2 + j), i & 1 ? '#3a3a4e' : '#54546c'); }
                if (V.cap) { paint(B, mask().ell(hx, hy + 1, 5, 5), PX.ramp('#e8dcd0')); const C = PX.ramp('#a04ac0'); for (let j = 0; j < 7; j++) { const w = Math.sqrt(1 - Math.pow((6 - j) / 7, 2)) * 10; B.rect(rnd(hx - w), rnd(hy - 9 + j), rnd(w * 2), 1, j > 5 ? C[0] : j < 2 ? C[3] : C[2]); } [[-5, -5], [0, -7], [4, -4], [-1, -4]].forEach((q) => B.rect(rnd(hx + q[0]), rnd(hy + q[1]), 2, 2, '#fff0ff')); }
                else { const h = mask().ell(hx, hy, 6, 6.2); if (!V.hair) h.tri(hx - 5, hy - 2, hx + 1, hy - 6, hx - (side ? 6 : 1), hy - 8); paint(B, h, V.hair ? PX.ramp('#54546c') : R, { fn: (x, y, c) => (V.wrap && (y + (x >> 1)) % 3 === 0 ? R[1] : c) }); }
                if (V.ice) [-4, -1, 2, 4].forEach((i, n) => { B.line(hx + i, hy - 4, hx + i, hy - 9 - (n % 2) * 2, '#d8f4ff'); B.line(hx + i + 1, hy - 4, hx + i, hy - 8 - (n % 2) * 2, '#7ac4ee'); });
                if (V.crown) { B.rect(rnd(hx - 4), rnd(hy - 6), 9, 2, GOLD[2]); [-4, -2, 0, 2, 4].forEach((i) => { B.set(rnd(hx + i), rnd(hy - 7), GOLD[3]); if (!(i & 2) || !i) B.set(rnd(hx + i), rnd(hy - 8), GOLD[2]); }); B.set(rnd(hx), rnd(hy - 5), '#c8402a'); }
                if (V.weed) [-4, -1, 3].forEach((i) => { for (let j = 0; j < 9 + i; j++) B.set(rnd(hx + i + sin(ph + j * 0.6) * 0.7), rnd(hy - 5 + j), j & 1 ? '#2f7a4a' : '#4a9a5a'); });
                if (back) return;
                // rosto: vão escuro com olhos acesos e dentes
                const fx = hx + (side ? 2.2 : 0), fr = side ? 3.4 : 4.2; B.disc(fx, hy + 1, fr, 4.6, D); const pale = PX.ramp(PX.mix(st.c1, '#f4f0e8', 0.6)); if (V.hair || V.cap) { B.disc(fx, hy + 1, fr - 0.4, 4.2, pale[2]); B.rect(rnd(fx - 2), rnd(hy - 2), 5, 1, pale[3]); }
                const X = rnd(fx) - 1, Y = rnd(hy); [side ? 1 : -1, side ? null : 2].forEach((q) => { if (q === null) return; if (V.hair || V.cap) B.rect(X + q - 1, Y - 1, 2, 3, D); B.rect(X + q - 1, Y, 2, 1, E[2] === '#ffffff' ? '#8ff4ff' : E[2]); B.set(X + q - 1, Y - 1, '#ffffff'); });
                B.rect(X + (side ? 1 : 0), Y + 3, 2, open ? 4 : 1, V.hair || V.cap ? D : '#000000'); if (open) { B.set(X + (side ? 1 : 0), Y + 3, BONE); B.set(X + 1 + (side ? 1 : 0), Y + 6, BONE); }
            };
            if (side) { const r = s[2]; arm(x0 - 1, y0 + 15, x0 + 8 + r * 0.8, y0 + (a ? 14 : 19) - (a && a < 5 ? 6 : 0) + sin(ph + 1) * 0.8, PX.ramp(R[1])); hood(); arm(x0 - 2, y0 + 16, x0 + 6 + r, y0 + (a ? 17 : 21) - (a && a < 5 ? 8 : 0) + sin(ph) * 0.8, R); }
            else { const up = a ? (a < 5 ? 9 : 2) : 0, r = a ? 2 : 0; if (back) hood(); [-1, 1].forEach((q) => arm(x0 + q * 5.5, y0 + 15, x0 + q * (10 + r), y0 + 22 - up + sin(ph + q) * 0.8, q > 0 && !back ? PX.ramp(R[1]) : R)); if (!back) hood(); }
            if (V.collar && !back) { B.rect(rnd(x0 - 5), rnd(y0 + 13), 10, 2, GOLD[2]); B.set(rnd(x0), rnd(y0 + 14), '#c8402a'); }
            if (V.chain && !back) for (let i = 0; i < 11; i++) { const q = i / 10, cx = x0 - 6 + q * 11, cy = y0 + 17 + sin(q * PI) * 5 + sin(ph) * 0.4; B.set(rnd(cx), rnd(cy), i & 1 ? '#5a6070' : '#b8c0cc'); }
        }
    }, [14, 12, 20, 6]);

    /* =====================================================================
       MORCEGO — corpo peludo, orelhas grandes, focinho e asas de couro com dedos (wings.js), 12 quadros por batida
       ===================================================================== */
    const BV = { '': {}, ice: { spike: '#d8f4ff' }, ash: { spike: '#ff8a3a', ember: 1 }, vampire: { fang: 1, eye: '#ff3a3a', big: 1 }, crystal: { spike: '#bfe9ff' } };
    SP.bat = padded({
        cw: 30, ch: 24, fx: 15, fy: 23, w: 36, fly: 14, flap: 2.2, nowalk: true, cyc: { walk: 24, run: 32 }, draw(B, P0, st) {
            const V = BV[st.v] || BV[''], R = PX.ramp(st.c1), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, open = a >= 3 && a <= 7, s = strike(a, [-3, -4], [5, 3], [7, 6]), [ox, oy] = depth(st, s[0]);
            const u = a ? (a < 4 ? 0.02 : a < 6 ? 0.3 : a < 8 ? 0.45 : 0.8) : st.u / 12, cx = 15 + ox, cy = 12 + s[1] + oy + (a ? 0 : -cos(u * TAU) * 1.2), W = 15, Z = 24, eye = V.eye || E[2], ear = PX.mix(R[2], '#e08a9a', 0.5);
            const wing = (q, x, y) => { const L = Wg.layer({ kind: 'dragon', view: st.view, side: q, far: side && q < 0, u, mode: 'fly', R: W, c1: R[1], c2: PX.mix(st.c1, st.c2, 0.22), pitch: 0, w: Z * 2, h: Z * 2, sx: Z, sy: Z }); Wg.stamp(B, L, rnd(x) - Z, rnd(y) - Z); };
            const fur = (x, y, c, up, dn) => (hash2(x - rnd(cx) + 40, y - rnd(cy) + 40) > 0.82 ? R[3] : c), spikes = (L) => V.spike && L.forEach((q) => { B.line(cx + q[0], cy + q[1], cx + q[2], cy + q[3], V.spike); });
            const earAt = (x, y, d) => { paint(B, mask().tri(x - 2, y, x + 2, y, x + d * 1.5, y - 6), R); B.line(x + d * 0.3, y - 1, x + d, y - 3, ear); };
            if (side) {
                wing(-1, cx + 1, cy - 1); paint(B, mask().cap(cx - 3, cy + 1.5, 3, cx + 2, cy - 0.5, 3.6), R, { fn: fur }); spikes([[-4, -1, -6, -4], [-1, -3, -2, -6]]);
                const l = open ? 3 : 0; [[-3, 4], [-1, 4]].forEach((q) => { B.line(cx + q[0], cy + q[1], cx + q[0] - 2 + l, cy + q[1] + 2 + (l ? 1 : 0), R[0]); });
                earAt(cx + 5, cy - 4, 0.4); earAt(cx + 3, cy - 4, -0.6); paint(B, mask().ell(cx + 5, cy - 2, 3.4, 3.2), R); const X = rnd(cx + 5), Y = rnd(cy - 2); B.rect(X + 2, Y, 3, 2, PX.mix(R[2], R[3], 0.6)); B.set(X + 4, Y, '#2a1420'); B.rect(X + 1, Y - 1, 2, 1, eye); if (V.fang) B.set(X + 1, Y - 2, eye);
                if (open) { B.rect(X + 1, Y + 2, 3, 2, '#5a1018'); B.set(X + 3, Y + 2, '#ffffff'); B.set(X + 1, Y + 4, R[1]); B.set(X + 2, Y + 4, R[1]); } else { B.set(X + 3, Y + 2, '#ffffff'); if (V.fang) B.set(X + 3, Y + 3, '#ffffff'); }
                wing(1, cx, cy - 1);
            } else {
                if (!back) { wing(-1, cx - 2, cy - 1); wing(1, cx + 2, cy - 1); }
                const l = open && !back ? 2 : 0; [-2, 1].forEach((q) => B.line(cx + q, cy + 4, cx + q, cy + 6 + l, R[0])); earAt(cx - 3, cy - 5, -0.5); earAt(cx + 3, cy - 5, 0.5);
                paint(B, mask().ell(cx, cy + 1, 3.8, 4.4).ell(cx, cy - 3, 3.9, 3.4), R, { fn: fur }); spikes([[-1, -6, -1, -9], [1, -6, 1, -8]]);
                if (back) { wing(-1, cx - 1, cy - 1); wing(1, cx + 1, cy - 1); }
                else { const X = rnd(cx), Y = rnd(cy - 3); B.rect(X - 3, Y - 1, 2, 1, eye); B.rect(X + 1, Y - 1, 2, 1, eye); if (V.fang) { B.set(X - 3, Y - 2, eye); B.set(X + 2, Y - 2, eye); } B.rect(X - 1, Y, 2, 1, PX.mix(R[2], R[3], 0.7)); B.set(X - 1, Y + 1, '#2a1420'); B.set(X, Y + 1, '#2a1420'); if (open) { B.rect(X - 2, Y + 2, 4, 3, '#5a1018'); } B.set(X - 2, Y + 2, '#ffffff'); B.set(X + 1, Y + 2, '#ffffff'); if (V.fang) { B.set(X - 2, Y + 3, '#ffffff'); B.set(X + 1, Y + 3, '#ffffff'); } paint(B, mask().ell(cx, cy + 2, 2, 2.2), PX.ramp(PX.mix(st.c1, '#e8d8c8', 0.25))); }
            }
            if (V.ember) for (let i = 0; i < 4; i++) B.set(rnd(cx - 6 + i * 4 - (side ? 5 : 0)), rnd(cy + 6 + ((i * 5 + (st.u | 0)) % 8)), i & 1 ? '#ff8a3a' : '#ffd23a');
        }
    }, [16, 20, 20, 14]);
})(typeof window !== 'undefined' ? window : globalThis);
