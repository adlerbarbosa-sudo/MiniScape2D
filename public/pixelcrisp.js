/* ============================================================
   MiniScape 2D - CONVERSÃO NÍTIDA de desenho liso para pixel art
   O pixelize (pixelbuild.js) reduz o desenho misturando as cores: traço fino vira borrão e degradê vira mancha. Aqui o desenho é feito
   4x maior e cada pixel da arte fica com a cor que mais aparece nele; as cores parecidas viram poucos tons chapados, as faces ganham
   um fio de luz em cima e à esquerda e um de sombra embaixo e à direita, como nas peças pintadas à mão (pixeldecor.js, pixelscene.js).
   Vale para prédios, móveis, castelo, Fenda e relíquias. Custa mais que o pixelize, por isso só para o que é pintado uma vez e guardado:
   peça que muda a todo instante (bichos de montar, chamas) continua no outro.
   API: PX.crisp(largura, altura, desenhar, emenda) -> canvas, 1 pixel da arte = 2 unidades do mundo; emenda = textura que se repete, sem luz nem sombra na beirada
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX) return;
    const U = 2, SS = 4, NEAR = 330, max = Math.max, min = Math.min;
    let big = null;   // tela de rascunho reaproveitada
    const h2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const luma = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
    const mix = (c, r, g, b, k) => [c[0] + (r - c[0]) * k, c[1] + (g - c[1]) * k, c[2] + (b - c[2]) * k];
    /* tom final: um pouco mais de cor; sombra puxa para o roxo e luz para o amarelo, como nas rampas do resto do jogo */
    function tune(c) {
        const l = luma(c[0], c[1], c[2]); let q = [l + (c[0] - l) * 1.16, l + (c[1] - l) * 1.16, l + (c[2] - l) * 1.16];
        if (l < 105) q = mix(q, 40, 24, 66, 0.2 * (1 - l / 105)); else if (l > 165) q = mix(q, 255, 246, 214, 0.22 * (l - 165) / 90);
        return q;
    }
    function crisp(W, H, draw, tile) {
        const w = max(1, Math.ceil(W / U)), h = max(1, Math.ceil(H / U)), n = w * h, bw = w * SS, bh = h * SS;
        if (!big) big = document.createElement('canvas'); if (big.width < bw) big.width = bw; if (big.height < bh) big.height = bh;
        const g = big.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, big.width, big.height);
        g.save(); g.beginPath(); g.rect(0, 0, bw, bh); g.clip(); g.scale(SS / U, SS / U); try { draw(g); } catch (e) { } g.restore();
        const s = g.getImageData(0, 0, bw, bh).data, op = new Uint8Array(n), col = new Array(n), cnt = new Float32Array(16), sum = new Float32Array(48), key = new Int32Array(16);
        /* 1. a cor que mais aparece em cada pixel; o traço escuro pesa mais, senão some */
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            let k = 0, cov = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
                const p = ((y * SS + j) * bw + x * SS + i) * 4, a = s[p + 3]; cov += a; if (a < 128) continue; const r = s[p], gg = s[p + 1], b = s[p + 2], q = (r >> 5) << 10 | (gg >> 5) << 5 | (b >> 5); let m = 0; while (m < k && key[m] !== q) m++;
                if (m === k) { key[k++] = q; cnt[m] = 0; sum[m * 3] = sum[m * 3 + 1] = sum[m * 3 + 2] = 0; } cnt[m]++; sum[m * 3] += r; sum[m * 3 + 1] += gg; sum[m * 3 + 2] += b;
            }
            if (cov < 255 * SS * SS * 0.5 || !k) continue; let best = 0, bv = -1; for (let m = 0; m < k; m++) { const l = luma(sum[m * 3], sum[m * 3 + 1], sum[m * 3 + 2]) / cnt[m], v = cnt[m] * (l < 62 ? 1.4 : 1); if (v > bv) { bv = v; best = m; } }
            const i = y * w + x; op[i] = 1; col[i] = [sum[best * 3] / cnt[best], sum[best * 3 + 1] / cnt[best], sum[best * 3 + 2] / cnt[best]];
        }
        /* 2. poucos tons: cores parecidas viram a mais usada delas */
        const hist = new Map(); for (let i = 0; i < n; i++) if (op[i]) { const c = col[i], q = (c[0] >> 3) << 10 | (c[1] >> 3) << 5 | (c[2] >> 3), e = hist.get(q); if (e) { e.n++; e.r += c[0]; e.g += c[1]; e.b += c[2]; } else hist.set(q, { n: 1, r: c[0], g: c[1], b: c[2] }); }
        const pal = [], of = new Map(); [...hist.entries()].sort((a, b) => b[1].n - a[1].n || a[0] - b[0]).forEach(([q, e]) => {
            const c = [e.r / e.n, e.g / e.n, e.b / e.n]; let bi = -1, bd = NEAR; for (let i = 0; i < pal.length; i++) { const p = pal[i].c, d = (p[0] - c[0]) ** 2 * 0.9 + (p[1] - c[1]) ** 2 * 1.4 + (p[2] - c[2]) ** 2 * 0.7; if (d < bd) { bd = d; bi = i; } }
            if (bi < 0) { bi = pal.length; pal.push({ c }); } of.set(q, bi);
        });
        pal.forEach((p) => { const t = tune(p.c), l = luma(t[0], t[1], t[2]); p.l = l; p.k = [mix(t, 38, 20, 62, 0.26), t, mix(t, 255, 248, 220, l > 200 ? 0.5 : 0.27), mix(t, 38, 20, 62, 0.1)]; });
        const id = new Int16Array(n).fill(-1); for (let i = 0; i < n; i++) if (op[i]) { const c = col[i]; id[i] = of.get((c[0] >> 3) << 10 | (c[1] >> 3) << 5 | (c[2] >> 3)); }
        /* 3. pixel solto no meio de outra cor sai */
        const id2 = id.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = id[i]; if (a < 0) continue; const u = id[i - w], d = id[i + w], l = id[i - 1], r = id[i + 1]; if (a !== u && a !== d && a !== l && a !== r && u >= 0 && ((u === d && (u === l || u === r)) || (l === r && (l === u || l === d)))) { const m = u === d ? u : l; if (m >= 0 && Math.abs(pal[m].l - pal[a].l) < 60) id2[i] = m; } }
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = id2[i], m = id2[i - w] === id2[i + w] ? id2[i - w] : id2[i - 1] === id2[i + 1] ? id2[i - 1] : -1; if (a >= 0 && m >= 0 && m !== a && Math.abs(pal[m].l - pal[a].l) < 12) id2[i] = m; }   // degradê do canvas vem pontilhado: alisa
        /* 4. luz de cima e da esquerda, sombra embaixo e à direita de cada face; contorno por fora */
        const c = document.createElement('canvas'); c.width = w; c.height = h; const o = c.getContext('2d', { willReadFrequently: true }), im = o.createImageData(w, h), d = im.data;
        const edge = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return !tile; const q = id2[y * w + x]; return q < 0 || pal[q].l < 58; };
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x, a = id2[i]; let q = null;
            if (a >= 0) { const p = pal[a]; let k = 1; if (p.l >= 58) { const up = edge(x, y - 1), lf = edge(x - 1, y), dn = edge(x, y + 1), rt = edge(x + 1, y); if (up && !dn) k = 2; else if (dn && !up) k = 0; else if (lf && !rt) k = 2; else if (rt && !lf) k = 0; else if (h2(x, y) > 0.95) k = 3; } q = p.k[k]; }
            else { const nb = y + 1 < h && id2[i + w] >= 0 ? i + w : y && id2[i - w] >= 0 ? i - w : x && id2[i - 1] >= 0 ? i - 1 : x + 1 < w && id2[i + 1] >= 0 ? i + 1 : -1; if (nb >= 0) q = mix(pal[id2[nb]].k[1], 20, 10, 22, 0.78); }
            if (q) { d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255; }
        }
        o.putImageData(im, 0, 0); return c;
    }
    crisp.SS = SS; PX.crisp = crisp;
})(typeof window !== 'undefined' ? window : globalThis);
