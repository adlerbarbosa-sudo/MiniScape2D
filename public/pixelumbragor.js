/* ============================================================
   MiniScape 2D - UMBRAGOR, O QUE DORME EMBAIXO (desenho do chefe)
   Dragão em pé nas duas pernas: peito estufado, asa enorme, cauda comprida e chifres para trás. As mãos são de verdade
   (palma, polegar e três dedos): soltas ficam de lado, com as garras recolhidas, e só abrem no golpe. Nos punhos, os grilhões de Solaris.
   O motor é uma cópia do de dragonforms.js: correntes de esferas e placas num espaço com profundidade. Fica separado para o chefe
   não depender das formas do jogador.
   Coordenadas em pixels da arte (1 px = 2 unidades do mundo): x para a frente (direita), y para baixo com 0 no chão, z para quem olha.
   PX.Umbragor.frame(pose, 0..1, raiva) -> { cv, fx, fy, mx, my }. Poses: idle, walk, claw, slam, breath, flap.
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
    function Scene(w, h, ox, oy, k) {
        const n = w * h; this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.k = k || 1;
        this.z = new Float32Array(n).fill(-1e9); this.t = new Float32Array(n); this.m = new Array(n).fill(null); this.p = new Int16Array(n); this.fx = new Float32Array(n);
        this.pid = 0; this.dots = [];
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
    let TH = null, TK = null, TL = null;   // rascunho da peça que está sendo desenhada
    SP.chain = function (pts, o) { const Z = this.k; return this.chain0(pts.map((p) => [p[0] * Z, p[1] * Z, p[2] * Z, p[3] * Z]), o); };
    SP.chain0 = function (pts, o) {
        const S = smooth(pts, o.step), id = o.id || ++this.pid, dk = o.dark || 0, zb = {}; let len = S[S.length - 1][4];
        // guarda o ponto mais alto por pixel desta peça (em vetores que se reaproveitam) e só depois calcula a luz
        const W = this.w, H = this.h, ox = this.ox, oy = this.oy; if (!TH || TH.length < W * H) { TH = new Float32Array(W * H).fill(-1e9); TK = new Int16Array(W * H); TL = new Int32Array(W * H); } let nt = 0;
        for (let k = 0; k < S.length; k++) { const q = S[k], r = q[3], x0 = Math.max(-ox, flo(q[0] - r)), x1 = Math.min(W - 1 - ox, Math.ceil(q[0] + r)), y0 = Math.max(-oy, flo(q[1] - r)), y1 = Math.min(H - 1 - oy, Math.ceil(q[1] + r)), r2 = r * r, sq = o.sq || 1;
            for (let y = y0; y <= y1; y++) { const dy = y + 0.5 - q[1], ry = r2 - dy * dy; if (ry < 0) continue; for (let x = x0; x <= x1; x++) { const dx = x + 0.5 - q[0], d2 = ry - dx * dx; if (d2 < 0) continue; const h = Math.fround(Math.sqrt(d2) * sq + q[2]), i = (y + oy) * W + x + ox, z = TH[i]; if (h > z) { if (z < -1e8) TL[nt++] = i; TH[i] = h; TK[i] = k; } } } }
        for (let j = 0; j < nt; j++) {
            const i = TL[j], hz = TH[i], q = S[TK[i]], x = i % W - ox, y = flo(i / W) - oy; TH[i] = -1e9; const nx = (x + 0.5 - q[0]) / q[3], ny = (y + 0.5 - q[1]) / q[3], nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), s = q[4], tx = q[5], ty = q[6], v = -nx * ty + ny * tx;   // v: 1 = ventre, -1 = dorso
            let l = nx * LX + ny * LY + nz * LZ, tone = 2.75 + l * 3.5, mat = o.m; tone -= dk;
            if (ny > 0.55 && nz < 0.7) tone += 0.35 * (o.bounce == null ? 1 : o.bounce);   // luz que volta do chão
            if (o.belly && v > (o.bw == null ? 0.42 : o.bw)) { mat = o.belly; tone += 0.9; const pl = o.plate || 4, f = ((s + (v - 0.5) * 2) % pl + pl) % pl; if (f < 1) tone -= 1.7; else if (f < 2) tone += 0.5; }
            else if (o.scale && q[3] > 3.5) {   // escamas: meia-lua escura e um ponto de luz, em fileiras alternadas
                const c = o.scale, hh = c * 0.72, ang = Math.asin(clamp(v, -1, 1)) * q[3] + 100, ro = flo(ang / hh), w = ang / hh - ro, sh = (ro & 1) * c * 0.5, u = ((((s + sh) % c) + c) % c) / c, cv = 0.5 - 0.5 * cos((w - 0.5) * PI) ;   // borda curva de cada escama
                const ed = abs(u - (0.86 - 0.34 * cv * 2)) * c; if (tone > 1.8 && tone < 6.2 && abs(v) < 0.86) { if (ed < 0.62) tone -= 0.9; else if (u < 0.86 - 0.68 * cv && u > 0.5 - 0.68 * cv && w > 0.3 && w < 0.7) tone += 0.35; }
            }
            if (o.ring) { const f = (s % o.ring); if (f < 1) tone -= 1.2; }
            if (o.fn) { const e = o.fn({ s, v, len, nx, ny, nz, tone, x, y, r: q[3] }); if (e != null) { if (typeof e === 'number') tone = e; else { tone = e.tone == null ? tone : e.tone; mat = e.m || mat; } } }
            this.put(x, y, hz, clamp(tone, 0, 7.99), mat, id, 0);
        }
        return S;
    };
    /* placa lisa: polígono com tom fixo ou função (x, y) -> tom. Um pixel entra quando mais da metade está coberta */
    SP.poly = function (P, z, mat, tone, o) { const Z = this.k; return this.poly0(P.map((p) => [p[0] * Z, p[1] * Z]), z * Z, mat, typeof tone === 'function' ? (x, y) => tone(x / Z, y / Z) : tone, o); };
    SP.poly0 = function (P, z, mat, tone, o) {
        o = o || {}; const id = o.id || ++this.pid; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; P.forEach((p) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
        const W = this.w, n = P.length, cov = o.cov || 5, X0 = Math.max(-this.ox, flo(x0)), X1 = Math.min(W - 1 - this.ox, Math.ceil(x1)), Y0 = Math.max(-this.oy, flo(y0)), Y1 = Math.min(this.h - 1 - this.oy, Math.ceil(y1)), N = new Uint8Array(Math.max(0, X1 - X0 + 1)), C = [];
        for (let y = Y0; y <= Y1; y++) {   // cada linha de pixels: 3 linhas finas x 3 pontos; o pixel entra quando tem pontos bastantes dentro
            N.fill(0); for (let k = 0; k < 3; k++) { const v = y + (k + 0.5) / 3; C.length = 0; for (let i = 0, j = n - 1; i < n; j = i++) { const a = P[i], b = P[j]; if ((a[1] > v) !== (b[1] > v)) C.push((b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]); } C.sort((a, b) => a - b); for (let i = 0; i + 1 < C.length; i += 2) { const e = Math.min((X1 - X0 + 1) * 3, Math.ceil((C[i + 1] - X0) * 3 - 0.5)); for (let q = Math.max(0, Math.ceil((C[i] - X0) * 3 - 0.5)); q < e; q++) N[(q / 3) | 0]++; } }
            for (let x = X0; x <= X1; x++) if (N[x - X0] >= cov) { const t = typeof tone === 'function' ? tone(x + 0.5, y + 0.5) : tone; if (t != null) this.put(x, y, z, clamp(t - (o.dark || 0), 0, 7.99), mat, id, 0); }
        }
    };
    SP.dot = function (x, y, c, dx, dy) { this.dots.push([rnd(x * this.k - 0.5) + (dx || 0), rnd(y * this.k - 0.5) + (dy || 0), c]); };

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
            if (R.flat !== true) for (let k = 0; k < 4; k++) { const j = k === 0 ? i - 1 : k === 1 ? i + 1 : k === 2 ? i - W : i + W; if (j < 0 || j >= W * H || !this.m[j] || p[j] === p[i]) continue; const g = z[j] - z[i]; if (g > 2.2) ol = true; else if (g > 0.3 && k !== 3) t -= 0.8; }
            if (R.flat !== true && !ol) { const a = i - W * 2 >= 0 && this.m[i - W * 2] && p[i - W * 2] !== p[i] && z[i - W * 2] - z[i] > 2.2; if (a) t -= 1.1; }   // sombra da peça de cima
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
        while (i < S.length && nx <= to * L) { while (i < S.length && S[i][4] < nx) i++; if (i >= S.length) break; const q = S[i], u = (nx / L - from) / (to - from), hh = (typeof h === 'function' ? h(u, n) : h) * this.k, px = q[6], py = -q[5], bx = q[0] + px * (q[3] - 1.2), by = q[1] + py * (q[3] - 1.2), w = (o.w || 0.42) * hh + 0.8, lean = o.lean == null ? 0.7 : o.lean, tx = q[0] + px * (q[3] + hh) - q[5] * hh * lean, ty = q[1] + py * (q[3] + hh) - q[6] * hh * lean;
            const a = [bx - q[5] * w, by - q[6] * w], b = [bx + q[5] * w, by + q[6] * w], id = ++this.pid; this.poly0([a, b, [tx, ty]], q[2] + (o.dz || 0) - 0.5 + n * 0.01, o.m || 'spine', o.tone || 3.2, { id, dark: o.dark, cov: 4 }); this.poly0([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [tx, ty]], q[2] + (o.dz || 0) - 0.4 + n * 0.01, o.m || 'spine', (o.tone || 3.2) + 2, { id, dark: o.dark, cov: 4 });
            nx += (typeof gap === 'function' ? gap(u) : gap) * this.k; n++; }
    };
    /* peças soltas da cabeça: polígonos em coordenadas próprias, girados e postos no lugar */
    SP.local = function (x, y, ang, k, z) {
        const c = cos(ang) * k, s = sin(ang) * k, me = this, id = ++me.pid, T = (p) => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c];
        return { T, id, z, k, poly: (P, mat, tone, dz, o) => me.poly(P.map(T), z + (dz || 0), mat, tone, Object.assign({ id, cov: 5 }, o)), chain: (P, o, dz) => me.chain(P.map((q) => { const t = T(q); return [t[0], t[1], z + (dz || 0) + (q[3] || 0), q[2] * k]; }), o), dot: (px, py, col) => { const t = T([px, py]); me.dot(t[0], t[1], col); } };
    };

    /* ============ UMBRAGOR ============
       Medidas na escala da arte antiga (Titã, forma de dragão); K aumenta o bicho inteiro sem esticar pixel. */
    const K = 1.24, W = 470, H = 372, OX = 270, OY = 352, TEETH = ['#8a7a70', '#a89888', '#cfc2ac', '#e6dcc6', '#f6f0e0', '#fffaf0', '#ffffff', '#ffffff'];
    const ease = (u) => u * u * (3 - 2 * u);
    /* curva por pontos: [[instante, valor], ...] com entrada e saída suaves */
    const key = (f, P) => { if (f <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (f <= P[i][0]) { const a = P[i - 1], b = P[i]; return lerp(a[1], b[1], ease((f - a[0]) / (b[0] - a[0]))); } return P[P.length - 1][1]; };

    /* batida de asa. t = 0..1: desce em 42% do tempo, com a asa aberta; sobe no resto, dobrada no punho. O braço puxa, o antebraço vem
       atrás e as pontas dos dedos chegam por último, como num pano pesado. A = amplitude, m = altura média do braço (graus) */
    const beat = (t) => { t = ((t % 1) + 1) % 1; const D = 0.42; return cos(t < D ? t / D * PI : PI + (t - D) / (1 - D) * PI); };   // 1 = no alto, -1 = embaixo
    const rise = (t) => { t = ((t % 1) + 1) % 1; const D = 0.42; return t < D ? 0 : sin((t - D) / (1 - D) * PI); };                   // 0 na descida, 1 no meio da subida
    function wingPose(q, S) {   // q: { t, A, m, fold (0 aberta .. 1 recolhida) }
        const s0 = beat(q.t), s1 = beat(q.t - 0.07), s2 = beat(q.t - 0.15), up = rise(q.t - 0.04), fo = clamp((q.fold || 0) + up * 0.55 * q.A, 0, 1), dg = PI / 180;
        const a1 = (q.m + 36 * q.A * s0) * dg, a2 = (q.m + 26 + 38 * q.A * s1 + fo * 26) * dg, L1 = 24 * (q.sz || 1), L2 = lerp(31, 27, fo) * (q.sz || 1), at = (p, a, l) => [p[0] - cos(a) * l, p[1] - sin(a) * l];
        const E = at(S, a1, L1), Wr = at(E, a2, L2), T = [], base = q.m - 38 + 44 * q.A * s1 + fo * 6 - (q.drop || 0), n = 4, sz = q.sz || 1, len = [44 * sz, 58 * sz, 62 * sz, 58 * sz];
        for (let i = 0; i < n; i++) { const lag = beat(q.t - 0.1 - i * 0.035), sp = lerp(27, 17, fo), a = (base - i * sp + (lag - s2) * 16 * q.A) * dg; T.push(at(Wr, a, len[i] * lerp(1, 0.9, fo))); }
        return { S, E, W: Wr, T };
    }

    /* ---------- corpo: de pé, peito estufado, cauda fina e comprida, asa enorme ----------
       hip/ch: quadril e peito parados; rc: raio do peito; pe: peitoral estufado; rw: cintura; neck: pontos do pescoço a partir do peito [dx, dy, raio];
       tail/tr/curl: comprimento, grossura e curva da cauda; sn: focinho; wing: tamanho e descanso da asa; arm/far: onde as mãos descansam (a partir do ombro) */
    const V = { hip: [-7, -43], ch: [2, -75], rc: 16.8, pe: 1.05, rw: 10.4, neck: [[9, -16, 11.4], [14, -27, 8.4]], head: [22, -37], tail: 106, tr: 9, curl: 26, sn: 1.34, wing: 1.66, wm: 60, fold: 0.42, drop: 8, arm: [1, 38], far: [9, 36], aw: 1.02 };
    /* poses. wt/wA/wm/fold: asa · tw: quanto o tronco vira para trás (-) ou para a frente (+) · cr: agacha · step: passo à frente da perna de trás · hand: mão da frente [x, y, giro, abertura] a partir do ombro */
    const path = (f, P) => { let i = 0; while (i < P.length - 2 && f > P[i + 1][0]) i++; const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], t = clamp((f - b[0]) / (c[0] - b[0]), 0, 1), tt = b[5] ? t : ease(t); return [1, 2, 3, 4].map((k) => (b[5] ? cat(a[k], b[k], c[k], d[k], tt) : lerp(b[k], c[k], tt))); };
    const POSE = {
        idle(f) { const b = sin(TAU * f); return { br: b, bob: b * 0.8, wt: 0.02 + 0.03 * b, wA: 0.08, wm: V.wm + b * 2, hx: b * 0.6 }; },
        walk(f) { const p = TAU * f; return { mv: 1, bob: sin(p * 2 + 0.6) * 1.6, tw: 1.5, wt: f, wA: 0.09, wm: V.wm - 3 + sin(p * 2) * 1.5, sw: p, hx: sin(p * 2) * 0.8 }; },
        /* rasgo: recolhe o corpo e a mão para trás, joga o peso para a frente com um passo, a mão atravessa de cima para baixo, passa do alvo e volta */
        claw(f) {
            const [x, y] = V.arm, w = key(f, [[0, 0], [0.36, -1], [0.41, -1], [0.55, 1], [0.68, 1], [1, 0]]);
            return { tw: w < 0 ? w * 7 : w * 13, cr: key(f, [[0, 0], [0.36, 2.5], [0.55, 5], [0.7, 4], [1, 0]]), step: key(f, [[0.36, 0], [0.52, 1], [0.76, 1], [1, 0]]), lead: key(f, [[0, 0], [0.36, -4], [0.55, 9], [0.72, 7], [1, 0]]),
                hand: path(f, [[0, x, y, 1.5, 0], [0.17, x - 3, y - 20, 0.2, 0.5], [0.37, -13, -27, -1.5, 1], [0.42, -13, -28, -1.45, 1, 1], [0.48, 28, -19, -0.35, 1, 1], [0.53, 40, -2, 0.75, 1, 1], [0.59, 31, 26, 1.75, 0.9, 1], [0.7, 14, 36, 2.1, 0.55], [1, x, y, 1.5, 0]]),
                jaw: key(f, [[0.3, 0], [0.46, 1], [0.62, 0.8], [0.85, 0]]), far: key(f, [[0, 0], [0.38, 1], [0.6, -0.6], [1, 0]]), wt: 0.02, wA: 0.08, wm: V.wm + key(f, [[0, 0], [0.38, 10], [0.56, -14], [1, 0]]), fold: V.fold - key(f, [[0, 0], [0.4, 0.28], [0.7, 0.2], [1, 0]]) };
        },
        /* quebra-chão: cresce para trás com as duas mãos no alto e a asa aberta, despenca o tronco inteiro e crava as mãos no chão, segura, levanta */
        slam(f) {
            const [x, y] = V.arm, [u, v] = V.far;
            return { tw: key(f, [[0, 0], [0.34, -11], [0.42, -12], [0.54, 42], [0.76, 40], [1, 0]]), cr: key(f, [[0, 0], [0.16, 3], [0.38, -1.5], [0.54, 13], [0.76, 12], [1, 0]]), lead: key(f, [[0, 0], [0.38, -5], [0.54, 8], [0.78, 7], [1, 0]]), step: key(f, [[0.4, 0], [0.53, 0.8], [0.8, 0.8], [1, 0]]),
                hand: path(f, [[0, x, y, 1.5, 0], [0.17, 17, 12, 0.1, 0.4], [0.36, -13, -35, -1.7, 0.9], [0.43, -17, -34, -2, 1, 1], [0.49, 24, -32, -0.5, 1, 1], [0.545, 29, 29, 0.35, 1, 1], [0.6, 29, 30, 0.02, 1], [0.77, 27, 29, 0.1, 0.9], [1, x, y, 1.5, 0]]),
                hand2: path(f, [[0, u, v, 1.3, 0], [0.17, 24, 8, 0, 0.4], [0.36, 25, -33, -0.95, 0.9], [0.43, 21, -36, -1.15, 1, 1], [0.49, 36, -20, -0.3, 1, 1], [0.545, 34, 23, 0.3, 1, 1], [0.6, 34, 24, -0.05, 1], [0.77, 32, 23, 0.05, 0.9], [1, u, v, 1.3, 0]]),
                low: key(f, [[0.44, 0], [0.54, 1], [0.76, 1], [0.86, 0]]), hd: key(f, [[0, 0], [0.38, -0.7], [0.54, 0.4], [0.78, 0.2], [1, 0]]), jaw: key(f, [[0.12, 0], [0.36, 1], [0.5, 1], [0.62, 0.7], [0.85, 0]]), wt: 0.02, wA: 0.08, wm: V.wm + key(f, [[0, 0], [0.38, 14], [0.55, 9], [0.78, 9], [1, 0]]), fold: V.fold - key(f, [[0, 0], [0.38, 0.4], [0.76, 0.3], [1, 0]]) };
        },
        /* sopro: puxa o ar com o peito enchendo e a cabeça indo para trás, planta o pé e solta, com os braços abertos para trás segurando o tranco */
        breath(f) {
            const [x, y] = V.arm, [u, v] = V.far, on = f > 0.47 && f < 0.88 ? 1 : 0, j = on * (Math.round(f * 12) % 2 ? 0.8 : -0.8);
            return { tw: key(f, [[0, 0], [0.36, -13], [0.42, -13], [0.5, 15], [0.86, 13], [1, 0]]) + j, cr: key(f, [[0, 0], [0.38, 1], [0.5, 6], [0.86, 6], [1, 0]]), lead: key(f, [[0, 0], [0.4, -5], [0.5, 7], [0.86, 6], [1, 0]]), step: key(f, [[0.4, 0], [0.5, 1], [0.88, 1], [1, 0]]), air: key(f, [[0, 0], [0.38, 1], [0.5, 0.75], [0.86, 0], [1, 0]]),
                hand: path(f, [[0, x, y, 1.5, 0], [0.38, 6, 30, 0.9, 0.5], [0.5, -20, 27, 2.1, 1], [0.86, -18, 28, 2, 1], [1, x, y, 1.5, 0]]), hand2: path(f, [[0, u, v, 1.3, 0], [0.38, 17, 25, 0.5, 0.5], [0.5, 12, 32, 1.4, 0.9], [0.86, 12, 32, 1.4, 0.9], [1, u, v, 1.3, 0]]),
                hd: key(f, [[0, 0], [0.38, -1], [0.43, -1], [0.51, 1], [0.86, 0.9], [1, 0]]), jaw: key(f, [[0.4, 0], [0.5, 1.25], [0.85, 1.15], [0.95, 0]]), heat: key(f, [[0, 0], [0.34, 1], [0.86, 1], [1, 0]]), hx: j, wt: 0.02, wA: 0.08, wm: V.wm + key(f, [[0, 0], [0.38, 12], [0.5, -8], [0.86, -6], [1, 0]]), fold: V.fold - key(f, [[0, 0], [0.4, 0.3], [0.86, 0.36], [1, 0]]) };
        },
        flap(f) { const s = beat(f - 0.08); return { flap: 1, tw: 5, cr: 2 + s * 3, jaw: 0.4, wt: f, wA: 1, wm: 42, fold: 0, drop: 0, open: 0.8 }; }
    };
    const N = { idle: 8, walk: 12, claw: 16, slam: 16, breath: 14, flap: 12 };

    /* mão. w = punho, a = direção (0 = para a frente, PI/2 = para baixo), open 0 = solta, de lado, com os dedos juntos e as garras recolhidas; 1 = aberta para rasgar */
    function hand(B, w, a, open, z, dk, k) {
        const T = (d, s) => [w[0] + (cos(a) * d - sin(a) * s) * k, w[1] + (sin(a) * d + cos(a) * s) * k], sk = { m: 'main', dark: dk, step: 0.5 };
        const digit = (d, s, da, l1, l2, r, cl, zz, c1, c2) => {
            const p0 = T(d, s), a1 = a + da, a2 = a1 + c1, a3 = a2 + c2, p1 = [p0[0] + cos(a1) * l1 * k, p0[1] + sin(a1) * l1 * k], p2 = [p1[0] + cos(a2) * l2 * k, p1[1] + sin(a2) * l2 * k], id = ++B.pid; r *= k; cl *= k;
            B.chain([[p0[0], p0[1], zz, r * 1.04], [p1[0], p1[1], zz + 0.3, r], [p2[0], p2[1], zz, r * 0.8]], Object.assign({ id }, sk));
            const q1 = [p2[0] + cos(a3) * cl * 0.45, p2[1] + sin(a3) * cl * 0.45], q2 = [q1[0] + cos(a3 + c2 * 0.8) * cl * 0.55, q1[1] + sin(a3 + c2 * 0.8) * cl * 0.55];
            B.chain([[p2[0], p2[1], zz + 0.2, r * 0.76], [q1[0], q1[1], zz + 0.2, r * 0.52], [q2[0], q2[1], zz + 0.2, 0.4]], { m: 'claw', dark: dk * 0.7 + (1 - open) * 0.5, step: 0.5, fn: (e) => e.s < e.len * 0.3 ? { tone: e.tone - 1.6 } : null });
        };
        /* solta: três dedos quase um atrás do outro, dobrados para trás (para a palma); aberta: em leque, esticados */
        const o = open, L = (r, v) => lerp(r, v, o);
        digit(L(8.4, 8.4), L(-2.6, -4.2), L(0.02, -0.5), L(4.8, 6.4), L(4, 5.2), 2.4, L(5.6, 10.5), z - 3, L(0.3, 0.3), L(0.42, 0.42));   // dedo de trás
        digit(L(9, 9.8), L(0, -0.4), L(0.1, -0.04), L(5.2, 7), L(4.4, 5.6), 2.6, L(6, 11.5), z + 0.8, L(0.34, 0.32), L(0.46, 0.44));        // dedo do meio
        digit(L(8, 8.4), L(2.6, 3.6), L(0.2, 0.46), L(4.8, 6.2), L(4, 5), 2.5, L(5.6, 10.5), z + 4.2, L(0.4, 0.34), L(0.5, 0.46));            // dedo da frente
        digit(L(3, 3.4), L(-3.4, 4.8), L(-0.25, 1.15), L(4.4, 5), L(3.4, 3.8), 2.2, L(3.6, 7.5), z + 5.6, L(0.3, 0.3), L(0.35, 0.4));            // polegar
        B.chain([[w[0], w[1], z + 1, 4.4 * k], [...T(4.4, 0), z + 1.6, L(5.1, 5.8) * k], [...T(8.2, 0), z + 1.2, L(4.7, 5.4) * k]], Object.assign({ scale: 0 }, sk));   // costas da mão
    }
    /* grilhão de Solaris: aro dourado no punho e o que sobrou da corrente */
    function cuff(B, e, w, z, dk, sway, k) {
        const a = Math.atan2(w[1] - e[1], w[0] - e[0]), p = (d) => [w[0] - cos(a) * d, w[1] - sin(a) * d], id = ++B.pid;
        B.chain([[...p(6), z + 0.8, 5.7 * k], [...p(2.2), z + 0.8, 5.3 * k]], { m: 'gold', dark: dk * 0.8, id, fn: (q) => ({ tone: q.tone + (q.s < 1.3 || q.len - q.s < 1.3 ? 1 : -0.7) }) });
        let x = p(5)[0], y = p(5)[1] + 5; for (let i = 0; i < 3; i++) { const dx = sway * (i + 1) * 0.9, r = 2; B.chain([[x + dx - (i % 2 ? 0 : 1), y, z + 1.4 + i * 0.1, i % 2 ? 0.8 : 1.3], [x + dx + (i % 2 ? 0 : 1), y + 2.6, z + 1.4 + i * 0.1, i % 2 ? 0.8 : 1.3]], { m: 'gold', dark: dk * 0.8 + (i % 2 ? 1 : 0) }); y += r * 1.9; }
    }

    /* q: { mode, f: 0..1, rage } */
    function draw(c, q) {
        const B = new Scene(W, H, OX, OY, K), f = q.f, p = TAU * f, P = Object.assign({ br: 0, bob: 0, tw: 0, cr: 0, step: 0, lead: 0, jaw: 0, heat: 0, far: 0, hx: 0, open: 0, air: 0, hd: 0, low: 0, wt: 0, wA: 0.08, wm: V.wm, fold: V.fold, drop: V.drop, sw: null }, POSE[q.mode](f)), mv = !!P.mv, rage = !!q.rage;
        const st = (o) => mv ? step(f + o, 21, 6.5, 0.62) : { x: 0, up: 0, a: 0 }, skin = { m: 'main', scale: 5 };
        /* o tronco gira em volta do quadril: tw em graus de inclinação */
        const hip = [V.hip[0] + P.lead * 0.7, V.hip[1] + P.bob * 0.7 + P.cr], an0 = P.tw * PI / 180, turn = (x, y) => { const dx = x - V.hip[0], dy = y - V.hip[1]; return [hip[0] + dx * cos(an0) - dy * sin(an0), hip[1] + dx * sin(an0) + dy * cos(an0)]; };
        const ch = turn(V.ch[0], V.ch[1]); ch[1] -= P.bob * 0.5;
        const HL = { l: [21.5, 20.5, 14], r: [12, 6.6, 4.2, 4.5], bend: -1, foot: 0.55, toe: 5.4, claw: 4, heel: 5 };
        const leg = (dx, x, o, z, dk, fwd) => { const s = st(o); B.leg([hip[0] + dx, hip[1] + 3, z], { x: x + s.x + (fwd || 0), up: s.up + (fwd ? 5 * sin(clamp(fwd / 17, 0, 1) * PI) : 0), a: s.a }, HL, { m: 'main', dark: dk, scale: dk ? 0 : 5 }); };
        leg(5, mv ? -1 : 9, 0.5, -15, 1.7, P.step * 17);
        /* rabo: sai grosso do quadril, afina logo, encosta perto do chão e sobe na ponta; a onda corre da base para a ponta */
        const Lt = V.tail, TA = [], nT = 9; for (let i = nT; i >= 1; i--) { const u = i / nT, wv = sin((mv || q.mode === 'idle' || P.flap ? p : 0) - u * 4.2) * u * u * (mv ? 9 : 6) + (P.tw - 1.5) * u * -0.6, x = hip[0] - 7 - Lt * u + (u > 0.8 ? (u - 0.8) * 26 : 0), base = lerp(hip[1] + 3, -6.5, Math.min(1, Math.pow(u / 0.46, 0.8))) - (u > 0.5 ? Math.pow((u - 0.5) / 0.5, 1.7) * V.curl : 0); TA.push([x, Math.min(-3 - V.tr * (1 - u) * 0.8, base + wv * (u > 0.3 ? 1 : 0.3)), 0, Math.max(0.9, V.tr * Math.pow(1 - u, 0.72) + 0.9)]); }
        const NK = V.neck.map((n, i) => { const t = turn(V.ch[0] + n[0], V.ch[1] + n[1]), k = P.hd * (0.3 + i * 0.35); return [t[0] + k * 9, t[1] + (P.hd > 0 ? k * 9 : 0), 0, n[2] + P.air]; }), H0 = turn(V.ch[0] + V.head[0], V.ch[1] + V.head[1]), hx = H0[0] + P.hx + P.lead * 0.25 - P.tw * 0.15 + P.hd * 9, hy = H0[1] - P.bob * 0.5 + P.br * 0.8 + Math.max(0, P.tw) * 0.25 + (P.hd > 0 ? P.hd * 10 : -P.hd * 2) - P.low * 9;
        const hot = Math.max(rage ? 0.75 + 0.25 * sin(p) : 0, P.heat), glowFn = (e) => { if (!hot) return null; if (P.heat > 0.15 && e.v > (e.pec ? -0.12 : 0.4) && (e.pec || e.s > e.len * 0.56)) { const q = 5 * K, d = ((e.s + (e.v - 0.5) * 2) % q + q) % q; return { m: 'glow', tone: (d < 1.5 ? 4.2 : 1.6) + P.heat * 2.4 - Math.abs(e.v - 0.72) * 1.8 }; } const pl = 5 * K, g = ((e.s + (e.v - 0.5) * 2) % pl + pl) % pl; if (e.v > 0.42 && g < (rage ? 2.7 : 1.5)) return { m: 'glow', tone: 3 + hot * 3 }; return null; };
        const waist = [lerp(hip[0], ch[0], 0.42) - 1.5, lerp(hip[1], ch[1], 0.42)], opt = Object.assign({ belly: 'belly', bw: 0.42, plate: 5 * K, fn: glowFn }, skin);
        const body = B.chain([...TA, [hip[0] - 4, hip[1], 0, V.tr + 2.6], [hip[0], hip[1] - 3, 0, 12.2], [waist[0], waist[1], 0, V.rw + P.br * 0.2 + P.air * 1.4], [ch[0], ch[1], 0, V.rc + P.br * 0.6 + P.air * 1.5], ...NK, [hx - 6, hy + 2.5, 0, V.neck[V.neck.length - 1][2] * 0.96], [hx - 1, hy + 1, 0, 7]], opt), bid = B.pid;
        /* peitoral: um segundo volume na frente do tronco, com as placas da barriga */
        { const e = V.pe, a = turn(V.ch[0] - 1 + e, V.ch[1] + 21), b = turn(V.ch[0] + 5 + e * 5, V.ch[1] + 1), d = turn(V.ch[0] + V.neck[0][0] * 0.8, V.ch[1] + V.neck[0][1] * 0.8); B.chain([[a[0], a[1], 0, V.rw * 0.82], [b[0], b[1], 1, V.rc * 0.8 + P.br * 0.7 + P.air * 2.6], [d[0], d[1], 0, V.neck[0][2] * 0.9]], Object.assign({}, opt, { id: bid, bw: -0.15, fn: (e) => glowFn(Object.assign({}, e, { pec: 1 })) })); }
        B.spines(body, 0.06, 0.96, 6.4, (u) => 2.6 + 7.2 * sin(Math.pow(u, 1.25) * PI) ** 1.5, { lean: 0.7, w: 0.36 });
        const tp = body[0], ta = Math.atan2(-tp[6], -tp[5]), TL0 = B.local(tp[0] / K, tp[1] / K, ta, 1, 1);
        TL0.poly([[-4, 0], [2, -5.5], [15, -1], [5, 0]], 'spine', 5); TL0.poly([[-4, 0], [5, 0], [15, -1], [2, 5]], 'spine', 3);
        leg(0, mv ? -4 : -10, 0, 10, 0, 0);
        /* braços: pendem ao lado do corpo; no passo balançam ao contrário da perna do mesmo lado */
        const arm = (near, z, dk) => {
            const S0 = turn(V.ch[0] + (near ? -2 : 7), V.ch[1] - 1), aw = V.aw; const A0 = near ? V.arm : V.far; let h = [A0[0], A0[1]], ha = near ? 1.5 : 1.3, open = P.open;
            if (P.sw != null) { const s = -cos(P.sw + (near ? 0 : PI)); h = [h[0] + s * 8.5, h[1] - Math.abs(s) * 2.2 - (s > 0 ? s * 2 : 0)]; ha -= s * 0.28; } else if (!P.hand) { h[1] -= P.br * 0.5; h[0] += P.br * 0.4; }
            if (P.flap) { h = [h[0] + 6, h[1] - 6]; ha = 0.9; }
            if (P.hand) { if (near) { h = [P.hand[0], P.hand[1]]; ha = P.hand[2]; open = P.hand[3]; } else if (P.hand2) { h = [P.hand2[0], P.hand2[1]]; ha = P.hand2[2]; open = P.hand2[3]; } else { h = [h[0] + P.far * 12, h[1] - Math.abs(P.far) * 10]; ha -= P.far * 0.5; open = Math.max(0, P.far) * 0.5; } }
            const w = [S0[0] + h[0], Math.min(S0[1] + h[1], P.low ? -12.5 : -15)], e = ik(S0[0], S0[1], w[0], w[1], 22, 21.5, 1), wr = [e[2], e[3]], o = { m: 'main', dark: dk, scale: dk ? 0 : 5 };
            B.chain([[S0[0], S0[1], near ? V.rc * 0.52 : z - 1.5, 9.6 * aw], [lerp(S0[0], e[0], 0.5), lerp(S0[1], e[1], 0.5), z + 1, 7.2 * aw], [e[0], e[1], z + 1.5, 5.2 * aw]], o); B.chain([[e[0], e[1], z + 1.6, 5.2 * aw], [lerp(e[0], wr[0], 0.36), lerp(e[1], wr[1], 0.36), z + 2, 6.5 * aw], [wr[0], wr[1], z + 2, 4]], Object.assign({}, o, { scale: 0 }));
            const ea = Math.atan2(e[1] - (S0[1] + wr[1]) / 2, e[0] - (S0[0] + wr[0]) / 2); B.chain([[e[0], e[1], z + 1, 2.4], [e[0] + cos(ea) * 5, e[1] + sin(ea) * 5, z + 1, 1.5], [e[0] + cos(ea - 0.2) * 9, e[1] + sin(ea - 0.2) * 9, z + 1, 0.5]], { m: 'spine', dark: dk * 0.7 });
            hand(B, wr, ha, open, z + 2, dk, 0.94 + (aw - 1) * 0.5); cuff(B, e, wr, z + 2, dk, P.sw != null ? cos(P.sw) * 0.8 : P.br * 0.3 - (P.hand && near ? P.tw * 0.12 : 0), Math.max(1, aw * 0.98));
        };
        arm(false, -14, 1.7); arm(true, V.rc + 6, 0);
        /* asas nas costas, na altura do ombro; a de trás bate um nada depois */
        const SH = turn(V.ch[0] - 10, V.ch[1] - 7), wing = (dx, dy, z, dk, lag) => { const o = wingPose({ t: P.wt - lag, A: P.wA, m: P.wm - P.tw, fold: P.fold, drop: P.drop, sz: V.wing }, [SH[0] + dx, SH[1] + dy]); B.wing(Object.assign(o, { H: [hip[0] - 8 + dx, hip[1] - 12], z, m: 'mem', b: 'bone', dark: dk, r: 3.1, claw: 7, cd: [0.7, -0.7], sag: 0.15, bow: 0.1 })); };
        wing(13, -2, -24, 1.7, 0.03); wing(0, 0, -6, 0.2, 0);
        /* cabeça: focinho comprido (sn estica tudo que fica à frente do olho) */
        const an = 0.1 + P.tw * 0.012 + (P.hd < 0 ? P.hd * 0.3 : P.hd * 0.06) - P.low * 0.5, jaw = P.jaw, sn = V.sn, X = (L) => L.map((v) => [v[0] > 9 ? 9 + (v[0] - 9) * sn : v[0], v[1] + (v[0] > 12 ? (v[0] - 12) * 0.05 : 0), ...v.slice(2)]), HD = B.local(hx, hy, an, 1, 6), J = B.local(HD.T([3, 6])[0], HD.T([3, 6])[1], an + jaw * 0.5, 1, 5), hp = (L, m, t, z) => HD.poly(X(L), m, t, z), jp = (L, m, t, z) => J.poly(X(L), m, t, z);
        const hn = (L, z, dk) => HD.chain(L, { m: 'horn', ring: 3.4 * K, dark: dk || 0 }, z);
        const HORN = [[0, -7, 3.6], [-9, -13, 3.3], [-19, -17, 2.6], [-28, -24, 1.6], [-33, -33, 0.5]];
        hn(HORN.map((v) => [v[0] + 5, v[1] + 0.5, v[2] * 0.92]), -10, 1.5);
        if (jaw > 0.05) { jp([[0, -4], [19, -3], [18, 3], [3, 4]], hot ? 'glow' : 'mouth', hot ? 2 + hot * 3 : 2, -0.5); if (P.heat < 0.5) J.chain(X([[4, 1, 1.6], [10, 0, 1.8], [15, -3 * jaw, 1]]), { m: 'tongue' }, 0.2); }
        jp([[-6, -1], [5, 1.4], [14, 0.6], [20, -1.4], [22, 1], [20, 5.2], [12, 7], [3, 7.6], [-5, 5]], 'main', 2.7, 0.4); jp([[0, 5], [10, 4.6], [21, 2], [20, 5.2], [12, 7], [3, 7.6]], 'belly', 3.6, 0.5);
        [[19, -0.6, 5], [15, 0.6, 2.4], [11.6, 1, 2.4], [8.4, 1.3, 2.4]].forEach((t) => { const x = X([[t[0], t[1]]])[0]; J.poly([[x[0] - 1.3, x[1] + 0.6], [x[0] + 1.3, x[1] + 0.6], [x[0] + 0.3, x[1] - t[2]]], 'teeth', 5, 2); });
        for (let i = 0; i < 2; i++) J.poly([[0 + i * 5, 7], [4 + i * 5, 7], [-1 + i * 5, 12]], 'horn', 3.6 + i % 2, 0.3);
        hp([[-7, -3], [-3, -10], [4, -12], [11, -10], [15, -6.4], [20, -6], [24, -3.6], [25, 2], [23, 5], [15, 5], [9, 8], [3, 11], [-5, 9], [-8, 3]], 'main', 3.6, 1);
        hp([[-6, -5], [-3, -10], [4, -12], [11, -10], [15, -6.4], [20, -6], [24, -3.6], [18, -2.4], [12, -3.6], [4, -6.4]], 'main', 5.5, 1.1);
        hp([[10, 2.6], [17, 2], [25, 1.4], [23, 5], [15, 5], [9, 8]], 'main', 2.4, 1.2); hp([[-6, 0], [2, -1], [7, 3], [5, 8], [2, 10.6], [-5, 9]], 'main', 3, 1.2); hp([[-3, 1], [3, 1.4], [5, 5], [0, 7]], 'main', 4.7, 1.3);
        hp([[4, -7], [14, -4], [12, -0.6], [6, -1.6]], 'main', 0.5, 1.4); hp([[1, -11.6], [9, -11.6], [16, -5.8], [14.4, -4], [9, -7], [2, -8]], 'main', 6.4, 1.5);
        const nh = X([[21, -5.6]])[0]; HD.poly([[nh[0] - 4, nh[1] + 1], [nh[0] + 2, nh[1] + 1], [nh[0] - 0.5, nh[1] - 6]], 'horn', 5, 1.2);   // chifre curto no focinho
        const e = HD.T([10, -3.4]), EY = rage ? ['#ffd84a', '#ffffff', '#ffb02a'] : ['#ff9a2a', '#fff6b0', '#ff7a1a']; [[-1, 0, 0], [0, 0, 1], [1, 0, 1], [2, 0, 0], [0, 1, 0], [1, 1, 2], [0, -1, 0]].forEach((d) => B.dot(e[0], e[1], EY[d[2]], d[0], d[1])); if (rage) [[-2, -1], [-3, -2], [-5, -2]].forEach((d) => B.dot(e[0], e[1], '#ff8a2a', d[0], d[1]));
        const nn = HD.T(X([[22, -2]])[0]); [[0, 0], [1, 0], [0, -1]].forEach((d) => B.dot(nn[0], nn[1], '#180a10', d[0], d[1]));
        [[22, 4.4], [18.6, 3], [15.2, 4], [12, 2.8]].forEach((t) => { const x = X([[t[0], 0]])[0][0]; HD.poly([[x - 1.2, 4.6], [x + 1.2, 4.6], [x, 4.6 + t[1] * 0.8]], 'teeth', 5, 1.6); });
        for (let i = 0; i < 3; i++) HD.poly([[-3 + i * 4, -9.6 - (i === 1 ? 1.6 : 0.6)], [1 + i * 4, -10.4], [-5 + i * 4, -15.6 + i]], 'spine', 3.6 + i * 0.8, 0.9);
        hn(HORN, 5); hn([[-3, 3, 2.4], [-11, 4, 2], [-18, 8, 0.6]], 4); hn([[-1, 8, 2], [-7, 13, 1.5], [-10, 18, 0.5]], 4);
        const m = HD.T(X([[24, 6]])[0]);
        return { buf: B.finish({ main: ramp(c), belly: ramp(mix(c, '#f6dfa8', 0.74)), horn: ramp('#5a4a52'), spine: ramp('#5a4a52'), claw: ramp('#d8ccb0'), mem: ramp(mix(c, '#401828', 0.42)), bone: ramp(c), gold: ramp('#d9a436'), glow: Object.assign(['#7a1408', '#b02a0a', '#e2500f', '#ff7a1a', '#ffa22e', '#ffc850', '#ffe890', '#fff8d8'], { flat: true }), teeth: TEETH, mouth: ramp('#8a1f2a'), tongue: ramp('#d85a5a') }), mouth: [m[0] * K, m[1] * K] };
    }
    /* quadro pronto e recortado: { cv, fx, fy (pés), mx, my (boca, a partir dos pés) } */
    function frame(mode, f, rage, c) {
        const n = N[mode], i = ((Math.floor(f * n + 1e-6) % n) + n) % n; c = c || RED;
        return PX.cached('umb|' + mode + '|' + i + '|' + (rage ? 1 : 0) + '|' + c, () => {
            const r = draw(c, { mode, f: i / n, rage }), b = r.buf; let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b.p[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
            const o = new PX.Buf(x1 - x0 + 1, y1 - y0 + 1); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) o.p[y * o.w + x] = b.p[(y + y0) * W + x + x0];
            return { cv: o.canvas(), fx: OX - x0, fy: OY - y0, mx: r.mouth[0], my: r.mouth[1], cut: x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1 };
        });
    }
    const RED = '#c22d28';
    PX.Umbragor = { frame, N, RED };
})(typeof window !== 'undefined' ? window : globalThis);
