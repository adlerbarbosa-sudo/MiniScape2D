/* ============================================================
   MiniScape 2D - PLANTAÇÕES NO CHÃO
   Canteiros e hortas fazem parte do terreno: são desenhados junto com o chão (dentro de _ground, em index.html),
   então na câmera inclinada deitam na mesma perspectiva da estrada e da grama, e ninguém passa por trás deles.
   • Terra: canteiros vizinhos viram uma mancha só de terra arada, com a cor da estrada de terra e contorno irregular.
   • Plantas: vistas de cima, em fileiras sobre os sulcos; uma imagem pequena por espécie e fase, guardada.
   Crescer ou colher só troca essa imagem. Os blocos do chão (artworld.js, groundwork.js) não são refeitos.
   Tamanho, posição, clique e mundo salvo não mudam.
   API: is(o) · draw(ctx, objetos, área visível, T, mapa) · one(ctx, o) (peça avulsa: visão fantasma do editor)
   ============================================================ */
(function (root) {
    'use strict';
    const U = 2, PAD = 16, NEAR = 18, GROW = 9;   // px do mundo: pixel de arte, folga da imagem, distância que junta dois canteiros, quanto a terra passa do canteiro
    const is = (o) => !!o && (o.type === 'farm_plot' || (o.type === 'decor' && o.kind === 'veggies'));
    const px = () => !!(root.PX && PX.on && PX.on());
    const h2 = (a, b, s) => { const n = Math.sin(a * 127.1 + b * 311.7 + (s || 0) * 74.7) * 43758.5453; return n - Math.floor(n); };
    const soft = (x, y, d) => { x /= d; y /= d; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
    const W = (o) => o.w || 56, H = (o) => o.h || 46, rowsOf = (h) => Math.max(1, Math.round(h / 15)), colsOf = (w) => Math.max(1, Math.round(w / 14));
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const rgb = (hex) => { const v = parseInt(String(hex).slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };

    /* ---------- terra arada: um conjunto de canteiros que se tocam ---------- */
    const PATH = [116, 85, 58], RIDGE = [120, 87, 58], SOIL = [101, 71, 46], FURROW = [77, 53, 35];
    function soil(rects, grass) {
        let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const q of rects) { l = Math.min(l, q.x); t = Math.min(t, q.y); r = Math.max(r, q.x + W(q)); b = Math.max(b, q.y + H(q)); }
        const x0 = Math.floor((l - PAD) / U) * U, y0 = Math.floor((t - PAD) / U) * U, nx = Math.ceil((r + PAD - x0) / U), ny = Math.ceil((b + PAD - y0) / U), c = mk(nx, ny), g = c.getContext('2d'), id = g.createImageData(nx, ny), D = id.data, inside = new Uint8Array(nx * ny);
        const put = (x, y, col, k) => { if (x < 0 || y < 0 || x >= nx || y >= ny) return; const i = (y * nx + x) * 4; for (let j = 0; j < 3; j++) D[i + j] = Math.max(0, Math.min(255, col[j] * (k || 1))); D[i + 3] = 255; };
        for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
            const wx = x0 + x * U + 1, wy = y0 + y * U + 1; let d = 1e9, q = null;   // d < 0: dentro do canteiro
            for (const o of rects) { const ax = Math.max(o.x - wx, wx - o.x - W(o)), ay = Math.max(o.y - wy, wy - o.y - H(o)), e = ax > 0 && ay > 0 ? Math.hypot(ax, ay) : Math.max(ax, ay); if (e < d) { d = e; q = o; } }
            const rim = GROW - d + (soft(wx, wy, 11) - 0.5) * 9 + (h2(wx, wy, 5) - 0.5) * 2; if (rim < 0) continue;
            const n = h2(wx, wy, 1); let col = PATH, k = 0.95 + soft(wx, wy, 7) * 0.12;
            if (d + (soft(wx, wy, 6) - 0.5) * 4 < 0) { const f = ((wy - q.y) / H(q) * rowsOf(H(q)) + (soft(wx, wy, 9) - 0.5) * 0.16 + 1) % 1; col = f < 0.14 || f > 0.92 ? FURROW : f < 0.34 ? RIDGE : f < 0.68 ? SOIL : [90, 62, 41]; }
            if (n > 0.94) k *= 1.13; else if (n < 0.08) k *= 0.87; if (rim < 2.4) k *= 0.8;   // torrões e a beirada mais escura
            put(x, y, col, k); inside[y * nx + x] = 1;
        }
        /* a grama do lugar invade a beirada, e uns torrões e pedrinhas ficam para fora */
        const G = rgb(/^#[0-9a-f]{6}$/i.test(grass || '') ? grass : '#4a6b2d');
        for (let y = 2; y < ny - 2; y++) for (let x = 2; x < nx - 2; x++) {
            const i = y * nx + x; if (!inside[i] || (inside[i + 1] && inside[i - 1] && inside[i + nx] && inside[i - nx])) continue; const n = h2(x0 / U + x, y0 / U + y, 9);
            if (n < 0.13) { put(x, y, G, 0.8); put(x, y - 1, G, 1.25); put(x + 1, y - 2, G, 1.45); put(x - 1, y - 1, G, 1.1); }
            else if (n > 0.95) { put(x, y, [150, 144, 134]); put(x + 1, y, [128, 122, 114]); put(x, y + 1, FURROW); put(x + 1, y + 1, FURROW); }
            else if (n > 0.88) { put(x, y, RIDGE, 1.08); put(x, y + 1, FURROW); }
        }
        g.putImageData(id, 0, 0); return { c, x: x0, y: y0, w: nx * U, h: ny * U };
    }

    /* ---------- plantas vistas de cima ---------- */
    /* e(x, y, rx, ry, cor): mancha oval. No pixel art cai na grade de 2 px; no Clássico é lisa */
    function pen(w, h, pix) {
        const k = pix ? 1 / U : 2, c = mk(Math.ceil(w * k), Math.ceil(h * k)), g = c.getContext('2d'); if (!pix) g.scale(k, k);
        const e = (x, y, rx, ry, col) => {
            g.fillStyle = col; if (!pix) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.3); g.fill(); return; }
            const X = Math.floor(x / U), Y = Math.floor(y / U), a = rx / U, b = ry / U; g.fillRect(X, Y, 1, 1);
            for (let j = -Math.ceil(b); j <= b; j++) { const s = 1 - (j * j) / (b * b + 0.01); if (s < 0) continue; const m = Math.floor(a * Math.sqrt(s)); g.fillRect(X - m, Y + j, m * 2 + 1, 1); }
        };
        return { c, e };
    }
    /* folhas em roda: n folhas de comprimento r */
    function rosette(e, x, y, r, n, seed, dark, mid, lite) {
        const a0 = h2(seed, 1) * 6.3; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, q = r * (0.75 + h2(seed, i + 2) * 0.35); for (let s = 0.35; s <= 1; s += 0.3) { const X = x + Math.cos(a) * q * s, Y = y + Math.sin(a) * q * 0.72 * s; if (!p) e(X, Y + 1.4, 1.6, 1.3, dark); else e(X, Y, 1.3, 1, Math.sin(a) < -0.1 ? lite : mid); } }
        e(x, y, 1.2, 1, lite);
    }
    const bush = (e, x, y, r, seed, dark, mid, lite) => { const b = [[-0.5, 0.15], [0.5, 0.1], [0, -0.4], [0.05, 0.4]]; b.forEach((q) => e(x + q[0] * r, y + q[1] * r + 1.4, r * 0.62, r * 0.5, dark)); b.forEach((q) => e(x + q[0] * r, y + q[1] * r, r * 0.52, r * 0.4, mid)); b.forEach((q, i) => { if (h2(seed, i) > 0.25) e(x + q[0] * r - 1, y + q[1] * r - 1, r * 0.2, r * 0.14, lite); }); };
    const SHADE = 'rgba(38,22,10,0.45)', TONE = { wheat: ['#4a6a24', '#7d9a38', '#a8bf52'], carrot: ['#2c6426', '#4b9438', '#7cc254'], potato: ['#28522a', '#3f7a38', '#63a04c'], herb: ['#2a6a3c', '#46a052', '#86d67a'], mana: ['#22585a', '#3a8a80', '#6cc4ae'] };
    const DRAW = {
        /* trigo: tufos finos que douram e fecham a fileira */
        wheat(e, x, y, r, st, s) {
            const C = st >= 4 ? ['#8a6420', '#d0a03a', '#f2d272'] : st === 3 ? ['#6a6a24', '#a8a440', '#d2c860'] : TONE.wheat; const n = 4 + st * 2;
            for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const X = x + (h2(s, i) - 0.5) * r * 2.2, Y = y + (h2(s, i + 20) - 0.5) * r * 1.3; if (!p) e(X, Y + 2, 1, 1.6, C[0]); else { e(X, Y, 0.9, 1.8, C[1]); e(X, Y - 2, 0.6, 0.6, C[2]); } }
        },
        carrot(e, x, y, r, st, s) { rosette(e, x, y - (st >= 4 ? 1 : 0), r, 6, s, ...TONE.carrot); if (st >= 4) { e(x, y + r * 0.5 + 1.5, 2.6, 2.2, '#9a4412'); e(x, y + r * 0.5 + 0.5, 2.2, 1.6, '#ee8428'); e(x - 1, y + r * 0.5 - 0.5, 0.6, 0.6, '#ffb868'); } },
        potato(e, x, y, r, st, s) { if (st >= 4) [[-0.95, 0.55], [0.85, 0.65], [0.1, 0.95]].forEach((q) => { e(x + q[0] * r, y + q[1] * r + 1, 2.4, 2, '#7a5a30'); e(x + q[0] * r, y + q[1] * r, 2.1, 1.5, '#d2b076'); }); bush(e, x, y - (st >= 4 ? 1.5 : 0), r, s, ...TONE.potato); if (st === 3) e(x + 1, y - 1, 0.9, 0.9, '#f0e8f4'); },
        herb(e, x, y, r, st, s) { rosette(e, x, y, r, 8, s, ...TONE.herb); if (st >= 4) for (let i = 0; i < 2; i++) { const a = i * 2.6 + s; e(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.42, 0.9, 0.9, i % 2 ? '#fdf6c8' : '#ffffff'); } },
        mana(e, x, y, r, st, s) { rosette(e, x, y, r, 5, s, ...TONE.mana); if (st === 3) e(x, y, 1.6, 1.4, '#5c86d8'); if (st >= 4) { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; e(x + Math.cos(a) * 3.4, y + Math.sin(a) * 2.8 + 1, 1.8, 1.5, '#34509e'); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; e(x + Math.cos(a) * 3.2, y + Math.sin(a) * 2.6, 1.6, 1.3, i < 2 || i > 3 ? '#a8ccff' : '#7aa8ff'); } e(x, y, 0.9, 0.9, '#fff6c0'); } },
        /* só da horta de enfeite */
        cabbage(e, x, y, r) { e(x, y + 1.6, r * 0.95, r * 0.78, '#2c6426'); e(x, y, r * 0.9, r * 0.72, '#5aa446'); e(x - 0.5, y - 0.5, r * 0.55, r * 0.42, '#8fce68'); e(x - 1, y - 1, r * 0.22, r * 0.16, '#cdeea0'); },
        tomato(e, x, y, r, st, s) { bush(e, x, y, r, s, ...TONE.carrot); [[-0.5, 0.3], [0.45, 0], [0, -0.45]].forEach((q) => { e(x + q[0] * r, y + q[1] * r + 0.8, 1.7, 1.5, '#8a1f18'); e(x + q[0] * r, y + q[1] * r, 1.4, 1.1, '#e8483a'); }); }
    };
    const stageOf = (st) => (st.ready ? 4 : st.k < 0.12 ? 0 : st.k < 0.42 ? 1 : st.k < 0.76 ? 2 : 3), SIZE = [2, 3.6, 5.2, 6.2, 6.8];
    const spots = (w, h) => { const R = rowsOf(h), C = colsOf(w), l = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) l.push([(c + 0.5) * w / C, (r + 0.5) * h / R, r, c]); return l; };
    function plants(crop, st, w, h, v, pix) {
        const { c, e } = pen(w + 8, h + 8, pix);   // folga de 4 px em volta
        for (const [sx, sy, r, q] of spots(w, h)) {
            const s = v * 31 + r * 7 + q * 3 + 1, x = sx + 4 + (h2(s, 4) - 0.5) * 2.4, y = sy + 4 + (h2(s, 5) - 0.5) * 1.6, R = SIZE[st] * (0.92 + h2(s, 6) * 0.16), k = crop === 'mix' ? ['cabbage', 'carrot', 'tomato'][(r + v) % 3] : crop;
            e(x + 0.6, y + 2, R * 0.95 + 0.6, R * 0.6 + 0.6, SHADE);
            if (st === 0) { const T = TONE[k]; e(x, y + 1, 1, 0.8, T[0]); e(x - 1.6, y - 0.6, 1, 0.7, T[2]); e(x + 1.6, y - 0.6, 1, 0.7, T[1]); } else DRAW[k](e, x, y, R, st, s);
        }
        return c;
    }

    /* ---------- na tela ---------- */
    const sprites = new Map(), variant = (o) => { let n = 0; for (const ch of String(o.id)) n = (n * 31 + ch.charCodeAt(0)) % 997; return n % 4; };
    function growth(o) { if (o.type === 'decor') return { crop: 'mix', stage: 4 }; let st = null; try { st = root.Content && Content.cropState(o); } catch (e) { } return st && DRAW[st.crop] ? { crop: st.crop, stage: stageOf(st), ready: st.ready } : null; }
    function crops(g, o, T) {
        const gr = growth(o); if (!gr) return; const w = W(o), h = H(o), pix = px(), key = [gr.crop, gr.stage, w, h, variant(o), pix ? 1 : 0].join('|');
        let c = sprites.get(key); if (!c) { if (sprites.size > 240) sprites.clear(); c = plants(gr.crop, gr.stage, w, h, variant(o), pix); sprites.set(key, c); }
        const x = Math.round(o.x / U) * U - 4, y = Math.round(o.y / U) * U - 4, pre = g.imageSmoothingEnabled; g.imageSmoothingEnabled = !pix; if (pix) g.drawImage(c, x, y, c.width * U, c.height * U); else g.drawImage(c, x, y, w + 8, h + 8); g.imageSmoothingEnabled = pre;
        if (gr.ready) {   // pronto para colher: brilhos pequenos, um de cada vez, sobre as plantas
            const L = spots(w, h), n = Math.floor(T * 1.1 + variant(o) * 0.37), f = (T * 1.1 + variant(o) * 0.37) % 1; if (f < 0.7) { const p = L[Math.floor(h2(n, variant(o), 3) * L.length)], X = x + 4 + Math.round(p[0] / U) * U, Y = y + 2 + Math.round(p[1] / U) * U; g.fillStyle = '#fff3b0'; g.fillRect(X, Y, U, U); if (f > 0.18 && f < 0.52) { g.fillRect(X - U, Y, U * 3, U); g.fillRect(X, Y - U, U, U * 3); } }
        }
    }
    function patch(g, p) { const pre = g.imageSmoothingEnabled; g.imageSmoothingEnabled = !px(); g.drawImage(p.c, p.x, p.y, p.w, p.h); g.imageSmoothingEnabled = pre; }
    /* separa em grupos de canteiros vizinhos; a imagem de cada grupo só é refeita se ele mudar */
    function groups(list) {
        const left = list.slice(), out = []; while (left.length) { const G = [left.pop()]; for (let i = 0; i < G.length; i++) for (let j = left.length - 1; j >= 0; j--) { const a = G[i], b = left[j]; if (b.x - a.x - W(a) < NEAR && a.x - b.x - W(b) < NEAR && b.y - a.y - H(a) < NEAR && a.y - b.y - H(b) < NEAR) G.push(left.splice(j, 1)[0]); } out.push(G); } return out;
    }
    let last = { sig: null, P: [] }, inGround = false; const old = new Map();
    function patches(list, m) {
        const col = (m && m.color) || '', sig = col + list.map((o) => o.x + ',' + o.y + ',' + W(o) + ',' + H(o)).join(';'); if (last.sig === sig) return last.P;
        const keep = new Map(), P = groups(list).map((G) => { const k = col + G.map((o) => o.x + ',' + o.y + ',' + W(o) + ',' + H(o)).sort().join(';'), p = old.get(k) || { G }; keep.set(k, p); return p; });
        old.clear(); keep.forEach((p, k) => old.set(k, p)); last = { sig, P }; return P;
    }
    function draw(g, cur, V, T, m) {
        const L = cur.filter((o) => is(o) && o.active !== false); if (!L.length) return; const see = (x, y, w, h) => x < V.x + V.w && x + w > V.x && y < V.y + V.h && y + h > V.y;
        for (const p of patches(L, m)) {
            if (!p.b) { const x = Math.min(...p.G.map((o) => o.x)), y = Math.min(...p.G.map((o) => o.y)); p.b = [x - PAD, y - PAD, Math.max(...p.G.map((o) => o.x + W(o))) - x + PAD * 2, Math.max(...p.G.map((o) => o.y + H(o))) - y + PAD * 2]; }
            if (!see(...p.b)) continue; if (!p.s) p.s = soil(p.G, m && m.color); patch(g, p.s);
        }
        inGround = true; try { for (const o of L) if (see(o.x - 8, o.y - 8, W(o) + 16, H(o) + 16) && !(root.SpellTerrain && SpellTerrain.draw(g, o, T))) crops(g, o, T); } finally { inGround = false; }   // horta atingida por magia: some e volta a crescer, a terra fica
    }
    function one(g, o, T) {
        if (!inGround) { const k = 'soil|' + W(o) + '|' + H(o); let s = sprites.get(k); if (!s) { s = soil([{ x: 0, y: 0, w: W(o), h: H(o) }]); sprites.set(k, s); } patch(g, { c: s.c, x: o.x + s.x, y: o.y + s.y, w: s.w, h: s.h }); }
        crops(g, o, T || 0);
    }
    root.FarmGround = { is, draw, one, _stats: () => ({ sprites: sprites.size, patches: last.P.filter((p) => p.s).length }) };
})(typeof window !== 'undefined' ? window : globalThis);
