/* ============================================================
   MiniScape 2D - NINFAS: desenho das ninfas e dos altares, pixel a pixel (1 pixel da arte = 2 do mundo)
   • Seis ninfas adultas, sempre vestidas de folhas e cipó com a cor da natureza de cada uma. Asas, cabelo e saia se mexem, e duas irmãs voam em volta do altar.
   • Cada quadro é pintado uma vez e fica guardado; brilhos, pétalas e vaga-lumes são desenhados ao vivo por cima.
   API: NinfaArt.draw(ctx, peça, t) · NinfaArt.portrait(canvas, v, t) · NinfaArt.COL[v]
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
        { st: 'agua', skin: '#d79c74', hair: ['#0e2a4a', '#16466e', '#22688e', '#4aa6b8'], dress: ['#1a5560', '#2c8490', '#4cb8bc', '#b4f0e4'], wing: ['#3f8fc8', '#8fd8f4', '#d8f8ff'], glow: '#6fd0ff', eye: '#2a7ac0' },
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

    /* ---------- altar: um canto da própria mata. Pedra, toco ou nascente no meio, dois galhos vivos com cipó e a beirada em capim da cor do chão do mapa ---------- */
    function rock(b, cx, cy, rx, ry, P, seed, moss) {   // pedra bruta: contorno irregular, luz de cima à esquerda, musgo no alto
        oval(b, cx, cy, rx, ry, (x, y, u, w) => {
            if (u * u + w * w > 1 - 0.22 * h2(x >> 1, y >> 1, seed)) return null; const top = -0.25 + (h2(x >> 1, seed, 3) - 0.5) * 0.5;
            if (moss && w < top) return MOSS[w < top - 0.45 ? 3 : h2(x, y, seed) > 0.7 ? 1 : 2]; const l = -(u * 0.6 + w * 0.8) + (h2(x >> 1, y >> 1, seed + 5) - 0.5) * 0.5; return P[l > 0.45 ? 3 : l > 0 ? 2 : l > -0.5 ? 1 : 0];
        });
    }
    function bough(b, d, n, s) {   // galho vivo que nasce da terra e se curva para dentro, com cipó enrolado
        const at = (q) => [CX + d * (25 + sin(q * PI) * 5 - q * q * 9), 77 - q * 45];
        for (let i = 0; i <= 70; i++) { const q = i / 70, [x, y] = at(q), w = q < 0.12 ? 4 : q < 0.45 ? 3 : q < 0.8 ? 2 : 1; for (let k = 0; k < w; k++) b.set(R(x) + k - (w >> 1), R(y), BARK[k === 0 && w > 1 ? 3 : k === w - 1 && w > 1 ? 0 : h2(R(y), k, 4) > 0.7 ? 0 : 1 + (w > 2 ? 1 : 0)]); if (i % 10 < 5) b.set(R(x) + (i % 10) - 2, R(y), MOSS[2]); }
        for (let i = 0; i < 5; i++) b.line(R(CX + d * (26 + i)), 76, R(CX + d * (24 + i * 3)), 78 + (i % 2), BARK[1 + i % 2]);   // raízes
        [[0.34, 1], [0.5, -1], [0.62, 1], [0.76, -1], [0.88, 1], [1, -1], [1, 1]].forEach(([q, e], i) => { const [x, y] = at(q); leaf(b, x + d * e, y, d * e * 0.9, i % 2 ? 0.3 : -0.6, 4, s === 'lua' ? ['', '#2a4a5a', '#3f7078', '#8ac0b0'] : MOSS); });
        [[0.7, 9], [0.86, 13], [0.98, 8]].forEach(([q, l], i) => { const [x, y] = at(q); for (let j = 0; j < l; j++) b.set(R(x + sin(j * 0.6 + i) * 0.8), R(y) + j, MOSS[j % 3 === 2 ? 3 : 1]); if (s !== 'folha') flower(b, R(x), R(y) + l, ['', n.wing[0], n.wing[1], n.wing[2]], s === 'petala' ? '#ffd84a' : n.wing[2]); });
    }
    const TINT = '#4a7a3a';
    function altar(v, ground) {
        const b = new PX.Buf(W, H), n = N[v], s = n.st, G = PX.ramp(ground || TINT), GR = [G[1], PX.mix(G[2], MOSS[2], 0.3), PX.mix(G[3], MOSS[2], 0.35), PX.mix(G[3], MOSS[3], 0.4)];
        const P = s === 'lua' ? ['#34364e', '#54587a', '#7c82a4', '#b4bcd4'] : s === 'pena' ? ['#5c5e62', '#8a8c8c', '#b6b8b0', '#dcdcd0'] : ['#46423e', '#6c685e', '#949080', '#c0bca4'];
        bough(b, -1, n, s); bough(b, 1, n, s);
        if (s === 'agua') {   // nascente entre pedras
            rock(b, 24, 70, 8, 6, P, 1, 1); rock(b, 48, 70, 8, 6, P, 2, 1); rock(b, 36, 66, 11, 4.5, P, 3, 1);
            oval(b, CX, 72, 15, 4, (x, y, u, w) => (u * u + w * w > 0.8 ? '#2a5a78' : h2(x >> 1, y, 4) > 0.84 ? '#c8f0fa' : w < -0.2 ? '#2f78a8' : '#4a9cc4')); for (let j = 0; j < 6; j++) { b.set(35, 65 + j, '#c8f0fa'); b.set(36, 65 + j, '#6ab8d8'); b.set(37, 65 + j, j % 2 ? '#c8f0fa' : '#4a9cc4'); }
            rock(b, 19, 75, 5, 3.4, P, 6, 1); rock(b, 53, 75, 5, 3.4, P, 7, 1); rock(b, 36, 77, 5, 2.4, P, 8, 0); [[29, 73], [43, 72]].forEach(([x, y]) => { b.rect(x - 2, y, 5, 1, MOSS[2]); b.rect(x - 1, y + 1, 3, 1, MOSS[1]); }); flower(b, 43, 71, ['', '#d88ab0', '#ffc0d8', '#fff0f4']);
        } else if (s === 'folha') {   // toco antigo com raízes
            for (let y = 65; y < 77; y++) { const q = (y - 65) / 11, w = 11 + q * q * 8; for (let x = R(CX - w); x < R(CX + w); x++) { const u = (x - CX) / w; b.set(x, y, (x + (y >> 2)) % 5 === 0 ? BARK[0] : BARK[u < -0.5 ? 3 : u < 0.2 ? 2 : u < 0.7 ? 1 : 0]); } }
            oval(b, CX, 65, 11.5, 3.4, (x, y, u, w) => { const r = u * u + w * w; return r > 0.82 ? BARK[1] : (r > 0.4 && r < 0.55) || r < 0.08 ? BARK[2] : BARK[3]; }); [[27, 66], [28, 68], [27, 70], [44, 67], [45, 69], [40, 68], [31, 69], [32, 72]].forEach((q, i) => { b.rect(q[0], q[1], 2, 2, MOSS[1 + i % 3]); });
            [[20, 72], [51, 71]].forEach(([x, y]) => { b.rect(x - 2, y, 5, 1, '#e4a860'); b.rect(x - 1, y - 1, 3, 1, '#f4cc8c'); b.rect(x - 1, y + 1, 3, 1, '#8a5a34'); });
        } else if (s === 'petala') {   // canteiro que cresceu sozinho sobre as pedras
            rock(b, 26, 73, 8, 5, P, 2, 1); rock(b, 47, 73, 8, 5, P, 3, 1); rock(b, 36, 70, 13, 7, P, 4, 1);
            const C = [['', '#d8487a', '#ff86a4', '#ffd0dc'], ['', '#e09a24', '#ffd04a', '#fff0a0'], ['', '#8a54d0', '#b98af0', '#ecdcff'], ['', '#c4cad8', '#f0f2f4', '#ffffff']]; for (let i = 0; i < 24; i++) { const x = 19 + R(h2(i, 1, 5) * 34), y = 66 + R(h2(i, 2, 5) * 10); if (b.get(x, y)) flower(b, x, y, C[i % 4], i % 4 === 1 ? '#a85a18' : null); }
        } else if (s === 'pena') {   // pedras gastas pelo vento e capim-pluma
            rock(b, 27, 71, 7, 7, P, 5, 0); rock(b, 45, 72, 8, 6, P, 6, 0); rock(b, 36, 70, 11, 5, P, 7, 0); for (let y = 66; y < 76; y += 3) for (let x = 24; x < 50; x++) if (b.get(x, y) && h2(x >> 2, y, 3) > 0.35) b.set(x, y, P[1]);
            [[17, 8], [20, 12], [23, 9], [50, 10], [53, 13], [56, 8]].forEach(([x, h], i) => { const d = i < 3 ? 1 : 1; for (let j = 0; j < h; j++) { const X = R(x + d * j * j * 0.03); b.set(X, 76 - j, j > h - 6 ? '#f0ecdc' : GR[2]); if (j > h - 5) b.set(X + 1, 76 - j, '#c8c0a4'); } });
        } else if (s === 'musgo') {   // rochedo coberto de musgo e samambaia
            rock(b, 23, 73, 7, 5, P, 8, 1); rock(b, 50, 73, 7, 5, P, 9, 1); rock(b, 36, 70, 14, 8, P, 10, 1); [[22, 70, -1], [27, 72, -1], [46, 72, 1], [51, 70, 1]].forEach(([x, y, d]) => { for (let i = 0; i < 6; i++) { const X = x + d * i, Y = y - 4 + ((i * i) >> 2); b.set(X, Y, MOSS[2]); if (i % 2) { b.set(X, Y - 1, MOSS[3]); b.set(X, Y + 1, MOSS[1]); } } });
        } else {   // roda de cogumelos em volta de uma poça que guarda a lua
            rock(b, 25, 71, 6, 4.5, P, 11, 1); rock(b, 47, 71, 6, 4.5, P, 12, 1); rock(b, 36, 68, 9, 4, P, 13, 1); oval(b, CX, 73, 13, 3.6, (x, y, u, w) => { const c = (u + 0.2) * (u + 0.2) * 3 + w * w; return u * u + w * w > 0.82 ? '#24304a' : c < 0.3 ? '#f4f0d8' : c < 0.45 ? '#8a94b8' : '#34466e'; });
            [[18, 76, 3], [23, 78, 2], [30, 79, 2], [42, 79, 2], [49, 78, 2], [54, 76, 3]].forEach(([x, y, r]) => { b.rect(x, y - r, 1, r + 1, '#e4dcd0'); for (let k = -r; k <= r; k++) { b.set(x + k, y - r, k < 0 ? '#a898d8' : '#7a68b0'); if (abs(k) < r) b.set(x + k, y - r - 1, '#cfc4f0'); } });
        }
        b.outline();
        /* beirada: capim da cor do chão, sem contorno, para o altar nascer do terreno em vez de ficar em cima dele */
        for (let i = 0; i < 150; i++) { const a = h2(i, 1, v) * PI, x = R(CX + cos(a) * (27 + h2(i, 2, v) * 8)), y = R(76 + sin(a) * 4 - h2(i, 3, v) * 3), h = 1 + R(h2(i, 4, v) * 3); for (let j = 0; j < h; j++) b.set(x + (j > 1 ? (i % 3) - 1 : 0), y - j, GR[min(3, (i % 2) + j)]); }
        for (let i = 0; i < 14; i++) { const x = 10 + R(h2(i, 7, v) * 52), y = 77 + R(h2(i, 8, v) * 4); b.set(x, y, i % 4 ? GR[3] : n.wing[1]); b.set(x + 1, y, GR[1]); }
        return b.canvas();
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

    /* ---------- ninfa: esguia, adulta, vestida de folhas compridas e cipó. f = quadro do balanço ---------- */
    const VINE = ['#24502c', '#3c7a38', '#62a844', '#a4dc70'];
    /* folha comprida que pende da cintura: some em ponta */
    const frond = (b, x, y, dx, len, w, P) => { for (let j = 0; j < len; j++) { const q = j / len, k = q < 0.55 ? w : q < 0.85 ? w - 1 : 1, X = x + dx * j; for (let i = 0; i < k; i++) b.set(R(X) + i - (k >> 1), y + j, P[k > 1 && i === 0 ? 3 : k > 1 && i === k - 1 ? 1 : 2]); } };
    function nymph(v, f, blink) {
        const b = new PX.Buf(W, H), n = N[v], s = n.st, Q = n.hair, D = n.dress, sk = PX.ramp(n.skin), a = f / FR * TAU, F = FEET, sway = (y, k) => sin(a - y * 0.22) * k, top = F - 42, hx = CX - 3;
        /* cabelo solto atrás */
        for (let j = 0; j < 25; j++) { const q = j / 24, w = s === 'musgo' ? 3.6 - q * 1.4 : 3.8 + sin(q * PI) * 1.5 - q * 2, o = sway(j, q * 2) + (s === 'pena' ? q * 6 : q * 1.5); for (let x = R(CX + 0.5 - w + o); x < R(CX + 0.5 + w + o); x++) { const u = (x - CX - o) / w; b.set(x, top + 2 + j, (x + (j >> 2)) % 3 === 0 ? Q[1] : u < -0.3 ? Q[2] : u > 0.5 ? Q[0] : Q[1]); } }
        /* pernas compridas e finas, uma um pouco dobrada, pés na ponta */
        const lg = (pts, c, d) => { for (let i = 1; i < pts.length; i++) { b.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c); if (d) b.line(pts[i - 1][0] + 1, pts[i - 1][1], pts[i][0] + 1, pts[i][1], d); } };
        lg([[CX + 1, F - 18], [CX + 2, F - 10], [CX + 1, F - 4]], sk[2], sk[1]); b.set(CX + 1, F - 3, sk[1]); b.set(CX + 1, F - 2, sk[1]);
        lg([[CX - 2, F - 18], [CX - 2, F - 9], [CX - 1, F - 3]], sk[3], sk[2]); b.set(CX - 1, F - 2, sk[2]); b.set(CX - 1, F - 1, sk[2]); b.set(CX - 1, F, sk[1]);
        [[-2, -8], [-1, -7], [0, -6], [-1, -4], [0, -3]].forEach((q, i) => b.set(CX + q[0], F + q[1], VINE[1 + i % 3])); [[3, -11], [2, -10], [2, -7], [1, -6]].forEach((q, i) => b.set(CX + q[0], F + q[1], VINE[1 + i % 2]));   // cipó enrolado
        /* pescoço, ombros e corpete fechado de folhas, com a cintura fina */
        b.rect(CX, F - 34, 2, 2, sk[1]); b.rect(CX - 2, F - 33, 6, 1, sk[2]); b.rect(CX - 3, F - 32, 8, 1, sk[2]); b.set(CX - 3, F - 32, sk[3]); b.set(CX + 4, F - 32, sk[1]);
        [[-2, 6], [-2, 6], [-2, 6], [-2, 6], [-1, 5], [-1, 4], [-1, 4], [-2, 5]].forEach(([x, w], j) => { for (let i = 0; i < w; i++) { const u = i / (w - 1); let c = u < 0.25 ? D[3] : u < 0.7 ? D[2] : D[1]; if ((i + j) % 3 === 0) c = u < 0.6 ? VINE[2] : VINE[1]; if ((i * 2 + j) % 5 === 4) c = D[1]; b.set(CX + x + i, F - 31 + j, c); } });
        b.set(CX - 2, F - 32, VINE[2]); b.set(CX - 1, F - 33, VINE[1]); b.set(CX + 3, F - 32, VINE[1]); b.set(CX + 2, F - 33, VINE[0]);   // alças de cipó
        /* saia de folhas em camadas até o joelho, com cipós soltos */
        const y0 = F - 24, sh = (P, k) => P.map((c) => PX.mix(c, '#1a1c30', k)), DK = sh(D, 0.28), GK = sh(VINE, 0.2), fr = (list, P1, P2) => list.forEach(([x, dx, len, w], i) => frond(b, CX + x, y0, dx + sway(i * 3, 0.05), len, w, i % 2 ? P2 : P1));
        fr([[-2, -0.36, 11, 3], [3, 0.36, 12, 3], [-1, -0.12, 13, 3], [2, 0.14, 13, 3], [1, 0, 13, 3]], DK, GK); fr([[-2, -0.24, 10, 3], [3, 0.24, 10, 3], [0, -0.05, 11, 3], [2, 0.1, 10, 3], [1, 0, 8, 3]], D, s === 'folha' || s === 'musgo' ? D : VINE);
        [[-3, -0.34, 17], [4, 0.3, 19]].forEach(([x, dx, l], i) => { for (let j = 0; j < l; j++) { const X = R(CX + x + dx * j * 0.8 + sway(j, j * 0.07)); b.set(X, y0 + j, VINE[1 + (j >> 1) % 2]); if (j > 4 && j % 5 === 0) { b.set(X + (i ? 1 : -1), y0 + j, VINE[3]); b.set(X + (i ? 1 : -1), y0 + j + 1, VINE[2]); } } b.set(R(CX + x + dx * l * 0.8 + sway(l, l * 0.07)), y0 + l, n.wing[1]); });
        for (let i = 0; i < 6; i++) b.set(CX - 2 + i, y0 - 1 + (i > 1 && i < 5 ? 1 : 0), VINE[i % 2 ? 3 : 1]); flower(b, CX - 2, y0, ['', n.wing[0], n.wing[1], n.wing[2]], n.wing[2]);   // cinto de cipó com uma flor
        /* braços finos: um aberto para o lado, o outro erguido com a luz */
        const up = R(sin(a) * 0.8), arm = (pts, c) => { for (let i = 1; i < pts.length; i++) b.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c); };
        arm([[CX + 5, F - 31], [CX + 8, F - 26], [CX + 12, F - 24 + up]], sk[2]); b.set(CX + 13, F - 25 + up, sk[3]); b.set(CX + 5, F - 30, sk[1]); b.set(CX + 7, F - 28, VINE[2]); b.set(CX + 9, F - 26, VINE[3]); b.set(CX + 10, F - 24 + up, VINE[1]);
        arm([[CX - 4, F - 31], [CX - 8, F - 29], [CX - 12, F - 35 - up]], sk[3]); b.set(CX - 13, F - 36 - up, sk[3]); b.set(CX - 5, F - 30, VINE[2]); b.set(CX - 7, F - 29, VINE[1]); b.set(CX - 10, F - 32, VINE[3]);
        /* rosto */
        b.map(['..sSs..', '.sSSSs.', 'sSSSSSk', 'sSSSSSk', 'sSSSSSk', 'sSSSSSk', '.sSSSk.', '..ssk..'], hx, top, { s: sk[2], S: sk[3], k: sk[1] });
        if (blink) { b.rect(hx + 1, top + 4, 2, 1, sk[0]); b.rect(hx + 4, top + 4, 2, 1, sk[0]); } else [1, 4].forEach((x) => { b.rect(hx + x, top + 3, 2, 1, '#2a1620'); b.set(hx + x, top + 4, '#f4ecec'); b.set(hx + x + 1, top + 4, n.eye); });
        b.set(hx + 3, top + 6, '#c04858'); b.set(hx + 1, top + 5, PX.mix(sk[2], '#e8506a', 0.2)); b.set(hx + 5, top + 5, PX.mix(sk[2], '#e8506a', 0.2));
        b.set(hx - 1, top + 4, sk[2]); b.set(hx - 2, top + 3, sk[2]); b.set(hx - 3, top + 2, sk[3]); b.set(hx + 7, top + 4, sk[1]); b.set(hx + 8, top + 3, sk[1]); b.set(hx + 9, top + 2, sk[2]);   // orelhas compridas
        ['..qQQq...', '.qQQqqq..', 'qQQqqqqp.', 'qQq.qqqp.', 'qq....qp.', 'q......p.'].forEach((r, j) => { for (let i = 0; i < 9; i++) { const c = { q: Q[2], Q: Q[3], p: Q[1] }[r[i]]; if (c) b.set(hx - 1 + i, top - 2 + j, c); } });
        for (let j = 0; j < 9; j++) { const o = sway(j, j * 0.07); b.set(R(hx - 1 + o), top + 4 + j, Q[2]); if (j < 6) b.set(R(hx + 7 + o), top + 4 + j, Q[1]); }
        if (s === 'musgo') { for (let j = 0; j < 17; j++) { const x = R(CX + 4 + sway(j, 0.5)); b.set(x, top + 7 + j, Q[j % 3 === 2 ? 0 : 3]); b.set(x + 1, top + 7 + j, Q[j % 3 === 0 ? 1 : 2]); } }
        /* coroa: um cipó trançado e o que nasce nele */
        for (let i = 0; i < 7; i++) b.set(hx + i, top - (i > 1 && i < 5 ? 1 : 0), VINE[i % 2 ? 3 : 1]); const P0 = ['', n.wing[0], n.wing[1], n.wing[2]];
        if (s === 'folha') for (const d of [-1, 1]) { const x = CX + (d < 0 ? -2 : 3); b.line(x, top - 1, x + d * 3, top - 6, BARK[2]); b.line(x + d * 2, top - 4, x + d * 5, top - 5, BARK[1]); leaf(b, x + d * 3, top - 6, d * 0.6, -0.6, 3, MOSS); b.set(x + d * 5, top - 6, MOSS[3]); }
        else if (s === 'petala') [[0, 0], [3, -1], [6, 0]].forEach(([x, y], i) => flower(b, hx + x, top + y, i === 1 ? ['', '#e09a24', '#ffd04a', '#fff0a0'] : P0, i === 1 ? '#a85a18' : null));
        else if (s === 'pena') [[-1, -1], [7, 1]].forEach(([x, d]) => { for (let i = 0; i < 6; i++) { b.set(hx + x + d * (i >> 1), top + 1 - i, '#ffffff'); b.set(hx + x + d * (i >> 1) + d, top + 1 - i, '#a0b8dc'); } });
        else if (s === 'lua') [[-1, -5], [-2, -4], [-2, -3], [-1, -2], [0, -2], [1, -3], [-1, -4], [-1, -3]].forEach((q) => b.set(CX + 1 + q[0], top + q[1], '#fff6d8'));
        else flower(b, hx + 3, top - 1, s === 'agua' ? ['', '#d88ab0', '#ffd0e0', '#ffffff'] : ['', '#c88a34', '#ffd27a', '#fff0c0'], '#ffd84a');
        b.outline(); return b.canvas();
    }

    /* ---------- irmãs que voam em volta: as mesmas proporções da ninfa, menores; o corpo se inclina e as pernas ficam para trás no rumo do voo (direita) ---------- */
    const SW = 40, SH = 44, KIN = [null, [2, 6], [3, 5], [1, 4], [6, 1], [2, 3], [4, 1]];   // de quem cada irmã puxou o cabelo e a pele
    function sister(v, i, wf, f) {
        const b = new PX.Buf(SW, SH), n = N[v], k = N[KIN[v][i]], Q = k.hair, D = n.dress, sk = PX.ramp(k.skin), a = f / FR * TAU, C = 21, T = 9, at = (y) => R(C - Math.pow(max(0, y - T - 5), 1.25) * 0.16), wv = (j, m) => R(sin(a - j * 0.4) * m);
        for (const d of [-1, 1]) [[0.95 - wf * 0.75, 14, 3], [-0.25 - wf * 0.4, 9, 2.2]].forEach(([an, len, wd]) => { const kk = d > 0 ? 0.85 : 1; for (let q = 0; q <= len; q += 0.5) { const e = wd * Math.pow(sin(PI * min(1, q / len * 0.92 + 0.06)), 0.75); for (let j = -e; j <= e; j += 0.5) b.set(R(C - 1 + d * (1 + (cos(an) * q + sin(an) * j) * kk)), R(T + 10 - sin(an) * q + cos(an) * j), n.wing[abs(j) > e - 0.9 || q > len - 1 ? 0 : abs(j) < 0.5 ? 2 : 1]); } });
        for (let j = 0; j < 17; j++) { const w = j < 9 ? 4 : j < 14 ? 3 : 2, x = C - 3 - R(j * j * 0.028) + (j > 5 ? wv(j, 0.9) : 0); for (let q = 0; q < w; q++) b.set(x + q, T + j, Q[q === 0 ? 2 : q === w - 1 ? 0 : 1]); if (j < 7) b.set(C + 3, T + 1 + j, Q[1]); }   // cabelo
        for (let j = 0; j < 9; j++) { const y = T + 21 + j; b.set(at(y), y, sk[j > 6 ? 1 : 2]); if (j < 7) b.set(at(y) - 2 - (j > 3 ? 1 : 0), y - 1, sk[1]); if (j === 3 || j === 5) b.set(at(y), y, VINE[3]); }   // pernas
        b.rect(C, T + 6, 1, 2, sk[1]); b.rect(C - 2, T + 7, 5, 1, sk[2]);
        for (let j = 0; j < 7; j++) { const y = T + 8 + j, w = j < 4 ? 4 : 3, x = at(y) - 2 + (j < 4 ? 0 : 1); for (let q = 0; q < w; q++) b.set(x + q, y, (q + j) % 3 === 0 ? VINE[2] : D[q === 0 ? 3 : q === w - 1 ? 1 : 2]); }   // corpete de folhas
        [[-2, 9, D], [2, 8, D], [-1, 10, VINE], [1, 9, VINE], [0, 10, D]].forEach(([dx, l, P], m) => { for (let j = 0; j < l; j++) { const y = T + 15 + j, x = at(y) + R(dx * (0.5 + j * 0.13)) + (j > 5 ? wv(j + m, 0.7) : 0); b.set(x, y, P[j % 4 === 1 ? 3 : 2]); if (j < l - 3) b.set(x + 1, y, P[1]); } });   // saia
        for (let j = 0; j < 11; j++) b.set(at(T + 15 + j) - 3 - (j >> 2) + wv(j, 0.8), T + 15 + j, VINE[j % 4 === 3 ? 3 : 1]);
        b.line(C + 3, T + 8, C + 6, T + 10, sk[2]); b.line(C + 6, T + 10, C + 9, T + 7 + wv(2, 1), sk[2]); b.line(C - 3, T + 8, C - 6, T + 12, sk[1]); b.line(C - 6, T + 12, C - 8, T + 14, sk[1]); b.set(C + 5, T + 9, VINE[2]); b.set(C + 10, T + 6 + wv(2, 1), n.wing[2]);   // braços
        b.map(['.sSs.', 'sSSSs', 'sSSSk', 'sSSSk', '.sSk.', '..k..'], C - 2, T + 1, { s: sk[2], S: sk[3], k: sk[1] }); b.set(C - 1, T + 3, k.eye); b.set(C + 1, T + 3, k.eye); b.set(C - 1, T + 2, '#2a1620'); b.set(C + 1, T + 2, '#2a1620'); b.set(C, T + 5, '#c04858');
        b.map(['.QQQq.', 'QQqqqq', 'q...qq'], C - 3, T - 1, { Q: Q[3], q: Q[2] }); b.set(C - 4, T + 2, sk[2]); b.set(C + 3, T + 3, sk[2]); b.set(C + 4, T + 2, sk[2]); for (let q = 0; q < 5; q++) b.set(C - 2 + q, T, VINE[q % 2 ? 3 : 1]); b.set(C, T - 1, n.wing[1]);
        b.outline(); return b.canvas();
    }

    const cache = new Map(); function get(k, make) { let c = cache.get(k); if (!c) { c = make(); cache.set(k, c); } return c; }
    const halo = (v) => get('g' + v, () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32), m = COL[v]; r.addColorStop(0, m + 'aa'); r.addColorStop(0.5, m + '40'); r.addColorStop(1, m + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; });
    const ABERT = 6;
    function layers(v, t, ground) {
        const f = floor(((t * 0.45) % 1) * FR), fl = (sin(t * (v === 4 ? 2.6 : 3.6)) + 1) / 2, wf = min(ABERT - 1, floor(fl * ABERT)), bl = t % 4.3 < 0.13;
        return { altar: get('a' + v + (ground || ''), () => altar(v, ground)), wing: get('w' + v + wf, () => wings(v, wf / (ABERT - 1))), body: get('n' + v + f + (bl ? 'b' : ''), () => nymph(v, f, bl)), bob: R(sin(t * 1.5) * 1.6) };
    }
    /* desenha com o meio da base em (x, y); k = tamanho do pixel */
    function paint(g, x, y, v, t, k, solo, ground) {
        const L = layers(v, t, ground), X = R(x - CX * k), Y = R(y - (solo ? FEET : GY) * k), pre = g.imageSmoothingEnabled, A = g.globalAlpha; g.imageSmoothingEnabled = false;
        const put = (c, dy, a) => { g.globalAlpha = A * (a || 1); g.drawImage(c, X, Y + (dy || 0) * k, W * k, H * k); };
        if (!solo) { g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(x, y - 2 * k, 31 * k, 5 * k, 0, 0, TAU); g.fill(); put(L.altar); }
        const kin = solo ? [] : [0, 1].map((i) => orbit(v, i, t)); kin.forEach((q) => { if (q.back) fly(g, x, y, v, k, t, q); });
        const br = 0.75 + 0.25 * sin(t * 1.7), gr = 34 * k; g.globalAlpha = A * br; g.globalCompositeOperation = 'lighter'; g.drawImage(halo(v), X + CX * k - gr, Y + (FEET - 20) * k - gr, gr * 2, gr * 2); g.globalCompositeOperation = 'source-over';
        put(L.wing, L.bob, 0.86); put(L.body, L.bob);
        // luz do elemento na mão erguida
        const ox = X + (CX - 13) * k, oy = Y + (FEET - 38 + L.bob) * k, q = 5 + sin(t * 4) * 1; g.globalAlpha = A; g.globalCompositeOperation = 'lighter'; g.drawImage(halo(v), ox - q * 1.6 * k, oy - q * 1.6 * k, q * 3.2 * k, q * 3.2 * k); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ffffff'; g.fillRect(R(ox) - k, R(oy), k * 2, k); g.fillRect(R(ox), R(oy) - k, k, k * 3 - k); g.fillStyle = COL[v]; g.fillRect(R(ox) - k, R(oy) + k, k * 2, k);
        // o que gira em volta: gotas, folhas, pétalas, penas, pólen e vaga-lumes
        for (let i = 0; i < 11; i++) {
            const p = ((t * (0.1 + (i % 3) * 0.02) + i / 11) % 1), an = i * 2.4 + t * 0.7 + p * 3, rx = (17 + (i % 4) * 5) * k, px = R((x + cos(an) * rx) / k) * k, py = R((y - (solo ? -10 : 4) * k - p * 58 * k + sin(an) * 5 * k) / k) * k;
            g.globalAlpha = A * min(1, p * 5) * min(1, (1 - p) * 3); g.fillStyle = N[v].wing[i % 3]; const s = N[v].st;
            if (s === 'lua' || s === 'musgo') { g.globalAlpha *= 0.55 + 0.45 * sin(t * 5 + i * 2); g.fillStyle = s === 'lua' ? '#fff6b0' : '#ffe08a'; g.fillRect(px, py, k, k); } else if (s === 'agua') { g.fillRect(px, py, k, k * 2); } else { g.fillRect(px, py, k * 2, k); g.fillRect(px + (sin(an * 2) > 0 ? k : 0), py + k, k, k); }
        }
        g.globalAlpha = A; kin.forEach((q) => { if (!q.back) fly(g, x, y, v, k, t, q); }); g.imageSmoothingEnabled = pre;
    }
    /* volta das irmãs: elipse em torno do altar, cada uma do seu lado, subindo e descendo; atrás da ninfa na metade de cima */
    function orbit(v, i, t) { const a = t * 0.55 * (v % 2 ? 1 : -1) + i * PI + sin(t * 0.31 + i * 2) * 0.35, w = v % 2 ? 1 : -1; return { i, x: cos(a) * 37, y: -31 + sin(a) * 15 + sin(t * 1.3 + i * 2.4) * 4 + (i ? 6 : -4), back: sin(a) < 0, flip: -sin(a) * w < 0 }; }
    function fly(g, x, y, v, k, t, q) {
        const wf = min(3, floor((sin(t * 11 + q.i * 2) + 1) * 2)), f = floor(((t * 0.8 + q.i * 0.4) % 1) * FR), c = get('s' + v + q.i + wf + f, () => sister(v, q.i, wf / 3, f)), X = R((x + q.x * k) / k) * k, Y = R((y + q.y * k) / k) * k;
        g.save(); g.translate(X, Y); if (q.flip) g.scale(-1, 1); g.globalAlpha *= 0.4; g.globalCompositeOperation = 'lighter'; g.drawImage(halo(v), -14 * k, -14 * k, 28 * k, 28 * k); g.globalCompositeOperation = 'source-over'; g.globalAlpha /= 0.4; g.drawImage(c, -20 * k, -22 * k, SW * k, SH * k); g.restore();
    }
    function draw(ctx, o, t) { const v = max(1, min(6, o.v | 0)); paint(ctx, o.x + (o.w || 100) / 2, o.y + (o.h || 130) - 4, v, t + v * 1.3, U, false, o.ground); }
    function portrait(cv, v, t) { const g = cv.getContext('2d'), k = max(1, floor(min(cv.height / 62, cv.width / 52))); g.clearRect(0, 0, cv.width, cv.height); paint(g, R(cv.width / 2), R(cv.height / 2 + 22 * k), v, t, k, true); }
    root.NinfaArt = { draw, portrait, COL, paint, N };
})(typeof window !== 'undefined' ? window : globalThis);
