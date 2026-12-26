/* ============================================================
   MiniScape 2D - DRAGÕES DO MUNDO: motor de desenho e criaturas
   Mesmo estilo das formas de dragonforms.js (volume, escamas, placas da barriga, asa de couro), para os dragões que já viviam no jogo:
     Dragão Ancestral, Filhote de Dragão, Dragonete Vulcânico, Dragão Jovem, Kharzul, Ignaros, Filhote de Magma, Serpe de Gelo, Serpe Ancestral.
   Só o desenho muda. Nome, vida, golpe, tamanho da caixa e prêmios são os mesmos; as cores seguem c1 e c2 da ficha do monstro (aba Dev).
   Cada dragão tem respiração parado, passada, corrida e bote próprios. A asa bate em 3D: o braço puxa, o punho e os dedos atrasam, e na subida ela fecha.
   Coordenadas em pixels da arte (1 px = 2 unidades do mundo): x para a frente (direita), y para baixo com 0 no chão, z para quem olha.
   API: PX.DK = motor (Scene, wing3, flap...) usado também por dragondecor.js e dragonmount.js · PX.Dragons = fichas
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX) return;
    const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, rnd = Math.round, hyp = Math.hypot, flo = Math.floor, sqrt = Math.sqrt, min = Math.min, max = Math.max;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ez = (t) => t * t * (3 - 2 * t), seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
    const h2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    /* ---------- cores: rampa de 8 tons, sombra fria e luz quente ---------- */
    const hex = (c) => { const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const str = (r, g, b) => '#' + [r, g, b].map((v) => ('0' + rnd(clamp(v, 0, 255)).toString(16)).slice(-2)).join('');
    function hsl(c) { const [r, g, b] = hex(c).map((v) => v / 255), mx = max(r, g, b), mn = min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; return [(mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn), l]; }
    function rgb(h, s, l) { h = ((h % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1); const a = s * min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return (l - a * max(-1, min(k - 3, 9 - k, 1))) * 255; }; return str(f(0), f(8), f(4)); }
    const to = (h, t, k) => { const d = ((t - h + 540) % 360) - 180; return h + Math.sign(d) * min(abs(d), k); }, RC = {};
    function ramp(c) {   // 0 = quase preto .. 4 = a cor pedida .. 7 = brilho
        if (RC[c]) return RC[c]; const [h, s, l] = hsl(c), L = [0.2, 0.36, 0.56, 0.78, 1], out = [], lo = l < 0.2 ? (0.2 - l) * 0.6 : 0;   // cor muito escura: a luz abre mais, senão o volume some
        for (let i = 0; i < 5; i++) out.push(rgb(to(h, 265, (4 - i) * 8), s * (1 - (4 - i) * 0.05), l * L[i]));
        for (let i = 1; i <= 3; i++) out.push(rgb(to(h, 48, i * 8 * (lo ? 0.4 : 1)), min(1, s * (1 + i * 0.06)), l + lo * i * 0.7 + (0.96 - l) * [0, 0.14, 0.3, 0.55][i] * (lo ? 0.6 : 1)));
        return (RC[c] = out);
    }
    const mix = PX.mix, OUTC = {}, INK = {}; const outline = (c) => OUTC[c] || (OUTC[c] = mix(c, '#0c0610', 0.82));
    const ink = (c) => { let v = INK[c]; if (v === undefined) { const q = hex(c); v = INK[c] = (255 << 24 | q[2] << 16 | q[1] << 8 | q[0]) >>> 0; } return v; };   // '#rrggbb' -> pixel pronto

    /* ---------- cena com profundidade ---------- */
    const LX = 0.30, LY = -0.78, LZ = 0.55, pool = [];   // luz: de cima, um pouco da frente
    function Scene(w, h, ox, oy, k) {
        const n = w * h; this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.k = k || 1; let b = null; for (let i = 0; i < pool.length; i++) if (pool[i].z.length >= n) { b = pool.splice(i, 1)[0]; break; }
        if (!b) b = { z: new Float32Array(n), t: new Float32Array(n), m: new Uint8Array(n), p: new Int16Array(n) }; b.z.fill(-1e9, 0, n); b.m.fill(0, 0, n);
        this.b = b; this.z = b.z; this.t = b.t; this.m = b.m; this.p = b.p; this.pid = 0; this.dots = []; this.names = ['']; this.ids = Object.create(null);
    }
    const SP = Scene.prototype;
    SP.mat = function (n) { return this.ids[n] || (this.names.push(n), this.ids[n] = this.names.length - 1); };
    SP.put = function (x, y, z, tone, mi, pid) { x += this.ox; y += this.oy; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (z <= this.z[i]) return; this.z[i] = z; this.t[i] = tone; this.m[i] = mi; this.p[i] = pid; };
    const cat = (p0, p1, p2, p3, t) => { const a = t * t, b = a * t; return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * a + (3 * p1 - p0 - 3 * p2 + p3) * b); };
    function smooth(pts, st) {   // Catmull-Rom: [x, y, z, r] -> amostras com distância percorrida e tangente
        const out = [], n = pts.length; let s = 0;
        for (let i = 0; i < n - 1; i++) {
            const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(n - 1, i + 2)], len = hyp(c[0] - b[0], c[1] - b[1], c[2] - b[2]), k = max(1, Math.ceil(len / (st || max(0.9, min(b[3], c[3]) * 0.24)))), last = i === n - 2 ? 1 : 0;
            for (let j = 0; j < k + last; j++) { const t = j / k, q = [cat(a[0], b[0], c[0], d[0], t), cat(a[1], b[1], c[1], d[1], t), cat(a[2], b[2], c[2], d[2], t), max(0.3, cat(a[3], b[3], c[3], d[3], t)), 0, 0, 0]; const l = out[out.length - 1]; if (l) s += hyp(q[0] - l[0], q[1] - l[1]); q[4] = s; out.push(q); }
        }
        for (let i = 0; i < out.length; i++) { const a = out[max(0, i - 1)], b = out[min(out.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; out[i][5] = (b[0] - a[0]) / l; out[i][6] = (b[1] - a[1]) / l; }
        return out;
    }
    let CAP = 0, TZ, TK, TX, TY; const grow = (n) => { if (n > CAP) { CAP = n; TZ = new Float32Array(n); TK = new Int32Array(n); TX = new Float32Array(n); TY = new Float32Array(n); } };   // rascunho de uma peça
    /* rachaduras: distância à borda entre duas placas (Voronoi) */
    function crack(a, b) { const ix = flo(a), iy = flo(b); let d1 = 9, d2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const x = ix + i + 0.15 + 0.7 * h2(ix + i, iy + j, 3) - a, y = iy + j + 0.15 + 0.7 * h2(ix + i, iy + j, 8) - b, d = x * x + y * y; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return sqrt(d2) - sqrt(d1); }
    /* volume ao longo de uma linha. o: { m: material, belly: material da barriga, bw: onde ela começa (cosseno), plate: passo das placas, scale: passo das escamas, dark: tons a menos, ring: anéis do chifre,
       lava: tamanho das placas entre rachaduras acesas, lm: onde a lava aparece (0..1 do dorso), id, fn } */
    SP.chain = function (pts, o) {
        const S = smooth(pts, o.step), id = o.id || ++this.pid, dk = o.dark || 0, len = S[S.length - 1][4], g = this.k, W = this.w, H = this.h, ox = this.ox, oy = this.oy, mrk = [], mM = this.mat(o.m), mB = o.belly ? this.mat(o.belly) : 0, bw = o.bw == null ? 0.42 : o.bw, pl = o.plate || 4, bnc = o.bounce == null ? 0.35 : o.bounce, mL = o.lava ? this.mat('lava') : 0, Z = this.z; grow(W * H);
        for (let k = 0; k < S.length; k++) {   // guarda o ponto mais alto por pixel desta peça e só depois calcula a luz
            const q = S[k], r = max(0.3, q[3] * g), qx = q[0] * g + ox, qy = q[1] * g + oy, qz = q[2] * g, y0 = max(0, flo(qy - r)), y1 = min(H - 1, Math.ceil(qy + r)), r2 = r * r;
            for (let y = y0; y <= y1; y++) { const dy = y + 0.5 - qy, w2 = r2 - dy * dy; if (w2 < 0) continue; const hw = sqrt(w2), x0 = max(0, Math.ceil(qx - hw - 0.5)), x1 = min(W - 1, flo(qx + hw - 0.5)); for (let x = x0, i = y * W + x0; x <= x1; x++, i++) { const dx = x + 0.5 - qx, h = sqrt(max(0, w2 - dx * dx)) + qz; if (TK[i] === 0) mrk.push(i); else if (h <= TZ[i]) continue; TK[i] = k + 1; TZ[i] = h; TX[i] = dx / r; TY[i] = dy / r; } }
        }
        for (let n = 0; n < mrk.length; n++) {
            const i = mrk[n], q = S[TK[i] - 1]; TK[i] = 0; if (TZ[i] <= Z[i]) continue; const nx = TX[i], ny = TY[i], nz = sqrt(max(0, 1 - nx * nx - ny * ny)), s = q[4] * g, v = -nx * q[6] + ny * q[5], qr = q[3] * g;   // v: 1 = ventre, -1 = dorso
            let tone = 2.75 + (nx * LX + ny * LY + nz * LZ) * 3.5 - dk, mat = mM; if (ny > 0.55 && nz < 0.7) tone += bnc;   // luz que volta do chão
            if (mB && v > bw) { mat = mB; tone += 0.9; const f = ((s + (v - 0.5) * 2) % pl + pl) % pl; if (f < 1) tone -= 1.7; else if (f < 2) tone += 0.5; }
            else if (o.scale && qr > 3.2) {   // escamas: meia-lua escura e um ponto de luz, em fileiras alternadas
                const c = o.scale, hh = c * 0.72, ang = Math.asin(clamp(v, -1, 1)) * qr + 100, ro = flo(ang / hh), w = ang / hh - ro, u = ((((s + (ro & 1) * c * 0.5) % c) + c) % c) / c, cv = 0.5 - 0.5 * cos((w - 0.5) * PI), ed = abs(u - (0.86 - 0.68 * cv)) * c;
                if (tone > 1.8 && tone < 6.2 && abs(v) < 0.86) { if (ed < 0.62) tone -= 0.9; else if (u < 0.86 - 0.68 * cv && u > 0.5 - 0.68 * cv && w > 0.3 && w < 0.7) tone += 0.35; }
            }
            if (mL && qr > 2 && mat === mM && v < (o.lm == null ? 0.7 : o.lm)) { const c = crack(s / o.lava, (Math.asin(clamp(v, -1, 1)) * qr + 50) / o.lava), e = 0.62 / o.lava; if (c < e) { mat = mL; tone = c < e * 0.55 ? 5.6 : 3.6; tone -= dk * 0.8; } else if (c < e * 2.1 && nz > 0.2) tone += 0.5; }
            if (o.ring && s % o.ring < 1) tone -= 1.2;
            if (o.fn) { const e = o.fn({ s, v, len, nx, ny, nz, tone, x: i % W - ox, y: flo(i / W) - oy, r: qr, f: q[4] / len }); if (e != null) { if (typeof e === 'number') tone = e; else { if (e.tone != null) tone = e.tone; if (e.m) mat = this.mat(e.m); } } }
            Z[i] = TZ[i]; this.t[i] = clamp(tone, 0, 7.99); this.m[i] = mat; this.p[i] = id;
        }
        return S;
    };
    /* placa lisa: polígono com tom fixo ou função (x, y) -> tom (null = furo). Um pixel entra quando mais da metade está coberta */
    SP.poly = function (P0, z, mat, tone, o) {
        o = o || {}; const g = this.k, P = g === 1 ? P0 : P0.map((p) => [p[0] * g, p[1] * g]), id = o.id || ++this.pid, mi = this.mat(mat); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of P) { x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); }
        x0 = flo(x0); x1 = Math.ceil(x1); const w = x1 - x0 + 1, cov = new Uint8Array(w), need = o.cov || 5, dk = o.dark || 0, X = []; z *= g;
        for (let y = flo(y0); y <= Math.ceil(y1); y++) {
            let any = false;
            for (let k = 0; k < 3; k++) { const sy = y + (k + 0.5) / 3; X.length = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > sy) !== (b[1] > sy)) X.push((b[0] - a[0]) * (sy - a[1]) / (b[1] - a[1]) + a[0]); }
                if (X.length < 2) continue; X.sort((a, b) => a - b); if (!any) { any = true; cov.fill(0); } for (let i = 0; i + 1 < X.length; i += 2) { const s0 = max(0, Math.ceil((X[i] - x0) * 3 - 0.5)), s1 = min(w * 3 - 1, Math.ceil((X[i + 1] - x0) * 3 - 0.5) - 1); for (let s = s0; s <= s1; s++) cov[(s / 3) | 0]++; } }
            if (!any) continue; for (let i = 0; i < w; i++) if (cov[i] >= need) { const x = x0 + i, t = typeof tone === 'function' ? tone((x + 0.5) / g, (y + 0.5) / g) : tone; if (t != null) this.put(x, y, z, clamp(t - dk, 0, 7.99), mi, id); }
        }
    };
    SP.dot = function (x, y, c) { this.dots.push(rnd(x * this.k - 0.5), rnd(y * this.k - 0.5), c); };

    /* ---------- asa de couro: braço, dedos e membrana recortada ---------- */
    // o: { S ombro, E cotovelo, W punho, T: [pontas dos dedos], H: onde prende no corpo, z, m: membrana, b: ossos, dark, r: grossura do braço, sag, bow, torn: furos e franjas, claw }
    const quad = (a, c, b, t) => { const k = 1 - t; return [k * k * a[0] + 2 * k * t * c[0] + t * t * b[0], k * k * a[1] + 2 * k * t * c[1] + t * t * b[1]]; };
    const hole = (x, y, n, k) => { const hx = flo(x / 6), hy = flo(y / 6); if (h2(hx, hy, n) > 0.16 * k) return false; const a = x / 6 - hx - 0.5, b = y / 6 - hy - 0.5; return a * a + b * b < 0.16; };
    SP.wing = function (o) {
        const W = o.W, T = o.T, z = o.z, dk = o.dark || 0, sag = o.sag == null ? 0.22 : o.sag, id = ++this.pid, bow = o.bow == null ? 0.1 : o.bow, N = 10, r = o.r || 2;
        const fing = T.map((t) => { const dx = t[0] - W[0], dy = t[1] - W[1], c = [W[0] + dx * 0.5 + dy * bow, W[1] + dy * 0.5 - dx * bow], L = []; for (let i = 0; i <= N; i++) L.push(quad(W, c, t, i / N)); return L; });
        const edge = (a, b, n) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, c = [mx + (W[0] - mx) * sag * 2, my + (W[1] - my) * sag * 2], L = []; for (let i = 1; i < 12; i++) { const q = quad(a, c, b, i / 12); if (o.torn) { const j = (((i * 7 + n * 5) % 4) - 1.4) * o.torn; q[0] += (q[0] - W[0]) * 0.035 * j; q[1] += (q[1] - W[1]) * 0.035 * j; } L.push(q); } return L; };
        const nn = T.length;
        {   // couro entre o último dedo e o corpo
            const F0 = fing[nn - 1], a = F0[N], L0 = hyp(a[0] - W[0], a[1] - W[1]) || 1; this.poly(F0.concat(edge(a, o.H, 9), [o.H, o.S, o.E]), z - 0.2, o.m, (x, y) => { const d = hyp(x - W[0], y - W[1]) / L0, e = hyp(x - o.S[0], y - o.S[1]) / L0; if (o.torn && !o.whole && d > 0.5 && hole(x + 90, y + 90, 1, o.torn)) return null; return 1.9 + clamp(d, 0, 1.2) * 1.5 - (e < 0.35 ? 0.8 : 0) + 0.5 * sin(x * 0.5 + y * 0.32); }, { id, dark: dk });
        }
        for (let i = nn - 2; i >= 0; i--) {   // corpo -> ponta: cada gomo da frente cobre o de trás
            const F0 = fing[i], F1 = fing[i + 1], n = i + 1, a = F0[N], b = F1[N], L0 = hyp(a[0] - W[0], a[1] - W[1]) || 1, A0 = Math.atan2(a[1] - W[1], a[0] - W[0]); let dA = ((Math.atan2(b[1] - W[1], b[0] - W[0]) - A0 + PI * 3) % TAU) - PI; if (abs(dA) < 0.01) dA = 0.01;
            this.poly(F0.concat(edge(a, b, n), F1.slice().reverse()), z - 0.01 * n, o.m, (x, y) => {
                const d = hyp(x - W[0], y - W[1]) / L0, u = clamp((((Math.atan2(y - W[1], x - W[0]) - A0 + PI * 3) % TAU) - PI) / dA, 0, 1); if (o.torn && !o.whole && d > 0.38 && hole(x + 90 + n * 13, y + 90 + n * 7, n + 2, o.torn)) return null;
                let t = 3.1 + 1.5 * sin(u * PI * 0.9 + 0.1) + (d - 0.55) * 1.6 - u * 0.5; if (d > 0.45 && abs(u - 0.5) < 0.042 / d && ((x + y) | 0) % 5) t -= 0.7; if (u * d * L0 * abs(dA) < 1.6) t -= 1.3; return t;   // bojo de cada gomo, mais claro perto da borda; nervura fina no meio
            }, { id, dark: dk });
        }
        for (let i = nn - 1; i >= 0; i--) { const L = fing[i], q = (k) => [L[k][0], L[k][1], z + 0.4 + (nn - i) * 0.05, lerp(i ? r * 0.55 : r * 0.7, 0.55, k / N)]; this.chain([q(0), q(3), q(7), q(N)], { m: o.b, dark: dk + 0.2, step: 0.8 }); if (o.tip) { const e = L[N], d = L[N - 2], l = hyp(e[0] - d[0], e[1] - d[1]) || 1; this.chain([[e[0], e[1], z + 0.8, 0.9], [e[0] + (e[0] - d[0]) / l * o.tip, e[1] + (e[1] - d[1]) / l * o.tip, z + 0.8, 0.4]], { m: o.cm || 'horn', dark: dk * 0.6 }); } }
        const { S, E } = o; this.chain([[S[0], S[1], z + 0.8, r * 1.55], [lerp(S[0], E[0], 0.5), lerp(S[1], E[1], 0.5), z + 1, r * 1.4], [E[0], E[1], z + 1, r * 0.95]], { m: o.b, dark: dk, scale: o.scale });
        this.chain([[E[0], E[1], z + 1, r * 0.95], [lerp(E[0], W[0], 0.4), lerp(E[1], W[1], 0.4), z + 1.2, r * 1.15], [W[0], W[1], z + 1.1, r * 0.8]], { m: o.b, dark: dk });
        if (o.claw) { const c = o.claw, l = hyp(W[0] - E[0], W[1] - E[1]) || 1, d = o.cd || [(W[0] - E[0]) / l * 0.6 + 0.45, (W[1] - E[1]) / l * 0.8]; this.chain([[W[0], W[1], z + 2, r * 0.62], [W[0] + d[0] * c * 0.6, W[1] + d[1] * c * 0.6, z + 2, r * 0.45], [W[0] + d[0] * c * 1.3, W[1] + d[1] * c * 0.9, z + 2, 0.4]], { m: o.cm || 'horn', dark: dk * 0.6 }); }
    };

    /* ---------- acabamento: contorno entre peças, sombra da peça de cima, contorno de fora ---------- */
    const FLAT = { lava: 1, soul: 1, fire: 1, eye: 1, breath: 1 };
    SP.finish = function (MATS, bare) {   // bare: sem o contorno de fora (a peça de cenário ganha o dela em pixeldecor.js)
        const W = this.w, H = this.h, n = W * H, z = this.z, p = this.p, m = this.m, t = this.t, nm = this.names.length, LUT = new Uint32Array(nm * 8), OUT = new Uint32Array(nm * 8), LEN = new Uint8Array(nm), FL = new Uint8Array(nm);
        for (let i = 1; i < nm; i++) { const R = MATS[this.names[i]] || MATS.main; LEN[i] = R.length - 1; FL[i] = FLAT[this.names[i]] || 0; for (let j = 0; j < 8; j++) { const c = R[min(j, R.length - 1)]; LUT[i * 8 + j] = ink(c); OUT[i * 8 + j] = ink(outline(c)); } }
        let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (m[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
        const D = this.dots; for (let k = 0; k < D.length; k += 3) { const x = D[k] + this.ox, y = D[k + 1] + this.oy; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
        x0 = max(0, x0 - 1); y0 = max(0, y0 - 1); x1 = min(W - 1, x1 + 1); y1 = min(H - 1, y1 + 1); const w = max(1, x1 - x0 + 1), h = max(1, y1 - y0 + 1), ix = new Uint16Array(w * h), out = new Uint32Array(w * h);   // só a área usada
        for (let y = 0, k = 0; y < h; y++) for (let x = 0, i = (y + y0) * W + x0; x < w; x++, i++, k++) {
            const mt = m[i]; if (!mt) continue; let v = t[i], ol = false;
            if (!FL[mt]) {
                const zi = z[i], pi = p[i]; let j, g;
                j = i - 1; if (j >= 0 && m[j] && p[j] !== pi) { g = z[j] - zi; if (g > 2.2) ol = true; else if (g > 0.3) v -= 0.8; }
                j = i + 1; if (j < n && m[j] && p[j] !== pi) { g = z[j] - zi; if (g > 2.2) ol = true; else if (g > 0.3) v -= 0.8; }
                j = i - W; if (j >= 0 && m[j] && p[j] !== pi) { g = z[j] - zi; if (g > 2.2) ol = true; else if (g > 0.3) v -= 0.8; }
                j = i + W; if (j < n && m[j] && p[j] !== pi && z[j] - zi > 2.2) ol = true;
                if (!ol) { j = i - W * 2; if (j >= 0 && m[j] && p[j] !== pi && z[j] - zi > 2.2) v -= 1.1; }
            }
            ix[k] = mt * 8 + (ol ? 0 : clamp(flo(v), 0, LEN[mt])); out[k] = LUT[ix[k]];
        }
        if (!bare) for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) { if (ix[k]) continue; const c = (y + 1 < h && ix[k + w]) || (y && ix[k - w]) || (x && ix[k - 1]) || (x + 1 < w && ix[k + 1]); if (c) out[k] = OUT[c]; }
        for (let k = 0; k < D.length; k += 3) { const x = D[k] + this.ox - x0, y = D[k + 1] + this.oy - y0; if (x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = ink(D[k + 2]); }
        if (pool.length < 4) pool.push(this.b); this.b = this.z = this.t = this.m = this.p = null; return { w, h, px: out, fx: this.ox - x0, fy: this.oy - y0, cut: x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1 };   // fx, fy = pé do bicho dentro do recorte
    };
    /* imagem pronta -> canvas (na memória comum, como PX.Buf) */
    function toCanvas(r) { const cv = document.createElement('canvas'); cv.width = r.w; cv.height = r.h; cv.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer), r.w, r.h), 0, 0); return cv; }

    /* ---------- pernas e passos ---------- */
    function step(ph, S, lift, duty) { ph = ((ph % 1) + 1) % 1; if (ph < duty) return { x: S / 2 - S * ph / duty, up: 0, a: 0 }; const u = (ph - duty) / (1 - duty); return { x: -S / 2 + S * ez(u), up: lift * sin(PI * Math.pow(u, 0.85)), a: sin(PI * u) }; }
    function ik(hx, hy, fx, fy, l1, l2, bend) { let dx = fx - hx, dy = fy - hy, d = hyp(dx, dy); const mx = l1 + l2 - 0.05; if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; } if (d < 0.01) d = 0.01; const a = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), h = sqrt(max(0, l1 * l1 - a * a)), ux = dx / d, uy = dy / d; return [hx + ux * a - uy * h * bend, hy + uy * a + ux * h * bend, hx + dx, hy + dy]; }
    /* quadril -> joelho -> tornozelo -> pata com garras. L: { l: [coxa, canela, pé], r: [quadril, joelho, tornozelo, pata], bend, foot: inclinação do pé, toe, claw, heel } */
    SP.leg = function (hip, foot, L, o) {
        const up = foot.up || 0, an = (L.foot || 0.5) + (foot.a || 0) * 0.7, fx = foot.x, fy = -L.r[3] * 0.9 - up, ax = fx - sin(an) * L.l[2], ay = fy - cos(an) * L.l[2], k = ik(hip[0], hip[1], ax, ay, L.l[0], L.l[1], L.bend), z = hip[2], id = ++this.pid, dk = o.dark || 0;
        const mm = { m: o.m, dark: dk, scale: o.scale, lava: o.lava, id }, m0 = { m: o.m, dark: dk, id, lava: o.lava };
        this.chain([[hip[0], hip[1], z - 1, L.r[0]], [lerp(hip[0], k[0], 0.5), lerp(hip[1], k[1], 0.5), z + 1, lerp(L.r[0], L.r[1], 0.4)], [k[0], k[1], z + 1.5, L.r[1]]], mm);
        this.chain([[k[0], k[1], z + 1.5, L.r[1]], [lerp(k[0], k[2], 0.35), lerp(k[1], k[3], 0.35), z + 1.6, L.r[1] * 0.95], [k[2], k[3], z + 1.5, L.r[2]]], m0);
        this.chain([[k[2], k[3], z + 1.5, L.r[2]], [fx, fy, z + 2, L.r[3]]], { m: o.m, dark: dk, id });
        const t = L.toe || 3, dr = foot.a ? foot.a * 0.6 : 0, ca = cos(dr), sa = sin(dr), nt = L.nt || 3, r3 = L.r[3];
        for (let i = 0; i < nt; i++) { const q = i - 0.6, r = r3 * 0.62, x0 = fx + q * r3 * 0.55, zz = z + 3 + (nt - i) * 0.6, X = (d, h) => [x0 + d * ca - h * sa, fy + d * sa + h * ca], a = X(0, r3 * 0.3), b = X(t * 0.75, r3 * 0.9 - r), c = X(t * 1.05 + 0.4, r3 * 0.9 - r + 0.4), e = X(t * 1.05 + (L.claw || 2.4), r3 * 0.9 + 0.1);
            this.chain([[a[0], a[1], zz, r], [b[0], b[1], zz, r]], { m: o.m, dark: dk - 0.3, id }); this.chain([[c[0], c[1], zz + 0.8, min(r, 1.25)], [e[0], e[1], zz + 0.8, 0.5]], { m: 'claw', dark: dk * 0.7 }); }
        if (L.heel) this.chain([[fx - 1, fy, z + 2, r3 * 0.5], [fx - L.heel, fy + r3 * 0.6, z + 2, 0.5]], { m: 'claw', dark: dk * 0.7 });
        if (L.spur) this.chain([[k[0] - 1, k[1], z + 2, 1.6], [k[0] - L.spur * 0.8, k[1] - L.spur * 0.7, z + 2, 0.5]], { m: 'spine', dark: dk * 0.7 });
        return k;
    };
    /* espinhos na linha do dorso de uma corrente já desenhada */
    SP.spines = function (S, from, to2, gap, h, o) {
        const L = S[S.length - 1][4]; let nx = from * L, i = 0, n = 0;
        while (i < S.length && nx <= to2 * L) { while (i < S.length && S[i][4] < nx) i++; if (i >= S.length) break; const q = S[i], u = (nx / L - from) / (to2 - from), hh = typeof h === 'function' ? h(u, n) : h; if (hh > 0) { const px = q[6], py = -q[5], bx = q[0] + px * (q[3] - 1.2), by = q[1] + py * (q[3] - 1.2), w = (o.w || 0.42) * hh + 0.8, lean = o.lean == null ? 0.7 : o.lean, tx = q[0] + px * (q[3] + hh) - q[5] * hh * lean, ty = q[1] + py * (q[3] + hh) - q[6] * hh * lean;
            const a = [bx - q[5] * w, by - q[6] * w], b = [bx + q[5] * w, by + q[6] * w], id = ++this.pid, z = q[2] + (o.dz || 0) + n * 0.01; this.poly([a, b, [tx, ty]], z - 0.5, o.m || 'spine', o.tone || 3.2, { id, dark: o.dark, cov: 4 }); this.poly([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [tx, ty]], z - 0.4, o.m || 'spine', (o.tone || 3.2) + 2, { id, dark: o.dark, cov: 4 }); }
            nx += typeof gap === 'function' ? gap(u) : gap; n++; }
    };
    /* peças da cabeça: polígonos em coordenadas próprias, girados e postos no lugar */
    SP.local = function (x, y, ang, k, z, fl, tn) {   // tn: cabeça de frente ou de costas virada um pouco para o lado
        const c = cos(ang) * k, s = sin(ang) * k, me = this, id = ++me.pid, f = fl || 1, T = tn && !RETO ? (p) => [x + (p[0] * (p[0] > 0 ? 0.82 : 1.06) + (p[1] + 3) * tn) * k, y + p[1] * k] : (p) => [x + (p[0] * c - p[1] * s) * f, y + p[0] * s + p[1] * c];
        return { T, id, z, k, poly: (P, mat, tone, dz, o) => me.poly(P.map(T), z + (dz || 0), mat, tone, Object.assign({ id, cov: 5 }, o)), chain: (P, o, dz) => me.chain(P.map((q) => { const t = T(q); return [t[0], t[1], z + (dz || 0) + (q[3] || 0), q[2] * k]; }), o), dot: (px, py, col) => { const t = T([px, py]); me.dot(t[0], t[1], col); } };
    };

    /* ---------- asa em 3D [frente, fora, cima], projetada para a vista ----------
       pose = [sw braço, th braço, sw antebraço, th antebraço, (sw, th, comprimento) de cada dedo x4]: sw = quanto varre para trás, th = elevação (graus) */
    const RAD = PI / 180, dir = (sw, th) => [-sin(sw * RAD), cos(sw * RAD) * cos(th * RAD), cos(sw * RAD) * sin(th * RAD)];
    /* De frente e de costas o bicho não fica chapado para a câmera: ele vira TURN para o lado, como o corpo de lado visto por outro ângulo.
       Assim a asa dobrada, o pescoço, os chifres e a cauda são os mesmos da vista de lado. tl = quanto a distância sobe ou desce na tela */
    const YAW = 0.5, TURN = 0.52, CT = cos(TURN), ST = sin(TURN), ftX = (f, o) => f * ST - o * CT, ftD = (f, o) => f * CT + o * ST, bkX = (f, o) => f * ST + o * CT, bkD = (f, o) => o * ST - f * CT;
    const WV = { side: (f, o, h) => [f - o * (o > 0 ? 0.5 : 0.3), -h * 0.95 + o * 0.24], ride: (f, o, h) => [f - o * (o > 0 ? 0.5 : -0.2), -h * 0.95 + o * 0.24], front: (f, o, h, a, t) => { if (RETO) return [o, -h * 0.9 + f * 0.72]; const c = cos(t), s = sin(t); return [f * s - o * c, -h * 0.93 + (f * c + o * s) * lerp(0.16, 0.66, a)]; }, back: (f, o, h, a, t) => { if (RETO) return [o, -h * 0.9 - f * 0.72]; const c = cos(t), s = sin(t); return [f * s + o * c, -h * 0.93 + (o * s - f * c) * lerp(0.34, 0.66, a)]; } };
    /* RETO: estátua, troféus e murais (dragondecor.js) olham bem para a frente, sem virar o corpo */
    let RETO = false; const reto = (fn) => { const v = RETO; RETO = true; try { return fn(); } finally { RETO = v; } }, VF = (f, o, h) => [o, -h + f * 0.42, f], VB = (f, o, h) => [o, -h - f * 0.42, -f];
    const VIEW = { side: (f, o, h) => [f - o * YAW, -h + o * 0.2, o], front: (f, o, h) => RETO ? VF(f, o, h) : [ftX(f, o), -h + ftD(f, o) * 0.42, ftD(f, o)], back: (f, o, h) => RETO ? VB(f, o, h) : [bkX(f, o), -h + bkD(f, o) * 0.42, bkD(f, o)] }; VIEW.ride = VIEW.side;   // ride: com cavaleiro, a asa de longe abre para trás e não fica atrás dele
    /* S = ombro em 3D, H = onde o couro prende no corpo (3D), sd = lado (1 perto, -1 longe), R = tamanho */
    function wingPts(view, S, H, sd, R, P, air, ride, wf) {   // air: 0 dobrada no chão .. 1 aberta no ar (só muda de frente e de costas); no chão cada asa cai para o seu lado
          // a asa é vista um pouco mais de cima que o corpo (WV), para o couro aparecer
        const add = (p, d, k) => [p[0] + d[0] * k, p[1] + sd * d[1] * k, p[2] + d[2] * k], E = add(S, dir(P[0], P[1]), R * 0.32), W = add(E, dir(P[2], P[3]), R * 0.38), T = [4, 7, 10, 13].map((i) => add(W, dir(P[i], P[i + 1]), R * P[i + 2])), s0 = VIEW[view](S[0], S[1], S[2]), a = air == null ? 1 : air, tn = lerp(view === 'front' ? (sd > 0 ? TURN + 0.1 : max(-0.6, 0.5 - 3.2 * max(0, (wf || 0) - 0.15))) : sd > 0 ? (ride ? -0.14 : -0.1) : TURN + (ride ? 0.1 : 0.06), view === 'back' && ride && sd > 0 ? -0.12 : 0.16, a), v = (p) => { const q = WV[view](p[0] - S[0], p[1] - S[1], p[2] - S[2], a, tn); return [s0[0] + q[0], s0[1] + q[1]]; };
        return { S: s0, E: v(E), W: v(W), T: T.map(v), H: VIEW[view](H[0], H[1], H[2]) };
    }
    const mixP = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
    /* batida: u em voltas; 0 = asa no alto. A descida é aberta e forte; na subida o punho puxa, os dedos caem e a asa fecha um pouco. A = amplitude, m = altura média */
    function flap(u, A, m) {
        const p = TAU * u + 0.35 * sin(TAU * u), f = max(0, -sin(p - 0.25)), fo = 0.6 * f, e0 = m + A * cos(p), e1 = m * 0.95 + A * 0.95 * cos(p - 0.5) + 6 * f, e2 = m * 0.95 + A * 1.15 * cos(p - 0.95) - 16 * f, lag = sin(p - 1), tw = sin(p - 0.35), P = [22 + 34 * fo, e0, -14 - 34 * fo, e1];
        [[2, 0.8], [36, 0.9], [66, 0.88], [94, 0.72]].forEach((g, i) => { P.push(g[0] + fo * (34 - g[0] * 0.1), e2 - i * 3 * lag + i * 7 * tw, g[1]); }); return P;   // a borda de trás sobe na descida e cai na subida, porque o ar empurra o couro
    }

    PX.DK = { TURN, reto, isReto: () => RETO, Scene, ramp, step, ik, smooth, mix, clamp, lerp, ez, seg, hsl, rgb, hex, ink, h2, crack, VIEW, wingPts, mixP, flap, toCanvas, outline, TAU, PI };
})(typeof window !== 'undefined' ? window : globalThis);
/* ============================================================ esqueleto de quatro patas: parado, andando, correndo, decolando, voando, pairando, pousando e atacando */
(function (root) {
    'use strict';
    const PX = root.PX, K = PX && PX.DK; if (!K) return; const { Scene, ramp, step, ik, mix, clamp, lerp, ez, seg, VIEW, wingPts, mixP, flap, h2, PI, TAU } = K, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
    const TEETH = ['#8a7a70', '#a89888', '#cfc2ac', '#e6dcc6', '#f6f0e0', '#fffaf0', '#ffffff', '#ffffff'];
    const FIRE = ['#7a1408', '#c22c0c', '#ee5a14', '#ff8a1e', '#ffb52e', '#ffd84a', '#fff09a', '#fffbe0'], ICE = ['#1c4a8a', '#2f78c8', '#52a8ea', '#84ccf8', '#b0e6ff', '#d6f6ff', '#f0fdff', '#ffffff'], VIO = ['#2c0a52', '#54148e', '#8424d0', '#ae48f4', '#cc78ff', '#e4a8ff', '#f6dcff', '#ffffff'];
    const mats = (o) => { const R = { teeth: TEETH, mouth: ramp('#7a1a26'), tongue: ramp('#d85a5a'), fire: FIRE, lava: FIRE, eye: FIRE, breath: FIRE }; for (const k in o) R[k] = Array.isArray(o[k]) ? o[k] : ramp(o[k]); return R; };
    const REST = [42, 70, -11, 86, 74, 80, 0.45, 88, 0, 0.84, 67, -78, 1.0, 43, -76, 0.96], HALF = [40, 40, -11, 60, 58, 50, 0.62, 74, 8, 0.92, 72, -44, 1.0, 58, -66, 0.94], UPW = [24, 74, -8, 84, 10, 72, 0.8, 42, 66, 0.92, 72, 40, 0.92, 88, 10, 0.8];   // asa recolhida no chão, meio aberta e erguida

    /* ---------- esqueletos: [frente, altura, raio] ---------- */
    const SK = {
        adult: { tail: [[-79, 26, 1], [-70, 16, 2.2], [-56, 11, 3.6], [-42, 15, 5.4], [-30, 25, 8]], hip: [-17, 31, 11.5], mid: [-2, 31.5, 12.2], ch: [15, 35, 13.2], nb: [25, 45, 10.2], n2: 7.6, n3: 6.2, n4: 5.6, hd: [41, 75], sh: [9, 44, 5], wh: [-20, 36], ho: 6.5, HL: { l: [16, 15, 10], r: [10, 5.4, 3.3, 3.3], bend: -1, foot: 0.55, toe: 3.6, claw: 3, heel: 4 }, FL: { l: [14, 14, 6], r: [7.5, 4.6, 3.4, 3.4], bend: 1, foot: -0.15, toe: 3.6, claw: 3 }, hx: -19, fx: 13, plate: 4, scale: 5, S: 16, lift: 4.5, G: 28 },
        lean: { tail: [[-78, 34, 0.9], [-70, 22, 1.8], [-57, 15, 2.8], [-43, 18, 4.2], [-29, 28, 6.2]], hip: [-16, 34, 9], mid: [-2, 34.5, 9.2], ch: [14, 38, 10.2], nb: [23, 47, 7.8], n2: 5.8, n3: 4.8, n4: 4.6, hd: [38, 77], sh: [8, 45, 4.4], wh: [-18, 38], ho: 5.4, HL: { l: [17, 16, 11], r: [8, 4.4, 2.6, 2.7], bend: -1, foot: 0.55, toe: 3.4, claw: 2.8, heel: 4 }, FL: { l: [16, 15, 7], r: [6, 3.7, 2.7, 2.8], bend: 1, foot: -0.15, toe: 3.4, claw: 2.8 }, hx: -18, fx: 13, plate: 3.6, scale: 4.6, S: 18, lift: 5.5, G: 30 },
        heavy: { tail: [[-82, 17, 3], [-70, 11, 4], [-57, 10, 5.4], [-43, 14, 7.4], [-30, 24, 10]], hip: [-17, 30, 13], mid: [-2, 32, 14.4], ch: [15, 36, 15.6], nb: [27, 44, 12.4], n2: 10, n3: 8.4, n4: 7.4, hd: [47, 60], sh: [8, 47, 6], wh: [-20, 38], ho: 8, HL: { l: [14, 14, 9], r: [12, 7, 4.8, 4.6], bend: -1, foot: 0.45, toe: 4.4, claw: 3.4, heel: 0 }, FL: { l: [14, 13, 6], r: [9.6, 6.4, 5, 5], bend: 1, foot: -0.1, toe: 4.4, claw: 3.4 }, hx: -19, fx: 15, plate: 5, scale: 6, S: 14, lift: 4, G: 24 },
        baby: { tail: [[-39, 19, 0.8], [-34, 12, 1.4], [-27, 8, 2.2], [-20, 9, 3.4], [-14, 13, 5]], hip: [-8, 16, 7.4], mid: [0, 16.4, 8], ch: [8, 18, 7.8], nb: [13, 23, 6.2], n2: 5.4, n3: 5, n4: 4.8, hd: [20, 35], sh: [4, 23, 3.4], wh: [-9, 19], ho: 4.6, HL: { l: [7.4, 7, 4.6], r: [5.6, 3.4, 2.4, 2.4], bend: -1, foot: 0.5, toe: 2.2, claw: 1.8, heel: 0 }, FL: { l: [6.6, 6.4, 3], r: [4.4, 3, 2.3, 2.4], bend: 1, foot: -0.1, toe: 2.2, claw: 1.8 }, hx: -9, fx: 8.5, plate: 2.8, scale: 3.8, S: 9, lift: 3, G: 15 },
        kid: { tail: [[-52, 27, 0.8], [-45, 17, 1.5], [-36, 11, 2.4], [-27, 12, 3.6], [-18, 18, 5]], hip: [-10, 21, 7.2], mid: [0, 21.6, 7.6], ch: [10, 24, 7.8], nb: [16, 30, 6], n2: 4.8, n3: 4.4, n4: 4.2, hd: [25, 46], sh: [6, 29, 3.4], wh: [-11, 24], ho: 4.6, HL: { l: [10.4, 10, 6.4], r: [5.8, 3.4, 2.2, 2.3], bend: -1, foot: 0.55, toe: 2.6, claw: 2.2, heel: 2 }, FL: { l: [9.6, 9.4, 4.4], r: [4.5, 2.9, 2.2, 2.4], bend: 1, foot: -0.15, toe: 2.6, claw: 2.2 }, hx: -11, fx: 9, plate: 3, scale: 4, S: 12, lift: 4, G: 20 },
        wyv: { wy: 1, tail: [[-84, 36, 0.8], [-75, 25, 1.6], [-62, 17, 2.6], [-48, 17, 3.8], [-33, 25, 5.6]], hip: [-17, 33, 8.8], mid: [-3, 36, 9.4], ch: [12, 38, 10.4], nb: [21, 47, 7.6], n2: 5.6, n3: 4.9, n4: 4.6, hd: [42, 68], sh: [12, 42, 5], wh: [-20, 33], ho: 6, HL: { l: [17, 17, 11], r: [9, 4.6, 2.8, 2.8], bend: -1, foot: 0.6, toe: 4.4, claw: 3.2, heel: 5 }, FL: { l: [14, 14, 6], r: [7, 4, 3, 3] }, hx: -17, fx: 25, plate: 3.6, scale: 4.6, S: 19, lift: 5, G: 28 }
    };

    /* ---------- poses ----------
       y altura do corpo · pit focinho para cima (rad) · leg: { x, up, a } de cada pata (nf, ff frente perto/longe; nh, fh trás) · hd deslocamento da cabeça · ha ângulo da cabeça · jaw boca · tl quanto a cauda sobe · tw onda da cauda · wing pose da asa */
    const LEGS = ['nf', 'ff', 'nh', 'fh'];
    function stand(S) { const L = {}; LEGS.forEach((n) => { L[n] = { x: n[1] === 'f' ? S.fx : S.hx, up: 0, a: 0 }; }); return L; }
    /* patas recolhidas no voo; hang 0 = recolhida .. 1 = pendurada para pousar */
    function tuck(S, y, sw, hang) {
        const f = S.FL.l[0] + S.FL.l[1], h = S.HL.l[0] + S.HL.l[1] + S.HL.l[2], L = {};
        LEGS.forEach((n, i) => { const fr = n[1] === 'f', w = sin(sw + i * 0.9) * 0.9; L[n] = fr ? { x: S.ch[0] + lerp(-f * 0.08, f * 0.22, hang) + (i & 1) * 2, up: S.ch[1] + y - lerp(f * 0.62, f * 0.86, hang) - S.FL.r[0] * 0.3 + w, a: lerp(1.5, 0.9, hang) } : { x: S.hip[0] + lerp(-h * 0.74, -h * 0.16, hang) + (i & 1) * 2, up: S.hip[1] + y - lerp(h * 0.2, h * 0.66, hang) + w, a: lerp(2.3, 1, hang) }; }); return L;
    }
    const POSE = {
        idle(C, S, f) {
            const p = TAU * f, br = sin(p), P = { y: br * 0.6, pit: 0, leg: stand(S), hd: [sin(p - 0.8) * 0.8, br * 1.1], ha: sin(p - 0.5) * 0.03, jaw: 0, tl: 0, tw: [p, 1.1], br, wing: mixP(REST, HALF, 0.06 + 0.07 * (0.5 + 0.5 * sin(p - 0.7))), wf: 0.05 + 0.06 * sin(p - 0.7), blink: f > 0.86 && f < 0.94 };
            return P;
        },
        walk(C, S, f) {
            const p = TAU * f, st = (o) => step(f + o, S.S, S.lift, 0.62), P = { y: sin(p * 2) * 0.9, pit: sin(p * 2 + 0.8) * 0.012, leg: {}, hd: [sin(p * 2 - 0.6) * 1, -sin(p * 2 - 0.5) * 0.9], ha: 0.03 * sin(p * 2), jaw: 0, tl: 0, tw: [p, 1.7], br: 0, wing: mixP(REST, HALF, 0.1 + 0.08 * sin(p * 2 - 0.9)), wf: 0.1 + 0.05 * sin(p * 2 - 0.9) };
            [['nh', 0], ['nf', 0.27], ['fh', 0.5], ['ff', 0.77]].forEach((q) => { const s = st(q[1]); P.leg[q[0]] = { x: (q[0][1] === 'f' ? S.fx : S.hx) + s.x, up: s.up, a: s.a }; }); return P;
        },
        run(C, S, f) {   // galope no chão: atrás empurra, frente recebe; as asas meio abertas dão equilíbrio
            const p = TAU * f, P = { y: -1 + 3.2 * sin(p - 1.9) * (S.G / 28), pit: 0.09 * sin(p - 0.5), leg: {}, hd: [6 * S.G / 28 + 1.6 * sin(p), -7 * S.G / 28 - 2 * sin(p - 0.6)], ha: -0.04 * sin(p), jaw: 0, tl: 0.35, tw: [p, 1.5], br: 0, wing: mixP(HALF, UPW, 0.18 + 0.2 * sin(p - 1.2)), wf: 0.34 + 0.12 * sin(p - 1.2) };
            [['nh', 0], ['fh', 0.1], ['nf', 0.46], ['ff', 0.57]].forEach((q) => { const s = step(f - q[1], S.G, S.lift * 1.7, 0.38); P.leg[q[0]] = { x: (q[0][1] === 'f' ? S.fx + 1 : S.hx + 1) + s.x, up: s.up, a: s.a * 1.2 }; }); return P;
        },
        take(C, S, f) {   // agacha, empurra com as patas de trás e bate as asas de uma vez
            const A = POSE.run(C, S, 0.02), F = POSE.fly(C, S, 0), cr = ez(seg(f, 0, 0.22)) * (1 - ez(seg(f, 0.26, 0.42))), up = ez(seg(f, 0.26, 0.6)), out = ez(seg(f, 0.62, 1)), s = S.G / 28, L = stand(S), T = tuck(S, F.y, 0, 0.25);
            LEGS.forEach((n) => { const h = n[1] === 'h', k = ez(h ? seg(f, 0.4, 0.8) : seg(f, 0.26, 0.6)), g = L[n]; L[n] = { x: lerp(g.x - (h ? up * 9 * s : 0), T[n].x, k), up: lerp(h ? up * 6 * s : 0, T[n].up, k), a: lerp(h ? up * 1.1 : 0, T[n].a, k) }; });
            const w = f < 0.26 ? mixP(HALF, UPW, ez(seg(f, 0.02, 0.24))) : f < 0.62 ? mixP(UPW, flap(lerp(0.04, 0.5, ez(seg(f, 0.26, 0.62))), C.fa + 12, 14), seg(f, 0.26, 0.34)) : flap(lerp(0.5, 1, ez(seg(f, 0.62, 1))), lerp(C.fa + 12, C.fa, out), lerp(14, C.fm, out));
            return { y: -5.5 * s * cr + lerp(A.y * (1 - ez(seg(f, 0, 0.15))), F.y, up), pit: -0.1 * cr + 0.3 * up * (1 - out) + F.pit * out, leg: L, hd: [lerp(3 * s, F.hd[0], out) + 3 * s * up * (1 - out), lerp(-6 * s * cr, F.hd[1], out) + 5 * s * up * (1 - out)], ha: lerp(-0.12 * up, F.ha, out), jaw: 0.25 * up * (1 - out), tl: lerp(0.2, F.tl, up), tw: [f * 5, 1.2], br: 0, wing: w, wf: lerp(0.34, 1, seg(f, 0, 0.2)), air: ez(seg(f, 0.02, 0.24)) };
        },
        fly(C, S, f) {   // cruzeiro: pescoço esticado, patas recolhidas, a cauda segue o corpo com atraso
            const p = TAU * f, s = S.G / 28, y = -cos(p - 0.7) * 2.4 * s; return { y: y + 2 * s, pit: 0.05 + 0.03 * sin(p - 0.9), leg: tuck(S, y + 2 * s, p, 0), hd: [9 * s, -13 * s + sin(p - 1.9) * 1.6 * s], ha: 0.02 - 0.03 * sin(p - 1.4), jaw: 0, tl: 0.75, tw: [p, 1.5], br: 0, wing: flap(f, C.fa, C.fm), air: 1 };
        },
        hover(C, S, f) {   // pairando: corpo mais em pé, batida mais funda, patas penduradas
            const p = TAU * f, s = S.G / 28, y = -cos(p - 0.7) * 3 * s; return { y: y + 3 * s, pit: 0.2 + 0.03 * sin(p - 0.9), leg: tuck(S, y + 3 * s, p, 0.65), hd: [0, -4 * s + sin(p - 1.9) * 1.6 * s], ha: 0.12 - 0.03 * sin(p - 1.4), jaw: 0, tl: 0.15, tw: [p, 1.6], br: 0, wing: flap(f, C.fa + 5, C.fm + 6), air: 1 };
        },
        air(C, S, f, h) {   h = h || 0;   // h: 0 = cruzeiro .. 1 = pairando
            const a = POSE.fly(C, S, f), b = POSE.hover(C, S, f); if (h <= 0) return a; if (h >= 1) return b; const L = {}; LEGS.forEach((n) => { L[n] = { x: lerp(a.leg[n].x, b.leg[n].x, h), up: lerp(a.leg[n].up, b.leg[n].up, h), a: lerp(a.leg[n].a, b.leg[n].a, h) }; });
            return Object.assign({}, a, { y: lerp(a.y, b.y, h), pit: lerp(a.pit, b.pit, h), leg: L, hd: [lerp(a.hd[0], b.hd[0], h), lerp(a.hd[1], b.hd[1], h)], ha: lerp(a.ha, b.ha, h), tl: lerp(a.tl, b.tl, h), wing: mixP(a.wing, b.wing, h) });
        },
        land(C, S, f) {   // freia com as asas abertas, estica as patas, toca o chão, dobra os joelhos e recolhe as asas
            const H = POSE.hover(C, S, 0), I = POSE.idle(C, S, 0), dn = ez(seg(f, 0, 0.5)), tch = ez(seg(f, 0.42, 0.62)), cr = sin(PI * seg(f, 0.5, 0.84)), ed = ez(seg(f, 0.62, 1)), s = S.G / 28, L = {}, G = stand(S), T = tuck(S, H.y, 0, 0.65 + 0.35 * dn);
            LEGS.forEach((n) => { const h = n[1] === 'h', k = ez(h ? seg(f, 0.3, 0.52) : seg(f, 0.42, 0.64)); L[n] = { x: lerp(T[n].x + (h ? 5 * s * dn : 3 * s * dn), G[n].x, k), up: lerp(T[n].up, 0, k), a: lerp(T[n].a * (1 - dn * 0.6), 0, k) }; });
            const w = f < 0.5 ? flap(lerp(0, 0.62, seg(f, 0, 0.5)), C.fa + 8, C.fm + 14) : mixP(flap(0.62, C.fa + 8, C.fm + 14), REST, ez(seg(f, 0.5, 0.95)));
            return { y: lerp(H.y, 0, tch) - 4.5 * s * cr, pit: lerp(H.pit + 0.1 * dn, 0, tch), leg: L, hd: [lerp(H.hd[0], I.hd[0], ed), lerp(H.hd[1], I.hd[1], ed) - 4 * s * cr], ha: lerp(H.ha, 0, ed), jaw: 0, tl: lerp(H.tl, 0, tch), tw: [f * 4, 1.3], br: 0, wing: w, air: 1 - ez(seg(f, 0.48, 0.74)) };
        },
        atk(C, S, f) {   // recolhe o pescoço, abre as asas e dispara com a boca aberta (-1 recolhe .. 1 dá o bote)
            const A = f < 0.32 ? -ez(f / 0.32) : f < 0.46 ? lerp(-1, 1, ez((f - 0.32) / 0.14)) : f < 0.76 ? 1 : lerp(1, 0, ez((f - 0.76) / 0.24)), s = S.G / 28, a = max(0, A), b = max(0, -A), L = stand(S); L.nf.x += a * 3 * s; L.nf.up = b * 2 * s; L.nf.a = b * 0.4;
            return { y: b * 1.5 - a * 1.5, pit: b * 0.09 - a * 0.06, dx: a * 4 * s - b * 3 * s, leg: L, hd: [a * 13 * s - b * 9 * s, -a * 19 * s + b * 3 * s], ha: a * 0.1 - b * 0.16, jaw: a, glow: b * 0.8 + a, fire: f > 0.4 && f < 0.8 ? sin(PI * seg(f, 0.38, 0.86)) : 0, ft: f, tl: 0.1 + b * 0.2, tw: [f * 6, 1.4], br: b, wing: mixP(mixP(REST, HALF, 0.12), UPW, 0.35 * b + 0.8 * a), wf: 0.4 * b + a };
        },
        fatk(C, S, f) { const G = POSE.atk(C, S, f), H = POSE.hover(C, S, f), s = S.G / 28, a = max(0, G.jaw); return Object.assign(H, { dx: G.dx, hd: [G.hd[0], G.hd[1] * 0.8 - 4 * s], ha: G.ha + 0.18 * a, jaw: G.jaw, glow: G.glow, fire: G.fire, ft: f, pit: H.pit + G.pit }); }
    };
    const LOOPS = { idle: 16, walk: 12, run: 12, take: 12, fly: 12, hover: 12, land: 12, atk: 10, fatk: 10 };

    /* ---------- desenho ---------- */
    function rig(C, P, view, part) {   // part: 'back' ou 'front' = só o que fica atrás ou na frente do cavaleiro (dragonmount.js)
        const S = SK[C.sk], side = view === 'side', front = view === 'front', B = new Scene(C.W, C.H, side ? C.ox : C.W >> 1, C.oy, C.k), V0 = VIEW[view], cp = cos(P.pit), spt = sin(P.pit), py = S.mid[1], dx = P.dx || 0;
        const R = (f, h) => [f * cp - (h - py) * spt + dx * clamp((f + 20) / 35, 0, 1), py + f * spt + (h - py) * cp + P.y], v = (f, o, h, r, rot) => { const q = rot === false ? [f, h] : R(f, h), u = V0(q[0], o, q[1]); u.push(r); return u; }, dk = (far) => (side && far ? 1.6 : 0);
        const sc = C.scale === 0 ? 0 : C.scale || S.scale, skin = { m: 'main', scale: sc, lava: C.lava, lm: C.lm }, base = side ? Object.assign({ belly: 'belly', bw: C.bw || 0.5, plate: S.plate }, skin) : skin;
        const glow = P.glow || 0, seam = side && (C.ember || glow) ? { fn: (e) => { if (e.v > (C.bw || 0.5) && e.f > 0.5) { const g = ((e.s + (e.v - 0.5) * 2) % (S.plate) + S.plate) % S.plate, k = (C.ember || 0) + glow; if (g < 1 && k > 0.25) return { m: 'lava', tone: clamp(1.6 + k * 3.4 - abs(e.f - 0.72) * 6, 1, 6) }; } return null; } } : null;
        const bly = front ? { fn: (e) => ((K.isReto() ? abs(e.x + 0.5) < e.r * 0.6 * C.k + 0.5 : abs(e.nx - 0.42) < 0.5 && e.ny > -0.4 && e.nz > 0.1) && e.f < (glow > 0.3 ? 0.2 : 0.72) ? { m: 'belly', tone: e.tone + 0.8 - (((e.y % 4) + 4) % 4 === 0 ? 1.6 : 0) } : null) } : null;
        const ch = (P2, o) => B.chain(P2, Object.assign({}, base, seam, o));
        /* perna: dobra no plano do corpo e só depois vai para a vista */
        const leg = (n, sd) => {
            if (S.wy && n[1] === 'f') return;
            const fr = n[1] === 'f', L = fr ? S.FL : S.HL, far = sd < 0, J = fr ? S.ch : S.hip, q = R(J[0] - 1, J[1] - (fr ? 7 : 4) * J[2] / 13), ft = P.leg[n], x = ft.x + (side && far ? (fr ? 9 : 8) * S.G / 28 : 0), jx = q[0] + (side && far ? 6 * S.G / 28 : 0), o = S.ho * (fr ? 0.95 : 1), z0 = side ? (far ? -15 : 9) : 0, d = dk(far);
            if (side) { B.leg([jx, -q[1], z0], { x: x - sd * 0, up: ft.up, a: ft.a }, L, { m: 'main', dark: d, scale: far ? 0 : sc, lava: C.lava }); return; }
            const an = (L.foot || 0.5) + ft.a * 0.7, r3 = L.r[3], ay = r3 * 0.9 + ft.up + cos(an) * L.l[2], ax = x - sin(an) * L.l[2], kn = ik(q[0], -q[1], ax, -ay, L.l[0], L.l[1], L.bend), W = (f, h, k) => V0(f, sd * (o + k), h), h0 = W(q[0], q[1], 0), k0 = W(kn[0], -kn[1], 2.4), a0 = W(kn[2], -kn[3], 1.4), f0 = W(x, r3 * 0.9 + ft.up, 1), id = ++B.pid, zz = front ? 4 : 0, sk = { m: 'main', scale: sc, id, lava: C.lava };
            B.chain([[h0[0], h0[1], h0[2] + zz, L.r[0] * 0.92], [k0[0], k0[1], k0[2] + zz, L.r[1]]], sk); B.chain([[k0[0], k0[1], k0[2] + zz, L.r[1]], [a0[0], a0[1], a0[2] + zz, L.r[2]], [f0[0], f0[1], f0[2] + zz + 1, r3]], { m: 'main', id });
            for (let i = -1; i < 2; i++) { const tx = f0[0] + i * r3 * 0.75, ty = f0[1] + r3 * 0.35, rr = r3 * 0.55; B.chain([[tx, ty, f0[2] + zz + 2.4, rr], [tx + i * 0.6, ty + rr * 0.7, f0[2] + zz + 2.6, rr]], { m: 'main', id, dark: -0.2 }); if (front) B.chain([[tx + i * 0.8, ty + rr * 1.3, f0[2] + zz + 3.4, min(rr, 1.15)], [tx + i * 1.1, ty + rr * 1.3 + (L.claw || 2) * 0.7, f0[2] + zz + 3.4, 0.5]], { m: 'claw' }); }
        };
        /* asa: presa no ombro, com o couro até o lombo */
        const wing = (sd) => { if (S.wy) return armWing(sd); const s = C.sh ? R(C.sh[0], C.sh[1]) : R(S.sh[0], S.sh[1]), h = R(S.wh[0], S.wh[1]), far = sd < 0, rd = side && P.sad, w = wingPts(rd ? 'ride' : view, [s[0] + (side && far ? (rd ? -2 : 7) * S.G / 28 : 0), sd * S.sh[2] * (side || K.isReto() ? 1 : part ? 2.15 : 1.8), s[1]], [h[0], sd * 4, h[1]], sd, C.wr, P.wing, P.air || 0, !!part && P.sad, P.wf); B.wing(Object.assign(w, { z: side ? (far ? -22 : 18) : front ? -16 : 6, m: 'mem', b: 'bone', dark: dk(far), r: C.wa || 2.6, claw: C.wc == null ? 5 : C.wc, tip: C.wtip || 0, torn: C.torn || 0, sag: C.sag || 0.2, bow: side ? 0.1 : front && K.isReto() ? -0.08 * sd : 0.08 * sd, scale: 0 })); };
        /* serpe: a asa é o braço dela. No chão ela se apoia no punho, com os dedos dobrados para trás; no ar bate como as outras. P.air mistura as duas */
        const armWing = (sd) => {
            const far = sd < 0, s = R(S.sh[0], S.sh[1]), h = R(S.wh[0], S.wh[1]), sx = s[0] + (side && far ? 7 : 0), F = P.leg[far ? 'ff' : 'nf'], air = P.air || 0, q = C.wr / 66, wo = sd * (S.sh[2] + 9), wx = F.x + (side && far ? 9 : 0), wh = 2.6 + F.up * 1.1; let G = null, A = null;
            if (air < 1) { const k = ik(sx, -s[1], wx, -wh, 25 * q, 31 * q, 1), v = (f, o, hh) => { const u = V0(f, o, hh); return [u[0], u[1]]; }, sp2 = side ? 1 : 0.8, T = [[-54, 66], [-67, 48], [-70, 27], [-57, 11]].map((t, i) => v(wx + t[0] * q * sp2, wo + sd * (7 - i * 1.6 - (side ? 0 : t[0] * q * (front ? (sd > 0 ? 0.35 : 0.06) : 0.6))), wh + t[1] * q * (side ? 1 : 0.86) + F.up * 0.5)); G = { S: v(sx, sd * S.sh[2], s[1]), E: v(k[0], sd * (S.sh[2] + 6), -k[1]), W: v(k[2], wo, -k[3]), T, H: v(h[0], sd * 4, h[1]) }; }
            if (air > 0) A = wingPts(view, [sx, sd * S.sh[2], s[1]], [h[0], sd * 4, h[1]], sd, C.wr, P.wing, 1);
            const w = !A ? G : !G ? A : mixW(G, A, air), z = side ? (far ? -22 : 14) : front ? (air > 0.5 ? -16 : 5) : 6;
            B.wing(Object.assign(w, { z, m: 'mem', b: 'bone', dark: dk(far), r: C.wa || 2.5, claw: 0, tip: C.wtip || 0, torn: C.torn || 0, sag: 0.15, bow: side ? 0.12 : 0.08 * sd }));
            for (let i = 0; i < 2; i++) B.chain([[w.W[0] + 1, w.W[1], z + 4 + i, 1.9], [w.W[0] + (side ? 4 + i * 2 : (i * 2 - 1) * 1.6), w.W[1] + (side ? 0.6 : 1.4), z + 4 + i, 1.4], [w.W[0] + (side ? 7.6 + i * 2.2 : (i * 2 - 1) * 2.6), w.W[1] + (side ? 2 : 4), z + 4 + i, 0.5]], { m: 'claw', dark: dk(far) * 0.7 });
        };
        /* cauda: onda que nasce na base e cresce até a ponta; no voo ela estica para trás */
        const tt = P.tl, tw = P.tw, T = S.tail.map((q, j) => { const i = 4 - j, u = (i + 1) / 5, wv = sin(tw[0] - i * 0.85) * tw[1] * i * 0.7, hT = lerp(q[1], S.hip[1] - 1 - i * 1.2 * S.G / 28, tt); return v(q[0] - (tt * i * 1.2), side ? 0 : sin(tw[0] * 1 - i * 0.7) * i * 1.9 * S.G / 28, hT + wv, q[2] * (C.tr || 1), u < 0.5); });
        const hd = [S.hd[0] + (C.hd ? C.hd[0] : 0) + P.hd[0], S.hd[1] + (C.hd ? C.hd[1] : 0) + P.hd[1]], nr = C.nr || 1, N = [v(S.nb[0], 0, S.nb[1] + P.y * 0.3, S.nb[2] * nr), v(lerp(S.nb[0] + 8 * S.G / 28, hd[0], 0.15), 0, lerp(S.nb[1] + 9 * S.G / 28, hd[1], 0.12), S.n2 * nr)], kk = S.n3 * 1.1, hq = R(hd[0], hd[1]), hv = V0(hq[0], P.hs || 0, hq[1]), N3 = v(hd[0] - kk * 0.75, (P.hs || 0) * 0.85, hd[1] - kk, S.n3 * nr), N4 = [hv[0] + (side ? 1 : 0), hv[1] + 1, hv[2], S.n4 * nr];
        const trunk = [v(S.hip[0], 0, S.hip[1], S.hip[2]), v(S.mid[0], 0, S.mid[1], S.mid[2] + (P.br || 0) * 0.4), v(S.ch[0], 0, S.ch[1], S.ch[2] + (P.br || 0) * 0.5)];
        const dorsal = (Q, a, b, z) => { if (!C.sp) return; if (side) return B.spines(Q, a, b, C.sg || ((u) => 4.6 + 1.5 * sin(u * PI)), C.sp, { lean: C.sl == null ? 0.8 : C.sl, w: C.sw || 0.42, m: C.sm || 'spine' }); if (front) return; const L = Q[Q.length - 1][4]; let nx = a * L; Q.forEach((q) => { if (q[4] < nx || q[4] > b * L) return; nx = q[4] + 4.4; const u = (q[4] / L - a) / (b - a), s = max(1.4, C.sp(clamp(u, 0, 1), 0) * 0.9); B.poly([[q[0] - 1.4, q[1] - q[3] * 0.3], [q[0] + 1.4, q[1] - q[3] * 0.3], [q[0], q[1] - q[3] * 0.3 - s]], q[2] + q[3] + 1.5, C.sm || 'spine', 4.4, { cov: 4 }); }); };
        const tip = (Q) => { const t = Q[0], a = side ? Math.atan2(-t[6], -t[5]) : front ? -PI / 2 : PI / 2 + (Q[0][0] - Q[6][0]) * -0.03; TIPS[C.tip || 'blade'](B, t, a, C, P); };
        const head = () => HEAD[C.head.t](B, hv, P, C, view);
        if (part === 'front') { if (side) wing(1); else if (front) { ch([[N[0][0], N[0][1], N[0][2] + 3, N[0][3]]].concat([N[1], N3, N4].map((q) => [q[0], q[1], q[2] + 4, q[3]])), bly); head(); } else { wing(-1); wing(1); } return B.finish(C.M); }
        if (C.saddle && P.sad !== 0) C.saddle(B, view, (f, o, h, r) => { const q = R(f, h), u = V0(q[0], o, q[1]); u.push(r); return u; }, S);
        if (side) {
            wing(-1); leg('fh', -1); leg('ff', -1); const Q = ch(T.concat(trunk, N, [N3, N4])); dorsal(Q, C.s0 || 0.1, C.s1 || 0.93); tip(Q); leg('nh', 1); leg('nf', 1); if (C.extra) C.extra(B, Q, P, R); if (!part) wing(1); head();
        } else if (front) {
            const Q = ch(T.concat([trunk[0]]), { dark: 1 }); tip(Q); wing(-1); wing(1); leg('nh', 1); leg('fh', -1); ch(trunk, bly); leg('nf', 1); leg('ff', -1); ch([[trunk[2][0], trunk[2][1], trunk[2][2] + 2, trunk[2][3] * 0.9]].concat(N.map((q) => [q[0], q[1], q[2] + 3, q[3]]), [[N3[0], N3[1], N3[2] + 4, N3[3]], [N4[0], N4[1], N4[2] + 4, N4[3]]]), bly); head();
        } else {
            head(); const Q2 = ch([[trunk[2][0], trunk[2][1], trunk[2][2], trunk[2][3] * 0.85]].concat(N, [N3, N4])); dorsal(Q2, 0.15, 0.95); leg('nf', 1); leg('ff', -1); const Q = ch(T.concat(trunk)); leg('nh', 1); leg('fh', -1); dorsal(Q, 0.06, 0.96); tip(Q); if (!part) { wing(-1); wing(1); }
        }
        if (P.fire) breath(B, B.mouth || hv, P, C, view);
        const im = B.finish(C.M); if (part) { const c = S.ch, q = R(c[0] - 1, c[1] + c[2] * 0.96), u = V0(q[0], 0, q[1]); im.seat = [u[0] * C.k, u[1] * C.k]; } return im;
    }
    const mixW = (a, b, k) => { const L = (p, q) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]; return { S: L(a.S, b.S), E: L(a.E, b.E), W: L(a.W, b.W), T: a.T.map((t, i) => L(t, b.T[i])), H: L(a.H, b.H) }; };
    /* sopro: línguas de fogo que nascem finas na boca e abrem; as cores vão do branco ao vermelho com a distância */
    function breath(B, m, P, C, view) {
        const g = B.k, mi = B.mat('breath'), L = (C.bl || 34) * (view === 'side' ? 1 : 0.62) * Math.min(1, P.fire * 1.3), side = view === 'side', an = side ? (C.ba || 0.22) + (P.ha || 0) : view === 'front' ? PI / 2 - 0.45 : -PI / 2 + 0.6, ca = cos(an), sa = sin(an), T = P.ft * 10;
        for (let i = 0; i < L * 1.15; i++) { const u = i / (L * 1.15), w = (1 + u * (C.bw2 || 11) * P.fire) * (u > 0.8 ? 1 - (u - 0.8) * 1.6 : 1); for (let j = -Math.ceil(w); j <= w; j++) { const d = abs(j) / (w + 0.01), n = h2((i * 0.34 - T * 2) | 0, (j * 0.45 + 40) | 0, 5); if (d > 1 || (u > 0.35 && d > 0.55 && n > 0.62) || (u > 0.72 && n > 1.5 - u)) continue; const x = m[0] * g + i * ca - j * sa, y = m[1] * g + i * sa + j * ca; for (let e = 0; e < 2; e++) B.put(Math.floor(x + e * 0.6), Math.floor(y), (view === 'back' ? -90 : 60) + (1 - d), clamp(8 - d * 3.2 - u * 4 + n * 1.2, 0.6, 7.9), mi, 990); } }
    }
    /* ponta da cauda. t = ponto, a = direção */
    const TIPS = {
        blade(B, t, a, C) { const L = B.local(t[0], t[1], a, C.tk || 1, t[2] + 1); L.poly([[-3, 0], [2, -5], [13, -1], [4, 0]], 'spine', 5); L.poly([[-3, 0], [4, 0], [13, -1], [2, 5]], 'spine', 3); },
        spade(B, t, a, C) { const L = B.local(t[0], t[1], a, C.tk || 1, t[2] + 1); L.poly([[-3, 0], [1, -5.4], [5, -4], [13, 0], [4, 0]], 'mem', 5); L.poly([[-3, 0], [4, 0], [13, 0], [5, 4], [1, 5.4]], 'mem', 3); },
        scythe(B, t, a, C) { const L = B.local(t[0], t[1], a, C.tk || 1, t[2] + 1); L.poly([[-4, -1], [2, -4], [11, -9], [17, -17], [14, -5], [6, 1]], 'spine', 5.2); L.poly([[-4, -1], [6, 1], [14, -5], [11, 2], [3, 5]], 'spine', 3); L.chain([[-3, 2, 1.6], [2, 7, 1.2], [6, 12, 0.5]], { m: 'spine' }); L.chain([[-7, -1, 1.5], [-6, -7, 1], [-2, -11, 0.5]], { m: 'spine' }); },
        club(B, t, a, C) { const L = B.local(t[0], t[1], a, C.tk || 1, t[2] + 1); L.chain([[0, 0, 6], [6, 0, 7.4], [11, 0, 5.4]], { m: 'main', lava: C.lava }); [[2, -5, -3, -13], [8, -6, 9, -14], [13, -3, 20, -7], [13, 3, 20, 6], [8, 6, 10, 13], [2, 5, -2, 12]].forEach((q) => L.chain([[q[0], q[1], 2.4], [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, 1.7], [q[2], q[3], 0.5]], { m: 'spine' }, 3)); },
        leaf(B, t, a, C) { const L = B.local(t[0], t[1], a, C.tk || 1, t[2] + 1); L.poly([[-2, 0], [1, -3.4], [5, -3], [8, 0], [3, 0]], 'mem', 5); L.poly([[-2, 0], [3, 0], [8, 0], [5, 3], [1, 3.4]], 'mem', 3.4); },
        flame(B, t, a, C, P) { const f = P.tw[0]; [[0, 3.4, 9, 3], [0.55, 2.4, 7, 4.4], [-0.5, 2.2, 6.4, 4.2]].forEach((q, i) => { const w = sin(f * 2 + i * 2) * 0.3, b = -PI / 2 * 0.55 + a * 0.45 + q[0] + w; const z = t[2] + 6 - i; B.chain([[t[0], t[1], z, q[1]], [t[0] + cos(b) * q[2] * 0.5, t[1] + sin(b) * q[2] * 0.5, z, q[1] * 0.85], [t[0] + cos(b) * q[2] * 1.25, t[1] + sin(b) * q[2] * 1.25, z, 0.5]], { m: 'fire', fn: (e) => clamp(5.8 - e.f * 3.4 + e.nz * 0.8, 1.5, 7) }); }); }
    };
    const HEAD = {}, KIN = {};
    PX.DKin = { SK, POSE, LOOPS, rig, TIPS, HEAD, KIN, mats, REST, HALF, UPW, FIRE, ICE, VIO, breath, LEGS, tuck, stand };
})(typeof window !== 'undefined' ? window : globalThis);
/* ============================================================ cabeças */
(function (root) {
    'use strict';
    const PX = root.PX, K = PX && PX.DK, D = PX && PX.DKin; if (!D) return; const { clamp, h2, PI } = K, sin = Math.sin, abs = Math.abs, HEAD = D.HEAD;
    /* chifres: [frente, altura (para baixo é +), raio, para fora]. De lado vale frente x altura, com o par de longe atrás; de frente e de costas vale para fora x altura */
    function horns(L, list, view, far) {
        list.forEach((q) => {
            const o = { m: q.m || 'horn', ring: q.ring == null ? 3.2 : q.ring };
            if (view === 'side') { if (far) { if (!q.solo) L.chain(q.p.map((v) => [v[0] + (q.fx || 4), v[1] - 1, v[2] * 0.95]), Object.assign({ dark: 1.4 }, o), -9 - (q.z || 0) * 0.1); } else L.chain((q.near || q.p).map((v) => [v[0], v[1], v[2]]), o, q.z || 5); return; }
            if (view === 'front' ? far !== !!q.back : far) return;   // de frente os de trás vêm antes do crânio
            const rt = K.isReto(); [-1, 1].forEach((s) => L.chain((s > 0 && q.near ? q.near : q.p).map((v) => rt ? [s * v[3], v[1] * (view === 'back' ? 0.9 : 1) - v[0] * 0.25, v[2]] : view === 'back' ? [s * v[3] * 0.9 + v[0] * 0.5, v[1] * 0.85 - v[0] * 0.3, v[2]] : [s * v[3] * 0.95 + v[0] * (L.low ? 0.24 : 0.36), v[1] * (L.low ? 0.55 : 1) + v[0] * (L.low ? -0.1 : 0.1), v[2]]), o, view === 'front' ? (q.back ? -4 : L.low ? -3 : 2) : 4));
        });
    }
    const eyeAt = (B, e, c, big) => { const g = 1 / B.k, d = (x, y, k) => B.dot(e[0] + x * g, e[1] + y * g, k); d(-1, 0, c[0]); d(0, 0, c[1]); d(1, 0, c[2]); if (big) { d(2, 0, c[0]); d(0, 1, c[3] || c[0]); d(1, 1, c[3] || c[0]); } };
    HEAD.adult = function (B, at, P, C, view) {
        const h = C.head, k = h.k || 1, sn = h.sn || 1, dp = h.dp || 1, jaw = P.jaw || 0, X = (p) => p.map((q) => [q[0] > 9 ? 9 + (q[0] - 9) * sn : q[0], q[1] * dp]);
        if (view !== 'side') return adultFB(B, at, P, C, view);
        const an = (h.an == null ? 0.16 : h.an) + P.ha - P.pit * 0.5, H = B.local(at[0], at[1], an, k, 4), j0 = H.T([3, 5 * dp]), J = B.local(j0[0], j0[1], an + jaw * 0.52, k, 3), poly = (p, m, t, z) => H.poly(X(p), m, t, z);
        horns(H, h.horns, view, true);
        if (h.frill) h.frill(H, true);
        if (jaw > 0.05) { J.poly(X([[0, -3], [22, -2], [20, 3], [4, 4]]), 'mouth', 2, -0.5); J.chain([[4, 1, 1.4], [12 * sn, 0, 1.6], [18 * sn, -2 - jaw, 0.9]], { m: 'tongue' }, 0.2); }
        J.poly(X([[-4, 0], [6, 1.2], [16, 0.6], [23, -0.6], [24, 1], [20, 4], [12, 5.6], [5, 6], [-2, 4]]), 'main', 2.4, 0.4); J.poly(X([[-1, 3], [6, 3.6], [14, 3.2], [22, 1.2], [20, 4], [12, 5.6], [5, 6]]), 'belly', 3.6, 0.5);
        [[7, 1], [12, 0.8], [17, 0.3], [21, -0.4]].forEach((t, i) => J.poly(X([[t[0] - 1.2, t[1] + 0.6], [t[0] + 1.2, t[1] + 0.6], [t[0] + 0.4, t[1] - (i === 3 ? 4 + (h.tusk || 0) : 2.6)]]), 'teeth', 4, 0.3));
        (h.beard || []).forEach((q, i) => J.chain([[q[0], q[1], q[2]], [q[0] - 2, q[1] + q[3] * 0.55, q[2] * 0.7], [q[0] - 1 - q[3] * 0.5, q[1] + q[3], 0.5]], { m: 'horn' }, 0.6 + i * 0.05));
        poly([[-6, -3], [-2, -8], [5, -10], [12, -9], [16, -5.5], [22, -4], [27, -4.4], [30, -2], [30.5, 1.6], [28, 3.6], [21, 4], [14, 4.4], [9, 6.5], [4, 9.5], [-3, 8], [-6, 3]], 'main', 3.6, 1);
        poly([[-4, -5], [-1, -8], [5, -10], [12, -9], [16, -5.5], [22, -4], [27, -4.4], [30, -2], [22, -1.6], [15, -2.4], [6, -5]], 'main', 5.4, 1.1);   // topo iluminado
        poly([[9, -3], [17, -1.5], [24, -0.6], [29.5, 0], [28, 3.6], [21, 4], [14, 4.4], [9, 4]], 'main', 4.2, 1.1); poly([[9, 3], [15, 2.6], [22, 2.2], [30, 1.4], [28, 3.6], [21, 4], [14, 4.4], [9, 6.5]], 'main', 2.6, 1.2);   // focinho e lábio
        if (h.beak) poly([[24, -4.2], [28, -4.8], [32, -1.6], [32.4, 3], [30.4, 6], [29.4, 2.4], [25, 0]], 'horn', 4.6, 1.3);
        poly([[-5, 0], [2, -1], [8, 2], [8, 6.8], [4, 9.5], [-3, 8]], 'main', 3, 1.2); poly([[-1, 1], [4, 1.4], [6, 4.6], [2, 6.4]], 'main', 4.6, 1.3);   // bochecha
        if (C.lava) H.poly(X([[-4, -2], [1, -1], [3, 3], [8, 5], [12, 3.4], [8, 6.2], [2, 4], [-1, 0.4], [-4, -0.6]]), 'lava', 4.6, 1.35);
        poly([[5, -5.5], [15, -3], [13, -0.4], [7, -1.4]], 'main', 0.6, 1.4); poly([[2, -9.6], [11, -9.6 - (h.brow || 0)], [17, -4.6], [15.5, -3.4], [10, -5.6], [3, -6.6]], 'main', 6.4, 1.5);   // órbita e arcada
        const e = H.T(X([[10.6, -2.8]])[0]); if (!P.blink) eyeAt(B, e, h.eye, B.k * k > 0.68); if (h.wisp) for (let i = 1; i < 4; i++) B.dot(e[0] - i * 1.7, e[1] - i * 0.9 - sin(P.tw[0] - i) * 0.7, h.wisp[i - 1]);
        const n = H.T(X([[26.8, -1.6]])[0]); B.dot(n[0], n[1], '#1c0a10');
        [[27, 3, 4.4], [23, 3.4, 2.4], [19, 3.6, 3.4], [15, 3.9, 2.4]].forEach((t, i) => { if (i !== h.miss) poly([[t[0] - 1.4, t[1]], [t[0] + 1.2, t[1]], [t[0] - 0.3, t[1] + t[2]]], 'teeth', 5, 1.6); });
        if (h.nose) poly([[24.6, -4.6], [28.2, -4.2], [26.5 + h.nose * 0.3, -4.4 - h.nose]], 'horn', 5, 1.4);
        (h.crest || []).forEach((q, i) => poly([[q[0] - q[2] * 0.5, q[1] + 1.4], [q[0] + q[2] * 0.5, q[1] + 1.4], [q[0] - q[3] * 0.7, q[1] - q[3]]], 'spine', 4.6 + (i & 1), 1.55));
        if (h.frill) h.frill(H, false); horns(H, h.horns, view, false);
        const m = H.T(X([[25, 4]])[0]); B.mouth = [m[0], m[1] + jaw * 3 * k];
    };
    const iceFB = (H, view) => [-1, 1].forEach((s) => [[3.4, -6, -1.15, 15], [5.6, -3, -0.7, 14], [6.4, 1, -0.2, 10]].forEach((q, i) => { const a = (s > 0 ? q[2] : PI - q[2]) - 0.55; D.shard(H, s * q[0], q[1], a, q[3], 2.2, view === 'front' ? -3 + i * 0.1 : 3 + i * 0.1); }));
    /* de frente e de costas */
    function adultFB(B, at, P, C, view) {
        const h = C.head, rt = K.isReto(), k = (h.k || 1) * (rt ? 1 : 1.14), fr = view === 'front', H = B.local(at[0], at[1], 0, k, at[2] + 14, 1, fr ? 0.34 : -0.1), M = (p) => [p, p.map((q) => [-q[0], q[1]])], y1 = 5 + 11 * (h.sn || 1) * (0.86 + (P.ha || 0)), w = (h.fw || 1) * (rt ? 1 : 1.08), jaw = P.jaw || 0; H.low = P.low;
        const web = !rt && h.frill && !h.hf && (fr ? -1 : 1), wing2 = () => { if (web) [[[-5, -1], [-15, -8], [-11, 0]], [[-5, 2], [-16, 2], [-9, 5]], [[-4, 4], [-11, 12], [-4, 8]]].slice(0, h.webs || 3).forEach((p, i) => { H.poly(p, 'mem', 5 - i, web * 2 + i * 0.1); H.poly(p.map((q) => [-q[0] * 0.8, q[1]]), 'mem', 4 - i, -3 + i * 0.1); }); };
        if (!fr) { wing2(); { const q = 0.6 + 0.4 * (h.sn || 1), X = (p) => p.map((v) => [v[0] * q, v[1] * (h.dp || 1)]); H.poly(X([[1, -8], [8, -9.6], [15, -11], [19, -8.6], [18.6, -5], [12, 0], [5, 5]]), 'main', 3, -1.5); H.poly(X([[1, -8.4], [8, -9.8], [15, -11], [18.6, -8.8], [10, -6.4], [4, -4]]), 'main', 5.2, -1.4); if (h.nose) H.poly(X([[14.6, -10.4], [18, -9.4], [16, -11 - h.nose]]), 'horn', 5, -1.3); } H.poly([[-7 * w, -4], [-4, -9], [4, -9], [7 * w, -4], [7.4 * w, 2], [4.6, 6], [-4.6, 6], [-7.4 * w, 2]], 'main', 3.4, 1); H.poly([[-3.6, -9], [3.6, -9], [4.8, -3], [-4.8, -3]], 'main', 5.2, 1.1); H.poly([[-1.2, -8], [1.2, -8], [0.8, 5], [-0.8, 5]], 'spine', 4.4, 1.2); horns(H, h.horns, view, false); if (h.hf) iceFB(H, view); return; }
        horns(H, h.horns, view, true); wing2();
        H.poly([[-3.4, y1 - 2], [3.4, y1 - 2], [2.8, y1 + 2 + jaw * 7], [-2.8, y1 + 2 + jaw * 7]], jaw > 0.1 ? 'mouth' : 'belly', 3, 0.8); if (jaw > 0.1) H.poly([[-3, y1 + jaw * 6], [3, y1 + jaw * 6], [2.2, y1 + 3 + jaw * 7], [-2.2, y1 + 3 + jaw * 7]], 'belly', 4, 0.9);
        H.poly([[-7 * w, -4], [-4, -9], [4, -9], [7 * w, -4], [8 * w, 1], [5.8 * w, 5], [4, 7], [4.4, y1 - 2.4], [2.8, y1], [-2.8, y1], [-4.4, y1 - 2.4], [-4, 7], [-5.8 * w, 5], [-8 * w, 1]], 'main', 3.6, 1);
        H.poly([[-3.4, -9], [3.4, -9], [2.7, -1], [2.8, y1 - 3], [-2.8, y1 - 3], [-2.7, -1]], 'main', 5.4, 1.1); if (C.lava) H.poly([[-0.8, -8], [0.6, -5], [-0.6, -1], [0.8, 4], [-0.4, 4], [-1.6, -1], [-0.6, -5]], 'lava', 4.6, 1.15);
        M([[2.6, -2.6], [7.2 * w, -4.2], [6.8 * w, -0.4], [3.2, 0.4]]).forEach((p) => H.poly(p, 'main', 0.5, 1.35)); M([[2.4, -5], [8 * w, -7 - (h.brow || 0)], [7.4 * w, -3.4], [3, -1.9]]).forEach((p) => H.poly(p, 'main', 6.6, 1.4));
        const g = 1 / B.k; [-1, 1].forEach((s) => { const e = H.T([s * 5.2 * w, -1.5]), d = (x, y, c) => B.dot(e[0] + x * g, e[1] + y * g, c); if (!P.blink) { d(0, 0, h.eye[0]); d(-s, 0, h.eye[1]); d(-s, 1, h.eye[3] || h.eye[0]); } const n = H.T([s * 1.8, y1 - 3.4]); B.dot(n[0], n[1], '#180a10'); if (!(h.miss === 0 && s < 0)) H.poly([[s * 3 - 0.9, y1 - 1.2], [s * 3 + 0.9, y1 - 1.2], [s * 3, y1 + 2.6]], 'teeth', 5, 1.5); });
        (h.beard || []).slice(0, 2).forEach((q, i) => M([[1 + i * 2, y1 + 1 + jaw * 7], [2.4 + i * 2, y1 + 0.4 + jaw * 7], [1.4 + i * 2, y1 + q[3] * 0.9 + jaw * 7]]).forEach((p) => H.poly(p, 'horn', 4, 0.95)));
        { const m = H.T([0, y1 + 2 + jaw * 4]); B.mouth = m; }
        if (h.hf) iceFB(H, view);
        if (h.nose) H.poly([[-1.6, y1 - 4.4], [1.6, y1 - 4.4], [0, y1 - 5 - h.nose]], 'horn', 5, 1.45); horns(H, h.horns, view, false);
    }
    const babyIce = (H, h, fr) => { if (h.hf) [-1, 1].forEach((s) => [[2.6, -7, -1.2, 5 + h.hf * 2.2], [5.4, -4, -0.75, 3 + h.hf * 2.4], [6, 0, -0.3, h.hf * 2.4]].slice(0, h.hf > 1 ? 3 : 1).forEach((q, i) => D.shard(H, s * q[0], q[1], (s > 0 ? q[2] : PI - q[2]) - 0.45, q[3], 1.7, fr ? 0.6 - i * 0.2 : 3 + i * 0.1))); };
    /* filhote: testa alta, focinho curto, olho grande. h.r = redondeza (1 bebê .. 0 jovem) */
    HEAD.baby = function (B, at, P, C, view) {
        const h = C.head, k = h.k || 1, jaw = P.jaw || 0, sn = h.sn || 1, g = 1 / B.k, fr = view === 'front', INK = '#24121c', E = h.eye;
        if (view === 'side') {
            const an = (h.an == null ? 0.08 : h.an) + P.ha - P.pit * 0.5, H = B.local(at[0], at[1], an, k, 4), j0 = H.T([2, 4]), J = B.local(j0[0], j0[1], an + jaw * 0.5, k, 3), X = (p) => p.map((q) => [q[0] > 7 ? 7 + (q[0] - 7) * sn : q[0], q[1]]);
            horns(H, h.horns, view, true); if (h.frill) h.frill(H, true);
            if (jaw > 0.05) { J.poly(X([[0, -2], [13, -1.4], [12, 2], [3, 3]]), 'mouth', 2, -0.5); J.chain([[3, 1, 1.1], [7, 0.4, 1.2], [10.6 * sn, -0.6 - jaw, 0.7]], { m: 'tongue' }, 0.2); }
            J.poly(X([[-3, 0], [4, 1], [11, 0.4], [14.4, -0.4], [14.6, 1.4], [11, 3.4], [4, 4.2], [-2, 3]]), 'belly', 4, 0.4);
            H.poly(X([[-6, -2], [-4.4, -7], [0, -9.4], [5, -9], [8.6, -5.8], [11, -3], [15, -2.6], [17.4, -0.6], [17, 2.4], [13, 3.8], [6, 4.4], [1, 6.4], [-4, 5], [-6.4, 1.6]]), 'main', 3.7, 1);
            H.poly(X([[-5, -4], [-3, -8], [1, -9.4], [5, -9], [8.6, -5.8], [11, -3], [15, -2.6], [17, -1], [10, -1.4], [4, -5], [-1, -5]]), 'main', 5.5, 1.1);
            H.poly(X([[6, 2.4], [12, 1.8], [17.2, 1], [17, 2.4], [13, 3.8], [6, 4.4]]), 'main', 2.7, 1.2); H.poly([[-4, 0.6], [0, 0.2], [2, 3], [-1, 4.8]], 'main', 4.6, 1.2);
            if (C.lava) H.poly([[-5, -3], [-1, -6], [1, -8.4], [2, -8], [0, -4.8], [-4, -1.6]], 'lava', 5, 1.3);
            const e = H.T([5.2, -2.4]), d = (x, y, c) => B.dot(e[0] + x * g, e[1] + y * g, c), n = H.T(X([[15.4, -0.9]])[0]); B.dot(n[0], n[1], INK);
            if (P.blink) [-1, 0, 1].forEach((x) => d(x, 1, INK)); else { for (let y = -1; y < 3; y++) for (let x = -1; x < 2; x++) d(x, y, x === 1 || y === 2 ? INK : x === -1 && y === -1 ? '#ffffff' : y < 1 ? (x ? INK : INK) : E[0]); d(0, -1, '#ffffff'); d(-1, -1, '#ffffff'); d(-1, 0, E[1]); d(-1, 1, E[0]); d(0, 1, E[2]); }
            [[15, 2.6]].forEach((t) => H.poly(X([[t[0] - 1, t[1]], [t[0] + 1, t[1]], [t[0], t[1] + 2.4]]), 'teeth', 5, 1.6)); if (jaw > 0.05) H.poly(X([[9, 3], [11, 3], [10, 5]]), 'teeth', 5, 1.6);
            (h.crest || []).forEach((q, i) => H.poly([[q[0] - q[2] * 0.5, q[1] + 1.4], [q[0] + q[2] * 0.5, q[1] + 1.4], [q[0] - q[3] * 0.7, q[1] - q[3]]], 'spine', 4.6 + (i & 1), 1.55));
            if (h.frill) h.frill(H, false); horns(H, h.horns, view, false); const m = H.T(X([[14, 4]])[0]); B.mouth = [m[0], m[1] + jaw * 2]; return;
        }
        const H = B.local(at[0], at[1], 0, k, at[2] + 13, 1, fr ? 0.34 : -0.1), y1 = 3 + 5 * sn, M = (p) => [p, p.map((q) => [-q[0], q[1]])];
        if (!fr) { H.poly([[1, -6], [7, -6.4], [11 + 2 * sn, -5.6], [12 + 2 * sn, -3], [8, 1], [4, 4]], 'main', 3.4, -1.5); H.poly([[1, -6.4], [7, -6.6], [11 + 2 * sn, -5.8], [7, -3.6]], 'main', 5.2, -1.4); H.poly([[-6.4, -3], [-4, -8.4], [4, -8.4], [6.4, -3], [6.6, 2], [4, 5], [-4, 5], [-6.6, 2]], 'main', 3.6, 1); H.poly([[-3.6, -8.4], [3.6, -8.4], [4.4, -4], [-4.4, -4]], 'main', 5.4, 1.1); if (h.crest) H.poly([[-1, -8], [1, -8], [0.8, 4], [-0.8, 4]], 'spine', 4.6, 1.2); babyIce(H, h, 0); horns(H, h.horns, view, false); return; }
        horns(H, h.horns, view, true); H.poly([[-3, y1 - 1.6], [3, y1 - 1.6], [2.2, y1 + 1.6 + jaw * 4], [-2.2, y1 + 1.6 + jaw * 4]], jaw > 0.1 ? 'mouth' : 'belly', 3.4, 0.8);
        H.poly([[-6.4, -3], [-4, -8.6], [4, -8.6], [6.4, -3], [7, 1.4], [5, 4.4], [3.8, 5], [3.4, y1], [-3.4, y1], [-3.8, 5], [-5, 4.4], [-7, 1.4]], 'main', 3.8, 1); H.poly([[-3.4, -8.6], [3.4, -8.6], [2.6, -2], [2.4, y1 - 2], [-2.4, y1 - 2], [-2.6, -2]], 'main', 5.5, 1.1);
        [-1, 1].forEach((s) => { const e = H.T([s * 4.4, -1.6]), d = (x, y, c) => B.dot(e[0] + x * g, e[1] + y * g, c); if (P.blink) { d(0, 1, INK); d(-s, 1, INK); } else { for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) d(x - 0.5, y, INK); d(-0.5, 0, '#ffffff'); d(-0.5, 2, E[0]); d(0.5, 2, E[0]); d(-0.5, 1, E[1]); } const n = H.T([s * 1.5, y1 - 2]); B.dot(n[0], n[1], INK); H.poly([[s * 2.4 - 0.7, y1 - 0.6], [s * 2.4 + 0.7, y1 - 0.6], [s * 2.4, y1 + 1.6]], 'teeth', 5, 1.5); });
        babyIce(H, h, 1); horns(H, h.horns, view, false);
    };
    D.horns = horns;
})(typeof window !== 'undefined' ? window : globalThis);
/* ============================================================ os dragões */
(function (root) {
    'use strict';
    const PX = root.PX, K = PX && PX.DK, D = PX && PX.DKin; if (!D) return; const { mix, ramp, PI } = K, sin = Math.sin, { KIN, mats, FIRE, ICE, VIO } = D;
    const AMBER = ['#ffb52a', '#fff3a0', '#2a0c0c', '#e8801a'];
    /* cada ficha: sk esqueleto · k tamanho · W H ox oy tela · wr asa · fa fm batida (amplitude, altura média) · mat(c1, c2) cores · head cabeça · z altura do voo · bps batidas por segundo */
    KIN.ancestral = {   // o senhor do covil: chifres em coroa, um deles quebrado, barba de espinhos e brasa entre as placas do peito
        sk: 'adult', k: 0.84, bl: 46, bw2: 13, W: 216, H: 178, ox: 87, oy: 140, wr: 72, wa: 2.9, fa: 40, fm: 18, tip: 'blade', tk: 1.1, ember: 0.4, nr: 1.1, torn: 0.45, sw: 0.36, sp: (u, n) => 4 + 6.5 * sin(u * PI) ** 0.9 + (n & 1 ? -2 : 1), hd: [1, -3], z: 14, bps: 1.05, w: 150,
        head: { t: 'adult', k: 1.04, sn: 0.98, dp: 1.08, an: 0.2, brow: 1.4, nose: 5, tusk: 1.4, fw: 1.06, eye: AMBER,
            beard: [[3, 5, 1.9, 9], [8, 5.4, 1.7, 7.4], [13, 5, 1.4, 5.6]], crest: [[-1, -8, 3.4, 4.4], [4, -9.6, 3.4, 5.4]],
            horns: [{ p: [[0, -7, 3.4, 3.4], [-8, -13, 3.2, 8], [-18, -16, 2.6, 13], [-28, -13, 1.6, 16], [-33, -6, 0.6, 15]], z: 5 }, { p: [[-3, -2, 2.6, 5.6], [-11, -4, 2.2, 12], [-20, -3, 1.4, 17], [-26, 1, 0.5, 19]], near: [[-3, -2, 2.6, 5.6], [-9, -3.6, 2.4, 11], [-13, -3.6, 2.1, 13.6]], z: 4.4 }, { p: [[-1, 5, 1.9, 6.4], [-7, 9, 1.4, 10], [-11, 14, 0.5, 11]], z: 4 }] },
        mat: (a, b) => mats({ main: a, belly: mix(b, '#ffe0a0', 0.25), horn: '#5a4038', claw: '#ece0c0', mem: mix(a, b, 0.46), bone: mix(a, '#40100e', 0.3), spine: '#54382f', lava: FIRE })
    };
    KIN.filhote = {   // bebê de testa alta: tropeça, pula e bate as asinhas depressa
        sk: 'baby', k: 0.7, W: 110, H: 82, ox: 48, oy: 64, wr: 28, wa: 1.8, wc: 1.8, fa: 44, fm: 20, tip: 'leaf', tk: 0.8, sp: () => 2, sg: () => 4, z: 12, bps: 2.3, w: 64, bl: 17, bw2: 6,
        head: { t: 'baby', k: 1.12, sn: 0.72, eye: ['#ffd23a', '#fff6c0', '#e89a1a'], crest: [[-3, -7, 2.6, 2.4]], horns: [{ p: [[-1, -7, 1.6, 3.4], [-5, -10, 1.3, 5], [-8.4, -10.6, 0.6, 6.4]], ring: 0, z: 4, fx: 3 }] },
        mat: (a, b) => mats({ main: a, belly: b, horn: '#f0e4c4', claw: '#f4ead0', mem: mix(a, b, 0.5), bone: a, spine: mix(b, a, 0.25) })
    };
    KIN.vulcanico = {   // dragonete criado na cratera: magro, espinhudo, com a cauda acesa
        sk: 'kid', k: 0.68, W: 134, H: 92, ox: 57, oy: 76, wr: 36, wa: 1.8, wc: 2.6, fa: 42, fm: 20, tip: 'flame', lava: 7.5, lm: -0.4, sp: (u, n) => (n & 1 ? 2.6 : 4.4), sg: () => 4, sl: 1, z: 13, bps: 1.9, w: 70, bl: 24, bw2: 8,
        head: { t: 'baby', k: 1, sn: 1.25, eye: ['#fff09a', '#ffffff', '#ff9a1a'], crest: [[-3, -7, 3, 4], [1, -8.6, 3, 4.6]], horns: [{ p: [[-2, -6, 1.9, 4], [-8, -10, 1.6, 7], [-15, -11, 0.6, 9.4]], z: 4, fx: 3 }, { p: [[-3, 0, 1.5, 6], [-9, 1, 1.2, 9.4], [-13, 3.6, 0.5, 11]], z: 3.6, fx: 3 }] },
        mat: (a, b) => mats({ main: a, belly: b, horn: '#4a2a28', claw: '#f0dcb8', mem: mix(a, b, 0.4), bone: mix(a, '#2a0a08', 0.25), spine: '#4a2a28', lava: FIRE })
    };
    KIN.magma = {   // filhote gorducho de casca rachada
        sk: 'baby', k: 0.74, W: 116, H: 82, ox: 51, oy: 65, wr: 27, wa: 2, wc: 1.8, fa: 44, fm: 20, tip: 'flame', lava: 8.5, lm: 0.2, sm: 'rock', sp: (u, n) => (n & 1 ? 2.4 : 3.8), sg: () => 4.4, sw: 0.7, sl: 0.2, z: 11, bps: 2.3, w: 58, bl: 18, bw2: 7,
        head: { t: 'baby', k: 1.12, sn: 0.72, eye: ['#fff09a', '#ffffff', '#ffb52e'], horns: [{ m: 'rock', p: [[-1, -7, 2.2, 3.8], [-4.4, -11, 1.8, 5.6], [-5, -14.4, 0.8, 6.4]], ring: 0, z: 4, fx: 3.4 }] },
        mat: (a, b) => mats({ main: mix(a, '#3a1c1c', 0.55), belly: b, horn: '#5a3a34', claw: '#e8d0a8', mem: mix(a, b, 0.3), bone: mix(a, '#3a1c1c', 0.6), spine: '#4a302e', rock: '#4a3836', lava: FIRE })
    };
    KIN.jovem = {   // adolescente: pernas compridas, asas grandes demais, barbatanas no lugar da coroa
        sk: 'lean', k: 0.66, W: 170, H: 132, ox: 69, oy: 105, wr: 66, wa: 2.3, wc: 4, fa: 42, fm: 20, tip: 'spade', tk: 1.15, sp: (u) => 2.4 + 3 * sin(u * PI), sm: 'mem', z: 14, bps: 1.35, w: 128,
        head: { t: 'adult', k: 1, sn: 1.04, dp: 0.92, an: 0.14, eye: ['#ffe27a', '#fffbe0', '#2a0c0c', '#e8a01a'], fw: 0.94, miss: 3,
            frill: (H, far) => { const o = far ? 4 : 0, d = far ? 1.5 : 0; [[[-3, 1], [-13, -6], [-10, 1]], [[-3, 3], [-14, 3], [-8, 6]], [[-2, 5], [-9, 12], [-3, 9]]].forEach((p, i) => H.poly(p.map((q) => [q[0] + o, q[1] - (far ? 2 : 0)]), 'mem', 5 - i, (far ? -9 : 2) + i * 0.1, { dark: d })); },
            horns: [{ p: [[1, -8, 2.4, 3.4], [-7, -12, 2, 6.4], [-16, -13, 1.3, 9], [-22, -11, 0.5, 11]], z: 5 }] },
        mat: (a, b) => mats({ main: a, belly: mix(b, '#fff0c0', 0.3), horn: '#ecdcb4', claw: '#f0e4c8', mem: mix(b, a, 0.22), bone: a, spine: mix(b, a, 0.3) })
    };
    KIN.kharzul = {   // o Dragão Negro: coroa de lanças, olho aceso, asa rasgada e a presa que falta
        sk: 'adult', k: 0.95, W: 256, H: 210, ox: 113, oy: 164, wr: 70, wa: 2.8, wc: 6, wtip: 4, fa: 40, fm: 18, tip: 'scythe', tk: 1, torn: 1, ember: 0.3, sp: (u, n) => 3.4 + 7.4 * sin(u * PI) ** 1.2 + (n & 1 ? -2 : 1), sw: 0.3, sl: 1.1, hd: [-2, 5], z: 17, bps: 0.92, w: 188, bl: 44, bw2: 14,
        head: { t: 'adult', k: 0.98, sn: 1.14, dp: 0.98, an: 0.2, brow: 2.4, nose: 0, eye: ['#c77dff', '#ffffff', '#f2dcff', '#8a2ad8'], wisp: ['#d89aff', '#a04af0', '#6a1fb0'], miss: 0, fw: 0.98, beard: [[2, 5, 1.6, 7], [7, 5.4, 1.4, 5.4]], crest: [[3, -9.4, 3, 5], [8, -9.6, 3, 4.4]],
            horns: [{ p: [[1, -7, 3, 3.2], [-9, -14, 2.7, 7.6], [-22, -20, 2, 11], [-37, -22, 0.6, 13]], z: 5, ring: 4 }, { p: [[-2, -4, 2.6, 5], [-12, -8, 2.2, 11], [-24, -10, 1.5, 16], [-34, -8, 0.5, 19]], z: 4.6, ring: 4 }, { p: [[-3, 1, 2.2, 6.4], [-12, 2, 1.8, 13], [-21, 5, 1, 17], [-27, 9, 0.5, 19]], z: 4.2, ring: 0 }, { p: [[-1, 6, 1.7, 6.4], [-7, 11, 1.2, 10], [-10, 17, 0.5, 11]], z: 4, ring: 0 }] },
        mat: (a, b) => mats({ main: mix(a, b, 0.07), belly: mix(a, b, 0.42), horn: '#6a6078', claw: '#d8d0e0', mem: mix(b, '#1c0a30', 0.52), bone: mix(a, b, 0.1), spine: mix('#6a6078', b, 0.25), lava: VIO, breath: VIO })
    };
    KIN.ignaros = {   // Dragão das Cinzas: casca de rocha com lava por baixo, chifres de carneiro e cauda de clava
        sk: 'heavy', k: 0.92, W: 238, H: 192, ox: 102, oy: 146, wr: 66, wa: 3.4, wc: 6, fa: 38, fm: 16, tip: 'club', tk: 0.86, torn: 0.6, lava: 11, lm: 0.62, ember: 0.7, sm: 'rock', sp: (u, n) => 4 + 7 * sin(u * PI) ** 1.1 + (n & 1 ? -2 : 1), sg: () => 7.4, sw: 0.62, sl: 0.35, z: 13, bps: 0.9, w: 195, bl: 44, bw2: 15,
        head: { t: 'adult', k: 1.12, sn: 0.88, dp: 1.2, an: 0.16, brow: 2, nose: 4.4, tusk: 2.4, beak: 1, fw: 1.16, eye: ['#ffd84a', '#ffffff', '#fff3a0', '#ff8a1e'], beard: [[4, 5.6, 2.2, 7], [11, 5.4, 1.9, 5.4]],
            horns: [{ m: 'rock', p: [[-1, -6, 4, 4], [-10, -12, 4, 10], [-19, -9, 3.6, 15], [-21, 0, 2.8, 16], [-14, 6, 1.9, 15], [-7, 4, 0.7, 15]], z: 5, ring: 3 }, { m: 'rock', p: [[4, -9, 2.4, 2.4], [-1, -16, 1.9, 4], [-5, -21, 0.6, 5]], z: 5.4, ring: 0 }] },
        extra: null,
        mat: (a, b) => mats({ main: a, belly: mix(b, '#5a2a1a', 0.45), horn: '#8a7468', claw: '#cbb8a0', mem: mix(b, '#3a1410', 0.5), bone: mix(a, '#6a4a40', 0.2), spine: '#6a5650', rock: '#5e4c48', lava: FIRE })
    };
    /* lascas de gelo: cristal de duas faces */
    const shard = (L, x, y, a, l, w, dz, dk) => { const c = Math.cos(a), q = sin(a), P = (u, v) => [x + u * c - v * q, y + u * q + v * c]; L.poly([P(0, -w), P(l * 0.7, -w * 0.8), P(l, 0), P(l * 0.12, 0)], 'ice', 6, dz, { dark: dk || 0 }); L.poly([P(0, w), P(l * 0.7, w * 0.8), P(l, 0), P(l * 0.12, 0)], 'ice', 3.4, dz + 0.01, { dark: dk || 0 }); };
    const crown = (list) => (H, far) => list.forEach((q, i) => { if (far) shard(H, q[0] + 4, q[1] - 1, q[2], q[3] * 0.9, q[4], -9, 1.6); else shard(H, q[0], q[1], q[2], q[3], q[4], 2 + i * 0.1); });
    KIN.serpe = {   // Serpe de Gelo: a asa é o braço; coroa e dorso de lascas
        sk: 'wyv', k: 0.56, W: 146, H: 112, ox: 61, oy: 85, wr: 62, wa: 2.4, fa: 42, fm: 18, tip: 'shard', sm: 'ice', sp: (u, n) => (n & 1 ? 2.4 : 4.6) + 3 * sin(u * PI), sw: 0.34, sl: 0.9, z: 13, bps: 1.35, w: 74, bl: 26, bw2: 9,
        head: { t: 'adult', k: 1.08, sn: 1, dp: 0.88, an: 0.2, eye: ['#d6f6ff', '#ffffff', '#12305a', '#84ccf8'], fw: 0.94, horns: [], hf: 1, frill: crown([[0, -6, 3.45, 19, 2.6], [-2, -1, 3.2, 17, 2.4], [-2, 4, 2.8, 11, 2]]) },
        mat: (a, b) => mats({ main: a, belly: b, horn: '#cfeeff', claw: '#eef9ff', mem: mix(a, b, 0.55), bone: mix(a, '#1c3a6a', 0.2), spine: '#cfeeff', ice: ICE, breath: ICE, lava: ICE })
    };
    KIN.serpea = {   // Serpe Ancestral: maior, encouraçada de gelo velho, com barba de pingentes
        sk: 'wyv', k: 0.72, W: 190, H: 148, ox: 80, oy: 113, wr: 66, wa: 2.8, wtip: 4, fa: 40, fm: 18, tip: 'shard', tk: 1.4, torn: 0.55, sm: 'ice', sp: (u, n) => (n & 1 ? 4 : 8) + 5 * sin(u * PI), sg: () => 6.4, sw: 0.36, sl: 0.6, ember: 0.35, z: 14, bps: 1.1, w: 90, bl: 36, bw2: 12,
        head: { t: 'adult', k: 1.12, sn: 1.06, dp: 1, an: 0.22, brow: 1.8, eye: ['#e0fbff', '#ffffff', '#f0fdff', '#52a8ea'], tusk: 1.6, fw: 1, horns: [], hf: 1, beard: [], frill: (H, far) => { crown([[1, -7, 3.75, 25, 3.2], [-2, -3, 3.4, 26, 3], [-3, 2, 3.05, 19, 2.6], [-1, 6, 2.6, 12, 2]])(H, far); if (!far) [[3, 9, 1.75, 8, 1.4], [8, 7, 1.7, 6, 1.2]].forEach((q) => shard(H, q[0], q[1], q[2], q[3], q[4], 0.4)); } },
        mat: (a, b) => mats({ main: a, belly: mix(b, a, 0.25), horn: '#bfe8ff', claw: '#e6f6ff', mem: mix(a, b, 0.36), bone: mix(a, '#0c1a40', 0.3), spine: '#bfe8ff', ice: ICE, breath: ICE, lava: ICE })
    };
    D.TIPS.shard = (B, t, a, C) => { const L = B.local(t[0], t[1], a, C.tk || 1, t[2] + 1); shard(L, -3, 0, -0.5, 9, 1.8, 0); shard(L, -3, 0, 0.5, 8, 1.7, 0.1); shard(L, -2, 0, 0, 14, 2.4, 0.2); };
    D.shard = shard;
})(typeof window !== 'undefined' ? window : globalThis);
/* ============================================================ no jogo: quadro, cache e piloto (chão -> corridinha -> pulo -> voo -> pouso) */
(function (root) {
    'use strict';
    const PX = root.PX, K = PX && PX.DK, D = PX && PX.DKin; if (!D || !PX.Mob) return; const { KIN, POSE, SK, rig } = D, { ez, seg, clamp } = K, SP = PX.Mob.SP, U = 2, flo = Math.floor;
    /* ---------- quadros guardados ---------- */
    const cache = new Map(), MAX = 700, matC = Object.create(null), N = 12;
    function keep(key, make) { let v = cache.get(key); if (v) { cache.delete(key); cache.set(key, v); return v; } const im = make(); v = { cv: K.toCanvas(im), fx: im.fx, fy: im.fy, cut: im.cut }; cache.set(key, v); if (cache.size > MAX) cache.delete(cache.keys().next().value); return v; }
    /* modo: idle, walk, run, take, air, land, atk, fatk · i = quadro · h = 0..3 (cruzeiro .. pairando, só em air) */
    function shot(id, view, mode, i, c1, c2, h) {
        const C = KIN[id], n = mode === 'atk' || mode === 'fatk' ? 10 : N, one = mode === 'take' || mode === 'land'; i = one ? clamp(i, 0, n - 1) : ((i % n) + n) % n;
        return keep(id + '|' + view + '|' + mode + (h || 0) + '|' + i + '|' + c1 + c2, () => { const mk = id + c1 + c2; C.M = matC[mk] || (matC[mk] = C.mat(c1, c2)); return rig(C, POSE[mode](C, SK[C.sk], one ? i / (n - 1) : n === 10 ? (i + 0.5) / n : i / n, (h || 0) / 3), view); });
    }

    /* ---------- piloto: decide o que o dragão está fazendo. a = estado do bicho (art.js), nada disso vai para o servidor ----------
       Anda no chão; correndo, galopa um pouco, agacha, pula e só então bate as asas; no ar segue voando ou paira, e luta de lá;
       sossegado por CALM segundos, desce, toca o chão e recolhe as asas. */
    const RUNUP = 0.65, TAKE = 0.8, LAND = 0.95, CALM = 12;
    function pilot(C, S, now, w) {   // S = estado · w: { mv andando, run correndo, busy brigando, calm: segundos até pousar, keep: andar também conta como estar voando, up: tem coisa embaixo e precisa subir já }
        const dt = S.at == null ? 0 : now - S.at; S.at = now; if (S.st == null || dt > 1.6 || dt < 0) { S.st = w.air ? 'air' : 'chao'; S.t = now; S.r = 0; S.q = 0; S.u = S.u || 0; S.h = w.mv ? 0 : 1; }   // sumiu da tela: volta já assentado
        const go = (st) => { S.st = st; S.t = now; }, el = now - S.t; let f = 0;
        if (S.st === 'chao') { S.r = w.run && w.mv ? S.r + dt : Math.max(0, S.r - dt * 2); S.g = (S.g || 0) + dt * 1.8; if (S.r > RUNUP || w.up) { S.r = 0; go('pulo'); } S.z = 0; }
        if (S.st === 'pulo') { f = (now - S.t) / TAKE; if (f >= 1) { go('air'); S.u = 0; S.h = 0; S.q = 0; } else S.z = ez(seg(f, 0.3, 1)); }
        if (S.st === 'air') { S.u += dt * C.bps * (w.mv ? (w.run ? 1.12 : 1) : 0.92); S.h += clamp((w.mv ? 0 : 1) - S.h, -dt * 2.6, dt * 2.6); S.q = w.busy || w.up || (w.mv && (w.run || w.keep)) ? 0 : S.q + dt; S.z = 1; if (S.q > (w.calm || CALM) && !w.mv) go('pouso'); }
        if (S.st === 'pouso') { f = (now - S.t) / LAND; if (f >= 1) { go('chao'); S.r = 0; S.z = 0; } else if (w.run && w.mv && f < 0.4) { go('air'); S.q = 0; S.z = 1; } else S.z = 1 - ez(seg(f, 0, 0.5)); }
        S.f = clamp(f, 0, 0.999); return S;
    }

    /* ---------- fichas para pixelmob.js / pixelhook.js ---------- */
    function kind(id) {
        const C = KIN[id], S = SK[C.sk];
        return {
            own: id, cw: C.W, ch: C.H, fx: C.ox, fy: C.oy, w: C.w, shw: (S.ch[0] - S.hip[0]) * C.k * 2.1, dead: S.ch[1] * C.k * 1.6, cyc: { walk: S.S * C.k / 0.62, run: S.G * C.k / 0.38 }, hops: true, fire: true,
            frame(st) {
                const act = st.act | 0, view = st.view === 'front' || st.view === 'back' ? st.view : 'side', mode = act ? 'atk' : st.w >= 0 ? (st.run ? 'run' : 'walk') : 'idle', i = act ? act - 1 : st.w >= 0 ? st.w : flo((st.t || 0) * 5), r = shot(id, view, mode, i, st.c1, st.c2);
                return { cv: r.cv, fx: r.fx, fy: r.fy, scale: 1, alpha: 1, view, shw: this.shw, dead: this.dead, cut: r.cut };
            },
            /* o: criatura · a: estado · q: { g quadro da passada, act pose do golpe, now, view, c1, c2, dead } */
            fly(o, a, q) {
                const P = a.pl || (a.pl = {}), mv = a.mv > 0.35, act = q.act | 0; const chase = mv && (a.run || !!o.aggroTarget); if (!q.dead) pilot(C, P, q.now, { mv, run: chase, busy: act > 0 || !!o.aggroTarget });
                const st = P.st || 'chao', v = q.view, sh = (m, i, h) => shot(id, v, m, i, q.c1, q.c2, h), r = st === 'pulo' ? sh('take', flo(P.f * N)) : st === 'pouso' ? sh('land', flo(P.f * N)) : st === 'air' ? (act ? sh('fatk', act - 1) : sh('air', flo(P.u * N), Math.round(P.h * 3))) : act ? sh('atk', act - 1) : q.g >= 0 ? (chase && P.r > 0.06 ? sh('run', a.run ? q.g : flo(P.g * N)) : sh('walk', q.g)) : sh('idle', flo((q.now + a.seed) * 5));
                return { cv: r.cv, fx: r.fx, fy: r.fy, scale: 1, alpha: 1, view: v, shw: this.shw, dead: this.dead, z: (P.z || 0) * C.z * U };
            },
            /* desenhos que ele vai precisar (warm.js): parado, passada e a corridinha com o pulo na vista de agora */
            sprites(view, c1, c2) { const out = [], add = (v, m, n, h) => { for (let i = 0; i < n; i++) out.push(() => shot(id, v, m, i, c1, c2, h)); }; add(view, 'idle', N); const now = out.length; add(view, 'walk', N); if (view !== 'side') add('side', 'walk', N); add('side', 'run', N); add('side', 'take', N); add('side', 'air', N, 0); return { now, list: out }; }
        };
    }
    Object.keys(KIN).forEach((id) => { SP['dk_' + id] = kind(id); });
    /* dragão ou dragonete sem desenho próprio (criado na aba Dev): o jovem e o filhote */
    const alias = (sp, id) => { const base = kind(id); SP[sp] = base; }; alias('dragon', 'jovem'); alias('whelp', 'filhote'); SP.dragon.w = 150; SP.whelp.w = 72;
    const old = PX.Mob.frame; PX.Mob.frame = function (sp, st) { const d = SP[sp]; return d && d.own ? d.frame(st) : old(sp, st); };
    PX.Dragons = { KIN, shot, pilot, N, cache };
})(typeof window !== 'undefined' ? window : globalThis);
