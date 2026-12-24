/* ============================================================
   MiniScape 2D - CHÃO EM PIXEL ART
   Com o Pixel art ligado (PX.on()), o chão usa texturas desenhadas pixel a pixel
   (grama, terra, pedra, água e chão de cor livre), e cada bloco do chão já montado
   (com as manchas, a borda/relevo das estradas e os enfeites do terrain.js) é
   reduzido para a grade de pixel do jogo (1 pixel de arte = 2 px do mundo),
   com cores em degraus. Nada muda nos dados do mapa; no modo Clássico tudo fica como antes.
   ============================================================ */
(function (root) {
    'use strict';
    const U = 2, N = 32;   // pixel de arte = 2 px do mundo; textura de 32x32 pixels de arte (64 px do mundo)
    const h = (a, b, s) => { const n = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
    function rgb(hex) { const v = parseInt(String(hex || '#4a6b2d').slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
    function sh(c, f) {   // f > 0 clareia, f < 0 escurece
        const o = f >= 0 ? c.map(v => v + (255 - v) * f) : c.map(v => v * (1 + f));
        return 'rgb(' + o.map(v => Math.max(0, Math.min(255, Math.round(v)))).join(',') + ')';
    }
    function canvas(w, hh) { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; }

    /* desenha a textura em 32x32 e devolve ampliada (64x64, sem suavizar) */
    function tile(name, base) {
        const c = canvas(N, N), g = c.getContext('2d'), B = rgb(base);
        const px = (x, y, col) => { g.fillStyle = col; g.fillRect(((x % N) + N) % N, ((y % N) + N) % N, 1, 1); };
        g.fillStyle = sh(B, 0); g.fillRect(0, 0, N, N);
        const seed = name.length * 3.3 + B[0] * 0.01 + B[1] * 0.02;
        if (name === 'grass') {
            // manchas suaves de tom (2 tons) + tufos de 2-3 pixels
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                const v = h(x >> 2, y >> 2, seed) * 0.6 + h(x, y, seed + 1) * 0.4;
                if (v > 0.78) px(x, y, sh(B, 0.07)); else if (v < 0.2) px(x, y, sh(B, -0.08));
            }
            for (let i = 0; i < 26; i++) {
                const x = h(i, 1, seed) * N | 0, y = h(i, 2, seed) * N | 0, lt = h(i, 3, seed) > 0.4;
                px(x, y + 1, sh(B, -0.22));
                px(x, y, sh(B, lt ? 0.2 : -0.14)); px(x, y - 1, sh(B, lt ? 0.3 : -0.06));
                if (h(i, 4, seed) > 0.5) { px(x - 1, y, sh(B, lt ? 0.14 : -0.12)); px(x + 1, y - 1, sh(B, lt ? 0.24 : -0.08)); }
            }
        } else if (name === 'dirt' || name === 'ground') {
            const k = name === 'dirt' ? 1 : 0.6;
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                const v = h(x, y, seed);
                if (v > 0.9) px(x, y, sh(B, 0.1 * k)); else if (v < 0.1) px(x, y, sh(B, -0.16 * k));
                else if (h(x >> 2, y >> 1, seed + 2) > 0.82) px(x, y, sh(B, -0.06 * k));
            }
            const pebbles = name === 'dirt' ? 7 : 4;
            for (let i = 0; i < pebbles; i++) {
                const x = h(i, 7, seed) * N | 0, y = h(i, 8, seed) * N | 0, w = h(i, 9, seed) > 0.5 ? 2 : 1;
                for (let j = 0; j < w; j++) { px(x + j, y, sh(B, 0.3 * k)); px(x + j, y + 1, sh(B, -0.3 * k)); }
            }
        } else if (name === 'stone') {
            // calçada: pedras de 8x8 com junta escura, luz em cima/esquerda e sombra embaixo/direita; fileiras desencontradas
            g.fillStyle = sh(B, -0.34); g.fillRect(0, 0, N, N);
            for (let r = 0; r < 4; r++) for (let q = 0; q < 5; q++) {
                const x0 = q * 8 - (r % 2) * 4, y0 = r * 8, f = (h(q + r * 5, 11, seed) - 0.5) * 0.14;
                for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
                    if ((x === 0 || x === 6) && (y === 0 || y === 6)) continue;   // cantinho arredondado
                    let t = f;
                    if (y === 0 || (x === 0 && y < 6)) t += 0.14; else if (y === 6 || x === 6) t -= 0.14;
                    else if (h(x0 + x, y0 + y, seed) > 0.88) t -= 0.06;
                    px(x0 + x, y0 + y, sh(B, t));
                }
            }
        } else if (name === 'water') {
            for (let i = 0; i < 9; i++) {
                const x = h(i, 21, seed) * N | 0, y = h(i, 22, seed) * N | 0, len = 3 + (h(i, 23, seed) * 4 | 0), lt = i % 3 !== 0;
                for (let j = 0; j < len; j++) px(x + j, y, sh(B, lt ? 0.16 : -0.12));
            }
        }
        const big = canvas(N * U, N * U), bg = big.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(c, 0, 0, N * U, N * U);
        return big;
    }

    /* bloco pronto do chão -> grade de pixel do jogo, com cores em degraus */
    function post(c) {
        const W = c.width, H = c.height; if (!W || !H) return c;
        const w = Math.ceil(W / U), hh = Math.ceil(H / U), s = canvas(w, hh), g = s.getContext('2d', { willReadFrequently: true });   // lido logo abaixo
        g.imageSmoothingEnabled = true; try { g.imageSmoothingQuality = 'low'; } catch (e) { }   // redução exata de 2 para 1 (média de 4 pixels): o resultado não depende do tamanho do bloco, então prévia, remendo e bloco inteiro saem iguais
        g.drawImage(c, 0, 0, w * U, hh * U, 0, 0, w, hh);
        const id = g.getImageData(0, 0, w, hh), d = id.data, Q = 12;
        for (let i = 0; i < d.length; i += 4) { d[i] = Math.round(d[i] / Q) * Q; d[i + 1] = Math.round(d[i + 1] / Q) * Q; d[i + 2] = Math.round(d[i + 2] / Q) * Q; d[i + 3] = d[i + 3] < 128 ? 0 : 255; }
        g.putImageData(id, 0, 0);
        const cg = c.getContext('2d'); cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, W, H); cg.imageSmoothingEnabled = false; cg.drawImage(s, 0, 0, w * U, hh * U);
        s.width = s.height = 0; return c;
    }

    /* ondinhas animadas da água, em traços de pixel (alinhados à grade de 2 px do mundo) */
    function ripple(ctx, px, py, sw, a) {
        const x = Math.round((px + sw * 3) / U) * U, y = Math.round(py / U) * U;
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        ctx.fillRect(x - 3 * U, y, 2 * U, U); ctx.fillRect(x - U, y - U, 2 * U, U); ctx.fillRect(x + U, y, 2 * U, U);
    }

    root.PX = root.PX || {};
    root.PX.Ground = { tile, post, ripple, U };
})(typeof window !== 'undefined' ? window : globalThis);
