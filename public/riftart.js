/* ============================================================
   MiniScape 2D - ARTE DA FENDA INSTÁVEL (só desenho; as regras ficam em fendas.js e os números em riftdata.js)
   • Andar: ilhas de chão arrancado flutuando no vazio, em pixel art de 2 px. É montado uma vez, aos pedacinhos (RiftArt.bake é um gerador:
     fendas.js adianta o próximo andar enquanto se luta neste), e depois cada quadro só copia imagens prontas.
   • Portal do mundo (gate), fissura para o próximo nível (next), avisos dos golpes no chão (hazards) e marca das criaturas alteradas (marks).
   • Peças de decoração da Fenda: rift_crystal, rift_obelisk, rift_arch, rift_shards (aparecem também na lista do editor).
   ============================================================ */
(function (root) {
    'use strict';
    const TAU = Math.PI * 2, U = 2, sin = Math.sin, cos = Math.cos, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const css = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')';
    const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

    /* ruído de valores com período N (emenda sozinho) */
    const N = 64, LAT = (() => { const r = rng(90210), a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
    function noise(x, y) {
        const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const x0 = xi & 63, x1 = (xi + 1) & 63, y0 = (yi & 63) * N, y1 = ((yi + 1) & 63) * N, a = LAT[y0 + x0], b = LAT[y0 + x1], c = LAT[y1 + x0], d = LAT[y1 + x1];
        return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
    }
    const cellR = (x, y) => LAT[(y & 63) * N + (x & 63)];
    /* pedras irregulares: distância até a borda da pedra mais próxima e o número dela */
    function voro(x, y, out) {
        const cx = Math.floor(x), cy = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, px = gx + 0.15 + 0.7 * cellR(gx, gy), py = gy + 0.15 + 0.7 * cellR(gx + 17, gy + 31), d = (px - x) * (px - x) + (py - y) * (py - y); if (d < d1) { d2 = d1; d1 = d; id = cellR(gx + 5, gy + 9); } else if (d < d2) d2 = d; }
        out[0] = Math.sqrt(d2) - Math.sqrt(d1); out[1] = id;
    }

    /* ---------- chão do andar ----------
       sp = { W, H, G, cols, rows, mask (1 = chão), L (camada), seed }. yield de tempos em tempos para não travar o jogo. */
    const CL = 13;   // altura do barranco (px de arte)
    function* bake(sp) {
        const w = sp.W / U, h = sp.H / U, L = sp.L, base = L.base.map(rgb), glow = rgb(L.glow), vd = rgb(L.vd), R = rng(sp.seed ^ 0x9e37), cv = canvas(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), D = new Uint32Array(im.data.buffer);
        const pack = (c) => (255 << 24) | ((c[2] & 255) << 16) | ((c[1] & 255) << 8) | (c[0] & 255), T = [];
        const dark = mix(base[0], [6, 3, 14], 0.55); T.push(pack(dark)); base.forEach((c) => T.push(pack(c))); T.push(pack(mix(base[3], [255, 255, 255], 0.14)));   // 0 junta | 1..4 tons | 5 realce
        const HOT = pack(mix(glow, base[1], 0.25)), HOTD = pack(mix(glow, base[0], 0.68)), RIM = pack(mix(base[3], glow, 0.3)), cliff = [0.1, 0.3, 0.5, 0.66, 0.8].map((k) => pack(mix(mix(base[1], [10, 6, 20], 0.35), mix(vd, [5, 3, 12], 0.5), k)));
        const ox = Math.floor(R() * 4000), oy = Math.floor(R() * 4000), gc = sp.G / U, cols = sp.cols, rows = sp.rows, M = sp.mask, inside = new Uint8Array(w * h), last = new Int16Array(w).fill(-99), len = new Uint8Array(w), V = [0, 0];
        for (let x = 0; x < w; x++) len[x] = Math.round(CL * (0.55 + 0.6 * noise((x + ox) * 0.21, 7)));
        const mat = L.mat, at = (cx, cy) => (cx < 0 || cy < 0 || cx >= cols || cy >= rows ? 0 : M[cy * cols + cx]);
        for (let y = 0; y < h; y++) {
            const gy = y / gc - 0.5, cy = Math.floor(gy), fy = gy - cy;
            for (let x = 0; x < w; x++) {
                const gx = x / gc - 0.5, cx = Math.floor(gx), fx = gx - cx, a = at(cx, cy), b = at(cx + 1, cy), c = at(cx, cy + 1), d = at(cx + 1, cy + 1); let m = 0;
                if (a + b + c + d > 0) m = a + b + c + d === 4 ? 1 : (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy + (noise((x + ox) * 0.17, (y + oy) * 0.17) - 0.5) * 0.34;
                const i = y * w + x;
                if (m < 0.5) { const k = y - last[x]; if (k <= len[x]) D[i] = cliff[Math.min(4, Math.floor(k / len[x] * 5 + (cellR(x + ox, (y >> 1) + oy) - 0.5)))]; continue; }
                inside[i] = 1; last[x] = y; const wx = x + ox, wy = y + oy, big = noise(wx * 0.035, wy * 0.035), fin = cellR(wx, wy); let t = 1 + big * 3.1 + (fin - 0.5) * 0.7, col = 0;
                if (mat === 'grass') { const f = noise(wx * 0.11, wy * 0.11); t += (f - 0.5) * 1.6; const q = cellR(wx, wy >> 1); if (q > 0.93) t += 1.3; else if (q < 0.05) t -= 1.2; if (f < 0.24) t = 1 + (fin > 0.6 ? 0.9 : 0); }
                else if (mat === 'sand') { t += sin(wy * 0.55 + noise(wx * 0.05, wy * 0.05) * 11) * 0.75; if (fin > 0.985) t += 1.5; }
                else if (mat === 'ice') { const s = noise((wx + wy) * 0.06, (wx - wy) * 0.013); t += s > 0.62 ? 1.4 : 0; voro(wx * 0.034, wy * 0.034, V); if (V[0] < 0.05) t = 5; else if (V[0] < 0.1) t -= 1.2; }
                else if (mat === 'tile') { const r = Math.floor(wy / 12), k = wx + (r & 1 ? 9 : 0), px = ((k % 18) + 18) % 18, py = wy % 12, id = cellR(Math.floor(k / 18), r); t = 1 + id * 2.3 + (fin - 0.5) * 0.6 + big * 0.6; if (px === 0 || py === 0 || (id < 0.12 && noise(wx * 0.2, wy * 0.2) > 0.45)) t = 0; else if (py === 1 || px === 1) t += 0.9; }
                else { voro(wx * 0.052, wy * 0.052, V); if (V[0] < 0.07) { t = 0; if (L.hot && big > 0.47) col = V[0] < 0.035 ? HOT : HOTD; } else t = 1 + V[1] * 1.7 + big * 1.3 + (V[0] < 0.16 ? 0.7 : 0) + (fin - 0.5) * 0.5; }
                if (m < 0.6) t = m < 0.54 ? -1 : t - 0.9;
                D[i] = col || (t < 0 && at(cx, cy) + at(cx + 1, cy) < 2 && fy > 0.2 ? RIM : T[clamp(Math.round(t), 0, 5)]);
            }
            if (y % 24 === 23) yield;
        }
        g.putImageData(im, 0, 0); yield;
        /* veios de energia: riscos quebrados que pulsam por cima do chão */
        const gl = canvas(w, h), q = gl.getContext('2d'), nv = 7 + Math.floor(R() * 5);
        for (let v = 0; v < nv; v++) {
            let x = R() * w, y = R() * h, a = R() * TAU; for (let k = 0; k < 60 && !inside[(y | 0) * w + (x | 0)]; k++) { x = R() * w; y = R() * h; }
            const br = 14 + Math.floor(R() * 26);
            for (let s = 0; s < br; s++) { a += (R() - 0.5) * 1.5; const l = 3 + R() * 5; for (let k = 0; k < l; k++) { x += cos(a); y += sin(a) * 0.75; const ix = x | 0, iy = y | 0; if (ix < 2 || iy < 2 || ix >= w - 2 || iy >= h - 2 || !inside[iy * w + ix]) continue; q.fillStyle = css(glow, 0.2); q.fillRect(ix - 1, iy - 1, 3, 3); q.fillStyle = s > br * 0.75 ? css(glow, 0.75) : css(mix(glow, [255, 255, 255], 0.45)); q.fillRect(ix, iy, 1, 1); if (s < br * 0.4) q.fillRect(ix + 1, iy, 1, 1); } }
        }
        yield; return { base: cv, glow: gl };
    }
    function finish(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }

    /* ---------- o vazio (fundo que emenda) e os pedaços soltos ---------- */
    const _void = {}, _chunk = {};
    function voidTile(L) {
        if (_void[L.vd]) return _void[L.vd]; const S = 256, c = canvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data, a = [7, 4, 15], v = rgb(L.vd), gw = rgb(L.glow);
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
            let k = noise(x / 32, y / 32 + 3) * 0.55 + noise(x / 16 + 9, y / 16) * 0.3 + noise(x / 8, y / 8) * 0.15; k = Math.max(0, Math.floor((k - 0.36) * 11 + (((x ^ y) & 1) * 0.5)) / 5);   // não emenda sozinho: as bordas são misturadas logo abaixo
            const e = mix(a, v, Math.min(1, k)), i = (y * S + x) * 4; d[i] = e[0]; d[i + 1] = e[1]; d[i + 2] = e[2]; d[i + 3] = 255;
        }
        g.putImageData(im, 0, 0);
        // emenda: o mesmo desenho deslocado meia volta, misturado nas bordas
        const fade = (dx, dy) => { const t = canvas(S, S), p = t.getContext('2d'); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) p.drawImage(c, dx + i * S - (dx ? S : 0), dy + j * S - (dy ? S : 0)); p.globalCompositeOperation = 'destination-in'; const gr = dx ? p.createLinearGradient(0, 0, S, 0) : p.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#000'); gr.addColorStop(0.22, 'transparent'); gr.addColorStop(0.78, 'transparent'); gr.addColorStop(1, '#000'); p.fillStyle = gr; p.fillRect(0, 0, S, S); return t; };
        const fx = fade(S / 2, 0); g.drawImage(fx, 0, 0); const fy = fade(0, S / 2); g.drawImage(fy, 0, 0);
        const r = rng(L.vd.length * 77 + v[0]); for (let i = 0; i < 90; i++) { const x = r() * S | 0, y = r() * S | 0, b = r(); g.fillStyle = b > 0.86 ? css(mix(gw, [255, 255, 255], 0.5), 0.9) : css([190, 180, 230], 0.18 + b * 0.35); g.fillRect(x, y, 1, 1); if (b > 0.94) { g.fillStyle = css(gw, 0.4); g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } }
        return (_void[L.vd] = c);
    }
    function chunks(L) {   // pedaços de chão à deriva
        if (_chunk[L.n]) return _chunk[L.n]; const out = [], r = rng(L.n.length * 131), b = L.base.map(rgb), gw = rgb(L.glow);
        for (let n = 0; n < 4; n++) {
            const w = 16 + n * 7, h = 22 + n * 5, c = canvas(w, h), g = c.getContext('2d'), top = 5 + n;
            for (let x = 0; x < w; x++) {
                const e = Math.sqrt(Math.max(0, 1 - Math.pow((x + 0.5 - w / 2) / (w / 2), 2))), y0 = Math.round(top - e * (3 + n)), y1 = Math.round(top + e * (3 + n)), dn = Math.round(e * (h - top - 3) * (0.6 + r() * 0.4));
                for (let y = y0; y < y1; y++) { g.fillStyle = css(mix(b[r() * 4 | 0], [8, 5, 18], 0.35)); g.fillRect(x, y, 1, 1); }
                for (let y = y1; y < y1 + dn; y++) { g.fillStyle = css(mix(mix(b[0], [8, 5, 18], 0.4), rgb(L.vd), clamp((y - y1) / 16, 0, 0.8))); g.fillRect(x, y, 1, 1); }
            }
            g.fillStyle = css(gw, 0.9); for (let i = 0; i < 3 + n; i++) g.fillRect(w / 2 + (r() - 0.5) * w * 0.5 | 0, top + 4 + r() * 6 | 0, 1, 2);
            out.push(c);
        }
        return (_chunk[L.n] = out);
    }

    /* ---------- cada quadro: chão da Fenda ---------- */
    const low = () => !!(root.Quality && root.Quality.level === 0);
    let bolt = null;
    function floor(g, V, T, m) {
        const F = m.rift, L = F.L, x0 = Math.floor(V.x), y0 = Math.floor(V.y), x1 = Math.ceil(V.x + V.w) + 4, y1 = Math.ceil(V.y + V.h) + 6, pre = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        const tl = voidTile(L), S = 512, px = Math.round(V.x * 0.45 + T * 5), py = Math.round(V.y * 0.45);   // o fundo anda menos que o chão: parece longe
        for (let y = Math.floor((y0 - py) / S) * S + py; y < y1; y += S) for (let x = Math.floor((x0 - px) / S) * S + px; x < x1; x += S) g.drawImage(tl, x, y, S, S);
        const C = chunks(L), n = low() ? 5 : 12;
        for (let i = 0; i < n; i++) { const c = C[i % 4], k = 0.25 + (i % 3) * 0.12, W = m.width + 500, x = ((i * 397 + T * (3 + i % 4)) % W) - 250 + (V.x + V.w / 2 - m.width / 2) * k, y = ((i * 263) % (m.height + 300)) - 150 + (V.y + V.h / 2 - m.height / 2) * k + sin(T * 0.7 + i * 1.9) * 7; if (x > x1 || y > y1 || x + 90 < x0 || y + 90 < y0) continue; g.drawImage(c, Math.round(x / 2) * 2, Math.round(y / 2) * 2, c.width * U, c.height * U); }
        if (!low()) {   // relâmpago mudo lá no fundo
            if (!bolt || T > bolt.next || bolt.next - T > 9) { const bx = x0 + Math.random() * (x1 - x0), by = y0 + Math.random() * (y1 - y0) * 0.6, p = [[bx, by]]; for (let i = 0; i < 9; i++) { const q = p[p.length - 1]; p.push([q[0] + (Math.random() - 0.5) * 60, q[1] + 14 + Math.random() * 26]); } bolt = { t: T, next: T + 2.5 + Math.random() * 5, p }; }
            const a = T - bolt.t; if (a < 0.28) { g.strokeStyle = css(mix(rgb(L.glow), [255, 255, 255], 0.4), (0.8 * (1 - a / 0.28)).toFixed(2)); g.lineWidth = 2; g.beginPath(); bolt.p.forEach((q, i) => (i ? g.lineTo(Math.round(q[0]), Math.round(q[1])) : g.moveTo(q[0], q[1]))); g.stroke(); }
        }
        const im = F.art; if (im) {   // só o pedaço que aparece
            const sx = clamp(Math.floor(x0 / U), 0, im.base.width), sy = clamp(Math.floor(y0 / U), 0, im.base.height), sw = clamp(Math.ceil(x1 / U), 0, im.base.width) - sx, sh = clamp(Math.ceil(y1 / U), 0, im.base.height) - sy;
            if (sw > 0 && sh > 0) { g.drawImage(im.base, sx, sy, sw, sh, sx * U, sy * U, sw * U, sh * U); g.save(); g.globalAlpha = 0.55 + 0.35 * sin(T * 1.7); g.drawImage(im.glow, sx, sy, sw, sh, sx * U, sy * U, sw * U, sh * U); g.restore(); }
        }
        g.imageSmoothingEnabled = pre;
    }

    /* ---------- avisos dos golpes: enche até a hora e estoura ---------- */
    function hazards(g, list, now, glow) {
        const c = rgb(glow || '#d86aff');
        for (const h of list) {
            const t = now - h.t0; if (t < 0) continue; const k = clamp(t / h.delay, 0, 1), ring = h.r0 > 0;
            const disc = (r, a) => { g.beginPath(); g.ellipse(h.x, h.y, r, r, 0, 0, TAU); if (ring && r > h.r0) g.ellipse(h.x, h.y, h.r0, h.r0, 0, 0, TAU, true); g.fillStyle = a; g.fill(); };
            if (t < h.delay) {
                disc(h.r, 'rgba(255,40,60,.16)'); disc(ring ? h.r0 + (h.r - h.r0) * k : h.r * k, css(c, 0.34)); g.lineWidth = 2; g.strokeStyle = k > 0.75 && Math.floor(t / 70) % 2 ? '#fff' : 'rgba(255,90,110,.95)'; g.beginPath(); g.ellipse(h.x, h.y, h.r, h.r, 0, 0, TAU); g.stroke(); if (ring) { g.beginPath(); g.ellipse(h.x, h.y, h.r0, h.r0, 0, 0, TAU); g.stroke(); }
            } else if (h.dur) {   // poça que fica
                const a = clamp((h.delay + h.dur - t) / 600, 0, 1), w = 1 + 0.04 * sin(now / 160 + h.x); disc(h.r * w, css(mix(c, [20, 0, 30], 0.55), 0.62 * a)); disc(h.r * 0.68 * w, css(c, 0.42 * a)); for (let i = 0; i < 4; i++) { const p = (now / 900 + i * 0.27) % 1, an = i * 2.4 + h.x; g.fillStyle = css(mix(c, [255, 255, 255], 0.5), (0.8 * (1 - p) * a).toFixed(2)); g.fillRect(Math.round(h.x + cos(an) * h.r * 0.55), Math.round(h.y + sin(an) * h.r * 0.5 - p * 16), 4, 4); }
            } else { const p = clamp((t - h.delay) / 320, 0, 1); disc(h.r * (0.9 + p * 0.16), css(mix(c, [255, 255, 255], 0.6 * (1 - p)), (0.75 * (1 - p)).toFixed(2))); }
        }
    }
    /* marca no chão embaixo das criaturas que a Fenda alterou */
    function marks(g, ents, T, V, glow) {
        const c = rgb(glow);
        for (const o of ents) {
            if (o.type !== 'enemy' || o.active === false) continue; const w = o.w || 30, x = o.x + w / 2, y = o.y + (o.h || 30) - 2; if (x < V.x - 80 || x > V.x + V.w + 80 || y < V.y - 80 || y > V.y + V.h + 80) continue;
            const k = o.boss ? 1.05 : o.mut ? 0.8 : 0.6, r = w * k, a = 0.3 + 0.15 * sin(T * 3 + x * 0.05); g.fillStyle = css(c, (o.mut || o.boss ? a : a * 0.6).toFixed(2)); g.beginPath(); g.ellipse(x, y, r, r * 0.42, 0, 0, TAU); g.fill();
            if (o.mut || o.boss) { g.strokeStyle = css(mix(c, [255, 255, 255], 0.35), 0.8); g.lineWidth = 2; const n = o.boss ? 6 : 3; for (let i = 0; i < n; i++) { const s = T * (o.boss ? 0.8 : 1.6) + i * TAU / n; g.beginPath(); g.ellipse(x, y, r, r * 0.42, 0, s, s + TAU / n * 0.55); g.stroke(); } }
        }
    }

    /* ---------- portal: um rasgo no ar entre dois dentes de pedra ---------- */
    const GW = 96, GH = 128;
    function tear(cx, cy, rw, rh, T, n, k) {   // contorno rasgado e vivo
        const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2, e = Math.pow(Math.abs(cos(a)), 1.45) * Math.sign(cos(a)), j = 1 + 0.2 * sin(i * 2.7 + T * 2.1) + 0.12 * sin(i * 5.3 - T * 3.4); p.push([cx + e * rw * j * k + sin(sin(a) * 3.2 + 0.6) * rw * 0.2, cy + sin(a) * rh * (0.94 + 0.05 * k)]); } return p;
    }
    const path = (g, p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); };
    function gate(ctx, o, T) {
        const s = (o.w || GW) / GW; ctx.save(); ctx.translate(o.x, o.y); ctx.scale(s, (o.h || GH) / GH);
        const cx = 48, cy = 60, pul = 0.5 + 0.5 * sin(T * 2);
        // chão rachado
        ctx.fillStyle = 'rgba(14,6,26,.8)'; ctx.beginPath(); ctx.ellipse(cx, 118, 46, 10, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(150,70,255,' + (0.45 + 0.2 * pul).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(cx, 118, 30, 6, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#c88aff'; ctx.lineWidth = 2; [[-40, 4], [-24, 9], [22, 9], [42, 3], [-46, -3], [46, -4]].forEach((q, i) => { ctx.beginPath(); ctx.moveTo(cx + q[0] * 0.35, 118 + q[1] * 0.3); ctx.lineTo(cx + q[0] * 0.7 + (i & 1 ? 3 : -2), 118 + q[1] * 0.9); ctx.lineTo(cx + q[0], 118 + q[1]); ctx.stroke(); });
        // clarão
        const h = ctx.createRadialGradient(cx, cy, 8, cx, cy, 62); h.addColorStop(0, 'rgba(190,110,255,' + (0.5 + 0.15 * pul).toFixed(2) + ')'); h.addColorStop(0.55, 'rgba(120,50,220,.22)'); h.addColorStop(1, 'rgba(70,20,160,0)'); ctx.fillStyle = h; ctx.beginPath(); ctx.ellipse(cx, cy, 52, 64, 0, 0, TAU); ctx.fill();
        // rasgo
        let p = tear(cx, cy, 25, 56, T, 26, 1.16); path(ctx, p); ctx.fillStyle = '#7a2ae0'; ctx.fill(); p = tear(cx, cy, 25, 56, T, 26, 1); path(ctx, p); ctx.fillStyle = '#e9c8ff'; ctx.fill(); p = tear(cx, cy, 25, 54, T, 26, 0.84); path(ctx, p); ctx.fillStyle = '#0b0418'; ctx.fill();
        ctx.save(); ctx.clip();
        for (let i = 0; i < 4; i++) { const a = T * 0.9 + i * TAU / 4; ctx.strokeStyle = ['#3a1470', '#5a1fa8', '#2a0f58', '#8a3ae0'][i]; ctx.lineWidth = 6 - i; ctx.beginPath(); for (let k = 0; k < 16; k++) { const r = 3 + k * 2.6, an = a + k * 0.34, x = cx + cos(an) * r * 0.55, y = cy + sin(an) * r * 1.2; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
        ctx.fillStyle = '#04010a'; ctx.beginPath(); ctx.ellipse(cx, cy, 5 + pul * 2, 13 + pul * 3, 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 9; i++) { const k = (T * 0.35 + i * 0.137) % 1, an = i * 2.4 + T * 0.5; ctx.fillStyle = i % 3 ? '#d8b8ff' : '#ffffff'; ctx.fillRect(cx + cos(an) * (1 - k) * 20, cy + sin(an) * (1 - k) * 48, 2, 2); } ctx.restore();
        // raios
        ctx.strokeStyle = '#f4e2ff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const z = Math.floor(T * 5) * 7 + i * 13, r = (n) => { const v = sin(z * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }; if (r(0) < 0.45) continue; const sd = i & 1 ? 1 : -1; let x = cx + sd * 18, y = 24 + r(1) * 70; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += sd * (3 + r(k + 2) * 5); y += (r(k + 9) - 0.5) * 16; ctx.lineTo(x, y); } ctx.stroke(); }
        // dentes de pedra
        const horn = (d) => { const X = (v) => cx + d * v; ctx.beginPath(); ctx.moveTo(X(46), 122); ctx.lineTo(X(47), 92); ctx.lineTo(X(43), 64); ctx.lineTo(X(34), 38); ctx.lineTo(X(24), 22); ctx.lineTo(X(28), 44); ctx.lineTo(X(30), 68); ctx.lineTo(X(27), 94); ctx.lineTo(X(22), 122); ctx.closePath(); ctx.fillStyle = d < 0 ? '#3d3450' : '#2c253c'; ctx.fill(); ctx.strokeStyle = '#120b1e'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = d < 0 ? '#5c5074' : '#40365a'; ctx.beginPath(); ctx.moveTo(X(46), 120); ctx.lineTo(X(46), 92); ctx.lineTo(X(42), 66); ctx.lineTo(X(35), 44); ctx.lineTo(X(38), 70); ctx.lineTo(X(39), 94); ctx.lineTo(X(37), 120); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(210,140,255,' + (0.55 + 0.45 * pul).toFixed(2) + ')'; ctx.lineWidth = 2; [[34, 104], [35, 86], [35, 68]].forEach((q, i) => { ctx.beginPath(); ctx.moveTo(X(q[0] - 3), q[1] - 5); ctx.lineTo(X(q[0] + (i & 1 ? 3 : 1)), q[1]); ctx.lineTo(X(q[0] - 3), q[1] + 4); ctx.stroke(); }); };
        horn(-1); horn(1);
        // lascas flutuando
        for (let i = 0; i < 6; i++) { const a = T * 0.5 + i * TAU / 6, x = cx + cos(a) * (34 + (i % 2) * 8), y = 26 + sin(a * 1 + i) * 20 + sin(T * 1.6 + i) * 3, z = 3 + i % 3; ctx.fillStyle = '#4b4062'; ctx.beginPath(); ctx.moveTo(x, y - z - 1); ctx.lineTo(x + z, y); ctx.lineTo(x + 1, y + z + 1); ctx.lineTo(x - z, y + 1); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#c88aff'; ctx.fillRect(x - 1, y - 1, 2, 2); }
        ctx.restore();
        if (o.label !== 0) { ctx.save(); ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; const t = 'Fenda Instável', tw = ctx.measureText(t).width + 12, x = o.x + (o.w || GW) / 2; ctx.fillStyle = 'rgba(20,10,36,.86)'; ctx.fillRect(x - tw / 2, o.y - 18, tw, 16); ctx.fillStyle = '#ecdcff'; ctx.fillText(t, x, o.y - 6); ctx.restore(); }
    }
    /* fissura no chão para o próximo nível */
    function next(ctx, o, T, glow) {
        const w = o.w || 92, h = o.h || 56, cx = o.x + w / 2, cy = o.y + h / 2, c = rgb(glow || '#b07aff'), pul = 0.5 + 0.5 * sin(T * 3), ring = (k, st) => { ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, j = 1 + 0.13 * sin(i * 2.9 + T * 1.6) + 0.07 * sin(i * 5.1 - T * 2.3), x = cx + cos(a) * w / 2 * k * j, y = cy + sin(a) * h / 2 * k * j; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.fillStyle = st; ctx.fill(); };
        ring(1.12, css(c, 0.22 + 0.12 * pul)); ring(0.96, css(mix(c, [255, 255, 255], 0.5))); ring(0.86, css(mix(c, [10, 2, 24], 0.6))); ring(0.6, css(mix(c, [8, 2, 20], 0.82))); ring(0.34, '#05010c');
        ctx.strokeStyle = css(c, 0.85); ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = -T * 1.8 + i * TAU / 3; ctx.beginPath(); for (let k = 0; k < 9; k++) { const r = 0.2 + k * 0.075, an = a + k * 0.3; const x = cx + cos(an) * w / 2 * r, y = cy + sin(an) * h / 2 * r; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
        for (let i = 0; i < 6; i++) { const k = (T * 0.6 + i / 6) % 1, x = cx + sin(i * 2.4) * w * 0.34; ctx.fillStyle = css(mix(c, [255, 255, 255], 0.4), (1 - k).toFixed(2)); ctx.fillRect(x, cy - k * 38, 3, 5); }
    }

    /* ---------- decoração ---------- */
    const GLOWS = ['#b07aff', '#5affb0', '#ff9a4a', '#7affe0', '#ffd24a', '#8ae6ff', '#9affc0', '#ff6a2a', '#ff4a6a', '#d86aff'];
    (function decor() {
        const K = root.CastleArt && root.CastleArt.kit, A = root.Art; if (!K || !A) return; const { poly, OUT } = A, col = (o) => GLOWS[((o && o.v ? o.v : 1) - 1) % GLOWS.length], M = (c, d, k) => hex(mix(rgb(c), rgb(d), k));
        const X = (r) => ({ nv: 10, light: [0.5, r] });
        K.add('rift_crystal', 'Cristal da Fenda', 38, 52, [0.2, 0.72, 0.8, 1], (g, t, o) => { const c = col(o); K.shadow(g, 19, 48, 16, 4); [[8, 20, 5, -3], [30, 24, 5, 3], [19, 4, 8, 0]].forEach(([x, y, r, l]) => { poly(g, [x + l, y, x + r, y + r * 1.4, x + r * 0.7, 47, x - r * 0.7, 47, x - r, y + r * 1.4], M(c, '#160a2a', 0.35), OUT, 1.6); poly(g, [x + l, y, x + r * 0.1, y + r * 1.8, x - r * 0.1, 46, x - r * 0.7, 46, x - r, y + r * 1.4], M(c, '#ffffff', 0.25), null); poly(g, [x + l, y + 2, x - r * 0.5, y + r * 1.5, x - r * 0.4, 38, x - r * 0.8, y + r * 1.6], '#ffffff', null); }); }, X(100));
        K.add('rift_obelisk', 'Marco da Fenda', 34, 78, [0.08, 0.8, 0.92, 1], (g, t, o) => { const c = col(o); K.shadow(g, 17, 74, 17, 4); poly(g, [4, 74, 8, 22, 14, 6, 22, 11, 27, 26, 30, 74], '#332b45', OUT, 1.8); poly(g, [4, 74, 8, 22, 14, 6, 14, 74], '#544869', null); poly(g, [22, 11, 18, 20, 24, 24], '#1a1428', null); g.strokeStyle = c; g.lineWidth = 2.2; [[34, 0], [48, 1], [62, 2]].forEach(([y, k]) => { g.beginPath(); if (k === 0) { g.moveTo(14, y - 4); g.lineTo(21, y); g.lineTo(14, y + 4); } else if (k === 1) { g.moveTo(18, y - 5); g.lineTo(18, y + 5); g.moveTo(14, y); g.lineTo(22, y); } else { g.moveTo(14, y + 4); g.lineTo(18, y - 4); g.lineTo(22, y + 4); } g.stroke(); }); }, X(84));
        K.add('rift_arch', 'Arco Partido', 84, 74, [0.02, 0.82, 0.98, 1], (g, t, o) => { const c = col(o); K.shadow(g, 42, 70, 40, 4.5); poly(g, [4, 70, 6, 24, 16, 8, 34, 4, 38, 14, 24, 20, 20, 32, 21, 70], '#443a58', OUT, 1.8); poly(g, [4, 70, 6, 24, 16, 8, 12, 28, 11, 70], '#665a80', null); poly(g, [62, 70, 63, 36, 58, 28, 72, 26, 79, 40, 81, 70], '#372e4a', OUT, 1.8); poly(g, [48, 8, 56, 4, 60, 12, 52, 17], '#4c4162', OUT, 1.4); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(38, 13); g.lineTo(44, 18); g.lineTo(49, 14); g.moveTo(59, 14); g.lineTo(62, 21); g.lineTo(64, 27); g.moveTo(15, 40); g.lineTo(11, 48); g.lineTo(16, 56); g.moveTo(72, 46); g.lineTo(76, 54); g.lineTo(71, 62); g.stroke(); }, X(70));
        K.add('rift_shards', 'Lascas da Fenda', 44, 26, null, (g, t, o) => { const c = col(o);[[6, 18, 5], [17, 9, 4], [26, 19, 6], [37, 11, 4]].forEach(([x, y, r]) => { poly(g, [x, y - r, x + r, y, x + r * 0.2, y + r * 0.8, x - r, y + r * 0.2], M(c, '#1a0c30', 0.45), OUT, 1.3); poly(g, [x, y - r, x + r * 0.2, y, x - r, y + r * 0.2], M(c, '#ffffff', 0.2), null); }); }, { nv: 10, flat: true });
        ['rift_crystal', 'rift_obelisk', 'rift_arch'].forEach((k) => { root.CATALOG.DECOR[k].tones = GLOWS; });
        if (root.LOS && root.LOS.LOW) ['rift_crystal', 'rift_arch'].forEach((k) => root.LOS.LOW.add(k));
    })();
    root.RiftArt = { bake, finish, floor, hazards, marks, gate, next, rng, mix, rgb, hex, GLOWS, GW, GH, voidTile, chunks };
})(typeof window !== 'undefined' ? window : globalThis);
