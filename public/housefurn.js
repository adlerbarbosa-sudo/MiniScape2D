/* ============================================================
   MiniScape 2D - MÓVEIS DA CASA
   Cada móvel tem frente, costas e lados de verdade e gira com o r do editor. São dois tipos:
   • MODEL: peças retas (cama, mesa, estantes, baú, fornalha...), feitas de blocos com textura (houseroom.js: block).
   • ROUND: peças redondas ou finas (alvo, manequim, saco, barril, caldeirão...), desenhadas uma vez por posição, com o volume pintado.
   A colisão sai daqui também: foot() diz que parte do espaço antigo da peça ela ocupa mesmo. Ela só encolhe, nunca cresce, então
   nenhuma casa já arrumada precisa mudar de lugar.
   API: item · shape · foot · prep · thumb · reader · bar
   ============================================================ */
(function (root) {
    'use strict';
    const HR = root.HouseRoom, Art = root.Art; if (!HR) return;
    const { P, tex, box, edge, wood, poly, block, wallAt, shade, rnd, pxOn, midX, OUT, TAU } = HR.K;

    /* ============================ PEÇAS DE BLOCOS ============================ */
    const BOOKS = ['#a5402f', '#3f6aa8', '#3f8a4a', '#c9a24a', '#7a4aa8', '#b8683a', '#d8d0b8'];
    const shelves = (n, seed) => (g, w, h) => {
        box(g, 0, 0, w, h, '#6b4527'); box(g, 2, 2, w - 4, 2, '#97683d'); const R = rnd(seed), rh = (h - 8) / n;
        for (let r = 0; r < n; r++) {
            const y = 5 + r * rh; box(g, 5, y, w - 10, rh - 3, '#24140a'); let x = 7;
            while (x < w - 10) {
                const u = R(); if (u < 0.1) { x += 6; continue; }
                if (u > 0.93 && x < w - 20) { box(g, x, y + rh - 11, 10, 8, '#d9b06a'); box(g, x + 2, y + rh - 13, 6, 2, '#8a5a2a'); x += 12; continue; }
                const bw = 4 + Math.floor(R() * 2) * 2, bh = Math.max(6, rh - 6 - Math.floor(R() * 3) * 2), c = BOOKS[Math.floor(R() * BOOKS.length)]; box(g, x, y + rh - 3 - bh, bw, bh, c); box(g, x, y + rh - 3 - bh, 2, bh, shade(c, 0.2)); box(g, x, y + rh - bh, bw, 2, '#e8c868'); x += bw;
            }
            box(g, 3, y + rh - 3, w - 6, 3, '#97683d');
        } edge(g, w, h);
    };
    const backing = (g, w, h) => { wood('#5a3a1e', 1)(g, w, h); box(g, 2, 8, w - 4, 4, '#7d5530'); box(g, 2, h - 14, w - 4, 4, '#7d5530'); };
    const WD = wood('#7d5330'), WDV = wood('#6b4527', 1), solid = (c) => (g, w, h) => { box(g, 0, 0, w, h, c); box(g, 2, 2, w - 4, 2, shade(c, 0.2)); edge(g, w, h); };
    const headboard = (g, w, h) => { WDV(g, w, h); box(g, 6, 8, w - 12, 20, '#4a2d15'); box(g, 8, 10, w - 16, 16, '#8a5f38'); g.fillStyle = '#d9a93a'; g.beginPath(); g.arc(w / 2, 18, 5, 0, TAU); g.fill(); box(g, 0, 0, w, 4, '#97683d'); edge(g, w, h); };
    const quilt = (g, w, h) => {   // cama vista de cima, cabeceira em cima
        box(g, 0, 0, w, h, '#f1ead8'); box(g, 0, h * 0.34, w, h, '#a8323a'); for (let y = h * 0.34 + 10, r = 0; y < h; y += 12, r++) for (let x = r % 2 ? 4 : 10; x < w - 4; x += 12) { box(g, x, y, 4, 4, '#d9a93a'); box(g, x + 1, y - 1, 2, 6, '#d9a93a'); } box(g, 0, h * 0.34, w, 8, '#f7f1e2'); box(g, 0, h * 0.34 + 8, w, 2, '#6e1c26'); edge(g, w, h, '#3a1218');
    };
    /* travesseiro: contorno claro e cantos arredondados, senão parece uma caixa em cima da cama */
    const pillowSide = (g, w, h) => { box(g, 2, 0, w - 4, h, '#ddd3bd'); box(g, 0, 0, 2, h - 2, '#b3a588'); box(g, w - 2, 0, 2, h - 2, '#b3a588'); box(g, 2, h - 2, w - 4, 2, '#a89a7e'); };
    const pillowTop = (g, w, h) => { box(g, 2, 0, w - 4, h, '#c9bda2'); box(g, 0, 2, w, h - 2, '#c9bda2'); box(g, 2, 2, w - 4, h - 2, '#fdf9ee'); box(g, 6, 4, w - 12, 2, '#ffffff'); box(g, w * 0.3, h * 0.55, w * 0.4, 2, '#e6dcc6'); };
    const cloth = (c, trim) => (g, w, h) => { box(g, 0, 0, w, h, c); box(g, 0, 0, w, 2, shade(c, 0.2)); for (let x = 6; x < w; x += 10) box(g, x, 4, 2, h - 4, shade(c, -0.14)); if (trim) box(g, 0, h - 5, w, 3, trim); edge(g, w, h, shade(c, -0.6)); };
    const tableTop = (g, w, h) => { WD(g, w, h); const a = w * 0.3; box(g, a, 2, w * 0.4, h - 4, '#e9dfc4'); box(g, a + 2, 2, 2, h - 4, '#b8443a'); box(g, a + w * 0.4 - 4, 2, 2, h - 4, '#b8443a'); g.fillStyle = '#6b6459'; g.beginPath(); g.ellipse(w * 0.17, h * 0.6, 8, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#f2ede0'; g.beginPath(); g.ellipse(w * 0.17, h * 0.58, 7, 6, 0, 0, TAU); g.fill(); box(g, w * 0.17 - 3, h * 0.5, 6, 4, '#c98a45'); };
    const strap = (lid) => (g, w, h) => { wood('#8a5228')(g, w, h); [0.14, 0.78].forEach((k) => { box(g, w * k, 0, w * 0.09, h, '#8a6418'); box(g, w * k + 2, 0, w * 0.09 - 2, h, '#e8c04a'); }); box(g, 0, 0, w, 4, '#d9a93a'); box(g, 0, 0, w, 2, '#fbe79a'); edge(g, w, h); if (lid || w < 40) return; g.fillStyle = OUT; g.fillRect(w / 2 - 8, 0, 16, 16); box(g, w / 2 - 6, 0, 12, 14, '#f3d060'); box(g, w / 2 - 2, 5, 4, 6, OUT); };
    const coffer = (lid) => (g, w, h) => { wood('#2f4a6b')(g, w, h); [0.1, 0.46, 0.82].forEach((k) => { box(g, w * k, 0, w * 0.08, h, '#5b626c'); box(g, w * k + 1, 0, w * 0.08 - 2, h, '#c9ced6'); }); box(g, 0, 0, w, 3, '#c9ced6'); box(g, 0, h - 3, w, 3, '#7d838f'); edge(g, w, h); if (lid || w < 40) return; box(g, w / 2 - 7, 0, 14, 15, OUT); box(g, w / 2 - 5, 0, 10, 13, '#f3d060'); box(g, w / 2 - 2, 4, 4, 6, '#b5382f'); };   // baú da casa: azul com ferragem de prata, para não confundir com o do banco
    const chairBack = (g, w, h) => { WDV(g, w, h); box(g, 5, 7, w - 10, 16, '#3a2110'); for (let x = 7; x < w - 8; x += 6) box(g, x, 7, 3, 16, '#97683d'); box(g, 4, 26, w - 8, h - 26, '#24140a'); };
    const brick = (c) => (g, w, h) => { box(g, 0, 0, w, h, shade(c, -0.45)); for (let y = 1, r = 0; y < h; y += 8, r++) for (let x = -(r % 2) * 7; x < w; x += 14) { const q = shade(c, ((r * 5 + x) % 3) * 0.06 - 0.04); box(g, x + 1, y + 1, 12, 6, q); box(g, x + 1, y + 1, 12, 1, shade(c, 0.25)); } edge(g, w, h); };
    const oven = (g, w, h) => { brick('#8d8a88')(g, w, h); g.fillStyle = '#2a2622'; g.beginPath(); g.moveTo(8, h); g.lineTo(8, h - 20); g.quadraticCurveTo(w / 2, h - 42, w - 8, h - 20); g.lineTo(w - 8, h); g.fill(); g.fillStyle = '#1a0a05'; g.beginPath(); g.moveTo(11, h - 2); g.lineTo(11, h - 18); g.quadraticCurveTo(w / 2, h - 36, w - 11, h - 18); g.lineTo(w - 11, h - 2); g.fill(); box(g, 13, h - 6, w - 26, 4, '#4a1a0a'); };
    const runes = (g, w, h) => { cloth('#4a2f7a')(g, w, h); g.strokeStyle = '#e0b84a'; g.lineWidth = 2; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.36, h * 0.36, 0, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * 2 * TAU / 5 - 1.57; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * w * 0.34, h / 2 + Math.sin(a) * h * 0.34); } g.stroke(); };
    /* viradas para baixo (r = 0); w e d = largura e profundidade. Bloco: [x0, y0, x1, y1, z0, z1, frente, outras faces em pé, tampo]. front = encosta na frente do espaço, não atrás */
    const MODEL = {
        bed: { w: 58, d: 84, h: 48, m: [[0, 0, 58, 6, 0, 48, headboard, WDV, WD], [2, 6, 56, 80, 0, 16, WD, WD, WD], [3, 6, 55, 79, 16, 25, cloth('#a8323a'), cloth('#a8323a'), quilt], [8, 8, 50, 23, 25, 30, pillowSide, pillowSide, pillowTop], [0, 79, 58, 84, 0, 26, WD, WDV, WD]] },
        table: { w: 70, d: 46, h: 40, m: [[4, 4, 11, 11, 0, 26, WDV, WDV, WD], [59, 4, 66, 11, 0, 26, WDV, WDV, WD], [4, 35, 11, 42, 0, 26, WDV, WDV, WD], [59, 35, 66, 42, 0, 26, WDV, WDV, WD], [0, 0, 70, 46, 26, 31, WD, WD, tableTop], [54, 10, 62, 18, 31, 41, solid('#b8443a'), solid('#b8443a'), solid('#5a2a1a')], [30, 15, 42, 25, 31, 35, solid('#3f6aa8'), solid('#e9dfc4'), solid('#3f6aa8')]] },
        chair: { w: 28, d: 30, h: 46, m: [[1, 0, 27, 5, 0, 46, chairBack, WDV, WD], [2, 25, 6, 29, 0, 16, WDV, WDV, WD], [22, 25, 26, 29, 0, 16, WDV, WDV, WD], [0, 5, 28, 30, 16, 20, WD, WD, WD], [3, 7, 25, 28, 20, 23, solid('#a8323a'), solid('#a8323a'), cloth('#a8323a')]] },
        shelf: { w: 76, d: 22, h: 68, m: [[0, 0, 76, 22, 0, 66, shelves(3, 11), backing, WD], [52, 5, 62, 15, 66, 76, solid('#4a86a8'), solid('#4a86a8'), solid('#3a7038')], [12, 6, 30, 16, 66, 70, solid('#a5402f'), solid('#e9dfc4'), solid('#a5402f')]] },
        library: { w: 104, d: 30, h: 86, m: [[0, 0, 104, 30, 0, 80, shelves(4, 29), backing, WD], [-2, -1, 106, 32, 80, 86, wood('#97683d'), wood('#97683d'), WD], [12, 8, 34, 24, 86, 91, solid('#7a4aa8'), solid('#e9dfc4'), solid('#7a4aa8')]] },
        bank: { w: 68, d: 32, h: 40, front: 1, m: [[0, 0, 68, 32, 0, 24, strap(), strap(), WD], [-2, -1, 70, 34, 24, 32, strap(1), strap(1), strap(1)], [1, 4, 67, 29, 32, 38, strap(1), strap(1), strap(1)]] },
        chest: { w: 60, d: 26, h: 38, front: 1, m: [[0, 0, 60, 26, 0, 22, coffer(), coffer(1), WD], [-2, -1, 62, 28, 22, 30, coffer(1), coffer(1), coffer(1)], [1, 3, 59, 24, 30, 36, coffer(1), coffer(1), coffer(1)]] },
        furnace: { w: 48, d: 28, h: 72, front: 1, m: [[0, 0, 48, 28, 0, 50, oven, brick('#8d8a88'), brick('#a09c98')], [15, 3, 33, 17, 50, 74, brick('#7a5a4a'), brick('#7a5a4a'), solid('#1a120e')]] },
        enchant_table: { w: 54, d: 30, h: 30, front: 1, m: [[6, 4, 48, 26, 0, 24, WDV, WDV, WD], [0, 0, 54, 30, 13, 27, cloth('#4a2f7a', '#e0b84a'), cloth('#4a2f7a', '#e0b84a'), runes]] }
    };
    /* ordem dentro da peça: quem está atrás ou embaixo primeiro */
    function order(bs) { const before = (a, b) => (a.b[3] <= b.b[1] ? true : b.b[3] <= a.b[1] ? false : a.b[5] <= b.b[4]), left = bs.slice(), out = []; while (left.length) { let i = left.findIndex((a) => !left.some((b) => b !== a && before(b, a))); if (i < 0) i = 0; out.push(left.splice(i, 1)[0]); } return out; }
    /* face do modelo que aparece em cada face do mundo depois de girar */
    const TURN = { F: ['F', 'L', 'B', 'R'], R: ['R', 'F', 'L', 'B'], L: ['L', 'B', 'R', 'F'] }, built = new Map();
    function build(k, r) {
        const id = k + r; let v = built.get(id); if (v) return v; const M = MODEL[k], W = M.w, D = M.d;
        v = order(M.m.map((q, i) => {
            const [x0, y0, x1, y1] = q, b = r === 1 ? [y0, W - x1, y1, W - x0] : r === 2 ? [W - x1, D - y1, W - x0, D - y0] : r === 3 ? [D - y1, x0, D - y0, x1] : [x0, y0, x1, y1]; b.push(q[4], q[5]);
            const get = (f) => {
                if (f[0] !== 'T') { const s = TURN[f[0]][r]; return tex(k + i + (s === 'F' ? 'F' : 'S'), f[1], f[2], s === 'F' ? q[6] : q[7]); }
                return tex(k + i + 'T' + r, f[1], f[2], (g, w, h) => { const tw = r & 1 ? h : w, th = r & 1 ? w : h; g.translate(w / 2, h / 2); g.rotate(-r * Math.PI / 2); g.translate(-tw / 2, -th / 2); q[8](g, tw, th); });
            }; return { b, get };
        })); built.set(id, v); return v;
    }

    /* ============================ PEÇAS REDONDAS ============================
       Pintadas em volta de (0, 0) = meio da base; y cresce para a frente e z para cima. */
    const KY = 0.82, LIGHT = [0.04, 0.18, 0.1, 0, -0.1, -0.2, -0.32, -0.42];
    const disc = (g, x, y, z, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y * KY - z, r, r * KY, 0, 0, TAU); g.fill(); };
    /* corpo redondo: prof = [[altura, raio], ...] de baixo para cima; lean = desvio de x por altura */
    function tube(g, x, y, prof, col, cap, lean) {
        const L = lean || (() => 0), n = LIGHT.length; disc(g, x + L(prof[0][0]), y, prof[0][0], prof[0][1], shade(col, -0.4));
        for (let i = 0; i + 1 < prof.length; i++) {
            const [z0, r0] = prof[i], [z1, r1] = prof[i + 1], a = x + L(z0), b = x + L(z1), F = (u) => Math.sqrt(1 - u * u) * KY; disc(g, b, y, z1, r1, shade(col, 0.1));
            for (let s = 0; s < n; s++) { const u = -1 + 2 * s / n, v = u + 2 / n; g.fillStyle = shade(col, LIGHT[s]); g.beginPath(); g.moveTo(a + u * r0, y * KY + F(u) * r0 - z0); g.lineTo(a + v * r0 + 0.5, y * KY + F(v) * r0 - z0); g.lineTo(b + v * r1 + 0.5, y * KY + F(v) * r1 - z1); g.lineTo(b + u * r1, y * KY + F(u) * r1 - z1); g.fill(); }
        } const e = prof[prof.length - 1]; disc(g, x + L(e[0]), y, e[0], e[1], cap || shade(col, 0.16));
    }
    const cbox = (g, x0, x1, y0, y1, z0, z1, c) => { box(g, x0, y0 * KY - z1, x1 - x0, (y1 - y0) * KY, shade(c, 0.18)); box(g, x0, y1 * KY - z1, x1 - x0, z1 - z0, c); box(g, x0, y1 * KY - z1, x1 - x0, 2, shade(c, 0.32)); box(g, x1 - 3, y1 * KY - z1, 3, z1 - z0, shade(c, -0.25)); box(g, x0, y1 * KY - z0 - 2, x1 - x0, 2, shade(c, -0.35)); };
    const line = (g, a, b, w, c) => { g.lineCap = 'round'; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1] * KY - a[2]); g.lineTo(b[0], b[1] * KY - b[2]); g.stroke(); };
    const DIR = [[0, 1], [0.87, 0.5], [0, -1], [-0.87, 0.5]];   // para onde a peça olha; de lado ela vem um pouco para a câmera, senão some

    function dummy(g, r, a) {
        const L = (z) => Math.sin(a) * z, n = DIR[r], u = [n[1] ? Math.abs(n[1]) : 1, -n[0] * 0.9], S = (z) => ({ x: L(z) + n[0] * 9, y: n[1] * 9 });
        [[-16, 0, 16, 0], [0, -13, 0, 13]].forEach((q) => { line(g, [q[0], q[1], 3], [q[2], q[3], 3], 6, '#4a2d15'); line(g, [q[0], q[1], 4], [q[2], q[3], 4], 3, '#80552f'); }); tube(g, 0, 0, [[4, 3.4], [24, 3.4]], '#7a4e28', null, L);
        const arm = (s) => { const e = [L(46) + u[0] * 23 * s, u[1] * 23 * s, 45]; line(g, [L(46), 0, 46], e, 8, '#9c7c44'); line(g, [L(46), 0, 47], [e[0], e[1], 46], 4, '#cdaa68'); tube(g, e[0], e[1], [[41, 4], [48, 4.6]], '#7a4e28'); }; const s = u[1] * 1 > 0 ? -1 : 1; arm(s);
        tube(g, 0, 0, [[22, 8], [28, 11], [42, 12.5], [51, 8]], '#c6a262', null, L); [[26, 11], [38, 12.6]].forEach((q) => { for (let i = 0; i <= 10; i++) { const w = -1 + i / 5; box(g, L(q[0]) + w * q[1] - 1, Math.sqrt(1 - w * w) * q[1] * KY - q[0], 3, 3, '#7a2f24'); } });
        if (r !== 2) { const p = S(38); g.fillStyle = '#f0e6cc'; g.beginPath(); g.ellipse(p.x, p.y * KY - 36, r ? 4.5 : 7, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#b5382f'; g.beginPath(); g.ellipse(p.x, p.y * KY - 36, r ? 2.6 : 4.2, 4.2, 0, 0, TAU); g.fill(); box(g, p.x - 1, p.y * KY - 37, 2, 2, '#f3d060'); } else for (let z = 28; z < 48; z += 6) line(g, [L(z) - 3, 11, z], [L(z) + 3, 11, z + 4], 1.6, '#7a5a2a');
        arm(-s); tube(g, 0, 0, [[50, 5], [54, 8.4], [62, 8.8], [67, 6]], '#d0ae70', null, L); tube(g, 0, 0, [[62, 9.6], [67, 8.6], [72, 4]], '#8f98a3', '#c5ccd4', L); box(g, L(62) - 10, 7 - 63, 20, 2, '#5b626c');
        if (r !== 2) { const p = S(58), k = r ? 3 : 4; [-k, k].forEach((d) => { line(g, [p.x + d - 1.4, p.y - 3, 57], [p.x + d + 1.4, p.y - 3, 60], 1.5, OUT); line(g, [p.x + d + 1.4, p.y - 3, 57], [p.x + d - 1.4, p.y - 3, 60], 1.5, OUT); }); line(g, [p.x - 3, p.y - 3, 53], [p.x + 3, p.y - 3, 53], 1.4, '#7a2f24'); }
    }
    function punchbag(g, r, a) {
        line(g, [-18, -8, 3], [18, -8, 3], 7, '#4a2d15'); line(g, [-18, -8, 4], [18, -8, 4], 3, '#80552f'); line(g, [0, -10, 3], [0, 12, 3], 7, '#4a2d15'); line(g, [0, -10, 4], [0, 12, 4], 3, '#80552f');
        tube(g, 0, -9, [[3, 4], [78, 4]], '#6b4527'); line(g, [0, -9, 60], [0, 0, 76], 4, '#4a2d15'); line(g, [0, -10, 78], [0, 7, 78], 8, '#4a2d15'); line(g, [0, -10, 80], [0, 7, 80], 4, '#97683d');
        const L = (z) => (76 - z) * Math.sin(a); for (let z = 74; z > 62; z -= 4) { g.strokeStyle = '#b9c0c8'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(L(z), 5 * KY - z, 1.8, 2.4, 0, 0, TAU); g.stroke(); }
        tube(g, 0, 5, [[16, 8], [19, 10.5], [58, 10.5], [62, 7]], '#a3472c', '#5a2414', L); [[24, '#e0b84a'], [52, '#e0b84a'], [38, '#7a2f1c']].forEach((q) => { for (let i = 0; i <= 14; i++) { const w = -1 + i / 7; box(g, L(q[0]) + w * 10.6 - 1, 5 * KY + Math.sqrt(1 - w * w) * 10.6 * KY - q[0], 3, 3, shade(q[1], w > 0.3 ? -0.3 : 0)); } }); box(g, L(44) - 8, 5 * KY + 5 - 50, 2, 20, '#d07a55');
    }
    const RINGS = [['#f2ead2', 1], ['#2a2a30', 0.82], ['#3f6aa8', 0.64], ['#b5382f', 0.45], ['#f3c93a', 0.24]];
    function archery(g, r, a) {   // alvo de palha num cavalete, um pouco deitado para trás
        const n = DIR[r], u = [n[1] ? Math.abs(n[1]) : 1, r & 1 ? -n[0] : 0], R = 23, Z = 46, pt = (k, t, b) => { const c = Math.cos(t) * R * k, s = Math.sin(t) * R * k; return [u[0] * c + n[0] * b + Math.sin(a) * (s + Z), (u[1] * c + n[1] * b - n[1] * s * 0.12) * KY - (Z + s)]; };
        const face = (k, b, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 30; i++) { const p = pt(k, i / 30 * TAU, b); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.fill(); };
        const legs = () => { [-1, 1].forEach((s) => { const x = u[0] * 17 * s, y = u[1] * 17 * s; line(g, [x * 1.15 + n[0] * 4, y * 1.15 + n[1] * 4, 0], [x * 0.6, y * 0.6, 70], 6, '#4a2d15'); line(g, [x * 1.15 + n[0] * 4 - 1, y * 1.15 + n[1] * 4, 1], [x * 0.6 - 1, y * 0.6, 70], 2.6, '#8a5f38'); }); }, hind = () => { line(g, [-n[0] * 20, -n[1] * 20, 0], [0, 0, 66], 5, '#4a2d15'); line(g, [-n[0] * 20, -n[1] * 20, 1], [0, 0, 66], 2, '#80552f'); };
        if (n[1] > 0) { hind(); legs(); for (let b = -4; b < 5; b += 1.5) face(1.03, b, b < 3 ? '#a37a3c' : '#c79a52'); RINGS.forEach((q) => face(q[1] * 0.96, 5.5, q[0])); }
        else { for (let b = 5; b > -5; b -= 1.5) face(1.03, b, '#a37a3c'); face(0.97, -5.5, '#c79a52'); for (let k = 0.75; k > 0.1; k -= 0.25) { face(k, -5.5, '#8a6430'); face(k - 0.09, -5.5, '#c79a52'); } legs(); hind(); }
    }
    function dragon(g) {
        cbox(g, -21, 21, -12, 12, 0, 20, '#6b4527'); cbox(g, -17, 17, -9, 9, 20, 25, '#8a5f38'); box(g, -10, 12 * KY - 14, 20, 7, '#8a6418'); box(g, -9, 12 * KY - 13, 18, 5, '#f3d060'); if (root.PX && PX.DragonArt && PX.DragonArt.bust(g)) return;   // a cabeça do Dragão Ancestral (dragondecor.js)
        tube(g, 0, -1, [[24, 10], [34, 8]], '#8a1f1f');
        g.lineJoin = 'round'; const f = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], -p[1]) : g.moveTo(p[0], -p[1]))); g.fill(); }, both = (pts, c, d) => { f(pts, c); f(pts.map((p) => [-p[0], p[1]]), d || c); };
        both([[8, 54], [15, 62], [17, 72], [24, 78], [23, 66], [16, 52]], '#e6dcc0', '#b9ad8c'); both([[13, 50], [27, 54], [22, 47], [27, 43], [13, 42]], '#6e1616', '#5a1010'); f([[-14, 48], [-10, 58], [10, 58], [14, 48], [11, 36], [6, 24], [-6, 24], [-11, 36]], '#b02a26'); f([[-10, 57], [-3, 58], [-4, 26], [-6, 26], [-11, 38], [-13, 48]], '#cf4636'); f([[-3, 58], [0, 63], [3, 58], [2, 40], [-2, 40]], '#7a1a1a'); f([[-6, 24], [-7, 32], [7, 32], [6, 24], [3, 20], [-3, 20]], '#8a1f1f');
        both([[3, 46], [11, 51], [10, 45], [5, 43]], OUT); both([[5, 46], [9.6, 49], [8.6, 45.4]], '#ffd23a'); both([[2, 34], [5, 35], [4, 32]], OUT); both([[2, 25], [4, 25], [3, 19]], '#fff7e0'); both([[5, 27], [7, 28], [6.6, 22]], '#fff7e0');
    }
    function lich(g) {
        cbox(g, -19, 19, -12, 12, 0, 20, '#3a2f55'); cbox(g, -15, 15, -9, 9, 20, 25, '#54457a'); box(g, -10, 12 * KY - 14, 20, 7, '#8a6418'); box(g, -9, 12 * KY - 13, 18, 5, '#f3d060'); tube(g, 0, 0, [[25, 6], [31, 8], [38, 13], [48, 14], [55, 9]], '#e6dfc8'); const y = 9;
        [-6, 6].forEach((x) => { g.fillStyle = OUT; g.beginPath(); g.ellipse(x, y - 45, 4.4, 5, 0, 0, TAU); g.fill(); box(g, x - 1, y - 46, 3, 3, '#6dffb0'); }); g.fillStyle = OUT; g.beginPath(); g.moveTo(0, y - 41); g.lineTo(-2, y - 36); g.lineTo(2, y - 36); g.fill(); box(g, -6, y - 33, 12, 4, OUT); for (let x = -5; x < 6; x += 3) box(g, x, y - 33, 2, 4, '#f4eeda');
        box(g, -13, y - 60, 26, 7, '#8a6418'); box(g, -13, y - 60, 26, 5, '#f3d060'); for (let i = 0; i < 4; i++) { const x = -13 + i * 7.4; g.fillStyle = '#f3d060'; g.beginPath(); g.moveTo(x, y - 59); g.lineTo(x + 2.4, y - 70); g.lineTo(x + 5, y - 59); g.fill(); } [-8, 0, 8].forEach((x, i) => box(g, x - 1, y - 58, 3, 3, ['#4ac0ff', '#e0405a', '#4ac0ff'][i]));
    }
    function statue(g) {   // cavaleiro de pedra
        const A = '#9aa0ab', B = '#7d838f'; cbox(g, -22, 22, -13, 13, 0, 10, '#6c717c'); cbox(g, -17, 17, -10, 10, 10, 16, A); [-6, 6].forEach((x) => tube(g, x, 0, [[16, 5], [30, 4.6]], B)); tube(g, 0, 0, [[28, 10], [34, 9], [48, 12], [53, 8]], A); [-13, 13].forEach((x) => { tube(g, x, 1, [[34, 3.6], [48, 4.6], [52, 4]], B); }); tube(g, 0, 0, [[52, 6], [56, 7.4], [64, 7.4], [69, 4]], A); box(g, -5, 6 - 62, 10, 3, '#33363f'); box(g, -1, 6 - 66, 2, 10, '#5b606b'); line(g, [0, 4, 69], [0, -5, 77], 5, '#7d838f'); box(g, -1.5, 9 - 48, 3, 14, '#c3c8d0'); box(g, -5, 9 - 44, 10, 3, '#c3c8d0');
        line(g, [16, 9, 17], [16, 9, 62], 5, '#5b606b'); line(g, [15, 9, 17], [15, 9, 62], 2, '#c9ced6'); line(g, [11, 9, 48], [21, 9, 48], 4, '#5b606b'); g.fillStyle = '#5b606b'; g.beginPath(); g.moveTo(-22, 8 - 48); g.lineTo(-8, 8 - 48); g.lineTo(-8, 8 - 34); g.quadraticCurveTo(-10, 8 - 26, -15, 8 - 22); g.quadraticCurveTo(-20, 8 - 26, -22, 8 - 34); g.fill(); g.fillStyle = '#b3b9c3'; g.beginPath(); g.moveTo(-20, 8 - 46); g.lineTo(-10, 8 - 46); g.lineTo(-10, 8 - 34); g.quadraticCurveTo(-12, 8 - 28, -15, 8 - 25); g.quadraticCurveTo(-18, 8 - 28, -20, 8 - 34); g.fill(); box(g, -16, 8 - 44, 2, 16, '#7d838f');
    }
    function banner(g) {
        tube(g, 0, 0, [[0, 11], [4, 10], [7, 4]], '#6b4527'); tube(g, 0, -1, [[6, 2.4], [84, 2.4]], '#80552f'); line(g, [-19, 1, 78], [19, 1, 78], 5, '#4a2d15'); line(g, [-19, 1, 79], [19, 1, 79], 2, '#b07a45'); [-20, 20].forEach((x) => { g.fillStyle = '#e8c04a'; g.beginPath(); g.arc(x, -78, 3, 0, TAU); g.fill(); }); g.fillStyle = '#f3d060'; g.beginPath(); g.moveTo(0, -94); g.lineTo(4, -84); g.lineTo(-4, -84); g.fill();
        const sh = (d, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(-16 + d, -76); g.lineTo(16 - d, -76); g.lineTo(16 - d, -26 - d); g.lineTo(0, -36 - d); g.lineTo(-16 + d, -26 - d); g.fill(); }; sh(0, '#e0b84a'); sh(3, '#a02733'); box(g, -11, -74, 3, 40, '#bd3f48'); box(g, 9, -74, 3, 40, '#741a26'); g.fillStyle = '#f3d060'; g.beginPath(); g.moveTo(-8, -50); g.lineTo(-9, -64); g.lineTo(-4, -57); g.lineTo(0, -67); g.lineTo(4, -57); g.lineTo(9, -64); g.lineTo(8, -50); g.fill(); box(g, -1.5, -55, 3, 3, '#a02733');
    }
    function hordaBanner(g) {   // estandarte da horda: mastro torto amarrado, presas na travessa e o pano rasgado com a cara da horda (o mesmo desenho do ícone, ampliado)
        [[-9, 3, 6], [8, 4, 5], [1, 8, 7], [-3, -6, 6]].forEach((q) => tube(g, q[0], q[1], [[0, q[2]], [5, q[2] - 2]], '#6c6a78')); tube(g, 0, 0, [[4, 2.8], [92, 2.4]], '#6e4630'); for (let z = 16; z < 34; z += 5) box(g, -4, -z, 8, 2, '#b23c22');
        const cv = root.PX && PX.hordaArt && PX.hordaArt('estandarte'); if (cv) { const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, 32, 30, -32, -98, 64, 60); g.imageSmoothingEnabled = s; }
    }
    function lamp(g) { tube(g, 0, 0, [[0, 10], [3, 9], [6, 3]], '#b58a30'); tube(g, 0, 0, [[5, 2], [24, 2], [26, 4], [28, 2], [46, 2]], '#d9a93a'); [-1, 1].forEach((s) => { g.strokeStyle = '#8a6418'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -36); g.quadraticCurveTo(12 * s, -34, 13 * s, -46); g.stroke(); g.strokeStyle = '#e8c04a'; g.lineWidth = 2; g.stroke(); }); LAMP.forEach((q) => { tube(g, q[0], 0, [[q[1] - 10, 4], [q[1] - 8, 4]], '#d9a93a'); tube(g, q[0], 0, [[q[1] - 8, 2.4], [q[1], 2.4]], '#f2ead2'); }); }
    const LAMP = [[-13, 55], [13, 55], [0, 60]];
    function barrel(g) { tube(g, 0, 0, [[0, 11], [9, 14], [22, 14], [32, 11.5]], '#9a6536', '#6b4022'); for (let x = -9; x < 10; x += 5) box(g, x, -34, 1.5, 6, '#4a2d15'); [[5, 13], [26, 13.4]].forEach((q) => { for (let i = 0; i <= 18; i++) { const w = -1 + i / 9; box(g, w * q[1] - 1, Math.sqrt(1 - w * w) * q[1] * KY - q[0] - 3, 3, 4, shade('#8d949e', w > 0 ? -0.35 * w : 0.1)); } }); for (const x of [-7, 0, 7]) box(g, x, 5 - 12, 1.5, 12, '#6b4022'); }
    const leafs = (g, R, n, w, z0, z1, cols) => { for (let i = 0; i < n; i++) { const k = i / n, a = R() * TAU, r = Math.sqrt(R()) * w * Math.sin(0.5 + k * 2.4), z = z0 + (z1 - z0) * k, c = cols[Math.floor(R() * cols.length)]; g.fillStyle = shade(c, Math.cos(a) * -0.16 - 0.05 + k * 0.14); g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r * KY - z, 5, 4, a, 0, TAU); g.fill(); } };
    function bush(g) { tube(g, 0, 0, [[0, 9], [12, 12], [15, 12.6]], '#a9603a', '#3a2314'); const R = rnd(91); leafs(g, R, 90, 17, 16, 46, ['#3f8a45', '#57a350', '#2f6e3a']); for (let i = 0; i < 9; i++) { const x = -13 + R() * 26, z = 18 + R() * 26; box(g, x, -z, 4, 4, '#e0485a'); box(g, x + 1, -z, 2, 1, '#ffb0b8'); } }
    function flowers(g) { tube(g, 0, 0, [[0, 7], [9, 10], [12, 10.6]], '#4a7fa8', '#3a2314'); const R = rnd(33); leafs(g, R, 26, 11, 12, 20, ['#3f8a45', '#57a350']); for (let i = 0; i < 9; i++) { const x = -12 + i * 3, z = 22 + R() * 14, c = ['#f4eee0', '#f2c84a', '#e8607a', '#b98ae0'][i % 4]; line(g, [x * 0.4, 0, 12], [x, 0, z], 1.6, '#2f6e3a'); box(g, x - 3, -z - 1, 7, 3, c); box(g, x - 1, -z - 3, 3, 7, c); box(g, x - 0.5, -z - 0.5, 2, 2, '#e0902a'); } }
    function crystal(g) { tube(g, 0, 0, [[0, 14], [5, 12], [8, 8]], '#5b606b'); [[-8, 24, 5, -5], [8, 28, 5, 5], [0, 44, 7, 0]].forEach((q) => { const [x, h, w, t] = q, f = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((a, i) => (i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1]))); g.fill(); }; f([[x - w, -4], [x - w + t, -h + 8], [x + t, -h], [x + t, -2]], '#8fd8ff'); f([[x + t, -2], [x + t, -h], [x + w + t, -h + 8], [x + w, -4]], '#2f7fc8'); f([[x - w + 2, -8], [x - w + 2 + t, -h + 10], [x + t - 1, -h + 4], [x - 2 + t * 0.6, -8]], '#d8f4ff'); }); }
    function cauldron(g) { for (let i = 0; i < 3; i++) line(g, [-14 + i * 7, 6, 2], [14 - i * 7, 10 - i * 3, 3], 5, i % 2 ? '#5a3a1e' : '#7a4e28'); [[-11, 6], [11, 6], [0, -8]].forEach((q) => line(g, [q[0], q[1], 0], [q[0] * 0.8, q[1] * 0.8, 10], 5, '#24272e')); tube(g, 0, 0, [[7, 9], [12, 16], [22, 18.5], [30, 16], [33, 18]], '#474c57', '#2a2d35'); disc(g, 0, 0, 32, 15, '#1f6a4a'); disc(g, 0, 0, 32, 13, '#37b377'); [-18, 18].forEach((x) => { g.strokeStyle = '#8d949e'; g.lineWidth = 2; g.beginPath(); g.arc(x, -22, 4, 0, TAU); g.stroke(); }); }
    function anvil(g) { tube(g, 0, 0, [[0, 14], [14, 13]], '#80552f', '#c79a5e'); g.strokeStyle = '#80552f'; g.lineWidth = 1.5; [9, 5].forEach((r) => { g.beginPath(); g.ellipse(0, -14, r, r * KY, 0, 0, TAU); g.stroke(); }); cbox(g, -9, 9, -6, 6, 14, 18, '#565b66'); cbox(g, -5, 5, -4, 4, 18, 24, '#474c57'); g.fillStyle = '#6a707c'; g.beginPath(); g.moveTo(-12, 7 * KY - 33); g.lineTo(-25, -31); g.lineTo(-12, 7 * KY - 25); g.fill(); g.fillStyle = '#b9c0ca'; g.beginPath(); g.moveTo(-12, -7 * KY - 33); g.lineTo(-25, -32); g.lineTo(-12, 7 * KY - 33); g.fill(); cbox(g, -13, 18, -7, 7, 24, 33, '#6a707c'); }

    /* w = meia largura do desenho, up = altura; f = raio da sombra; h = altura para clique e para sumir na frente do jogador */
    const ROUND = {
        dummy: { w: 32, up: 84, f: 17, h: 70, fn: dummy }, punchbag: { w: 40, up: 92, f: 18, h: 78, fn: punchbag }, archery: { w: 36, up: 84, f: 20, h: 70, fn: archery }, trophy_dragon: { w: 32, up: 92, f: 22, h: 60, fn: dragon }, trophy_lich: { w: 28, up: 80, f: 20, h: 58, fn: lich },
        statue: { w: 30, up: 92, f: 23, h: 72, fn: statue }, banner: { w: 28, up: 104, f: 12, h: 80, fn: banner }, horda_banner: { w: 34, up: 104, f: 15, h: 84, fn: hordaBanner }, lamp: { w: 24, up: 72, f: 11, h: 58, fn: lamp }, barrel: { w: 20, up: 52, f: 15, h: 34, fn: barrel }, bush: { w: 28, up: 66, f: 13, h: 44, fn: bush }, flowers: { w: 22, up: 52, f: 11, h: 34, fn: flowers }, crystal: { w: 24, up: 56, f: 15, h: 42, fn: crystal }, cauldron: { w: 28, up: 56, f: 19, h: 34, fn: cauldron }, anvil: { w: 32, up: 52, f: 16, h: 32, fn: anvil }
    };
    const DOWN = 22, sprite = (k, r, a) => { const M = ROUND[k], q = Math.round((a || 0) * 20); return tex('rd' + k + r + '|' + q, M.w * 2, M.up + DOWN, (g) => { g.translate(M.w, M.up); M.fn(g, r, q / 20); }); };

    /* ============================ ONDE A PEÇA FICA ============================ */
    const TUB = { h: 24, water: 18 }, keyOf = (o) => (o.type === 'furniture' ? o.fk : o.type === 'decor' ? o.kind : o.type);
    /* espaço que o desenho ocupa no mundo: canto, largura, profundidade e altura */
    function shape(o) {
        const k = keyOf(o), r = (o.rot | 0) & 3, M = MODEL[k], f = o.base || o;
        if (M) { const w = r & 1 ? M.d : M.w, d = r & 1 ? M.w : M.d, x = r === 1 ? f.x : r === 3 ? f.x + f.w - w : f.x + (f.w - w) / 2, y = r === 0 && !M.front ? f.y : r & 1 ? f.y + (f.h - d) / 2 : f.y + f.h - d; return { k, r, M, x, y, w, d, h: M.h }; }   // encostada no lado de trás do espaço, para ficar rente à parede
        const R = ROUND[k]; if (R) { const s = R.f * 0.8, cx = f.x + f.w / 2, cy = Math.min(f.y + f.h - s * KY, Math.max(f.y + f.h / 2, f.y + f.h - s)); return { k, r, R, cx, cy, x: cx - R.f, y: cy - s, w: R.f * 2, d: s * 2, h: R.h }; }
        return { k, r, x: o.x, y: o.y, w: o.w, d: o.h, h: k === 'hottub' ? TUB.h : 0 };
    }
    /* colisão: a parte do espaço de sempre que o desenho ocupa mesmo */
    function foot(o) { const s = shape(o), f = o.base, x = Math.max(s.x, f.x), y = Math.max(s.y, f.y), w = Math.min(s.x + s.w, f.x + f.w) - x, h = Math.min(s.y + s.d, f.y + f.h) - y; return w > 8 && h > 8 ? { x, y, w, h } : f; }

    /* ============================ DESENHO ============================ */
    const shadow = (g, x0, y0, x1, y1) => { const s = HR.K.isFlat() ? 4 : (x0 + x1) / 2 < midX() ? 7 : -7; poly(g, [[x0 - 1, y0], [x1 + 1, y0], [x1 + Math.max(1, s), y1 + 4], [x0 + Math.min(-1, s), y1 + 4]], 'rgba(20,8,2,.32)'); };
    const flame = (g, x, y, T, s) => { const h = 6 + Math.round(Math.sin(T * 11 + x) * 1.4); g.fillStyle = 'rgba(255,190,80,.2)'; g.beginPath(); g.arc(x, y - 4, 10 * s, 0, TAU); g.fill(); box(g, x - 2, y - h, 4, h, '#ffb238'); box(g, x - 1, y - h * 0.6, 2, h * 0.6, '#fff2b0'); };
    const swing = (dt, k) => (k === 'punchbag' ? (dt > 3000 ? 0 : 0.42 * Math.exp(-dt / 520) * Math.cos(dt / 1000 * 7.5)) : k === 'dummy' ? (dt > 900 ? 0 : 0.2 * Math.exp(-dt / 210) * Math.cos(dt / 1000 * 26)) : dt > 500 ? 0 : 0.07 * Math.exp(-dt / 150) * Math.cos(dt / 1000 * 40));
    function item(g, o, T) {
        const q = shape(o), k = q.k; g.imageSmoothingEnabled = !pxOn();
        if (q.M) {
            shadow(g, q.x, q.y, q.x + q.w, q.y + q.d); for (const m of build(k, q.r)) { const b = m.b; block(g, [b[0] + q.x, b[1] + q.y, b[2] + q.x, b[3] + q.y, b[4], b[5]], m.get); }
            const cx = q.x + q.w / 2, yb = q.y + q.d;
            if (k === 'library') { const p = P(cx + (q.r & 1 ? 0 : 26), q.y + q.d / 2, 100 + Math.sin(T * 2) * 2); g.fillStyle = 'rgba(160,120,255,' + (0.28 + 0.12 * Math.sin(T * 2.5)).toFixed(3) + ')'; g.beginPath(); g.arc(p.x, p.y, 11 * p.f, 0, TAU); g.fill(); g.fillStyle = '#d8c4ff'; g.beginPath(); g.arc(p.x, p.y, 4.5 * p.f, 0, TAU); g.fill(); }
            else if (k === 'bank' || k === 'chest') { const t = (T * 0.6 + o.x * 0.01) % 3; if (t < 0.3) { const p = P(cx, yb + 2, 26); g.fillStyle = 'rgba(255,250,210,' + (1 - t * 3).toFixed(2) + ')'; g.fillRect(p.x - 1, p.y - 7, 3, 15); g.fillRect(p.x - 7, p.y - 1, 15, 3); } }
            else if (k === 'furnace') { wallAt(g, cx, yb); g.fillStyle = 'rgba(255,120,30,.25)'; g.beginPath(); g.ellipse(cx, -12, 17, 13, 0, 0, TAU); g.fill(); if (root.PX && PX.World && PX.World.flames) PX.World.flames(g, cx, -4, Math.floor(T * 12) / 12, 2, 5, 10); smoke(g, cx, q.y + 10, 74, T); }
            else if (k === 'enchant_table') gem(g, cx, q.y + q.d / 2, T);
            return;
        }
        if (q.R) {
            const h = root.World2 && World2.hit ? World2.hit(o) : null, a = h ? swing(h.dt, k) * (k === 'punchbag' ? h.dir : h.dir || 1) : 0, M = q.R; g.save(); HR.onFloor(g, q.cx, q.cy); g.fillStyle = 'rgba(20,8,2,.3)'; g.beginPath(); g.ellipse(q.cx + 4, q.cy + 2, M.f + 3, M.f * 0.86, 0, 0, TAU); g.fill(); g.restore();
            HR.standAt(g, q.cy); g.drawImage(sprite(k, q.r, a).c, q.cx - M.w, q.cy - M.up, M.w * 2, M.up + DOWN);
            if (k === 'lamp') LAMP.forEach((l) => flame(g, q.cx + l[0], q.cy - l[1], T, 1)); else if (k === 'crystal' || k === 'trophy_lich') { const c = k === 'crystal' ? '130,210,255' : '93,255,176', w = 24, y = q.cy - (k === 'crystal' ? 24 : 40), gr = g.createRadialGradient(q.cx, y, 2, q.cx, y, w); gr.addColorStop(0, 'rgba(' + c + ',' + (0.3 + 0.12 * Math.sin(T * 3)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.fillRect(q.cx - w, y - w, w * 2, w * 2); }
            else if (k === 'cauldron') { for (let i = 0; i < 4; i++) { const u = (T * 0.8 + i * 0.27) % 1, s = u < 0.8 ? 2 + u * 3 : 0; box(g, Math.round(q.cx + Math.sin(i * 2.4) * 8 - s / 2), Math.round(q.cy - 33 + Math.cos(i * 1.7) * 5 - u * 2), s, s, '#a5f5c8'); } if (root.PX && PX.World && PX.World.flames) PX.World.flames(g, q.cx, q.cy + 8, Math.floor(T * 12) / 12, 2, 4, 4); smoke(g, q.cx, q.cy, 36, T, '150,240,190'); }
            return;
        }
        if (k === 'hottub') tub(g, o, T);
    }
    function smoke(g, x, y, z, T, c) { const n = 3, V = []; for (let i = 0; i < n; i++) { const u = (T * 0.35 + i / n) % 1, p = P(x + Math.sin(T + i * 2) * 5 * u, y, z + u * 34); V.push([p, u]); } HR.K.screen(g); V.forEach(([p, u]) => { g.fillStyle = 'rgba(' + (c || '205,205,212') + ',' + (0.34 * (1 - u)).toFixed(3) + ')'; const s = (5 + u * 9) * p.f; g.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s); }); }
    function gem(g, x, y, T) {   // livro aberto e o cristal que flutua sobre a mesa
        const z = 46 + Math.sin(T * 2) * 3; HR.standAt(g, y); const k = HR.K.isFlat() ? 0.8 : 1, Y = y - z * k, b = y - 27 * k; box(g, x - 13, b - 7, 26, 12, '#3a1a10'); box(g, x - 12, b - 7, 11, 10, '#f4ecd2'); box(g, x + 1, b - 7, 11, 10, '#e6dcbc'); for (let i = 0; i < 3; i++) { box(g, x - 10, b - 5 + i * 3, 7, 1, '#8a6a4a'); box(g, x + 3, b - 5 + i * 3, 7, 1, '#8a6a4a'); }
        const r = g.createRadialGradient(x, Y, 2, x, Y, 24); r.addColorStop(0, 'rgba(190,130,255,.5)'); r.addColorStop(1, 'rgba(190,130,255,0)'); g.fillStyle = r; g.fillRect(x - 24, Y - 24, 48, 48); const w = 2 + Math.abs(Math.cos(T * 1.6)) * 5; for (let i = -10; i <= 10; i += 2) { const s = Math.round(w * (1 - Math.abs(i) / 11)); box(g, x - s - 1, Y + i, s * 2 + 2, 2, OUT); box(g, x - s, Y + i, s, 2, '#e6ccff'); box(g, x, Y + i, s, 2, '#a45cf0'); }
        for (let i = 0; i < 5; i++) { const a = T * 1.6 + i * TAU / 5; box(g, Math.round(x + Math.cos(a) * 17), Math.round(Y + Math.sin(a) * 6), 2, 2, '#f3d6ff'); }
    }

    /* ---- banheira: tonel redondo de madeira, com quem estiver dentro da água ---- */
    function tub(g, o, T) {
        const cx = o.x + o.w / 2, cy = o.y + o.h / 2, rx = o.w / 2, ry = o.h / 2, at = (a, k, z) => [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, z], ring = (k, z) => { const p = []; for (let i = 0; i < 28; i++) p.push(at(i / 28 * TAU, k, z)); return p; }, people = bathers(o);
        poly(g, ring(1.1, 0), 'rgba(20,8,2,.32)'); poly(g, ring(1, 0), '#5a3a1e', OUT, 3);
        for (let i = 0; i < 18; i++) { const a = -0.1 + i / 18 * (Math.PI + 0.2), b = a + (Math.PI + 0.2) / 18 + 0.01; poly(g, [at(a, 1, 0), at(b, 1, 0), at(b, 1, TUB.h), at(a, 1, TUB.h)], shade(i % 2 ? '#8a5c33' : '#7a4e28', -0.3 * Math.abs(i / 17 - 0.62))); }
        for (const z of [5, 17]) { HR.K.screen(g); g.beginPath(); for (let i = 0; i <= 18; i++) { const q = at(i / 18 * Math.PI, 1.01, z), p = P(q[0], q[1], q[2]); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); } g.strokeStyle = '#6a5418'; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#e0b84a'; g.lineWidth = 2; g.stroke(); }
        poly(g, ring(1, TUB.h), '#a5733f', OUT, 2); poly(g, ring(0.94, TUB.h), '#c08a52'); poly(g, ring(0.87, TUB.h), '#3f2611'); poly(g, ring(0.84, TUB.water), '#2f86bd'); poly(g, ring(0.7, TUB.water), '#3f9fd0'); poly(g, ring(0.46, TUB.water), '#5cb8e2');
        const c = P(cx, cy, TUB.water), f = c.f, W = rx * 0.82 * f, Hh = ry * 0.82 * (HR.K.isFlat() ? 1 : 0.86) * f, busy = people.length;
        g.save(); HR.K.screen(g); g.beginPath(); g.ellipse(c.x, c.y, W, Hh, 0, 0, TAU); g.clip(); g.lineWidth = 1.6; const px = (x, y, s, col) => { g.fillStyle = col; g.fillRect(Math.round(c.x + x * f), Math.round(c.y + y * f), Math.max(2, s * f), Math.max(2, s * f)); };
        for (let i = 0; i < 3; i++) { const u = (T * 0.4 + i / 3) % 1; g.strokeStyle = 'rgba(225,246,255,' + (0.55 * (1 - u)).toFixed(3) + ')'; g.beginPath(); g.ellipse(c.x, c.y, W * (0.2 + u * 0.85), Hh * (0.2 + u * 0.85), 0, 0, TAU); g.stroke(); } for (let i = 0; i < 4; i++) { const a = T * 0.7 + i * 1.6; g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(c.x + Math.cos(a) * W * 0.62, c.y + Math.sin(a * 0.8) * Hh * 0.6, 9 * f, 2); }
        g.restore();
        people.forEach((p) => bather(g, p, cx, cy, T));
        g.save(); HR.K.screen(g); g.beginPath(); g.ellipse(c.x, c.y, W, Hh, 0, 0, TAU); g.clip();
        if (busy) { const w = 5; g.fillStyle = 'rgba(90,185,230,.5)'; g.beginPath(); g.ellipse(c.x, c.y + (w + 10) * f, 22 * f, 11 * f, 0, 0, TAU); g.fill(); for (let i = 0; i < 2; i++) { const u = (T * 0.6 + i / 2) % 1; g.strokeStyle = 'rgba(235,250,255,' + (0.7 * (1 - u)).toFixed(3) + ')'; g.beginPath(); g.ellipse(c.x, c.y + w * f, (15 + u * 18) * f, (5 + u * 11) * f, 0, 0, TAU); g.stroke(); }
            [-7, 7].forEach((x, i) => { const y = 17 + Math.sin(T * 2.2 + i * 2) * 2; px(x - 3, y - 1, 7, OUT); px(x - 2, y, 5, '#f1c27d'); px(x - 1, y, 2, '#ffe0b0'); }); }
        const R = rnd(17); for (let i = 0; i < (busy ? 26 : 9); i++) { const a = R() * TAU + Math.sin(T * 0.5 + i) * 0.12, d = busy ? 0.55 + R() * 0.45 : 0.86 + R() * 0.14, s = 3 + R() * 4 + Math.sin(T * 2 + i) * 0.8; px(Math.cos(a) * rx * 0.8 * d - s / 2, Math.sin(a) * ry * 0.66 * d - s / 2, s, i % 3 ? 'rgba(255,255,255,.92)' : 'rgba(214,238,255,.92)'); }   // espuma
        for (let i = 0; i < 6; i++) { const u = (T * 0.9 + i * 0.37) % 1; if (u < 0.75) px(Math.sin(i * 2.6) * rx * 0.5, Math.cos(i * 1.9) * ry * 0.4 - u * 3, 2 + u * 3, 'rgba(235,250,255,.85)'); }
        g.restore(); HR.K.screen(g);
        { const a = T * 0.28, x = Math.cos(a) * rx * 0.6, y = Math.sin(a) * ry * 0.5 + (busy ? 4 : 0), b = Math.sin(T * 2.4) * 1.2, d = Math.sin(a) > 0 ? 1 : -1; [[-5, -7, 10, 7, OUT], [d * 3 - 4, -12, 8, 7, OUT], [-4, -6, 8, 5, '#f7c832'], [d * 3 - 3, -11, 6, 6, '#ffdc5a'], [d > 0 ? 7 : -10, -9, 3, 2, '#e8762a'], [d * 4 - 1, -10, 2, 2, OUT]].forEach((q) => { g.fillStyle = q[4]; g.fillRect(c.x + (x + q[0]) * f, c.y + (y + b + q[1]) * f, q[2] * f, q[3] * f); }); }   // patinho
        if (busy) { const u = (T % 3.4) / 0.7; if (u < 1) for (let i = 0; i < 7; i++) px((i - 3) * 9 * (0.4 + u), 8 - Math.sin(u * Math.PI) * (16 + (i % 3) * 7), 3, 'rgba(200,238,255,' + (1 - u * 0.7).toFixed(2) + ')'); }
        const n = busy ? 6 : 3; for (let i = 0; i < n; i++) { const u = (T * 0.32 + i / n) % 1, s = (8 + u * 12) * f, p = P(cx + (i - (n - 1) / 2) * 13 + Math.sin(T + i * 2) * 5, cy, TUB.water + 8 + u * 46); g.fillStyle = 'rgba(255,255,255,' + (0.24 * (1 - u) * Math.min(1, u * 6)).toFixed(3) + ')'; g.beginPath(); g.arc(p.x, p.y, s / 2, 0, TAU); g.fill(); }
    }
    function bathers(o) {
        const out = []; if (!o.hf || o.id === undefined || !root.World2 || !World2.training) return out; const t = World2.trainState && World2.trainState(); if (t && t.k === 'hottub' && World2.hit(o)) out.push({ op: player, name: currentUser, me: true });
        if (typeof otherPlayers !== 'undefined') Object.keys(otherPlayers).forEach((u) => { const p = otherPlayers[u], x = p.displayX !== undefined ? p.displayX : p.x, y = p.displayY !== undefined ? p.displayY : p.y; if (p.tr && p.tr.k === 'hottub' && x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h + 10) out.push({ op: p, name: u }); }); return out.slice(0, 2);
    }
    function bather(g, p, cx, cy, T) {   // só do peito para cima, balançando com a água
        const L = Object.assign({}, (Art.defaultLook && Art.defaultLook()) || {}, p.op.look || {}); L.shirt = L.skin || '#f1c27d'; L.pants = '#2b6cb0'; HR.standAt(g, cy); const wl = cy - TUB.water * (HR.K.isFlat() ? 0.8 : 1) + 4, bob = Math.sin(T * 1.7) * 1.4;
        g.save(); g.beginPath(); g.rect(cx - 90, wl - 150, 180, 150); g.clip(); try { Art.drawPlayer(g, cx, wl + 17 + bob, { x: 0, y: 1 }, 0, null, p.name, !!p.me, { look: L, half: true, title: p.op.title || '' }); } catch (e) { } g.restore();
    }

    /* ---- estudar: poltrona, livro aberto e letras mágicas em volta (coordenadas do jogador; o ctx já vem em pé nos pés dele) ---- */
    const armchair = () => tex('poltrona', 46, 52, (g, w, h) => { const c = '#8a2f36'; box(g, 5, 0, w - 10, h - 6, OUT); box(g, 7, 2, w - 14, h - 10, c); box(g, 9, 4, w - 18, 3, '#b84a50'); for (let y = 10; y < 28; y += 8) for (let x = 14; x < w - 10; x += 8) box(g, x, y, 2, 2, '#e0b84a'); [0, w - 12].forEach((x) => { box(g, x, 22, 12, h - 24, OUT); box(g, x + 2, 24, 8, h - 28, '#a33c42'); box(g, x + 2, 24, 8, 4, '#c9585c'); }); box(g, 11, 32, w - 22, 14, '#74232c'); box(g, 11, 32, w - 22, 3, '#b84a50'); [3, w - 7].forEach((x) => box(g, x, h - 4, 4, 4, '#4a2d15')); });
    function book(c, x, y, T) {
        box(c, x - 13, y - 8, 26, 12, OUT); box(c, x - 12, y - 7, 24, 10, '#5a2a7a'); box(c, x - 11, y - 9, 10, 10, '#f4ecd2'); box(c, x + 1, y - 9, 10, 10, '#e9dfc0'); for (let i = 0; i < 3; i++) { box(c, x - 9, y - 7 + i * 3, 6, 1, '#8a6a4a'); box(c, x + 3, y - 7 + i * 3, 6, 1, '#8a6a4a'); }
        const u = (T % 2.4) / 0.45; if (u < 1) { const w = Math.round(Math.cos(u * Math.PI) * 10), h = Math.round(Math.sin(u * Math.PI) * 6); c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + w, y + 1 - h); c.lineTo(x + w, y - 9 - h); c.lineTo(x, y - 9); c.fill(); }
    }
    function reader(c, px, py, op, name, me, T) {
        const L = Object.assign({}, (Art.defaultLook && Art.defaultLook()) || {}, op.look || {}), eq = op.equipment || {}, pants = L.pants || '#4a3a2a', s = c.imageSmoothingEnabled; c.fillStyle = 'rgba(20,8,2,.3)'; c.beginPath(); c.ellipse(px, py + 8, 27, 9, 0, 0, TAU); c.fill(); c.imageSmoothingEnabled = !pxOn(); c.drawImage(armchair().c, px - 23, py - 40, 46, 52); c.imageSmoothingEnabled = s;
        const r = c.createRadialGradient(px, py - 14, 3, px, py - 14, 40); r.addColorStop(0, 'rgba(170,120,255,' + (0.3 + 0.08 * Math.sin(T * 3)).toFixed(3) + ')'); r.addColorStop(1, 'rgba(170,120,255,0)'); c.fillStyle = r; c.fillRect(px - 40, py - 54, 80, 80);
        c.save(); c.beginPath(); c.rect(px - 90, py - 150, 180, 150); c.clip(); try { Art.drawPlayer(c, px, py + 5 + Math.sin(T * 1.6) * 0.6, { x: 0, y: 1 }, 0, { weapon: null, shield: null, body: eq.body, head: eq.head }, name, me, { look: L, half: true, title: op.title || '' }); } catch (e) { } c.restore();
        [-6, 2].forEach((x, i) => { const k = i ? Math.round(Math.sin(T * 3) * 1) : 0; box(c, px + x - 1, py - 1, 6, 12, OUT); box(c, px + x, py, 4, 10, pants); box(c, px + x - 2, py + 10 - k, 8, 5, OUT); box(c, px + x - 1, py + 11 - k, 6, 3, '#6b4527'); }); book(c, px, py - 5, T); [-12, 10].forEach((x) => { box(c, px + x - 1, py - 7, 5, 5, OUT); box(c, px + x, py - 6, 3, 3, L.skin || '#f1c27d'); });
        for (let i = 0; i < 7; i++) { const a = T * 0.9 + i * TAU / 7, y = py - 20 + Math.sin(a) * 7 - Math.sin(T * 1.3 + i) * 5, x = px + Math.cos(a) * 30; c.globalAlpha = 0.55 + 0.4 * Math.sin(a); const col = i % 2 ? '#c9a2ff' : '#ffe08a'; [[0, 0, 2, 6], [2, i % 3 * 2, 4, 2], [4, 2, 2, 4]].forEach((q) => box(c, Math.round(x + q[0]), Math.round(y + q[1]), q[2], q[3], col)); } c.globalAlpha = 1;
        for (let i = 0; i < 4; i++) { const u = (T * 0.45 + i / 4) % 1; c.fillStyle = 'rgba(200,165,255,' + (0.8 * (1 - u)).toFixed(2) + ')'; c.fillRect(Math.round(px + Math.sin(i * 2.3 + T) * 10), Math.round(py - 14 - u * 26), 2, 2); }
    }

    /* deixa as texturas prontas (chamado mesmo com a cortina da entrada fechada) */
    const ready = new WeakSet();
    function prep(o) { if (ready.has(o)) return; ready.add(o); const q = shape(o); if (q.M) for (const m of build(q.k, q.r)) { const b = m.b, w = b[2] - b[0], d = b[3] - b[1], h = b[5] - b[4]; m.get(['F', w, h]); m.get(['T', w, d]); m.get(['L', d, h]); m.get(['R', d, h]); } else if (q.R) sprite(q.k, q.r, 0); }
    /* miniatura para a loja, o estoque e a lista do editor */
    const thumbs = new Map();
    function thumb(k) {
        let u = thumbs.get(k); if (u) return u; const o = World2.furnEntity({ k, x: 0, y: 0, r: 0 }, 't'); if (!o) return ''; o.id = undefined; const c = document.createElement('canvas'), W = 64, H = 52; c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'), q = shape(o), top = q.R ? q.R.up * 0.94 : 0, hh = q.R ? top + 16 : q.d + q.h * 0.8 + 8, s = Math.min((W - 6) / Math.max(q.w, q.R ? q.R.w * 1.7 : 0), (H - 4) / hh);
        const cx = q.x + q.w / 2, y0 = q.R ? q.cy - top : q.y - q.h * 0.8 - 2; HR.withView({ sx: 2 * s, sy: 2 * s, LW: W / s, LH: H / s, cx: 0, off: { x: W / s / 2 - cx, y: (H / s - hh) / 2 - y0 } }, () => { if (o.type === 'paint') { g.setTransform(2 * s, 0, 0, 2 * s, W - cx * 2 * s, H - (o.h / 2) * 2 * s); HR.rug(g, o); } else item(g, o, 0.4); });
        u = c.toDataURL(); thumbs.set(k, u); return u;
    }
    /* barra do treino, embaixo do personagem (em cima ficam o nome, o título e a XP) */
    function bar(c, x, y, k, txt) { box(c, x - 34, y, 68, 9, OUT); box(c, x - 33, y + 1, 66, 7, '#3a2614'); box(c, x - 33, y + 1, 66 * k, 7, '#e0b84a'); box(c, x - 33, y + 1, 66 * k, 2, '#ffe9a0'); c.font = 'bold 11px PixelifySans, Arial'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(20,10,4,.9)'; c.strokeText(txt, x, y + 21); c.fillStyle = '#f0e2bd'; c.fillText(txt, x, y + 21); c.textAlign = 'start'; }
    root.HouseFurn = { item, shape, foot, prep, thumb, reader, bar, TUB, MODEL, ROUND };
})(typeof window !== 'undefined' ? window : globalThis);
