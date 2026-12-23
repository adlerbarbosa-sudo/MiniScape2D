/* ============================================================
   MiniScape 2D - ASAS (base comum: personagem, dragão e pets)
   Cada asa é um esqueleto em 3D (ombro, cotovelo, punho, dedos) que bate de
   verdade e só depois é projetado para a vista (frente, costas, lado). Por isso a
   mesma asa vale para todas as vistas e nenhuma pose fica sem um pedaço.
     descida  braço esticado, a ponta atrasa e empurra o ar
     subida   o punho dobra e a asa fecha para subir leve
   Tudo opaco e em pixel (1 pixel = 2 unidades do mundo).
     PX.Wings.layer(o)            -> Buf só com a asa, já com contorno (o.w, o.h, o.sx, o.sy = ombro)
     PX.Wings.pair(ctx, x, y, o)  desenha o par (ou um lado) com cache; x, y = meio das costas, em unidades do mundo
   o: { kind: 'dragon' | 'feather' | 'fairy', view, side: 1 | -1, u: fase 0..1 (0 = asa no alto), mode: 'idle' | 'walk' | 'fly',
        R: comprimento em pixels, c1: membrana / pena, c2: ossos / ponta da pena, pitch: 0 = corpo deitado, 1 = corpo em pé }
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX) return;
    const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, rnd = Math.round, hyp = Math.hypot, RAD = PI / 180;
    const N = 12;   // quadros por batida

    // A = amplitude, m = inclinação média, fold = quanto fecha parada, up = quanto fecha na subida (ângulos em graus)
    const MODE = {
        idle: { A: 15, m: 34, fold: 0.42, up: 0.18 },
        walk: { A: 34, m: 24, fold: 0.1, up: 0.55 },
        fly: { A: 50, m: 18, fold: 0, up: 0.75 }
    };
    // nas costas de quem está em pé: asa mais erguida; parada, repousa meio fechada
    const UP = {
        idle: { A: 7, m: 44, fold: 0.62, up: 0.1 },
        walk: { A: 22, m: 38, fold: 0.22, up: 0.4 },
        fly: { A: 38, m: 30, fold: 0.05, up: 0.6 }
    };
    const dir = (sg, th) => [-sin(sg * RAD), cos(sg * RAD) * cos(th * RAD), cos(sg * RAD) * sin(th * RAD)];   // sg = varredura para trás, th = elevação -> [frente, para fora, para cima]
    const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

    /* esqueleto na fase u, em pixels, com o ombro em (0,0,0) */
    function rig(o) {
        const M = (o.pitch ? UP : MODE)[o.mode] || MODE.fly, p = TAU * o.u, R = o.R, A = M.A * (o.amp || 1);
        const f = Math.min(1, M.fold + M.up * Math.max(0, -sin(p - 0.25)));   // 0 = esticada, 1 = fechada
        const t1 = M.m + A * cos(p), t2 = M.m + A * 1.05 * cos(p - 0.45) - f * 16, t3 = M.m * (o.pitch ? 0.45 : 0.8) + A * 1.2 * cos(p - 0.95) - f * 8;
        const S = [0, 0, 0], E = add(S, dir(24 + 30 * f, t1), R * 0.27), W = add(E, dir(-16 - 26 * f, t2), R * 0.31);
        return { S, E, W, f, t1, t2, t3, p, A, R };
    }
    /* câmera: devolve função [frente, fora, cima] -> [x, y] na tela e o vetor que aponta para quem olha */
    function camera(o) {
        const v = o.view, s = o.side;
        if (o.pitch) {   // em pé: a asa fica aberta atrás das costas, com a borda de trás pendendo para baixo
            const k = s > 0 ? 0.8 : 0.55, W = (q) => q;
            return { W, V: [0, 0, v === 'front' ? -1 : 1], P: v === 'side' ? (q) => [-q[1] * k - q[2] * 0.12, -q[2] * 0.95 - q[0] * 1.05] : (q) => [s * q[1], -q[2] * 0.95 - q[0] * 1.05] };
        }
        const e = (v === 'side' ? 17 : 42) * RAD, ce = cos(e), se = sin(e), yaw = v === 'side' ? (s > 0 ? 0.66 : 0.4) : 0, W = (q) => q;
        const P = v === 'front' ? (q) => [s * q[1], -q[2] * ce + q[0] * se] : v === 'back' ? (q) => [s * q[1], -q[2] * ce - q[0] * se] : (q) => [q[0] - yaw * q[1], -q[2] * ce + s * q[1] * se];   // lado: s = 1 é a asa de perto
        return { P, W, V: v === 'front' ? [ce, 0, se] : v === 'back' ? [-ce, 0, se] : [0, s * ce, se] };
    }
    // luz e lado visível de um pedaço de asa (a, b, c em 3D): { top: vê a face de cima, l: 0..1 }
    function facing(cam, a, b, c) {
        const A = cam.W(a), B = cam.W(b), C = cam.W(c), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = hyp(n[0], n[1], n[2]) || 1; n = n.map((k) => k / L);
        return { top: n[0] * cam.V[0] + n[1] * cam.V[1] + n[2] * cam.V[2] >= 0, l: Math.abs(n[2] * 0.75 + n[0] * 0.3 + 0.1) };
    }
    function tri(B, a, b, c, col) {
        const x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])), y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1]));
        const s = (px, py, q, r) => (px - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (py - r[1]);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, d1 = s(px, py, a, b), d2 = s(px, py, b, c), d3 = s(px, py, c, a); if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) B.set(x, y, col); }
    }
    function bone(B, a, b, ra, rb, col) {   // cápsula
        const n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) * 1.5));
        for (let i = 0; i <= n; i++) { const t = i / n, r = ra + (rb - ra) * t, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (r <= 0.6) B.set(rnd(x - 0.5), rnd(y - 0.5), col); else B.disc(x, y, r, r, col); }
    }
    const quad = (a, c, b, t) => { const k = 1 - t; return [k * k * a[0] + 2 * k * t * c[0] + t * t * b[0], k * k * a[1] + 2 * k * t * c[1] + t * t * b[1]]; };

    /* ---------------- couro: dragão, morcego ---------------- */
    function dragon(B, o, cam, at) {
        const K = rig(o), R = K.R, M = PX.ramp(o.c1), D = PX.ramp(M[1]), H = PX.ramp(o.c2), far = !!o.far;
        const FG = [[4, 0.62, 0], [36, 0.62, 0.12], [64, 0.54, 0.24], [88, 0.44, 0.36]];   // dedos: varredura, comprimento, atraso
        const tips = FG.map((g) => add(K.W, dir(g[0] + K.f * (30 - g[0] * 0.12), K.t3 - K.A * 0.45 * sin(K.p - 0.95) * -g[2]), R * g[1] * (1 - K.f * 0.1)));
        const hip = [-R * 0.42, R * 0.03, -R * 0.02], P = (q) => at(cam.P(q)), W = P(K.W), S = P(K.S), E = P(K.E), T = tips.map(P), H0 = P(hip);
        const shade = (fc, i) => { const R0 = far ? D : M; const k = (rnd(Math.min(1, fc.l) * 4) + (i & 1 ? 0.6 : 0)) / 5; return fc.top ? PX.mix(R0[1], PX.mix(R0[2], R0[3], 0.45), k) : PX.mix(D[1], D[2], k); };
        const panel = (a, b, a3, b3, i, sag) => {   // membrana entre dois dedos, com a borda recortada para dentro
            const col = shade(facing(cam, K.W, a3, b3), i), c = [(a[0] + b[0]) / 2 + (W[0] - (a[0] + b[0]) / 2) * sag, (a[1] + b[1]) / 2 + (W[1] - (a[1] + b[1]) / 2) * sag];
            let q = a; for (let k = 1; k <= 6; k++) { const n = quad(a, c, b, k / 6); tri(B, W, q, n, col); q = n; }
        };
        // do corpo para a ponta: cada membrana cobre um pouco a anterior
        { const col = shade(facing(cam, K.W, tips[3], hip), 0), c = [(T[3][0] + H0[0]) / 2 + (E[0] - (T[3][0] + H0[0]) / 2) * 0.34, (T[3][1] + H0[1]) / 2 + (E[1] - (T[3][1] + H0[1]) / 2) * 0.34]; tri(B, S, E, H0, col); tri(B, E, W, H0, col); let q = T[3]; for (let k = 1; k <= 6; k++) { const n = quad(T[3], c, H0, k / 6); tri(B, W, q, n, col); tri(B, E, q, n, col); q = n; } }
        for (let i = 2; i >= 0; i--) panel(T[i], T[i + 1], tips[i], tips[i + 1], i, 0.2);
        // dobra escura ao lado de cada dedo e o dedo por cima
        const bc = far ? H[1] : H[2], bd = far ? H[0] : H[1];
        const fg = R < 26 ? (far ? D[0] : D[1]) : bd; for (let i = 3; i >= 0; i--) { if (R >= 26) bone(B, [W[0], W[1] + 1], [T[i][0], T[i][1] + 1], 0.5, 0.5, far ? D[0] : D[1]); bone(B, W, T[i], 0.5, 0.5, i ? fg : bc); }
        const th = Math.max(0.8, R * 0.05); bone(B, [S[0], S[1] + 1], [E[0], E[1] + 1], th * 1.25, th, bd); bone(B, [E[0], E[1] + 1], [W[0], W[1] + 1], th, th * 0.7, bd); bone(B, S, E, th, th * 0.8, bc); bone(B, E, W, th * 0.8, th * 0.55, bc);
        if (R >= 11) { const sg = o.view === 'side' ? 1 : o.side, cl = far ? '#b8ab88' : '#efe6cf'; B.set(rnd(W[0] - 0.5), rnd(W[1] - 0.5) - 1, cl); B.set(rnd(W[0] - 0.5) + (o.view === 'side' ? 1 : sg), rnd(W[1] - 0.5) - 2, cl); if (R > 17) { B.set(rnd(W[0] - 0.5), rnd(W[1] - 0.5) - 2, cl); B.set(rnd(T[0][0] - 0.5), rnd(T[0][1] - 0.5), cl); } }   // garra do punho
    }

    /* ---------------- penas: anjo, coruja, fênix ---------------- */
    function feather(B, o, cam, at) {
        const K = rig(o), R = K.R, far = !!o.far, C1 = far ? PX.ramp(PX.mix(o.c1, PX.ramp(o.c1)[1], 0.75)) : PX.ramp(o.c1), T1 = far ? PX.ramp(PX.ramp(o.c2)[1]) : PX.ramp(o.c2), P = (q) => at(cam.P(q));
        const hand = add(K.W, dir(12 + 34 * K.f, K.t3), R * 0.16), L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        const F = [], np = R > 14 ? 7 : 5, ns = R > 14 ? 6 : 4, nt = R > 14 ? 3 : 2;
        for (let i = 0; i < np; i++) { const t = i / (np - 1), lag = (1 - t) * 0.35; F.push([L(hand, K.W, t), dir(2 + t * 62 + K.f * (34 - 10 * t), K.t3 + K.A * 0.5 * sin(K.p - 0.95) * lag), R * (0.62 - t * 0.12 - (t < 0.1 ? 0.05 : 0)) * (1 - K.f * 0.06)]); }   // primárias: abrem em leque na mão
        for (let i = 0; i < ns; i++) { const t = (i + 0.6) / ns; F.push([L(K.W, K.E, t), dir(68 + t * 18 + K.f * 14, K.t3 * (1 - t) + K.t2 * t), R * (0.48 - t * 0.08)]); }   // secundárias: no antebraço
        for (let i = 0; i < nt; i++) { const t = (i + 0.6) / nt; F.push([L(K.E, K.S, t), dir(86 + t * 4, K.t2 * (1 - t) + K.t1 * t), R * (0.38 - t * 0.08)]); }
        const fc = facing(cam, K.W, K.S, add(K.W, dir(80, K.t2), R * 0.4)), top = !fc.top;   // S -> W -> trás: sentido contrário ao da membrana
        const w = Math.max(0.75, R * 0.052), base = top ? C1[2] : PX.mix(C1[2], C1[1], 0.55), edge = top ? PX.mix(C1[1], C1[2], 0.25) : C1[1], hi = top ? C1[3] : C1[2];
        // de lado as penas ficam espremidas: menos penas, com a dobra escura entre elas, para não virar um pano liso
        const thin = o.view === 'side' && R > 14, off = thin ? 1.25 : 0.8, eR = thin ? PX.mix(C1[1], C1[0], 0.25) : edge; if (thin) for (let i = F.length - 2; i > 0; i -= 2) F.splice(i, 1);
        const row = (k0, k1, wd, cFill, cEdge, tip) => { for (let i = F.length - 1; i >= 0; i--) {
            const q = F[i], a = P(add(q[0], q[1], q[2] * k0)), b = P(add(q[0], q[1], q[2] * k1)), dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy) || 1, s = o.view === 'side' ? 1 : o.side, nx = -dy / l * off * s, ny = dx / l * off * s;
            bone(B, [a[0] + nx, a[1] + ny], [b[0] + nx * 0.6, b[1] + ny * 0.6], wd, wd * 0.8, cEdge); bone(B, a, b, wd, wd * 0.7, cFill);
            if (tip) { const c = [b[0] - dx * 0.24, b[1] - dy * 0.24]; bone(B, c, b, wd * 0.9, wd * 0.6, top ? T1[2] : T1[1]); }
        } };
        row(0, 1, w, base, eR, true);
        row(0, thin ? 0.5 : 0.56, w * 1.05, hi, thin ? PX.mix(eR, base, 0.45) : edge, false);                                  // cobertura maior
        if (R > 11) row(0, thin ? 0.2 : 0.3, w * 1.1, top ? PX.mix(C1[3], '#ffffff', far ? 0 : 0.35) : C1[3], base, false);   // cobertura menor
        const S = P(K.S), E = P(K.E), W = P(K.W), Hn = P(hand), th = Math.max(0.8, R * 0.055), ac = top ? PX.mix(C1[3], '#ffffff', far ? 0 : 0.35) : C1[3];
        bone(B, S, E, th * 1.2, th * 1.15, ac); bone(B, E, W, th * 1.15, th, ac); bone(B, W, Hn, th, th * 0.6, ac);
    }

    /* ---------------- fada: duas pétalas por lado, com nervura ---------------- */
    function fairy(B, o, cam, at) {
        const M = MODE[o.mode] || MODE.fly, R = o.R, C = PX.ramp(o.c1), T = PX.ramp(o.c2), th = 12 + 38 * cos(TAU * o.u) * (o.mode === 'idle' ? 0.7 : 1), P = (q) => at(cam.P(q)), S = [0, 0, 0];
        [[-42, 0.86, 0.26, 0], [52, 0.6, 0.2, 1]].reverse().forEach((g) => {
            const d = dir(g[0], th - g[3] * 8), a = P(S), m = P(add(S, d, R * g[1] * 0.6)), b = P(add(S, d, R * g[1])), r = R * g[2] * (0.62 + 0.38 * Math.abs(cos(th * RAD)));
            bone(B, a, m, 0.8, r, o.far ? C[1] : C[2]); bone(B, m, b, r, r * 0.45, o.far ? C[1] : C[2]); B.disc(m[0], m[1] - r * 0.25, r * 0.55, r * 0.5, C[3]); bone(B, a, m, 0.5, 0.5, T[2]);
        });
    }

    const KIND = { dragon, feather, fairy };
    /* camada com uma asa só, com contorno próprio (nunca some em cima do corpo da mesma cor) */
    function layer(o) {
        const B = new PX.Buf(o.w, o.h), cam = camera(o); (KIND[o.kind] || dragon)(B, o, cam, (q) => [q[0] + o.sx, q[1] + o.sy]); return o.raw ? B : B.outline();
    }
    const stamp = (B, L, dx, dy) => { for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const c = L.p[y * L.w + x]; if (c) B.set(x + (dx | 0), y + (dy | 0), c); } };
    const frameOf = (u) => ((Math.floor(u * N) % N) + N) % N;

    /* par de asas pronto para desenhar atrás (ou na frente, de costas) de alguém em pé */
    function pair(ctx, x, y, o) {
        const R = rnd(o.R), f = frameOf(o.u || 0), v = o.view || 'front', g = o.gap == null ? 1.5 : o.gap, pt = o.pitch == null ? 1 : o.pitch, sd = o.only || 0, S = Math.ceil(R * 1.35) + 4;
        const key = 'wg|' + [o.kind, v, f, o.mode, R, o.c1, o.c2, g, pt, sd].join('|');
        const cv = PX.cached(key, () => {
            const B = new PX.Buf(S * 2, S * 2), base = { kind: o.kind, view: v, u: f / N, mode: o.mode, R, c1: o.c1, c2: o.c2, pitch: pt, w: S * 2, h: S * 2, sy: S };
            (v === 'side' ? [-1, 1] : [-1, 1]).forEach((s) => { if (sd && s !== sd) return; stamp(B, layer(Object.assign({}, base, { side: s, far: v === 'side' && s < 0, sx: S + (v === 'side' ? (s < 0 ? 1 : 0) : s * g), sy: S - (v === 'side' && s < 0 ? 1 : 0) })), 0, 0); });
            return B.canvas();
        });
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, rnd(x / 2) * 2 - S * 2, rnd(y / 2) * 2 - S * 2, S * 4, S * 4); ctx.imageSmoothingEnabled = pre;
    }
    PX.Wings = { N, MODE, layer, stamp, pair, frameOf, rig, bone, tri };
})(typeof window !== 'undefined' ? window : globalThis);
