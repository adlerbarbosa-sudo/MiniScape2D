/* ============================================================
   MiniScape 2D - NINFAS: desenho das ninfas e dos altares, pixel a pixel (1 pixel da arte = 2 do mundo)
   • Seis ninfas adultas, sempre vestidas com a natureza de cada uma: água, folhas, pétalas, penas, musgo e luar. Asas, cabelo e barra do vestido se mexem.
   • Cada quadro é pintado uma vez e fica guardado; brilhos, pétalas e vaga-lumes são desenhados ao vivo por cima.
   API: NinfaArt.draw(ctx, x, y, w, h, v, t, perto) · NinfaArt.portrait(canvas, v, t) · NinfaArt.COL[v]
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Buf) return;
    const { sin, cos, round: R, abs, sqrt, max, min, PI, floor } = Math, TAU = PI * 2, U = 2;
    const W = 72, H = 84, CX = 36, FEET = 58, GY = 78;   // tela do desenho: meio, pés da ninfa (flutuando) e chão
    const FR = 8;   // quadros do balanço
    const h2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    /* rampas: [funda, sombra, base, luz] */
    const STONE = ['#4b4d5e', '#757a8b', '#a1a6b3', '#d3d8de'], MOSS = ['#1f4a2a', '#33753a', '#55a548', '#97d86c'], BARK = ['#3a241a', '#6a4428', '#94663c', '#c4955c'], GOLD = ['#9a5a14', '#e09a24', '#ffd04a', '#fff0a0'];
    const N = [null,
        { st: 'agua', skin: '#d79c74', hair: ['#0e2a4a', '#16466e', '#22688e', '#4aa6b8'], dress: ['#1c4f94', '#2f7fc8', '#56b4ea', '#c4f0ff'], wing: ['#3f8fc8', '#8fd8f4', '#d8f8ff'], glow: '#6fd0ff', eye: '#2a7ac0' },
        { st: 'folha', skin: '#8f5d3e', hair: ['#3c1a14', '#6e2e1c', '#a04a24', '#d87e3c'], dress: ['#2a4a20', '#43782c', '#6cab3c', '#b8e070'], wing: ['#4c7a30', '#86b848', '#cdea8a'], glow: '#a8f07a', eye: '#5a9a2a' },
        { st: 'petala', skin: '#f0c29c', hair: ['#8a5418', '#c08430', '#ecb850', '#ffe898'], dress: ['#b03a72', '#e8689c', '#ff9cc0', '#ffe0ea'], wing: ['#d86aa8', '#ffb0d0', '#fff0b8'], glow: '#ffa8d0', eye: '#a03a70' },
        { st: 'pena', skin: '#eec6a6', hair: ['#3e6c94', '#5e98c0', '#8cc4e2', '#c8ecfa'], dress: ['#7088b8', '#a0b8dc', '#d6e4f4', '#ffffff'], wing: ['#8ea6cc', '#d0def0', '#ffffff'], glow: '#d8f0ff', eye: '#5a7ab0' },
        { st: 'musgo', skin: '#b57a50', hair: ['#3c1f16', '#6c3a22', '#9c5a30', '#d08c4c'], dress: ['#4e4a30', '#7c7844', '#a8a45a', '#dcd888'], wing: ['#7a5a34', '#b88e52', '#ecd092'], glow: '#ffd27a', eye: '#7a5a20' },
        { st: 'lua', skin: '#74492f', hair: ['#6c6a92', '#9c9cc0', '#ccd0e8', '#ffffff'], dress: ['#30246e', '#5440a4', '#8068d4', '#cabcff'], wing: ['#6a58b8', '#a898f0', '#f0e8ff'], glow: '#c0b0ff', eye: '#a890f0' }
    ];
    const COL = N.map((n) => n && n.glow);
    const spans = (cy, ry, rx, fn) => { for (let y = floor(cy - ry); y <= Math.ceil(cy + ry); y++) { const d = (y + 0.5 - cy) / ry; if (abs(d) < 1) fn(y, rx * sqrt(1 - d * d)); } };
    const oval = (b, cx, cy, rx, ry, c) => spans(cy, ry, rx, (y, w) => { for (let x = R(cx - w); x < R(cx + w); x++) b.set(x, y, typeof c === 'function' ? c(x, y, (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) : c); });
    const leaf = (b, x, y, dx, dy, n, P) => { for (let i = 0; i < n; i++) { const w = i === 0 || i === n - 1 ? 0 : 1, px = R(x + dx * i), py = R(y + dy * i); b.set(px, py, P[2]); if (w) { b.set(px + (abs(dy) > abs(dx) ? 1 : 0), py + (abs(dy) > abs(dx) ? 0 : 1), P[1]); b.set(px, py, P[3]); } } };
    const flower = (b, x, y, P, mid) => { b.set(x, y - 1, P[3]); b.set(x - 1, y, P[2]); b.set(x + 1, y, P[2]); b.set(x, y + 1, P[1]); b.set(x, y, mid || '#ffd84a'); };

    /* ---------- altar: dois degraus redondos de pedra antiga e o elemento da ninfa ---------- */
    function drum(b, cx, top, rx, ry, h, P, seed) {
        for (let y = R(top - ry); y <= top + h + ry; y++) for (let x = R(cx - rx); x < R(cx + rx); x++) {
            const u = (x + 0.5 - cx) / rx, e = ry * sqrt(max(0, 1 - u * u)); if (y > top + h + e) continue; if (y < top - e) continue;
            if (y <= top + e) { const rim = y > top + e - 1.2; b.set(x, y, rim ? P[3] : h2(x >> 1, y, seed) > 0.86 ? P[1] : P[2]); }
            else { const joint = (x + (seed * 3)) % 9 === 0; b.set(x, y, joint ? P[0] : u < -0.5 ? P[2] : u < 0.45 ? P[1] : P[0]); }
        }
    }
    function altar(v) {
        const b = new PX.Buf(W, H), n = N[v], s = n.st, mossy = (list) => list.forEach((p, i) => { b.set(p[0], p[1], MOSS[1 + i % 3]); b.set(p[0] + 1, p[1], MOSS[2]); b.set(p[0], p[1] + 1, MOSS[1]); });
        const P = s === 'musgo' ? ['#4a4038', '#786a56', '#a8977a', '#dccba4'] : s === 'lua' ? ['#383658', '#5c5a88', '#8c8ab8', '#d0d0f0'] : STONE;
        drum(b, CX, 72, 27, 5, 3, P, 3); drum(b, CX, 66, 18, 4, 4, P, 5);
        mossy([[11, 74], [15, 77], [24, 79], [50, 78], [58, 75], [60, 73], [20, 69], [49, 70]]);
        // runas no degrau de baixo
        [16, 23, 47, 54].forEach((x) => { b.set(x, 76, n.glow); b.set(x, 77, n.glow); b.set(x + 1, 76, n.glow); });
        if (s === 'agua') {
            oval(b, CX, 66, 15, 3, (x, y, u, w) => (h2(x >> 1, y, 4) > 0.82 ? '#e0faff' : w < -0.2 ? '#2f7fc8' : '#56b4ea'));
            [[22, 69, 7], [28, 70, 8], [44, 70, 8], [50, 69, 6]].forEach((q) => { for (let j = 0; j < q[2]; j++) { b.set(q[0], q[1] + j, j % 3 ? '#8fd8f4' : '#e0faff'); b.set(q[0] + 1, q[1] + j, '#3c8ccc'); } });
            [[9, 72], [61, 71]].forEach((q, k) => { for (let i = 0; i < 4; i++) b.line(q[0] + i, q[1] + 3, q[0] + i + (k ? 1 : -1) * (i % 2), q[1] - 9 - (i * 5) % 7, MOSS[1 + i % 3]); b.rect(q[0] + 1, q[1] - 12, 2, 4, BARK[1]); });
        } else if (s === 'folha') {
            [[-1, 13], [1, 59]].forEach(([d, x]) => { for (let i = 0; i < 17; i++) { const y = 77 - i, k = R(x - d * i * i * 0.028); b.rect(k - 1, y, i < 6 ? 4 : i < 12 ? 3 : 2, 1, BARK[2]); b.set(k - 1, y, BARK[3]); b.set(k + (i < 6 ? 2 : 1), y, BARK[0]); } leaf(b, x - d * 4, 62, d * 0.9, -0.8, 6, MOSS); leaf(b, x - d * 7, 60, -d * 0.4, -1, 5, MOSS); leaf(b, x, 68, d, -0.5, 5, MOSS); });
            oval(b, CX, 66, 14, 2.8, (x, y, u, w) => { const r = u * u + w * w; return r < 0.12 || (r > 0.38 && r < 0.62) ? BARK[1] : BARK[2 + (u + w < 0 ? 1 : 0)]; });
        } else if (s === 'petala') {
            const C = [['#8a2a50', '#d8487a', '#ff86a4', '#ffd0dc'], ['#9a5a14', '#e09a24', '#ffd04a', '#fff0a0'], ['#4a2a86', '#8a54d0', '#b98af0', '#ecdcff'], ['#8a90a8', '#c4cad8', '#f0f2f4', '#ffffff']];
            for (let i = 0; i < 26; i++) { const a = i / 26 * PI, x = R(CX + cos(a) * 26), y = R(72 + sin(a) * 5 - (i % 3)); b.set(x, y + 2, MOSS[1]); b.set(x + 1, y + 2, MOSS[2]); if (i % 2 === 0) flower(b, x, y, C[(i >> 1) % 4], (i >> 1) % 4 === 1 ? '#a85a18' : null); }
            for (let i = 0; i < 9; i++) flower(b, 21 + i * 4 - (i > 7 ? 2 : 0), 67 + (i % 2) + (i > 1 && i < 7 ? 1 : 0), C[(i * 3) % 4]);
        } else if (s === 'pena') {
            [[10, 74, 21], [62, 73, 17]].forEach(([x, y, h], k) => { for (let j = 0; j < h; j++) { const w = j < 3 ? 6 : 5 - (j > h - 4 ? 1 : 0); for (let i = 0; i < w; i++) b.set(x - 3 + i, y - j, i === 0 ? P[3] : i < 3 ? P[2] : i === w - 1 ? P[0] : P[1]); } [[0, 0], [1, 0], [2, 1], [2, 2], [1, 3], [0, 3], [-1, 2], [0, 1]].forEach((q) => b.set(x - 1 + q[0], y - h + 5 + q[1], n.glow)); });
            oval(b, CX, 66, 13, 2.4, '#d6e4f4'); [[28, 66], [36, 67], [43, 65]].forEach((q) => { b.line(q[0] - 2, q[1], q[0] + 2, q[1] - 1, '#ffffff'); b.set(q[0], q[1] + 1, '#8ea6cc'); });
        } else if (s === 'musgo') {
            [[9, 73, 6, 7], [16, 76, 4, 4], [62, 73, 6, 8], [55, 77, 4, 3]].forEach(([x, y, r, h], k) => oval(b, x, y - h / 2, r, h / 2 + 2, (px, py, u, w) => (w < -0.35 + (h2(px, 1, k) - 0.5) * 0.5 ? MOSS[w < -0.7 ? 3 : 2] : u < -0.2 ? P[2] : u < 0.4 ? P[1] : P[0])));
            oval(b, CX, 66, 15, 3, (x, y, u, w) => MOSS[h2(x >> 1, y, 9) > 0.7 ? 3 : w > 0.4 ? 1 : 2]); [[27, 67], [44, 66], [38, 68]].forEach((q) => { b.set(q[0], q[1], '#ffd27a'); b.set(q[0], q[1] - 1, '#fff0c0'); b.set(q[0] + 1, q[1], '#c88a34'); });
        } else {
            [[10, 75, 5], [16, 77, 3], [61, 75, 5], [55, 78, 3]].forEach(([x, y, r]) => { b.rect(x - 1, y - r - 1, 2, r + 2, '#d8d0f0'); b.set(x, y, '#8c84b0'); for (let j = 0; j < 3 + (r > 3 ? 1 : 0); j++) { const w = min(r, 1 + j * (r > 3 ? 1.6 : 1.2)); for (let i = -R(w); i <= R(w); i++) b.set(x + i, y - r - 4 + j, j === 0 ? '#e8e0ff' : i < 0 ? '#a898f0' : '#6a58b8'); } });
            oval(b, CX, 66, 14, 2.8, (x, y, u, w) => { const c = (u + 0.25) * (u + 0.25) + w * w; return u * u + w * w < 0.7 && c > 0.42 && u > 0 ? '#fff6d8' : '#3c3470'; });
        }
        b.outline(); return b.canvas();
    }

    /* ---------- asas: f = abertura de 0 a 1 ---------- */
    function wings(v, f) {
        const b = new PX.Buf(W, H), n = N[v], P = n.wing, s = n.st, k = 0.62 + 0.38 * f, y0 = FEET - 26;
        const blade = (ax, ay, len, wd, ang, tip) => {   // pétala da asa, a partir das costas, para os dois lados
            for (const d of [-1, 1]) for (let i = 0; i <= len * 2; i++) {
                const q = i / (len * 2), w = wd * Math.pow(sin(PI * min(1, q * 0.92 + 0.06)), 0.75), px = cos(ang) * len * q * k, py = -sin(ang) * len * q;
                for (let j = -w; j <= w; j += 0.5) { const x = CX + d * (ax + px + sin(ang) * j * k) - (d > 0 ? 0 : 1), y = ay + py + cos(ang) * j, e = abs(j) / max(0.6, w); b.set(R(x), R(y), e > 0.8 || q > 0.94 ? P[0] : (tip && q > 0.72) ? tip : e < 0.2 && q < 0.85 ? P[2] : (h2(i >> 2, R(j), v) > 0.8 ? P[2] : P[1])); }
            }
        };
        if (s === 'pena') { for (let i = 0; i < 5; i++) blade(2, y0 + i * 1.6, 24 - i * 3.2, 2.4, 0.95 - i * 0.36 + f * 0.12, i % 2 ? null : '#ffffff'); }
        else if (s === 'folha') { blade(2, y0, 23, 5, 0.62 + f * 0.12); blade(2, y0 + 4, 16, 4, -0.35); }
        else if (s === 'agua') { blade(2, y0, 23, 4.4, 0.85 + f * 0.1, '#e8fcff'); blade(2, y0 + 2, 19, 3.6, 0.2, '#e8fcff'); blade(2, y0 + 5, 13, 3, -0.55); }
        else if (s === 'lua') { blade(2, y0 + 1, 24, 6.6, 0.5 + f * 0.1); blade(2, y0 + 6, 16, 5, -0.6); for (const d of [-1, 1]) { const x = R(CX + d * 15 * k), y = y0 - 5; oval(b, x, y, 2.4, 2.4, '#fff6d8'); b.set(x, y, '#4a3c94'); } }
        else if (s === 'musgo') { blade(2, y0 + 1, 22, 6, 0.42 + f * 0.1); blade(2, y0 + 6, 14, 4.6, -0.6); for (const d of [-1, 1]) { const x = R(CX + d * 14 * k), y = y0 - 3; oval(b, x, y, 2, 2, '#6a3a22'); b.set(x, y, '#ffd27a'); } }
        else { blade(2, y0, 23, 6.2, 0.62 + f * 0.1, '#fff0b8'); blade(2, y0 + 5, 16, 5, -0.5, '#fff0b8'); }
        b.outline(); return b.canvas();
    }

    /* ---------- ninfa: f = quadro do balanço ---------- */
    function nymph(v, f, blink) {
        const b = new PX.Buf(W, H), n = N[v], s = n.st, Q = n.hair, D = n.dress, sk = PX.ramp(n.skin), a = f / FR * TAU, F = FEET, sway = (y, k) => sin(a - y * 0.22) * k;
        const top = F - 37, hx = CX - 4;   // cabeça 8 x 8
        /* cabelo de trás, comprido e solto */
        for (let j = 0; j < 24; j++) {
            const q = j / 23, w = s === 'musgo' ? 4.6 - q * 1.6 : 5 + sin(q * PI) * 1.3 - q * 2.6, o = sway(j, q * 1.6) + (s === 'pena' ? q * 5 : 0);
            for (let x = R(CX - w + o); x < R(CX + w + o); x++) { const u = (x + 0.5 - CX - o) / w; b.set(x, top + 2 + j, (x + (j >> 2)) % 4 === 0 ? Q[1] : u < -0.4 ? Q[2] : u > 0.55 ? Q[0] : Q[1]); }
        }
        /* pés descalços, na ponta */
        [[-3, 0], [1, 1]].forEach(([x, d]) => { b.rect(CX + x, F - 8, 2, 6, sk[2]); b.rect(CX + x + 1, F - 8, 1, 6, sk[1]); b.set(CX + x, F - 2, sk[2]); b.set(CX + x + 1, F - 2, sk[1]); b.set(CX + x + (d ? 0 : 1), F - 1, sk[1]); });
        /* saia: abre da cintura para baixo, com a barra na forma do elemento */
        const y0 = F - 21, L = 17;
        for (let x = -11; x <= 11; x++) {
            const tip = s === 'agua' ? sin(x * 0.9 + a) * 1.4 : s === 'folha' ? (abs(x + 20) % 4 < 2 ? 1.6 : -1) : s === 'petala' ? 1.8 - abs((x + 20) % 5 - 2) * 1.1 : s === 'pena' ? 1.4 - abs((x + 21) % 3 - 1) * 1.4 : s === 'musgo' ? h2(x, 2, 7) * 4 - 1.5 : -abs(x) * 0.16 + 1;
            for (let j = 0; j < L + tip; j++) {
                const q = j / L, w = 3 + 6.8 * Math.pow(q, 0.72), o = sway(j, q * 1.3); if (abs(x + 0.5) > w) continue;
                const u = (x + 0.5) / w, px = R(CX + x + o), y = y0 + j; let c = u < -0.55 ? D[2] : u < -0.15 ? D[3] : u < 0.4 ? D[2] : u < 0.75 ? D[1] : D[0];
                if (s === 'agua') { if (((j * 2 + x * 3 + f * 2) % 13 + 13) % 13 < 2) c = D[3]; else if ((x + 20) % 5 === 0) c = D[1]; if (j > L + tip - 2) c = '#f4ffff'; }
                else if (s === 'folha' || s === 'petala') { const row = floor(j / 4), cell = ((x + 20 + (row & 1) * 2) % 4 + 4) % 4, e = j % 4; if (e === 3 && cell !== 1) c = D[0]; else if (cell === 3) c = D[1]; else if (e === 0 && cell === 1) c = D[3]; }
                else if (s === 'pena') { const e = (j + (((x + 21) % 3) === 1 ? 0 : 1)) % 5; if (e === 4) c = D[1]; else if ((x + 21) % 3 === 0 && e > 1) c = D[1]; }
                else if (s === 'musgo') { const r = h2(px >> 1, j >> 1, 5); if (r > 0.72) c = MOSS[2]; else if (r > 0.58) c = MOSS[1]; if (j > L - 3) c = MOSS[x % 2 ? 2 : 3]; }
                else { if ((x + 20) % 4 === 0) c = D[1]; if (h2(x, j, 6) > 0.955) c = '#fff6d8'; if (j > L + tip - 2) c = D[3]; }
                b.set(px, y, c);
            }
        }
        /* pescoço, ombros e corpete fechado do decote à cintura */
        b.rect(CX - 1, F - 30, 3, 3, sk[1]); b.rect(CX - 5, F - 28, 10, 1, sk[2]); b.rect(CX - 4, F - 29, 8, 1, sk[2]); b.set(CX + 4, F - 28, sk[1]);
        const bod = [[-4, 8], [-4, 8], [-4, 8], [-4, 8], [-3, 6], [-3, 6], [-2, 5]];
        bod.forEach(([x, w], j) => { for (let i = 0; i < w; i++) { const u = i / (w - 1); let c = u < 0.2 ? D[2] : u < 0.5 ? D[3] : u < 0.8 ? D[2] : D[1]; if (j === 3 && u > 0.15) c = D[1]; if ((s === 'folha' || s === 'petala') && (i + j) % 3 === 0) c = D[1]; if (s === 'musgo' && h2(i, j, 3) > 0.6) c = MOSS[2]; b.set(CX + x + i, F - 27 + j, c); } });
        b.set(CX - 4, F - 28, D[2]); b.set(CX + 3, F - 28, D[1]); b.set(CX - 3, F - 29, D[2]); b.set(CX + 2, F - 29, D[1]);   // alças
        b.rect(CX - 3, F - 21, 6, 1, s === 'folha' || s === 'musgo' ? BARK[2] : GOLD[1]); b.set(CX, F - 21, GOLD[3]); b.set(CX - 1, F - 21, GOLD[2]);
        if (s === 'petala') { flower(b, CX - 1, F - 26, ['', '#e09a24', '#ffd04a', '#fff0a0'], '#fff'); } if (s === 'folha') { leaf(b, CX - 4, F - 26, 0.8, 0.5, 4, MOSS); }
        /* braço da direita da tela, aberto para baixo; o outro erguido, com a luz do elemento */
        const up = R(sin(a) * 0.8), limb = (pts) => { for (let i = 1; i < pts.length; i++) { b.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], sk[2]); b.line(pts[i - 1][0], pts[i - 1][1] + 1, pts[i][0], pts[i][1] + 1, sk[1]); } };
        limb([[CX + 4, F - 28], [CX + 7, F - 23], [CX + 10, F - 19 + up]]); b.set(CX + 11, F - 19 + up, sk[3]); b.set(CX + 11, F - 18 + up, sk[2]);
        limb([[CX - 5, F - 28], [CX - 9, F - 25], [CX - 12, F - 30 - up]]); b.set(CX - 13, F - 31 - up, sk[3]); b.set(CX - 12, F - 31 - up, sk[2]);
        b.set(CX + 8, F - 22, GOLD[2]); b.set(CX - 9, F - 26, GOLD[2]);
        /* rosto */
        const HM = ['..ssss..', '.sSSSSs.', 'sSSSSSSk', 'sSSSSSSk', 'sSSSSSSk', 'sSSSSSSk', '.sSSSSk.', '..sSsk..'], pal = { s: sk[2], S: sk[3], k: sk[1] };
        b.map(HM, hx, top, pal);
        if (blink) { b.rect(hx + 1, top + 4, 2, 1, sk[0]); b.rect(hx + 5, top + 4, 2, 1, sk[0]); } else { [1, 5].forEach((x) => { b.rect(hx + x, top + 3, 2, 1, '#2a1620'); }); [1, 5].forEach((x) => { b.set(hx + x, top + 4, '#f4ecec'); b.set(hx + x + 1, top + 4, n.eye); }); }
        b.set(hx + 1, top + 5, PX.mix(sk[2], '#e8506a', 0.22)); b.set(hx + 6, top + 5, PX.mix(sk[2], '#e8506a', 0.22)); b.set(hx + 3, top + 6, '#c04858'); b.set(hx + 4, top + 6, '#c04858');
        b.set(hx - 1, top + 4, sk[2]); b.set(hx + 8, top + 4, sk[1]); b.set(hx - 2, top + 3, sk[2]); b.set(hx + 9, top + 3, sk[1]);   // orelhas pontudas
        /* franja e mechas da frente */
        ['...qQQq...', '..qQQqqq..', '.qQQqqqqp.', '.qQqqqqqp.', '.qq....qp.', '.q......p.'].forEach((r, j) => { for (let i = 0; i < 10; i++) { const c = { q: Q[2], Q: Q[3], p: Q[1] }[r[i]]; if (c) b.set(hx - 1 + i, top - 2 + j, c); } });
        for (let j = 0; j < 7; j++) { const o = sway(j, j * 0.07); b.set(R(hx - 1 + o), top + 3 + j, Q[2]); b.set(R(hx - 2 + o), top + 5 + j, Q[1]); b.set(R(hx + 8 + o), top + 3 + j, Q[1]); b.set(R(hx + 9 + o), top + 5 + j, Q[0]); }
        if (s === 'musgo') { for (let j = 0; j < 17; j++) { const x = R(CX + 4 + sway(j, 0.5)); b.set(x, top + 7 + j, Q[j % 3 === 2 ? 0 : 3]); b.set(x + 1, top + 7 + j, Q[j % 3 === 0 ? 1 : 2]); } b.rect(CX + 4, top + 24, 2, 1, GOLD[2]); }
        /* coroa */
        if (s === 'agua') { for (let i = 0; i < 5; i++) { b.set(hx + i * 2 - (i > 2 ? 1 : 0), top - (i % 4 === 0 ? 0 : 1), '#ffffff'); } b.set(CX - 1, top - 2, '#ff9a8a'); b.set(CX, top - 2, '#ff9a8a'); b.set(CX - 1, top - 3, '#ffd0c8'); }
        else if (s === 'folha') { for (const d of [-1, 1]) { const x = CX + (d < 0 ? -4 : 3); b.line(x, top - 1, x + d * 3, top - 6, BARK[2]); b.line(x + d * 2, top - 4, x + d * 5, top - 5, BARK[1]); leaf(b, x + d * 3, top - 6, d * 0.6, -0.6, 3, MOSS); b.set(x + d * 5, top - 6, MOSS[3]); } for (let i = 0; i < 4; i++) leaf(b, hx + i * 2, top, 0.6, -0.8, 2, MOSS); }
        else if (s === 'petala') { [[0, 0, 0], [3, -1, 1], [6, -1, 2], [8, 1, 0]].forEach(([x, y, c]) => flower(b, hx + x, top + y, [['', '#e8e0ea', '#ffffff', '#ffffff'], ['', '#e09a24', '#ffd04a', '#fff0a0'], ['', '#8a54d0', '#b98af0', '#ecdcff']][c], c === 1 ? '#a85a18' : null)); }
        else if (s === 'pena') { [[-1, 0, -1], [8, 0, 1]].forEach(([x, y, d]) => { for (let i = 0; i < 6; i++) { b.set(hx + x + d * (i >> 1), top + 2 - i, '#ffffff'); b.set(hx + x + d * (i >> 1) + d, top + 2 - i, '#a0b8dc'); } }); }
        else if (s === 'musgo') { b.rect(hx, top, 8, 1, BARK[2]); [[1, 0], [4, 0], [6, 0]].forEach((q, i) => { b.set(hx + q[0], top - 1, i === 1 ? '#ffd27a' : MOSS[3]); b.set(hx + q[0] + 1, top - 1, i === 1 ? '#c88a34' : MOSS[2]); }); b.set(CX, top - 2, '#fff0c0'); }
        else { b.rect(hx, top, 8, 1, '#cfc8f0'); [[-2, -5], [-3, -4], [-3, -3], [-2, -2], [-1, -1], [0, -1], [1, -2], [2, -3], [-2, -4], [-2, -3], [-1, -2], [0, -2]].forEach((q) => b.set(CX + q[0], top + q[1], '#fff6d8')); }
        b.outline(); return b.canvas();
    }

    const cache = new Map(); function get(k, make) { let c = cache.get(k); if (!c) { c = make(); cache.set(k, c); } return c; }
    const halo = (v) => get('g' + v, () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32), m = COL[v]; r.addColorStop(0, m + 'aa'); r.addColorStop(0.5, m + '40'); r.addColorStop(1, m + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; });
    const ABERT = 6;
    function layers(v, t) {
        const f = floor(((t * 0.45) % 1) * FR), fl = (sin(t * (v === 4 ? 2.6 : 3.6)) + 1) / 2, wf = min(ABERT - 1, floor(fl * ABERT)), bl = t % 4.3 < 0.13;
        return { altar: get('a' + v, () => altar(v)), wing: get('w' + v + wf, () => wings(v, wf / (ABERT - 1))), body: get('n' + v + f + (bl ? 'b' : ''), () => nymph(v, f, bl)), bob: R(sin(t * 1.5) * 1.6) };
    }
    /* desenha com o meio da base em (x, y); k = tamanho do pixel */
    function paint(g, x, y, v, t, k, solo) {
        const L = layers(v, t), X = R(x - CX * k), Y = R(y - (solo ? FEET : GY) * k), pre = g.imageSmoothingEnabled, A = g.globalAlpha; g.imageSmoothingEnabled = false;
        const put = (c, dy, a) => { g.globalAlpha = A * (a || 1); g.drawImage(c, X, Y + (dy || 0) * k, W * k, H * k); };
        if (!solo) { g.fillStyle = 'rgba(0,0,0,.24)'; g.beginPath(); g.ellipse(x, y - 1, 30 * k, 6 * k, 0, 0, TAU); g.fill(); put(L.altar); }
        const br = 0.75 + 0.25 * sin(t * 1.7), gr = 34 * k; g.globalAlpha = A * br; g.globalCompositeOperation = 'lighter'; g.drawImage(halo(v), X + CX * k - gr, Y + (FEET - 20) * k - gr, gr * 2, gr * 2); g.globalCompositeOperation = 'source-over';
        put(L.wing, L.bob, 0.86); put(L.body, L.bob);
        // luz do elemento na mão erguida
        const ox = X + (CX - 13) * k, oy = Y + (FEET - 36 + L.bob) * k, q = 5 + sin(t * 4) * 1; g.globalAlpha = A; g.globalCompositeOperation = 'lighter'; g.drawImage(halo(v), ox - q * 1.6 * k, oy - q * 1.6 * k, q * 3.2 * k, q * 3.2 * k); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ffffff'; g.fillRect(R(ox) - k, R(oy), k * 2, k); g.fillRect(R(ox), R(oy) - k, k, k * 3 - k); g.fillStyle = COL[v]; g.fillRect(R(ox) - k, R(oy) + k, k * 2, k);
        // o que gira em volta: gotas, folhas, pétalas, penas, pólen e vaga-lumes
        for (let i = 0; i < 11; i++) {
            const p = ((t * (0.1 + (i % 3) * 0.02) + i / 11) % 1), an = i * 2.4 + t * 0.7 + p * 3, rx = (17 + (i % 4) * 5) * k, px = R((x + cos(an) * rx) / k) * k, py = R((y - (solo ? -10 : 4) * k - p * 58 * k + sin(an) * 5 * k) / k) * k;
            g.globalAlpha = A * min(1, p * 5) * min(1, (1 - p) * 3); g.fillStyle = N[v].wing[i % 3]; const s = N[v].st;
            if (s === 'lua' || s === 'musgo') { g.globalAlpha *= 0.55 + 0.45 * sin(t * 5 + i * 2); g.fillStyle = s === 'lua' ? '#fff6b0' : '#ffe08a'; g.fillRect(px, py, k, k); } else if (s === 'agua') { g.fillRect(px, py, k, k * 2); } else { g.fillRect(px, py, k * 2, k); g.fillRect(px + (sin(an * 2) > 0 ? k : 0), py + k, k, k); }
        }
        g.globalAlpha = A; g.imageSmoothingEnabled = pre;
    }
    function draw(ctx, o, t) { const v = max(1, min(6, o.v | 0)); paint(ctx, o.x + (o.w || 100) / 2, o.y + (o.h || 130) - 4, v, t + v * 1.3, U); }
    function portrait(cv, v, t) { const g = cv.getContext('2d'), k = max(1, floor(min(cv.height / 62, cv.width / 52))); g.clearRect(0, 0, cv.width, cv.height); paint(g, R(cv.width / 2), R(cv.height / 2 + 22 * k), v, t, k, true); }
    root.NinfaArt = { draw, portrait, COL, paint, N };
})(typeof window !== 'undefined' ? window : globalThis);
