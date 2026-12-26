/* ============================================================
   MiniScape 2D - CONVERSÃO NÍTIDA de desenho liso para pixel art
   O pixelize (pixelbuild.js) reduz o desenho misturando as cores: traço fino vira borrão e degradê vira mancha. Aqui o desenho é feito
   3x maior e cada pixel da arte fica com a cor que mais aparece nele; as cores parecidas viram poucos tons chapados, as faces ganham
   um fio de luz em cima e à esquerda e um de sombra embaixo e à direita, como nas peças pintadas à mão (pixeldecor.js, pixelscene.js).
   Vale para prédios, móveis, castelo, Fenda e relíquias. Custa mais que o pixelize, por isso só para o que é pintado uma vez e guardado:
   peça que muda a todo instante (bichos de montar, chamas) continua no outro.
   API: PX.crisp.job(...) = o mesmo em fatias (gerador) · PX.crisp(largura, altura, desenhar, emenda) -> canvas, 1 pixel da arte = 2 unidades do mundo; emenda = textura que se repete, sem luz nem sombra na beirada
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX) return;
    const U = 2, SS = 3, BAND = 40, NEAR = 330, max = Math.max, min = Math.min;
    let big = null; const cnt = new Float32Array(9), sum = new Float32Array(27), key = new Int32Array(9), lut = new Int16Array(32768);   // rascunho reaproveitado
    const h2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const luma = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
    const mix = (c, r, g, b, k) => [c[0] + (r - c[0]) * k, c[1] + (g - c[1]) * k, c[2] + (b - c[2]) * k];
    /* tom final: um pouco mais de cor; sombra puxa para o roxo e luz para o amarelo, como nas rampas do resto do jogo */
    function tune(c) {
        const l = luma(c[0], c[1], c[2]); let q = [l + (c[0] - l) * 1.16, l + (c[1] - l) * 1.16, l + (c[2] - l) * 1.16];
        if (l < 105) q = mix(q, 40, 24, 66, 0.2 * (1 - l / 105)); else if (l > 165) q = mix(q, 255, 246, 214, 0.22 * (l - 165) / 90);
        return q;
    }
    /* em fatias: quem chama continua com next() no quadro seguinte se o tempo acabou, então um prédio grande não segura o jogo */
    function* job(W, H, draw, tile) {
        const w = max(1, Math.ceil(W / U)), h = max(1, Math.ceil(H / U)), n = w * h, bw = w * SS;
        const px = new Int32Array(n).fill(-1);   // cor de cada pixel da arte, 0xBBGGRR; -1 = vazio
        /* 1. a cor que mais aparece em cada pixel; o traço escuro pesa mais, senão some. Uma faixa do desenho por vez */
        for (let b0 = 0; b0 < h; b0 += BAND) {
            const bn = min(BAND, h - b0), bh = bn * SS; if (b0) yield; if (!big) { big = document.createElement('canvas'); big.height = BAND * SS; } if (big.width < bw) big.width = bw;
            const g = big.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, big.width, big.height);
            g.save(); g.beginPath(); g.rect(0, 0, bw, bh); g.clip(); g.translate(0, -b0 * SS); g.scale(SS / U, SS / U); try { draw(g, b0 * SS); } catch (e) { } g.restore();
            const s = new Uint32Array(g.getImageData(0, 0, bw, bh).data.buffer);
            for (let y = 0; y < bn; y++) for (let x = 0; x < w; x++) {
            const p0 = y * SS * bw + x * SS, v0 = s[p0]; let same = true, k = 0, cov = 0;
            for (let j = 0, p = p0; same && j < SS; j++, p += bw) if (s[p] !== v0 || s[p + 1] !== v0 || s[p + 2] !== v0) same = false;
            if (same) { if ((v0 >>> 24) >= 128) px[(b0 + y) * w + x] = v0 & 0xffffff; continue; }   // a maioria: tudo igual
            for (let j = 0, p = p0; j < SS; j++, p += bw) for (let i = 0; i < SS; i++) {
                const v = s[p + i], al = v >>> 24; cov += al; if (al < 128) continue; const r = v & 255, gg = v >> 8 & 255, b = v >> 16 & 255, q = v & 0xe0e0e0; let m = 0; while (m < k && key[m] !== q) m++;
                if (m === k) { key[k++] = q; cnt[m] = 0; sum[m * 3] = sum[m * 3 + 1] = sum[m * 3 + 2] = 0; } cnt[m]++; sum[m * 3] += r; sum[m * 3 + 1] += gg; sum[m * 3 + 2] += b;
            }
            if (cov < 1148 || !k) continue; let best = 0, bv = -1; for (let m = 0; m < k; m++) { const v = cnt[m] * (sum[m * 3] * 0.3 + sum[m * 3 + 1] * 0.59 + sum[m * 3 + 2] * 0.11 < 62 * cnt[m] ? 1.4 : 1); if (v > bv) { bv = v; best = m; } }
            const c = cnt[best]; px[(b0 + y) * w + x] = sum[best * 3] / c | (sum[best * 3 + 1] / c) << 8 | (sum[best * 3 + 2] / c) << 16;
        }
        }
        yield;
        /* 2. poucos tons: cores parecidas viram a mais usada delas */
        const hist = new Map(), k5 = (v) => (v >> 3 & 31) << 10 | (v >> 11 & 31) << 5 | (v >> 19 & 31); for (let i = 0; i < n; i++) { const v = px[i]; if (v < 0) continue; const q = k5(v), e = hist.get(q); if (e) { e.n++; e.r += v & 255; e.g += v >> 8 & 255; e.b += v >> 16; } else hist.set(q, { n: 1, r: v & 255, g: v >> 8 & 255, b: v >> 16 }); }
        const pal = [], PR = [], PG = [], PB = []; [...hist.entries()].sort((a, b) => b[1].n - a[1].n || a[0] - b[0]).forEach(([q, e]) => {
            const r = e.r / e.n, gg = e.g / e.n, b = e.b / e.n; let bi = -1, bd = NEAR; for (let i = 0; i < PR.length; i++) { const x = PR[i] - r, y = PG[i] - gg, z = PB[i] - b, d = x * x * 0.9 + y * y * 1.4 + z * z * 0.7; if (d < bd) { bd = d; bi = i; } }
            if (bi < 0) { bi = PR.length; PR.push(r); PG.push(gg); PB.push(b); pal.push({ c: [r, gg, b] }); } lut[q] = bi;
        });
        pal.forEach((p) => { const t = tune(p.c), l = luma(t[0], t[1], t[2]); p.l = l; p.k = [mix(t, 38, 20, 62, 0.26), t, mix(t, 255, 248, 220, l > 200 ? 0.5 : 0.27), mix(t, 38, 20, 62, 0.1)]; });
        const id = new Int16Array(n); for (let i = 0; i < n; i++) id[i] = px[i] < 0 ? -1 : lut[k5(px[i])];
        yield;
        /* 3. pixel solto no meio de outra cor sai */
        const id2 = id.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = id[i]; if (a < 0) continue; const u = id[i - w], d = id[i + w], l = id[i - 1], r = id[i + 1]; if (a !== u && a !== d && a !== l && a !== r && u >= 0 && ((u === d && (u === l || u === r)) || (l === r && (l === u || l === d)))) { const m = u === d ? u : l; if (m >= 0 && Math.abs(pal[m].l - pal[a].l) < 60) id2[i] = m; } }
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = id2[i], m = id2[i - w] === id2[i + w] ? id2[i - w] : id2[i - 1] === id2[i + 1] ? id2[i - 1] : -1; if (a >= 0 && m >= 0 && m !== a && Math.abs(pal[m].l - pal[a].l) < 12) id2[i] = m; }   // degradê do canvas vem pontilhado: alisa
        yield;
        /* 4. luz de cima e da esquerda, sombra embaixo e à direita de cada face; contorno por fora */
        const c = document.createElement('canvas'); c.width = w; c.height = h; const o = c.getContext('2d', { willReadFrequently: true }), im = o.createImageData(w, h), d = im.data;
        const edge = (x, y, l) => { if (x < 0 || y < 0 || x >= w || y >= h) return !tile; const q = id2[y * w + x]; return q < 0 || (pal[q].l < 58 && pal[q].l < l * 0.6); };   // beirada: vazio ou traço bem mais escuro que a face
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x, a = id2[i]; let q = null;
            if (a >= 0) { const p = pal[a]; let k = 1; if (p.l >= 58) { const up = edge(x, y - 1, p.l), lf = edge(x - 1, y, p.l), dn = edge(x, y + 1, p.l), rt = edge(x + 1, y, p.l); if (up && !dn) k = 2; else if (dn && !up) k = 0; else if (lf && !rt) k = 2; else if (rt && !lf) k = 0; else if (h2(x, y) > 0.95) k = 3; } q = p.k[k]; }
            else { const nb = y + 1 < h && id2[i + w] >= 0 ? i + w : y && id2[i - w] >= 0 ? i - w : x && id2[i - 1] >= 0 ? i - 1 : x + 1 < w && id2[i + 1] >= 0 ? i + 1 : -1; if (nb >= 0) q = mix(pal[id2[nb]].k[1], 20, 10, 22, 0.78); }
            if (q) { d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255; }
        }
        o.putImageData(im, 0, 0); return root.Atlas ? Atlas.still(c) : c;
    }
    function crisp(W, H, draw, tile) { const j = job(W, H, draw, tile); let r; do r = j.next(); while (!r.done); return r.value; }
    crisp.SS = SS; crisp.job = job; PX.crisp = crisp;
})(typeof window !== 'undefined' ? window : globalThis);
