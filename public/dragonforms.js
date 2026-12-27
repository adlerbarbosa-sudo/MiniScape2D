/* ============================================================
   MiniScape 2D - FORMAS DE DRAGÃO (motor)
   Cada dragão é um esqueleto coberto de volumes: correntes de esferas (corpo, pescoço, pernas, cauda, chifres)
   e placas (asas, cabeça, espinhos) num espaço com profundidade. A luz sai da curva do volume, as escamas e
   as placas da barriga seguem o corpo, e o contorno interno nasce onde uma peça passa na frente da outra.
   Coordenadas em pixels da arte (1 px = 2 unidades do mundo): x para a frente (direita), y para baixo com 0 no chão, z para quem olha.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX) return;
    const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, rnd = Math.round, hyp = Math.hypot, flo = Math.floor;
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;

    /* ---------- cores: rampa de 8 tons, sombra fria e luz quente ---------- */
    const hex = (c) => { const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const str = (r, g, b) => '#' + [r, g, b].map((v) => ('0' + rnd(clamp(v, 0, 255)).toString(16)).slice(-2)).join('');
    function hsl(c) { let [r, g, b] = hex(c).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); return [(mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s, l]; }
    function rgb(h, s, l) { h = ((h % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1); const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; }; return str(f(0), f(8), f(4)); }
    const to = (h, t, k) => { const d = ((t - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(abs(d), k); };
    const RC = {};
    function ramp(c, o) {   // 8 tons: 0 = quase preto .. 4 = a cor pedida .. 7 = brilho
        o = o || {}; const key = c + '|' + (o.sh || 0) + '|' + (o.hi || 0); if (RC[key]) return RC[key];
        const [h, s, l] = hsl(c), L = [0.2, 0.36, 0.56, 0.78, 1], out = [];
        for (let i = 0; i < 5; i++) out.push(rgb(to(h, o.sh || 265, (4 - i) * 8), s * (1 - (4 - i) * 0.05), l * L[i]));
        for (let i = 1; i <= 3; i++) out.push(rgb(to(h, o.hi || 48, i * 8), Math.min(1, s * (1 + i * 0.06)), l + (0.96 - l) * [0, 0.14, 0.3, 0.55][i]));
        return (RC[key] = out);
    }
    const mix = PX.mix, OUTC = {}; const outline = (c) => OUTC[c] || (OUTC[c] = mix(c, '#0c0610', 0.82));

    /* ---------- cena com profundidade ---------- */
    const LX = 0.30, LY = -0.78, LZ = 0.55;   // luz: de cima, um pouco da frente
    function Scene(w, h, ox, oy) {
        const n = w * h; this.w = w; this.h = h; this.ox = ox; this.oy = oy;
        this.z = new Float32Array(n).fill(-1e9); this.t = new Float32Array(n); this.m = new Array(n).fill(null); this.p = new Int16Array(n); this.fx = new Float32Array(n);
        this.pid = 0; this.dots = []; this.k = 1;   // k: escala do desenho inteiro
    }
    const SP = Scene.prototype;
    SP.put = function (x, y, z, tone, mat, pid, fx) { x += this.ox; y += this.oy; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (z <= this.z[i]) return; this.z[i] = z; this.t[i] = tone; this.m[i] = mat; this.p[i] = pid; this.fx[i] = fx || 0; };
    const cat = (p0, p1, p2, p3, t) => { const a = t * t, b = a * t; return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * a + (3 * p1 - p0 - 3 * p2 + p3) * b); };
    function smooth(pts, step) {   // Catmull-Rom: [x, y, z, r] -> amostras com tangente e distância percorrida
        const out = [], n = pts.length; let s = 0;
        for (let i = 0; i < n - 1; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)], len = hyp(c[0] - b[0], c[1] - b[1], (c[2] - b[2])), k = Math.max(1, Math.ceil(len / (step || 0.8)));
            for (let j = 0; j < k + (i === n - 2 ? 1 : 0); j++) { const t = j / k, q = [0, 1, 2, 3].map((e) => cat(a[e], b[e], c[e], d[e], t)); q[3] = Math.max(0.3, q[3]); if (out.length) { const l = out[out.length - 1]; s += hyp(q[0] - l[0], q[1] - l[1]); } q[4] = s; out.push(q); }
        }
        for (let i = 0; i < out.length; i++) { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; out[i][5] = (b[0] - a[0]) / l; out[i][6] = (b[1] - a[1]) / l; }
        return out;
    }
    /* volume ao longo de uma linha. o: { m: material, belly: material da barriga, bw: largura da barriga (cosseno), plate: passo das placas, scale: passo das escamas, dark: tons a menos, ring: anéis (chifre), sq: achatamento em z } */
    const TZ = new Float32Array(640 * 512), TK = new Int32Array(640 * 512), TX = new Float32Array(640 * 512), TY = new Float32Array(640 * 512);   // rascunho de uma peça
    SP.chain = function (pts, o) {
        const S = smooth(pts, o.step), id = o.id || ++this.pid, dk = o.dark || 0, len = S[S.length - 1][4], g = this.k, W = this.w, H = this.h, ox = this.ox, oy = this.oy, mrk = [];
        let bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1;   // guarda o ponto mais alto por pixel desta peça e só depois calcula a luz
        for (let k = 0; k < S.length; k++) { const q = S[k], r = Math.max(0.3, q[3] * g), qx = q[0] * g + ox, qy = q[1] * g + oy, qz = q[2] * g, x0 = Math.max(0, flo(qx - r)), x1 = Math.min(W - 1, Math.ceil(qx + r)), y0 = Math.max(0, flo(qy - r)), y1 = Math.min(H - 1, Math.ceil(qy + r)), r2 = r * r;
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = x + 0.5 - qx, dy = y + 0.5 - qy, d2 = dx * dx + dy * dy; if (d2 > r2) continue; const h = Math.sqrt(r2 - d2) * (o.sq || 1) + qz, i = y * W + x; if (TK[i] === 0) mrk.push(i); else if (h <= TZ[i]) continue; TK[i] = k + 1; TZ[i] = h; TX[i] = dx / r; TY[i] = dy / r; } }
        for (let n = 0; n < mrk.length; n++) {
            const i = mrk[n], x = i % W - ox, y = flo(i / W) - oy, q = S[TK[i] - 1], qr = q[3] * g; TK[i] = 0; const nx = TX[i], ny = TY[i], nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), s = q[4] * g, v = -nx * q[6] + ny * q[5];   // v: 1 = ventre, -1 = dorso
            const l = nx * LX + ny * LY + nz * LZ; let tone = 2.75 + l * 3.5, mat = o.m; tone -= dk;
            if (ny > 0.55 && nz < 0.7) tone += 0.35 * (o.bounce == null ? 1 : o.bounce);   // luz que volta do chão
            if (o.belly && v > (o.bw == null ? 0.42 : o.bw)) { mat = o.belly; tone += 0.9; const pl = o.plate || 4, f = ((s + (v - 0.5) * 2) % pl + pl) % pl; if (f < 1) tone -= 1.7; else if (f < 2) tone += 0.5; }
            else if (o.scale && qr > 3.5) {   // escamas: meia-lua escura e um ponto de luz, em fileiras alternadas
                const c = o.scale, hh = c * 0.72, ang = Math.asin(clamp(v, -1, 1)) * qr + 100, ro = flo(ang / hh), w = ang / hh - ro, sh = (ro & 1) * c * 0.5, u = ((((s + sh) % c) + c) % c) / c, cv = 0.5 - 0.5 * cos((w - 0.5) * PI);   // borda curva de cada escama
                const ed = abs(u - (0.86 - 0.34 * cv * 2)) * c; if (tone > 1.8 && tone < 6.2 && abs(v) < 0.86) { if (ed < 0.62) tone -= 0.9; else if (u < 0.86 - 0.68 * cv && u > 0.5 - 0.68 * cv && w > 0.3 && w < 0.7) tone += 0.35; }
            }
            if (o.ring) { const f = (s % o.ring); if (f < 1) tone -= 1.2; }
            if (o.fn) { const e = o.fn({ s, v, len, nx, ny, nz, tone, x, y, r: qr, f: q[4] / len }); if (e != null) { if (typeof e === 'number') tone = e; else { tone = e.tone == null ? tone : e.tone; mat = e.m || mat; } } }
            this.put(x, y, TZ[i], clamp(tone, 0, 7.99), mat, id, 0);
        }
        return S;
    };
    /* placa lisa: polígono com tom fixo ou função (x, y) -> tom. Um pixel entra quando mais da metade está coberta */
    SP.poly = function (P0, z, mat, tone, o) {
        o = o || {}; const g = this.k, P = g === 1 ? P0 : P0.map((p) => [p[0] * g, p[1] * g]), id = o.id || ++this.pid; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        x0 = flo(x0); x1 = Math.ceil(x1); const w = x1 - x0 + 1, cov = new Uint8Array(w), need = o.cov || 5; z *= g;
        for (let y = flo(y0); y <= Math.ceil(y1); y++) {
            cov.fill(0); let any = false;
            for (let k = 0; k < 3; k++) { const sy = y + (k + 0.5) / 3, X = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > sy) !== (b[1] > sy)) X.push((b[0] - a[0]) * (sy - a[1]) / (b[1] - a[1]) + a[0]); }
                if (X.length < 2) continue; X.sort((a, b) => a - b); any = true; for (let i = 0; i + 1 < X.length; i += 2) { const s0 = Math.max(0, Math.ceil((X[i] - x0) * 3 - 0.5)), s1 = Math.min(w * 3 - 1, Math.ceil((X[i + 1] - x0) * 3 - 0.5) - 1); for (let s = s0; s <= s1; s++) cov[(s / 3) | 0]++; } }
            if (!any) continue; for (let i = 0; i < w; i++) if (cov[i] >= need) { const x = x0 + i, t = typeof tone === 'function' ? tone((x + 0.5) / g, (y + 0.5) / g) : tone; if (t != null) this.put(x, y, z, clamp(t - (o.dark || 0), 0, 7.99), mat, id, 0); }
        }
    };
    SP.dot = function (x, y, c, always) { this.dots.push([rnd(x * this.k - 0.5), rnd(y * this.k - 0.5), c, always]); };
    SP.line = function (a, b, z, mat, tone, id) { const n = Math.ceil(Math.max(abs(a[0] - b[0]), abs(a[1] - b[1]))) || 1; for (let i = 0; i <= n; i++) this.put(flo(lerp(a[0], b[0], i / n)), flo(lerp(a[1], b[1], i / n)), z, tone, mat, id || this.pid, 0); };

    /* ---------- asa de couro: braço, dedos e membrana recortada ---------- */
    // o: { S, E, W, T: [pontas], H: onde prende no corpo, z, m: membrana, b: ossos, dark, r: grossura do braço, sag, torn: buracos e franjas }
    const quad = (a, c, b, t) => { const k = 1 - t; return [k * k * a[0] + 2 * k * t * c[0] + t * t * b[0], k * k * a[1] + 2 * k * t * c[1] + t * t * b[1]]; };
    SP.wing = function (o) {
        const W = o.W, T = o.T, z = o.z, dk = o.dark || 0, sag = o.sag == null ? 0.24 : o.sag, id = ++this.pid, bow = o.bow == null ? 0.1 : o.bow;
        const fing = T.map((t) => { const dx = t[0] - W[0], dy = t[1] - W[1], c = [W[0] + dx * 0.5 + dy * bow, W[1] + dy * 0.5 - dx * bow]; const L = []; for (let i = 0; i <= 12; i++) L.push(quad(W, c, t, i / 12)); return L; });
        const last = [o.W, o.E, o.S, o.H];   // última membrana: do dedo de dentro até o corpo
        const edge = (a, b, n) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, c = [mx + (W[0] - mx) * sag * 2, my + (W[1] - my) * sag * 2], L = []; for (let i = 1; i < 12; i++) { const q = quad(a, c, b, i / 12); if (o.torn) { const j = ((i * 7 + n * 5) % 4) - 1.4; q[0] += (q[0] - W[0]) * 0.035 * j; q[1] += (q[1] - W[1]) * 0.035 * j; } L.push(q); } return L; };
        const cell = (F0, F1, n) => {
            const a = F0[12], b = F1[F1.length - 1], P = F0.concat(edge(a, b, n), F1.slice().reverse()), L0 = hyp(a[0] - W[0], a[1] - W[1]), ang = (p) => Math.atan2(p[1] - W[1], p[0] - W[0]), A0 = ang(a); let A1 = ang(b); let dA = ((A1 - A0 + PI * 3) % TAU) - PI; if (abs(dA) < 0.01) dA = 0.01;
            this.poly(P, z - 0.01 * n, o.m, (x, y) => {
                const d = hyp(x - W[0], y - W[1]) / L0; let u = (((Math.atan2(y - W[1], x - W[0]) - A0 + PI * 3) % TAU) - PI) / dA; u = clamp(u, 0, 1);
                if (o.torn && d > 0.35) { const hx = flo((x + n * 13) / 5), hy = flo((y + n * 7) / 5), hv = abs(sin(hx * 12.9 + hy * 78.2) * 43758.5) % 1; if (hv < 0.13 * o.torn && hyp(((x + n * 13) / 5) % 1 - 0.5, ((y + n * 7) / 5) % 1 - 0.5) < 0.42) return null; }
                let t = 3.1 + 1.5 * sin(clamp(u, 0, 1) * PI * 0.9 + 0.1) + (d - 0.55) * 1.6 - u * 0.5;   // bojo de cada gomo, mais claro perto da borda (a luz atravessa)
                if (d > 0.45 && abs(u - 0.5) < 0.035 / d * 1.2 && ((x + y) | 0) % 5) t -= 0.7;   // nervura fina
                if (u * d * L0 * abs(dA) < 1.6) t -= 1.3;
                return t;
            }, { id: id * 1, dark: dk });
        };
        // corpo -> ponta: cada gomo da frente cobre o de trás
        { const F0 = fing[T.length - 1], P1 = [W, o.E, o.S, o.H], P = F0.concat(edge(F0[12], o.H, 9), [o.H, o.S, o.E]); const L0 = hyp(F0[12][0] - W[0], F0[12][1] - W[1]);
            this.poly(P, z - 0.2, o.m, (x, y) => { const d = hyp(x - W[0], y - W[1]) / L0, e = hyp(x - o.S[0], y - o.S[1]) / L0; if (o.torn && d > 0.5) { const hx = flo(x / 5), hy = flo(y / 5), hv = abs(sin(hx * 12.9 + hy * 78.2) * 43758.5) % 1; if (hv < 0.12 * o.torn && hyp((x / 5 + 400) % 1 - 0.5, (y / 5 + 400) % 1 - 0.5) < 0.42) return null; } return 1.9 + clamp(d, 0, 1.2) * 1.5 - (e < 0.35 ? 0.8 : 0) + 0.5 * sin(x * 0.5 + y * 0.32); }, { id, dark: dk }); }
        for (let i = T.length - 2; i >= 0; i--) cell(fing[i], fing[i + 1], i + 1);
        const r = o.r || 2;
        for (let i = T.length - 1; i >= 0; i--) { const L = fing[i]; this.chain([0, 4, 8, 12].map((k) => [L[k][0], L[k][1], z + 0.4 + (T.length - i) * 0.05, lerp(i ? r * 0.55 : r * 0.7, 0.55, k / 12)]), { m: o.b, dark: dk + 0.2, step: 0.6 }); }
        this.chain([[o.S[0], o.S[1], z + 0.8, r * 1.55], [lerp(o.S[0], o.E[0], 0.5), lerp(o.S[1], o.E[1], 0.5), z + 1, r * 1.45], [o.E[0], o.E[1], z + 1, r * 0.95]], { m: o.b, dark: dk, scale: 0 });
        this.chain([[o.E[0], o.E[1], z + 1, r * 0.95], [lerp(o.E[0], W[0], 0.4), lerp(o.E[1], W[1], 0.4), z + 1.2, r * 1.15], [W[0], W[1], z + 1.1, r * 0.8]], { m: o.b, dark: dk });
        if (o.claw) { const c = o.claw, d = o.cd || [0.5, -1]; this.chain([[W[0], W[1], z + 2, r * 0.62], [W[0] + d[0] * c * 0.6, W[1] + d[1] * c * 0.55, z + 2, r * 0.45], [W[0] + d[0] * c * 1.3, W[1] + d[1] * c * 0.9, z + 2, 0.4]], { m: o.cm || 'horn', dark: dk * 0.6 }); }
    };

    /* ---------- acabamento ---------- */
    SP.finish = function (MATS, glow) {
        const W = this.w, H = this.h, B = new PX.Buf(W, H), z = this.z, p = this.p;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const i = y * W + x, mt = this.m[i]; if (!mt) continue; const R = MATS[mt]; let t = this.t[i], ol = false;
            if (!R.flat) for (let k = 0; k < 4; k++) { const j = k === 0 ? i - 1 : k === 1 ? i + 1 : k === 2 ? i - W : i + W; if (j < 0 || j >= W * H || !this.m[j] || p[j] === p[i]) continue; const g = z[j] - z[i]; if (g > 2.2) ol = true; else if (g > 0.3 && k !== 3) t -= 0.8; }
            if (!R.flat && !ol) { const a = i - W * 2 >= 0 && this.m[i - W * 2] && p[i - W * 2] !== p[i] && z[i - W * 2] - z[i] > 2.2; if (a) t -= 1.1; }   // sombra da peça de cima
            B.p[i] = ol ? R[0] : R[clamp(flo(t), 0, R.length - 1)];
        }
        const src = B.p.slice();
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (src[i]) continue; const n = (y + 1 < H && src[i + W]) || (y && src[i - W]) || (x && src[i - 1]) || (x + 1 < W && src[i + 1]); if (n) B.p[i] = outline(n); }
        this.dots.forEach((d) => { const x = d[0] + this.ox, y = d[1] + this.oy; if (x >= 0 && y >= 0 && x < W && y < H) B.p[y * W + x] = d[2]; });
        return B;
    };

    /* ---------- pernas e passos ---------- */
    function step(ph, S, lift, duty) { ph = ((ph % 1) + 1) % 1; if (ph < duty) { const k = ph / duty; return { x: S / 2 - S * k, up: 0, a: 0 }; } const u = (ph - duty) / (1 - duty), e = u * u * (3 - 2 * u); return { x: -S / 2 + S * e, up: lift * sin(PI * Math.pow(u, 0.85)), a: sin(PI * u) }; }
    function ik(hx, hy, fx, fy, l1, l2, bend) { let dx = fx - hx, dy = fy - hy, d = hyp(dx, dy); const mx = l1 + l2 - 0.05; if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; } if (d < 0.01) d = 0.01; const a = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), ux = dx / d, uy = dy / d; return [hx + ux * a - uy * h * bend, hy + uy * a + ux * h * bend, hx + dx, hy + dy]; }
    /* perna: quadril -> joelho -> tornozelo -> pata com garras. L: { l: [coxa, canela, pé], r: [quadril, joelho, tornozelo, pata], bend, foot: inclinação do pé, toe: tamanho dos dedos } */
    SP.leg = function (hip, foot, L, o) {
        const up = foot.up || 0, an = (L.foot || 0.5) + (foot.a || 0) * 0.7, fx = foot.x, fy = -L.r[3] * 0.9 - up, ax = fx - sin(an) * L.l[2], ay = fy - cos(an) * L.l[2], k = ik(hip[0], hip[1], ax, ay, L.l[0], L.l[1], L.bend), z = hip[2], id = ++this.pid;
        const mm = { m: o.m, dark: o.dark, scale: o.scale, id, fn: o.fn };
        this.chain([[hip[0], hip[1], z - 1, L.r[0]], [lerp(hip[0], k[0], 0.5), lerp(hip[1], k[1], 0.5), z + 1, lerp(L.r[0], L.r[1], 0.4)], [k[0], k[1], z + 1.5, L.r[1]]], mm);
        this.chain([[k[0], k[1], z + 1.5, L.r[1]], [lerp(k[0], k[2], 0.35), lerp(k[1], k[3], 0.35), z + 1.6, L.r[1] * 0.95], [k[2], k[3], z + 1.5, L.r[2]]], Object.assign({}, mm, { scale: 0 }));
        this.chain([[k[2], k[3], z + 1.5, L.r[2]], [fx, fy, z + 2, L.r[3]]], Object.assign({}, mm, { scale: 0 }));
        const t = L.toe || 3, dr = foot.a ? foot.a * 0.6 : 0, ca = cos(dr), sa = sin(dr), nt = L.nt || 3;
        for (let i = 0; i < nt; i++) { const q = (i - 0.6) * 1.0, r = L.r[3] * 0.62, x0 = fx + q * L.r[3] * 0.55, zz = z + 3 + (nt - i) * 0.6, X = (d, h) => [x0 + d * ca - h * sa, fy + d * sa + h * ca], a = X(0, L.r[3] * 0.3), b = X(t * 0.75, L.r[3] * 0.9 - r), c = X(t * 1.05 + 0.4, L.r[3] * 0.9 - r + 0.4), e = X(t * 1.05 + (L.claw || 2.4), L.r[3] * 0.9 + 0.1);
            this.chain([[a[0], a[1], zz, r], [b[0], b[1], zz, r]], { m: o.m, dark: (o.dark || 0) - 0.3, id: id });
            this.chain([[c[0], c[1], zz + 0.8, Math.min(r, 1.25)], [e[0], e[1], zz + 0.8, 0.5]], { m: 'claw', dark: (o.dark || 0) * 0.7 }); }
        if (L.heel) this.chain([[fx - 1, fy, z + 2, L.r[3] * 0.5], [fx - L.heel, fy + L.r[3] * 0.6, z + 2, 0.5]], { m: 'claw', dark: (o.dark || 0) * 0.7 });
        return k;
    };
    /* espinhos na linha do dorso de uma corrente já desenhada */
    SP.spines = function (S, from, to, gap, h, o) {
        const L = S[S.length - 1][4]; let nx = from * L, i = 0, n = 0;
        while (i < S.length && nx <= to * L) { while (i < S.length && S[i][4] < nx) i++; if (i >= S.length) break; const q = S[i], u = (nx / L - from) / (to - from), hh = typeof h === 'function' ? h(u, n) : h, px = q[6], py = -q[5], bx = q[0] + px * (q[3] - 1.2), by = q[1] + py * (q[3] - 1.2), w = (o.w || 0.42) * hh + 0.8, lean = o.lean == null ? 0.7 : o.lean, tx = q[0] + px * (q[3] + hh) - q[5] * hh * lean, ty = q[1] + py * (q[3] + hh) - q[6] * hh * lean;
            const a = [bx - q[5] * w, by - q[6] * w], b = [bx + q[5] * w, by + q[6] * w], id = ++this.pid; this.poly([a, b, [tx, ty]], q[2] + (o.dz || 0) - 0.5 + n * 0.01, o.m || 'spine', o.tone || 3.2, { id, dark: o.dark, cov: 4 }); this.poly([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [tx, ty]], q[2] + (o.dz || 0) - 0.4 + n * 0.01, o.m || 'spine', (o.tone || 3.2) + 2, { id, dark: o.dark, cov: 4 });
            nx += typeof gap === 'function' ? gap(u) : gap; n++; }
    };
    /* peças soltas da cabeça: polígonos em coordenadas próprias, girados e postos no lugar */
    SP.local = function (x, y, ang, k, z) {
        const c = cos(ang) * k, s = sin(ang) * k, me = this, id = ++me.pid, T = (p) => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c];
        return { T, id, z, k, poly: (P, mat, tone, dz, o) => me.poly(P.map(T), z + (dz || 0), mat, tone, Object.assign({ id, cov: 5 }, o)), chain: (P, o, dz) => me.chain(P.map((q) => { const t = T(q); return [t[0], t[1], z + (dz || 0) + (q[3] || 0), q[2] * k]; }), o), dot: (px, py, col) => { const t = T([px, py]); me.dot(t[0], t[1], col); } };
    };
    /* asa batendo de verdade: braço em 3D [frente, fora, cima] projetado para a vista. e = elevação do braço, do antebraço e dos dedos (graus); fold 0 aberta .. 1 fechada
       devolve os pontos que SP.wing pede, a partir do ombro (x, y) */
    const RAD = PI / 180, FING = [[-2, 0.76], [32, 0.86], [62, 0.84], [90, 0.68]];
    function wing3(o) {   // sweep: asa jogada para trás (graus); de frente e de costas ela aparece em ângulo, como de lado, e não esticada em cruz
        const v = o.view || 'side', sw = o.sweep || 0, sd = o.side, R = o.R, f = o.fold || 0, e = o.e, near = sd > 0, dir = (sw, th) => [-sin(sw * RAD), cos(sw * RAD) * cos(th * RAD), cos(sw * RAD) * sin(th * RAD)], tw = o.tw || 0, add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k - Math.min(0, d[0]) * k * tw];   // tw: a borda de trás sobe na descida e cai na subida, porque o ar empurra o couro
        const yaw = near ? 0.5 : 0.22, cv = v === 'side' ? 0.95 : 0.86, sv = v === 'side' ? 0.42 : 0.5;
        const pr = v === 'side' ? (q) => [o.x + q[0] - q[1] * yaw, o.y - q[2] * cv + sd * q[1] * sv] : v === 'front' ? (q) => [o.x + sd * q[1], o.y - q[2] * cv + q[0] * sv] : (q) => [o.x + sd * q[1], o.y - q[2] * cv - q[0] * sv];
        const S = [0, 0, 0], E = add(S, dir(22 + 34 * f + sw, e[0]), R * 0.32), W = add(E, dir(-14 - 34 * f + sw * 1.1, e[1]), R * 0.36), T = FING.map((g, i) => add(W, dir(g[0] + f * (34 - g[0] * 0.1) + sw * (1 - i * 0.16), e[2] - i * 3 * (o.lag || 0)), R * g[1])), H = o.H ? [o.H[0], o.H[1]] : pr([-R * 0.5, R * 0.03, -R * 0.02]);
        return { S: pr(S), E: pr(E), W: pr(W), T: T.map(pr), H };
    }
    /* batida: p em voltas; 0 = asa no alto. O punho e os dedos atrasam, e na subida a asa fecha um pouco */
    const flap = (u, A, m) => { const p = TAU * u + 0.35 * sin(TAU * u), f = Math.max(0, -sin(p - 0.25)); return { e: [m + A * cos(p), m * 0.7 + A * 0.95 * cos(p - 0.55) + 6 * f, m * 0.4 + A * 1.1 * cos(p - 1.05) - 20 * f], fold: 0.6 * f, tw: 0.5 * sin(p - 0.35), lag: sin(p - 1) }; };
    PX.DragonKit = { wing3, flap, Scene, ramp, step, ik, smooth, mix, clamp, lerp, hsl, rgb };
})(typeof window !== 'undefined' ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, step, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF = PX.DF || {};
    const TEETH = ['#8a7a70', '#a89888', '#cfc2ac', '#e6dcc6', '#f6f0e0', '#fffaf0', '#ffffff', '#ffffff'];
    F.base = (c, o) => Object.assign({ main: ramp(o.main || c), belly: ramp(o.belly || '#e9c88a'), horn: ramp(o.horn || '#d9c7a0'), claw: ramp(o.claw || '#e6dcc4'), mem: ramp(o.mem || c), bone: ramp(o.bone || o.main || c), spine: ramp(o.spine || '#d9c7a0'), teeth: TEETH, mouth: ramp('#8a1f2a'), tongue: ramp('#d85a5a') }, o.x || {});
    F.atkCurve = (f) => clamp(f < 0.35 ? -f / 0.35 : f < 0.5 ? lerp(-1, 1, (f - 0.35) / 0.15) : f < 0.8 ? 1 : lerp(1, 0, (f - 0.8) / 0.2), -1, 1);
    /* SERPE: duas pernas; os braços são as asas e ela anda apoiada nos punhos, com os dedos dobrados para trás */
    F.serpe = { name: 'Serpe', W: 192, H: 116, ox: 96, oy: 110, draw(c, q) {
        const B = new Scene(192, 116, 96, 110), p = TAU * q.f, run = q.mode === 'run', atk = q.mode === 'atk', mv = q.mode === 'walk' || run, A = atk ? F.atkCurve(q.f) : 0, jaw = Math.max(0, A);
        const br = mv ? 0 : sin(p), bob = mv ? sin(p * 2) * (run ? 2 : 1) : br * 0.5, sh = A * 5, m = { m: 'main', scale: 4.4 };
        const S = run ? 26 : 17, st = (o) => mv ? step(q.f + o, S, run ? 8 : 5, run ? 0.45 : 0.6) : { x: 0, up: 0, a: 0 };
        const hip = [-18, -33 + bob], ch = [12 + sh, -36 - bob * 0.8 + (A < 0 ? -A * 3 : 0)];
        const HL = { l: [17, 17, 11], r: [8.6, 4.4, 2.8, 2.8], bend: -1, foot: 0.65, toe: 4.6, claw: 3.4, heel: 5 };
        const leg = (dx, o, z, dk) => { const s = st(o); B.leg([hip[0] + dx, hip[1] + 3, z], { x: -16 + dx * 1.4 + s.x, up: s.up, a: s.a }, HL, { m: 'main', dark: dk, scale: dk ? 0 : 4.4 }); };
        leg(5, 0.5, -14, 1.7);
        const tw = (i) => sin(p - i * 0.8) * i * (mv ? 1.1 : 0.8);
        const hx = 47 + A * 13 + (run ? 7 : 0), hy = -66 + (A > 0 ? A * 22 : A * 6) + (run ? 16 : 0) + br - bob * 0.4;
        const body = B.chain([[-82, -34 + tw(5), 0, 0.9], [-74, -24 + tw(4), 0, 1.7], [-62, -17 + tw(3), 0, 2.7], [-48, -17 + tw(2), 0, 3.8], [-34, -25 + tw(1), 0, 5.6], [hip[0], hip[1], 0, 8.6], [-4, -36, 0, 9.4 + br * 0.3], [ch[0], ch[1], 0, 10.6 + br * 0.4],
            [22 + sh, -45 - bob * 0.6, 0, 7.4], [lerp(29, hx, 0.2) + sh * 0.4, lerp(-57, hy, 0.12), 0, 5.4], [lerp(36, hx - 6, 0.6), lerp(-69, hy - 2, 0.55), 0, 4.8], [hx - 3, hy - 1, 0, 4.6], [hx + 3, hy + 1, 0, 4.4]], Object.assign({ belly: 'belly', bw: 0.45, plate: 3.4 }, m));
        B.spines(body, 0.06, 0.97, 4.2, (u, n) => (n % 2 ? 2.6 : 4.4) + 3.6 * sin(u * PI) ** 2, { lean: 1.05, w: 0.3 });
        { const t = body[0], a = Math.atan2(-t[6], -t[5]), L = B.local(t[0], t[1], a, 1, 1); L.poly([[-3, 0], [3, -1.6], [12, -4], [6, 0.6]], 'spine', 5); L.poly([[-3, 0], [6, 0.6], [9, 5], [2, 2.4]], 'spine', 3); }
        leg(0, 0, 8, 0);
        // braço-asa apoiado no chão
        const arm = (dx, o, z, dk) => { const s = st(o), S0 = [ch[0] + 1 + dx, ch[1] - 4], wx = 24 + dx + s.x + (A > 0 ? A * 6 : 0), wy = -3 - s.up * 1.2 - (A > 0 ? 0 : A * -6), e = K.ik(S0[0], S0[1], wx, wy, 25, 32, 1), W = [wx, wy], fo = s.up * 0.8;
            B.wing({ S: S0, E: [e[0], e[1]], W, T: [[wx - 56, wy - 68 + fo], [wx - 68, wy - 49 + fo], [wx - 70, wy - 28 + fo * 0.7], [wx - 56, wy - 12 + fo * 0.5]], H: [-22 + dx, -30], z, m: 'mem', b: 'bone', dark: dk, r: 2.7, sag: 0.13, bow: 0.13 });
            for (let i = 0; i < 2; i++) B.chain([[wx + 1, wy, z + 4 + i, 2], [wx + 4 + i * 2, wy + 0.6, z + 4 + i, 1.5], [wx + 8 + i * 2.4, wy + 2.6, z + 4 + i, 0.5]], { m: 'claw', dark: dk * 0.7 }); };
        arm(9, run ? 0.1 : 0.75, -22, 1.6); arm(0, run ? 0.6 : 0.25, 14, 0);
        // cabeça comprida, coroa de espinhos
        const an = (run ? 0.1 : 0.3) + A * 0.05, H = B.local(hx, hy, an, 1, 4), J = B.local(H.T([1, 3])[0], H.T([1, 3])[1], an + jaw * 0.55, 1, 3);
        const hn = (P, z, dk) => H.chain(P, { m: 'horn', dark: dk || 0 }, z);
        hn([[1, -4, 2], [-8, -10, 1.6], [-17, -12, 0.5]], -6, 1.4); hn([[-1, -1, 2], [-9, -4, 1.5], [-18, -3, 0.5]], -6, 1.4);
        if (jaw > 0.05) { J.poly([[0, -3], [26, -2], [24, 3], [4, 4]], 'mouth', 2, -0.5); J.chain([[4, 1, 1.3], [14, -0.4, 1.4], [21, -3 * jaw, 0.7]], { m: 'tongue' }, 0.2); }
        J.poly([[-3, 0], [8, 1], [18, 0.4], [28, -0.6], [29.5, 0.6], [26, 2.6], [16, 3.6], [6, 4.6], [-1, 3.4]], 'main', 2.4, 0.4); J.poly([[4, 3], [16, 2.4], [27, 1], [26, 2.6], [16, 3.6], [6, 4.6]], 'belly', 3.4, 0.5);
        [6, 10, 14, 18, 22, 26].forEach((x, i) => J.poly([[x - 1, 0.8 - x * 0.05], [x + 1, 0.8 - x * 0.05], [x + 0.6, -2.4 - (i === 5 ? 1 : 0)]], 'teeth', 4, 0.3));
        H.poly([[-5, -3], [0, -6.4], [7, -7], [12, -4.6], [20, -3], [27, -3.6], [31, -2], [32, 1], [30, 2.6], [20, 2.4], [10, 3], [5, 5], [0, 6], [-4, 3]], 'main', 3.6, 1);
        H.poly([[-4, -3.6], [0, -6.4], [7, -7], [12, -4.6], [20, -3], [27, -3.6], [31, -2], [22, -0.8], [12, -1.4], [4, -3.4]], 'main', 5.4, 1.1);
        H.poly([[9, 1.4], [20, 0.9], [32, 0.8], [30, 2.6], [20, 2.4], [10, 3]], 'main', 2.5, 1.2); H.poly([[-3, -1], [4, 0], [6, 3], [1, 5], [-3, 3]], 'main', 4.4, 1.2);
        H.poly([[4, -4.4], [13, -2.4], [10, -0.4], [5, -1.2]], 'main', 0.5, 1.4); H.poly([[2, -8], [8, -8], [14, -4], [12.6, -2.8], [8, -4.8], [2, -5.4]], 'main', 6.4, 1.5);
        const e = H.T([8.4, -2.1]); B.dot(e[0] - 1, e[1], '#ffd23a'); B.dot(e[0], e[1], '#fffac0'); B.dot(e[0] + 1, e[1], '#200a10'); B.dot(e[0], e[1] + 1, '#e8a01a');
        const n = H.T([29, -1]); B.dot(n[0], n[1], '#180a10');
        [30, 26, 22, 18, 14, 10].forEach((x, i) => H.poly([[x - 1.1, 1.6], [x + 1, 1.6], [x - 0.2, 4.4 + (i === 0 || i === 3 ? 1.6 : 0)]], 'teeth', 5, 1.6));
        hn([[2, -6, 2.2], [-7, -12, 1.9], [-19, -15, 0.5]], 3); hn([[-1, -3, 2.2], [-10, -6, 1.8], [-21, -6, 0.5]], 3.5); hn([[-2, 0, 1.9], [-9, 0.6, 1.5], [-17, 3.4, 0.5]], 4); hn([[-1, 3, 1.6], [-6, 5.4, 1.2], [-11, 9.6, 0.5]], 4);
        return B.finish(F.base(c, { main: mix(c, '#20202e', 0.52), mem: mix(c, '#ffb060', 0.18), belly: mix(c, '#d8c8a8', 0.72), horn: '#8c8390', spine: mix(c, '#2a2030', 0.2), claw: '#d8d0c4', x: {} }));
    } };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, step, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
    const F = PX.DF = PX.DF || {};
    const base = (c, o) => Object.assign({ main: ramp(c), belly: ramp(o.belly || '#e9c88a'), horn: ramp(o.horn || '#d9c7a0'), claw: ramp(o.claw || '#e6dcc4'), mem: ramp(o.mem || c), bone: ramp(o.bone || c), spine: ramp(o.spine || '#d9c7a0'), teeth: ['#8a7a70', '#a89888', '#cfc2ac', '#e6dcc6', '#f6f0e0', '#fffaf0', '#ffffff', '#ffffff'], mouth: ramp('#8a1f2a'), tongue: ramp('#d85a5a') }, o.x || {});
    /* q: { mode: idle|walk|run|atk, f: 0..1 } */
    const ez = (t) => t * t * (3 - 2 * t), seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1), bump = (u, a, b) => sin(PI * seg(u, a, b));
    /* q.mode: idle | walk | gal (corrida no chão) | jump (decolagem, uma vez) | air (voando; f = batida, r: 0 parado no ar .. 1 rápido) | land (pouso, uma vez) | atk (no chão) | airatk (no ar; a = bote -1..1)
       pose no ar e nas passagens: y (corpo), pit (focinho para cima), G (patas no chão), wr (asa de descanso), u (batida), r */
    function sky(q) {
        const k = q.f || 0, m = q.mode;
        if (m === 'jump') return { y: 5 * bump(k, 0, 0.3) - 9 * ez(seg(k, 0.24, 0.7)), pit: 1.25 * bump(k, 0.12, 0.96) - 0.7 * bump(k, 0, 0.2), G: 1 - ez(seg(k, 0.36, 0.74)), Gf: 1 - ez(seg(k, 0.22, 0.46)), wr: 1 - ez(seg(k, 0.02, 0.26)), u: seg(k, 0.26, 1), r: ez(seg(k, 0.5, 1)) };
        if (m === 'land') return { y: lerp(-9, 0, ez(seg(k, 0, 0.5))) + 5.5 * bump(k, 0.46, 0.92), pit: 1.3 * bump(k, 0, 0.62) - 0.5 * bump(k, 0.52, 0.9), G: ez(seg(k, 0.06, 0.46)), Gf: ez(seg(k, 0.2, 0.58)), wr: ez(seg(k, 0.6, 0.96)), u: seg(k, 0, 0.58), r: 0 };
        const p = TAU * k, r = q.r || 0; return { y: -9 - cos(p - 0.7) * lerp(2.6, 3.4, r), pit: lerp(0.5, -0.15, r) + 0.12 * sin(p - 0.4), G: 0, Gf: 0, wr: 0, u: k, r };
    }
    const mixP = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), mixW = (a, b, t) => ({ S: mixP(a.S, b.S, t), E: mixP(a.E, b.E, t), W: mixP(a.W, b.W, t), T: a.T.map((v, i) => mixP(v, b.T[i], t)), H: mixP(a.H, b.H, t) });
    F.anciao = { name: 'Ancião', k: 0.8, W: 200, H: 166, ox: 96, oy: 146, draw(c, q) {
        const B = new Scene(200, 166, 96, 146), G = q.mode === 'jump' || q.mode === 'land' || q.mode === 'air' || q.mode === 'airatk' ? sky(q) : null, p = TAU * (G ? G.u : q.f);
        B.k = F.anciao.k; const walk = q.mode === 'walk', run = q.mode === 'gal' || q.mode === 'run', atk = q.mode === 'atk', mv = walk || run, rr = G ? G.r : run ? 0.8 : 0;
        const br = mv ? 0 : G ? sin(p - 0.7) * 0.8 : sin(p), bob = walk ? sin(p * 2) * 0.9 : run || G ? 0 : br * 0.6, gy = G ? G.y : run ? -1.5 - 2.6 * sin(p + 0.9) : 0, gp = G ? G.pit : run ? 0.55 * sin(p + 0.35) : 0, sway = run || G, OY = (x, y) => y + gy - gp * x * 0.24;
        const A = q.mode === 'airatk' ? q.a || 0 : atk ? clamp(q.f < 0.35 ? -q.f / 0.35 : q.f < 0.5 ? lerp(-1, 1, (q.f - 0.35) / 0.15) : q.f < 0.8 ? 1 : lerp(1, 0, (q.f - 0.8) / 0.2), -1, 1) : 0, jaw = A > 0 ? A : 0;   // -1 recolhe, 1 dá o bote
        const sh = A * 4, m = { m: 'main', scale: 5 };
        const hip = [-17, OY(-17, -31 + bob * 0.6)], ch = [15 + sh, OY(15, -35 - bob + (A < 0 ? A * 3 : A * 1.5))];
        // patas
        const S = run ? 27 : 16, du = run ? 0.42 : 0.6, lf = run ? 8 : 4.5, st = (o) => mv ? step(q.f + o, S, lf, du) : { x: 0, up: 0, a: 0 };
        const HL = { l: [16, 15, 10], r: [10, 5.4, 3.3, 3.3], bend: -1, foot: 0.55, toe: 3.6, claw: 3, heel: 4 }, FL = { l: [14, 14, 6], r: [7.5, 4.6, 3.4, 3.4], bend: 1, foot: -0.15, toe: 3.6, claw: 3 };
        const leg = (h, x, o, L, z, dk) => { const hind = L === HL; let f; if (G) { const g = hind ? G.G : G.Gf, w = sin(p - 1 - (dk ? 0.5 : 0)) * 1.4; f = { x: x + lerp(hind ? lerp(-1, -22, rr) : lerp(-5, -13, rr), 0, g), up: lerp((hind ? lerp(9, 17, rr) : lerp(12, 15, rr)) - gy * 0.7 + w + (hind ? 0 : gp * 3), 0, g), a: lerp(hind ? lerp(1.1, 2.1, rr) : lerp(1, 1.7, rr), 0, g) }; } else { const s = st(o); f = { x: x + s.x, up: s.up, a: s.a }; }
            B.leg([h[0], h[1], z], f, L, { m: 'main', dark: dk, scale: dk ? 0 : 5 }); };
        leg([hip[0] + 5, hip[1] + 3], -10, run ? 0.56 : 0.5, HL, -15, 1.7); leg([ch[0] + 5, ch[1] + 6], 22 + sh, run ? 0.1 : 0.75, FL, -15, 1.7);
        // cauda + corpo + pescoço
        const tw = (i) => sin(p - i * 0.9) * (mv ? 1.6 : G ? 1.8 : 1.1) * i * 0.7;
        const spineP = [[-79, -26 + tw(4), 0, 1], [-70, -16 + tw(3), 0, 2.2], [-56, -11 + tw(2) * 0.8, 0, 3.6], [-42, -15 + tw(1) * 0.7, 0, 5.4], [-30, -26, 0, 8]].map((v) => (sway ? [v[0] - 2 * rr, Math.min(v[1] + gy * 0.9 - gp * v[0] * 0.16 - (v[0] < -40 ? 6 : 0) * Math.max(rr, G ? 1 - G.G : 0), -5 + (G ? gy : 0)), v[2], v[3]] : v)).concat([[hip[0], hip[1], 0, 11.5], [-2, OY(-2, -31.5), 0, 12.2 + br * 0.4], [ch[0], ch[1], 0, 13.2 + br * 0.5]]);
        const hx = 41 + A * 12 + 9 * rr, hy = OY(30, -75 + (A > 0 ? A * 20 : A * 5) + 15 * rr) + br * 0.8 - bob * 0.5, NY = (x, y) => OY(x, y + 3 * rr);
        const body = B.chain(spineP.concat([[25 + sh, NY(25, -45 - bob), 0, 10.2], [lerp(33, hx, 0.15) + sh * 0.6, lerp(NY(33, -54), hy, 0.1), 0, 7.6], [hx - 5, hy + 7, 0, 6.2], [hx + 1, hy + 1, 0, 5.6]]), Object.assign({ belly: 'belly', bw: 0.5, plate: 4 }, m));
        B.spines(body, 0.1, 0.93, (u) => 4.6 + 1.5 * sin(u * PI), (u) => 3 + 4.5 * sin(u * PI) ** 1.5, { lean: 0.8 });
        // ponta da cauda: lâmina
        { const t = body[0], a = Math.atan2(-t[6], -t[5]), L = B.local(t[0], t[1], a, 1, 1); L.poly([[-3, 0], [2, -5], [13, -1], [4, 0]], 'spine', 5); L.poly([[-3, 0], [4, 0], [13, -1], [2, 5]], 'spine', 3); }
        leg([hip[0] - 1, hip[1] + 4], -19, run ? 0.46 : 0, HL, 9, 0); leg([ch[0] - 1, ch[1] + 8], 13 + sh, run ? 0 : 0.25, FL, 9, 0);
        // asas
        const fl = run ? 0.1 + 0.25 * cos(p) : walk ? cos(p) * 0.5 : atk ? -A * 0.9 : 0.25 + br * 0.18, sx = 9 + sh * 0.8, sy = OY(9, -44 - bob);
        // rest: asa meio aberta de quem está no chão; no ar é a batida em 3D, e na decolagem e no pouso uma vira a outra
        const rest = (dx, dy, w) => { const S0 = [sx + dx, sy + dy], E = [S0[0] - 17 + w * 2, S0[1] - 19 - w * 4], W = [S0[0] - 12 + w * 5, S0[1] - 44 - w * 9 + 3]; return { S: S0, E, W, T: [[W[0] - 27, W[1] - 15 - w * 9 + 8], [W[0] - 52, W[1] + 2 - w * 9], [W[0] - 58, W[1] + 25 - w * 8], [W[0] - 41, W[1] + 44 - w * 5]], H: [-20 + dx, OY(-20, -36 + dy * 0.4 + bob * 0.5)] }; };
        const wing = (dx, dy, z, dk, sd) => { let w = null; if (!G || G.wr > 0) w = rest(dx, dy, G ? 0.25 : fl);
            if (G && G.wr < 1) { const v = K.wing3(Object.assign({ view: 'side', side: sd, R: 68, x: sx + dx - 3, y: sy + dy, H: [-18 + dx, OY(-18, -37) + dy * 0.4] }, K.flap(G.u, lerp(32, 44, rr), lerp(24, 18, rr)))); w = w ? mixW(v, w, G.wr) : v; }
            B.wing(Object.assign(w, { z, m: 'mem', b: 'bone', dark: dk, r: 2.6, claw: 5, cd: [0.6, -0.8], sag: 0.2 })); };
        wing(12, -2, -22, 1.6, -1); wing(0, 0, 18, 0, 1);
        // cabeça
        const an = lerp(0.16, 0.08, rr) - gp * 0.12 + A * 0.12, H = B.local(hx, hy, an, 1, 4), J = B.local(H.T([3, 5])[0], H.T([3, 5])[1], an + jaw * 0.5, 1, 3);
        { const u = H.T([25, 2]), d = J.T([20, 0]); B.mouth = [(u[0] + d[0]) / 2 * B.k, (u[1] + d[1]) / 2 * B.k]; }   // meio da boca, em pixels da arte a partir dos pés: é daqui que saem os ataques (draconic.js)
        const horn = (P, z) => H.chain(P, { m: 'horn', ring: 3.2, dark: z < 0 ? 1.4 : 0 }, z);
        horn([[2, -6, 2.6], [-6, -11, 2.4], [-15, -12, 1.8], [-23, -8, 0.8]].map((v) => [v[0] + 4, v[1] - 1, v[2]]), -9);
        if (jaw > 0.05) { J.poly([[0, -3], [22, -2], [20, 3], [4, 4]], 'mouth', 2, -0.5); J.chain([[4, 1, 1.4], [12, 0, 1.6], [18, -2 - jaw, 0.9]], { m: 'tongue' }, 0.2); }
        J.poly([[-4, 0], [6, 1.2], [16, 0.6], [23, -0.6], [24, 1], [20, 4], [12, 5.6], [5, 6], [-2, 4]], 'main', 2.4, 0.4); J.poly([[-1, 3], [6, 3.6], [14, 3.2], [22, 1.2], [20, 4], [12, 5.6], [5, 6]], 'belly', 3.6, 0.5);
        [[7, 1], [12, 0.8], [17, 0.3], [21, -0.4]].forEach((t, i) => J.poly([[t[0] - 1.2, t[1] + 0.6], [t[0] + 1.2, t[1] + 0.6], [t[0] + 0.4, t[1] - (i === 3 ? 4 : 2.6)]], 'teeth', 4, 0.3));
        J.poly([[3, 5], [7, 5.5], [1, 11]], 'horn', 4, 0.3);
        // crânio por planos
        H.poly([[-6, -3], [-2, -8], [5, -10], [12, -9], [16, -5.5], [22, -4], [27, -4.4], [30, -2], [30.5, 1.6], [28, 3.6], [21, 4], [14, 4.4], [9, 6.5], [4, 9.5], [-3, 8], [-6, 3]], 'main', 3.6, 1);
        H.poly([[-4, -5], [-1, -8], [5, -10], [12, -9], [16, -5.5], [22, -4], [27, -4.4], [30, -2], [22, -1.6], [15, -2.4], [6, -5]], 'main', 5.4, 1.1);   // topo iluminado
        H.poly([[9, -3], [17, -1.5], [24, -0.6], [29.5, 0], [28, 3.6], [21, 4], [14, 4.4], [9, 4]], 'main', 4.2, 1.1);   // focinho
        H.poly([[9, 3], [15, 2.6], [22, 2.2], [30, 1.4], [28, 3.6], [21, 4], [14, 4.4], [9, 6.5]], 'main', 2.6, 1.2);   // lábio
        H.poly([[-5, 0], [2, -1], [8, 2], [8, 6.8], [4, 9.5], [-3, 8]], 'main', 3, 1.2); H.poly([[-1, 1], [4, 1.4], [6, 4.6], [2, 6.4]], 'main', 4.6, 1.3);   // bochecha
        H.poly([[5, -5.5], [15, -3], [13, -0.4], [7, -1.4]], 'main', 0.6, 1.4);   // órbita
        H.poly([[2, -9.6], [11, -9.6], [17, -4.6], [15.5, -3.4], [10, -5.6], [3, -6.6]], 'main', 6.4, 1.5);   // arcada
        const e = H.T([10.6, -2.8]); B.dot(e[0] - 1, e[1], '#ffb52a'); B.dot(e[0], e[1], '#fff3a0'); B.dot(e[0] + 1, e[1], '#2a0c0c'); B.dot(e[0] + 2, e[1], '#ffb52a'); B.dot(e[0], e[1] + 1, '#e8801a'); B.dot(e[0] + 1, e[1] + 1, '#e8801a');
        const n = H.T([26.8, -1.6]); B.dot(n[0], n[1], '#1c0a10'); B.dot(n[0] + 1, n[1], '#1c0a10');
        [[27, 3], [23, 3.4], [19, 3.6], [15, 3.9]].forEach((t, i) => H.poly([[t[0] - 1.4, t[1]], [t[0] + 1.2, t[1]], [t[0] - 0.3, t[1] + (i === 0 ? 4.4 : i === 2 ? 3.4 : 2.4)]], 'teeth', 5, 1.6));
        H.poly([[25, -4.6], [28, -4.2], [26.5, -8]], 'horn', 5, 1.4);   // chifre do focinho
        horn([[0, -7, 3.1], [-8, -13, 2.9], [-18, -14.5, 2.2], [-27, -10, 1.2], [-31, -5, 0.6]], 5);
        horn([[-3, 1, 2], [-10, 2, 1.7], [-17, 6, 0.7]], 4); horn([[-1, 6, 1.6], [-7, 10, 1.2], [-11, 15, 0.5]], 4);
        const im = B.finish(base(c, { mem: mix(c, '#f2a05a', 0.35), belly: '#e8c58c' })); im.mouth = B.mouth; return im;
    } };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, step, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF;
    /* CELESTIAL: serpente comprida sem asas, crina, galhada e bigodes; nada no ar em ondas */
    F.celestial = { name: 'Celestial', W: 180, H: 134, ox: 86, oy: 124, air: 14, draw(c, q) {
        const B = new Scene(180, 134, 86, 124), p = TAU * q.f, run = q.mode === 'run', atk = q.mode === 'atk', mv = q.mode === 'walk' || run, A = atk ? F.atkCurve(q.f) : 0, jaw = Math.max(0, A);
        const am = run ? 6 : mv ? 5 : 3, wv = (i) => sin(p - i * 0.95) * am, yy = run ? 0.72 : 1, lx = run ? 1.12 : 1;
        const hx = 43 + A * 12 + (run ? 10 : 0), hy = (run ? -74 : -88) + (A > 0 ? A * 16 : A * 6) + sin(p + 0.6) * 1.6;
        const P = [[-72, -52 + wv(7), 0, 1.1], [-63, -61 + wv(6), 0, 2.4], [-50, -61 * yy - 8 + wv(5), 0, 4], [-38, -46 + wv(4), 0, 5.6], [-26, -30 + wv(3), 0, 7], [-10, -22 + wv(2) * 0.8, 0, 9], [8, -27 + wv(1) * 0.7, 0, 9.2], [18, -42 * yy - 4 + wv(0.4) * 0.5, 0, 8.8], [14, lerp(-60, hy, 0.12) * (run ? 0.95 : 1), 0, 7.8], [17, lerp(-76, hy, 0.4), 0, 6.8], [28, hy - 1, 0, 5.8], [hx - 4, hy + 1, 0, 5.4]].map((v) => [v[0] * lx, v[1], v[2], v[3]]);
        const body = B.chain(P, { m: 'main', belly: 'belly', bw: 0.36, plate: 4, scale: 4.6 }), L = body[body.length - 1][4], at = (u) => { let i = 0; while (i < body.length - 1 && body[i][4] < u * L) i++; return body[i]; };
        // crina: mechas que ondulam ao longo do dorso
        const lock = (x, y, a, len, w, z, dk, ph) => { const s = sin(p * 1 + ph) * 0.35, P2 = [], n = 5; let cx = x, cy = y, an = a; for (let i = 0; i <= n; i++) { P2.push([cx, cy, z, Math.max(0.5, w * (1 - i / n) ** 0.7)]); an += (s + 0.12) * 0.55; cx += cos(an) * len / n; cy += sin(an) * len / n; } B.chain(P2, { m: 'mane', dark: dk || 0, step: 0.6 }); };
        for (let i = 0; i < 44; i++) { const u = 0.05 + i * 0.0205, b = at(u), x = b[0] + b[6] * (b[3] - 1), y = b[1] - b[5] * (b[3] - 1), a = Math.atan2(-b[6] * 0.95 - b[5] * 0.75, -b[5] * 0.95 + b[6] * 0.75); lock(x, y, a, 7 + 7 * u + (i % 3) * 1.6, 2 + u * 0.9, -1 + (i % 3) * 0.5, (i % 3) * 0.7, i * 0.5); }
        // tufo da cauda
        { const t = body[0], a = Math.atan2(-t[6], -t[5]); [-0.7, 0.55, -0.25, 0.2, 0].forEach((d, i) => lock(t[0], t[1], a + d, 15 - Math.abs(d) * 6, 2.4, 0.5 + i * 0.3, i % 2 ? 0 : 0.9, i)); }
        // patas de garra abertas
        const paw = (u, dx, dy, z, dk, ph) => { const b = at(u), s = sin(p + ph) * (mv ? 3 : 1.4), x0 = b[0] - b[6] * 3, y0 = b[1] + b[5] * 3, x1 = x0 + dx * 0.25 - 4, y1 = y0 + dy * 0.62 + 1, x2 = x0 + dx + s, y2 = y0 + dy + s * 0.4, o = { m: 'main', dark: dk };
            B.chain([[x0, y0, z, 4.8], [x1, y1, z + 1, 3.2], [x2, y2, z + 1.5, 2.3]], o); lock(x1 - 1, y1, 2.7, 9, 1.8, z + 0.6, dk + 0.4, ph);
            [[-0.5, 6.6], [0.05, 7.4], [0.6, 7], [2.3, 5]].forEach((g, i) => { const a = g[0] + 0.45, r = g[1], z2 = z + 2 + i * 0.4; B.chain([[x2, y2, z2, 1.7], [x2 + cos(a) * r * 0.55, y2 + sin(a) * r * 0.5 - 0.6, z2, 1.4]], o); B.chain([[x2 + cos(a) * r * 0.6, y2 + sin(a) * r * 0.52 - 0.5, z2 + 0.4, 1.2], [x2 + cos(a + 0.35) * r * 1.15, y2 + sin(a + 0.35) * r * 1.1 + 0.6, z2 + 0.4, 0.5]], { m: 'claw', dark: dk * 0.6 }); }); };
        paw(0.36, 13, 15, -10, 1.6, 2); paw(0.69, 18, 21, -10, 1.6, 0.5); paw(0.31, 7, 17, 9, 0, 0); paw(0.65, 12, 22, 9, 0, 3);
        // cabeça: focinho quadrado, galhada, barba e bigodes
        const an = 0.12 + A * 0.12, H = B.local(hx, hy, an, 1, 4), J = B.local(H.T([4, 5])[0], H.T([4, 5])[1], an + 0.06 + jaw * 0.5, 1, 3);
        const ant = (z, dk, dx) => { const o = { m: 'horn', dark: dk }, T = (P2) => H.chain(P2.map((v) => [v[0] + dx, v[1], v[2]]), o, z); T([[3, -7, 2.2], [-3, -15, 1.9], [-11, -21, 1.5], [-22, -23, 0.7]]); T([[-3, -15, 1.6], [-2, -22, 1.2], [-6, -29, 0.6]]); T([[-11, -21, 1.2], [-15, -28, 0.6]]); };
        ant(-8, 1.5, 6);
        for (let i = 0; i < 9; i++) { const t = H.T([-2 - i * 0.3, -8 + i * 2]); lock(t[0], t[1], PI + 0.6 - i * 0.17 + an, 20 - Math.abs(i - 4) * 1.3, 2.9, 1.5 + (i % 2) * 1.2, (i % 2) * 0.9, i * 0.9); }
        if (jaw > 0.05) { J.poly([[0, -3], [21, -2], [19, 3], [4, 4]], 'mouth', 2, -0.5); J.chain([[4, 1, 1.4], [12, 0, 1.6], [18, -3 * jaw, 0.8]], { m: 'tongue' }, 0.2); }
        J.poly([[-4, 0], [6, 1], [15, 0.4], [21, -0.4], [22.5, 1.6], [19, 4.4], [10, 5.4], [0, 4.4]], 'belly', 3.6, 0.4); J.poly([[-4, 0], [6, 1], [15, 0.4], [21, -0.4], [22, 0.8], [8, 2.6], [-2, 2]], 'main', 2.8, 0.5);
        for (let i = 0; i < 4; i++) { const t = J.T([4 + i * 4.4, 4.4 - i * 0.2]); lock(t[0], t[1], 2.1 - i * 0.1, 8 + (i === 2 ? 3 : 0), 1.8, 5 + i * 0.2, (i % 2) * 0.8, i + 2); }
        [[9, 0.4], [14, 0], [19, -0.6]].forEach((t, i) => J.poly([[t[0] - 1.1, t[1] + 0.4], [t[0] + 1.1, t[1] + 0.4], [t[0] + 0.4, t[1] - 2.6 - (i === 2 ? 1 : 0)]], 'teeth', 4, 0.3));
        H.poly([[-5, -4], [0, -8.4], [7, -9], [12, -6.4], [17, -5], [21, -7.6], [26, -7], [29, -3], [28.6, 1.4], [26, 3.6], [18, 3.6], [10, 4.4], [5, 7], [-2, 6.4], [-5, 1]], 'main', 3.7, 1);
        H.poly([[-4, -5], [0, -8.4], [7, -9], [12, -6.4], [17, -5], [21, -7.6], [26, -7], [29, -3], [22, -3.4], [16, -2.4], [6, -4.6]], 'main', 5.6, 1.1);
        H.poly([[10, 1.6], [18, 0.8], [28.8, 0.4], [26, 3.6], [18, 3.6], [10, 4.4], [6, 6], [6, 3]], 'belly', 4.2, 1.2); H.poly([[-3, -1], [4, 0], [6, 3], [2, 5.4], [-3, 4]], 'main', 4.8, 1.2);
        H.poly([[4, -6], [13, -4], [11, -0.8], [5, -1.6]], 'main', 0.6, 1.4);
        const e = H.T([8.6, -3.2]); B.dot(e[0] - 1, e[1], '#fff6c8'); B.dot(e[0], e[1], '#ffffff'); B.dot(e[0] + 1, e[1], '#1a1424'); B.dot(e[0] + 2, e[1], '#ffe27a'); B.dot(e[0], e[1] + 1, '#ffd24a'); B.dot(e[0] + 1, e[1] + 1, '#ffd24a');
        for (let i = 0; i < 3; i++) { const t = H.T([10 - i * 4, -7.4 - (i ? 1 : 0)]); lock(t[0], t[1], PI + 0.7 + an, 8 + i, 1.7, 6 - i * 0.2, i % 2 * 0.8, i); }   // sobrancelha
        const n = H.T([26, -4]); B.dot(n[0], n[1], '#1c0a10'); B.dot(n[0] + 1, n[1], '#1c0a10');
        [[26.4, 3], [20, 3.2], [15, 3.4]].forEach((t, i) => H.poly([[t[0] - 1.2, t[1]], [t[0] + 1.1, t[1]], [t[0] - 0.3, t[1] + (i ? 2.4 : 4)]], 'teeth', 5, 1.6));
        ant(4, 0, 0);
        [[0, 0], [2, 1.6]].forEach((o, k) => { const a = H.T([25 - o[0], -1 + o[1]]), w = (i) => sin(p - i * 0.9 + k * 1.4) * i * 1.1; B.chain([[a[0], a[1], 9, 1], [a[0] + 7, a[1] + 5 + w(1), 9, 0.9], [a[0] + 4 - k * 8, a[1] + 16 + w(2), 9, 0.8], [a[0] - 8 - k * 10, a[1] + 22 + w(3), 9, 0.7], [a[0] - 18 - k * 9, a[1] + 18 + w(3.4), 9, 0.5]], { m: 'mane', dark: k ? 1.2 : -0.4, step: 0.5 }); });
        return B.finish(F.base(c, { belly: '#f4dfa6', horn: '#e2b964', claw: '#f4ead0', x: { mane: ramp(q.mane || '#f0b43c') } }));
    } };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, step, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF;
    /* TITÃ: em pé nas duas pernas, tronco largo, braços com garras enormes e chifres para a frente */
    F.tita = { name: 'Titã', W: 164, H: 150, ox: 84, oy: 144, draw(c, q) {
        const B = new Scene(164, 150, 84, 144), p = TAU * q.f, run = q.mode === 'run', atk = q.mode === 'atk', mv = q.mode === 'walk' || run, A = atk ? F.atkCurve(q.f) : 0, jaw = Math.max(0, A), m = { m: 'main', scale: 5 };
        const br = mv ? 0 : sin(p), bob = mv ? sin(p * 2) * (run ? 2.2 : 1.2) : br * 0.7, ln = run ? 9 : 0, S = run ? 30 : 18, st = (o) => mv ? step(q.f + o, S, run ? 9 : 5.5, run ? 0.42 : 0.6) : { x: 0, up: 0, a: 0 };
        const hip = [-10, -38 + bob * 0.7 + (A > 0 ? 2 : 0)], ch = [8 + ln + A * 6, -67 - bob + ln * 0.6 + (A > 0 ? A * 4 : A * 2)];
        const HL = { l: [21, 20, 14], r: [11.5, 6.4, 4, 4], bend: -1, foot: 0.6, toe: 5, claw: 3.8, heel: 5 };
        const leg = (dx, x, o, z, dk) => { const s = st(o); B.leg([hip[0] + dx, hip[1] + 3, z], { x: x + s.x, up: s.up, a: s.a }, HL, { m: 'main', dark: dk, scale: dk ? 0 : 5 }); };
        leg(5, mv ? -2 : 13, 0.5, -15, 1.7);
        const tw = (i) => sin(p - i * 0.9) * i * (mv ? 1.4 : 0.8);
        const hx = 30 + ln * 1.3 + A * 14, hy = -84 - bob + ln + (A > 0 ? A * 10 : A * 3) + br;
        const body = B.chain([[-72, -22 + tw(4), 0, 1.2], [-62, -13 + tw(3), 0, 2.8], [-49, -11 + tw(2), 0, 4.6], [-35, -17 + tw(1), 0, 7], [-22, -29, 0, 10], [hip[0], hip[1] - 2, 0, 12.4], [lerp(hip[0], ch[0], 0.5) - 1, lerp(hip[1], ch[1], 0.52), 0, 12.6 + br * 0.4], [ch[0], ch[1], 0, 15.4 + br * 0.6], [lerp(ch[0], hx, 0.5), lerp(ch[1], hy, 0.62), 0, 10.6], [hx - 4, hy + 1, 0, 8]], Object.assign({ belly: 'belly', bw: 0.42, plate: 5 }, m));
        B.spines(body, 0.08, 0.95, 6.2, (u) => 3.4 + 7 * sin(u * PI) ** 1.4, { lean: 0.6, w: 0.4 });
        for (let i = 0; i < 4; i++) { const s = body[3 + i * 5], sg = i % 2 ? 1 : -1; B.chain([[s[0], s[1], i % 2 ? 2 : -2, 2], [s[0] - 3, s[1] + sg * 6, i % 2 ? 3 : -3, 1.3], [s[0] - 7, s[1] + sg * 9, 2, 0.5]], { m: 'spine' }); }
        leg(0, mv ? -6 : -11, 0, 10, 0);
        // braços: descansam à frente, balançam no passo e rasgam no ataque
        const arm = (dx, ph, z, dk, sw) => { const s = mv ? sin(p + ph) * (run ? 9 : 6) : br * 0.8, S0 = [ch[0] + dx, ch[1] + 1], hd = sw && atk ? (A < 0 ? [lerp(27, 4, -A), lerp(24, -30, -A)] : [lerp(27, 43, A), lerp(24, 20, A)]) : [27 + s, 25 - Math.abs(s) * 0.4], w = [S0[0] + hd[0], S0[1] + hd[1]], e = K.ik(S0[0], S0[1], w[0], w[1], 20, 20, 1), o = { m: 'main', dark: dk, scale: dk ? 0 : 5 };
            B.chain([[S0[0], S0[1], z - 1, 8.4], [lerp(S0[0], e[0], 0.55), lerp(S0[1], e[1], 0.55), z + 1, 6.6], [e[0], e[1], z + 1.5, 5]], o); B.chain([[e[0], e[1], z + 1.6, 5], [lerp(e[0], w[0], 0.4), lerp(e[1], w[1], 0.4), z + 2, 5.8], [w[0], w[1], z + 2, 3.8]], Object.assign({}, o, { scale: 0 }));
            B.chain([[e[0], e[1], z + 2, 2.2], [e[0] - 5, e[1] + 1, z + 2, 1.4], [e[0] - 9, e[1] - 1, z + 2, 0.5]], { m: 'spine', dark: dk * 0.7 });   // espinho do cotovelo
            const a0 = Math.atan2(w[1] - e[1], w[0] - e[0]) + (sw && atk ? 0.5 * A : 0.25); [-0.75, -0.25, 0.25, 0.8].forEach((d, i) => { const a = a0 + d, x = w[0] + cos(a) * 5, y = w[1] + sin(a) * 5, zz = z + 3 + i * 0.5; B.chain([[w[0], w[1], zz, 2.7], [x, y, zz, 2.1], [x + cos(a + 0.2) * 3, y + sin(a + 0.2) * 3, zz, 1.7]], { m: 'main', dark: dk }); B.chain([[x + cos(a + 0.2) * 3.6, y + sin(a + 0.2) * 3.6, zz + 0.8, 1.7], [x + cos(a + 0.5) * 7, y + sin(a + 0.5) * 7, zz + 0.8, 1.2], [x + cos(a + 0.8) * 10, y + sin(a + 0.8) * 10, zz + 0.8, 0.5]], { m: 'claw', dark: dk * 0.7 }); }); };
        arm(8, 0, -14, 1.7, false); arm(-1, PI, 14, 0, true);
        // asas atrás dos ombros
        const w = mv ? cos(p) * 0.8 : atk ? -A * 0.7 : 0.2 + br * 0.15, sx = ch[0] - 9, sy = ch[1] - 6;
        const wing = (dx, dy, z, dk) => { const S0 = [sx + dx, sy + dy], E = [S0[0] - 13 + w, S0[1] - 19 - w * 3], W = [S0[0] - 14 + w * 4, S0[1] - 46 - w * 6]; B.wing({ S: S0, E, W, T: [[W[0] - 26, W[1] - 4 - w * 7], [W[0] - 44, W[1] + 18 - w * 7], [W[0] - 45, W[1] + 43 - w * 6], [W[0] - 28, W[1] + 62 - w * 4]], H: [hip[0] - 6 + dx, hip[1] - 14], z, m: 'mem', b: 'bone', dark: dk, r: 2.8, claw: 6, cd: [0.7, -0.7], sag: 0.2 }); };
        wing(13, -2, -24, 1.7); wing(0, 0, -6, 0.2);
        // cabeça curta e pesada
        const an = 0.1 + A * 0.12, H = B.local(hx, hy, an, 1, 6), J = B.local(H.T([3, 6])[0], H.T([3, 6])[1], an + jaw * 0.5, 1, 5);
        const hn = (P, z, dk) => H.chain(P, { m: 'horn', ring: 3.4, dark: dk || 0 }, z);
        hn([[4, -8, 3.4], [-4, -16, 3.2], [-1, -25, 2.4], [9, -30, 1.2], [15, -30, 0.5]].map((v) => [v[0] + 5, v[1] + 1, v[2]]), -10, 1.5);
        if (jaw > 0.05) { J.poly([[0, -4], [19, -3], [18, 3], [3, 4]], 'mouth', 2, -0.5); J.chain([[4, 1, 1.6], [10, 0, 1.8], [15, -3 * jaw, 1]], { m: 'tongue' }, 0.2); }
        J.poly([[-6, -1], [5, 1.4], [14, 0.6], [20, -1.4], [22, 1], [20, 5.6], [12, 8], [3, 8], [-5, 5]], 'main', 2.7, 0.4); J.poly([[0, 5], [10, 5], [21, 2], [20, 5.6], [12, 8], [3, 8]], 'belly', 3.6, 0.5);
        [[19, -0.6, 5.4], [14, 1, 2.6], [9.6, 1.4, 2.6]].forEach((t) => J.poly([[t[0] - 1.5, t[1] + 0.6], [t[0] + 1.4, t[1] + 0.6], [t[0] + 0.4, t[1] - t[2]]], 'teeth', 5, 2));   // presas de baixo
        for (let i = 0; i < 3; i++) J.poly([[3 + i * 5, 7], [7 + i * 5, 7], [3.4 + i * 5, 12.4]], 'horn', 3.6 + i % 2, 0.3);
        H.poly([[-7, -3], [-3, -10], [4, -12], [11, -10], [15, -6], [20, -5.6], [24, -3], [25, 2], [23, 5], [15, 5], [9, 8], [3, 11], [-5, 9], [-8, 3]], 'main', 3.6, 1);
        H.poly([[-6, -5], [-3, -10], [4, -12], [11, -10], [15, -6], [20, -5.6], [24, -3], [18, -2.4], [12, -3.6], [4, -6.4]], 'main', 5.5, 1.1);
        H.poly([[10, 2.6], [17, 2], [25, 1.4], [23, 5], [15, 5], [9, 8]], 'main', 2.4, 1.2); H.poly([[-6, 0], [2, -1], [7, 3], [5, 8], [2, 10.6], [-5, 9]], 'main', 3, 1.2); H.poly([[-3, 1], [3, 1.4], [5, 5], [0, 7]], 'main', 4.7, 1.3);
        H.poly([[4, -7], [14, -4], [12, -0.6], [6, -1.6]], 'main', 0.5, 1.4); H.poly([[1, -11.6], [9, -11.6], [16, -5.8], [14.4, -4], [9, -7], [2, -8]], 'main', 6.4, 1.5);
        const e = H.T([10, -3.4]); [[-1, 0, '#ff9a2a'], [0, 0, '#fff6b0'], [1, 0, '#fff6b0'], [2, 0, '#ff9a2a'], [0, 1, '#ff9a2a'], [1, 1, '#ff7a1a']].forEach((d) => B.dot(e[0] + d[0], e[1] + d[1], d[2]));
        const n = H.T([22, -2]); B.dot(n[0], n[1], '#180a10'); B.dot(n[0] + 1, n[1], '#180a10'); B.dot(n[0], n[1] - 1, '#180a10');
        [[22, 4], [17.4, 4.4], [13, 4.8]].forEach((t, i) => H.poly([[t[0] - 1.3, t[1]], [t[0] + 1.3, t[1]], [t[0], t[1] + 2.8]], 'teeth', 5, 1.6));
        for (let i = 0; i < 3; i++) H.poly([[-3 + i * 4, -9.6 - (i === 1 ? 1.6 : 0.6)], [1 + i * 4, -10.4], [-5 + i * 4, -15.6 + i]], 'spine', 3.6 + i * 0.8, 0.9);
        hn([[0, -7, 3.8], [-10, -14, 3.6], [-10, -25, 2.8], [0, -32, 1.6], [8, -33, 0.5]], 5); hn([[-3, 3, 2.4], [-11, 4, 2], [-17, 9, 0.6]], 4); hn([[-1, 8, 2], [-7, 13, 1.5], [-9, 19, 0.5]], 4);
        return B.finish(F.base(c, { belly: mix(c, '#f6dfa8', 0.74), mem: mix(c, '#401828', 0.42), horn: '#5a4a52', spine: '#5a4a52', claw: '#e6dcc4' }));
    } };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, step, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF;
    /* CRISTALINO: sem asas, baixo e largo, couraça de pedra com cristais acesos no dorso e maça na cauda */
    F.cristal = { name: 'Cristalino', W: 186, H: 112, ox: 94, oy: 106, draw(c, q) {
        const B = new Scene(186, 112, 94, 106), p = TAU * q.f, run = q.mode === 'run', atk = q.mode === 'atk', mv = q.mode === 'walk' || run, A = atk ? F.atkCurve(q.f) : 0, jaw = Math.max(0, A);
        const br = mv ? 0 : sin(p), bob = mv ? sin(p * 2) * (run ? 1.8 : 0.9) : br * 0.5, sh = A * 5, pulse = 0.5 + 0.5 * sin(p), S = run ? 22 : 14, st = (o) => mv ? step(q.f + o, S, run ? 6 : 4, run ? 0.46 : 0.62) : { x: 0, up: 0, a: 0 };
        const hip = [-20, -25 + bob], ch = [19 + sh, -26 - bob + (A > 0 ? A * 2 : A)], HL = { l: [13, 11, 6], r: [10, 6, 5, 4.6], bend: -1, foot: 0.35, toe: 4.2, claw: 2.8 }, FL = { l: [12, 12, 4], r: [9, 6.4, 5.2, 4.8], bend: 1, foot: -0.1, toe: 4.4, claw: 2.8 };
        const leg = (h, x, o, L, z, dk) => { const s = st(o); B.leg([h[0], h[1], z], { x: x + s.x, up: s.up, a: s.a }, L, { m: 'main', dark: dk, scale: dk ? 0 : 6 }); };
        leg([hip[0] + 7, hip[1] + 5], -9, 0.5, HL, -15, 1.7); leg([ch[0] + 7, ch[1] + 7], 28 + sh, run ? 0 : 0.75, FL, -15, 1.7);
        const tw = (i) => sin(p - i * 0.8) * i * 1.1, hx = 45 + A * 11 + (run ? 4 : 0), hy = -36 + (A > 0 ? A * 4 : A * 5) + br * 0.8 - bob * 0.4;
        const body = B.chain([[-74, -19 + tw(3), 0, 3], [-62, -14 + tw(2), 0, 4.4], [-48, -14 + tw(1), 0, 6.6], [-34, -20, 0, 10], [hip[0], hip[1] - 1, 0, 14], [0, -26, 0, 15.6 + br * 0.4], [ch[0], ch[1] - 1, 0, 14.6 + br * 0.4], [32 + sh, -32 - bob * 0.5, 0, 10.6], [hx - 3, hy + 1, 0, 8.6]], { m: 'main', scale: 6.4, belly: 'belly', bw: 0.62, plate: 5 });
        // couraça: placas largas que se sobrepõem no dorso
        const L = body[body.length - 1][4], at = (u) => { let i = 0; while (i < body.length - 1 && body[i][4] < u * L) i++; return body[i]; };
        for (let i = 0; i < 15; i++) { const u = 0.1 + i * 0.058, b = at(u), T = [b[5], b[6]], N = [b[6], -b[5]], r = b[3], pt = (a, k) => [b[0] + T[0] * a + N[0] * r * k, b[1] + T[1] * a + N[1] * r * k], w = 2.4 + r * 0.24, id = ++B.pid; B.poly([pt(-w, 1.1), pt(w * 0.8, 1.06), pt(w, 0.5), pt(w * 0.5, 0.12), pt(-w * 0.7, 0.14), pt(-w * 1.3, 0.55)], r + 1 + i * 0.1, 'plate', (x, y) => { const k = ((x - b[0]) * N[0] + (y - b[1]) * N[1]) / r, a = ((x - b[0]) * T[0] + (y - b[1]) * T[1]) / w; return 1.4 + k * 4 - (a < -0.8 ? 1 : 0) + (a > 0.4 ? 0.8 : 0); }, { id }); }
        // cristais: prismas com faces, ponta clara e brilho que pulsa
        const cry = (x, y, a, len, w, z, dk) => { const G = B.local(x, y, a, 1, z), e = pulse * 0.9 - (dk || 0); G.poly([[0, -w], [len * 0.7, -w * 0.9], [len, 0], [len * 0.72, w * 0.15], [0, w * 0.1]], 'crys', 5.4 + e, 0); G.poly([[0, w * 0.1], [len * 0.72, w * 0.15], [len, 0], [len * 0.68, w], [0, w]], 'crys', 2.8 + e, 0.05); G.poly([[len * 0.1, -w * 0.55], [len * 0.62, -w * 0.5], [len * 0.62, -w * 0.15], [len * 0.1, -w * 0.2]], 'crys', 7.4, 0.1); };
        const cl = (u, h, z) => { const b = at(u), a = Math.atan2(-b[5], b[6]), x = b[0] + b[6] * b[3] * 0.72, y = b[1] - b[5] * b[3] * 0.72; cry(x + 2, y, a + 0.42, h * 0.66, 2.8, z - 3, 1); cry(x - 3, y, a - 0.62, h * 0.68, 3, z + 0.5, 0.4); cry(x, y, a - 0.14, h, 2.6 + h * 0.06, z + 1); };
        cl(0.17, 12, 4); cl(0.28, 20, 6); cl(0.395, 29, 7); cl(0.52, 35, 7); cl(0.65, 27, 7); cl(0.765, 17, 7);
        leg([hip[0], hip[1] + 7], -21, 0, HL, 12, 0); leg([ch[0], ch[1] + 9], 17 + sh, run ? 0.5 : 0.25, FL, 12, 0);
        { const s = at(0.735); cry(ch[0] + 2, ch[1] - 3, -2.2, 13, 3, 24, 0.3); cry(ch[0] + 6, ch[1] - 2, -1.7, 9, 2.4, 23, 0.6); }   // ombro
        { const t = body[0]; for (const [a, l, z, d] of [[2.4, 13, -2, 1], [3.9, 14, 2, 0.4], [3.14, 16, 3, 0], [-1.3, 9, 3.5, 0], [1.5, 9, 3, 0.8]]) cry(t[0], t[1], a, l, 3.2, z, d); B.chain([[t[0] - 1, t[1], 4, 4.6], [t[0] + 3, t[1], 4, 4.2]], { m: 'plate' }); }
        // cabeça larga, bico de pedra e coroa de cristal
        const an = 0.16 + A * 0.08, H = B.local(hx, hy, an, 1, 8), J = B.local(H.T([4, 6])[0], H.T([4, 6])[1], an + jaw * 0.48, 1, 7), hc = (x, y, a, l, w, z, d) => { const t = H.T([x, y]); cry(t[0], t[1], a + an, l, w, 14 + z, d); };
        hc(6, -8, -2.7, 24, 3.4, -20, 1.2); hc(5, -7, -2.2, 15, 2.8, -20, 1.2);
        if (jaw > 0.05) { J.poly([[0, -4], [21, -3], [19, 3], [3, 4]], 'mouth', 2, -0.5); J.chain([[4, 1, 1.6], [11, 0, 1.8], [16, -3 * jaw, 1]], { m: 'tongue' }, 0.2); }
        J.poly([[-6, -1], [6, 1.4], [16, 0.8], [22, -1], [23, 1.4], [20, 5], [10, 7], [-4, 5.4]], 'main', 2.8, 0.4); J.poly([[2, 4.4], [12, 4], [22, 2], [20, 5], [10, 7], [0, 6]], 'belly', 3.4, 0.5);
        [[19.6, 0.4, 4], [15, 1, 2.6], [10.6, 1.4, 2.6]].forEach((t) => J.poly([[t[0] - 1.3, t[1] + 0.4], [t[0] + 1.3, t[1] + 0.4], [t[0] + 0.3, t[1] - t[2]]], 'teeth', 5, 1.7));
        H.poly([[-8, -4], [-2, -9], [6, -10], [13, -7.4], [20, -5.4], [26, -4], [29, -0.4], [28, 4], [25.4, 5.4], [18, 4.4], [10, 6], [5, 9.4], [-4, 8.4], [-8, 3]], 'main', 3.6, 1);
        H.poly([[-7, -5], [-2, -9], [6, -10], [13, -7.4], [20, -5.4], [26, -4], [29, -0.4], [20, -1.6], [12, -3.2], [3, -4.6]], 'plate', (x, y) => ((x * 0.7 + y) % 6 + 6) % 6 < 1 ? 3 : 5.2, 1.1);
        H.poly([[10, 2.4], [19, 1.6], [29, 0.8], [28, 4], [25.4, 5.4], [18, 4.4], [10, 6]], 'main', 2.4, 1.2); H.poly([[-6, -1], [3, -1], [7, 3], [4, 8], [-4, 7.6]], 'plate', 3.4, 1.2); H.poly([[-5, -1], [2, -1], [4, 1], [-1, 2.4], [-6, 2]], 'plate', 5, 1.25); H.poly([[4, 4], [8, 3], [5, 11], [1, 8]], 'plate', 4.4, 1.3); H.poly([[9.6, 0.6], [13, 1.4], [18, 0.4], [18, 1.2], [13, 2.4], [9.4, 1.4]], 'crys', 3.6 + pulse * 1.6, 1.3); H.poly([[23.4, -3], [29, -0.4], [28, 4], [26, 6.4], [24, 2]], 'plate', 4.4, 1.3);
        H.poly([[5, -5.4], [15, -3], [12, 0.2], [6, -0.8]], 'main', 0.4, 1.4); H.poly([[3, -9.4], [10, -9], [17, -4.4], [15, -2.8], [9, -5.4], [3, -6]], 'plate', 6.2, 1.5);
        const gl = K.ramp(K.hsl(c)[1] < 0.2 ? '#7fa6e8' : c), e = H.T([10, -2.2]); [[-1, 0, gl[6]], [0, 0, '#ffffff'], [1, 0, '#ffffff'], [2, 0, gl[6]], [0, 1, gl[6]], [1, 1, gl[5]]].forEach((d) => B.dot(e[0] + d[0], e[1] + d[1], d[2]));
        const n = H.T([25.4, -0.6]); B.dot(n[0], n[1], '#120c18');
        [[24, 4.6], [20, 4.2], [16, 4.4], [12, 5]].forEach((t, i) => H.poly([[t[0] - 1.2, t[1]], [t[0] + 1.2, t[1]], [t[0] - 0.4, t[1] + (i ? 2.8 : 4.4)]], 'teeth', 5, 1.6));
        hc(-2, 5, 2.75, 13, 2.8, 3, 0.9); hc(-3, 0, -3.1, 19, 3.2, 4, 0.4); hc(1, -6, -2.62, 30, 3.8, 5, 0);
        hc(22, -4, -1.15, 14, 2.8, 2, 0); hc(16, -5, -1.35, 7, 2, 1.6, 0.6);
        const st0 = mix(c, '#444a60', 0.88), R = F.base(c, { main: st0, belly: mix(c, '#a0a4b4', 0.85), claw: '#cfc8d4', x: { plate: ramp(mix(c, '#76809a', 0.9)), crys: (() => { const r = K.ramp(K.hsl(c)[1] < 0.2 ? '#7fa6e8' : c); return [r[1], r[2], r[3], r[4], r[5], r[6], mix(r[7], '#ffffff', 0.3), '#ffffff']; })() } }); return B.finish(R);
    } };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, step, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF;
    /* ESPECTRAL: esqueleto que voa; costelas em volta de um coração aceso e asas rasgadas */
    F.espectral = { name: 'Espectral', W: 184, H: 152, ox: 92, oy: 142, air: 16, draw(c, q) {
        const B = new Scene(184, 152, 92, 142), p = TAU * q.f, run = q.mode === 'run', atk = q.mode === 'atk', mv = q.mode === 'walk' || run, A = atk ? F.atkCurve(q.f) : 0, jaw = 0.18 + Math.max(0, A) * 0.8, amp = run ? 1.2 : mv ? 1 : 0.75;
        const fl = cos(p) * amp, up = -cos(p - 0.7) * 2.6 * amp, tl = run ? -0.35 : 0, pulse = 0.5 + 0.5 * sin(p * 2), bn = { m: 'bone' };
        const Y = (v) => v + up, hip = [-20, Y(-40 + (run ? -10 : 0))], ch = [10 + A * 4, Y(-60)], hx = 39 + A * 12 + (run ? 7 : 0), hy = Y(-86 + (run ? 16 : 0) + (A > 0 ? A * 16 : A * 5));
        const lag = (i) => sin(p - 0.6 - i * 0.55) * (1 + i * 0.7);
        const path = [[-66, Y(run ? -40 : -14) + lag(5), 0, 1], [-60, Y(run ? -36 : -9) + lag(4), 0, 1.5], [-48, Y(run ? -36 : -12) + lag(3), 0, 1.9], [-35, Y(run ? -41 : -24) + lag(1.4), 0, 2.3], [hip[0], hip[1], 0, 2.8], [-5, Y(run ? -58 : -53), 0, 3], [ch[0], ch[1] - 4, 0, 3.1], [22 + A * 5, Y(-68 + (run ? 2 : 0)), 0, 2.8], [lerp(27, hx, 0.35), lerp(Y(-78), hy, 0.35), 0, 2.6], [hx - 4, hy, 0, 2.5]];
        const S = K.smooth(path, 0.8), L = S[S.length - 1][4], at = (d) => { let i = 0; while (i < S.length - 1 && S[i][4] < d) i++; return S[i]; };
        // vértebras: nó, espinho para cima, disco escuro entre elas
        B.chain(path.map((v) => [v[0], v[1], -1, v[3] * 0.62]), { m: 'marrow' });
        for (let d = 1.5, n = 0; d < L; n++) { const s = at(d), r = s[3] * 1.12, N = [s[6], -s[5]], h = 3 + 6.2 * sin(clamp(d / L, 0, 1) * PI) ** 1.3; B.chain([[s[0], s[1], 0.2, r], [s[0] + s[5] * r * 0.5, s[1] + s[6] * r * 0.5, 0.2, r * 0.8]], bn); B.chain([[s[0] + N[0] * r * 0.6, s[1] + N[1] * r * 0.6, -0.5, r * 0.55], [s[0] + N[0] * (r + h) - s[5] * h * 0.6, s[1] + N[1] * (r + h) - s[6] * h * 0.6, -0.5, 0.5]], { m: 'bone', dark: 0.3 }); d += r * 1.9 + 0.7; }
        { const t = S[0], a = Math.atan2(-t[6], -t[5]), G = B.local(t[0], t[1], a, 1, 1); G.poly([[-2, -1], [2, -4.4], [14, -2], [5, 0.4]], 'bone', 5.4); G.poly([[-2, 1], [5, 0.4], [11, 4], [2, 3.6]], 'bone', 3); }
        // coração de fogo
        const cx = 2 + A * 3, cy = Y(-45);
        const flame = (x, y, r, z, k) => { for (let i = 0; i < 5; i++) { const a = p + i * 1.257 + k, rr = r * (0.55 + 0.12 * sin(p * 2 + i * 2)); B.chain([[x + cos(a) * r * 0.3, y + sin(a) * r * 0.25, z + i * 0.1, rr], [x + cos(a) * r * 0.5 - 1.5, y - r * 0.9 - 1.5 * sin(p + i), z + i * 0.1, 0.8]], { m: 'soul', fn: (e) => 1.2 + e.nz * 3.4 + pulse * 0.6 }); } B.chain([[x, y, z + 3, r * 0.5], [x, y - 1, z + 3, r * 0.42]], { m: 'soul', fn: (e) => 5 + e.nz * 2 }); };
        flame(cx, cy, 6.4, -4, 0);
        // costelas de longe, esterno, costelas de perto
        const ribs = (z, dk) => { for (let i = 0; i < 6; i++) { const u = 0.525 + i * 0.044, s = at(u * L), g = sin((i + 1.1) / 7 * PI), len = 13 + g * 10, bx = s[6], by = s[5], dx = z > 0 ? 0 : 3; const o = { m: 'bone', dark: dk, step: 0.5 }; B.chain([[s[0] + dx, s[1] + 1, z * 0.3, 1.5], [s[0] - 5 - g * 2 + dx, s[1] + len * 0.38, z, 1.45], [s[0] - 3 + dx, s[1] + len * 0.8, z, 1.3], [s[0] + 5 + dx, s[1] + len + 2, z * 0.4, 0.9]], o); } };
        ribs(-10, 1.9);
        // pernas de osso penduradas
        const bleg = (x, y, z, dk, ph, big) => { const w = sin(p - ph) * 2.2, kx = x + (run ? -6 : big ? 7 : 9), ky = y + (run ? 7 : 12), ax = kx - (run ? 13 : big ? 9 : 3) + w * 0.4, ay = ky + (run ? 3 : 10), fx = ax + (run ? -7 : 5) + w * 0.6, fy = ay + (run ? 4 : 7), o = { m: 'bone', dark: dk }, seg = (a, b, r) => { B.chain([[a[0], a[1], z, r * 1.7], [lerp(a[0], b[0], 0.22), lerp(a[1], b[1], 0.22), z, r], [lerp(a[0], b[0], 0.78), lerp(a[1], b[1], 0.78), z, r], [b[0], b[1], z, r * 1.6]], o); };
            seg([x, y], [kx, ky], 1.7); seg([kx, ky], [ax, ay], 1.4); seg([ax, ay], [fx, fy], 1.2); [-0.5, 0.15, 0.8].forEach((d, i) => { const a = (run ? 2.2 : 0.75) + d; B.chain([[fx, fy, z + 1, 1.2], [fx + cos(a) * 5, fy + sin(a) * 5, z + 1, 1], [fx + cos(a + 0.5) * 9, fy + sin(a + 0.5) * 9, z + 1, 0.5]], o); }); };
        bleg(hip[0] + 4, hip[1] + 2, -12, 1.8, 0.4, true); bleg(ch[0] + 5, ch[1] + 6, -12, 1.8, 1.4, false);
        ribs(9, 0); bleg(hip[0], hip[1] + 2, 12, 0, 0, true); bleg(ch[0] + 1, ch[1] + 6, 12, 0, 1, false);
        // asas em farrapos
        const sx = 6 + A * 4, sy = Y(-64), wing = (dx, dy, z, dk, f2) => { const w = f2, S0 = [sx + dx, sy + dy], E = [S0[0] - 14 + w * 3, S0[1] - 17 - w * 9], W = [S0[0] - 6 + w * 3, S0[1] - 34 - w * 22]; B.wing({ S: S0, E, W, T: [[W[0] - 30, W[1] - 8 - w * 10], [W[0] - 55, W[1] + 6 - w * 14], [W[0] - 62, W[1] + 30 - w * 13], [W[0] - 44, W[1] + 48 - w * 8]], H: [-20 + dx, Y(-46) + dy], z, m: 'mem', b: 'bone', dark: dk, r: 1.9, claw: 5, cd: [0.6, -0.8], sag: 0.3, torn: 1.6, cm: 'bone' }); };
        wing(11, -2, -22, 1.6, fl * 0.95); wing(0, 0, 16, 0, fl);
        // caveira
        const an = (run ? 0.05 : 0.18) + A * 0.1, H = B.local(hx, hy, an, 1, 4), J = B.local(H.T([2, 4])[0], H.T([2, 4])[1], an + jaw * 0.6, 1, 3), hn = (P, z, dk) => H.chain(P, { m: 'horn', ring: 3, dark: dk || 0 }, z);
        hn([[4, -7, 2.4], [-4, -13, 2.2], [-14, -13, 1.6], [-22, -6, 0.5]], -8, 1.5);
        J.poly([[-4, -2], [3, 1.4], [14, 0.8], [23, -1], [24.4, 0.6], [21, 3], [12, 4], [2, 5], [-5, 2]], 'bone', 4.2, 0.4); J.poly([[2, 3.6], [12, 2.8], [23, 0.8], [21, 3], [12, 4], [2, 5]], 'bone', 3, 0.5);
        [[21.6, 5], [17.6, 3], [13.6, 3], [9.6, 2.8]].forEach((t) => J.poly([[t[0] - 1.1, 1.2 - t[0] * 0.05], [t[0] + 1.1, 1.2 - t[0] * 0.05], [t[0] + 0.5, 0.8 - t[1]]], 'teeth', 4, 0.2));
        { const m = H.T([5, 4]); flame(m[0] + 4, m[1] + 1, 2.2, -6, 1); }
        H.poly([[-6, -3], [-2, -8.6], [6, -9.6], [13, -7.4], [18, -4.6], [25, -4.4], [30, -1.6], [30, 2], [26, 3], [18, 2.6], [12, 3.4], [8, 6], [3, 5], [1, 8], [-4, 6.4]], 'bone', 4.6, 1);
        H.poly([[-5, -4], [-2, -8.6], [6, -9.6], [13, -7.4], [18, -4.6], [25, -4.4], [30, -1.6], [22, -2], [14, -3.8], [4, -6]], 'bone', 6.2, 1.1);
        H.poly([[12, 1.6], [20, 1], [30, 0.6], [30, 2], [26, 3], [18, 2.6], [12, 3.4]], 'bone', 3.2, 1.2);
        H.poly([[3.6, -5.6], [12, -4], [13, -0.4], [8, 1.2], [4, -0.8]], 'void', 0, 1.4); H.poly([[-3, -1], [1.6, -1.4], [2.6, 2.4], [-1.6, 3.6]], 'void', 1, 1.4); H.poly([[23, -2.6], [27.4, -1.8], [25.4, 0]], 'void', 0, 1.4);
        H.poly([[2, -9.4], [9, -9], [15, -4.8], [13, -3.4], [8, -6], [2, -6.8]], 'bone', 6.8, 1.5);
        const sr = K.ramp(c), e = H.T([8.8, -2]); [[-1, 0, sr[6]], [0, 0, '#ffffff'], [1, 0, '#ffffff'], [2, 0, sr[6]], [0, -1, sr[6]], [1, -1, sr[7]], [0, 1, sr[5]], [1, 1, sr[6]], [-1, -1, sr[4]], [2, 1, sr[4]]].forEach((d) => B.dot(e[0] + d[0], e[1] + d[1], d[2]));
        [0, 1, 2, 3].forEach((i) => { const f = (q.f + i * 0.27) % 1; B.dot(e[0] - 1 - f * 9, e[1] - 1 - f * 7 - sin(f * 6) * 1.5, sr[6 - Math.floor(f * 4)]); });
        [[28, 5], [24, 3], [20, 3.4], [16, 2.8]].forEach((t) => H.poly([[t[0] - 1.2, 1.8], [t[0] + 1.2, 1.8], [t[0] - 0.2, 2 + t[1]]], 'teeth', 5, 1.6));
        hn([[0, -6, 2.9], [-9, -12, 2.6], [-19, -12, 1.9], [-28, -4, 0.6]], 4); hn([[-2, 0, 2], [-10, 2, 1.6], [-17, 7, 0.5]], 4); hn([[-1, 5, 1.6], [-7, 9, 1.2], [-10, 14, 0.5]], 4);
        const s7 = [sr[2], sr[3], sr[4], sr[4], sr[5], sr[6], sr[7], '#ffffff'];
        return B.finish(F.base(c, { main: '#d6cdb4', bone: mix('#dcd3ba', c, 0.06), horn: '#5c5264', mem: mix(c, '#241a34', 0.42), x: { marrow: ramp(mix('#6a5f58', c, 0.3)), void: ['#120a18', '#1e1226'], soul: Object.assign(s7, { flat: true }) } }));
    } };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF;
    /* SERPE MONTARIA: sempre no ar, com as três vistas. Cresce em 4 fases: filhote (cabeça grande, focinho curto, olho redondo) .. adulta
       Mesmo corpo em 3D [frente, fora, cima] para lado, frente e costas; back = atrás do cavaleiro, front = na frente dele */
    /* sela: não cresce com o bicho, é do tamanho de quem monta */
    F.SAD = (cl, g, l) => ({ cloth: ramp(cl), gold: ramp(g), leather: ramp(l) });
    F.saddle = function (B, view, sp, kk) {
        const x = sp[0], y = sp[1], z = 60, k = 1 / kk, R = (x0, y0, w, h, t, m2, dz) => B.poly([[x + x0 * k, y + y0 * k], [x + (x0 + w) * k, y + y0 * k], [x + (x0 + w) * k, y + (y0 + h) * k], [x + x0 * k, y + (y0 + h) * k]], z + (dz || 0), m2, t, { id: 900 });
        if (view === 'side') { R(-1, 4, 2, 8, 1.5, 'leather', -0.2); R(-6, 1, 13, 4, 4, 'cloth'); R(-5, 5, 11, 1, 2, 'cloth'); R(-6, 4, 13, 1, 5, 'gold', 0.1); R(-5, 0, 11, 2, 3, 'leather', 0.2); R(-4, 0, 9, 1, 5.5, 'leather', 0.3); R(-7, -3, 2, 5, 3, 'leather', 0.2); R(-7, -3, 2, 1, 5.5, 'gold', 0.3); R(6, -2, 2, 4, 3, 'leather', 0.2); R(6, -3, 2, 1, 5.5, 'gold', 0.3); }
        else { R(-7, 1, 14, 5, 3.6, 'cloth'); R(-7, 5, 14, 1, 5, 'gold', 0.1); R(-5, 0, 10, 2, 4.4, 'leather', 0.2); }
    };
    /* pose de voo e de chão, igual para as montarias. q: { mode, f, r }
         gidle/gwalk/grun: no chão (f = passada) · air: no ar (f = batida; r: 0 parado no ar, 0.4 voando, 1 voando rápido) · jump/land: uma vez só (f = 0..1)
       devolve G: pernas no chão, WG: asa fechada ou apoiada, u: batida, r, cr: agachado, H: altura, pit: focinho para cima, gait/gu: passo */
    const ez = F.ez = (t) => t * t * (3 - 2 * t), seg = F.seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1), bump = (u, a, b) => sin(PI * seg(u, a, b));
    F.pose = (q) => {
        const k = q.f || 0, m = q.mode, P = { G: 0, WG: 0, u: k, r: q.r || 0, cr: 0, H: 1, pit: 0, gait: null, gu: k, k };
        if (m === 'jump') return Object.assign(P, { G: 1 - ez(seg(k, 0.36, 0.78)), WG: 1 - ez(seg(k, 0.06, 0.28)), u: seg(k, 0.24, 1), r: ez(seg(k, 0.55, 1)), cr: bump(k, 0, 0.36), H: ez(seg(k, 0.24, 0.82)), pit: 0.3 * bump(k, 0.12, 1), gait: 'hold' });
        if (m === 'land') return Object.assign(P, { G: ez(seg(k, 0.08, 0.5)), WG: ez(seg(k, 0.56, 0.92)), u: seg(k, 0, 0.56), r: 0, cr: 0.8 * bump(k, 0.48, 0.92), H: 1 - ez(seg(k, 0, 0.52)), pit: 0.26 * bump(k, 0, 0.7), gait: 'hold' });
        if (m === 'air') return P;
        const run = m === 'grun', w = TAU * k; return Object.assign(P, { G: 1, WG: 1, H: 0, gait: m === 'gidle' ? 'idle' : run ? 'run' : 'walk', cr: run ? 0.16 + 0.16 * cos(w * 1 + 0.6) : 0, pit: run ? 0.13 * sin(w + 0.4) : 0 });
    };
    /* pata no chão: [frente, altura acima do chão, ponta dos dedos caída]. o: atraso do passo */
    F.foot = (P, o, S, lift) => { if (P.gait === 'walk') { const s = K.step(P.gu + o, S, lift, 0.62); return [s.x, s.up, s.a]; } if (P.gait === 'run') { const s = K.step(P.gu + o, S * 1.7, lift * 1.7, 0.42); return [s.x, s.up, s.a]; } return [0, 0, 0]; };
    F.mixP = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
    F.mixW = (a, b, t) => (t <= 0 ? a : t >= 1 ? b : { S: F.mixP(a.S, b.S, t), E: F.mixP(a.E, b.E, t), W: F.mixP(a.W, b.W, t), T: a.T.map((v, i) => F.mixP(v, b.T[i], t)), H: F.mixP(a.H, b.H, t) });
    const ST = [   // k: tamanho; hk: cabeça; sn: focinho; nk: pescoço; tl: cauda; R: asa; hn: chifres; sp: espinhos; c: cor; m: membrana; hc: chifre
        { k: 0.6, hk: 0.62, sn: 0.5, nk: 0.62, tl: 0.7, R: 40, hn: 0.34, sp: 1.8, c: '#5cc48a', m: '#a6dc8c', b: '#f0ecc4', hc: '#e8dfc0', leg: 0.8 },
        { k: 0.67, hk: 0.6, sn: 0.72, nk: 0.8, tl: 0.85, R: 45, hn: 0.62, sp: 2.6, c: '#3aa878', m: '#6cc884', b: '#e4e4b8', hc: '#cfc8b8', leg: 0.9 },
        { k: 0.74, hk: 0.62, sn: 0.9, nk: 0.94, tl: 1, R: 49, hn: 0.85, sp: 3.4, c: '#2a8a6c', m: '#3cb884', b: '#cfdcb0', hc: '#a8a0a8', leg: 1 },
        { k: 0.81, hk: 0.66, sn: 1, nk: 1.06, tl: 1.1, R: 53, hn: 1.05, sp: 4.4, c: '#1f6e5c', m: '#2fc08a', b: '#bcd4a8', hc: '#e0b85a', leg: 1.05 }
    ];
    const OX = 82, OY = 128, W = 164, H = 150;
    function draw(view, q, st, sad) {
        const D = ST[st], P = F.pose(q), G = P.G, r = P.r, u = P.u, p = TAU * u, R = (a, b) => lerp(a, b, r), gl = (a, b) => lerp(a, b, G), gw = TAU * P.gu, side = view === 'side', front = view === 'front', A = new Scene(W, H, OX, OY), Z = new Scene(W, H, OX, OY); A.k = Z.k = D.k; Z.pid = 500;
        const am = R(0.7, 1), br = P.gait === 'idle' ? sin(gw) * 0.5 : P.gait === 'walk' ? sin(gw * 2) * 0.7 : P.gait === 'run' ? sin(gw + 1) * 2 : 0, hG = 17 + 7 * D.leg, h0 = lerp(hG + br, 31 + (st === 0 ? 3 : 0) - cos(p - 0.7) * R(2.2, 3), P.H) - P.cr * 5.5;
        const lag = (a) => (P.gait === 'idle' || P.gait === 'walk' || P.gait === 'run' ? sin(gw * (P.gait === 'run' ? 1 : 1) - a) * (P.gait === 'idle' ? 0.6 : 0.9) : sin(p - 0.7 - a)), pt = P.pit, gh = (f, up) => -h0 - pt * f + (up || 0);   // gh: altura do chão vista do corpo
        const V = side ? (f, o, h) => [f - o * 0.12, -h0 - h - f * pt + o * 0.18, o] : front ? (f, o, h) => [o, -h0 - h - f * pt + f * 0.42, f] : (f, o, h) => [o, -h0 - h - f * pt - f * 0.42, -f];
        const ch = (B, P, o) => B.chain(P.map((q) => { const v = V(q[0], q[1], q[2]); return [v[0], v[1], v[2], q[3]]; }), o), dk = (far) => (far ? 1.6 : 0);
        // asas: braço preso no ombro, atrás de quem monta
        const fl = K.flap(u, R(27, 42), R(24, 18)), AR = D.R;
        // no chão a asa é o braço: o punho pisa e os dedos dobram para trás, por cima da garupa
        const armG = (sd, far) => { const s = F.foot(P, far ? (P.gait === 'run' ? 0.1 : 0.5) : 0, 15, 5), S = [-1, sd * 6, 3], f = 11 + s[0], up = s[1], W3 = [f, sd * (side ? 9 : 13), gh(f, 1.8 + up)], q = K.ik(S[0], -S[2], W3[0], -W3[2], AR * 0.33, AR * 0.36, -1), E = [q[0], sd * (side ? 10 : 15), -q[1]], wq = [q[2], W3[1], -q[3]], sw = s[2] * 0.12 + s[0] * 0.006, T = [0.76, 0.86, 0.84, 0.68].map((l, i) => { const a = (side ? 0.6 : 0.1) + i * (side ? 0.1 : 0.17) + sw, L = AR * l * 0.86; return [wq[0] - cos(a) * L, wq[1] + sd * (side ? 0 : 6 - i * 2), wq[2] + sin(a) * L]; }), v = (t) => V(t[0], t[1], t[2]).slice(0, 2); if (!side) {   // de frente e de costas os dedos dobrados abrem um leque ao lado do corpo: dá para ver o couro entre eles
                const w2 = v(wq), e2 = v([-4, sd * 15.5, 6]); return { S: v(S), E: e2, W: w2, T: [0.6, 0.68, 0.7, 0.62].map((l, i) => { const a = 0.82 - i * 0.25 + sw * 0.5, L = AR * l; return [w2[0] + sd * sin(a) * L, w2[1] - cos(a) * L]; }), H: v([-6, sd * 5, 4]) }; }
            return { S: v(S), E: v(E), W: v(wq), T: T.map(v), H: v([-8, sd * 6, 3]) }; };
        const wing = (B, sd, far, z) => { const s = V(-2, sd * 6, 4), hp = V(-20, sd * 4, 1), w = F.mixW(K.wing3(Object.assign({ view, side: sd, R: AR, x: s[0], y: s[1], sweep: side ? 0 : front ? R(20, 28) : R(42, 46), H: hp.slice(0, 2) }, fl)), P.WG > 0 ? armG(sd, sd < 0) : null, P.WG); B.wing(Object.assign(w, { z, m: 'mem', b: 'bone', dark: dk(far), r: 1.5 + D.R * 0.018, claw: 1.6 + st * 1.1, cd: side ? [0.6, -0.8] : [sd * 0.3, -1], sag: 0.2, bow: side ? 0.08 : 0.08 * sd })); };
        const nk = D.nk, tl = D.tl, ny = (front ? 0.16 : side ? 1 : -0.1) * R(1, front ? 1 : 0.6) * (P.gait === 'run' ? 0.8 : 1 + 0.12 * G), dn = lerp(R(1, 0.4), -1, P.gait && !P.H ? 1 : G * 0.8);
        const T = (i) => lag(0.5 + i * 0.7) * (0.6 + i * 1.1), TS = (i) => (side ? 0 : lag(1 + i * 0.8) * i * 1.1 - [0, 1.5, 7, 13.5, 17][i] * (front ? 1 : 0.9)), bw = 0;   // cabeça sempre no eixo do corpo; só o rabo faz curva, para aparecer ao lado de quem monta
        const tail = [[-60 * tl, TS(4), 5 * dn + T(4), 0.8], [-50 * tl, TS(3), 1 * dn - 1 + T(3), 1.7], [-39 * tl, TS(2), -3 * dn + T(2), 2.7], [-28 * tl, TS(1), -3 * dn + T(1) * 0.7, 3.9], [-18, 0, -0.5, 5.8]], trunk = [[-11, 0, 0, 7.2], [-1, 0, 0.6, 7.8], [8, 0, 1, 7.9]];
        const nb = lag(1.1) * 0.9, nr = P.gait === 'run' ? 0.7 : r, neck = [[15 + (nk - 1) * 2, bw * 1, 1 + 5 * ny, 5.6], [15 + 8 * nk, bw * 6.5, 2 + lerp(12, 10, nr) * ny * nk + nb * 0.4, 4.4], [15 + lerp(12, 17, nr) * nk, bw * 11, 2 + lerp(20, 13, nr) * ny * nk + nb * 0.8 - P.cr * 3, 3.9 + (0.9 - nk) * 2]];
        const hd3 = [neck[2][0] + 4, bw * 12, neck[2][2] + 2 + nb], hd = V(hd3[0], hd3[1], hd3[2]);
        // pernas: recolhidas no ar (dedos pendurados), pisando no chão; entre um e outro, a perna estica até soltar
        const leg = (B, sd, far) => { const w = lag(0.8) * 1.2, L = D.leg, o = { m: 'main', dark: dk(far), scale: 0, id: ++B.pid }, st1 = F.foot(P, sd < 0 ? (P.gait === 'run' ? 0.48 : 0.25) : (P.gait === 'run' ? 0.4 : 0.75), 15, 5.5), oo = sd * 6.4;
            const gf = -14 + st1[0], ga = st1[2], fh = gh(gf, 1.7 + st1[1]), ta = 1.05 + ga * 0.5, af = gf - 8 * L * Math.cos(ta), ah = fh + 8 * L * sin(ta), q = K.ik(-12, 3 * L, af, -ah, 11.5 * L, 11.5 * L, -1);
            const kn = F.mixP([-6, oo, -7 * L], [q[0], oo, -q[1]], G), an = F.mixP([R(-14, -19), sd * 6, R(-13, -7) * L + w * 0.5], [q[2], oo, -q[3]], G), ft = F.mixP([R(-10, -26), sd * 6, R(-19, -7) * L + w], [q[2] + gf - af, oo, -q[3] + fh - ah], G);
            ch(B, [[-12, sd * 3.6, -1, 6], [lerp(-9, (kn[0] - 11) / 2, 0.6), sd * 6, lerp(-4 * L, (kn[2] - 2) / 2, 0.6), 5], [kn[0], kn[1], kn[2], 3.4]], Object.assign({}, o, { scale: far ? 0 : 4.6 })); ch(B, [[kn[0], kn[1], kn[2], 3.3], [an[0], an[1], an[2], 2]], o); ch(B, [[an[0], an[1], an[2], 2], [ft[0], ft[1], ft[2], 1.9]], o);
            for (let i = 0; i < 3; i++) { const a = lerp(R(0.35, 2.9) - (i - 1) * 0.42, 1.55 - (i - 1) * 0.16 - ga * 0.7, G), da = [cos(a), 0, -sin(a) * 0.9], d = side ? (G > 0.5 ? [Math.cos(ga * 0.8 + (i - 1) * 0.1), 0, -sin(ga * 0.8) * 0.8 + 0.02] : da) : [lerp(cos(a) * 0.7, 0.9, G), (i - 1) * 0.5, lerp(-0.85, -0.05, G)], q2 = (l) => [ft[0] + d[0] * l, ft[1] + d[1] * l, ft[2] + d[2] * l - (l > 4 ? 0.8 : 0)]; ch(B, [q2(0).concat(1.5), q2(3.4).concat(1.3)], o); ch(B, [q2(4).concat(1.05), q2(7).concat(0.45)], { m: 'claw', dark: dk(far) * 0.6 }); } };
        const barb = (B, S) => { const t = S[0]; if (side) { const a = Math.atan2(-t[6], -t[5]), L = B.local(t[0], t[1], a, 0.55 + st * 0.13, t[2] + 1); L.poly([[-3, 0], [3, -1.6], [12, -4], [6, 0.6]], 'spine', 5); L.poly([[-3, 0], [6, 0.6], [9, 5], [2, 2.4]], 'spine', 3); } else { const L = B.local(t[0], t[1], front ? -PI / 2 : PI / 2, 0.6 + st * 0.12, t[2] + 1); L.poly([[-3, 0], [3, -4], [11, 0]], 'spine', 5); L.poly([[-3, 0], [11, 0], [3, 4]], 'spine', 3.2); } };
        const dorsal = (B, S, a, b, dark) => side ? B.spines(S, a, b, 4.4, (t, n) => (n % 2 ? 0.7 : 1) * D.sp * (0.55 + 0.6 * sin(t * PI)), { lean: 1, w: 0.34, dark }) : S.forEach((q, i) => { const f = i / S.length; if (i % 7 || f < a || f > b || front) return; const s = D.sp * 0.8; B.poly([[q[0] - 1.3, q[1] - q[3] * 0.25], [q[0] + 1.3, q[1] - q[3] * 0.25], [q[0], q[1] - q[3] * 0.25 - s]], q[2] + q[3] + 1.5, 'spine', 4.4, { dark }); });
        const frontBelly = front ? { fn: (e) => (Math.abs(e.nx) < 0.58 && e.ny > -0.5 ? { m: 'belly', tone: e.tone + 0.8 - ((e.y & 3) === 0 ? 1.6 : 0) } : null) } : {}, bly = side ? { belly: 'belly', bw: 0.4, plate: 3.4 } : {};
        const seat3 = [8, 0, 8], sp = V(seat3[0], 0, seat3[2]);
        const saddle = (B) => { if (sad) F.saddle(B, view, sp, D.k); };
        const o8 = (f) => Object.assign({ m: 'main', scale: 4.6 }, bly, f || {});
        const oldH = (B) => head(B, D, view, hd, Math.max(r, P.gait === 'run' ? 0.7 : 0), P.gait && P.gait !== 'hold' ? gw : p, st);
        if (side) {
            wing(A, -1, true, -22); leg(A, -1, true); const body = ch(A, tail.concat(trunk, neck, [[hd3[0], 0, hd3[2], 3.6 + (1 - nk) * 2]]), o8()); dorsal(A, body, 0.05, 0.44); dorsal(A, body, 0.7, 0.98); barb(A, body); leg(A, 1, false); oldH(A); saddle(A); wing(Z, 1, false, 20);
        } else if (front) {   // a cabeça vem para a tela, à frente do cavaleiro
            const t = ch(A, tail.concat([[-12, 0, 0, 6]]), o8({ dark: 1.2 })); barb(A, t); wing(A, -1, false, -14); wing(A, 1, false, -14); leg(A, -1, false); leg(A, 1, false); ch(A, trunk, o8(frontBelly)); saddle(A);
            ch(Z, [[9, 0, 0, 7.2]].concat(neck, [[hd3[0], hd3[1], hd3[2], 4.6]]), o8(frontBelly)); oldH(Z);
        } else {
            ch(A, neck.concat([[hd3[0], hd3[1], hd3[2], 4.4]]), o8()); oldH(A); leg(A, -1, false); leg(A, 1, false); const b = ch(A, trunk, o8()); const t = ch(A, tail.concat([[-11, 0, 0, 7]]), o8()); dorsal(A, t, 0.04, 0.85); barb(A, t); saddle(A); wing(Z, -1, false, 4); wing(Z, 1, false, 4);
        }
        const M = F.base(D.c, { main: D.c, mem: D.m, bone: mix(D.c, D.m, 0.3), belly: D.b, horn: D.hc, spine: st === 3 ? D.hc : D.m, claw: '#efe8d0', x: F.SAD('#7a2f8a', '#e0b040', '#8a5228') });
        return { back: A.finish(M), front: Z.finish(M), seat: { x: Math.round(sp[0] * D.k) * 2, y: Math.round(sp[1] * D.k) * 2 } };
    }
    /* cabeça: no filhote o focinho encolhe, a testa cresce e o olho fica redondo */
    function head(B, D, view, at, run, p, st) {
        const k = D.hk / D.k, sn = D.sn, baby = st === 0, hn = D.hn, eye = ['#ffe27a', '#ffd23a', '#ffd23a', '#ffb02a'][st];
        if (view === 'side') {
            const an = lerp(0.2, 0.06, run), X = (P) => P.map((q) => [q[0] > 9 ? 9 + (q[0] - 9) * sn : q[0], q[1] * (baby && q[0] < 9 ? 1.22 : 1)].concat(q.slice(2))), H = B.local(at[0], at[1], an, k, at[2] + 4), J = B.local(H.T([1, 3])[0], H.T([1, 3])[1], an + 0.03 + 0.05 * sin(p), k, at[2] + 3);
            const hh = (P, z, d) => H.chain(P.map((q, i) => [P[0][0] + (q[0] - P[0][0]) * hn, P[0][1] + (q[1] - P[0][1]) * hn, q[2] * (0.6 + hn * 0.4)]), { m: 'horn', dark: d || 0 }, z);
            hh([[1, -4, 2.2], [-8, -10, 1.8], [-18, -12, 0.6]], -6, 1.4); if (st > 0) hh([[-1, -1, 2], [-9, -4, 1.5], [-18, -3, 0.5]], -6, 1.4);
            J.poly(X([[-3, 0], [8, 1], [18, 0.4], [28, -0.6], [29.5, 0.6], [26, 2.6], [16, 3.6], [6, 4.6], [-1, 3.4]]), 'main', 2.4, 0.4); J.poly(X([[4, 3], [16, 2.4], [27, 1], [26, 2.6], [16, 3.6], [6, 4.6]]), 'belly', 3.6, 0.5);
            H.poly(X([[-5, -3], [0, -6.4], [7, -7], [12, -4.6], [20, -3], [27, -3.6], [31, -2], [32, 1], [30, 2.6], [20, 2.4], [10, 3], [5, 5], [0, 6], [-4, 3]]), 'main', 3.8, 1); H.poly(X([[-4, -3.6], [0, -6.4], [7, -7], [12, -4.6], [20, -3], [27, -3.6], [31, -2], [22, -0.8], [12, -1.4], [4, -3.4]]), 'main', 5.6, 1.1);
            H.poly(X([[9, 1.4], [20, 0.9], [32, 0.8], [30, 2.6], [20, 2.4], [10, 3]]), 'main', 2.6, 1.2); H.poly(X([[-3, -1], [4, 0], [6, 3], [1, 5], [-3, 3]]), 'main', 4.6, 1.2);
            const e = H.T([baby ? 7 : 8.4, -1.6]), g = 1 / D.k, d = (x, y, c) => B.dot(e[0] + x * g, e[1] + y * g, c);
            if (baby) { [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].forEach((q) => d(q[0], q[1], '#2a1420')); d(-1, -1, '#ffffff'); d(0, -1, '#ffffff'); d(-1, 0, eye); d(-1, 1, eye); d(0, 1, eye); }
            else { H.poly([[4, -4.4], [13, -2.4], [10, -0.4], [5, -1.2]], 'main', 0.5, 1.4); H.poly([[2, -8], [8, -8], [14, -4], [12.6, -2.8], [8, -4.8], [2, -5.4]], 'main', 6.6, 1.5); d(-1, 0, eye); d(0, 0, '#fffac0'); d(1, 0, '#200a10'); if (st > 1) d(0, 1, '#e8901a'); }
            const n = H.T(X([[29, -1]])[0]); B.dot(n[0], n[1], '#180a10');
            (baby ? [27] : st === 1 ? [29, 21] : [30, 25, 20, 15]).forEach((x, i) => { const q = X([[x, 1.6]])[0]; H.poly([[q[0] - 1.2, 1.5], [q[0] + 1.1, 1.5], [q[0] - 0.2, 3.6 + (i ? 0.6 : 1.4)]], 'teeth', 5, 1.6); });
            hh([[2, -6, 2.4], [-7, -12, 2], [-19, -15, 0.6]], 3); if (st > 0) hh([[-1, -3, 2.2], [-10, -6, 1.8], [-21, -6, 0.5]], 3.5); if (st > 1) hh([[-2, 0, 1.9], [-9, 0.6, 1.5], [-17, 3.4, 0.5]], 4); if (st > 2) hh([[-1, 3, 1.6], [-6, 5.4, 1.2], [-11, 9.6, 0.5]], 4);
            return;
        }
        const H = B.local(at[0], at[1], 0, k * 1.12, at[2] + 6), fr = view === 'front', S = (P) => [P, P.map((q) => [-q[0]].concat(q.slice(1)))], hh = (P, z, d) => S(P).forEach((Q) => H.chain(Q.map((q) => [Q[0][0] + (q[0] - Q[0][0]) * hn, Q[0][1] + (q[1] - Q[0][1]) * hn, q[2] * (0.6 + hn * 0.4)]), { m: 'horn', dark: d || 0 }, z));
        const y1 = 6 + 9 * sn, wd = baby ? 1.12 : 1;
        if (fr) {
            hh([[4, -6, 2.4], [8, -14, 2], [11, -22, 0.6]], -3); if (st > 0) hh([[6, -3, 2.1], [14, -8, 1.7], [20, -14, 0.5]], -2.5, 0.4); if (st > 1) hh([[6.6, 0, 1.8], [14, -1, 1.4], [20, -4, 0.5]], -2, 0.8);
            H.poly([[-6.5 * wd, -4], [-4, -8], [4, -8], [6.5 * wd, -4], [7.4 * wd, 1], [5.4, 5], [3.6, 7], [3.8, y1 - 2], [2.4, y1], [-2.4, y1], [-3.8, y1 - 2], [-3.6, 7], [-5.4, 5], [-7.4 * wd, 1]], 'main', 3.6, 1); H.poly([[-3.4, -8], [3.4, -8], [2.6, -1], [2.6, y1 - 3], [-2.6, y1 - 3], [-2.6, -1]], 'main', 5.4, 1.1);
            H.poly([[-3.2, y1 - 1.6], [3.2, y1 - 1.6], [2.2, y1 + 1.2], [-2.2, y1 + 1.2]], 'belly', 3, 0.9); S([[2.4, -4.4], [7.4, -5.8], [6.8, -3], [3, -1.6]]).forEach((P) => H.poly(P, 'main', baby ? 5.2 : 6.6, 1.4)); if (!baby) S([[2.6, -2.2], [6.8, -3.6], [6.4, -0.4], [3.2, 0.2]]).forEach((P) => H.poly(P, 'main', 0.5, 1.35));
            const g = 1 / D.k; [-1, 1].forEach((s) => { const e = H.T([s * 4.9, -1.2]), d = (x, y, c) => B.dot(e[0] + x * g, e[1] + y * g, c); if (baby) { [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]].forEach((q) => d(q[0] - 0.5, q[1], '#2a1420')); d(-0.5, 0, '#ffffff'); d(0.5, 2, eye); d(-0.5, 2, eye); } else { d(0, 0, eye); d(-s, 0, '#fffac0'); d(-s, 1, eye); } const n = H.T([s * 1.6, y1 - 3]); B.dot(n[0], n[1], '#180a10'); if (!baby) H.poly([[s * 2.6 - 0.8, y1 - 1], [s * 2.6 + 0.8, y1 - 1], [s * 2.6, y1 + 2]], 'teeth', 5, 1.5); });
        } else {
            H.poly([[-6.5 * wd, -4], [-4, -8], [4, -8], [6.5 * wd, -4], [7 * wd, 1], [4.6, 5], [-4.6, 5], [-7 * wd, 1]], 'main', 3.4, 1); H.poly([[-3.6, -8], [3.6, -8], [4.6, -3], [-4.6, -3]], 'main', 5.2, 1.1); H.poly([[-1.2, -7], [1.2, -7], [0.8, 4], [-0.8, 4]], 'spine', 4.4, 1.2);
            hh([[3.6, -5, 2.4], [7, -11, 2], [10, -15, 0.6]], 3); if (st > 0) hh([[5.4, -2, 2.1], [12, -4, 1.7], [18, -6, 0.5]], 3.4); if (st > 1) hh([[5.6, 1, 1.8], [12, 2, 1.4], [17, 3, 0.5]], 3.6);
        }
    }
    F.mserpe = { name: 'Serpe', ST, W, H, OX, OY, draw };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF;
    /* CELESTIAL MONTARIA: serpente sem asas que nada no ar. O cavaleiro senta na curva, logo atrás do pescoço */
    const ST = [   // ml: crina; an: galhada; wh: bigodes; tl: cauda; rt: grossura; hk: cabeça
        { k: 0.54, hk: 0.66, ml: 0.55, an: 0.3, wh: 0.35, tl: 0.66, rt: 0.92, nk: 0.72, c: '#7cb8f2', mn: '#ffe9ae', b: '#fff4d8', hc: '#f0dcb0' },
        { k: 0.6, hk: 0.64, ml: 0.8, an: 0.6, wh: 0.65, tl: 0.84, rt: 0.96, nk: 0.86, c: '#5298ea', mn: '#fbd272', b: '#fbeac0', hc: '#e8cc8a' },
        { k: 0.665, hk: 0.665, ml: 1, an: 0.85, wh: 0.9, tl: 0.96, rt: 1, nk: 0.96, c: '#3a78d8', mn: '#f0b43c', b: '#f6e2ae', hc: '#f0dca4' },
        { k: 0.73, hk: 0.73, ml: 1.22, an: 1.05, wh: 1.1, tl: 1.04, rt: 1, nk: 1.02, c: '#2f5cc4', mn: '#ffc23a', b: '#ffe9b0', hc: '#fff0c0' }
    ];
    const OX = 84, OY = 130, W = 170, H = 150;
    function draw(view, q, st, sad) {
        const D = ST[st], P0 = F.pose(q), G = P0.G, r0 = P0.r, u = P0.u, gt = P0.gait, onG = gt && gt !== 'hold', gw = TAU * P0.gu, p = onG ? gw : TAU * u, R = (a, b) => lerp(a, b, r0), run = r0 > 0.7, nr = gt === 'run' ? 0.7 : r0, side = view === 'side', front = view === 'front', A = new Scene(W, H, OX, OY), Z = new Scene(W, H, OX, OY); A.k = Z.k = D.k; Z.pid = 500;
        const am = lerp(R(2.4, 4.6), gt === 'idle' ? 0.6 : gt === 'run' ? 2.2 : 1.4, G), wv = (i) => sin(p - i * 0.85) * am, br = gt === 'idle' ? sin(gw) * 0.4 : gt === 'walk' ? sin(gw * 2) * 0.6 : gt === 'run' ? sin(gw + 1) * 1.8 : 0, h0 = lerp(-2.5 + br, 3 / D.k + 2, P0.H) - P0.cr * 6;
        // sem asas: no pulo ele se enrola como mola e o peito sobe primeiro; a cauda sai do chão por último
        const pt = P0.pit * 1.7, PF = (f) => (f > -18 ? f * pt : (-18 + (f + 18) * 0.12) * pt), gh = (f, up) => -h0 - PF(f) + (up || 0), so = (i) => (side ? 0 : sin(p - i * 0.85 + 0.6) * (1 + i * 0.9) - [0, 1, 6, 13, 19, 21, 17][i]), bw = 0, nk = D.nk * (front ? 0.18 : side ? 1 : -0.22), rt = D.rt;
        const V = side ? (f, o, h) => [f - o * 0.12, -h0 - h - PF(f) + o * 0.18, o] : front ? (f, o, h) => [o, -h0 - h - PF(f) + f * 0.42, f] : (f, o, h) => [o, -h0 - h - PF(f) - f * 0.42, -f];
        const ch = (B, P, o) => B.chain(P.map((q) => { const v = V(q[0], q[1], q[2]); return [v[0], v[1], v[2], q[3]]; }), o), tl = D.tl, fl = R(1, 0.62), th = (a, b) => lerp(a, b, G);
        const tail = [[-68 * tl, so(6), th(42 * fl, 27) + wv(6.6), 1.1], [-59 * tl, so(5), th(50 * fl, 19) + wv(5.7), 2.4], [-47 * tl, so(4), th(48 * fl, 13) + wv(4.7), 4], [-35 * tl, so(3), th(37 * fl + 2, 14) + wv(3.7), 5.4], [-22 * lerp(tl, 1, 0.5), so(2) * 0.6, th(26, 19) + wv(2.7) * 0.8, 6.6 * rt]], mid = [[-8, so(1) * 0.3, th(20, 21) + wv(1.7) * 0.5, 7.7 * rt], [6, 0, 22 + wv(0.8) * 0.35, 8 * rt]];
        const N = (f, h, i, r, o) => [f, bw * o, 22 + (h - 22) * nk + wv(i) * 0.35, r * rt], n2 = (a, b) => lerp(a, b, nr), neck = [N(n2(17, 18), n2(34, 30), 0, 7.6, 1.5), N(n2(18, 26) - P0.cr * 3, n2(47, 38), -0.4, 6.8, 7), N(n2(22, 34) - P0.cr * 2, n2(58, 43) - P0.cr * 3, -0.8, 6.2, 12.5), N(n2(30, 41), n2(65, 45) - P0.cr * 5, -1.1, 5.6, 14)];
        const last = neck[3], hd3 = [last[0] + 6, bw * 14.5, last[2] + n2(-1, 0.5)], hd = V(hd3[0], hd3[1], hd3[2]), g = 1 / D.k;
        const lock = (B, x, y, z, a, len, w, dk, ph) => { const s = sin(p + ph) * 0.35, P = [], n = 5; let cx = x, cy = y, an = a; for (let i = 0; i <= n; i++) { P.push([cx, cy, z, Math.max(0.55, w * Math.pow(1 - i / n, 0.7))]); an += (s + (side ? 0.12 : 0)) * 0.55; cx += cos(an) * len / n; cy += sin(an) * len / n; } B.chain(P, { m: 'mane', dark: dk || 0, step: 0.8 }); };
        const mane = (B, S, a, b, n) => { const L = S[S.length - 1][4]; let j = 0; for (let i = 0; i < n; i++) { const f = a + (b - a) * i / (n - 1); while (j < S.length - 1 && S[j][4] < f * L) j++; const q = S[j]; if (side) lock(B, q[0] + q[6] * (q[3] - 1), q[1] - q[5] * (q[3] - 1), -1 + (i % 3) * 0.5, Math.atan2(-q[6] * 0.95 - q[5] * 0.75, -q[5] * 0.95 + q[6] * 0.75), (6 + 6 * f + (i % 3) * 1.6) * D.ml, 1.9 + f * 0.7, (i % 3) * 0.7, i * 0.5);
            else lock(B, q[0], q[1] - q[3] * 0.4, q[2] + q[3] + 1 + (i % 3) * 0.2, -PI / 2 + ((i % 3) - 1) * 0.75, (5 + 3 * f) * D.ml, 1.8, (i % 3) * 0.6, i); } };
        const tuft = (B, S) => { const t = S[0], a = Math.atan2(-t[6], -t[5]); [-0.7, 0.55, -0.25, 0.2, 0].forEach((d, i) => lock(B, t[0], t[1], t[2] + 0.5 + i * 0.3, a + d, (15 - Math.abs(d) * 6) * (0.35 + D.ml * 0.6), 2.3, i % 2 ? 0 : 0.9, i)); };
        const paw = (B, b, sd, fore, far) => { const s = sin(TAU * u + (fore ? 3 : 0) + (sd > 0 ? 0 : 1.6)) * R(1.2, 2.6), dk = far ? 1.6 : 0, ph = gt === 'run' ? (fore ? 0 : 0.46) + (sd < 0 ? 0.09 : 0) : (fore ? 0 : 0.75) + (sd < 0 ? 0.5 : 0), s1 = F.foot(P0, ph, 13, 4.5), gf = b[0] + (fore ? 3 : 1) + s1[0], q = K.ik(b[0], -(b[2] - 1), gf, -gh(gf, 3 + s1[1]), 13, 12, fore ? 1 : -1);
            const a = [b[0], sd * 5, b[2] - 1], e = F.mixP([b[0] + R(-3, -7), sd * 8, b[2] - 9], [q[0], sd * 8.5, -q[1]], G), w = F.mixP([b[0] + R(8, fore ? 4 : -16) + s, sd * 8, b[2] - R(15, 12) + s * 0.4], [q[2], sd * 8, -q[3]], G), o = { m: 'main', dark: dk }; ch(B, [a.concat(lerp(4.6, fore ? 4.8 : 5.6, G)), e.concat(3.3), w.concat(2.3)], o); const t = V(w[0], w[1], w[2]), v = V(e[0], e[1], e[2]); if (st > 0) lock(B, v[0], v[1], v[2] + 1, side ? 2.7 : PI / 2 - sd * 0.8, 7 * D.ml, 1.7, dk + 0.4, sd);
            [-0.45, 0.1, 0.65].forEach((d, i) => { const q = side ? lerp(R(0.5, 2.5) + d, 0.12 + d * 0.3 + s1[2] * 0.8, G) : PI / 2 + d * 1.1, r = lerp(6.6, 6, G), z = t[2] + 2 + i * 0.4; B.chain([[t[0], t[1], z, 1.7], [t[0] + cos(q) * r * 0.55, t[1] + sin(q) * r * 0.5, z, 1.4]], o); B.chain([[t[0] + cos(q) * r * 0.65, t[1] + sin(q) * r * 0.6, z + 0.4, 1.2], [t[0] + cos(q + 0.3) * r * 1.2, t[1] + sin(q + 0.3) * r * 1.15 + 0.5, z + 0.4, 0.5]], { m: 'claw', dark: dk * 0.6 }); }); return t; };
        const o8 = (f) => Object.assign({ m: 'main', scale: 4.4 }, side ? { belly: 'belly', bw: 0.36, plate: 3.6 } : {}, f || {}), fb = { fn: (e) => (Math.abs(e.nx) < 0.6 && e.ny > -0.5 ? { m: 'belly', tone: e.tone + 0.8 - ((e.y & 3) === 0 ? 1.5 : 0) } : null) };
        const sp = V(5, 0, mid[1][2] + 8 * rt - 0.5), saddle = (B) => { if (sad) F.saddle(B, view, sp, D.k); }, hind = [-17, 0, 23 + wv(2.3) * 0.7], fore = [15, 0, 28 + wv(0) * 0.3];
        if (side) {
            paw(A, hind, -1, false, true); paw(A, fore, -1, true, true); const S = ch(A, tail.concat(mid, neck, [[hd3[0], hd3[1], hd3[2], 5.4]]), o8()); mane(A, S, 0.05, 0.42, 17); mane(A, S, 0.63, 0.97, 15); tuft(A, S); paw(A, hind, 1, false); const t = paw(A, fore, 1, true); head(A); saddle(A); if (st === 3) pearl(A, t);
        } else if (front) {
            const S = ch(A, tail, o8({ dark: 0.9 })); mane(A, S, 0.05, 0.95, 9); tuft(A, S); paw(A, hind, -1); paw(A, hind, 1); ch(A, mid.concat([neck[0]]), o8(fb)); saddle(A); ch(Z, [[12, 0, 24, 7.4]].concat(neck, [[hd3[0], hd3[1], hd3[2], 5.4]]), o8(fb)); paw(Z, fore, -1, true); const t = paw(Z, fore, 1, true); head(Z); if (st === 3) pearl(Z, t);
        } else { const N2 = ch(A, neck.slice().concat([[hd3[0], hd3[1], hd3[2], 5.6]]), o8()); paw(A, fore, -1, true); paw(A, fore, 1, true); head(A); mane(A, N2, 0.1, 0.95, 10); const S = ch(A, tail.concat(mid), o8()); mane(A, S, 0.04, 0.72, 15); tuft(A, S); paw(A, hind, -1); paw(A, hind, 1); saddle(A); }
        function pearl(B, t) { const x = lerp(t[0] + (side ? 5 : 2), hd[0] + (side ? 17 : 0), G), y = lerp(t[1] + 7, hd[1] + (side ? 17 : 22), G); /* no chão a pérola flutua embaixo do queixo */ B.chain([[x, y, 40, 4.6], [x + 0.3, y, 40, 4.6]], { m: 'pearl', fn: (e) => 1.6 + e.nz * 2 - e.ny * 2.6 - e.nx * 1.2 }); }
        function head(B) {
            const k = D.hk / D.k, baby = st === 0, E = (e, L) => L.forEach((d) => B.dot(e[0] + d[0] * g, e[1] + d[1] * g, d[2]));
            if (side) {
                const an = n2(0.14, 0.02) - P0.pit * 0.7, sn = [0.62, 0.84, 1, 1][st], X = (P) => P.map((q) => [q[0] > 9 ? 9 + (q[0] - 9) * sn : q[0], q[1]]), H = B.local(hd[0], hd[1], an, k, 4), J = B.local(H.T([4, 5])[0], H.T([4, 5])[1], an + 0.08 + 0.06 * sin(p), k, 3), L = (h, x, y, a, l, w, z, dk, ph) => { const t = h.T([x, y]); lock(B, t[0], t[1], 4 + z, a, l * k * D.ml, w * k, dk, ph); };
                const ant = (z, dk, dx) => { const o = { m: 'horn', dark: dk }, q = D.an, T = (P) => H.chain(P.map((v) => [3 + (v[0] - 3) * q + dx, -7 + (v[1] + 7) * q, v[2] * (0.65 + q * 0.35)]), o, z); T([[3, -7, 2.4], [-3, -15, 2.1], [-11, -21, 1.6], [-22, -23, 0.8]]); if (st > 0) T([[-3, -15, 1.7], [-2, -22, 1.4], [-6, -29, 0.7]]); if (st > 1) T([[-11, -21, 1.3], [-15, -28, 0.7]]); };
                ant(-8, 1.5, 6); for (let i = 0; i < 9; i++) L(H, -2 - i * 0.3, -8 + i * 2, PI + 0.6 - i * 0.17 + an, 19 - Math.abs(i - 4) * 1.3, 2.9, -2 + (i % 2) * 1.2, (i % 2) * 0.9, i * 0.9);
                J.poly(X([[-4, 0], [6, 1], [15, 0.4], [21, -0.4], [22.5, 1.6], [19, 4.4], [10, 5.4], [0, 4.4]]), 'belly', 3.6, 0.4); J.poly(X([[-4, 0], [6, 1], [15, 0.4], [21, -0.4], [22, 0.8], [8, 2.6], [-2, 2]]), 'main', 2.8, 0.5); for (let i = 0; i < 4; i++) L(J, (4 + i * 4.4) * (i > 1 ? sn : 1), 4.2, 2.1 - i * 0.1, 9 + (i === 2 ? 3 : 0), 1.8, 1 + i * 0.2, (i % 2) * 0.8, i + 2);
                H.poly(X([[-5, -4], [0, -8.4], [7, -9], [12, -6.4], [17, -5], [21, -7.6], [26, -7], [29, -3], [28.6, 1.4], [26, 3.6], [18, 3.6], [10, 4.4], [5, 7], [-2, 6.4], [-5, 1]]), 'main', 3.8, 1); H.poly(X([[-4, -5], [0, -8.4], [7, -9], [12, -6.4], [17, -5], [21, -7.6], [26, -7], [29, -3], [22, -3.4], [16, -2.4], [6, -4.6]]), 'main', 5.7, 1.1);
                H.poly(X([[10, 1.6], [18, 0.8], [28.8, 0.4], [26, 3.6], [18, 3.6], [10, 4.4], [6, 6], [6, 3]]), 'belly', 4.2, 1.2); H.poly([[-3, -1], [4, 0], [6, 3], [2, 5.4], [-3, 4]], 'main', 4.8, 1.2);
                const e = H.T([baby ? 7.4 : 8.6, -2.8]); if (baby) E(e, [[-1, -1, '#fff'], [0, -1, '#1a1a3a'], [1, -1, '#1a1a3a'], [-1, 0, '#1a1a3a'], [0, 0, '#1a1a3a'], [1, 0, '#1a1a3a'], [-1, 1, '#ffc23a'], [0, 1, '#ffc23a'], [1, 1, '#1a1a3a']].map((q) => [q[0], q[1], q[2] === '#fff' ? '#ffffff' : q[2]])); else { H.poly([[4, -6], [13, -4], [11, -0.8], [5, -1.6]], 'main', 0.6, 1.4); E(e, [[-1, 0, '#fff6c8'], [0, 0, '#ffffff'], [1, 0, '#1a1424'], [0, 1, '#ffd24a']]); for (let i = 0; i < 3; i++) L(H, 10 - i * 4, -7.6, PI + 0.7 + an, 8 + i, 1.7, 2, i % 2 * 0.8, i); }
                const n = H.T(X([[26, -4]])[0]); B.dot(n[0], n[1], '#1c0a10'); (st > 1 ? [26, 20, 15] : [25]).forEach((x, i) => { const q = X([[x, 0]])[0][0]; H.poly([[q - 1.2, 3], [q + 1.1, 3], [q - 0.3, 3 + (i ? 2.4 : 4)]], 'teeth', 5, 1.6); }); ant(4, 0, 0);
                [0, 1].forEach((j) => { if (j && st === 0) return; const a = H.T(X([[25 - j * 2, -1 + j * 1.6]])[0]), q = D.wh * k, w = (i) => sin(p - i * 0.9 + j * 1.4) * i * 1.1; B.chain([[a[0], a[1], 9, 1], [a[0] + 7 * q, a[1] + (5 + w(1)) * q, 9, 0.95], [a[0] + (4 - j * 8) * q, a[1] + (16 + w(2)) * q, 9, 0.85], [a[0] - (8 + j * 10) * q, a[1] + (22 + w(3)) * q, 9, 0.75], [a[0] - (18 + j * 9) * q, a[1] + (18 + w(3.4)) * q, 9, 0.6]], { m: 'mane', dark: j ? 1.2 : -0.4, step: 0.6 }); }); return;
            }
            const H = B.local(hd[0], hd[1], 0, k * 1.1, hd[2] + 8), L = (x, y, a, l, w, z, dk, ph) => { const t = H.T([x, y]); lock(B, t[0], t[1], hd[2] + 8 + z, a, l * k * D.ml, w * k, dk, ph); }, M2 = (P) => [P, P.map((q) => [-q[0]].concat(q.slice(1)))];
            const ant = (z) => { const q = D.an, T = (P) => M2(P).forEach((Q) => H.chain(Q.map((v) => [Q[0][0] + (v[0] - Q[0][0]) * q, -8 + (v[1] + 8) * q, v[2] * (0.65 + q * 0.35)]), { m: 'horn' }, z)); T([[3.6, -8, 2.3], [7, -16, 2], [12, -22, 1.5], [18, -26, 0.7]]); if (st > 0) T([[7.4, -16, 1.6], [6, -23, 1.2], [8, -29, 0.7]]); if (st > 1) T([[12, -22, 1.2], [18, -20, 0.7]]); };
            for (let i = 0; i < 11; i++) { const a = -PI * 0.5 + (i - 5) * 0.36; L(cos(a) * 5, sin(a) * 4 - 1, a, 15 - (i % 2) * 2, 2.8, -4 + (i % 2) * 0.6, (i % 2) * 0.9, i); }
            if (front) {
                M2([[4, 2, 1], [11, 6, 1], [13, 15, 0.9], [18, 20, 0.6]]).forEach((P, j) => H.chain(P.map((q) => [q[0] * (0.5 + D.wh * 0.5) + sin(p + q[1] * 0.2 + j) * q[1] * 0.06, 8 + (q[1] - 2) * D.wh, q[2]]), { m: 'mane', dark: -0.2, step: 0.6 }, 3));
                [-1, 0, 1].forEach((i) => L(i * 3, 11, PI / 2 + i * -0.25, 9 - Math.abs(i) * 2, 1.9, 0.4, i ? 0.7 : 0, i + 2)); H.poly([[-4, 9], [4, 9], [3, 12.6], [-3, 12.6]], 'belly', 3.4, 0.8);
                H.poly([[-7.4, -4], [-4.4, -8.6], [4.4, -8.6], [7.4, -4], [7.8, 1.6], [5, 5], [5.6, 8], [4, 10.6], [-4, 10.6], [-5.6, 8], [-5, 5], [-7.8, 1.6]], 'main', 3.7, 1); H.poly([[-3.6, -8.6], [3.6, -8.6], [2.6, -1], [4.6, 4.6], [3.6, 7], [-3.6, 7], [-4.6, 4.6], [-2.6, -1]], 'main', 5.5, 1.1); H.poly([[-5.4, 7.6], [5.4, 7.6], [4, 10.6], [-4, 10.6]], 'belly', 4.6, 1.2);
                [-1, 1].forEach((s) => { const e = H.T([s * 5, -1.6]); if (baby) E(e, [[-0.5, 0, '#ffffff'], [0.5, 0, '#1a1a3a'], [-0.5, 1, '#1a1a3a'], [0.5, 1, '#1a1a3a']]); else { H.poly([[s * 2.6, -3.4], [s * 7.4, -4.4], [s * 6.6, -0.4], [s * 3.2, -0.2]], 'main', 0.6, 1.35); E(e, [[0, 0, '#ffffff'], [-s, 0, '#ffd24a'], [0, 1, '#ffd24a']]); L(s * 3, -5, s > 0 ? -0.5 : PI + 0.5, 7, 1.6, 2, 0, s); } const n = H.T([s * 2, 5.4]); B.dot(n[0], n[1], '#1c0a10'); H.poly([[s * 4 - 1, 9.4], [s * 4 + 1, 9.4], [s * 4, 12.4]], 'teeth', 5, 1.5); }); ant(1.5);
            } else { H.poly([[-7.4, -4], [-4.4, -8.6], [4.4, -8.6], [7.4, -4], [7.4, 1.6], [5, 5], [-5, 5], [-7.4, 1.6]], 'main', 3.4, 1); for (let i = 0; i < 7; i++) L((i - 3) * 1.8, -5 + Math.abs(i - 3) * 0.8, PI / 2 + (i - 3) * -0.2, 13, 2.6, 2 + (i % 2) * 0.4, (i % 2) * 0.8, i); ant(3); }
        }
        const M = F.base(D.c, { belly: D.b, horn: D.hc, claw: '#fff4dc', x: Object.assign(F.SAD('#b0283a', '#ffd86a', '#8a4a28'), { mane: ramp(D.mn), pearl: ['#1f5c9a', '#3a86c4', '#62b4e2', '#92d8f4', '#c4f0fc', '#ecfcff', '#ffffff', '#ffffff'] }) });
        return { back: A.finish(M), front: side ? null : front ? Z.finish(M) : null, seat: { x: Math.round(sp[0] * D.k) * 2, y: Math.round(sp[1] * D.k) * 2 } };
    }
    F.mcelestial = { name: 'Celestial', ST, W, H, OX, OY, draw };
})(typeof window !== "undefined" ? window : globalThis);
(function (root) {
    const PX = root.PX, K = PX.DragonKit, { Scene, ramp, mix, clamp, lerp } = K, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, F = PX.DF;
    /* ESPECTRAL MONTARIA: esqueleto alado com o coração aceso. A alma cresce com a fase: no filhote é uma brasa, na forma final vaza pelos olhos, pela boca e pela ponta das asas */
    const ST = [   // so: tamanho do fogo; torn: rasgos da asa; hn: chifres; vs: espinhos das vértebras
        { k: 0.6, hk: 0.64, sn: 0.52, nk: 0.62, tl: 0.7, R: 40, hn: 0.32, so: 0.7, torn: 0.5, vs: 0.4, th: 1.12, c: '#b48af0', m: '#6a5aa8', b: '#eee6d0', hc: '#8a8098' },
        { k: 0.67, hk: 0.62, sn: 0.74, nk: 0.8, tl: 0.85, R: 45, hn: 0.6, so: 0.82, torn: 0.9, vs: 0.65, th: 1.06, c: '#a468ec', m: '#54408e', b: '#e6dcc2', hc: '#6e6480' },
        { k: 0.74, hk: 0.64, sn: 0.9, nk: 0.94, tl: 1, R: 49, hn: 0.85, so: 0.95, torn: 1.3, vs: 0.85, th: 1, c: '#9a4ad0', m: '#442e78', b: '#dcd3ba', hc: '#5c5264' },
        { k: 0.81, hk: 0.69, sn: 1, nk: 1.06, tl: 1.1, R: 54, hn: 1.05, so: 1.1, torn: 1.7, vs: 1.1, th: 1, c: '#b04cf0', m: '#3a1f70', b: '#e8e0c8', hc: '#3a2e4a' }
    ];
    const OX = 82, OY = 128, W = 164, H = 150;
    function draw(view, q, st, sad) {
        const D = ST[st], P0 = F.pose(q), G = P0.G, r0 = P0.r, u = P0.u, p = TAU * u, R = (a, b) => lerp(a, b, r0), gw = TAU * P0.gu, gt = P0.gait, onG = gt && gt !== 'hold', run = r0 > 0.7, side = view === 'side', front = view === 'front', A = new Scene(W, H, OX, OY), Z = new Scene(W, H, OX, OY); A.k = Z.k = D.k; Z.pid = 500; const th = D.th;
        const br = gt === 'idle' ? sin(gw) * 0.5 : gt === 'walk' ? sin(gw * 2) * 0.7 : gt === 'run' ? sin(gw + 1) * 2 : 0, LG = 0.82 + st * 0.07, h0 = lerp(8 + 16 * LG + br, 32 + (st === 0 ? 2 : 0) - cos(p - 0.7) * R(2.2, 3), P0.H) - P0.cr * 5.5, pt = P0.pit, gh = (f, up) => -h0 - pt * f + (up || 0), lag = (a) => (onG ? sin(gw - a) * (gt === 'idle' ? 0.6 : 0.9) : sin(p - 0.7 - a)), pulse = 0.5 + 0.5 * sin((onG ? gw : p) * 2), g = 1 / D.k, sr = ramp(D.c);
        const V = side ? (f, o, h) => [f - o * 0.12, -h0 - h - f * pt + o * 0.18, o] : front ? (f, o, h) => [o, -h0 - h - f * pt + f * 0.42, f] : (f, o, h) => [o, -h0 - h - f * pt - f * 0.42, -f];
        const P3 = (P) => P.map((q) => { const v = V(q[0], q[1], q[2]); return [v[0], v[1], v[2], q[3]]; }), ch = (B, P, o) => B.chain(P3(P), Object.assign({ step: 0.7 }, o)), dk = (far) => (far ? 1.7 : 0), tl = D.tl, nk = D.nk, nr = gt === 'run' ? 0.7 : r0, ny = (front ? 0.16 : side ? 1 : -0.1) * R(1, front ? 1 : 0.6) * (gt === 'run' ? 0.8 : 1 + 0.12 * G), dn = lerp(R(1, 0.45), -0.6, G);
        const T = (i) => lag(0.5 + i * 0.7) * (0.6 + i * 1.1), TS = (i) => (side ? 0 : lag(1 + i * 0.8) * i * 1.1 - [0, 1.5, 7, 13.5, 17][i] * (front ? 1 : 0.9)), bw = 0, nb = lag(1.1) * 0.9;
        const spine = [[-62 * tl, TS(4), 6 * dn + T(4), 1.2], [-51 * tl, TS(3), 0 + T(3), 1.6], [-39 * tl, TS(2), -3 * dn + T(2), 2], [-28 * tl, TS(1), -1 * dn + T(1) * 0.7, 2.4], [-17, 0, 3, 2.9], [-6, 0, 5.6, 3.1], [6, 0, 6, 3.2]], neck = [[14, bw, 3 + 4 * ny, 3], [14 + 8 * nk, bw * 6.5, 3 + 11 * ny * nk + nb * 0.4, 2.8], [14 + lerp(12, 17, nr) * nk, bw * 11, 3 + lerp(20, 12, nr) * ny * nk + nb * 0.8 - P0.cr * 3, 2.6]];
        const hd3 = [neck[2][0] + 4, bw * 12, neck[2][2] + 2 + nb], hd = V(hd3[0], hd3[1], hd3[2]);
        const verts = (B, P, dark) => {   // vértebras: nó de osso, espinho para cima, disco escuro entre elas
            const Q = P3(P); B.chain(Q.map((v) => [v[0], v[1], v[2] - 1, v[3] * 0.62 * th]), { m: 'marrow', dark }); const S = K.smooth(P, 0.8), L = S[S.length - 1][4];
            for (let d = 1.2; d < L;) { let i = 0; while (i < S.length - 1 && S[i][4] < d) i++; const s = S[i], r = s[3] * 1.12 * th, v = V(s[0], s[1], s[2]), h = (2 + s[3] * 1.9) * D.vs, tx = s[5], tz = side ? s[6] : 0; B.chain([[v[0], v[1], v[2] + 0.4, r], [v[0] + (side ? tx * r * 0.5 : 0), v[1] - (side ? tz * r * 0.5 : 0), v[2] + 0.4, r * 0.8]], { m: 'bone', dark });
                if (h > 1) { if (side) { const N = [tz * -1, tx]; B.chain([[v[0] + N[0] * r * 0.6, v[1] - N[1] * r * 0.6, v[2] - 0.5, r * 0.5], [v[0] + N[0] * (r + h) - tx * h * 0.7, v[1] - N[1] * (r + h) + tz * h * 0.7, v[2] - 0.5, 0.5]], { m: 'bone', dark: (dark || 0) + 0.3 }); } else B.chain([[v[0], v[1] - r * 0.4, v[2] + r + 0.6, r * 0.45], [v[0], v[1] - r * 0.4 - h * 0.7, v[2] + r + 0.6, 0.5]], { m: 'bone', dark: (dark || 0) - 0.5 }); }
                d += (side ? 1 : 1.25) * (r * 1.9 + 0.7) * (side ? 1 : 1); } return Q; };
        const flame = (B, x, y, z, r, k, o) => { for (let i = 0; i < 5; i++) { const a = p + i * 1.257 + k, rr = r * (0.55 + 0.12 * sin(p * 2 + i * 2)); B.chain([[x + cos(a) * r * 0.3, y + sin(a) * r * 0.25, z + i * 0.1, rr], [x + cos(a) * r * 0.5 - (side ? 1.5 : 0), y - r * 0.9 - 1.5 * sin(p + i), z + i * 0.1, 0.8]], { m: 'soul', fn: (e) => 1.4 + e.nz * 3.2 + pulse * 0.6 }); } B.chain([[x, y, z + 3, r * 0.5], [x, y - 1, z + 3, r * 0.42]], { m: 'soul', fn: (e) => 5 + e.nz * 2 }); };
        const heart = (B) => { const c = V(-4, 0, -4); flame(B, c[0], c[1], c[2] - 1, 6.4 * D.so, 0); };
        const ribs = (B, sd, far) => { for (let i = 0; i < 6; i++) { const f0 = 9 - i * 4.4, gg = sin((i + 1.1) / 7 * PI), len = 11 + gg * 7; ch(B, [[f0, sd * 1.5, 5, 1.5 * th], [f0 - 3 - gg * 2, sd * (6 + gg * 2.6), 5 - len * 0.4, 1.45 * th], [f0 - 2, sd * (5 + gg * 2), 5 - len * 0.82, 1.3 * th], [f0 + 3, sd * 1.4, 4 - len, 0.95 * th]], { m: 'bone', dark: dk(far), step: 0.5 }); } };
        // asa fechada: cotovelo para trás, punho em cima do ombro e os dedos deitados até a cauda
        const foldG = (sd) => { if (!side) { const RR = D.R, v = (t) => V(t[0], t[1], t[2]).slice(0, 2), w2 = v([-6, sd * 12, 6 + RR * 0.2 + lag(0.4) * 0.8]); return { S: v([-2, sd * 4, 6]), E: v([-4, sd * 13, 5]), W: w2, T: [0.72, 0.76, 0.72, 0.6].map((l, i) => { const an = 0.72 - i * 0.22 + lag(1) * 0.03, L = RR * l; return [w2[0] + sd * sin(an) * L, w2[1] + cos(an) * L]; }), H: v([-15, sd * 4, 3]) }; } const a = lag(1) * 0.04, RR = D.R, v = (t) => V(t[0], t[1], t[2]).slice(0, 2), W3 = [-8, sd * (side ? 8 : 13), 5 + RR * 0.23 + lag(0.4) * 0.8]; return { S: v([-2, sd * 4, 6]), E: v([-2 - RR * 0.25, sd * 8, 6 + RR * 0.06]), W: v(W3), T: [0.76, 0.86, 0.84, 0.68].map((l, i) => { const an = (side ? 0.02 : 0.42) + i * (side ? 0.13 : 0.17) + a, L = RR * l * 0.95; return v([W3[0] - cos(an) * L, W3[1] - sd * (side ? i : i * 2.6 - 8), W3[2] - sin(an) * L]); }), H: v([-17, sd * 4, 4]) }; };
        const fl = K.flap(u, R(27, 42), R(24, 18)), wing = (B, sd, far, z) => { const s = V(-2, sd * 4, 6), hp = V(-20, sd * 3, 4), w = F.mixW(K.wing3(Object.assign({ view, side: sd, R: D.R, x: s[0], y: s[1], sweep: side ? 0 : front ? R(20, 28) : R(42, 46), H: hp.slice(0, 2) }, fl)), P0.WG > 0 ? foldG(sd) : null, P0.WG); B.wing(Object.assign(w, { z, m: 'mem', b: 'bone', dark: dk(far), r: 1.3 + D.R * 0.012, claw: 1.6 + st * 1.1, cm: 'bone', cd: side ? [0.6, -0.8] : [sd * 0.3, -1], sag: 0.3, torn: D.torn, bow: side ? 0.08 : 0.08 * sd }));
            if (st === 3) w.T.forEach((t, i) => { const q = (u + i * 0.23) % 1; B.dot(t[0] - q * 3 * g, t[1] - q * 7 * g, sr[6 - Math.floor(q * 3)], true); }); };
        const leg = (B, f, h, sd, far, fore) => { const w = lag(fore ? 1.2 : 0.6) * 1.4, o = { m: 'bone', dark: dk(far) }, a = [f, sd * 4, h], ph = gt === 'run' ? (fore ? 0 : 0.46) + (sd < 0 ? 0.09 : 0) : (fore ? 0 : 0.75) + (sd < 0 ? 0.5 : 0), s1 = F.foot(P0, ph, 14, 5), gf = f + (fore ? 1 : -1) + s1[0], fh = gh(gf, 1.3 + s1[1]), ta = (fore ? 1.35 : 1) + s1[2] * 0.6, af = gf - 6.5 * LG * cos(ta), ah = fh + 6.5 * LG * sin(ta), q = K.ik(f, -h, af, -ah, 11 * LG, 11 * LG, fore ? 1 : -1);
            const b = F.mixP([f + R(fore ? 6 : 5, -6), sd * 6, h + R(-9, -6)], [q[0], sd * 6, -q[1]], G), c = F.mixP([f + R((fore ? 3 : -3) + w * 0.4, -17), sd * 6, h + R(-17, -7) + w * 0.5 * r0], [q[2], sd * 6, -q[3]], G), e = F.mixP([f + R((fore ? 7 : 1) + w * 0.6, -24), sd * 6, h + R(-22, -8) + w * r0], [q[2] + gf - af, sd * 6, -q[3] + fh - ah], G), sg = (x, y, r) => { const m = (t) => [0, 1, 2].map((i) => lerp(x[i], y[i], t)); ch(B, [x.concat(r * 1.6), m(0.25).concat(r), m(0.75).concat(r), y.concat(r * 1.5)], o); };
            sg(a, b, 1.6 * th); sg(b, c, 1.35 * th); sg(c, e, 1.1 * th); const t = V(e[0], e[1], e[2]); [-0.55, 0.1, 0.75].forEach((d) => { const q = side ? lerp(R(0.8, 2.4) + d, 0.1 + d * 0.35 + s1[2] * 0.7, G) : PI / 2 + d * 0.9, z = t[2] + 1; B.chain([[t[0], t[1], z, 1.2], [t[0] + cos(q) * 4.4, t[1] + sin(q) * 4.4 * (side ? 1 : 1 - 0.5 * G), z, 1], [t[0] + cos(q + (side ? 0.5 * (1 - G) : 0)) * 7.4, t[1] + sin(q + (side ? 0.5 * (1 - G) : 0)) * 7.4 * (side ? 1 : 1 - 0.5 * G), z, 0.5]], o); }); };
        const blade = (B, Q) => { const t = Q[0], s = Q[1], a = side ? Math.atan2(t[1] - s[1], t[0] - s[0]) : front ? -PI / 2 : PI / 2, G = B.local(t[0], t[1], a, 0.5 + st * 0.15, t[2] + 1); G.poly([[-2, -1], [2, -4.4], [14, -2], [5, 0.4]], 'bone', 5.4); G.poly([[-2, 1], [5, 0.4], [11, 4], [2, 3.6]], 'bone', 3); };
        const sp = V(9, 0, 8.6), saddle = (B) => { if (sad) F.saddle(B, view, sp, D.k); }, joinN = (N) => N.concat([[hd3[0] - 1, hd3[1], hd3[2], 2.4]]);
        if (side) { wing(A, -1, true, -24); ribs(A, -1, true); leg(A, -15, 0, -1, true); leg(A, 10, 0, -1, true, true); heart(A); const Q = verts(A, spine.concat(joinN(neck))); blade(A, Q); ribs(A, 1); leg(A, -15, 0, 1); leg(A, 10, 0, 1, false, true); skull(A); saddle(A); wing(Z, 1, false, 20); }
        else if (front) { const Q = verts(A, spine.slice(0, 5), 1.2); blade(A, Q); wing(A, -1, false, -14); wing(A, 1, false, -14); leg(A, -15, 0, -1); leg(A, -15, 0, 1); heart(A); ribs(A, -1); ribs(A, 1); verts(A, spine.slice(4)); saddle(A); leg(Z, 10, 0, -1, false, true); leg(Z, 10, 0, 1, false, true); verts(Z, joinN(neck)); skull(Z); }
        else { verts(A, joinN(neck)); skull(A); leg(A, 10, 0, -1, false, true); leg(A, 10, 0, 1, false, true); heart(A); ribs(A, -1); ribs(A, 1); leg(A, -15, 0, -1); leg(A, -15, 0, 1); const Q = verts(A, spine); blade(A, Q); saddle(A); wing(Z, -1, false, 4); wing(Z, 1, false, 4); }
        function skull(B) { const p = onG ? gw : TAU * u;
            const k = D.hk / D.k, baby = st === 0, sn = D.sn, hn = D.hn, glow = (e, L) => L.forEach((d) => B.dot(e[0] + d[0] * g, e[1] + d[1] * g, d[2]));
            if (side) {
                const an = lerp(0.18, 0.03, nr), X = (P) => P.map((q) => [q[0] > 9 ? 9 + (q[0] - 9) * sn : q[0], q[1] * (baby && q[0] < 9 ? 1.12 : 1)]), H = B.local(hd[0], hd[1], an, k, hd[2] + 4), J = B.local(H.T([2, 4])[0], H.T([2, 4])[1], an + 0.14 + 0.08 * sin(p), k, hd[2] + 3), horn = (P, z, d) => H.chain(P.map((q) => [P[0][0] + (q[0] - P[0][0]) * hn, P[0][1] + (q[1] - P[0][1]) * hn, q[2] * (0.6 + hn * 0.4)]), { m: 'horn', ring: st > 1 ? 3 : 0, dark: d || 0 }, z);
                horn([[4, -7, 2.4], [-4, -13, 2.2], [-14, -13, 1.6], [-22, -6, 0.6]], -8, 1.5);
                J.poly(X([[-4, -2], [3, 1.4], [14, 0.8], [23, -1], [24.4, 0.6], [21, 3], [12, 4], [2, 5], [-5, 2]]), 'bone', 4.2, 0.4); J.poly(X([[2, 3.6], [12, 2.8], [23, 0.8], [21, 3], [12, 4], [2, 5]]), 'bone', 3, 0.5); (st ? [21.6, 16, 11] : [21]).forEach((x, i) => { const q = X([[x, 0]])[0][0]; J.poly([[q - 1.1, 0.4], [q + 1.1, 0.4], [q + 0.4, -2.4 - (i ? 0 : 1)]], 'teeth', 4, 0.2); });
                if (st > 1) { const m = H.T([6, 4]); flame(B, m[0] + 3, m[1] + 1, hd[2] - 3, 2.4 * (st - 1) * 0.8, 1); }
                H.poly(X([[-6, -3], [-2, -8.6], [6, -9.6], [13, -7.4], [18, -4.6], [25, -4.4], [30, -1.6], [30, 2], [26, 3], [18, 2.6], [12, 3.4], [8, 6], [3, 5], [1, 8], [-4, 6.4]]), 'bone', 4.6, 1); H.poly(X([[-5, -4], [-2, -8.6], [6, -9.6], [13, -7.4], [18, -4.6], [25, -4.4], [30, -1.6], [22, -2], [14, -3.8], [4, -6]]), 'bone', 6.2, 1.1); H.poly(X([[12, 1.6], [20, 1], [30, 0.6], [30, 2], [26, 3], [18, 2.6], [12, 3.4]]), 'bone', 3.2, 1.2);
                H.poly(baby ? [[2.6, -5.8], [9, -6], [11.4, -2.4], [9, 1], [4, 0.6], [2, -2]] : [[3.6, -5.6], [12, -4], [13, -0.4], [8, 1.2], [4, -0.8]], 'void', 0, 1.4); H.poly(X([[23, -2.6], [27.4, -1.8], [25.4, 0]]), 'void', 0, 1.4); if (!baby) { H.poly([[-3, -1], [1.6, -1.4], [2.6, 2.4], [-1.6, 3.6]], 'void', 1, 1.4); H.poly([[2, -9.4], [9, -9], [15, -4.8], [13, -3.4], [8, -6], [2, -6.8]], 'bone', 6.8, 1.5); }
                const e = H.T(baby ? [6.6, -2.4] : [8.8, -1.8]); glow(e, [[-1, 0, sr[6]], [0, 0, '#ffffff'], [1, 0, sr[7]], [0, -1, sr[6]], [0, 1, sr[5]], [1, 1, sr[4]]]); for (let i = 0; i < 1 + st; i++) { const f = (u + i * 0.27) % 1; B.dot(e[0] - (1 + f * 8) * g, e[1] - (1 + f * 5 + sin(f * 6) * 1.5) * g, sr[6 - Math.floor(f * 4)]); }
                (st > 1 ? [28, 23, 18] : [27]).forEach((x, i) => { const q = X([[x, 0]])[0][0]; H.poly([[q - 1.2, 1.8], [q + 1.2, 1.8], [q - 0.2, 4.4 + (i ? 0 : 1.6)]], 'teeth', 5, 1.6); });
                horn([[0, -6, 3], [-9, -12, 2.7], [-19, -12, 2], [-28, -4, 0.7]], 4); if (st > 0) horn([[-2, 0, 2], [-10, 2, 1.6], [-17, 7, 0.6]], 4); if (st > 2) horn([[-1, 5, 1.6], [-7, 9, 1.2], [-10, 14, 0.5]], 4); return;
            }
            const H = B.local(hd[0], hd[1], 0, k * 1.12, hd[2] + 6), y1 = 6 + 8 * sn, M2 = (P) => [P, P.map((q) => [-q[0]].concat(q.slice(1)))], horn = (P, z) => M2(P).forEach((Q) => H.chain(Q.map((q) => [Q[0][0] + (q[0] - Q[0][0]) * hn, Q[0][1] + (q[1] - Q[0][1]) * hn, q[2] * (0.6 + hn * 0.4)]), { m: 'horn', ring: st > 1 ? 3 : 0 }, z));
            horn([[4.6, -6, 2.8], [12, -12, 2.5], [17, -7, 1.8], [18, 2, 0.6]], front ? -2 : 3); if (st > 0) horn([[6, 1, 1.9], [12, 3, 1.5], [15, 9, 0.5]], -2.5);
            if (front) {
                H.poly([[-6.8, -4], [-4.4, -8.6], [4.4, -8.6], [6.8, -4], [7, 1], [4.6, 4], [3.6, 7], [3.8, y1 - 2], [2.4, y1], [-2.4, y1], [-3.8, y1 - 2], [-3.6, 7], [-4.6, 4], [-7, 1]], 'bone', 4.6, 1); H.poly([[-3.4, -8.6], [3.4, -8.6], [2, -1], [2.4, y1 - 3], [-2.4, y1 - 3], [-2, -1]], 'bone', 6.2, 1.1); H.poly([[-3, y1 - 1], [3, y1 - 1], [2, y1 + 1.6], [-2, y1 + 1.6]], 'bone', 2.6, 0.9);
                [-1, 1].forEach((s) => { H.poly(baby ? [[s * 1.8, -4], [s * 5.6, -4.6], [s * 6.4, -1], [s * 4.6, 1.6], [s * 2, 0.4]] : [[s * 2, -2.6], [s * 6.4, -4.4], [s * 6.2, 0], [s * 3, 1]], 'void', 0, 1.35); const e = H.T([s * 4.4, -1.4]); glow(e, [[0, 0, '#ffffff'], [-s, 0, sr[6]], [0, 1, sr[5]], [0, -1, sr[5]]]); const n = H.T([s * 1.4, y1 - 3.4]); B.dot(n[0], n[1], '#120a18'); H.poly([[s * 2.6 - 0.9, y1 - 1], [s * 2.6 + 0.9, y1 - 1], [s * 2.6, y1 + 2.4]], 'teeth', 5, 1.5); });
            } else { H.poly([[-6.8, -4], [-4.4, -8.6], [4.4, -8.6], [6.8, -4], [6.6, 1], [4, 5], [-4, 5], [-6.6, 1]], 'bone', 4.4, 1); H.poly([[-3.6, -8.6], [3.6, -8.6], [4.6, -3], [-4.6, -3]], 'bone', 6, 1.1); H.poly([[-2, 1], [2, 1], [1.4, 4], [-1.4, 4]], 'void', 1, 1.2); }
        }
        const M = F.base(D.c, { main: D.b, bone: D.b, horn: D.hc, mem: D.m, x: Object.assign(F.SAD('#2c2440', '#b48af0', '#5a4660'), { marrow: ramp(mix('#6a5f58', D.c, 0.3)), void: ['#120a18', '#1e1226'], soul: Object.assign([sr[2], sr[3], sr[4], sr[4], sr[5], sr[6], sr[7], '#ffffff'], { flat: true }) }) });
        return { back: A.finish(M), front: Z.finish(M), seat: { x: Math.round(sp[0] * D.k) * 2, y: Math.round(sp[1] * D.k) * 2 } };
    }
    F.mespectral = { name: 'Espectral', ST, W, H, OX, OY, draw };
})(typeof window !== "undefined" ? window : globalThis);
/* ============================================================
   Uso no jogo
     PX.DragonAir.step(S, { mv, run, act, can, air }) : quem está no chão, decolando, voando ou pousando (regras e tempos logo abaixo)
     PX.DragonForm.frame(tipo, { mode, f: voltas, r, a, c1: cor das escamas }) -> { cv, fx, fy, air, mouth }        (forma de dragão: só de lado; mouth = [x, y] do meio da boca a partir dos pés, só no Ancião)
     PX.DragonMount.mount(ctx, id, x, y, { view, flip, stage, t, lift, sky: S }, cavaleiro) -> assento       (montarias míticas: três vistas, 4 fases)
     PX.DragonMount.portrait(id, tamanho, fase)
   Os seis modelos ficam aqui mesmo os que o jogo ainda não usa (Serpe a pé, Titã, Cristalino): não apagar.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, U = 2, TAU = Math.PI * 2, rnd = Math.round, sin = Math.sin, NF = { idle: 8, walk: 12, run: 18, atk: 10, gal: 12, jump: 18, land: 20, air: 16, airatk: 16 }, NM = 16, mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ez = (t) => t * t * (3 - 2 * t);

    /* ---------- voo dos dragões: anda no chão; correndo dá uma corridinha, pula, abre as asas e sobe; no ar continua voando até ficar um bom tempo parado, e aí pousa ----------
       Tempos em milésimos de segundo; ALT = altura extra do voo em pixels do mundo. Para mudar quanto tempo ele espera parado antes de pousar, é só o LAND_AFTER. */
    const AIR = { LAND_AFTER: 30000, RUNUP: 620, JUMP: 760, LAND: 1050, ALT: 20 };
    /* S: { ph: 'ground' | 'jump' | 'air' | 'land', k: 0..1 do pulo ou pouso, alt: altura agora, r: 0 parado no ar .. 1 rápido, wp: batidas, up: está no ar? }
       o: { mv: andando, run: correndo, act: atacando (conta como movimento), can: pode pousar aqui, flap: [parado, voando, rápido] batidas por segundo, air: 0/1 quando quem manda é o outro jogador (pela rede) } */
    function airStep(S, o) {
        const now = o.now == null ? performance.now() : o.now, dt = S.t ? clamp(now - S.t, 0, 100) : 0, fl = o.flap || [0.7, 0.95, 1.3], far = o.air != null; S.t = now;
        if (!S.ph) { S.ph = far && o.air ? 'air' : 'ground'; S.k = 0; S.r = 0.4; S.wp = 0; S.still = now; S.ru = 0; }   // quem já estava voando quando apareceu na tela continua voando
        if (o.mv || o.act) S.still = now;
        const want = o.mv ? (o.run ? 1 : 0.4) : 0;
        if (S.ph === 'ground') { S.ru = o.mv && o.run ? S.ru + dt : 0; if (far ? o.air : S.ru >= AIR.RUNUP) { S.ph = 'jump'; S.k = 0; S.ru = 0; S.ev = 'jump'; } }
        else if (S.ph === 'jump') { S.k += dt / AIR.JUMP; if (S.k >= 1) { S.ph = 'air'; S.k = 0; S.wp = 0; S.r = 1; S.still = now; } }
        else if (S.ph === 'air') { const w0 = Math.floor(S.wp); S.r += clamp(want - S.r, -dt / 420, dt / 420); S.wp += dt / 1000 * (S.r < 0.4 ? fl[0] + (fl[1] - fl[0]) * S.r / 0.4 : fl[1] + (fl[2] - fl[1]) * (S.r - 0.4) / 0.6);
            const rest = far ? !o.air : now - S.still >= AIR.LAND_AFTER && o.can !== false; if (rest && (S.r <= 0.05 || far) && Math.floor(S.wp) > w0) { S.ph = 'land'; S.k = 0; S.r = 0; S.ev = 'land'; } }   // espera a asa chegar no alto para o pouso começar sem tranco
        else { S.k += dt / AIR.LAND; if (S.k >= 0.5 && !S.td) { S.td = 1; S.ev = 'touch'; } if (S.k >= 1) { S.ph = 'ground'; S.k = 0; S.ru = 0; S.td = 0; } }
        const k = S.k; S.alt = AIR.ALT * (S.ph === 'air' ? 1 : S.ph === 'jump' ? ez(clamp((k - 0.26) / 0.6, 0, 1)) : S.ph === 'land' ? 1 - ez(clamp(k / 0.5, 0, 1)) : 0); S.up = S.ph === 'air' || (S.ph === 'jump' && k > 0.24) || (S.ph === 'land' && k < 0.5); S.net = S.ph === 'jump' || S.ph === 'air' ? 1 : 0; return S;
    }
    /* qual desenho usar agora. d: voltas da passada no chão; t: segundos */
    const R5 = (r) => rnd(r * 5) / 5;
    function skyMode(S, o) { return S.ph === 'air' ? { mode: 'air', f: S.wp, r: R5(S.r) } : S.ph !== 'ground' ? { mode: S.ph, f: S.k, r: 0 } : o.mv ? { mode: o.run ? 'run' : 'walk', f: o.d, r: 0 } : { mode: 'idle', f: (o.t || 0) * 0.4, r: 0 }; }
    const shot = (q, n) => (q.mode === 'jump' || q.mode === 'land' ? clamp(Math.floor(q.f * n), 0, n - 1) : mod(Math.floor(q.f * n), n)), at = (q, i, n) => (q.mode === 'jump' || q.mode === 'land' ? i / (n - 1) : i / n);
    PX.DragonAir = { AIR, step: airStep, mode: skyMode, reset: (S) => { for (const k of Object.keys(S)) delete S[k]; return S; } };

    PX.DragonForm = { LIST: ['anciao', 'serpe', 'celestial', 'tita', 'cristal', 'espectral'], N: NF, name: (k) => PX.DF[k].name, frame(k, s) { const D = PX.DF[k], n = NF[s.mode], i = shot(s, n), r = s.r || 0, a = rnd((s.a || 0) * 3) / 3; return PX.cached('dform|' + [k, s.mode, i, r, a, s.c1].join('|'), () => { const im = D.draw(s.c1, { mode: s.mode, f: at(s, i, n), r, a }); return { cv: im.canvas(), fx: D.ox, fy: D.oy, air: D.air || 0, mouth: im.mouth || null }; }); } };

    const ID = { serpe: 'mserpe', celestial: 'mcelestial', espectral: 'mespectral' }, SHW = [17, 20, 23, 26];
    const GLOW = { serpe: ['#8af0b8', '#e0b85a'], celestial: ['#ffe9a0', '#a8e4f6'], espectral: ['#d8a8ff', '#9a4ad0'] };
    function crop(B, D) {   // guarda só a área usada
        if (!B) return null; let x0 = B.w, y0 = B.h, x1 = -1, y1 = -1; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.p[y * B.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return null; const C = new PX.Buf(x1 - x0 + 1, y1 - y0 + 1); for (let y = 0; y < C.h; y++) for (let x = 0; x < C.w; x++) C.p[y * C.w + x] = B.p[(y + y0) * B.w + x + x0]; return { cv: C.canvas(), x: x0 - D.OX, y: y0 - D.OY };
    }
    const NG = { gidle: 8, gwalk: 12, grun: 12, jump: 18, land: 20, air: NM };
    function frame(id, view, q, st, sad) { const n = NG[q.mode], i = shot(q, n), rr = q.r || 0; return PX.cached('dmnt|' + [id, view, q.mode, i, rr, st, sad ? 1 : 0].join('|'), () => { const D = PX.DF[ID[id]], r = D.draw(view, { mode: q.mode, f: at(q, i, n), r: rr }, st, sad); return { back: crop(r.back, D), front: crop(r.front, D), seat: r.seat }; }); }
    function mount(ctx, id, x, y, o, rider) {
        o = o || {}; const v = o.view === 'front' || o.view === 'back' ? o.view : 'side', st = Math.max(0, Math.min(3, o.stage | 0)), S = o.sky || { ph: 'air', wp: o.wp == null ? (o.t || 0) * 0.8 : o.wp, r: o.mv > 0.3 ? (o.run ? 1 : 0.4) : 0, alt: 0 }, q = skyMode(S, { mv: o.mv > 0.3, run: o.run, d: S.d || 0, t: o.t }), sc = o.scale || 1, fl = v === 'side' && o.flip < 0 ? -1 : 1;
        if (S.ph === 'ground') q.mode = 'g' + q.mode; const r = frame(id, v, q, st, true), X = rnd(x), Y = rnd(y), up = (o.lift || 0) + rnd((S.alt || 0) / U) * U, w = SHW[st] * (v === 'side' ? 1 : 0.62) * sc * (S.ph === 'ground' ? 1.12 : 1 - 0.14 * (S.alt || 0) / AIR.ALT);
        ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.beginPath(); ctx.ellipse(X, Y + 1, w, Math.max(3, w * 0.26), 0, 0, TAU); ctx.fill();
        const blit = (q) => { if (!q) return; const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(X, Y - up); if (fl < 0) ctx.scale(-1, 1); ctx.drawImage(q.cv, q.x * U * sc, q.y * U * sc, q.cv.width * U * sc, q.cv.height * U * sc); ctx.restore(); ctx.imageSmoothingEnabled = pre; };
        blit(r.back); const seat = { x: X + r.seat.x * fl * sc, y: Y - up + r.seat.y * sc }; if (rider) rider(seat); blit(r.front);
        if (st >= 2) { const c = GLOW[id], n = st >= 3 ? 8 : 4; for (let i = 0; i < n; i++) { const q = mod((o.t || 0) * 0.4 + i / n, 1), a = i * 2.4; if (q > 0.82) continue; ctx.fillStyle = c[i & 1]; ctx.fillRect(rnd((X + sin(a + q * 3) * w * (0.8 + q * 0.5)) / U) * U, rnd((Y - up - 14 - q * 76) / U) * U, U, U); } }   // brilhos das fases finais (opacos)
        return seat;
    }
    function portrait(id, S, st) {
        return PX.cached('dmntp|' + [id, S, st | 0].join('|'), () => {
            const r = frame(id, 'side', { mode: 'air', f: 1.01 / NM, r: 0 }, Math.max(0, Math.min(3, st | 0)), false), ps = [r.back, r.front].filter(Boolean), x0 = Math.min(...ps.map((v) => v.x)), y0 = Math.min(...ps.map((v) => v.y)), w = Math.max(...ps.map((v) => v.x + v.cv.width)) - x0, h = Math.max(...ps.map((v) => v.y + v.cv.height)) - y0, q = document.createElement('canvas'); q.width = w; q.height = h; ps.forEach((v) => q.getContext('2d').drawImage(v.cv, v.x - x0, v.y - y0));
            const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / Math.max(w, h), z = k >= 1 ? Math.floor(k * 2) / 2 : k; g.imageSmoothingEnabled = z < 1; g.drawImage(q, rnd((S - w * z) / 2), rnd((S - h * z) / 2), w * z, h * z); return c;
        });
    }
    PX.DragonMount = { has: (id) => Object.prototype.hasOwnProperty.call(ID, id), IDS: Object.keys(ID), N: NM, STEP: { serpe: [52, 128], celestial: [46, 112], espectral: [50, 122] }, mount, portrait, frame };   // STEP: pixels do mundo por volta da passada, andando e correndo (na fase adulta)
})(typeof window !== 'undefined' ? window : globalThis);
