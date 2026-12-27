/* ============================================================
   MiniScape 2D - MÓVEIS COM VOLUME NA CÂMERA INCLINADA (castelo e onde mais o Dev puser)
   Na câmera plana o móvel é um desenho de frente. Em pé na inclinada, esse desenho parecia um cartaz: a cama subia na vertical e a
   estante não tinha topo. Aqui cada móvel vira tampo, frente e o lado que a câmera enxerga, com a mesma perspectiva das paredes.
   • Só o desenho muda: posição, tamanho, colisão e mundo salvo são os mesmos, e a câmera plana não passa por aqui.
   • A frente é recortada do próprio desenho da peça (castleart.js): mudou lá, muda aqui. Tampo, lado e camas são pintados neste arquivo.
   • Texturas ficam prontas aos poucos (warm.js); enquanto faltar alguma, a peça aparece com o desenho de sempre.
   Para dar volume a outra peça, acrescente o tipo dela em M: medidas nas unidades do desenho, x da esquerda para a direita,
   y do fundo (0) para a frente (D = fundo que a peça ocupa no chão) e z do chão para cima.
   API: queue(fila, o, sortY, fantasma) · prep(o) · has(o)
   ============================================================ */
(function (root) {
    'use strict';
    const HR = root.HouseRoom, Art = root.Art, TW = root.TiltWalls, C = root.CATALOG; if (!HR || !Art || !Art.D || !TW || !C) return;
    const { P, tex, box, edge, wood, poly, block, front, top, tilted, shade, pxOn, midX, OUT, TAU } = HR.K, GOLD = '#e8c04a', GOLDD = '#a8741a';

    /* ---------- texturas ---------- */
    const plain = (c, rim) => (g, w, h) => { box(g, 0, 0, w, h, c); box(g, 2, 2, w - 4, 2, shade(c, 0.22)); edge(g, w, h, rim); };
    const boards = (c) => wood(c), planks = (c) => wood(c, 1);
    const cloth = (c, trim) => (g, w, h) => { box(g, 0, 0, w, h, c); for (let x = 8; x < w - 2; x += 12) box(g, x, 0, 2, h, shade(c, -0.14)); box(g, 0, 0, w, 2, shade(c, 0.2)); if (trim) box(g, 0, h - 6, w, 3, trim); edge(g, w, h, shade(c, -0.62)); };
    const oval = (g, x, y, rx, ry, c, o) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); if (o) { g.fillStyle = o; g.fill(); g.beginPath(); g.ellipse(x, y, rx - 1.6, ry - 1.6, 0, 0, TAU); } g.fillStyle = c; g.fill(); };
    const crown = (g, x, y, s, c) => { g.fillStyle = c || GOLD; g.beginPath(); [[-6, 4], [-7, -4], [-3, 0], [0, -6], [3, 0], [7, -4], [6, 4]].forEach((p) => g.lineTo(x + p[0] * s, y + p[1] * s)); g.closePath(); g.fill(); };
    const pal = (o, l) => l[((o.v || 1) - 1) % l.length];

    /* ---------- peças: cada função devolve as partes, de trás para a frente ----------
       B: bloco [x0, y0, x1, y1, z0, z1, frente, lado, tampo] · S: figura em pé [x0, x1, y, z0, z1, desenho] · F: deitado [x0, y0, x1, y1, z, desenho] · Q: quadrilátero solto [pontos, cor] · P3: desenho livre · legs: pernas
       cut(x0, y0, x1, y1[, quadros]): recorte do desenho original */
    const M = {
        bookcase: (o, D, cut) => [B(0, 0, 72, D, 0, 86, cut(0, 1, 72, 88), planks('#6a3f22'), boards('#94602f'))],
        pantry_shelf: (o, D, cut) => [B(1, 0, 77, D, 0, 80, cut(1, 3, 77, 82), planks('#6a3f22'), boards('#8a5830'))],
        wine_rack: (o, D, cut) => [B(1, 0, 69, D, 0, 72, cut(1, 3, 69, 74), planks('#4a2a1a'), boards('#6a4028'))],
        wardrobe: (o, D, cut) => { const c = pal(o, ['#8a5430', '#f0dfe6', '#5a3a2a']); return [B(3, 0, 55, D, 0, 70, cut(3, 12, 55, 84), planks(shade(c, -0.1)), boards(shade(c, 0.08))), S(1, 57, D, 68, 80, cut(1, 0, 57, 13))]; },
        nightstand: (o, D, cut) => [B(3, 0, 27, D, 0, 20, cut(3, 25, 27, 45), planks('#7a4828'), null), B(1, -1, 29, D + 1, 20, 24, plain('#e8dfcc'), plain('#d8cfbc'), plain('#f0e8d8')), S(9, 28, D * 0.5, 24, 45, cut(9, -1, 28, 20, 6))],
        jewel_case: (o, D, cut) => [B(4, 0, 34, D, 0, 18, cut(4, 26, 34, 44), planks('#7a4828'), null), B(2, -1, 36, D + 1, 18, 22, plain('#f4ecdc'), plain('#dcd2c0'), plain('#fbf5e8')), S(6, 32, 5, 27, 38, cut(6, 3, 32, 13)), B(7, 5, 31, 15, 22, 31, cut(7, 13, 31, 22), plain('#c9708f'), jewels)],
        kitchen_counter: (o, D, cut) => [B(3, 0, 89, D, 0, 25, cut(3, 26, 89, 52), planks('#8a5c32'), null), B(1, -1, 91, D + 1, 25, 29, plain('#e0d8c8'), plain('#cfc6b4'), plain('#ece5d6')), S(0, 92, D * 0.62, 29, 51, cut(0, -4, 92, 18))],
        kitchen_stove: (o, D, cut) => [B(60, 0, 75, 12, 40, 74, plain('#6a6460'), plain('#5a5450'), plain('#24201e')), B(3, 0, 83, D, 0, 35, cut(3, 39, 83, 74, 6), brick('#b8694a'), null), B(1, -1, 85, D + 1, 35, 41, plain('#4a4e58'), plain('#3f434c'), plain('#5a5f6a')), S(4, 60, D * 0.6, 41, 74, cut(4, -1, 60, 32, 6))],
        fireplace: (o, D, cut) => [B(14, 0, 78, D * 0.7, 56, 88, cut(14, 2, 78, 33), brick('#a89c8a'), plain('#6e6558')), B(5, 0, 87, D, 0, 49, cut(5, 41, 87, 90, 6), brick('#b7ab99'), null), B(1, -1, 91, D + 3, 49, 57, cut(1, 32, 91, 41), boards('#7a4828'), boards('#9a6238')), S(6, 18, D * 0.6, 57, 72, cut(6, 16, 18, 31, 6)), S(74, 86, D * 0.6, 57, 72, cut(74, 16, 86, 31, 6))],
        vanity: (o, D, cut) => { const c = pal(o, ['#f4e4ea', '#8a5430']); return [S(13, 45, 4, 25, 62, cut(11, 1, 47, 43)), B(4, 0, 54, D, 0, 20, cut(4, 49, 54, 69), planks(shade(c, -0.12)), null), B(2, -1, 56, D + 1, 20, 25, boards(c), boards(shade(c, -0.1)), boards(shade(c, 0.06))), S(8, 17, D * 0.6, 25, 34, cut(8, 34, 17, 43)), S(42, 50, D * 0.6, 25, 35, cut(42, 33, 50, 43))]; },
        washstand: (o, D, cut) => [S(8, 38, 3, 26, 54, cut(7, 1, 39, 29)), B(6, 0, 40, D, 0, 21, cut(6, 38, 40, 59), plain('#cfcadc'), null), B(1, -1, 45, D + 1, 21, 27, plain('#ffffff'), plain('#e0dce8'), basin), S(2, 10, D * 0.7, 27, 34, cut(2, 26, 10, 33))],
        treasure_chest: (o, D, cut) => [S(2, 46, 3, 18, 33, cut(2, 0, 46, 14)), B(2, 1, 46, D, 0, 20, cut(2, 20, 46, 40), planks('#7a4828'), gold)],
        guild_desk: (o, D, cut) => [B(3, 0, 187, D, 0, 28, cut(3, 28, 187, 58), planks('#6a3f22'), null), B(0, -1, 190, D + 1, 28, 34, boards('#b07a45'), boards('#9a6838'), boards('#c08a52')), S(14, 64, D * 0.6, 34, 48, cut(14, 4, 64, 25)), S(128, 182, D * 0.6, 34, 48, cut(128, 6, 182, 24))],
        don_box: (o, D, cut) => [B(8, 2, 38, D, 0, 22, cut(8, 36, 38, 58), planks('#6a4326'), null), B(3, 0, 43, D, 22, 44, cut(3, 14, 43, 36), plain('#22397a')), B(1, -1, 45, D + 1, 44, 50, plain(GOLD), plain(GOLDD), (g, w, h) => { plain('#f0c860')(g, w, h); box(g, w * 0.3, h * 0.4, w * 0.4, h * 0.2, '#1c120a'); })],
        guild_chest: (o, D, cut) => [B(2, 1, 82, D, 0, 27, cut(2, 32, 82, 59), arkSide, null), P3(arkLid(D)), S(31, 53, D + 1.2, 8, 34, cut(31, 26, 53, 52))],
        dollhouse: (o, D, cut) => [B(5, 0, 43, D, 0, 32, cut(5, 21, 43, 53), plain('#e8d6bc'), plain('#c05080')), Q([[1, 0, 31], [24, 0, 50], [24, D + 1, 50], [1, D + 1, 31]], '#e07aa2'), Q([[47, 0, 31], [24, 0, 50], [24, D + 1, 50], [47, D + 1, 31]], '#b84a78'), S(0, 48, D + 1, 30, 51, cut(0, 2, 48, 23))],
        bust: (o, D, cut) => [B(3, -2, 29, 18, 0, 6, plain('#a89c88'), plain('#8f8474'), plain('#b8ad9a')), B(6, 0, 26, 16, 6, 31, cut(6, 34, 26, 59), plain('#8f8474'), null), B(3, -2, 29, 18, 31, 36, plain('#d8cfbf'), plain('#b8ad9a'), plain('#e4dccd')), S(2, 30, 10, 36, 67, cut(2, -1, 30, 30))],
        /* ---- loja do Ferreiro (forgeart.js) ---- */
        great_forge: (o, D, cut) => [B(58, 0, 118, D * 0.6, 108, 176, cut(58, 0, 118, 62), brick('#6f6a70'), plain('#4a4650')), B(8, 0, 168, D, 0, 70, cut(8, 104, 168, 174, 8), brick('#8a868e'), null), B(12, -1, 164, D + 2, 70, 79, cut(12, 96, 164, 105), plain('#4a4e5a'), plain('#5a5f6c')), S(18, 158, D * 0.72, 78, 117, cut(18, 59, 158, 98))],
        workbench: (o, D, cut) => [legs(6, 110, 3, D - 1, 24, '#6a4022'), B(2, 0, 114, D, 22, 34, cut(2, 22, 114, 34), boards('#8a5a30'), boards('#b07a45')), S(12, 114, D * 0.56, 34, 53, cut(12, 5, 114, 24))].flat(),
        shop_counter: (o, D, cut) => [B(4, 1, 144, D, 0, 27, cut(4, 32, 144, 59), planks('#754522'), null), B(1, -1, 147, D + 2, 27, 35, cut(1, 24, 147, 33), boards('#a06a38'), boards('#c08a50')), S(10, 144, D * 0.55, 35, 65, cut(10, -6, 144, 25))],
        sword_case: (o, D, cut) => [B(4, 1, 100, D, 0, 24, cut(4, 39, 100, 63), planks('#63381c'), null), B(2, -1, 102, D + 1, 24, 28, plain('#5e1826'), plain('#4a1020'), cut(4, 14, 100, 37))],
        /* ---- mesas ---- */
        royal_desk: (o, D, cut) => [B(5, 1, 73, D, 0, 23, cut(5, 26, 73, 49), planks('#6a3a20'), null), B(1, -1, 77, D + 1, 23, 28, boards('#9a5e34'), boards('#8a5230'), deskTop), B(8, 6, 22, 16, 28, 39, cut(8, 8, 22, 21), plain('#e9dfc4'), plain('#3a8a5a')), S(54, 68, D * 0.45, 28, 46, cut(54, 3, 68, 22))],
        feast_table: (o, D, cut) => [legs(8, 168, 4, D - 2, 14, '#6a3f20'), B(2, 0, 174, D, 14, 30, cut(2, 43, 174, 57), cloth('#d8cbb6', GOLD), feastTop), S(34, 58, D * 0.52, 30, 45, cut(34, 18, 58, 33)), S(69, 107, D * 0.56, 30, 51, cut(69, 15, 107, 36)), S(118, 142, D * 0.52, 30, 43, cut(118, 20, 142, 33))].flat(),
        war_table: (o, D) => [legs(10, 126, 4, D - 2, 20, '#5a3420', 1), B(2, 0, 134, D, 20, 31, boards('#7a4a28'), boards('#6a3f20'), mapTop), flag(30, D * 0.4, '#3a5fa8'), flag(70, D * 0.62, '#3a5fa8'), flag(100, D * 0.36, '#a83a3a')].flat(),
        tea_table: (o, D, cut) => { const y = D - 17; return [S(6, 44, D - 2, 0, 18, cut(6, 24, 44, 41)), F(1, y - 20, 49, y + 20, 17, disc('#a8987c')), F(1, y - 20, 49, y + 20, 20, teaTop), S(16, 38, y + 2, 20, 35, cut(16, 3, 38, 18))]; },
        /* ---- assentos ---- */
        royal_chair: (o, D, cut) => {
            const c = o.v > 2 ? '#b85c86' : '#a3243a', W = '#7a4a28', seat = (y0, y1) => [legs(3, 27, y0, y1, 9, W), B(2, y0, 28, y1, 9, 16, chairFront(c), chairFront(c), plain(shade(c, 0.12), shade(c, -0.6)))].flat();
            return o.v === 2 ? seat(0, D - 2).concat([S(2, 28, D, 0, 40, cut(2, 6, 28, 46))]) : [S(3, 27, 1, 10, 41, cut(3, 0, 27, 31))].concat(seat(1, D));
        },
        royal_sofa: (o, D, cut) => { const c = pal(o, ['#a3243a', '#d87aa8', '#2b4c9b', '#3f8f62', '#6a3a7a']); return [S(5, 87, 2, 12, 46, cut(5, 0, 87, 34)), legs(9, 83, 4, D, 5, GOLDD), B(8, 3, 84, D, 5, 17, sofaFront(c), cloth(c), sofaTop(c)), S(14, 27, 10, 17, 30, cut(14, 19, 27, 32)), S(65, 78, 10, 17, 30, cut(65, 19, 78, 32)), B(2, 2, 12, D + 1, 3, 25, sofaArm(c), plain(shade(c, -0.1), shade(c, -0.6)), plain(GOLD, GOLDD)), B(80, 2, 90, D + 1, 3, 25, sofaArm(c), plain(shade(c, -0.1), shade(c, -0.6)), plain(GOLD, GOLDD))].flat(); },
        throne: (o, D, cut) => { const c = pal(o, ['#a3243a', '#2b4c9b', '#b85c86']); return [S(4, 60, 3, 14, 80, cut(4, -1, 60, 62)), B(11, 2, 53, D, 0, 20, cut(11, 70, 53, 91), plain(GOLDD), plain(shade(c, 0.1), shade(c, -0.6))), B(3, 3, 14, D + 1, 0, 34, cut(3, 57, 14, 91), plain(GOLDD), plain('#ffe08a', GOLDD)), B(50, 3, 61, D + 1, 0, 34, cut(50, 57, 61, 91), plain(GOLDD), plain('#ffe08a', GOLDD))]; },
        /* ---- camas ---- */
        grand_bed: (o, D) => canopy(122, D, pal(o, [['#e58ab4', '#fff0f6', '#b0508a'], ['#a3243a', '#fff4e0', '#5e101e'], ['#3a62b8', '#eef4ff', '#1c3570'], ['#3f8f62', '#f4fff0', '#1c5236']])),
        royal_bed: (o, D) => canopy(86, D, pal(o, [['#e58ab4', '#fff0f6', '#c45c8e'], ['#a3243a', '#fff4e0', '#6e1424'], ['#3a62b8', '#eef4ff', '#22407e']])),
        bunk_bed: (o, D) => {
            const c = pal(o, ['#3a5fa8', '#a3243a', '#5a7a4a']), W = '#8a5a30', post = (x, y) => B(x, y, x + 5, y + 5, 0, 62, planks(W), planks(W), plain('#b07a45')), bed = (z) => [B(4, 1, 54, D - 2, z, z + 5, boards('#7a4a28'), boards('#6a4022'), null), B(5, 2, 53, D - 3, z + 5, z + 11, cloth(c), cloth(c), quilt(c, shade(c, 0.45), 0.3)), S(11, 47, 9, z + 10, z + 20, pillow('#ffffff'))];
            return [post(1, 0), post(52, 0), ...bed(6), ...bed(40), post(1, D - 5), post(52, D - 5), B(4, D - 3, 54, D, 40, 47, boards('#8a5a30'), boards('#7a4a28'), boards('#a87040'))];
        },
        /* ---- deitados no chão ---- */
        royal_rug: (o, D, cut) => [F(0, 0, 170, 100, 0, cut(0, 0, 170, 100))],
        throne_dais: (o, D, cut) => [F(0, 0, 250, 124, 0, cut(0, 0, 250, 124))]
    };
    const FLOOR = { royal_rug: 1, throne_dais: 1 };
    function B(x0, y0, x1, y1, z0, z1, f, s, t) { return { b: [x0, y0, x1, y1, z0, z1], f, s, t }; }
    function S(x0, x1, y, z0, z1, f) { return { s: [x0, x1, y, z0, z1], f }; }
    function F(x0, y0, x1, y1, z, f) { return { p: [x0, y0, x1, y1, z], f }; }
    function Q(q, c) { return { q, c }; }
    function P3(d) { return { d }; }   // desenho livre em 3D: d(quad, lado), com quad([[x, y, z], ...], cor, contorno, largura) e lado = 1 (vê-se a direita), -1 (a esquerda) ou 0
    /* pernas: cada par é um desenho só, em pé e vazado no meio; só o que aparece debaixo do tampo */
    function legs(x0, x1, y0, y1, h, c, back) { const f = (g, w, H) => [0, w - 5].forEach((x) => { box(g, x, 0, 5, H, OUT); box(g, x + 1.5, 0, 2, H - 1.5, c); }); return (back ? [y0] : []).concat(y1 - 1).map((y) => S(x0, x1, y, 0, h, f)); }
    function flag(x, y, c) { return S(x - 2, x + 12, y, 31, 46, (g, w, h) => { box(g, 1, 0, 2, h, '#5a3a20'); g.fillStyle = OUT; g.beginPath(); g.moveTo(3, 0); g.lineTo(w, h * 0.27); g.lineTo(3, h * 0.55); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(3, 1.6); g.lineTo(w - 4, h * 0.27); g.lineTo(3, h * 0.46); g.fill(); }); }

    /* cama de dossel: cabeceira, colchão com a colcha caindo dos lados, travesseiros encostados, pé da cama e meio dossel só sobre a cabeceira (inteiro, taparia a cama) */
    function canopy(W, D, p) {
        const Z = 62, post = (x, y, h) => B(x, y, x + 5, y + 5, 0, h, plain(GOLD, '#6a4410'), plain(GOLDD, '#6a4410'), plain('#ffe08a', '#6a4410')), dep = D * 0.24, half = (W - 26) / 2;
        return [post(0, 0, Z), post(W - 5, 0, Z), S(5, W - 5, 2, 14, 58, headboard(p)),
            B(4, 3, W - 4, D - 4, 3, 9, boards('#8a5430'), boards('#7a4828'), null), B(5, 4, W - 5, D - 4, 8, 21, cloth(p[0], GOLD), cloth(shade(p[0], -0.06), GOLD), quilt(p[0], p[1], 0.3, 1)),
            S(12, 12 + half, 10, 20, 35, pillow('#ffffff')), S(W - 12 - half, W - 12, 10, 20, 35, pillow('#ffffff')), S(W * 0.27, W * 0.48, 16, 20, 31, pillow(shade(p[0], 0.1))), S(W * 0.52, W * 0.73, 16, 20, 31, pillow(shade(p[0], 0.1))),
            curtain(2, dep, Z, p), curtain(W - 2, dep, Z, p), B(-1, -1, W + 1, dep, Z, Z + 7, valance(p), valance(p), plain(p[2], shade(p[2], -0.5))), S(0, W, dep + 0.5, Z - 9, Z + 1, scallops(p)), S(W / 2 - 11, W / 2 + 11, dep, Z + 6, Z + 22, (g, w, h) => { crown(g, w / 2, h * 0.58, w / 15.5, OUT); crown(g, w / 2, h * 0.6, w / 19, GOLD); }),
            B(4, D - 5, W - 4, D, 0, 19, footboard, boards('#7a4828'), plain('#e8c04a', '#6a4410')), post(0, D - 5, 27), post(W - 5, D - 5, 27)];
    }
    function curtain(x, dep, z, p) { return { c: [x, 0, dep, 16, z], f: (g, w, h) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.3); g.quadraticCurveTo(w * 0.9, h * 0.62, w * 0.42, h * 0.72); g.lineTo(w * 0.6, h); g.lineTo(0, h); g.closePath(); g.fillStyle = shade(p[0], -0.08); g.fill(); g.save(); g.clip(); for (let i = 0; i < w; i += 8) box(g, i, 0, 3, h, shade(p[0], -0.28)); box(g, 0, h * 0.68, w * 0.5, 4, GOLD); g.restore(); } }; }
    const headboard = (p) => (g, w, h) => {
        const shape = (k) => { const x = k, y = k; g.beginPath(); g.moveTo(x, h); g.lineTo(x, h * 0.42 + y); g.quadraticCurveTo(w * 0.24, h * 0.36 + y, w * 0.32, h * 0.18 + y); g.quadraticCurveTo(w / 2, -h * 0.12 + y, w * 0.68, h * 0.18 + y); g.quadraticCurveTo(w * 0.76, h * 0.36 + y, w - x, h * 0.42 + y); g.lineTo(w - x, h); g.closePath(); };
        [[0, OUT], [2, GOLD], [7, GOLDD], [9, p[2]]].forEach((q) => { shape(q[0]); g.fillStyle = q[1]; g.fill(); }); g.save(); shape(9); g.clip(); for (let y = h * 0.2, r = 0; y < h; y += 12, r++) for (let x = r % 2 ? 8 : 16; x < w; x += 16) box(g, x, y, 2, 2, GOLD); g.restore(); crown(g, w / 2, h * 0.3, 1.7);
    };
    const pillow = (c) => (g, w, h) => { const r = (k, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(k, h * 0.22 + k * 0.4); g.quadraticCurveTo(k, k, h * 0.3 + k, k + 1); g.quadraticCurveTo(w / 2, k + 2.5, w - h * 0.3 - k, k + 1); g.quadraticCurveTo(w - k, k, w - k, h * 0.22 + k * 0.4); g.quadraticCurveTo(w - k - 2, h / 2, w - k, h * 0.78 - k * 0.4); g.quadraticCurveTo(w - k, h - k, w - h * 0.3 - k, h - k); g.lineTo(h * 0.3 + k, h - k); g.quadraticCurveTo(k, h - k, k, h * 0.78 - k * 0.4); g.quadraticCurveTo(k + 2, h / 2, k, h * 0.22 + k * 0.4); g.fill(); }; r(0, shade(c, -0.55)); r(2, c); box(g, h * 0.4, h - 5, w - h * 0.8, 2, shade(c, -0.14)); };
    /* colcha vista de cima, com a dobra do lençol no alto; k = onde ela começa */
    const quilt = (c, sheet, k, rich) => (g, w, h) => {
        box(g, 0, 0, w, h, '#fffaf0'); box(g, 0, h * k, w, h, c); box(g, 0, h * k, w, 10, sheet); box(g, 0, h * k + 10, w, 2, shade(c, -0.4)); box(g, 0, 0, w, h * 0.12, '#e4dccb');
        if (rich) { g.strokeStyle = shade(c, 0.14); g.lineWidth = 2; g.save(); g.beginPath(); g.rect(4, h * k + 14, w - 8, h); g.clip(); for (let x = -h; x < w + h; x += 22) { g.beginPath(); g.moveTo(x, h * k); g.lineTo(x + h, h * k + h); g.moveTo(x, h * k); g.lineTo(x - h, h * k + h); g.stroke(); } g.restore(); [[0.27, 0.66], [0.73, 0.66], [0.5, 0.82]].forEach((q) => crown(g, w * q[0], h * q[1], 1.3)); }
        else for (let y = h * k + 22; y < h - 4; y += 14) box(g, 3, y, w - 6, 2, shade(c, -0.12)); box(g, 0, 0, 2, h, shade(c, -0.3)); box(g, w - 2, 0, 2, h, shade(c, -0.3));
    };
    const valance = (p) => (g, w, h) => { box(g, 0, 0, w, h, p[2]); box(g, 0, h - 4, w, 3, GOLD); box(g, 0, 0, w, 2, shade(p[2], 0.25)); edge(g, w, h); };
    const scallops = (p) => (g, w, h) => { const n = Math.round(w / 17), s = w / n; for (let i = 0; i < n; i++) { g.fillStyle = OUT; g.beginPath(); g.arc((i + 0.5) * s, 0, s / 2, 0, Math.PI); g.fill(); g.fillStyle = i % 2 ? p[1] : p[0]; g.beginPath(); g.arc((i + 0.5) * s, 0, s / 2 - 1.6, 0, Math.PI); g.fill(); } };
    const footboard = (g, w, h) => { boards('#8a5430')(g, w, h); box(g, 6, 6, w - 12, h - 12, OUT); box(g, 8, 8, w - 16, h - 16, '#a86a3a'); crown(g, w / 2, h / 2 + 1, 1.1); };
    /* arca da guilda: lateral de tábuas com cantoneiras e tampa redonda de verdade (meio cilindro deitado), com três cintas de ouro e rebites */
    function arkSide(g, w, h) { planks('#2b4c9b')(g, w, h); [0, w - 6].forEach((x) => { box(g, x, 0, 6, h, OUT); box(g, x + 1.4, 0, 3.4, h, GOLD); }); box(g, 0, h - 5, w, 5, OUT); box(g, 0, h - 4, w, 2.6, GOLDD); box(g, w / 2 - 5, h * 0.36, 10, 2.4, OUT); box(g, w / 2 - 4, h * 0.36, 8, 1.4, '#ffe08a'); }
    function arkLid(D) {
        const N = 9, Z = 29, R = 21, cy = (D + 1) / 2, ry = (D + 1) / 2 + 0.8, at = (i) => { const a = Math.PI * i / N; return [cy + Math.cos(a) * ry, Z + Math.sin(a) * R]; };   // i = 0 na frente, N atrás
        const LIT = [-0.2, -0.04, 0.12, 0.27, 0.36, 0.22, 0.06, -0.1, -0.24];
        return (quad, side) => {
            const strip = (x0, x1, i, c, lift) => { const p = at(i), q = at(i + 1), k = lift || 0; quad([[x0, p[0], p[1] + k], [x1, p[0], p[1] + k], [x1, q[0], q[1] + k], [x0, q[0], q[1] + k]], c, c, 0.8); };
            const cap = (x) => { const L = []; for (let i = 0; i <= N; i++) { const p = at(i); L.push([x, p[0], p[1]]); } quad(L, '#1f3a80', OUT, 2.2); quad(L.map((p) => [x, cy + (p[1] - cy) * 0.78, Z + (p[2] - Z) * 0.78]), '#e8c04a', '#6a4410', 1); quad(L.map((p) => [x, cy + (p[1] - cy) * 0.62, Z + (p[2] - Z) * 0.62]), '#2b4c9b', '#6a4410', 1); };
            const edgeL = []; for (let i = 0; i <= N; i++) edgeL.push([0, at(i)[0], at(i)[1]]); for (let i = N; i >= 0; i--) edgeL.push([84, at(i)[0], at(i)[1]]); quad(edgeL, OUT, OUT, 4);
            for (let i = N - 1; i >= 0; i--) strip(0, 84, i, shade('#3358b4', LIT[i]));
            for (let i = N - 1; i > 0; i--) { const p = at(i); [[1, 9], [19, 37], [47, 65], [75, 83]].forEach((q) => quad([[q[0], p[0], p[1]], [q[1], p[0], p[1]]], null, 'rgba(12,22,60,.45)', 1.2)); }   // emendas das tábuas
            [[9, 19], [37, 47], [65, 75]].forEach((q) => { for (let i = N - 1; i >= 0; i--) { strip(q[0] - 1.3, q[1] + 1.3, i, OUT, 0.4); } for (let i = N - 1; i >= 0; i--) { strip(q[0], q[1], i, shade(GOLD, LIT[i] * 0.9), 0.9); strip(q[0] + 1, q[0] + 2.8, i, shade('#fff0b0', LIT[i] * 0.6), 1); } [1, 3, 5].forEach((i) => { const p = at(i), n = at(i + 1), y = (p[0] + n[0]) / 2, z = (p[1] + n[1]) / 2 + 1.2, x = (q[0] + q[1]) / 2; quad([[x - 1.7, y + 1, z - 1], [x + 1.7, y + 1, z - 1], [x + 1.7, y - 1, z + 1], [x - 1.7, y - 1, z + 1]], '#fff6d0', '#7a5414', 1); }); });
            quad([[4, at(3)[0], at(3)[1] + 0.6], [8, at(3)[0], at(3)[1] + 0.6]], null, 'rgba(220,235,255,.8)', 2); quad([[21, at(3)[0], at(3)[1] + 0.6], [33, at(3)[0], at(3)[1] + 0.6]], null, 'rgba(220,235,255,.8)', 2);
            const f = at(0)[0] + 0.8; quad([[-0.5, f, 26], [84.5, f, 26], [84.5, f, 32.5], [-0.5, f, 32.5]], GOLD, OUT, 2); quad([[1, f, 31], [83, f, 31]], null, '#fff0b0', 1.4); quad([[1, f, 27.4], [83, f, 27.4]], null, GOLDD, 1.6);   // friso de ouro onde a tampa encosta
            if (side) { const x = side > 0 ? 84 : 0; cap(x); quad([[x, 0, 26], [x, D + 1.6, 26], [x, D + 1.6, 32.5], [x, 0, 32.5]], GOLDD, OUT, 1.6); }
        };
    }
    function disc(c) { return (g, w, h) => oval(g, w / 2, h / 2, w / 2, h / 2, c, OUT); }
    function teaTop(g, w, h) { oval(g, w / 2, h / 2, w / 2, h / 2, '#f4ecdc', OUT); oval(g, w / 2, h / 2, w * 0.38, h * 0.38, '#ffffff', '#d8b0c4'); [[0.2, 0.42], [0.78, 0.4]].forEach((q) => { oval(g, w * q[0], h * q[1], 6, 5.4, '#e8e0f0', OUT); oval(g, w * q[0], h * q[1], 3, 2.6, '#a8642a'); }); oval(g, w * 0.44, h * 0.8, 8, 6, GOLD, OUT); [['#e58ab4', -4], ['#fff0b0', 0], ['#a8d8a0', 4]].forEach((q) => oval(g, w * 0.44 + q[1], h * 0.8, 2.2, 2.2, q[0])); }
    function basin(g, w, h) { plain('#ffffff')(g, w, h); oval(g, w / 2, h * 0.52, w * 0.32, h * 0.32, '#7ad0ee', '#8a90a8'); box(g, w / 2 - 2, 2, 4, h * 0.3, GOLD); box(g, w * 0.4, h * 0.44, w * 0.14, 2, '#d8f4ff'); }
    function jewels(g, w, h) { box(g, 0, 0, w, h, '#fff0f6'); ['#e8405a', '#ffd84a', '#4ab0e8', '#6ad88a'].forEach((c, i) => { box(g, w * (0.12 + i * 0.21), h * 0.3, 5, 5, OUT); box(g, w * (0.12 + i * 0.21) + 1, h * 0.3 + 1, 3, 3, c); }); edge(g, w, h, '#8a3a5a'); }
    function gold(g, w, h) { box(g, 0, 0, w, h, '#c88a1a'); for (let y = 3, r = 0; y < h; y += 6, r++) for (let x = r % 2 ? 2 : 6; x < w; x += 9) { oval(g, x + 2, y, 4.6, 3.6, (x + r) % 4 ? '#ffd84a' : '#e8a82a', '#7a4a10'); } [[0.3, 0.4, '#e8405a'], [0.68, 0.5, '#4ab0e8']].forEach((q) => { oval(g, w * q[0], h * q[1], 4.4, 4.4, q[2], OUT); }); edge(g, w, h, '#4a2a12'); }
    function deskTop(g, w, h) { boards('#9a5e34')(g, w, h); box(g, w * 0.3, h * 0.24, w * 0.34, h * 0.56, OUT); box(g, w * 0.3 + 2, h * 0.24 + 2, w * 0.34 - 4, h * 0.56 - 4, '#f8ecc8'); for (let i = 0; i < 4; i++) box(g, w * 0.3 + 6, h * 0.34 + i * 4.4, w * 0.34 - 14 - (i === 3 ? 10 : 0), 1.6, '#7a6a5a'); oval(g, w * 0.59, h * 0.7, 3, 3, '#c02a3a'); }
    function feastTop(g, w, h) {
        box(g, 0, 0, w, h, '#fff8ec'); box(g, 0, h * 0.36, w, h * 0.3, '#a3243a'); box(g, 0, h * 0.36 - 2, w, 2, GOLD); box(g, 0, h * 0.66, w, 2, GOLD); edge(g, w, h, '#6a5a48');
        for (let i = 0; i < 6; i++) { const x = w * (0.09 + i * 0.165); [0.17, 0.84].forEach((k) => { oval(g, x, h * k, 9, 6, '#dfe4ee', '#5a5f70'); oval(g, x, h * k, 5, 3.2, '#ffffff'); box(g, x + 12, h * k - 5, 2, 10, '#9aa0b0'); box(g, x + 16, h * k - 5, 4, 5, GOLD); }); }
        oval(g, w * 0.5, h * 0.54, 25, 9, '#e4e8f0', OUT); oval(g, w * 0.26, h * 0.52, 16, 7, GOLD, OUT); oval(g, w * 0.74, h * 0.52, 16, 7, '#b07a40', OUT);
    }
    function mapTop(g, w, h) {
        boards('#8a5430')(g, w, h); const x = w * 0.08, y = h * 0.12, W = w * 0.84, H = h * 0.76; box(g, x - 2, y - 2, W + 4, H + 4, OUT); box(g, x, y, W, H, '#f0dca8'); g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip();
        [[0.18, 0.4, 0.13, 0.22], [0.52, 0.62, 0.17, 0.24], [0.84, 0.32, 0.13, 0.2]].forEach((q) => oval(g, x + W * q[0], y + H * q[1], W * q[2], H * q[3], '#a8c078', '#6a8a4a')); g.strokeStyle = '#4a8ac0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + W * 0.34, y); g.quadraticCurveTo(x + W * 0.28, y + H * 0.5, x + W * 0.4, y + H); g.stroke();
        for (let i = 0; i < 14; i++) box(g, x + W * (0.18 + i * 0.047), y + H * (0.42 - Math.sin(i / 4.4) * 0.16), 4, 2, '#b03a3a'); g.restore(); [[0.66, 0.74], [0.7, 0.8], [0.14, 0.74]].forEach((q) => { oval(g, w * q[0], h * q[1], 3.4, 3.4, '#dfe6ee', OUT); });
    }
    function brick(c) { return (g, w, h) => { box(g, 0, 0, w, h, shade(c, -0.45)); for (let y = 1, r = 0; y < h; y += 10, r++) for (let x = -(r % 2) * 9; x < w; x += 18) { box(g, x + 1, y + 1, 16, 8, shade(c, ((r * 5 + x) % 3) * 0.05 - 0.04)); box(g, x + 1, y + 1, 16, 1, shade(c, 0.2)); } edge(g, w, h); }; }
    function chairFront(c) { return (g, w, h) => { box(g, 0, 0, w, h, shade(c, 0.04)); box(g, 0, h - 5, w, 5, '#8a5430'); edge(g, w, h); }; }
    function sofaFront(c) { return (g, w, h) => { box(g, 0, 0, w, h, shade(c, 0.06)); box(g, w / 2 - 1, 0, 2, h, shade(c, -0.4)); box(g, 0, h - 6, w, 6, GOLD); box(g, 0, h - 2, w, 2, GOLDD); edge(g, w, h, shade(c, -0.65)); }; }
    function sofaTop(c) { return (g, w, h) => { [0, w / 2].forEach((x) => { box(g, x, 0, w / 2, h, shade(c, 0.2)); box(g, x + 2, 2, w / 2 - 4, 3, shade(c, 0.36)); g.save(); g.translate(x, 0); edge(g, w / 2, h, shade(c, -0.45)); g.restore(); }); }; }
    function sofaArm(c) { return (g, w, h) => { box(g, 0, 0, w, h, shade(c, 0.04)); box(g, 3, 4, w - 6, h - 10, shade(c, -0.18)); edge(g, w, h, shade(c, -0.65)); }; }

    /* ---------- montagem ---------- */
    const built = new Map(), PER = { nightstand: 6, kitchen_stove: 6, fireplace: 6, great_forge: 8 };
    const has = (o) => !!o && o.type === 'decor' && Object.prototype.hasOwnProperty.call(M, o.kind) && !!Art.D[o.kind];
    function build(o) {
        const d = C.DECOR[o.kind], w = o.w || d.w, h = o.h || d.h, seed = o.kind === 'bookcase' ? (typeof o.id === 'number' ? Math.abs(o.id) % 5 : 1) : 0, id = o.kind + '|' + (o.v || 0) + '|' + Math.round(w) + 'x' + Math.round(h) + '|' + seed; let m = built.get(id); if (m && m.px === pxOn()) return m;
        const s = w / d.w, sy = h / d.h, f = d.foot || [0, 0, 1, 1], D = d.h * (f[3] - f[1]) * sy / s, art = { type: 'decor', kind: o.kind, v: o.v, id: seed + 1, w: d.w, h: d.h, x: 0, y: 0, active: true };
        const cut = (x0, y0, x1, y1, n) => { const fn = (t) => (g, W, H) => { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.scale(W / (x1 - x0), H / (y1 - y0)); g.translate(-x0, -y0); Art.D[o.kind](g, t, art); g.restore(); }; const r = fn(0); if (n) { r.n = n; r.at = fn; } return r; };
        const parts = M[o.kind](o, D, cut), jobs = [];
        /* cada desenho vira textura na medida do mundo; peça viva (chama) tem uma por quadro */
        const T = (key, w, h, fn) => { if (!fn) return null; const n = fn.n || 1, L = []; for (let i = 0; i < n; i++) jobs.push(() => { L[i] = tex('tf' + id + '|' + key + '|' + i, w * s, h * s, (g, a, b) => (n > 1 ? fn.at(i / n) : fn)(g, a, b)); }); return (k) => L[n > 1 ? k % n : 0]; };
        parts.forEach((p, i) => {
            if (p.b) { const b = p.b, W = b[2] - b[0], E = b[3] - b[1], H = b[5] - b[4]; p.F = T(i + 'F', W, H, p.f); p.S = T(i + 'S', E, H, p.s); p.T = T(i + 'T', W, E, p.t) || (() => null); }
            else if (p.s) p.F = T(i + 'F', p.s[1] - p.s[0], p.s[4] - p.s[3], p.f); else if (p.p) p.F = T(i + 'F', p.p[2] - p.p[0], p.p[3] - p.p[1], p.f); else if (p.c && !p.q) p.F = T(i + 'F', p.c[2] - p.c[1], p.c[4] - p.c[3], p.f);
        });
        m = { px: pxOn(), s, d, parts, jobs, D: D * s, tall: Math.max(...parts.map((p) => (p.b ? p.b[5] : p.s ? p.s[4] : p.d ? 50 : 0))) * s, n: PER[o.kind] || 1, foot: f, h }; built.set(id, m); return m;
    }
    /* termina as texturas dentro do tempo dado (ms); true = tudo pronto */
    function finish(m, ms) { const t = performance.now(); while (m.jobs.length) { m.jobs.shift()(); if (performance.now() - t > ms) break; } return !m.jobs.length; }
    const inUse = () => !!(root.Tilt && Tilt.on());
    function prep(o, ms) { return !inUse() || !has(o) || finish(build(o), ms === undefined ? 3 : ms); }

    let spent = 0, spentAt = -1;
    function ready(m) {   // peça nova já na tela: no máximo 4 ms por quadro, somando todas
        if (!m.jobs.length) return true; const f = Math.floor(performance.now() / 16); if (f !== spentAt) { spentAt = f; spent = 0; } if (spent > 4) return false; const t = performance.now(), ok = finish(m, 4 - spent); spent += performance.now() - t; return ok;
    }
    const base = (o) => o.y + (o.h || C.DECOR[o.kind].h);
    /* peça alta entre a câmera e o próprio jogador: fica translúcida, para ele nunca sumir */
    function hides(o, m, yb) { const px = renderPX || player.x, py = (renderPY || player.y) + 8; if (m.tall < 70 || py >= yb || px < o.x - 12 || px > o.x + o.w + 12) return false; return P(px, yb, m.tall).y < P(px, py, 0).y - 20; }

    /* fora da tela: nem começa a desenhar (as faixas de cada face custam mesmo quando ninguém as vê) */
    function offscreen(x0, x1, y0, y1, z) {
        const v = root.Tilt.S; let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
        for (const x of [x0 - 16, x1 + 16]) for (const y of [y0 - 8, y1 + 12]) for (const h of [0, z + 12]) { const p = P(x, y, h); l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); b = Math.max(b, p.y); }
        return r < 0 || l > v.LW || b < 0 || t > v.LH;
    }

    function draw(g, o, m, ghost) {
        const s = m.s, x = o.x, yb = base(o) - (m.foot[3] < 1 ? m.h * (1 - m.foot[3]) : 0), y = FLOOR[o.kind] ? o.y : yb - m.D, k = m.n > 1 ? Math.floor(performance.now() / 1000 * m.n + o.x) : 0; g.imageSmoothingEnabled = !pxOn() || TW.smooth(); tilted();
        if (offscreen(x, x + o.w, y, FLOOR[o.kind] ? o.y + m.h : yb, m.tall)) return;
        if (ghost) g.globalAlpha = 0.72; else if (!FLOOR[o.kind] && hides(o, m, yb)) g.globalAlpha = 0.5;
        if (!FLOOR[o.kind]) { const e = x + o.w / 2 < midX() ? 7 : -7; poly(g, [[x + 1, y], [x + o.w - 1, y], [x + o.w - 1 + Math.max(1, e), yb + 5], [x + 1 + Math.min(-1, e), yb + 5]], 'rgba(20,8,2,.28)'); }
        for (const p of m.parts) {
            if (p.b) { const b = p.b; block(g, [x + b[0] * s, y + b[1] * s, x + b[2] * s, y + b[3] * s, b[4] * s, b[5] * s], (q) => (q[0] === 'F' ? p.F(k) : q[0] === 'T' ? p.T(k) : p.S(k))); }
            else if (p.s) { const b = p.s; front(g, p.F(k), x + b[0] * s, x + b[1] * s, y + b[2] * s, b[3] * s, b[4] * s); }
            else if (p.p) { const b = p.p, r = m.h / (m.d.h * s); top(g, p.F(k), x + b[0] * s, x + b[2] * s, y + b[1] * s * (FLOOR[o.kind] ? r : 1), y + b[3] * s * (FLOOR[o.kind] ? r : 1), b[4] * s); }
            else if (p.d) { g.lineJoin = 'round'; p.d((pts, c, line, lw) => poly(g, pts.map((q) => [x + q[0] * s, y + q[1] * s, q[2] * s]), c, line, lw), x + o.w < midX() ? 1 : x > midX() ? -1 : 0); }
            else if (!p.q) { const b = p.c; HR.K.side(g, p.F(k), x + b[0] * s, y + b[1] * s, y + b[2] * s, b[3] * s, b[4] * s, false); }
            else poly(g, p.q.map((c) => [x + c[0] * s, y + c[1] * s, c[2] * s]), p.c, OUT, 1.6);
        }
    }
    /* entra na fila de profundidade de draw(); false = quem chamou desenha a peça como sempre */
    function queue(q, o, sortY, ghost) {
        if (!has(o) || o.active === false && !ghost) return false; const m = build(o); if (!ready(m)) return false;
        q.push({ type: 'w3', obj: o, sortY, fn: (g) => draw(g, o, m, ghost) }); return true;
    }
    root.TiltFurn = { queue, prep, has };
})(typeof window !== 'undefined' ? window : globalThis);
