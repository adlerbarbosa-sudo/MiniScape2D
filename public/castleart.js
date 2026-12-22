/* ============================================================
   MiniScape 2D - ARTE DO CASTELO (parte de dentro)
   Paredes, trono, cama de dossel, móveis nobres, cozinha e sala da guarda, usados por castles.js e pelo editor de mapa.
   • Tudo é decoração comum (CATALOG.DECOR): aparece na lista do editor e pode ser posto, movido e apagado em qualquer mapa.
   • Parede e topo de parede aceitam qualquer largura/altura: o desenho dos tijolos não estica.
   • CATALOG.DECOR[k].wall = peça de pendurar: quando está em cima de uma parede, é desenhada logo na frente dela.
   • CATALOG.DECOR[k].light = [altura da chama, raio]: ilumina no escuro (env.js).
   • Pisos internos (mármore, assoalho, laje, tapetes): cores de pintura próprias, com borda reta (terrain.js usa Art.FLOORS).
   ============================================================ */
(function (root) {
    'use strict';
    const A = root.Art, C = root.CATALOG; if (!A || !A.kit || !C) return;
    const { hash, shade, ell, poly, rrect, limb, lg, glow, tri, paint, OUT, PI, TAU } = A, { bricks } = A.kit, D = A.D, sin = Math.sin, cos = Math.cos;
    const GOLD = '#e8c04a', GOLDD = '#a8741a', shadow = (g, x, y, rx, ry) => ell(g, x, y, rx, ry, 'rgba(0,0,0,0.25)');
    const seedOf = (o) => (typeof (o && o.id) === 'number' ? o.id : 1);
    const v = (o, list) => list[(o && o.v ? o.v - 1 : 0) % list.length];
    const NEW = [];
    /* add(chave, nome, largura, altura, pé que bloqueia ou null, desenho, extras {per, n, wall, light}) */
    const add = (k, name, w, h, foot, fn, x) => {
        x = x || {}; NEW.push(k); C.DECOR[k] = { name, w, h, solid: !!foot }; if (foot) C.DECOR[k].foot = foot; if (x.wall) C.DECOR[k].wall = true; if (x.light) C.DECOR[k].light = x.light; D[k] = fn;
        if (x.per) { fn._live = true; if (root.PX && root.PX.liveDecor) root.PX.liveDecor(k, x.per, x.n); else (root._townLive = root._townLive || []).push([k, x.per, x.n]); }
    };
    const real = (g, o, k) => { const d = C.DECOR[k], W = (o && o.w) || d.w, H = (o && o.h) || d.h; g.scale(d.w / W, d.h / H); return [W, H]; };   // volta para a medida do mundo: a peça cresce sem esticar
    const crownIcon = (g, x, y, s, c) => { poly(g, [x - 6 * s, y + 4 * s, x - 7 * s, y - 4 * s, x - 3 * s, y, x, y - 6 * s, x + 3 * s, y, x + 7 * s, y - 4 * s, x + 6 * s, y + 4 * s], c || GOLD, OUT, 0.8 * s); };
    const wood = (g, x, y, w, h, c, r) => rrect(g, x, y, w, h, r === undefined ? 1.5 : r, lg(g, x, y, x, y + h, [[0, shade(c, 0.16)], [1, shade(c, -0.22)]]), OUT, 1.2);
    const flame = (g, x, y, t, k, s) => { const q = sin(t * TAU + k) * 1.1 * s; g.beginPath(); g.moveTo(x - 2.4 * s, y); g.quadraticCurveTo(x - 2.6 * s, y - 4 * s, x + q * 0.6, y - 8.4 * s - q * 0.6); g.quadraticCurveTo(x + 2.8 * s, y - 4 * s, x + 2.4 * s, y); g.closePath(); g.fillStyle = '#ff9a2f'; g.fill(); ell(g, x, y - 2.2 * s, 1.3 * s, 2.5 * s, '#fff0a0', null); };

    /* ---------- paredes ---------- */
    const WALL = '#b7ac9c', CAP = '#d8cfbf';
    add('castle_wall', 'Parede do Castelo', 74, 80, [0, 0.1, 1, 1], (g, t, o) => {
        const [W, H] = real(g, o, 'castle_wall'), c = v(o, [WALL, '#9aa0ac', '#a98f74']), cap = Math.min(20, H * 0.3);
        bricks(g, 0, cap, W, H - cap, c, 26, 13);
        g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(0, cap, W, 5); g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, cap + 5, W, 5);
        if (H > 60) { g.fillStyle = shade(c, -0.34); g.fillRect(0, H - 13, W, 13); g.fillStyle = shade(c, 0.1); g.fillRect(0, H - 13, W, 2.4); }
        g.fillStyle = shade(CAP, -0.05); g.fillRect(0, 0, W, cap); g.fillStyle = shade(CAP, 0.22); g.fillRect(0, 0, W, 3); g.fillStyle = shade(CAP, -0.35); g.fillRect(0, cap - 3, W, 3);
        g.fillStyle = 'rgba(70,56,40,0.25)'; for (let x = 40; x < W - 6; x += 52) g.fillRect(x, 3, 2, cap - 6);
    });
    add('castle_top', 'Topo de Parede do Castelo', 18, 74, [0, 0, 1, 1], (g, t, o) => {
        const [W, H] = real(g, o, 'castle_top'), hz = W > H; g.fillStyle = shade(CAP, -0.05); g.fillRect(0, 0, W, H); g.fillStyle = shade(CAP, 0.22); if (hz) g.fillRect(0, 0, W, 3); else g.fillRect(0, 0, 3, H);
        g.fillStyle = shade(CAP, -0.35); if (hz) g.fillRect(0, H - 3, W, 3); else g.fillRect(W - 3, 0, 3, H);
        g.fillStyle = 'rgba(70,56,40,0.25)'; if (hz) for (let x = 40; x < W - 6; x += 52) g.fillRect(x, 3, 2, H - 6); else for (let y = 40; y < H - 6; y += 52) g.fillRect(3, y, W - 6, 2);
    });
    add('castle_arch', 'Arco do Castelo', 154, 122, null, (g) => {
        [[0, 0], [134, 1]].forEach(([x, k]) => { shadow(g, x + 10, 120, 12, 3); rrect(g, x + 2, 34, 16, 84, 1, lg(g, x, 0, x + 20, 0, [[0, k ? '#cfc5b2' : '#e9e1d0'], [1, '#968b7a']]), OUT, 1.3); rrect(g, x, 110, 20, 11, 1.4, '#c4baa6', OUT, 1.2); rrect(g, x, 30, 20, 8, 1.4, GOLD, OUT, 1); });
        g.beginPath(); g.moveTo(0, 32); g.lineTo(0, 6); g.lineTo(154, 6); g.lineTo(154, 32); g.lineTo(136, 32); g.quadraticCurveTo(77, 6, 18, 32); g.closePath(); paint(g, lg(g, 0, 6, 0, 34, [[0, '#e4dbc8'], [1, '#a89c88']]), OUT, 1.4);
        rrect(g, -2, 1, 158, 7, 1.6, '#d8cfbf', OUT, 1.2); ell(g, 77, 13, 9, 7.4, '#8f1f2e', OUT, 1); crownIcon(g, 77, 13.6, 0.75);
    });
    add('castle_column', 'Coluna do Salão', 34, 108, [0.08, 0.84, 0.92, 1], (g) => {
        shadow(g, 17, 105, 17, 4); rrect(g, 1, 95, 32, 11, 2, '#b9ae9b', OUT, 1.3); rrect(g, 4, 89, 26, 8, 2, '#d4cab8', OUT, 1.1);
        rrect(g, 6, 16, 22, 75, 1, lg(g, 6, 0, 28, 0, [[0, '#cfc5b3'], [0.35, '#f6f0e2'], [1, '#978c7a']]), OUT, 1.3); g.strokeStyle = 'rgba(90,76,58,0.35)'; g.lineWidth = 1.4; [12, 17, 22].forEach((x) => { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 88); g.stroke(); });
        g.save(); g.beginPath(); g.rect(6, 34, 22, 30); g.clip(); poly(g, [6, 34, 28, 34, 28, 56, 17, 63, 6, 56], '#9b2233', OUT, 1); g.restore(); crownIcon(g, 17, 46, 0.8);
        rrect(g, 3, 10, 28, 8, 2, GOLD, OUT, 1.1); rrect(g, 0, 2, 34, 10, 2, '#d8cfbf', OUT, 1.3);
    });

    /* ---------- coisas de pendurar na parede ---------- */
    add('stained_glass', 'Vitral Real', 46, 62, null, (g, t, o) => {
        const p = v(o, [['#d8405a', '#3f7fd8', '#f0c03a', '#4ab07a'], ['#e88ab8', '#b07ae0', '#ffd98a', '#8ad0f0'], ['#4a78d8', '#7ac0f0', '#f4e08a', '#d86a4a']]);
        const shape = () => { g.beginPath(); g.moveTo(4, 60); g.lineTo(4, 24); g.quadraticCurveTo(5, 6, 23, 2); g.quadraticCurveTo(41, 6, 42, 24); g.lineTo(42, 60); g.closePath(); }; shape(); paint(g, '#5d5446', OUT, 2);
        g.save(); g.translate(23, 32); g.scale(0.84, 0.88); g.translate(-23, -32); shape(); g.clip();
        for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) { g.fillStyle = shade(p[(r * 2 + q * 3 + (r >> 1)) % 4], hash(r * 5 + q) * 0.3 - 0.05); g.fillRect(2 + q * 8.6, r * 9, 8.6, 9); }
        ell(g, 23, 26, 10, 10, p[2], '#3a3228', 1.6); crownIcon(g, 23, 27, 0.9, '#fff4c8'); g.strokeStyle = '#3a3228'; g.lineWidth = 1.3; [10.6, 19.2, 27.8, 36.4].forEach((x) => { g.beginPath(); g.moveTo(x, 37); g.lineTo(x, 64); g.stroke(); }); [36, 45, 54].forEach((y) => { g.beginPath(); g.moveTo(0, y); g.lineTo(46, y); g.stroke(); }); g.restore();
    }, { wall: true });
    add('tapestry', 'Tapeçaria Real', 38, 62, null, (g, t, o) => {
        const c = v(o, ['#9b2233', '#2b4c9b', '#b85c86', '#2f7a52']); rrect(g, 0, 2, 38, 4, 2, GOLD, OUT, 1); poly(g, [3, 5, 35, 5, 35, 52, 19, 61, 3, 52], lg(g, 0, 5, 0, 61, [[0, shade(c, 0.12)], [1, shade(c, -0.28)]]), OUT, 1.3);
        g.strokeStyle = GOLD; g.lineWidth = 1.6; g.beginPath(); g.moveTo(6.5, 7); g.lineTo(6.5, 50); g.lineTo(19, 57); g.lineTo(31.5, 50); g.lineTo(31.5, 7); g.stroke(); crownIcon(g, 19, 25, 1.25); tri(g, 14, 38, 24, 38, 19, 46, GOLD, OUT, 0.8);
    }, { wall: true });
    add('royal_portrait', 'Retrato da Família Real', 44, 38, null, (g, t, o) => {
        rrect(g, 1, 1, 42, 36, 2, GOLD, OUT, 1.4); rrect(g, 5, 5, 34, 28, 1, v(o, ['#3a5a6a', '#5a3a4a', '#4a5a3a']), GOLDD, 1); g.save(); g.beginPath(); g.rect(5, 5, 34, 28); g.clip();
        [[14, '#8f1f2e', '#e0ac7a', '#d8d0c0'], [30, '#d87aa8', '#f1c27d', '#e8b84a']].forEach((p) => { ell(g, p[0], 34, 9, 10, p[1], OUT, 1); ell(g, p[0], 19, 6, 7, p[3], OUT, 0.8); ell(g, p[0], 20, 4.4, 5, p[2], null); crownIcon(g, p[0], 12.4, 0.6); }); g.restore();
    }, { wall: true });

    /* ---------- salão do trono ---------- */
    add('throne', 'Trono Real', 64, 96, [0.06, 0.62, 0.94, 1], (g, t, o) => {
        const c = v(o, ['#a3243a', '#2b4c9b', '#b85c86']); shadow(g, 32, 93, 32, 4);
        g.beginPath(); g.moveTo(9, 80); g.lineTo(9, 22); g.quadraticCurveTo(12, 9, 32, 7); g.quadraticCurveTo(52, 9, 55, 22); g.lineTo(55, 80); g.closePath(); paint(g, lg(g, 9, 0, 55, 0, [[0, '#ffe08a'], [0.5, GOLD], [1, GOLDD]]), OUT, 1.6);
        g.beginPath(); g.moveTo(15, 70); g.lineTo(15, 25); g.quadraticCurveTo(18, 15, 32, 13); g.quadraticCurveTo(46, 15, 49, 25); g.lineTo(49, 70); g.closePath(); paint(g, lg(g, 0, 13, 0, 70, [[0, shade(c, 0.2)], [1, shade(c, -0.25)]]), OUT, 1.2);
        [[24, 28], [40, 28], [32, 38], [24, 48], [40, 48]].forEach((p) => ell(g, p[0], p[1], 1.5, 1.5, GOLD, null)); crownIcon(g, 32, 6, 1.35); ell(g, 32, 4, 2, 2, '#e84a5a', OUT, 0.6); [9, 55].forEach((x) => ell(g, x, 20, 4.4, 4.4, GOLD, OUT, 1.1));
        rrect(g, 13, 62, 38, 12, 4, shade(c, 0.24), OUT, 1.3); rrect(g, 11, 73, 42, 17, 2, lg(g, 0, 73, 0, 90, [[0, GOLD], [1, GOLDD]]), OUT, 1.3); rrect(g, 17, 77, 30, 9, 1.5, shade(c, -0.2), OUT, 0.9);
        [[3, 0], [50, 0]].forEach((p) => { rrect(g, p[0], 54, 11, 36, 3, lg(g, p[0], 0, p[0] + 11, 0, [[0, '#ffe08a'], [1, GOLDD]]), OUT, 1.3); ell(g, p[0] + 5.5, 55, 6, 5, '#ffe08a', OUT, 1.1); });
    });
    add('candelabra', 'Candelabro', 34, 72, [0.3, 0.88, 0.7, 1], (g, t) => {
        shadow(g, 17, 70, 10, 2.6); glow(g, 17, 14, 26, '#ffb84a', 0.3); limb(g, 17, 66, 17, 22, 3, GOLD); poly(g, [9, 70, 25, 70, 20, 63, 14, 63], GOLD, OUT, 1); g.strokeStyle = OUT; g.lineWidth = 4; g.beginPath(); g.moveTo(5, 21); g.quadraticCurveTo(6, 33, 17, 34); g.quadraticCurveTo(28, 33, 29, 21); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2.2; g.stroke();
        [[5, 21, 0], [17, 19, 2], [29, 21, 4]].forEach((p) => { rrect(g, p[0] - 3.4, p[1], 6.8, 2.6, 1, GOLD, OUT, 0.8); rrect(g, p[0] - 1.8, p[1] - 8, 3.6, 8, 0.8, '#fff6e0', OUT, 0.7); flame(g, p[0], p[1] - 8, t, p[2], 0.95); });
    }, { per: 1, n: 6, light: [0.16, 135] });
    add('royal_vase', 'Vaso Real', 28, 52, [0.12, 0.8, 0.88, 1], (g, t, o) => { shadow(g, 14, 50, 12, 2.8); for (let i = 0; i < 9; i++) { const a = -PI + PI * i / 8, x = 14 + cos(a) * 9, y = 15 + sin(a) * 10; limb(g, 14, 24, x, y, 1.6, '#3f8f47', false); ell(g, x, y, 3.8, 3.6, v(o, [['#e8405a', '#ff8a9a'], ['#fff4f8', '#ffc0d8'], ['#6a8ae8', '#b0c8ff']])[i % 2], OUT, 0.7); } g.beginPath(); g.moveTo(9, 23); g.lineTo(19, 23); g.quadraticCurveTo(28, 34, 19, 49); g.lineTo(9, 49); g.quadraticCurveTo(0, 34, 9, 23); g.closePath(); paint(g, lg(g, 3, 0, 25, 0, [[0, '#ffffff'], [0.5, '#e4ecf8'], [1, '#8fa4c8']]), OUT, 1.2); g.fillStyle = '#3a62b8'; g.fillRect(4.6, 33, 19, 3); rrect(g, 8, 21.6, 12, 3, 1.2, GOLD, OUT, 0.9); });
    add('treasure_chest', 'Arca do Tesouro', 48, 42, [0.04, 0.45, 0.96, 1], (g) => { shadow(g, 24, 40, 23, 3); rrect(g, 3, 1, 42, 14, 4, '#6a3f20', OUT, 1.3); rrect(g, 5, 11, 38, 10, 2, '#3a2010', OUT, 1); for (let i = 0; i < 15; i++) ell(g, 8 + (i % 8) * 4.6 + (i > 7 ? 2 : 0), i > 7 ? 13 : 17, 3, 2.4, i % 3 ? '#ffd84a' : '#e8a82a', '#8a5a10', 0.6); ell(g, 15, 12, 2.6, 2.6, '#e8405a', OUT, 0.6); ell(g, 32, 12, 2.6, 2.6, '#4ab0e8', OUT, 0.6); wood(g, 2, 20, 44, 20, '#8a5430'); [6, 36].forEach((x) => rrect(g, x, 20, 5, 20, 0.6, GOLD, OUT, 0.8)); rrect(g, 20, 20, 8, 9, 1.4, GOLD, OUT, 0.9); g.fillStyle = '#2a1a10'; g.fillRect(23, 23, 2, 4); });

    /* ---------- quartos ---------- */
    add('royal_bed', 'Cama de Dossel', 86, 106, [0.03, 0.34, 0.97, 1], (g, t, o) => {
        const p = v(o, [['#e58ab4', '#fff0f6', '#c45c8e'], ['#a3243a', '#fff4e0', '#6e1424'], ['#3a62b8', '#eef4ff', '#22407e']]); shadow(g, 43, 103, 43, 4);
        wood(g, 5, 20, 76, 40, '#8a5430', 3); rrect(g, 9, 40, 68, 58, 4, '#fffaf0', OUT, 1.3); [15, 45].forEach((x) => { rrect(g, x, 41, 26, 14, 5, '#ffffff', OUT, 1.1); rrect(g, x + 3, 50, 20, 2, 1, '#d8d4e4', null); });
        rrect(g, 7, 60, 72, 39, 4, lg(g, 0, 60, 0, 99, [[0, shade(p[0], 0.14)], [1, shade(p[0], -0.2)]]), OUT, 1.3); rrect(g, 7, 58, 72, 8, 3, p[1], OUT, 1.1); [[26, 78], [60, 78], [43, 88]].forEach((q) => crownIcon(g, q[0], q[1], 0.7)); wood(g, 4, 95, 78, 9, '#8a5430', 2);
        [3, 77].forEach((x) => { limb(g, x + 3, 102, x + 3, 12, 4.4, GOLD); ell(g, x + 3, 100, 3.6, 3.6, GOLD, OUT, 0.9); });
        [[2, 1], [84, -1]].forEach((q) => { g.beginPath(); g.moveTo(q[0], 12); g.lineTo(q[0] + q[1] * 20, 12); g.quadraticCurveTo(q[0] + q[1] * 16, 34, q[0] + q[1] * 5, 46); g.lineTo(q[0] + q[1] * 8, 70); g.lineTo(q[0], 70); g.closePath(); paint(g, lg(g, q[0], 0, q[0] + q[1] * 20, 0, [[0, p[2]], [1, p[0]]]), OUT, 1.2); rrect(g, Math.min(q[0], q[0] + q[1] * 8), 44, 8, 3, 1, GOLD, OUT, 0.7); });
        for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(7 + i * 12, 14, 6.2, 0, PI); g.closePath(); paint(g, i % 2 ? p[1] : p[0], OUT, 1); } rrect(g, 0, 3, 86, 11, 3, p[2], OUT, 1.4); rrect(g, 0, 11, 86, 3, 1, GOLD, OUT, 0.7); crownIcon(g, 43, 5, 1);
    });
    add('vanity', 'Penteadeira', 58, 72, [0.04, 0.6, 0.96, 1], (g, t, o) => { const c = v(o, ['#f4e4ea', '#8a5430']); shadow(g, 29, 70, 27, 3); ell(g, 29, 22, 17, 20, GOLD, OUT, 1.4); ell(g, 29, 22, 13.4, 16.4, lg(g, 16, 6, 42, 38, [[0, '#e8f8ff'], [0.5, '#a8d4ec'], [1, '#d8f0fa']]), OUT, 1); poly(g, [21, 26, 31, 10, 34, 12, 24, 29], 'rgba(255,255,255,0.8)', null); wood(g, 2, 42, 54, 7, c); [[4, 14], [40, 14]].forEach((q) => { wood(g, q[0], 48, q[1], 20, c); [51, 59].forEach((y) => { rrect(g, q[0] + 2, y, q[1] - 4, 6, 1, shade(c, 0.1), OUT, 0.7); ell(g, q[0] + q[1] / 2, y + 3, 1.2, 1.2, GOLD, null); }); }); rrect(g, 10, 36, 5, 7, 1.4, '#e58ab4', OUT, 0.8); rrect(g, 44, 34, 4, 9, 1.4, '#8ab8e8', OUT, 0.8); ell(g, 39, 41, 3, 2, '#fff', OUT, 0.7); });
    add('wardrobe', 'Guarda-roupa', 58, 86, [0.03, 0.68, 0.97, 1], (g, t, o) => { const c = v(o, ['#8a5430', '#f0dfe6', '#5a3a2a']); shadow(g, 29, 84, 28, 3); poly(g, [2, 12, 29, 1, 56, 12], shade(c, 0.1), OUT, 1.3); ell(g, 29, 8, 2.6, 2.6, GOLD, OUT, 0.8); wood(g, 3, 11, 52, 69, c); [[6, 22], [30, 22]].forEach((q) => { rrect(g, q[0], 15, q[1], 58, 1.4, shade(c, 0.06), OUT, 1.1); rrect(g, q[0] + 3.4, 19, q[1] - 7, 22, 1.4, shade(c, -0.16), OUT, 0.7); rrect(g, q[0] + 3.4, 45, q[1] - 7, 24, 1.4, shade(c, -0.16), OUT, 0.7); }); [26.4, 31.6].forEach((x) => ell(g, x, 44, 1.6, 1.8, GOLD, OUT, 0.6)); [5, 46].forEach((x) => rrect(g, x, 79, 7, 5, 1, shade(c, -0.3), OUT, 0.9)); });
    add('harp', 'Harpa Dourada', 46, 72, [0.12, 0.84, 0.88, 1], (g) => { shadow(g, 23, 70, 19, 3); g.strokeStyle = '#fff6d8'; g.lineWidth = 1; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(13 + i * 4, 14 + i * 1.6); g.lineTo(13 + i * 4, 61 - i * 6); g.stroke(); } const path = () => { g.beginPath(); g.moveTo(8, 64); g.lineTo(7, 10); g.quadraticCurveTo(18, 3, 26, 13); g.quadraticCurveTo(34, 22, 42, 15); g.quadraticCurveTo(38, 44, 12, 65); }; path(); g.strokeStyle = OUT; g.lineWidth = 7; g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 4.4; g.stroke(); rrect(g, 3, 62, 24, 7, 2, GOLDD, OUT, 1.1); ell(g, 7, 9, 4, 4, '#ffe08a', OUT, 1); });
    add('plush', 'Ursinho de Pelúcia', 26, 28, null, (g, t, o) => { const c = v(o, ['#b87a48', '#f0c8d8', '#e8dcc8']); shadow(g, 13, 26, 11, 2.4); [[4, 22], [22, 22]].forEach((p) => ell(g, p[0], p[1], 4.2, 3.6, c, OUT, 0.9)); ell(g, 13, 20, 7.4, 6.6, c, OUT, 1.1); ell(g, 13, 21, 4, 4, shade(c, 0.35), null); [[6.6, 4.6], [19.4, 4.6]].forEach((p) => ell(g, p[0], p[1], 3.2, 3.2, c, OUT, 0.9)); ell(g, 13, 9, 7.6, 6.8, c, OUT, 1.1); ell(g, 13, 11.4, 3.2, 2.6, shade(c, 0.35), null); g.fillStyle = '#20140e'; g.fillRect(9, 7, 1.9, 1.9); g.fillRect(15.2, 7, 1.9, 1.9); g.fillRect(12, 10, 2, 1.5); tri(g, 9, 15, 13, 17, 9, 19, '#e8405a', OUT, 0.5); tri(g, 17, 15, 13, 17, 17, 19, '#e8405a', OUT, 0.5); });
    add('dollhouse', 'Casinha de Bonecas', 48, 56, [0.04, 0.62, 0.96, 1], (g) => { shadow(g, 24, 54, 22, 3); rrect(g, 5, 20, 38, 33, 1, '#fff0d8', OUT, 1.3); poly(g, [1, 22, 24, 3, 47, 22], '#d8608e', OUT, 1.3); [[8, 24, '#a8d8f0'], [26, 24, '#f8d08a'], [8, 38, '#c0e0a8'], [26, 38, '#e0b8e8']].forEach((r) => rrect(g, r[0], r[1], 14, 12, 1, r[2], OUT, 0.9)); ell(g, 14, 32, 2, 2.6, '#e8405a', OUT, 0.5); rrect(g, 28, 31, 9, 4, 1, '#fff', OUT, 0.5); rrect(g, 11, 45, 8, 4, 0.6, '#a06a38', OUT, 0.5); ell(g, 33, 46, 2, 2.6, '#5a8ae0', OUT, 0.5); ell(g, 24, 14, 3.4, 3.4, '#a8d8f0', OUT, 0.9); });

    /* ---------- biblioteca, gabinete e banquete ---------- */
    const BOOK = ['#a8323a', '#2f5fa8', '#3a8a5a', '#d8a83a', '#7a4a9a', '#c8703a', '#e8dcc0'];
    add('bookcase', 'Estante Alta de Livros', 72, 92, [0.02, 0.74, 0.98, 1], (g, t, o) => { shadow(g, 36, 90, 35, 3); wood(g, 1, 4, 70, 84, '#7a4a28', 2); rrect(g, 0, 1, 72, 7, 2, '#94602f', OUT, 1.2); const s = seedOf(o) % 40; for (let r = 0; r < 4; r++) { const y = 11 + r * 19; rrect(g, 5, y, 62, 16.5, 0.6, '#3a2212', OUT, 0.8); let x = 6.4; for (let i = 0; x < 63; i++) { const k = hash(s + r * 13 + i * 3), w = 3.4 + k * 3, h = 10 + hash(s + i * 7 + r) * 5; if (k > 0.93) { x += 4; continue; } if (x + w > 66) break; rrect(g, x, y + 16 - h, w, h, 0.4, BOOK[Math.floor(hash(s + i * 5 + r * 17) * 7)], 'rgba(20,10,6,0.7)', 0.6); g.fillStyle = 'rgba(255,230,150,0.7)'; g.fillRect(x + 0.7, y + 18.5 - h, w - 1.4, 1.2); x += w + 0.4; } } });
    add('royal_desk', 'Escrivaninha Real', 78, 52, [0.03, 0.42, 0.97, 1], (g) => { shadow(g, 39, 50, 37, 3); wood(g, 5, 24, 68, 25, '#7a4426'); [[8, 16], [54, 16]].forEach((q) => [27, 37].forEach((y) => { rrect(g, q[0], y, q[1], 8, 1, '#94582f', OUT, 0.9); ell(g, q[0] + 8, y + 4, 1.4, 1.4, GOLD, null); })); wood(g, 1, 15, 76, 11, '#9a5e34'); poly(g, [24, 13, 48, 11, 51, 22, 26, 24], '#f8ecc8', OUT, 0.9); g.fillStyle = '#7a6a5a'; [15, 17.5, 20].forEach((y) => g.fillRect(29, y, 16, 1)); limb(g, 57, 19, 66, 4, 1.8, '#ffffff'); rrect(g, 55, 15, 6, 7, 1.2, '#2a3a5a', OUT, 0.9); [[8, 17, BOOK[0]], [8, 13, BOOK[1]], [9, 9, BOOK[2]]].forEach((b) => rrect(g, b[0], b[1], 13, 4, 0.8, b[2], OUT, 0.8)); ell(g, 46, 21, 2.2, 2.2, '#c02a3a', OUT, 0.6); });
    add('globe', 'Globo do Reino', 38, 54, [0.14, 0.8, 0.86, 1], (g) => { shadow(g, 19, 52, 14, 2.8); limb(g, 19, 44, 19, 36, 3.4, '#7a4a28'); poly(g, [7, 52, 31, 52, 24, 43, 14, 43], '#7a4a28', OUT, 1.1); g.strokeStyle = OUT; g.lineWidth = 4.4; g.beginPath(); g.arc(19, 20, 18, 0.5, PI + 0.9); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2.4; g.stroke(); ell(g, 19, 20, 15, 15, lg(g, 6, 6, 32, 34, [[0, '#7ac8f0'], [1, '#2a6aa8']]), OUT, 1.2); g.save(); g.beginPath(); g.arc(19, 20, 14.4, 0, TAU); g.clip(); [[12, 13, 7, 5], [25, 23, 6, 7], [13, 28, 5, 4], [28, 10, 4, 3]].forEach((e) => ell(g, e[0], e[1], e[2], e[3], '#6ab05a', '#3a7a3a', 0.8)); g.restore(); });
    add('feast_table', 'Mesa de Banquete', 176, 68, [0.02, 0.3, 0.98, 0.94], (g) => {
        shadow(g, 88, 64, 86, 4); [14, 160].forEach((x) => limb(g, x, 62, x, 40, 5, '#6a3f20')); rrect(g, 2, 14, 172, 34, 5, '#fff8ec', OUT, 1.5); rrect(g, 2, 42, 172, 15, 3, lg(g, 0, 42, 0, 57, [[0, '#f0e4d0'], [1, '#c8b8a0']]), OUT, 1.3); rrect(g, 4, 25, 168, 11, 1, '#a3243a', null); g.fillStyle = GOLD; g.fillRect(4, 24, 168, 1.6); g.fillRect(4, 35, 168, 1.6); for (let i = 0; i < 12; i++) ell(g, 10 + i * 14.2, 56, 1.8, 1.8, GOLD, null);
        for (let i = 0; i < 6; i++) { const x = 16 + i * 29; [20, 41].forEach((y) => { ell(g, x, y, 6, 3, '#e4e8f0', OUT, 0.8); ell(g, x, y, 3.8, 1.8, '#ffffff', null); rrect(g, x + 8, y - 6, 3.4, 6, 1, GOLD, OUT, 0.7); }); }
        ell(g, 88, 30, 17, 6, '#e4e8f0', OUT, 1); ell(g, 88, 24, 12, 8, '#c8743a', OUT, 1.1); ell(g, 84, 21, 4, 2.6, '#f0a860', null); [[74, 26], [102, 26]].forEach((p) => { limb(g, p[0], p[1], p[0] + (p[0] < 88 ? -5 : 5), p[1] - 4, 3, '#f0d8b0'); });
        ell(g, 46, 29, 11, 4, GOLD, OUT, 0.9); [[40, 25, '#d8303a'], [46, 23, '#8a4ac0'], [52, 25, '#f0b83a'], [46, 27, '#6ab84a']].forEach((p) => ell(g, p[0], p[1], 3.6, 3.6, p[2], OUT, 0.7)); ell(g, 130, 29, 11, 4, '#b07a40', OUT, 0.9); [[125, 26], [131, 24], [136, 27]].forEach((p) => ell(g, p[0], p[1], 5, 3, '#dca050', OUT, 0.8));
    });
    add('royal_chair', 'Cadeira Nobre', 30, 48, [0.08, 0.6, 0.92, 1], (g, t, o) => {
        const c = (o && o.v > 2) ? '#b85c86' : '#a3243a', back = o && o.v === 2; shadow(g, 15, 46, 13, 2.6);
        if (back) { [5, 25].forEach((x) => limb(g, x, 45, x, 12, 3, '#7a4a28')); wood(g, 4, 26, 22, 10, '#8a5430'); rrect(g, 2, 6, 26, 26, 4, '#8a5430', OUT, 1.3); rrect(g, 6, 10, 18, 18, 2, '#a86a3a', OUT, 0.9); crownIcon(g, 15, 20, 0.9); return; }
        rrect(g, 3, 3, 24, 30, 5, '#8a5430', OUT, 1.3); rrect(g, 6.4, 7, 17.2, 22, 3, c, OUT, 1); ell(g, 15, 3, 2.6, 2.6, GOLD, OUT, 0.8); [5, 25].forEach((x) => limb(g, x, 45, x, 34, 3, '#7a4a28')); rrect(g, 2.4, 28, 25.2, 9, 3, shade(c, 0.18), OUT, 1.2); wood(g, 3, 35, 24, 4, '#8a5430');
    });

    /* ---------- cozinha e lareira ---------- */
    add('fireplace', 'Lareira do Castelo', 92, 92, [0.02, 0.76, 0.98, 1], (g, t) => {
        shadow(g, 46, 89, 45, 3); bricks(g, 14, 2, 64, 34, '#a89c8a', 14, 8); g.strokeStyle = OUT; g.lineWidth = 1.4; g.strokeRect(14, 2, 64, 34); bricks(g, 5, 36, 82, 52, '#b7ab99', 14, 8); g.strokeRect(5, 36, 82, 52); rrect(g, 1, 32, 90, 9, 2, '#8a5430', OUT, 1.4); crownIcon(g, 46, 20, 1.5);
        g.beginPath(); g.moveTo(22, 88); g.lineTo(22, 62); g.quadraticCurveTo(46, 42, 70, 62); g.lineTo(70, 88); g.closePath(); paint(g, '#1c100c', OUT, 1.6); glow(g, 46, 76, 34, '#ff8a2f', 0.6); limb(g, 32, 84, 58, 80, 5, '#6a3f20'); limb(g, 34, 80, 60, 84, 5, '#7a4a28'); [[36, 1.4, 0], [46, 2.2, 2], [56, 1.5, 4], [41, 1.2, 1], [52, 1.3, 5]].forEach((f) => flame(g, f[0], 80, t, f[2], f[1])); [[12, 30], [80, 30]].forEach((p) => { rrect(g, p[0] - 2, p[1] - 7, 4, 8, 0.8, '#fff6e0', OUT, 0.7); flame(g, p[0], p[1] - 7, t, p[0], 0.8); }); rrect(g, 1, 86, 90, 5, 1, '#8f8474', OUT, 1);
    }, { per: 1, n: 6, light: [0.84, 170] });
    add('kitchen_stove', 'Fogão a Lenha', 86, 76, [0.02, 0.5, 0.98, 1], (g, t) => { shadow(g, 43, 74, 42, 3); rrect(g, 60, 0, 15, 36, 1, '#6a6460', OUT, 1.3); bricks(g, 3, 36, 80, 38, '#b8694a', 12, 7); g.strokeStyle = OUT; g.lineWidth = 1.4; g.strokeRect(3, 36, 80, 38); rrect(g, 1, 31, 84, 8, 2, '#4a4e58', OUT, 1.3); [[15, 24], [49, 24]].forEach((q) => { g.beginPath(); g.moveTo(q[0], 72); g.lineTo(q[0], 58); g.quadraticCurveTo(q[0] + 12, 44, q[0] + 24, 58); g.lineTo(q[0] + 24, 72); g.closePath(); paint(g, '#1c100c', OUT, 1.2); glow(g, q[0] + 12, 66, 16, '#ff8a2f', 0.5); [5, 12, 19].forEach((x, i) => flame(g, q[0] + x, 70, t, i * 2 + q[0], 1.1)); }); rrect(g, 9, 17, 26, 15, 4, '#5a5f6a', OUT, 1.2); ell(g, 22, 17, 13, 3.6, '#c8742f', OUT, 1); [[17, 0], [25, 0.5]].forEach((s) => { const p = (t + s[1]) % 1; ell(g, s[0], 13 - p * 12, 2 + p * 2, 2 + p * 2, 'rgba(255,255,255,' + (0.7 * (1 - p)).toFixed(2) + ')', null); }); rrect(g, 42, 24, 16, 8, 2, '#c8743a', OUT, 1); }, { per: 1, n: 6, light: [0.8, 120] });
    add('kitchen_counter', 'Bancada da Cozinha', 92, 54, [0.02, 0.4, 0.98, 1], (g, t, o) => { shadow(g, 46, 52, 45, 3); wood(g, 3, 24, 86, 28, '#9a6a3a'); [6, 34, 62].forEach((x) => { rrect(g, x, 28, 24, 20, 1.2, '#b07c48', OUT, 0.9); ell(g, x + 12, 34, 1.5, 1.5, '#3a2a1a', null); }); rrect(g, 1, 17, 90, 9, 1.6, '#e0d8c8', OUT, 1.3); if (o && o.v === 2) { [[14, '#a8e07a'], [28, '#7ac05a'], [21, '#8ad06a']].forEach((p) => ell(g, p[0], 15, 7, 6, p[1], OUT, 0.9)); [[48, 0], [54, 1], [60, 2]].forEach((p) => tri(g, p[0] - 3, 11, p[0] + 4, 11, p[0] + 1, 21, '#ff8a2a', OUT, 0.8)); rrect(g, 70, 4, 14, 15, 3, '#c8743a', OUT, 1.1); ell(g, 77, 4.6, 6.4, 2.4, '#7a4020', OUT, 0.8); } else { rrect(g, 8, 13, 28, 6, 1.4, '#c08a4a', OUT, 0.9); ell(g, 20, 11, 9, 5, '#dca050', OUT, 0.9); limb(g, 30, 14, 41, 10, 2.4, '#dfe6ee'); ell(g, 58, 13, 10, 6, '#f4c84a', OUT, 1); tri(g, 58, 13, 69, 10, 68, 16, '#fff0b8', OUT, 0.6); rrect(g, 76, 2, 8, 17, 3, '#3a7a4a', OUT, 1); rrect(g, 78, -2, 4, 6, 1, '#3a7a4a', OUT, 0.8); } });
    add('pot_rack', 'Panelas Penduradas', 66, 40, null, (g) => { rrect(g, 0, 4, 66, 4, 1.4, '#6a4326', OUT, 1); [[10, '#c8743a', 7], [27, '#8a909c', 8], [44, '#c8743a', 6], [58, '#8a909c', 5]].forEach((p) => { limb(g, p[0], 8, p[0], 20, 1.8, '#3a3e48'); ell(g, p[0], 20 + p[2], p[2], p[2], p[1], OUT, 1.1); ell(g, p[0] - p[2] * 0.3, 18 + p[2], p[2] * 0.35, p[2] * 0.35, 'rgba(255,255,255,0.7)', null); }); }, { wall: true });

    /* ---------- sala da guarda ---------- */
    add('armor_stand', 'Armadura de Pé', 34, 72, [0.12, 0.84, 0.88, 1], (g, t, o) => { const c = v(o, ['#c0c8d2', '#d8b04a', '#5a6474']); shadow(g, 17, 70, 14, 3); rrect(g, 4, 63, 26, 7, 1.4, '#6a3f20', OUT, 1.2); [11, 19].forEach((x) => rrect(g, x, 44, 6, 20, 1.6, lg(g, x, 0, x + 6, 0, [[0, shade(c, 0.25)], [1, shade(c, -0.3)]]), OUT, 1)); poly(g, [8, 23, 26, 23, 25, 45, 9, 45], lg(g, 8, 0, 26, 0, [[0, shade(c, 0.3)], [1, shade(c, -0.3)]]), OUT, 1.3); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(17, 25); g.lineTo(17, 44); g.stroke(); [6, 28].forEach((x) => { limb(g, x, 28, x, 41, 5, shade(c, -0.1)); ell(g, x, 26, 5, 4.4, c, OUT, 1.1); }); ell(g, 17, 14, 7.4, 8.4, lg(g, 9, 0, 25, 0, [[0, shade(c, 0.3)], [1, shade(c, -0.25)]]), OUT, 1.3); g.fillStyle = '#14161c'; g.fillRect(11.6, 12.4, 10.8, 2.6); limb(g, 17, 6, 24, 1, 4, '#c02a3a'); limb(g, 30, 66, 30, 20, 2, '#7a5230'); tri(g, 27, 21, 33, 21, 30, 11, '#dfe6ee', OUT, 0.9); });
    add('weapon_rack', 'Suporte de Armas', 72, 58, [0.03, 0.7, 0.97, 1], (g) => { shadow(g, 36, 56, 34, 3); [5, 64].forEach((x) => rrect(g, x, 10, 5, 45, 1, '#6a4326', OUT, 1.1)); [[16, 0], [30, 1], [44, 2], [57, 0]].forEach((p) => { const x = p[0]; if (p[1] === 0) { rrect(g, x - 2, 6, 4, 32, 1, '#dfe6ee', OUT, 0.9); rrect(g, x - 6, 37, 12, 3, 1, GOLD, OUT, 0.8); limb(g, x, 41, x, 47, 2.4, '#6a3f20'); } else if (p[1] === 1) { limb(g, x, 50, x, 8, 2.4, '#8a5a30'); tri(g, x - 4, 10, x + 4, 10, x, -1, '#dfe6ee', OUT, 0.9); } else { limb(g, x, 50, x, 8, 2.8, '#8a5a30'); g.beginPath(); g.moveTo(x, 8); g.quadraticCurveTo(x + 12, 6, x + 9, 22); g.lineTo(x, 18); g.closePath(); paint(g, '#c0c8d2', OUT, 1); } }); [18, 44].forEach((y) => rrect(g, 3, y, 66, 5, 1, '#8a5a30', OUT, 1.1)); });
    add('bunk_bed', 'Beliche da Guarda', 58, 96, [0.03, 0.4, 0.97, 1], (g, t, o) => { const c = v(o, ['#3a5fa8', '#a3243a', '#5a7a4a']); shadow(g, 29, 94, 28, 3); [[8, 0], [46, 1]].forEach((p) => { const y = p[0]; rrect(g, 5, y, 48, 40, 2, '#efe6d2', OUT, 1.2); rrect(g, 11, y + 3, 36, 11, 4, '#ffffff', OUT, 1); rrect(g, 5, y + 16, 48, 25, 2, lg(g, 0, y + 16, 0, y + 41, [[0, shade(c, 0.12)], [1, shade(c, -0.2)]]), OUT, 1.1); rrect(g, 5, y + 15, 48, 5, 1, shade(c, 0.4), OUT, 0.8); rrect(g, 3, y + 38, 52, 6, 1.2, '#7a4a28', OUT, 1.1); }); [1, 52].forEach((x) => rrect(g, x, 2, 5, 91, 1.2, '#8a5a30', OUT, 1.1)); });

    if (root.LOS && root.LOS.LOW) ['throne', 'candelabra', 'royal_vase', 'treasure_chest', 'royal_bed', 'vanity', 'harp', 'dollhouse', 'royal_desk', 'globe', 'feast_table', 'royal_chair', 'kitchen_stove', 'kitchen_counter', 'armor_stand', 'weapon_rack', 'bunk_bed'].forEach((k) => root.LOS.LOW.add(k));

    /* ============================ PISOS INTERNOS ============================
       cor da pintura -> piso. Diferente de terra/pedra/grama, a borda é reta e quem foi pintado por último fica por cima. trim = tapete com barra dourada. */
    const FLOORS = {
        '#d2c9b8': { v: 'paint_marble', n: 'Mármore', ic: '⬜', k: 'marble' },
        '#a67444': { v: 'paint_wood', n: 'Assoalho de Madeira', ic: '🟫', k: 'wood' },
        '#7d828c': { v: 'paint_slab', n: 'Laje do Castelo', ic: '◻️', k: 'slab' },
        '#9b2233': { v: 'paint_rug_red', n: 'Tapete Vermelho', ic: '🟥', k: 'rug', trim: 1 },
        '#2b4c9b': { v: 'paint_rug_blue', n: 'Tapete Azul', ic: '🟦', k: 'rug', trim: 1 },
        '#b85c86': { v: 'paint_rug_pink', n: 'Tapete Rosa', ic: '🌸', k: 'rug', trim: 1 }
    };
    const pats = {};
    function floorPattern(ctx, col) {   // textura de 40x40 pixels de arte (80 px do mundo)
        if (pats[col]) return pats[col]; const N = 40, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), k = FLOORS[col].k, px = (x, y, w, h, f) => { g.fillStyle = shade(col, f); g.fillRect(x, y, w, h); }; px(0, 0, N, N, 0);
        if (k === 'marble') { for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) { const x = q * 20, y = r * 20, f = (r + q) % 2 ? -0.11 : 0.06; px(x, y, 20, 20, f); px(x, y, 20, 1, f + 0.12); px(x, y, 1, 20, f + 0.12); px(x, y + 19, 20, 1, f - 0.16); px(x + 19, y, 1, 20, f - 0.16); for (let i = 0; i < 7; i++) px(x + 3 + i * 2, y + 5 + Math.floor(hash(r * 3 + q * 7 + i) * 3) + i, 2, 1, f - 0.06); } }
        else if (k === 'wood') { for (let r = 0; r < 5; r++) { const f = (hash(r + 3) - 0.5) * 0.14; px(0, r * 8, N, 8, f); px(0, r * 8, N, 1, f + 0.1); px(0, r * 8 + 7, N, 1, -0.32); const j = Math.floor(hash(r * 7 + 1) * 36); px(j, r * 8, 1, 7, -0.3); for (let i = 0; i < 6; i++) px(Math.floor(hash(r * 11 + i) * 34), r * 8 + 2 + i % 4, 4, 1, f - 0.09); } }
        else if (k === 'slab') { px(0, 0, N, N, -0.3); for (let r = 0; r < 4; r++) for (let q = -1; q < 2; q++) { const x = q * 20 + (r % 2) * 10, f = (hash(r * 5 + (q + 1) % 2 + 2) - 0.5) * 0.12; g.save(); g.beginPath(); g.rect(0, 0, N, N); g.clip(); [x, x + N].forEach((X) => { px(X, r * 10, 19, 9, f); px(X, r * 10, 19, 1, f + 0.12); px(X, r * 10 + 8, 19, 1, f - 0.1); }); g.restore(); } }
        else { for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) if ((r + q) % 2 === 0) { const x = q * 10 + 5, y = r * 10 + 5; [[0, -2, 1], [-1, -1, 3], [-2, 0, 5], [-1, 1, 3], [0, 2, 1]].forEach((d) => px(x + d[0], y + d[1], d[2], 1, 0.16)); px(x, y, 1, 1, 0.5); } for (let y = 0; y < N; y += 2) px(0, y, N, 1, -0.04); }
        const b = document.createElement('canvas'); b.width = b.height = N * 2; const bg = b.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(c, 0, 0, N * 2, N * 2); return (pats[col] = ctx.createPattern(b, 'repeat'));
    }
    /* desenha os pisos que tocam o bloco (g já deslocado para as coordenadas do mundo), por cima do resto do chão */
    function floorsInto(g, cur, ox, oy, w, h) {
        const list = cur.filter((o) => o && o.type === 'paint' && FLOORS[o.color] && o.x < ox + w + 12 && o.x + (o.w || 40) > ox - 12 && o.y < oy + h + 12 && o.y + (o.h || 40) > oy - 12); if (!list.length) return;
        for (let i = 0; i < list.length;) {
            const col = list[i].color, F = FLOORS[col]; let j = i; while (j < list.length && list[j].color === col) j++;   // peças seguidas da mesma cor formam uma peça só
            const run = list.slice(i, j); i = j; g.fillStyle = floorPattern(g, col); run.forEach((o) => g.fillRect(o.x, o.y, o.w || 40, o.h || 40)); if (!F.trim) continue;
            const x0 = Math.floor(ox / 2) - 6, y0 = Math.floor(oy / 2) - 6, nx = Math.ceil(w / 2) + 13, ny = Math.ceil(h / 2) + 13, m = new Uint8Array(nx * ny);
            run.forEach((o) => { const a = Math.max(0, Math.round(o.x / 2) - x0), b = Math.min(nx, Math.round((o.x + (o.w || 40)) / 2) - x0), c = Math.max(0, Math.round(o.y / 2) - y0), d = Math.min(ny, Math.round((o.y + (o.h || 40)) / 2) - y0); for (let y = c; y < d; y++) m.fill(1, y * nx + a, y * nx + Math.max(a, b)); });
            const at = (x, y) => (x < 0 || y < 0 || x >= nx || y >= ny ? 1 : m[y * nx + x]), dark = shade(col, -0.45), DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
            for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { if (!m[y * nx + x]) continue; let d = 0; for (let r = 1; r <= 5 && !d; r++) for (const q of DIR) if (!at(x + q[0] * r, y + q[1] * r)) { d = r; break; } if (!d) continue; g.fillStyle = d === 1 || d === 5 ? dark : d === 2 || d === 4 ? '#c8962f' : '#f0cc5a'; g.fillRect((x0 + x) * 2, (y0 + y) * 2, 2, 2); }
        }
    }
    A.FLOORS = FLOORS; A.floorsInto = floorsInto;

    /* ============================ ROUPAS ============================ */
    Object.assign(A.NPCLOOK, {
        king: { hat: 'crown', hatColor: '#f0c84a', robe: true, cape: '#7a1626', beard: '#e8e2d4', hair: '#dcd4c4', prop: 'cross', hs: 0 },
        princess: { sex: 'f', hat: 'crown', hatColor: '#f0c84a', robe: true, hair: '#e8b84a', hs: 4 },
        royalguard: { hat: 'helmet', hatColor: '#e0b84a', armor: true, prop: 'spear', cape: '#9b2233', hair: '#3a2a1a', hs: 0 },
        butler: { hat: null, prop: 'scroll', apron: '#f4f0e6', hair: '#c8c8c8', hs: 0 },
        cook: { sex: 'f', hat: 'chef', apron: '#fbf8f0', prop: 'mug', hair: '#6a3a1a', hs: 1 },
        maid: { sex: 'f', hat: null, robe: true, apron: '#ffffff', hair: '#5a3018', hs: 7 }
    });

    /* ============================ PORTAS ============================ */
    const label = (ctx, o, cx, y, col) => { ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3; ctx.strokeText(o.name || 'Entrada', cx, y); ctx.fillStyle = col; ctx.fillText(o.name || 'Entrada', cx, y); ctx.textAlign = 'start'; };
    const LOOKS = {
        gate(ctx, o, t) {   // portão do castelo aberto: vão escuro com a luz do salão saindo
            const x = o.x, y = o.y, w = o.w || 88, h = o.h || 116, b = y + h - 8, cx = x + w / 2, r = w / 2 - 4, p = 0.5 + 0.5 * sin(t * 2 + x), arch = (k) => { ctx.beginPath(); ctx.moveTo(cx - r + k, b); ctx.lineTo(cx - r + k, y + r + 6); ctx.arc(cx, y + r + 6, r - k, PI, 0); ctx.lineTo(cx + r - k, b); ctx.closePath(); };
            arch(0); ctx.fillStyle = '#2a1a14'; ctx.fill(); ctx.save(); arch(3); ctx.clip(); const gr = ctx.createLinearGradient(0, y, 0, b); gr.addColorStop(0, '#5a2a1c'); gr.addColorStop(0.55, '#c8782f'); gr.addColorStop(1, '#ffd98a'); ctx.fillStyle = gr; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#9b2233'; ctx.beginPath(); ctx.moveTo(cx - 9, y + h * 0.55); ctx.lineTo(cx + 9, y + h * 0.55); ctx.lineTo(cx + 22, b); ctx.lineTo(cx - 22, b); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,230,160,' + (0.12 + 0.12 * p).toFixed(2) + ')'; ctx.fillRect(x, y, w, h); ctx.restore();
            [[cx - r, 1], [cx + r, -1]].forEach((q) => { ctx.beginPath(); ctx.moveTo(q[0], y + r); ctx.lineTo(q[0] + q[1] * 13, y + r + 8); ctx.lineTo(q[0] + q[1] * 13, b + 3); ctx.lineTo(q[0], b); ctx.closePath(); ctx.fillStyle = '#6a3f20'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = GOLD; ctx.fillRect(q[0] + q[1] * 9 - 1.5, y + h * 0.62, 3, 5); });
            arch(0); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke(); label(ctx, o, cx, y + h + 12, '#ffe9b0');
        },
        exit(ctx, o, t) {   // saída no chão: capacho com a luz do dia entrando
            const x = o.x, y = o.y, w = o.w || 120, h = o.h || 56, cx = x + w / 2, p = 0.5 + 0.5 * sin(t * 2 + x), g = ctx.createLinearGradient(0, y + h, 0, y - 20); g.addColorStop(0, 'rgba(255,246,200,' + (0.75 + 0.15 * p).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,240,180,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - 16, y - 16); ctx.lineTo(x + 16, y - 16); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(90,50,10,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); const a = y + h * 0.42 + p * 5; ctx.moveTo(cx - 13, a); ctx.lineTo(cx, a + 14); ctx.lineTo(cx + 13, a); ctx.lineTo(cx + 5, a); ctx.lineTo(cx + 5, a - 12); ctx.lineTo(cx - 5, a - 12); ctx.lineTo(cx - 5, a); ctx.closePath(); ctx.fill(); ctx.stroke(); label(ctx, o, cx, y - 2, '#fff3c8');
        }
    };
    if (root.Edges && root.Edges.LOOK) Object.assign(root.Edges.LOOK, LOOKS);
    root.CastleArt = { NEW, FLOORS, LOOKS };
})(typeof window !== 'undefined' ? window : globalThis);
