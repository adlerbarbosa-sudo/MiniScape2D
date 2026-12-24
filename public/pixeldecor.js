/* ============================================================
   MiniScape 2D - MÓVEIS E ENFEITES DOS MAPAS, pixel a pixel
   Bancos, mesas, vasos, canteiros, barris, caixotes, arbustos, flores, postes… O pixelbuild.js converte desenho liso em pixel art, e nas
   peças pequenas o traço fino vira borrão; estas são pintadas direto na grade (1 pixel da arte = 2 do mundo), com o tampo e a frente
   à vista, a mesma paleta das árvores e sombra no chão.
   • Só o desenho muda: tamanho, posição, colisão e mundo salvo são os mesmos. Modo Clássico: nada muda.
   • Não pesa: cada peça é pintada uma vez e fica guardada no cache do pixelbuild.js, como antes.
   API: PX.Decor.has(tipo) · look(peça) = modelo dela · make(tipo, larg, alt, medidas, peça, quadro, W, H, ox, oy) · ground(canvas, ...) = sombra de contato das demais peças
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, Art = root.Art; if (!PX || !PX.Buf || !Art) return;
    const abs = Math.abs, rnd = Math.round, sqrt = Math.sqrt, max = Math.max, min = Math.min, K = 0.65;   // 1.3 (escala da decoração no mundo) / 2 (tamanho do pixel)
    const h2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    /* rampas: [funda, sombra, base, luz] */
    const WOOD = ['#40261a', '#6e4426', '#99683a', '#c9955a'], DARKW = ['#2e1c16', '#4e3020', '#6e4629', '#8f6238'], PALE = ['#6a4526', '#a07040', '#cfa064', '#f0cf94'],
        STONE = ['#4b4d5e', '#757a8b', '#a1a6b3', '#d3d8de'], IRON = ['#1d1b28', '#343241', '#565666', '#9092a4'], CLAY = ['#5e2a24', '#96482f', '#c86f43', '#eb9f6a'],
        LEAF = ['#1d4a2a', '#2f7a3a', '#4fae48', '#8fd86a'], HEDGE = ['#173a22', '#2a6a32', '#45953f', '#7cc35a'], STRAW = ['#76501f', '#b58432', '#deb450', '#f8de8c'],
        PINK = ['#8a2a50', '#d8487a', '#ff86a4', '#ffc4d0'], PURP = ['#4a2a86', '#8a54d0', '#b98af0', '#e2ccff'], GOLD = ['#9a5a14', '#e09a24', '#ffd04a', '#fff0a0'], WHITE = ['#8a90a8', '#c4cad8', '#f0f2f4', '#ffffff'],
        RED = ['#6a1a24', '#b02e34', '#e4544a', '#ff9a80'], ORANGE = ['#8a3a10', '#cc6418', '#f49034', '#ffc470'], BLUE = ['#24407e', '#3c6cc0', '#6aa4ec', '#b8dcff'];

    /* ---------- pincéis ---------- */
    const B = PX.Buf.prototype;
    /* tábua deitada: fio de luz em cima, sombra embaixo e veios */
    function plank(b, x, y, w, h, P, seed) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let k = j === 0 ? 3 : j === h - 1 && h > 2 ? 1 : 2; if (k === 2 && h2((x + i) >> 2, y + j, seed || 1) > 0.72) k = 1; if (k === 3 && h2((x + i) >> 1, y, seed || 1) > 0.85) k = 2; b.set(x + i, y + j, P[k]); }
    }
    const post = (b, x, y, w, h, P) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.set(x + i, y + j, P[i === 0 ? 2 : i === w - 1 ? 0 : 1]); };
    const spans = (cy, ry, rx, fn) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) { const d = (y + 0.5 - cy) / ry; if (abs(d) < 1) { const w = rx * sqrt(1 - d * d); fn(y, w); } } };
    const oval = (b, cx, cy, rx, ry, c) => spans(cy, ry, rx, (y, w) => { for (let x = rnd(cx - w); x < rnd(cx + w); x++) b.set(x, y, typeof c === 'function' ? c(x, y, (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) : c); });
    /* corpo redondo: r(k) = meia largura do alto (0) ao pé (1); a base é curva; luz da esquerda, com um fio claro da borda direita */
    function round(b, cx, y0, y1, r, P, curve, seed) {
        for (let y = y0; y <= y1 + curve; y++) {
            const w = r(min(1, (y - y0) / max(1, y1 - y0)));
            for (let x = rnd(cx - w); x < rnd(cx + w); x++) { const u = (x + 0.5 - cx) / w; if (y > y1 + rnd(curve * sqrt(max(0, 1 - u * u)) - 0.15)) continue; let k = u < -0.72 ? 2 : u < -0.3 ? 3 : u < 0.2 ? 2 : u < 0.72 ? 1 : 0; if (((x + y) & 1) && ((u > 0.1 && u < 0.2) || (u > 0.62 && u < 0.72))) k--; if (seed && k === 2 && h2(x, y, seed) > 0.88) k = 1; b.set(x, y, P[k]); }
        }
    }
    /* folhagem: bolos de folhas com luz de cima, como a copa das árvores */
    function leaves(b, blobs, P, seed) {
        blobs.forEach((c, i) => oval(b, c[0], c[1], c[2], c[3] || c[2], (x, y, u, v) => {
            if (u * u + v * v > 1 - 0.2 * h2(x, y, seed + i)) return null; const l = -(u * 0.5 + v * 0.85) + (h2(x >> 1, y, seed) - 0.5) * 0.5; return P[l > 0.5 ? 3 : l > 0 ? 2 : l > -0.55 ? 1 : 0];
        }));
    }
    function bloom(b, x, y, P, big) {   // flor vista de cima: miolo e pétalas
        const mid = P === GOLD ? '#a85a18' : '#ffd84a';
        if (!big) { b.set(x, y, P[3]); b.set(x + 1, y, P[2]); b.set(x, y + 1, P[2]); b.set(x + 1, y + 1, P[1]); return; }
        b.set(x, y - 1, P[3]); b.set(x - 1, y, P[3]); b.set(x + 1, y, P[2]); b.set(x, y + 1, P[1]); b.set(x - 1, y - 1, P[2]); b.set(x + 1, y + 1, P[1]); b.set(x + 1, y - 1, P[2]); b.set(x - 1, y + 1, P[1]); b.set(x, y, mid);
    }
    const MIX = [[PINK, WHITE], [PURP, GOLD], [RED, GOLD]], mixOf = (o) => MIX[(o.id | 0) % 3];
    function crate(b, x, y, s, top, seed) {   // caixote: tampo de tábuas em cima, frente com moldura e travessa
        for (let j = 0; j < top; j++) for (let i = 0; i < s; i++) b.set(x + i, y + j, j === 0 ? PALE[3] : i % 4 === 3 ? WOOD[1] : h2(x + i, y + j, seed) > 0.8 ? WOOD[3] : PALE[2]);
        const t = y + top, h = s - 2; for (let j = 0; j < h; j++) for (let i = 0; i < s; i++) b.set(x + i, t + j, j % 3 === 2 ? DARKW[1] : h2((x + i) >> 1, t + j, seed) > 0.75 ? WOOD[1] : DARKW[3]);
        for (let i = 2; i < s - 2; i++) { const j = rnd((i - 2) / (s - 5) * (h - 5)) + 2; b.set(x + i, t + j, WOOD[3]); b.set(x + i, t + j + 1, WOOD[1]); }
        for (let i = 0; i < s; i++) { b.set(x + i, t, WOOD[3]); b.set(x + i, t + 1, WOOD[2]); b.set(x + i, t + h - 2, WOOD[2]); b.set(x + i, t + h - 1, WOOD[0]); }
        for (let j = 0; j < h; j++) { b.set(x, t + j, WOOD[3]); b.set(x + 1, t + j, WOOD[2]); b.set(x + s - 2, t + j, WOOD[2]); b.set(x + s - 1, t + j, WOOD[0]); }
        [[1, 1], [s - 2, 1], [1, h - 2], [s - 2, h - 2]].forEach((p) => b.set(x + p[0], t + p[1], IRON[3]));
    }
    function wheel(b, cx, cy, r) { oval(b, cx, cy, r, r, (x, y, u, v) => { const d = sqrt(u * u + v * v) * r; if (d > r - 1.6) return u + v < 0 ? WOOD[2] : WOOD[1]; if (d < 1.6) return IRON[3]; return abs(u) < 0.6 / r * 1.4 || abs(v) < 0.6 / r * 1.4 || abs(abs(u) - abs(v)) < 0.14 ? WOOD[1] : '#1e1420'; }); }

    /* ---------- peças: (0, 0) = canto da caixa da peça; a última linha encosta no chão ---------- */
    const D = {
        bench(b) {
            [4, 25].forEach((x) => post(b, x, 12, 2, 4, IRON));   // pés de trás
            [2, 27].forEach((x) => post(b, x, 0, 2, 18, IRON));
            plank(b, 0, 0, 31, 3, WOOD, 3); plank(b, 0, 4, 31, 3, WOOD, 5);
            for (let j = 0; j < 6; j++) for (let i = 0; i < 31; i++) b.set(i, 8 + j, j === 2 || j === 5 ? WOOD[0] : j % 3 === 0 ? PALE[2] : h2(i >> 2, j, 9) > 0.7 ? WOOD[2] : WOOD[3]);   // assento visto de cima
            for (let i = 0; i < 31; i++) b.set(i, 13, WOOD[1]);
            [1, 28].forEach((x) => { b.rect(x, 7, 2, 1, IRON[3]); b.rect(x, 8, 2, 4, IRON[1]); b.set(x, 8, IRON[2]); });
            [[3, 1], [3, 5], [27, 1], [27, 5]].forEach((p) => b.set(p[0], p[1], IRON[3]));
        },
        planter(b, o) {
            const M = mixOf(o); round(b, 8, 13, 18, (k) => 6 - k * 1.8, CLAY, 1); oval(b, 8, 12, 7.5, 2.6, '#3a2018'); for (let x = 1; x < 15; x++) { const u = (x - 7.5) / 7, y = 12 + rnd(1.6 * sqrt(max(0, 1 - u * u))); b.set(x, y, CLAY[x < 7 ? 3 : 2]); b.set(x, y + 1, CLAY[x < 9 ? 2 : 1]); }
            for (let x = 4; x < 12; x += 2) b.set(x, 17, CLAY[x < 7 ? 3 : 1]);
            leaves(b, [[4, 9, 4.4, 3.8], [12, 9, 4.4, 3.8], [8, 6, 5.6, 5], [8, 10, 5, 3]], LEAF, 21);
            [[3, 8, 0], [8, 3, 0], [13, 7, 0], [8, 8, 1], [4, 4, 1], [12, 3, 1]].forEach((p) => bloom(b, p[0], p[1], M[p[2]], 1));
        },
        flowerbed(b, o) {
            const M = mixOf(o), W = 49; b.rect(1, 5, W - 2, 6, '#4a2e20');
            for (let i = 0; i < W; i++) { b.set(i, 5, STONE[2]); b.set(i, 10, STONE[3]); b.set(i, 11, STONE[2]); for (let j = 12; j < 18; j++) { const r = j > 14 ? 1 : 0, s = (i + r * 4) % 8; b.set(i, j, j === 14 || s === 7 ? STONE[0] : j === 17 ? STONE[1] : s === 0 || j === 12 || j === 15 ? STONE[2] : h2((i + r * 4) >> 3, r, 3) > 0.5 ? STONE[1] : '#8b909f'); } }
            for (let j = 5; j < 11; j++) { b.set(0, j, STONE[3]); b.set(W - 1, j, STONE[1]); }
            const bl = []; for (let i = 0; i < 8; i++) bl.push([4 + i * 5.9, 7 - (i % 2), 4.2, 3.6]); leaves(b, bl, LEAF, 40);
            for (let i = 0; i < 8; i++) { bloom(b, 4 + i * 6, 3 + (i % 2), M[i % 2], 1); if (i < 7) bloom(b, 7 + i * 6, 8 - (i % 2), M[(i + 1) % 2], i % 2); }
        },
        hedge(b, o) {   // sebe aparada: tampo claro e frente em sombra
            const n = o.id | 0; for (let y = 1; y < 20; y++) for (let x = 0; x < 40; x++) {
                const e = min(x, 39 - x), cut = y < 4 ? [0, 4, 2, 1][y] : y > 17 ? 1 : 0; if (e < cut || (e === 0 && h2(1, y >> 1, x) > 0.6) || (y === 1 && h2(x >> 1, 1, n) > 0.55)) continue; const q = h2((x + (y >> 1) * 3) >> 2, y >> 1, 6 + n), f = h2(x, y, 11);
                let k = y < 9 ? (q > 0.55 ? 3 : 2) : y < 11 ? (q > 0.45 ? 2 : 1) : (q > 0.7 ? 2 : 1); if (f > 0.95) k = min(3, k + 1); else if (f < 0.05) k--; if (y > 16 && k) k--; if (x > 36 && k) k--; b.set(x, y, HEDGE[k]);
            }
            if (n === 3) [[6, 5], [15, 12], [22, 4], [31, 9], [35, 14], [10, 15], [26, 14]].forEach((p) => bloom(b, p[0], p[1], WHITE));
        },
        tavtable(b) {
            const stool = (cx) => { [cx - 3, cx + 2].forEach((x) => { b.rect(x, 17, 1, 7, WOOD[1]); }); b.rect(cx - 1, 18, 2, 7, WOOD[0]); b.rect(cx - 4, 16, 9, 2, WOOD[1]); b.rect(cx - 3, 18, 7, 1, WOOD[0]); b.rect(cx - 3, 13, 7, 4, PALE[2]); b.rect(cx - 4, 14, 9, 2, PALE[2]); b.rect(cx - 3, 13, 5, 1, PALE[3]); b.rect(cx - 4, 14, 3, 1, PALE[3]); b.rect(cx - 1, 15, 4, 1, WOOD[3]); }; stool(5); stool(31);
            round(b, 18, 13, 21, () => 2.4, DARKW, 0); plank(b, 12, 21, 12, 2, DARKW, 2); b.rect(12, 23, 2, 1, DARKW[0]); b.rect(22, 23, 2, 1, DARKW[0]);
            oval(b, 18, 10.5, 12, 5.6, (x, y, u) => WOOD[u < 0.1 ? 1 : 0]); oval(b, 18, 8.5, 12, 5.6, (x, y, u, v) => { const r = u * u + v * v; return r > 0.8 ? (v < 0 ? PALE[3] : WOOD[3]) : y % 3 === 0 ? WOOD[3] : h2(x >> 2, y, 4) > 0.75 ? WOOD[3] : PALE[2]; });
            const mug = (x, y) => { b.rect(x, y, 4, 4, GOLD[1]); b.rect(x, y, 1, 4, GOLD[2]); b.rect(x + 3, y, 1, 4, GOLD[0]); b.rect(x, y - 1, 4, 1, '#fff6dc'); b.set(x + 1, y - 2, '#ffffff'); b.set(x + 4, y + 1, GOLD[0]); b.set(x + 4, y + 2, GOLD[0]); }; mug(10, 6); mug(22, 5);
            oval(b, 17.5, 10.5, 4, 2, WHITE[2]); oval(b, 17.5, 9.5, 2.6, 1.6, CLAY[2]); b.set(16, 9, CLAY[3]); b.set(17, 9, CLAY[3]);
        },
        barrel(b) {
            round(b, 8.5, 3, 18, (k) => 6.6 + 1.9 * Math.sin(k * Math.PI), WOOD, 2);
            for (let y = 4; y < 21; y++) for (const x of [4, 8, 12]) if (b.get(x, y)) b.set(x, y, WOOD[x > 8 ? 0 : 1]);
            [6, 15].forEach((y) => { for (let x = 0; x < 17; x++) { const u = (x + 0.5 - 8.5) / 8.4, q = y + rnd(2 * sqrt(max(0, 1 - u * u))); if (b.get(x, q)) { b.set(x, q, IRON[u < -0.7 ? 2 : u < -0.2 ? 3 : u < 0.4 ? 2 : 1]); if (b.get(x, q + 1)) b.set(x, q + 1, IRON[u < 0.3 ? 1 : 0]); } } });
            oval(b, 8.5, 3, 7, 3.4, (x, y, u, v) => (v < 0 ? PALE[2] : PALE[3])); oval(b, 8.5, 3, 5.6, 2, (x, y) => (x % 4 === 0 ? WOOD[0] : y < 2 ? WOOD[1] : WOOD[2]));
        },
        crates(b) { crate(b, 15, 8, 13, 4, 5); crate(b, 0, 9, 14, 4, 2); crate(b, 6, -3, 13, 4, 8); },
        jars(b) {
            const jar = (cx, y, r, h, P, band) => { round(b, cx, y + 3, y + h - 1, (k) => (k < 0.45 ? 0.55 + 0.45 * Math.sin(k / 0.45 * 1.57) : 1 - (k - 0.45) * 0.75) * r, P, 1); for (let x = rnd(cx - r); x < cx + r; x++) { const q = y + rnd(h * 0.52); if (b.get(x, q) && P.includes(b.get(x, q))) { b.set(x, q, band[(x & 1) ? 2 : 1]); b.set(x, q + 1, band[(x & 1) ? 1 : 2]); } } round(b, cx, y + 2, y + 3, () => r * 0.45, P, 0); const a = rnd(cx - r * 0.6), l = rnd(r * 1.2); b.rect(a, y, l, 3, P[2]); b.rect(a, y, l, 1, P[3]); b.rect(a + 1, y + 1, l - 2, 1, '#2a1618'); b.rect(a + l - 1, y + 1, 1, 2, P[1]); };
            jar(7, 0, 6.6, 19, CLAY, STONE); jar(22.5, 1, 6, 18, ORANGE, RED); jar(15, 7, 5.6, 14, STRAW, BLUE);
        },
        bush(b, o) {
            const n = o.id | 0, f = n === 2; leaves(b, [[6, 11.5, 6, 5.4], [17, 11, 6, 5.8], [11.5, 7, 7.6, 6.4], [11.5, 13, 7.4, 4.8]], LEAF, n * 7);
            [[5, 9], [11, 4], [17, 8], [9, 11], [15, 13], [19, 12], [4, 13]].forEach((p, i) => { if (f) return i % 2 ? 0 : bloom(b, p[0], p[1], PINK, 1); if (n === 3 && i > 3 || i < (o.eaten | 0)) return;   // eaten: frutinhas que os bichos já comeram (wildlife.js)
                b.set(p[0], p[1], RED[2]); b.set(p[0] + 1, p[1], RED[1]); b.set(p[0], p[1] - 1, RED[3]); });
        },
        flowers(b, o) {   // touceira: a cor segue a regra antiga, então cada canteiro do mapa continua da cor que tinha
            const c = Math.floor(Art.hash((o.id || 1) * 2.1) * 4), P = [PINK, PURP, GOLD, WHITE][c], s = (o.id | 0) * 5, n = 3 + (c === 3 ? (o.id | 0) % 2 : 0), S = [];
            for (let i = 0; i < n; i++) S.push([2 + rnd((i + 0.3 + h2(i, 1, s) * 0.4) / n * 16), 2 + rnd(h2(i, 2, s) * 4), 10 + rnd(h2(i, 3, s) * 3)]);
            S.sort((p, q) => p[2] - q[2]).forEach((p, i) => {
                const [x, y, g] = p; for (let j = y; j <= g; j++) b.set(x, j, LEAF[j > g - 2 ? 0 : 1]); b.set(x - 1, g - 1, LEAF[2]); b.set(x - 2, g - 2, LEAF[2]); b.set(x + 1, g - 2, LEAF[2]); b.set(x + 2, g - 3, LEAF[3]); b.set(x - 1, g, LEAF[1]); b.set(x + 1, g, LEAF[1]);
                if (c === 1) { for (let j = 0; j < 5; j++) { b.set(x, y - 2 + j, P[j < 2 ? 3 : 2]); if (j) { b.set(x - 1, y - 2 + j, P[2]); b.set(x + 1, y - 2 + j, P[1]); } } }   // espiga
                else if (c === 0) { b.rect(x - 1, y - 1, 3, 3, P[2]); b.set(x - 1, y - 2, P[3]); b.set(x + 1, y - 2, P[2]); b.set(x - 1, y - 1, P[3]); b.set(x + 1, y + 1, P[1]); b.set(x + 1, y, P[1]); b.set(x, y - 1, P[1]); }   // tulipa
                else bloom(b, x, y, P, 1);
            });
        },
        lamp(b, o, f) {
            round(b, 5, 34, 37, (k) => 2.4 + k * 1.8, STONE, 1); round(b, 5, 14, 34, () => 1.5, IRON, 0); b.rect(3, 31, 4, 1, IRON[2]); b.rect(3, 20, 4, 1, IRON[2]); b.set(3, 20, IRON[3]); b.set(3, 31, IRON[3]);
            b.rect(4, 0, 2, 1, IRON[3]); b.rect(3, 1, 4, 1, IRON[2]); b.rect(1, 2, 8, 1, IRON[2]); b.rect(0, 3, 10, 1, IRON[1]); b.rect(1, 2, 3, 1, IRON[3]);
            b.rect(1, 4, 8, 8, '#f8b84a'); b.rect(2, 5, 6, 6, '#ffd878'); const u = [0, 1, 1, 0, 1, 0][f || 0], s = [0, 0, 1, 1, 0, 0][f || 0]; b.rect(3, 7 - u, 4, 4 + u, '#fff0b0'); b.rect(4 + s * 0, 6 - u, 2, 5 + u, '#ffffff'); b.set(s ? 5 : 4, 5 - u + 1, '#fff6d0');
            b.rect(1, 4, 1, 8, IRON[2]); b.rect(8, 4, 1, 8, IRON[0]); b.rect(0, 12, 10, 1, IRON[2]); b.rect(2, 13, 6, 1, IRON[1]);
        },
        woodpile(b) {
            const log = (cx, cy, i) => { oval(b, cx, cy, 4, 4, (x, y, u, v) => (u + v < -0.3 ? DARKW[3] : u + v < 0.7 ? DARKW[2] : DARKW[0])); oval(b, cx, cy, 2.9, 2.9, (x, y, u, v) => { const r = u * u + v * v; return r < 0.12 ? WOOD[2] : r > 0.42 && r < 0.72 ? PALE[1] : (u + v < 0 ? PALE[3] : PALE[2]); }); if (i % 3 === 1) b.line(cx, cy, cx + 2, cy - 1, WOOD[1]); };
            let n = 0; [[4, 4.5, 18], [3, 8.5, 11.5], [2, 12.5, 5]].forEach((r) => { for (let i = 0; i < r[0]; i++) log(r[1] + i * 8.2, r[2], n++); });
        },
        wheelbarrow(b) {
            [[23, 12], [21, 12]].forEach((p, i) => b.rect(p[0], p[1], i ? 1 : 2, 7, WOOD[i ? 0 : 1])); leaves(b, [[12, 5, 8, 3.4]], LEAF, 5);
            [[7, 4], [13, 2.6], [18.5, 4], [10, 6], [16, 6]].forEach((p) => { oval(b, p[0], p[1], 3.4, 2.8, (x, y, u, v) => ORANGE[u + v < -0.6 ? 3 : u > 0.5 ? 1 : abs(u) < 0.2 ? 1 : 2]); b.set(p[0], p[1] - 3, LEAF[1]); });
            for (let y = 7; y < 14; y++) { const k = (y - 7) / 6, a = rnd(2 + k * 3), z = rnd(23 - k * 2); for (let x = a; x < z; x++) b.set(x, y, y === 7 ? PALE[3] : y === 10 ? WOOD[0] : y === 13 ? WOOD[1] : h2(x >> 2, y, 2) > 0.7 ? WOOD[1] : WOOD[2]); }
            for (let i = 0; i < 9; i++) { b.set(22 + i, 9 - (i >> 2), WOOD[3]); b.set(22 + i, 10 - (i >> 2), WOOD[1]); } wheel(b, 5, 15.5, 4.6);
        },
        haystack(b) {
            for (let y = 1; y < 30; y++) { const k = (y - 1) / 28, w = 16.6 * Math.pow(Math.sin(min(1, k * 1.25 + 0.06) * 1.57), 0.62); for (let x = rnd(17 - w); x < rnd(17 + w); x++) { const u = (x - 17) / 17, l = -u * 0.55 - (k - 0.45) * 0.9 + (h2((x + (y >> 2)) >> 1, y >> 2, 3) - 0.5) * 0.9; b.set(x, y, STRAW[l > 0.42 ? 3 : l > -0.1 ? 2 : l > -0.62 ? 1 : 0]); } }
            for (let i = 0; i < 30; i++) { const x = rnd(3 + h2(i, 1, 7) * 27), y = rnd(6 + h2(i, 2, 7) * 20), c = STRAW[i % 3 ? 3 : 1]; if (b.get(x, y) && b.get(x + 1, y + 3)) { b.set(x, y, c); b.set(x, y + 1, c); b.set(x + 1, y + 2, c); } }
            [[0, 28], [33, 28], [2, 29], [31, 29], [17, 0], [14, 0]].forEach((p) => b.set(p[0], p[1], STRAW[2]));
        },
        sign(b) {
            post(b, 8, 2, 3, 24, DARKW); b.rect(8, 1, 3, 1, WOOD[3]);
            const arrow = (x, y, w, h, dir, P) => { for (let j = 0; j < h; j++) { const e = min(j, h - 1 - j), a = dir < 0 ? x - e : x, z = dir > 0 ? x + w + e : x + w; for (let i = a; i < z; i++) b.set(i, y + j, P[j === 0 ? 3 : j === h - 1 ? 1 : h2(i >> 2, y + j, 5) > 0.75 ? 1 : 2]); } for (let i = 2; i < w - 2; i++) if (h2(i, y, 8) > 0.25) b.set(x + i, y + (h >> 1), P[0]); b.set(x + 1, y + 1, IRON[3]); b.set(x + w - 1, y + 1, IRON[3]); };
            arrow(1, 3, 14, 7, 1, PALE); arrow(5, 13, 12, 6, -1, WOOD);
            [[6, 24], [7, 25], [11, 24], [12, 25], [13, 23]].forEach((p, i) => b.set(p[0], p[1], LEAF[1 + i % 3]));
        },
        stump(b) {
            round(b, 8.5, 4, 11, (k) => 6.4 + k * k * 1.8, DARKW, 2, 4); for (let y = 6; y < 13; y++) for (const x of [4, 9, 13]) if (h2(x, y, 2) > 0.3 && b.get(x, y)) b.set(x, y, DARKW[0]);
            oval(b, 8.5, 4, 7, 3.6, DARKW[3]); oval(b, 8.5, 4, 6, 2.8, (x, y, u, v) => { const r = u * u + v * v; return r < 0.1 || (r > 0.35 && r < 0.6) ? PALE[1] : u + v < 0 ? PALE[3] : PALE[2]; }); [[1, 11], [2, 12], [3, 12], [14, 12], [15, 11]].forEach((p, i) => b.set(p[0], p[1], LEAF[1 + i % 2]));
        },
        cart(b) {
            leaves(b, [[12, 5, 7, 4.6], [22, 3.5, 7.4, 4.8], [32, 5, 7, 4.6]], STRAW, 12);
            for (let i = 0; i < 9; i++) { b.set(38 + (i >> 1), 18 + i, WOOD[2]); b.set(39 + (i >> 1), 18 + i, WOOD[0]); }   // varal
            for (let y = 7; y < 21; y++) { const k = (y - 7) / 13, a = rnd(4 + k * 3), z = rnd(39 - k * 3), r = (y - 7) % 5; for (let x = a; x < z; x++) b.set(x, y, y === 7 ? PALE[3] : r === 4 ? WOOD[0] : r === 0 ? WOOD[3] : h2(x >> 2, y, 6) > 0.7 ? WOOD[1] : WOOD[2]); }
            [9, 21, 32].forEach((x) => { b.rect(x, 6, 2, 15, DARKW[2]); b.rect(x, 6, 1, 15, WOOD[3]); b.set(x, 9, IRON[3]); b.set(x, 18, IRON[3]); }); wheel(b, 14, 22, 7.6); wheel(b, 31, 23.5, 6.2);
        },
        mushrooms(b) {
            const cap = (cx, y, r, P, s) => { b.rect(cx - 1, y + 2, 3, s, '#f0e4c8'); b.rect(cx + 1, y + 2, 1, s, '#c4ac8c'); for (let j = 0; j < r; j++) { const w = rnd(r * sqrt(1 - Math.pow((r - 1 - j) / r, 2))); for (let i = -w; i <= w; i++) b.set(cx + i, y - r + 3 + j, P[j === r - 1 ? 1 : i < 0 && j < r / 2 ? 3 : i > w * 0.55 ? 1 : 2]); } b.set(cx - 1, y - r + 4, '#fff8ec'); b.set(cx + 1, y - r + 5, '#fff8ec'); b.set(cx - r + 2, y + 1, '#fff8ec'); };
            cap(12, 5, 3, PURP, 4); cap(5, 5, 5, RED, 5); cap(9, 9, 2, RED, 2); [[1, 11], [2, 12], [8, 12], [14, 11], [15, 10]].forEach((p, i) => b.set(p[0], p[1], LEAF[1 + i % 3]));
        }
    };

    /* ---------- estátuas: 1 = Sir Aldren, que derrubou Kharzul, o Dragão Negro (a cabeça dele está sob o pé); 2 = Rei Teodoro ----------
       Contornos em pontos, e não pixel a pixel: a mesma figura sai nítida no tamanho comum e no monumento de Pedralta. */
    const MARB = ['#565a72', '#8a8fa6', '#bfc3d0', '#f0f1f5'], VEIL = ['#3a3d54', '#5a5f78', '#7c829a', '#a4a9be'], ONYX = ['#0e0c18', '#231f38', '#423a60', '#7a70a4'], BONE = ['#5a4a42', '#a08c74', '#d8c8a4', '#fbf2d8'], STEEL = ['#3a4a6a', '#7c93b4', '#b8cbe0', '#f8fcff'], ROBE = ['#4a4e66', '#747990', '#9da2b4', '#c6cad6'], GILT = ['#74461a', '#b47a26', '#e6b444', '#fdeaa0'], SLATE = ['#22325e', '#36508c', '#5478b8', '#8fb0e0'];
    function statue(b, o, f, k) {
        const S = (v) => v * k, px = (x, y, c, w, h) => b.rect(rnd(S(x)), rnd(S(y)), max(1, rnd(S(w || 1))), max(1, rnd(S(h || 1))), c);
        /* chapa: polígono com luz da esquerda; o que já estava atrás ganha um fio escuro na beirada, para cada peça se destacar */
        const part = (pts, P, bias) => {
            const n = pts.length / 2, ys = pts.filter((_, i) => i % 2).map(S), rows = [];
            for (let y = Math.floor(min(...ys)); y <= Math.ceil(max(...ys)); y++) { const X = []; for (let i = 0; i < n; i++) { const x0 = S(pts[i * 2]), y0 = S(pts[i * 2 + 1]), j = (i + 1) % n, x1 = S(pts[j * 2]), y1 = S(pts[j * 2 + 1]), c = y + 0.5; if ((y0 <= c) !== (y1 <= c)) X.push(x0 + (c - y0) / (y1 - y0) * (x1 - x0)); } X.sort((p, q) => p - q); for (let i = 0; i + 1 < X.length; i += 2) if (rnd(X[i + 1]) > rnd(X[i])) rows.push([y, rnd(X[i]), rnd(X[i + 1])]); }
            const edge = (x, y) => { if (b.get(x, y)) b.set(x, y, P[0]); }; rows.forEach(([y, a, z]) => { edge(a - 1, y); edge(z, y); }); if (rows.length) { const t = rows[0], e = rows[rows.length - 1]; for (let x = t[1]; x < t[2]; x++) edge(x, t[0] - 1); for (let x = e[1]; x < e[2]; x++) edge(x, e[0] + 1); }
            rows.forEach(([y, a, z]) => { for (let x = a; x < z; x++) { const u = (x + 0.5 - a) / (z - a) + (bias || 0); b.set(x, y, P[z - a < 2 ? 2 : u < 0.36 ? 3 : u < 0.68 ? 2 : u < 0.9 ? 1 : 0]); } });
        };
        const ball = (cx, cy, rx, ry, P) => { const p = []; for (let i = 0; i < 14; i++) p.push(cx + Math.cos(i / 14 * 6.2832) * rx, cy + Math.sin(i / 14 * 6.2832) * ry); part(p, P); };
        const seam = (x0, y0, x1, y1, c) => b.line(S(x0), S(y0), S(x1), S(y1), c);
        // pedestal: degrau, bloco com placa e tampo visto de cima
        const slab = (x0, x1, y0, y1, top) => { for (let y = rnd(S(y0)); y < rnd(S(y1)); y++) for (let x = rnd(S(x0)); x < rnd(S(x1)); x++) { const t = y < rnd(S(y0 + top)), u = (x - S(x0)) / S(x1 - x0); b.set(x, y, t ? (y === rnd(S(y0)) ? '#ffffff' : STONE[3]) : y === rnd(S(y1)) - 1 ? STONE[0] : STONE[u < 0.12 ? 3 : u < 0.66 ? 2 : u < 0.9 ? 1 : 0]); } };
        slab(0, 26, 43, 48, 2); slab(3, 23, 36, 44, 0); slab(1.4, 24.6, 32, 36.6, 3);
        px(7, 38, GILT[0], 12, 5); px(7, 38, GILT[1], 12, 4); px(8, 38, GILT[2], 10, 4); px(8, 38, GILT[3], 10, 0.8); seam(10, 40, 15, 40, GILT[0]); if (k > 1.4) seam(9, 41, 13.4, 41, GILT[0]); [[1, 46.6], [2, 47], [3, 46], [22, 47], [23, 46.4], [24, 47]].forEach((p, i) => px(p[0], p[1], LEAF[1 + i % 3]));
        if (o.v === 2) {
            part([6.4, 10.4, 19.6, 10.4, 22, 22, 23.2, 34, 2.8, 34, 4, 22], VEIL); part([8.4, 12, 17.6, 12, 18.6, 34, 7.4, 34], ROBE);   // manto e túnica
            [[10, 22, 9.4, 33], [16, 22, 16.6, 33]].forEach((q) => seam(q[0], q[1], q[2], q[3], ROBE[0])); [[5.4, 17, 4.6, 32], [20.6, 17, 21.4, 32]].forEach((q) => seam(q[0], q[1], q[2], q[3], VEIL[0])); part([3, 32.2, 7.4, 32.2, 7.4, 34.2, 2.8, 34.2], MARB); part([18.6, 32.2, 23, 32.2, 23.2, 34.2, 18.6, 34.2], MARB);
            part([11.6, 21, 14.6, 21, 14.6, 32, 13.1, 35, 11.6, 32], STEEL); seam(13, 22, 13, 32, STEEL[1]);   // espada
            part([5.4, 11.4, 9, 11.4, 9.4, 17, 12.6, 18, 12.4, 21, 7, 20.6, 5, 17], MARB); part([20.6, 11.4, 17, 11.4, 16.6, 17, 13.4, 18, 13.6, 21, 19, 20.6, 21, 17], MARB, 0.15);
            part([8.6, 21.4, 17.6, 21.4, 17.6, 23, 8.6, 23], GILT); ball(13, 19.2, 2.4, 2, MARB); px(12, 19.4, MARB[1], 2.6, 0.6); ball(13, 16, 1.5, 1.4, GILT);
            part([5.8, 10, 9, 8.4, 17, 8.4, 20.2, 10, 19.6, 13.4, 15.4, 15.4, 10.6, 15.4, 6.4, 13.4], ['#8a8fa6', '#d6d9e2', '#f6f7fa', '#ffffff']); [[7.6, 11.6], [9.6, 13.4], [16.4, 13.4], [18.4, 11.6]].forEach((p) => px(p[0], p[1], ONYX[2], 0.7, 1));   // arminho
            part([8.8, 2.6, 17.2, 2.6, 17.4, 8.4, 15.6, 10, 10.4, 10, 8.6, 8.4], VEIL); ball(13, 5, 3.2, 3.6, MARB); part([9.8, 7.2, 11.6, 6.6, 14.4, 6.6, 16.2, 7.2, 15.8, 10.6, 13, 13.6, 10.2, 10.6], ['#7a7f96', '#c0c4d2', '#e6e8ee', '#ffffff']); seam(12, 8, 14, 8, VEIL[0]); seam(12, 9.4, 12.4, 11, '#a4a9be'); seam(14.4, 9, 14, 11, '#a4a9be');
            px(11, 4.9, ONYX[1]); px(14, 4.9, ONYX[1]); px(12.7, 5.2, MARB[1], 0.7, 1.2);
            part([9, 3.4, 8.2, -2, 10.6, 0.4, 13, -3.4, 15.4, 0.4, 17.8, -2, 17, 3.4], GILT); seam(9, 2.6, 16.6, 2.6, GILT[0]); px(12.6, 0.4, '#d8324a', 1, 1.4); [[8.2, -2.4], [12.6, -3.8], [17.2, -2.4]].forEach((p) => px(p[0], p[1], GILT[3])); return;
        }
        part([8, 10, 18, 10, 20.6, 17, 24.6, 23, 21.6, 25, 22, 30, 18, 28, 8, 32, 4.6, 30, 6, 20], VEIL); seam(7.6, 20, 6.6, 29, VEIL[0]); seam(20, 20, 20, 26, VEIL[0]);   // capa ao vento
        part([8.6, 21, 12.8, 21, 12.4, 33.6, 7, 33.6, 7.6, 31.6, 8.4, 30], MARB); part([13, 21, 17.2, 20.6, 19.4, 23.5, 19.4, 26, 22, 26.6, 22, 28.4, 16, 28.4, 15.8, 25], MARB, 0.1); seam(8.6, 26.4, 12.2, 26.4, MARB[0]); px(9.6, 25, '#ffffff', 1.4, 1); px(15.6, 23.6, '#ffffff', 1.4, 1);   // pernas
        // cabeça de Kharzul, de lado, com a bota em cima: chifre, crânio, boca aberta com presas e olho aceso
        part([23, 29.5, 24.6, 24, 29.6, 19.6, 28.8, 25, 27, 30], BONE); part([15, 36.4, 19, 35, 26, 35.4, 23.4, 39.2, 15.6, 38.8], ONYX, 0.2); part([14.6, 34, 20, 34, 22, 36, 15.4, 36.8], ['#3a0e18', '#5a1624', '#7a2030', '#9a2c3a']);
        part([12.8, 33.6, 13.6, 31.2, 17.6, 30.4, 20, 28, 25.4, 28, 28, 31.4, 27, 36.6, 21.6, 36, 19, 34.4, 13, 34.6], ONYX); [14, 16.4].forEach((x) => { px(x, 34.6, '#fff6e0', 1, 1.5); }); px(17, 36.2, '#fff6e0', 0.9, 1); px(19, 31, '#ffd23a', 2, 1.3); px(19.9, 31, ONYX[0], 0.6, 1.3); px(13.6, 32.2, ONYX[0]); seam(18.6, 30, 21.6, 30, ONYX[3]); [[24, 31], [25.4, 33], [23.4, 33.6]].forEach((p) => px(p[0], p[1], ONYX[3]));
        part([8, 10, 18, 10, 17.6, 15, 16.6, 19.4, 9.4, 19.4, 8.4, 15], MARB); part([8.8, 19.6, 17.2, 19.6, 18, 24, 15.4, 23, 13, 25, 10.6, 23, 8, 24], MARB); seam(13, 11.4, 13, 18, MARB[1]); seam(9.6, 15.6, 16.4, 15.6, MARB[1]); part([9, 18.4, 17, 18.4, 17, 20.2, 9, 20.2], GILT);
        part([3.9, 0.4, 3.9, -11, 5.3, -13.4, 6.6, -11, 6.6, 0.4], ['#8a8fa6', '#cfd6e2', '#f4f7fb', '#ffffff'], 0.1); part([5.2, 12.6, 9.4, 11, 7.4, 3, 3.8, 3.4], MARB); ball(5.5, 3.4, 1.9, 1.7, MARB); part([2, 0.2, 8.6, 0.2, 8.6, 1.7, 2, 1.7], GILT); px(4.8, 5, GILT[1], 1, 1);   // braço e espada
        ball(8, 11.4, 2.9, 2.5, MARB); ball(18.2, 11.4, 2.9, 2.5, MARB);
        part([15.6, 12.6, 20.4, 11.8, 25, 12.6, 25, 18, 23.4, 21.6, 20.3, 24.2, 17.2, 21.6, 15.6, 18], GILT); part([16.8, 13.8, 20.4, 13, 23.8, 13.8, 23.8, 17.8, 22.6, 20.8, 20.3, 22.6, 18, 20.8, 16.8, 17.8], SLATE); px(19.8, 13.6, GILT[3], 1.2, 8.4); px(17.2, 16.2, GILT[3], 6.4, 1.2);   // escudo
        part([13, 1.4, 13.4, -2.4, 16.4, -3.2, 19.4, -0.6, 20.4, 4.6, 18.4, 6.6, 17.6, 2.8, 15, 1], ['#6a1a24', '#a02c34', '#cc4644', '#f08a78']);   // penacho
        part([9.6, 4, 10.8, 1, 13, 0, 15.2, 1, 16.6, 4, 16.2, 9, 13, 10.6, 10, 9], MARB); px(10.4, 5, '#1c1a2a', 5, 1.1); px(12.4, 5, MARB[2], 0.8, 1); seam(13, 6.6, 13, 9.6, MARB[1]); [[11, 7.6], [14.6, 7.6]].forEach((p) => px(p[0], p[1], MARB[0], 0.7, 0.7)); seam(10.6, 3.6, 15.4, 3.6, GILT[2]);
    }
    D.statue = statue;
    /* sem modelo escolhido no editor (tecla R): Sir Aldren; nas cidades, par de estátuas na mesma linha tem o cavaleiro à esquerda e o rei à direita */
    const looks = new WeakMap();
    function look(o) {
        if (o.kind !== 'statue') return o.v || 0; if (o.v) return (o.v - 1) % 2 + 1; let c = looks.get(o); if (c && c.x === o.x && c.y === o.y) return c.v; let v = 1;
        try { if (root.Towns && Towns.H && Towns.H[currentMap] && (o.w || 0) < 80) for (const q of gameMaps[currentMap].entities) if (q && q !== o && q.kind === 'statue' && q.active !== false && abs(q.y - o.y) < 12 && o.x > q.x && o.x - q.x < 400) { v = 2; break; } } catch (e) { }
        looks.set(o, { x: o.x, y: o.y, v }); return v;
    }

    /* ---------- acabamento ---------- */
    const FLAT = { flowers: 1, mushrooms: 1 }, NATIVE = {}, SLIM = {};   // FLAT: sem sombra redonda · SLIM: sombra mais estreita que a peça · NATIVE: a peça se pinta já no tamanho final, sem esticar pixel
    /* sombra de contato: só pinta onde está vazio, um degrau só, como a das casas e árvores */
    function shade(d, w, h, cx, base, rx) {
        const ry = max(2, min(4.5, rx * 0.2)), cy = base - 0.5; for (let y = max(0, Math.floor(cy - ry)); y < min(h, cy + ry + 1); y++) for (let x = max(0, Math.floor(cx - rx)); x < min(w, cx + rx + 1); x++) { const i = (y * w + x) * 4, u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; if (!d[i + 3] && u * u + v * v < 1) { d[i] = 16; d[i + 1] = 10; d[i + 2] = 26; d[i + 3] = 84; } }
    }
    /* planta em cima da neve, da areia...: a folhagem puxa para a cor do chão, e a neve assenta em cima dela (rooted.js) */
    function soiled(s, q) {
        const src = s.p.slice(), at = (x, y) => (y < 0 ? null : src[y * s.w + x]), to = {}; if (q.a) [LEAF, HEDGE].forEach((P) => { const T = root.Rooted.tint(P, q); P.forEach((c, i) => { to[c] = T[i]; }); });
        for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
            const c = at(x, y); if (!c) continue; if (to[c]) s.p[y * s.w + x] = to[c]; if (!q.s) continue; let up = 0; while (up < 4 && at(x, y - up - 1)) up++;
            const n = h2(x >> 1, y >> 1, 5); if (up < 1 + rnd(h2(x >> 1, 3, 9) * q.s) || ((c === LEAF[3] || c === HEDGE[3]) && n < 0.5)) s.p[y * s.w + x] = up > 1 && n > 0.6 ? '#cfdfee' : '#f4f9ff';
        }
    }
    function make(kind, ow, oh, d, o, f, W, H, ox, oy) {
        const w = max(1, Math.ceil(W / 2)), h = max(1, Math.ceil(H / 2)), z = kind === 'statue' ? max(0.5, min(ow / d.w, oh / d.h) / 2 / K) : 1, dw = NATIVE[kind] ? ow / 2 : d.w * K * z, dh = NATIVE[kind] ? oh / 2 : d.h * K * z,   // z: peça de contornos é pintada já no tamanho final
            kx = ow / 2 / dw, ky = oh / 2 / dh, same = abs(kx - 1) < 0.06 && abs(ky - 1) < 0.06, X = rnd(ox / 2), Y = rnd(oy / 2), M = Math.ceil((kind === 'statue' ? 15 : 8) * z);
        const s = new PX.Buf(rnd(dw) + M * 2, rnd(dh) + M * 2), set = s.set, off = Object.create(s);   // pinta com folga em volta (galho e flor passam um pouco da caixa)
        off.set = (x, y, c) => set.call(s, rnd(x) + M, rnd(y) + M, c); off.get = (x, y) => s.get(rnd(x) + M, rnd(y) + M); D[kind](off, o, f || 0, z, rnd(dw), rnd(dh)); if (o.soil) soiled(s, o.soil);
        const b = new PX.Buf(w, h), base = Y + rnd(oh / 2), sb = rnd(dh);
        if (same) { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) b.set(x - M + X, y - M - sb + base, s.p[y * s.w + x]); }
        else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.set(x, y, s.get(Math.floor((x + 0.5 - X) / kx) + M, Math.floor((y + 0.5 - base) / ky) + sb + M));   // peça esticada no editor
        const c = document.createElement('canvas'), im = b.outline().canvas().getContext('2d').getImageData(0, 0, w, h); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });   // mesmo tipo de canvas do pixelize: o OffscreenCanvas do Buf custava mais para copiar na tela a cada quadro
        const ft = d.foot && d.foot[2] < 0.5 ? d.foot : [0, 0, 1, 1];   // mastro: a sombra fica no pé, e não no meio da bandeira
        if (!FLAT[kind]) shade(im.data, w, h, X + ow * (ft[0] + ft[2]) / 4 + 1, base, ow * (ft[2] - ft[0]) / 4 * (SLIM[kind] || 1) + 2); g.putImageData(im, 0, 0); return c;
    }
    /* peças que seguem com o desenho convertido também ganham a sombra; muros, bocas de caverna e o que fica na água, não */
    const NOSHADE = new Set(['wall_h', 'wall_v', 'fence_h', 'fence_v', 'castle_wall', 'castle_top', 'tomb', 'minegate', 'cavemouth', 'ruinarch', 'craterrim', 'boat', 'lava', 'reeds', 'bunting', 'clothesline', 'well', 'noticeboard', 'fountain']);
    function ground(c, kind, d, ow, oh, ox, oy) {
        if (!d.solid || d.wall || NOSHADE.has(kind)) return c; const f = d.foot || [0, 0, 1, 1], g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height);
        shade(im.data, c.width, c.height, (ox + ow * (f[0] + f[2]) / 2) / 2 + 1, (oy + oh * min(1, f[3])) / 2, ow * (f[2] - f[0]) / 4 + 2); g.putImageData(im, 0, 0); return c;
    }
    /* outro arquivo de peças (pixelscene.js) entra na mesma lista: opt.flat, opt.native e opt.slim como acima, opt.live = { peça: [ciclo em s, quadros] }, opt.hidden = não é decoração */
    const KINDS = Object.keys(D);
    function add(parts, opt) { Object.keys(parts).forEach((k) => { if (!D[k] && !opt.hidden) KINDS.push(k); D[k] = parts[k]; }); (opt.flat || []).forEach((k) => { FLAT[k] = 1; }); (opt.native || []).forEach((k) => { NATIVE[k] = 1; }); Object.assign(SLIM, opt.slim); Object.assign(LIVE, opt.live); }
    const LIVE = {};
    PX.Decor = { has: (k) => !!D[k], look, make, ground, add, KINDS, LIVE, kit: { plank, post, oval, round, leaves, bloom, h2, C: { WOOD, DARKW, PALE, STONE, IRON, CLAY, LEAF, STRAW, PINK, PURP, GOLD, WHITE, RED, ORANGE, BLUE } } };
})(typeof window !== 'undefined' ? window : globalThis);
