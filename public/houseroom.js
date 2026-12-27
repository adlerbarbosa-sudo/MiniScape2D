/* ============================================================
   MiniScape 2D - O INTERIOR DAS CASAS (mapa "casa")
   A sala (piso, paredes, lareira, janelas) e os móveis com volume na câmera inclinada.
   • Só o desenho: posição, tamanho no chão, colisão e a casa salva (player.house) continuam em world2.js.
   • Câmera inclinada: a sala é uma caixa aberta em pé. Câmera plana: o mesmo piso e a mesma parede, deitados.
   • Os móveis (os mesmos nas duas câmeras) ficam em housefurn.js.
   • Texturas ficam prontas na entrada da casa, atrás da cortina; depois disso só o fogo, o relógio e a poeira se mexem.
   API: begin · drawRoom · back · queue · ghost · pick · floorPoly · onFloor · standAt · toPlane · rug · exit · glow · K (primitivas)
   ============================================================ */
(function (root) {
    'use strict';
    const Tilt = root.Tilt, TW = root.TiltWalls, Art = root.Art; if (!Tilt || !TW || !Art || !Art.kit) return;
    /* de onde se vê: na câmera inclinada é a perspectiva do jogo (tilt.js); na plana, de cima e um pouco de frente, sem perspectiva */
    let V = Tilt.S, flat = false; const FLATZ = 0.8;
    const P = (x, y, z) => (flat ? { x: x + V.off.x, y: y + V.off.y - (z || 0) * FLATZ, f: 1 } : TW.P(x, y, z || 0));
    function begin(canvas, off, LW, LH) { if ((glassK += Fps.k) >= 0.9) { glassK = 0; glassT++; } flat = !Tilt.on(); V = flat ? { sx: canvas.width / LW, sy: canvas.height / LH, LW, LH, cx: LW / 2, off } : Tilt.S; }
    const tilted = () => { V = Tilt.S; flat = false; };   // para quem desenha blocos fora da casa (tiltfurn.js)
    const screen = (g) => g.setTransform(V.sx, 0, 0, V.sy, 0, 0);   // coordenadas da tela, as que P devolve
    /* desenha algo com outra vista (miniatura do editor) e volta */
    function withView(v, fn) { const a = V, b = flat; V = v; flat = true; try { fn(); } finally { V = a; flat = b; } }
    const OUT = '#1c120a', H = 126, X0 = 62, X1 = 838, YB = 148, YF = 584, FIRE = 158, CAP = 26, LOW = 16, TAU = Math.PI * 2;
    const WINX = [110, 686], WZ = 40, WW = 104, WH = 66;   // janelas: x, altura do peitoril, tamanho (o mesmo vidro que windowview.js preenche)
    const pxOn = () => !!(root.PX && PX.on && PX.on() && PX.pixelize), on = () => Tilt.on(), midX = () => V.cx - V.off.x;
    const shade = (c, k) => Art.shade(c, k), rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    /* ---------- texturas (em pixel ou lisas, conforme a opção do jogo) ---------- */
    const mem = new Map();
    function tex(key, w, h, draw) {
        w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); const px = pxOn(), id = key + '|' + w + 'x' + h + '|' + px; let t = mem.get(id); if (t) return t; let c;
        if (px) c = (PX.crisp || PX.pixelize)(w, h, (g) => draw(g, w, h), true); else { c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); draw(g, w, h); }
        t = { c, k: c.width / w, w, h }; mem.set(id, t); return t;
    }
    const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const edge = (g, w, h, c) => { g.fillStyle = c || OUT; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); };
    const wood = (c, vert) => (g, w, h) => {
        box(g, 0, 0, w, h, c); g.fillStyle = shade(c, 0.14); vert ? g.fillRect(2, 2, 2, h - 4) : g.fillRect(2, 2, w - 4, 2);
        g.fillStyle = shade(c, -0.16); if (vert) for (let x = 12; x < w - 4; x += 12) g.fillRect(x, 2, 2, h - 4); else for (let y = 12; y < h - 4; y += 12) g.fillRect(2, y, w - 4, 2); edge(g, w, h);
    };

    /* ---------- faces em perspectiva ---------- */
    /* frente (y fixo) ou tampo (z fixo): poucas faixas, cada uma inclinada para emendar na seguinte. Faixa reta deixava a borda em degraus, e
       estante, cama e janela pareciam empilhadas torto. O número de faixas sai do quanto a face abre: o erro na borda fica abaixo de 1 px */
    function rows(g, t, x0, x1, at, min) {
        let p = at(0); const e = at(1), w = x1 - x0, sw = t.c.width, n = Math.max(min || 1, Math.ceil(w * Math.abs(e.f - p.f) / (w > 200 ? 4 : 2.6))), sh = t.c.height / n, mx = (x0 + x1) / 2 + V.off.x - V.cx;
        for (let i = 0; i < n; i++) {
            const q = at((i + 1) / n), h = q.y - p.y; if (h > 0 && q.y > 0 && p.y < V.LH && Math.max((mx + w / 2) * p.f, (mx + w / 2) * q.f) > -V.cx - 3 && Math.min((mx - w / 2) * p.f, (mx - w / 2) * q.f) < V.LW - V.cx + 3) { const f = (p.f + q.f) / 2, a = V.cx + mx * p.f, k = mx * (q.f - p.f); g.setTransform(V.sx * w * f / sw, 0, V.sx * k / sh, V.sy * h / sh, V.sx * (a - w * f / 2), V.sy * p.y); g.drawImage(t.c, 0, i * sh, sw, sh, 0, 0, sw + 0.3 * sw / (w * f), sh * (1 + 1 / h)); } p = q;
        }
    }
    const front = (g, t, x0, x1, y, z0, z1) => rows(g, t, x0, x1, (k) => P(0, y, z1 - (z1 - z0) * k));
    const top = (g, t, x0, x1, ya, yb, z) => rows(g, t, x0, x1, (k) => P(0, ya + (yb - ya) * k, z), Math.ceil((yb - ya) / 90));
    /* lado (x fixo): a textura é a face vista de fora; flip = face que olha para a direita */
    function side(g, t, x, ya, yb, z0, z1, flip, xb) {   // xb: x do fim, para um painel na diagonal
        const n = Math.max(1, Math.ceil((yb - ya) / (yb - ya > 200 ? 14 : 30))), sw = t.c.width / n, sh = t.c.height;
        for (let i = 0; i < n; i++) {
            const a = ya + (yb - ya) * i / n, b = ya + (yb - ya) * (i + 1) / n, l = flip ? b : a, r = flip ? a : b, u = flip ? n - 1 - i : i, at = (y) => (xb === undefined ? x : x + (xb - x) * (y - ya) / (yb - ya)), A = P(at(l), l, z1), B = P(at(r), r, z1), C = P(at(l), l, z0); if (Math.max(A.y, B.y, C.y) < 0 || Math.min(A.y, B.y) > V.LH || Math.max(A.x, B.x, C.x, B.x + C.x - A.x) < -2 || Math.min(A.x, B.x, C.x, B.x + C.x - A.x) > V.LW + 2) continue;
            g.setTransform(V.sx * (B.x - A.x) / sw, V.sy * (B.y - A.y) / sw, V.sx * (C.x - A.x) / sh, V.sy * (C.y - A.y) / sh, V.sx * A.x, V.sy * A.y); g.drawImage(t.c, u * sw, 0, sw, sh, 0, 0, sw + 0.3, sh + 0.3);
        }
    }
    function poly(g, pts, fill, stroke, lw) { g.setTransform(V.sx, 0, 0, V.sy, 0, 0); g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1], p[2] || 0); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.5; g.stroke(); } }
    /* ctx num plano em pé: (x do mundo, -altura) */
    function wallAt(g, x, y) { const a = P(x, y, 0), b = P(x, y, 80); g.setTransform(V.sx * (a.f + b.f) / 2, 0, V.sx * (a.x - b.x) / 80, V.sy * (a.y - b.y) / 80, V.sx * (a.x - x * (a.f + b.f) / 2), V.sy * a.y); }
    /* ctx em pé, de frente, com os pés na linha footY do chão (coordenadas do mundo) */
    function standAt(g, footY) { const a = P(0, footY, 0), f = a.f; g.setTransform(V.sx * f, 0, 0, V.sy * f, V.sx * (V.cx + (V.off.x - V.cx) * f), V.sy * (a.y - footY * f)); }
    /* ctx deitado no chão em volta de (x, y), em coordenadas do mundo */
    function onFloor(g, x, y) { const a = P(x, y, 0), b = P(x, y + 8, 0); const kx = (b.x - a.x) / 8, ky = (b.y - a.y) / 8; g.setTransform(V.sx * a.f, 0, V.sx * kx, V.sy * ky, V.sx * (a.x - x * a.f - y * kx), V.sy * (a.y - y * ky)); }

    /* bloco: b = [x0, y0, x1, y1, z0, z1]; get([face, largura, altura]) devolve a textura. Faces do mundo: F = frente, T = tampo, L e R = lados */
    function dark(t) { if (t.d) return t.d; const c = document.createElement('canvas'); c.width = t.c.width; c.height = t.c.height; const g = c.getContext('2d'); g.drawImage(t.c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(18,8,20,.3)'; g.fillRect(0, 0, c.width, c.height); return (t.d = { c }); }
    function block(g, b, get) {
        const m = midX(), w = b[2] - b[0], d = b[3] - b[1], h = b[5] - b[4];
        if (!flat) { if (b[2] < m) side(g, dark(get(['R', d, h])), b[2], b[1], b[3], b[4], b[5], true); else if (b[0] > m) side(g, dark(get(['L', d, h])), b[0], b[1], b[3], b[4], b[5], false); }
        front(g, get(['F', w, h]), b[0], b[2], b[3], b[4], b[5]); const t = get(['T', w, d]); if (t) top(g, t, b[0], b[2], b[1], b[3], b[5]);   // sem tampo: há outra peça em cima
    }

    /* ============================ A SALA ============================ */
    function drawFloor(g) {
        const R = rnd(7), cols = ['#a87a44', '#9c6e3b', '#b3844c', '#a27340', '#aa7d49'];
        box(g, 0, 0, 900, 640, '#1a120c');
        for (let y = YB, r = 0; y < 562; y += 24, r++) {
            let x = X0 - (r % 3) * 44; while (x < X1) {
                const len = 100 + Math.floor(R() * 50) * 2, a = Math.max(x, X0), w = Math.min(x + len, X1) - a, c = cols[Math.floor(R() * cols.length)]; if (w > 0) { box(g, a, y, w, 24, c); box(g, a, y, w, 2, shade(c, 0.12)); box(g, a, y + 22, w, 2, shade(c, -0.32)); box(g, a + w - 2, y, 2, 24, shade(c, -0.32)); for (let k = 0; k < 3; k++) { const l = 14 + R() * 40; box(g, a + 6 + R() * Math.max(1, w - l - 12), y + 6 + k * 5, Math.min(l, w - 8), 2, shade(c, -0.1)); } box(g, a + 4, y + 10, 2, 2, shade(c, -0.4)); box(g, a + w - 8, y + 10, 2, 2, shade(c, -0.4)); }
                x += len;
            }
        }
        box(g, 392, YB, 116, 34, '#5d5a55'); for (let i = 0; i < 4; i++) { box(g, 394 + i * 28, YB, 26, 32, i % 2 ? '#8b877f' : '#97938a'); box(g, 394 + i * 28, YB, 26, 2, '#aaa69c'); }   // pedra na frente da lareira
        bigRug(g, 290, 268, 320, 172);
        // soleira e degrau da porta
        box(g, 422, 560, 56, 26, '#6b4a2b'); box(g, 422, 560, 56, 2, '#8a6238'); box(g, 422, 572, 56, 2, '#4a3018'); [[414, 586, 72, 20], [404, 606, 92, 26]].forEach((q, i) => { box(g, q[0], q[1], q[2], q[3], i ? '#7f7b73' : '#918d84'); box(g, q[0], q[1], q[2], 2, '#b3afa5'); box(g, q[0], q[1] + q[3] - 2, q[2], 2, '#4c4943'); for (let x = q[0] + 24 - i * 8; x < q[0] + q[2] - 4; x += 26) box(g, x, q[1] + 2, 2, q[3] - 4, '#605d56'); });
        box(g, 428, 530, 44, 26, '#6e4a26'); box(g, 432, 534, 36, 18, '#8a6032'); for (let x = 428; x < 472; x += 4) { box(g, x, 528, 2, 2, '#caa46a'); box(g, x, 556, 2, 2, '#caa46a'); }   // capacho
    }
    function bigRug(g, x, y, w, h) {
        for (let i = 0; i < h; i += 6) { box(g, x - 6, y + i + 1, 6, 2, '#d9c08a'); box(g, x + w, y + i + 1, 6, 2, '#d9c08a'); }
        box(g, x, y, w, h, '#4e1a22'); box(g, x + 4, y + 4, w - 8, h - 8, '#c79a4a'); box(g, x + 8, y + 8, w - 16, h - 16, '#6e2430'); box(g, x + 22, y + 22, w - 44, h - 44, '#c79a4a'); box(g, x + 24, y + 24, w - 48, h - 48, '#8a2f36');
        const dia = (cx, cy, r, c) => { g.fillStyle = c; for (let i = -r; i <= r; i += 2) g.fillRect(cx - (r - Math.abs(i)) * 1.4, cy + i, (r - Math.abs(i)) * 2.8 + 2, 2); };
        for (let i = 20; i < w - 12; i += 20) { dia(x + i, y + 14, 4, '#e0b860'); dia(x + i, y + h - 16, 4, '#e0b860'); } for (let i = 34; i < h - 26; i += 20) { dia(x + 14, y + i, 4, '#e0b860'); dia(x + w - 16, y + i, 4, '#e0b860'); }
        const cx = x + w / 2, cy = y + h / 2; dia(cx, cy, 46, '#c79a4a'); dia(cx, cy, 42, '#3f3a63'); dia(cx, cy, 28, '#c79a4a'); dia(cx, cy, 24, '#6e2430'); dia(cx, cy, 10, '#e0b860'); [-1, 1].forEach((k) => { dia(cx + k * 96, cy, 18, '#c79a4a'); dia(cx + k * 96, cy, 14, '#3f3a63'); dia(cx + k * 96, cy, 5, '#e0b860'); });
    }
    /* sombra junto das paredes, por cima do piso em pixel */
    let _fl = null;
    function floorCv() {
        const px = pxOn(); if (_fl && _fl.px === px) return _fl.c; const t = tex('piso', 900, 640, drawFloor), c = document.createElement('canvas'); c.width = 900; c.height = 640; const g = c.getContext('2d'); g.imageSmoothingEnabled = !px; g.drawImage(t.c, 0, 0, 900, 640);
        const sh = (x0, y0, x1, y1, a, r) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(24,10,4,' + a + ')'); q.addColorStop(1, 'rgba(24,10,4,0)'); g.fillStyle = q; g.fillRect(r[0], r[1], r[2], r[3]); };
        sh(0, YB, 0, YB + 54, 0.55, [X0, YB, X1 - X0, 54]); sh(X0, 0, X0 + 46, 0, 0.5, [X0, YB, 46, 412]); sh(X1, 0, X1 - 46, 0, 0.5, [X1 - 46, YB, 46, 412]); sh(0, 560, 0, 524, 0.35, [X0, 524, X1 - X0, 36]);
        const q = g.createRadialGradient(450, 350, 120, 450, 350, 520); q.addColorStop(0, 'rgba(255,205,130,.10)'); q.addColorStop(1, 'rgba(14,6,0,.26)'); g.fillStyle = q; g.fillRect(X0, YB, X1 - X0, 412); _fl = { px, c }; return c;
    }

    /* papel de parede, lambri, vigas e tudo o que fica pendurado: de x = X0 a X1, altura H (z = 0 embaixo) */
    function paperBase(g, w) {
        box(g, 0, 0, w, H, '#8fa38a'); for (let x = 0; x < w; x += 32) { box(g, x, 0, 16, H, '#869a82'); for (let y = 16; y < 88; y += 24) { const o = (y / 24 | 0) % 2 ? 6 : 22; box(g, x + o, y, 2, 6, '#c9cf9f'); box(g, x + o - 2, y + 2, 6, 2, '#c9cf9f'); box(g, x + o, y + 2, 2, 2, '#e2c465'); } }
        box(g, 0, 86, w, 40, '#6b4527'); box(g, 0, 84, w, 4, '#a5733f'); box(g, 0, 84, w, 2, '#c48f55'); box(g, 0, 118, w, 8, '#43290f'); box(g, 0, 118, w, 2, '#80552f');
        for (let x = 4; x < w - 20; x += 44) { const l = Math.min(36, w - x - 4); box(g, x, 92, l, 22, '#4a2d15'); box(g, x + 2, 94, l - 2, 20, '#7d5330'); box(g, x + 4, 96, l - 6, 2, '#97683d'); }
        box(g, 0, 0, w, 10, '#4a2f18'); box(g, 0, 8, w, 2, '#2c1a0b'); box(g, 0, 0, w, 2, '#7d5530');
    }
    const post = (g, x) => { box(g, x, 0, 12, H, '#5a3a1e'); box(g, x + 2, 0, 2, H, '#7d5530'); box(g, x + 10, 0, 2, H, '#331e0d'); box(g, x - 2, 12, 16, 6, '#6b4527'); box(g, x - 2, 18, 16, 2, '#331e0d'); };
    function drawWall(g) {
        const w = X1 - X0, at = (x) => x - X0; paperBase(g, w); [0, 164, 306, 458, 600, w - 12].forEach((x) => post(g, x));
        WINX.forEach((q) => {
            const x = at(q), y = H - WZ - WH; box(g, x - 6, y - 6, WW + 12, WH + 12, '#3b2411'); box(g, x - 4, y - 4, WW + 8, WH + 8, '#7d5330'); box(g, x - 4, y - 4, WW + 8, 2, '#a5733f'); g.clearRect(x, y, WW, WH);
            box(g, x + WW / 2 - 2, y, 4, WH, '#5a3a1e'); box(g, x, y + WH / 2 - 2, WW, 4, '#5a3a1e'); box(g, x + WW / 2 - 2, y, 2, WH, '#8a6038');
            // cortinas com dobras e bandô
            [-1, 1].forEach((s) => { for (let i = 0; i < 13; i++) { const cx = s < 0 ? x - 14 + i * 2 : x + WW + 12 - i * 2, l = i < 8 ? WH + 12 : WH + 12 - (i - 7) * 11, c = ['#a03a48', '#8a2c3c', '#74222f', '#8a2c3c'][i % 4]; box(g, cx, y - 8, 2, l, c); } const bx = s < 0 ? x - 14 : x + WW - 2; box(g, bx, y + 32, 16, 4, '#e0b84a'); });
            for (let i = 0; i < WW + 32; i += 2) { const d = Math.abs((i % 24) - 12) / 2; box(g, x - 16 + i, y - 14, 2, 18 - d, (i / 2) % 4 ? '#93303f' : '#74222f'); } box(g, x - 18, y - 16, WW + 36, 4, '#d9a93a'); box(g, x - 18, y - 16, WW + 36, 2, '#f3d67c'); box(g, x - 22, y - 18, 6, 8, '#d9a93a'); box(g, x + WW + 16, y - 18, 6, 8, '#d9a93a');
            // jardineira no peitoril
            box(g, x + 6, y + WH - 2, WW - 12, 12, '#3b2411'); box(g, x + 8, y + WH, WW - 16, 8, '#99592f'); box(g, x + 8, y + WH, WW - 16, 2, '#c07a45'); const R = rnd(q); for (let i = 8; i < WW - 10; i += 4) { const h = 4 + Math.floor(R() * 4) * 2; box(g, x + i, y + WH - h, 4, h, R() < 0.5 ? '#4c8a45' : '#3a7038'); if (R() < 0.6) box(g, x + i, y + WH - h - 2, 4, 4, ['#e8607a', '#f2c84a', '#f4eee0', '#b98ae0'][Math.floor(R() * 4)]); }
        });
        // quadros
        const pic = (x, y, pw, ph, k) => {
            box(g, x - 6, y - 6, pw + 12, ph + 12, '#3b2411'); box(g, x - 4, y - 4, pw + 8, ph + 8, '#d9a93a'); box(g, x - 4, y - 4, pw + 8, 2, '#f7e08e'); box(g, x - 2, y - 2, pw + 4, ph + 4, '#7a5418'); const sky = k ? ['#54407a', '#a8557a', '#e8895a', '#f5c56e'] : ['#6fb2dc', '#94cbe8', '#bfe2ee', '#e6f1dc'];
            sky.forEach((c, i) => box(g, x, y + i * ph / 4, pw, ph / 4 + 1, c)); for (let i = 0; i < pw; i += 2) { const m = Math.abs(((i * 1.3 + 9) % 34) - 17), b = 9 + Math.sin(i / 7 + k) * 3; box(g, x + i, y + ph - 12 - (17 - m) * 0.9, 2, 28, k ? '#4a3560' : '#6d93a8'); box(g, x + i, y + ph - b, 2, b, k ? '#2c2744' : '#4f8a4a'); } box(g, x + pw * 0.66, y + 6, 6, 6, k ? '#ffe9a0' : '#fff6c8'); g.clearRect(x, y + ph + 6, 0, 0); box(g, x - 6, y + ph + 4, pw + 12, 2, '#3b2411');
        };
        pic(at(252), 32, 50, 36, 0); pic(at(598), 32, 50, 36, 1);
        // relógio (o pêndulo é ao vivo) e prateleira com potes
        const cx = at(340); box(g, cx, 22, 28, 60, '#3b2411'); box(g, cx + 2, 24, 24, 56, '#80522b'); box(g, cx - 2, 18, 32, 6, '#5a3a1e'); box(g, cx + 6, 14, 16, 4, '#5a3a1e'); g.fillStyle = OUT; g.beginPath(); g.arc(cx + 14, 38, 11, 0, TAU); g.fill(); g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(cx + 14, 38, 9, 0, TAU); g.fill(); box(g, cx + 13, 32, 2, 7, OUT); box(g, cx + 13, 37, 6, 2, OUT); box(g, cx + 6, 52, 16, 26, '#22140a');
        const sx = at(526); box(g, sx, 64, 46, 5, '#80522b'); box(g, sx, 64, 46, 2, '#b07a45'); box(g, sx + 4, 69, 4, 8, '#4a2d15'); box(g, sx + 38, 69, 4, 8, '#4a2d15'); [['#c8553d', 10, 16], ['#4a86a8', 8, 12], ['#e8d8b0', 12, 20], ['#6a9a4a', 8, 14]].reduce((x, q) => { box(g, x, 64 - q[2], q[1], q[2], OUT); box(g, x + 2, 66 - q[2], q[1] - 4, q[2] - 2, q[0]); box(g, x + 1, 62 - q[2], q[1] - 2, 3, '#d9b06a'); return x + q[1] + 2; }, sx + 1);
    }
    function drawSideWall(g, w) { paperBase(g, w); for (let x = 0; x < w; x += 106) post(g, Math.min(x, w - 12)); for (let x = 58; x < w - 40; x += 212) { box(g, x, 26, 40, 50, '#3b2411'); box(g, x + 2, 28, 36, 42, '#7a2734'); box(g, x + 2, 28, 36, 4, '#d9a93a'); box(g, x + 14, 40, 12, 16, '#d9a93a'); box(g, x + 18, 44, 4, 8, '#7a2734'); box(g, x + 2, 66, 36, 2, '#d9a93a'); } }
    const wallT = () => tex('parede', X1 - X0, H, drawWall), sideT = () => tex('lateral', YF - YB, H, (g, w) => { drawSideWall(g, w); g.fillStyle = 'rgba(34,14,4,.36)'; g.fillRect(0, 0, w, H); });
    const capT = (w, h) => tex('viga', w, h, (g) => { box(g, 0, 0, w, h, '#5a3a1e'); if (w > h) { box(g, 0, 0, w, 2, '#80552f'); for (let x = 60; x < w; x += 92) box(g, x, 2, 2, h - 4, '#331e0d'); } else for (let y = 60; y < h; y += 92) box(g, 2, y, w - 4, 2, '#331e0d'); edge(g, w, h, '#2a180a'); });

    /* lareira: corpo de pedra, console e chaminé */
    const stone = (g, w, h) => { box(g, 0, 0, w, h, '#4f4b46'); for (let y = 0, r = 0; y < h; y += 12, r++) for (let x = -(r % 2) * 10; x < w; x += 20) { const c = ['#97928a', '#857f77', '#a5a097', '#8e8880'][(r * 3 + Math.round(x / 20) + 8) % 4]; box(g, x + 2, y + 2, 18, 10, c); box(g, x + 2, y + 2, 18, 2, shade(c, 0.16)); } edge(g, w, h, '#2a2622'); };
    const hearth = (g, w, h) => { stone(g, w, h); const a = 20, b = w - 20, t = 22; g.fillStyle = '#2a2622'; g.beginPath(); g.moveTo(a - 4, h); g.lineTo(a - 4, t + 8); g.quadraticCurveTo(w / 2, t - 14, b + 4, t + 8); g.lineTo(b + 4, h); g.fill(); g.fillStyle = '#140a06'; g.beginPath(); g.moveTo(a, h); g.lineTo(a, t + 12); g.quadraticCurveTo(w / 2, t - 6, b, t + 12); g.lineTo(b, h); g.fill(); g.fillStyle = 'rgba(200,80,20,.28)'; g.fillRect(a, h - 22, b - a, 20); box(g, a + 8, h - 8, b - a - 16, 6, '#3a2412'); box(g, a + 14, h - 12, b - a - 34, 6, '#6a4524'); box(g, w / 2 - 6, 4, 12, 12, '#b3aea4'); };
    const shield = (g) => { const s = (x0, y0, x1, y1) => { g.strokeStyle = OUT; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = '#d5dbe0'; g.lineWidth = 2.6; g.stroke(); }; s(18, 42, 60, 6); s(62, 42, 20, 6); g.fillStyle = OUT; g.beginPath(); g.moveTo(26, 8); g.lineTo(54, 8); g.lineTo(54, 28); g.quadraticCurveTo(52, 40, 40, 46); g.quadraticCurveTo(28, 40, 26, 28); g.fill(); g.fillStyle = '#2f5f9a'; g.beginPath(); g.moveTo(29, 11); g.lineTo(51, 11); g.lineTo(51, 28); g.quadraticCurveTo(49, 37, 40, 42); g.quadraticCurveTo(31, 37, 29, 28); g.fill(); box(g, 38, 11, 4, 28, '#e0b84a'); box(g, 29, 20, 22, 4, '#e0b84a'); };
    const chimney = (g, w, h) => { stone(g, w, h); shield(g); };
    const fireplace = () => [
        { b: [414, YB, 486, 154, 76, H], f: ['cham', chimney, stone] }, { b: [396, YB, 504, FIRE, 0, 70], f: ['lar', hearth, stone] }, { b: [388, YB, 512, FIRE + 4, 70, 78], f: ['cons', wood('#7a4e28'), wood('#7a4e28')] }];

    const candle = (g, x, y, t) => { box(g, x - 3, y - 13, 6, 13, OUT); box(g, x - 2, y - 12, 4, 12, '#f2ead2'); const h = 6 + Math.sin(t * 11 + x) * 1.2; g.fillStyle = 'rgba(255,190,80,.22)'; g.beginPath(); g.arc(x, y - 17, 11, 0, TAU); g.fill(); box(g, x - 2, y - 14 - h, 4, h, '#ffb238'); box(g, x - 1, y - 13 - h * 0.6, 2, h * 0.6, '#fff2b0'); };
    function fire(g, T) {   // chamas e brasas dentro da boca da lareira; (450, 0) = chão da lareira
        const t = Math.floor(T * 12) / 12; g.fillStyle = 'rgba(255,120,30,' + (0.2 + 0.05 * Math.sin(T * 8)).toFixed(3) + ')'; g.beginPath(); g.ellipse(450, -16, 32, 20, 0, 0, TAU); g.fill();
        if (root.PX && PX.World && PX.World.flames && pxOn()) PX.World.flames(g, 450, -8, t, 3, 7, 11); else for (let i = 0; i < 6; i++) { const h = 20 + 7 * Math.sin(T * 6 + i * 2), x = 430 + i * 8; g.fillStyle = i % 2 ? '#ff9a2a' : '#ff5a1a'; g.beginPath(); g.moveTo(x - 6, -8); g.quadraticCurveTo(x, -8 - h, x + 6, -8); g.fill(); }
        for (let i = 0; i < 5; i++) { const q = (T * 0.5 + i / 5) % 1; g.fillStyle = 'rgba(255,190,90,' + (0.8 * (1 - q)).toFixed(2) + ')'; g.fillRect(436 + Math.sin(i * 3 + T) * 14, -14 - q * 26, 2, 2); }
    }
    function pendulum(g, T) { const a = Math.sin(T * 3.1) * 0.3; g.save(); g.translate(354, -72); g.rotate(a); box(g, -1, 0, 2, 16, '#d9a93a'); g.fillStyle = '#f3d67c'; g.beginPath(); g.arc(0, 18, 3.4, 0, TAU); g.fill(); g.restore(); }

    /* vidro: pedaço da vista de fora, num canvas pequeno, para entrar na perspectiva da parede. Cada quadro refaz uma das duas janelas */
    let glassT = 0, glassK = 0; const glass = [], paneAt = (WV, g, i) => { g.setTransform(0.5, 0, 0, 0.5, 0, 0); const ok = WV.pane(g, 0, 0, WW, WH, i * 68); g.setTransform(1, 0, 0, 1, 0, 0); return ok; };
    function paneCv(i) { const WV = root.WindowView, c = glass[i] || (glass[i] = document.createElement('canvas')); if (!c.width || c.width !== WW / 2) { c.width = WW / 2; c.height = WH / 2; } else if (glassT % 2 !== i || c._t === glassT) return c; c._t = glassT; const g = c.getContext('2d'); if (!(WV && paneAt(WV, g, i))) { g.fillStyle = '#9fd4f4'; g.fillRect(0, 0, c.width, c.height); } return c; }
    function lights(g, T) {   // no chão, por cima do piso: sol das janelas e calor da lareira
        const L = root.WindowView ? WindowView.light() : ['#fff0b0', 0.11]; g.save(); g.beginPath(); g.rect(X0, YB, X1 - X0, 412); g.clip();
        g.globalAlpha = Math.min(1, L[1] * 1.7); g.fillStyle = L[0]; WINX.forEach((x) => { for (const q of [[0, 50], [54, 104]]) { g.beginPath(); g.moveTo(x + q[0] + 16, 176); g.lineTo(x + q[1] + 16, 176); g.lineTo(x + q[1] * 1.25 + 84, 336); g.lineTo(x + q[0] * 1.25 + 84, 336); g.fill(); } }); g.globalAlpha = 1;
        const fl = 0.24 + 0.05 * Math.sin(T * 7) + 0.03 * Math.sin(T * 13.3), q = g.createRadialGradient(450, 176, 10, 450, 190, 200); q.addColorStop(0, 'rgba(255,165,70,' + fl.toFixed(3) + ')'); q.addColorStop(1, 'rgba(255,165,70,0)'); g.fillStyle = q; g.fillRect(250, YB, 400, 240); g.restore();
        g.fillStyle = 'rgba(255,245,200,.4)'; for (let i = 0; i < 8; i++) { const x = 140 + (i * 97 + T * 6) % 200, y = 180 + (i * 53 + T * 5) % 150; g.fillRect(x, y, 2, 2); g.fillRect(x + 576, y, 2, 2); }
    }
    /* chamado no lugar do chão: na câmera inclinada só o piso; na plana, a sala toda deitada */
    function drawRoom(g, o, T) {
        g.save(); g.translate(o.x, o.y); g.imageSmoothingEnabled = !pxOn(); g.drawImage(floorCv(), 0, 0); lights(g, T);
        if (!on()) {
            const y0 = 152 - H, t = wallT(), s = tex('lado', 32, 560, wood('#5a3a1e')), b = tex('baixo', 392, 28, wood('#5a3a1e'));
            WINX.forEach((x, i) => g.drawImage(paneCv(i), x, 152 - WZ - WH, WW, WH)); g.drawImage(t.c, X0, y0, X1 - X0, H); g.drawImage(s.c, 30, y0, 32, 588 - y0); g.drawImage(s.c, 838, y0, 32, 588 - y0); g.drawImage(b.c, 30, 560, 392, 28); g.drawImage(b.c, 478, 560, 392, 28);
            for (const m of fireplace()) { const q = m.b; g.drawImage(tex(m.f[0] + 'F', q[2] - q[0], q[5] - q[4], m.f[1]).c, q[0], 154 - q[5], q[2] - q[0], q[5] - q[4]); }
            g.translate(0, 154); fire(g, T); candle(g, 398, -78, T); candle(g, 502, -78, T); g.translate(0, -2); pendulum(g, T);
        }
        g.restore();
    }
    /* câmera inclinada: as três paredes em pé, atrás de tudo */
    function back(g, T) {
        if (flat) return;
        g.save(); g.imageSmoothingEnabled = !pxOn();
        try {
            WINX.forEach((x, i) => { const c = paneCv(i); front(g, { c }, x, x + WW, YB, WZ, WZ + WH); }); front(g, wallT(), X0, X1, YB, 0, H);
            const s = sideT(); side(g, s, X0, YB, YF, 0, H, true); side(g, s, X1, YB, YF, 0, H, false);
            top(g, capT(X1 - X0 + CAP * 2, CAP), X0 - CAP, X1 + CAP, YB - CAP, YB, H); const v = capT(CAP, YF - YB); top(g, v, X0 - CAP, X0, YB, YF, H); top(g, v, X1, X1 + CAP, YB, YF, H);
            const e = tex('ponta', CAP, H, wood('#5a3a1e', 1)); front(g, e, X0 - CAP, X0, YF, 0, H); front(g, e, X1, X1 + CAP, YF, 0, H);
            wallAt(g, 354, YB); pendulum(g, T); fireplace().forEach((m) => block(g, m.b, (k) => tex(m.f[0] + k[0], k[1], k[2], k[0] === 'F' ? m.f[1] : m.f[2])));
            wallAt(g, 450, FIRE); fire(g, T); wallAt(g, 398, FIRE); candle(g, 398, -78, T); wallAt(g, 502, FIRE); candle(g, 502, -78, T);
        } catch (e) { console.error('[casa] parede', e); } g.restore();
    }
    /* mureta da frente, com o vão da porta */
    function lowWall(g, x0, x1) { const w = x1 - x0; top(g, capT(w, 24), x0, x1, 560, YF, LOW); front(g, tex('mureta', w, LOW, wood('#4a2f18')), x0, x1, YF, 0, LOW); }
    function doorPost(g, x) { block(g, [x, 556, x + 8, YF, 0, 26], (k) => tex('umbral' + k[0], k[1], k[2], wood('#7a4e28', 1))); block(g, [x - 2, 554, x + 10, YF + 2, 26, 31], (k) => tex('capitel' + k[0], k[1], k[2], wood('#c08a3e'))); }
    /* porta de duas folhas, aberta para dentro */
    const leafT = () => tex('folha', 42, 62, (g, w, h) => { wood('#8a5a30', 1)(g, w, h); [10, h - 16].forEach((y) => { box(g, 2, y, w - 4, 5, '#3a3a40'); box(g, 2, y, w - 4, 1, '#74747c'); for (let x = 6; x < w - 4; x += 8) box(g, x, y + 2, 2, 2, '#a5a5ae'); }); box(g, w - 12, h / 2 - 2, 6, 6, OUT); box(g, w - 11, h / 2 - 1, 4, 4, '#f3d060'); });
    function leaf(g, l) { const x = l ? 420 : 480, e = l ? 398 : 502; poly(g, [[e, 522], [x, 558], [x + (l ? 9 : -9), 558], [e + (l ? 9 : -9), 524]], 'rgba(20,8,2,.3)'); side(g, l ? leafT() : dark(leafT()), e, 522, 558, 0, 60, l, x); poly(g, [[e, 520, 60], [x, 556, 60], [x, 560, 60], [e, 524, 60]], '#b07a45', OUT, 1); }

    /* entra na fila de profundidade de draw(); devolve true se a peça é desta sala */
    function queue(q, o, sortY) {
        if (!o.hf) return false; const add = (sy, fn) => q.push({ type: 'w3', sortY: sy, fn: (g) => { g.imageSmoothingEnabled = !pxOn(); fn(g); } });
        if (o.type === 'house_wall') { if (o.id === 'hf_w_bl' || o.id === 'hf_w_br') { const l = o.id === 'hf_w_bl'; if (!flat) add(YF, (g) => { lowWall(g, l ? X0 : 484, l ? 416 : X1); doorPost(g, l ? 412 : 480); }); add(545, (g) => leaf(g, l)); } return true; }
        HouseFurn.prep(o); const m = HouseFurn.shape(o); add(m.y + m.d, (g) => { if (hides(m)) g.globalAlpha = 0.45; HouseFurn.item(g, o, performance.now() / 1000); }); return true;
    }
    /* peça alta entre a câmera e o próprio jogador: fica translúcida, para ele nunca sumir */
    function hides(m) { const px = renderPX || player.x, py = (renderPY || player.y) + 8, foot = m.y + m.d; if (m.h < 40 || py >= foot || px < m.x - 14 || px > m.x + m.w + 14) return false; return P(px, foot, m.h).y < P(px, py, 0).y - 16; }

    /* ============================ EDITOR E CLIQUE ============================ */
    /* o que o jogador vê na tela debaixo do dedo: a peça da frente ganha; tapete só se não houver móvel */
    function pick(sx, sy, all) {
        const m = gameMaps[currentMap]; let best = null, bf = -1e9; if (currentMap !== 'casa' || !m) return null;
        for (const o of m.entities || []) {
            if (!o || !o.hf || o.hi === undefined || !(all || (o.type !== 'paint' && o.type !== 'decor'))) continue; const q = HouseFurn.shape(o), a = q.y + q.d;
            const c = [P(q.x, a, 0), P(q.x + q.w, a, 0), P(q.x, q.y, q.h), P(q.x + q.w, q.y, q.h), P(q.x, a, q.h), P(q.x + q.w, a, q.h)], X = c.map((p) => p.x), Y = c.map((p) => p.y); if (sx < Math.min(...X) || sx > Math.max(...X) || sy < Math.min(...Y) || sy > Math.max(...Y)) continue;
            const pr = isRug(o) ? a - 1e6 : a; if (pr >= bf) { bf = pr; best = o; }
        } return best;
    }
    const isRug = (o) => o.hf && o.type === 'paint' && !o.room;
    const floorPoly = (g, f, fill, stroke, lw) => poly(g, [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.h], [f.x, f.y + f.h]], fill, stroke, lw);
    /* peça que o editor está segurando: em pé no lugar certo, com o espaço dela marcado no chão */
    function ghost(g, o, foot, ok) {
        g.save(); floorPoly(g, foot, ok ? 'rgba(46,204,113,.3)' : 'rgba(231,76,60,.36)'); g.globalAlpha = 0.78; if (isRug(o)) { g.imageSmoothingEnabled = !pxOn(); top(g, rugT(o), o.x, o.x + o.w, o.y, o.y + o.h, 0); } else HouseFurn.item(g, o, performance.now() / 1000);
        g.globalAlpha = 1; g.setLineDash([6, 4]); floorPoly(g, foot, null, ok ? '#2ecc71' : '#e74c3c', 2.5); g.restore();
    }
    /* ponto do mundo (x, y, altura) -> coordenadas planas no plano em pé cuja linha do chão é py: é nele que os efeitos do treino são desenhados */
    function toPlane(x, y, z, py) { const p = P(x, y, z), a = P(0, py, 0); return { x: (p.x - V.cx) / a.f + V.cx - V.off.x, y: py + (p.y - a.y) / a.f }; }

    /* ============================ TAPETES E SAÍDA ============================ */
    function rugT(o) {
        const c = o.color || '#8a2b2b'; return tex('tap' + c, o.w, o.h, (g, w, h) => { const v = w >= h; for (let i = 1; i < (v ? h : w); i += 4) { if (v) { box(g, 0, i, 4, 2, '#e3cf9c'); box(g, w - 4, i, 4, 2, '#e3cf9c'); } else { box(g, i, 0, 2, 4, '#e3cf9c'); box(g, i, h - 4, 2, 4, '#e3cf9c'); } } const a = v ? 4 : 0, b = v ? 0 : 4; g.translate(a, b); w -= a * 2; h -= b * 2; box(g, 0, 0, w, h, shade(c, -0.4)); box(g, 2, 2, w - 4, h - 4, '#d2a650'); box(g, 5, 5, w - 10, h - 10, c); box(g, 11, 11, w - 22, h - 22, shade(c, -0.22)); for (let i = -14; i <= 14; i += 2) { box(g, w / 2 - (14 - Math.abs(i)), h / 2 + i, (14 - Math.abs(i)) * 2, 2, '#d2a650'); if (Math.abs(i) < 9) box(g, w / 2 - (9 - Math.abs(i)), h / 2 + i, (9 - Math.abs(i)) * 2, 2, c); } });
    }
    function rug(g, o) { if (!isRug(o)) return false; const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = !pxOn(); g.drawImage(rugT(o).c, o.x, o.y, o.w, o.h); g.imageSmoothingEnabled = s; return true; }
    function exit(g, o, T) {   // luz da rua entrando pela porta
        const cx = o.x + o.w / 2, y = o.y, a = 0.2 + 0.05 * Math.sin(T * 2), q = g.createLinearGradient(0, y + o.h, 0, y - 6); q.addColorStop(0, 'rgba(255,236,170,' + (a * 2).toFixed(3) + ')'); q.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(cx - 30, y + o.h); g.lineTo(cx + 30, y + o.h); g.lineTo(cx + 20, y - 6); g.lineTo(cx - 20, y - 6); g.fill();
        const b = Math.round(Math.sin(T * 4) * 1.5) * 2; g.fillStyle = OUT; for (let i = 0; i < 5; i++) g.fillRect(cx - 12 + i * 2 - 2, y + 26 + b + i * 2 - 2, 28 - i * 4, 6); g.fillStyle = '#ffd24a'; for (let i = 0; i < 6; i++) g.fillRect(cx - 12 + i * 2, y + 26 + b + i * 2, 24 - i * 4, 2);
        g.font = 'bold 12px PixelifySans, Arial'; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,10,4,.9)'; g.lineWidth = 3.5; g.strokeText(o.name || 'Sair da casa', cx, y + 16); g.fillStyle = '#fff0c4'; g.fillText(o.name || 'Sair da casa', cx, y + 16); g.textAlign = 'start';
    }
    /* à noite: a lareira e as velas iluminam a sala (chamado por env.js) */
    function glow(at, k, T) { const p = P(450, FIRE, 20), c = [P(398, FIRE, 95), P(502, FIRE, 95)], fl = 0.9 + 0.1 * Math.sin(T * 9) * Math.sin(T * 5.3); at(p.x, p.y, 240, 'rgba(255,140,60,0.95)', 0.75 * k * fl); c.forEach((q) => at(q.x, q.y, 70, 'rgba(255,190,100,0.9)', 0.5 * k * fl)); }
    root.HouseRoom = { begin, withView, drawRoom, back, queue, ghost, pick, floorPoly, onFloor, standAt, toPlane, rug, rugT, exit, glow, K: { P, screen, tex, box, edge, wood, poly, block, front, top, side, tilted, wallAt, shade, rnd, pxOn, midX, isFlat: () => flat, OUT, TAU } };
})(typeof window !== 'undefined' ? window : globalThis);
