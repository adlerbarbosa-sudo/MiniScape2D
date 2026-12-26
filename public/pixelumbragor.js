/* ============================================================
   MiniScape 2D - UMBRAGOR, O QUE DORME EMBAIXO (desenho do chefe)
   Nasceu do Titã das formas de dragão: em pé nas duas pernas, garras enormes, chifres de touro. Aqui ele é maior, tem mãos de verdade
   (palma, polegar e três dedos), batida de asa com peso, grilhões de Solaris nos punhos e as poses da luta.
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
    const K = 1.24, W = 300, H = 262, OX = 150, OY = 250, TEETH = ['#8a7a70', '#a89888', '#cfc2ac', '#e6dcc6', '#f6f0e0', '#fffaf0', '#ffffff', '#ffffff'];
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
        const E = at(S, a1, L1), Wr = at(E, a2, L2), T = [], base = q.m - 38 + 44 * q.A * s1 + fo * 6, n = 4, sz = q.sz || 1, len = [44 * sz, 58 * sz, 62 * sz, 58 * sz];
        for (let i = 0; i < n; i++) { const lag = beat(q.t - 0.1 - i * 0.035), sp = lerp(27, 17, fo), a = (base - i * sp + (lag - s2) * 16 * q.A) * dg; T.push(at(Wr, a, len[i] * lerp(1, 0.9, fo))); }
        return { S, E, W: Wr, T };
    }

    /* poses: cada modo diz onde fica o corpo, os braços e as asas em cada instante */
    const POSE = {
        idle(f) { const b = sin(TAU * f); return { br: b, bob: b * 0.7, wt: 0.02 + 0.03 * b, wA: 0.1, wm: 50 + b * 2.5, fold: 0.42 }; },
        walk(f) { const p = TAU * f; return { mv: 1, bob: sin(p * 2) * 1.5, ln: 2, wt: f * 1, wA: 0.16, wm: 52, fold: 0.42, swing: sin(p) }; },
        claw(f) { const A = key(f, [[0, 0], [0.34, -1], [0.5, 1], [0.72, 1], [1, 0]]); return { A, ln: Math.max(0, A) * 5, claw: A, jaw: key(f, [[0.3, 0], [0.5, 1], [0.75, 0.7], [1, 0]]), wt: 0.02, wA: 0.1, wm: 52 - A * 12, fold: 0.42 - Math.abs(A) * 0.2 }; },
        slam(f) { const A = key(f, [[0, 0], [0.4, -1], [0.54, 1], [0.8, 1], [1, 0]]); return { slam: A, ln: A > 0 ? A * 15 : A * 4, cr: A > 0 ? A * 11 : A * -1.5, jaw: key(f, [[0.1, 0], [0.35, 0.6], [0.54, 1], [0.8, 0.5], [1, 0]]), wt: 0.02, wA: 0.1, wm: A < 0 ? 52 - A * 22 : 52 - A * 30, fold: 0.42 - Math.abs(A) * 0.35 }; },
        breath(f) { const A = key(f, [[0, 0], [0.34, -1], [0.48, 1], [0.86, 1], [1, 0]]), sh = f > 0.48 && f < 0.86 ? sin(f * 90) * 0.5 : 0; return { ln: A > 0 ? A * 9 : A * 5, cr: A > 0 ? A * 4 : 0, hd: A, jaw: A > 0 ? A : 0, heat: key(f, [[0, 0], [0.34, 1], [0.86, 1], [1, 0]]), brace: Math.max(0, A), bob: sh, wt: 0.02, wA: 0.1, wm: 52 + A * 8, fold: 0.42 - Math.abs(A) * 0.3 }; },
        flap(f) { const s = beat(f - 0.08); return { flap: 1, ln: 5, cr: 2 + s * 3, bob: 0, brace: 0.8, jaw: 0.35, wt: f, wA: 1, wm: 42, fold: 0 }; }
    };
    const N = { idle: 8, walk: 12, claw: 10, slam: 12, breath: 12, flap: 12 };

    /* mão: palma larga, polegar separado e três dedos com duas falanges. Cada garra continua a curva do dedo.
       w = punho, a = direção da mão, open = dedos abertos (0..1), curl = quanto fecham */
    function hand(B, w, a, open, curl, z, dk) {
        const T = (d, s) => [w[0] + cos(a) * d - sin(a) * s, w[1] + sin(a) * d + cos(a) * s], sk = { m: 'main', dark: dk, step: 0.5 };
        const digit = (d, s, da, l1, l2, r, cl, zz) => {
            const p0 = T(d, s), a1 = a + da, a2 = a1 + 0.35 + curl * 0.5, a3 = a2 + 0.3 + curl * 0.35, p1 = [p0[0] + cos(a1) * l1, p0[1] + sin(a1) * l1], p2 = [p1[0] + cos(a2) * l2, p1[1] + sin(a2) * l2], id = ++B.pid;
            B.chain([[p0[0], p0[1], zz, r * 1.02], [p1[0], p1[1], zz + 0.3, r], [p2[0], p2[1], zz, r * 0.82]], Object.assign({ id }, sk));
            B.chain([[p1[0], p1[1], zz + 1.1, r * 1.04], [p1[0] + cos(a2) * 0.6, p1[1] + sin(a2) * 0.6, zz + 1.1, r * 0.9]], Object.assign({ id }, sk, { dark: dk - 0.5 }));   // nó do dedo
            const c1 = [p2[0] + cos(a3) * cl * 0.45, p2[1] + sin(a3) * cl * 0.45], c2 = [c1[0] + cos(a3 + 0.45) * cl * 0.55, c1[1] + sin(a3 + 0.45) * cl * 0.55];
            B.chain([[p2[0], p2[1], zz + 0.4, r * 0.8], [c1[0], c1[1], zz + 0.4, r * 0.56], [c2[0], c2[1], zz + 0.4, 0.4]], { m: 'claw', dark: dk * 0.7, step: 0.5, fn: (e) => e.s < e.len * 0.3 ? { tone: e.tone - 1.6 } : null });
        };
        const o = lerp(0.14, 0.46, open);
        digit(3.4, 4.6, 1.2 - curl * 0.25, 5, 3.6, 2.5, 7, z + 6.4);              // polegar, do lado de quem olha
        digit(8.6, -4.2, -o * 1.25, 6.2, 5.2, 2.6, 9.5, z - 2.4);                 // dedo de trás
        digit(10, -0.4, -o * 0.1, 6.8, 5.6, 2.8, 10.5, z + 1.2);                  // dedo do meio
        digit(8.4, 3.6, o * 1.1, 6, 5, 2.6, 9.5, z + 4.8);                        // dedo da frente
        B.chain([[w[0], w[1], z + 0.6, 4.4], [...T(4.4, 0), z + 1, 5.8], [...T(8.4, 0), z + 0.6, 5.4]], Object.assign({ scale: 0 }, sk));   // palma
        return T;
    }
    /* grilhão de Solaris: aro dourado no punho e o que sobrou da corrente */
    function cuff(B, e, w, z, dk, sway) {
        const a = Math.atan2(w[1] - e[1], w[0] - e[0]), p = (d) => [w[0] - cos(a) * d, w[1] - sin(a) * d], id = ++B.pid;
        B.chain([[...p(6), z + 0.8, 5.5], [...p(2.2), z + 0.8, 5.3]], { m: 'gold', dark: dk * 0.8, id, fn: (q) => ({ tone: q.tone + (q.s < 1.3 || q.len - q.s < 1.3 ? 1 : -0.7) }) });
        let x = p(5)[0], y = p(5)[1] + 5; for (let i = 0; i < 3; i++) { const dx = sway * (i + 1) * 0.9, r = 2; B.chain([[x + dx - (i % 2 ? 0 : 1), y, z + 1.4 + i * 0.1, i % 2 ? 0.8 : 1.3], [x + dx + (i % 2 ? 0 : 1), y + 2.6, z + 1.4 + i * 0.1, i % 2 ? 0.8 : 1.3]], { m: 'gold', dark: dk * 0.8 + (i % 2 ? 1 : 0) }); y += r * 1.9; }
    }

    /* q: { mode, f: 0..1, rage } */
    function draw(c, q) {
        const B = new Scene(W, H, OX, OY, K), f = q.f, p = TAU * f, P = Object.assign({ br: 0, bob: 0, ln: 0, cr: 0, A: 0, claw: 0, slam: 0, hd: 0, jaw: 0, heat: 0, brace: 0, swing: 0, wt: 0, wA: 0.1, wm: 52, fold: 0.4 }, POSE[q.mode](f)), mv = !!P.mv, rage = !!q.rage;
        const st = (o) => mv ? step(f + o, 18, 6, 0.62) : { x: 0, up: 0, a: 0 }, skin = { m: 'main', scale: 5 };
        const hip = [-10, -38 + P.bob * 0.7 + P.cr], ch = [8 + P.ln + P.A * 3, -67 - P.bob + P.ln * 0.55 + P.cr * 0.9];
        const HL = { l: [21, 20, 14], r: [11.5, 6.4, 4.2, 4.4], bend: -1, foot: 0.6, toe: 5.4, claw: 4, heel: 5 };
        const leg = (dx, x, o, z, dk) => { const s = st(o); B.leg([hip[0] + dx, hip[1] + 3, z], { x: x + s.x, up: s.up, a: s.a }, HL, { m: 'main', dark: dk, scale: dk ? 0 : 5 }); };
        leg(5, mv ? -2 : 13, 0.5, -15, 1.7);
        const tw = (i) => sin((mv || q.mode === 'idle' || P.flap ? p : 0) - i * 0.9) * i * (mv ? 1.4 : 0.8), hx = 30 + P.ln * 1.35 + P.A * 9 + (P.hd < 0 ? P.hd * 9 : P.hd * 9), hy = -84 - P.bob + P.ln * 0.9 + P.cr + (P.A > 0 ? P.A * 7 : P.A * 3) + (P.hd < 0 ? P.hd * 5 : P.hd * 9) + P.br;
        /* corpo. Com raiva (ou puxando ar) a barriga acende entre as placas */
        const hot = Math.max(rage ? 0.75 + 0.25 * sin(p) : 0, P.heat), glowFn = (e) => { if (!hot) return null; const pl = 5 * K, g = ((e.s + (e.v - 0.5) * 2) % pl + pl) % pl; if (e.v > 0.42 && e.s > e.len * (rage ? 0.12 : 0.42) && (g < (rage ? 2.7 : 1.5) || (P.heat && e.v > 0.55 && e.s > e.len * (1 - 0.5 * hot)))) return { m: 'glow', tone: 3 + hot * 3 - (g < (rage ? 2.7 : 1.5) ? 0 : 1.6) }; return null; };
        const body = B.chain([[-72, -22 + tw(4), 0, 1.2], [-62, -13 + tw(3), 0, 2.8], [-49, -11 + tw(2), 0, 4.6], [-35, -17 + tw(1) + P.cr * 0.4, 0, 7], [-22, -29 + P.cr * 0.8, 0, 10], [hip[0], hip[1] - 2, 0, 12.4], [lerp(hip[0], ch[0], 0.5) - 1, lerp(hip[1], ch[1], 0.52), 0, 12.6 + P.br * 0.4], [ch[0], ch[1], 0, 15.4 + P.br * 0.6 + P.heat * 0.8], [lerp(ch[0], hx, 0.5), lerp(ch[1], hy, 0.62), 0, 10.6], [hx - 4, hy + 1, 0, 8]], Object.assign({ belly: 'belly', bw: 0.42, plate: 5 * K, fn: glowFn }, skin));
        B.spines(body, 0.08, 0.95, 6.2, (u) => 3.6 + 7.4 * sin(u * PI) ** 1.4, { lean: 0.6, w: 0.4 });
        for (let i = 0; i < 4; i++) { const s = body[4 + i * 6], sg = i % 2 ? 1 : -1, x = s[0] / K, y = s[1] / K; B.chain([[x, y, i % 2 ? 2 : -2, 2], [x - 3, y + sg * 6, i % 2 ? 3 : -3, 1.3], [x - 7, y + sg * 9, 2, 0.5]], { m: 'spine' }); }
        leg(0, mv ? -6 : -11, 0, 10, 0);
        /* braços: descansam à frente, balançam no passo, rasgam, batem no chão */
        const arm = (dx, ph, z, dk, near) => {
            const S0 = [ch[0] + dx, ch[1] + 1], s = mv ? sin(p + ph) * 7 : P.br * 0.8, R = near ? [24, 26, 0.62] : [27, 11, 0.12]; let h = [R[0] + s, R[1] - Math.abs(s) * 0.35], ha = R[2] - s * 0.03, open = (near ? 0.45 : 0.7) + (mv ? 0 : 0.15 * P.br), curl = near ? 0.5 : 0.35, bend = 1;
            if (P.brace) { h = [lerp(h[0], near ? 20 : 25, P.brace), lerp(h[1], near ? 28 : 13, P.brace)]; ha = lerp(ha, near ? 1.1 : 0.2, P.brace); open = lerp(open, 1, P.brace); curl = lerp(curl, 0.2, P.brace); }
            if (P.claw && near) { const A = P.claw; h = A < 0 ? [lerp(24, 6, -A), lerp(26, -32, -A)] : [lerp(24, 41, A), lerp(26, 22, A)]; ha = A < 0 ? lerp(R[2], -1.15, -A) : lerp(R[2], 1.0, A); open = 0.5 + Math.abs(A) * 0.5; curl = A < 0 ? 0.35 : 0.65; if (f > 0.34 && f < 0.5) { const u = ease((f - 0.34) / 0.16); h = [lerp(6, 41, u) + sin(u * PI) * 7, lerp(-32, 22, u)]; ha = lerp(-1.15, 1.0, u); } }
            if (P.slam) { const A = P.slam; h = A < 0 ? [lerp(R[0], near ? 3 : 24, -A), lerp(R[1], near ? -40 : -34, -A)] : [lerp(R[0], near ? 33 : 39, A), lerp(R[1], near ? 34 : 31, A)]; ha = A < 0 ? lerp(R[2], -1.0, -A) : lerp(R[2], 0.62, A); open = 0.4 + Math.abs(A) * 0.6; curl = A < 0 ? 0.6 : 0.25; if (f > 0.4 && f < 0.54) { const u = ease((f - 0.4) / 0.14); h = [lerp(near ? 3 : 24, near ? 33 : 39, u) + sin(u * PI) * 14, lerp(near ? -40 : -34, near ? 34 : 31, u)]; ha = lerp(-1.0, 0.62, u); } }
            if (!near && !P.slam) { const lo = Math.max(0, P.claw, P.hd); h = [h[0] + lo * 3, h[1] + lo * 13]; ha += lo * 0.35; }   // cabeça avança: a mão de trás desce e não tapa a boca
            const w = [S0[0] + h[0], Math.min(S0[1] + h[1], P.slam > 0 ? -15 - P.slam * 3 : -20)], e = ik(S0[0], S0[1], w[0], w[1], 21, 21, bend), wr = [e[2], e[3]], o = { m: 'main', dark: dk, scale: dk ? 0 : 5 };
            B.chain([[S0[0], S0[1], z - 1, 9], [lerp(S0[0], e[0], 0.55), lerp(S0[1], e[1], 0.55), z + 1, 7], [e[0], e[1], z + 1.5, 5.4]], o); B.chain([[e[0], e[1], z + 1.6, 5.4], [lerp(e[0], wr[0], 0.4), lerp(e[1], wr[1], 0.4), z + 2, 6.4], [wr[0], wr[1], z + 2, 4]], Object.assign({}, o, { scale: 0 }));
            const ea = Math.atan2(e[1] - (S0[1] + wr[1]) / 2, e[0] - (S0[0] + wr[0]) / 2); B.chain([[e[0], e[1], z + 2, 2.4], [e[0] + cos(ea) * 5, e[1] + sin(ea) * 5, z + 2, 1.5], [e[0] + cos(ea - 0.2) * 9.5, e[1] + sin(ea - 0.2) * 9.5, z + 2, 0.5]], { m: 'spine', dark: dk * 0.7 });   // espinho do cotovelo
            cuff(B, e, wr, z + 2, dk, mv ? -s * 0.12 : P.br * 0.3 - (P.claw + P.slam) * 1.2);
            hand(B, wr, ha, open, curl, z + 2, dk);
        };
        arm(8, 0, -14, 1.7, false); arm(-1, PI, 14, 0, true);
        /* asas atrás dos ombros; a de trás bate um nada depois */
        const wing = (dx, dy, z, dk, lag) => { const o = wingPose({ t: P.wt - lag, A: P.wA, m: P.wm, fold: P.fold, sz: 1.06 + (P.flap ? 0.14 : 0) }, [ch[0] - 9 + dx, ch[1] - 6 + dy]); B.wing(Object.assign(o, { H: [hip[0] - 6 + dx, hip[1] - 14], z, m: 'mem', b: 'bone', dark: dk, r: 2.8, claw: 6, cd: [0.7, -0.7], sag: 0.17, bow: 0.12 })); };
        wing(13, -2, -24, 1.7, 0.03); wing(0, 0, -6, 0.2, 0);
        /* cabeça curta e pesada, chifres de touro */
        const an = 0.1 + P.A * 0.1 + P.ln * 0.006 + (P.hd < 0 ? P.hd * 0.35 : P.hd * 0.1), jaw = P.jaw, HD = B.local(hx, hy, an, 1, 6), J = B.local(HD.T([3, 6])[0], HD.T([3, 6])[1], an + jaw * 0.55, 1, 5);
        const hn = (L, z, dk) => HD.chain(L, { m: 'horn', ring: 3.4 * K, dark: dk || 0 }, z);
        hn([[4, -8, 3.4], [-4, -16, 3.2], [-1, -25, 2.4], [9, -30, 1.2], [15, -30, 0.5]].map((v) => [v[0] + 5, v[1] + 1, v[2]]), -10, 1.5);
        if (jaw > 0.05) { J.poly([[0, -4], [19, -3], [18, 3], [3, 4]], hot ? 'glow' : 'mouth', hot ? 2 + hot * 3 : 2, -0.5); if (P.heat < 0.5) J.chain([[4, 1, 1.6], [10, 0, 1.8], [15, -3 * jaw, 1]], { m: 'tongue' }, 0.2); }
        J.poly([[-6, -1], [5, 1.4], [14, 0.6], [20, -1.4], [22, 1], [20, 5.6], [12, 8], [3, 8], [-5, 5]], 'main', 2.7, 0.4); J.poly([[0, 5], [10, 5], [21, 2], [20, 5.6], [12, 8], [3, 8]], 'belly', 3.6, 0.5);
        [[19, -0.6, 5.4], [14, 1, 2.6], [9.6, 1.4, 2.6]].forEach((t) => J.poly([[t[0] - 1.5, t[1] + 0.6], [t[0] + 1.4, t[1] + 0.6], [t[0] + 0.4, t[1] - t[2]]], 'teeth', 5, 2));
        for (let i = 0; i < 3; i++) J.poly([[3 + i * 5, 7], [7 + i * 5, 7], [3.4 + i * 5, 12.4]], 'horn', 3.6 + i % 2, 0.3);
        HD.poly([[-7, -3], [-3, -10], [4, -12], [11, -10], [15, -6], [20, -5.6], [24, -3], [25, 2], [23, 5], [15, 5], [9, 8], [3, 11], [-5, 9], [-8, 3]], 'main', 3.6, 1);
        HD.poly([[-6, -5], [-3, -10], [4, -12], [11, -10], [15, -6], [20, -5.6], [24, -3], [18, -2.4], [12, -3.6], [4, -6.4]], 'main', 5.5, 1.1);
        HD.poly([[10, 2.6], [17, 2], [25, 1.4], [23, 5], [15, 5], [9, 8]], 'main', 2.4, 1.2); HD.poly([[-6, 0], [2, -1], [7, 3], [5, 8], [2, 10.6], [-5, 9]], 'main', 3, 1.2); HD.poly([[-3, 1], [3, 1.4], [5, 5], [0, 7]], 'main', 4.7, 1.3);
        HD.poly([[4, -7], [14, -4], [12, -0.6], [6, -1.6]], 'main', 0.5, 1.4); HD.poly([[1, -11.6], [9, -11.6], [16, -5.8], [14.4, -4], [9, -7], [2, -8]], 'main', 6.4, 1.5);
        const e = HD.T([10, -3.4]), EY = rage ? ['#ffd84a', '#ffffff', '#ffb02a'] : ['#ff9a2a', '#fff6b0', '#ff7a1a']; [[-1, 0, 0], [0, 0, 1], [1, 0, 1], [2, 0, 0], [0, 1, 0], [1, 1, 2], [0, -1, 0]].forEach((d) => B.dot(e[0], e[1], EY[d[2]], d[0], d[1])); if (rage) [[-2, -1], [-3, -2], [-5, -2]].forEach((d) => B.dot(e[0], e[1], '#ff8a2a', d[0], d[1]));
        const nn = HD.T([22, -2]); [[0, 0], [1, 0], [0, -1]].forEach((d) => B.dot(nn[0], nn[1], '#180a10', d[0], d[1]));
        [[22, 4], [17.4, 4.4], [13, 4.8]].forEach((t) => HD.poly([[t[0] - 1.3, t[1]], [t[0] + 1.3, t[1]], [t[0], t[1] + 2.8]], 'teeth', 5, 1.6));
        for (let i = 0; i < 3; i++) HD.poly([[-3 + i * 4, -9.6 - (i === 1 ? 1.6 : 0.6)], [1 + i * 4, -10.4], [-5 + i * 4, -15.6 + i]], 'spine', 3.6 + i * 0.8, 0.9);
        hn([[0, -7, 3.8], [-10, -14, 3.6], [-10, -25, 2.8], [0, -32, 1.6], [8, -33, 0.5]], 5); hn([[-3, 3, 2.4], [-11, 4, 2], [-17, 9, 0.6]], 4); hn([[-1, 8, 2], [-7, 13, 1.5], [-9, 19, 0.5]], 4);
        const m = HD.T([24, 6]);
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
