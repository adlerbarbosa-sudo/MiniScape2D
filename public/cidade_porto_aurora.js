/* ============================================================
   MiniScape 2D - PLANTA DO ESTALEIRO DE PORTO DE MARÉS (ver cityplan.js)
   A cidade inteira olha para a doca: um braço de mar entra pelo oeste até o meio do mapa, com cais de pedra em volta e os galpões de frente para a água.
   A praça fica logo acima, na estrada que desce do Porto. O píer comprido do noroeste leva ao navio. O povo mora ao sul e a leste, longe do martelo.
   ============================================================ */
CityPlan.PLANS.porto_aurora = { build(old, warn) {
    const O = Obra, W = 3000, H = 2500, { m, T } = O.start('porto_aurora', old, W, H, { x: 1560, y: 720 }, warn), b = T.b, S = 'stone', D = '#b99d63', P = '#7a5a3a', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o); T.pathKind = D;
    const GN = 1560, GW = 700, X = 2060, DY0 = 1150, DY1 = 1520;
    const cx = (y) => y > 610 && y < 800 ? 884 : 900 + (y < 420 ? (420 - y) * 0.6 : 0) - (y > 1700 ? (y - 1700) * 0.45 : 0) + O.wave(y, 1, 12);
    O.sea(T, (x, y) => x < cx(y) || (x < X && y > DY0 && y < DY1), [0, 0, X + 40, H]);
    /* ---------- cais em volta da doca, estrada do Porto e praça ---------- */
    O.cells(T, S, (x, y) => x > 890 && x < X + 130 && y > DY0 - 100 && y < DY1 + 110 && !(x < X && y > DY0 && y < DY1), [880, 1000, 2240, 1700]); O.cells(T, S, (x, y) => x > cx(y) + 4 && x < cx(y) + 110 && y > 600 && y < DY0, [860, 600, 1100, 1160]);
    way([[GN, 0], [1560, 640]], 108, S); O.ell(T, 1560, 690, 480, 170, S); way([[1100, 700], [960, GW]], 100, S); way([[1980, 700], [2150, 800], [2170, 1100]], 104, S); way([[1560, 800], [1560, 1090]], 96, S);
    way([[2180, 1590], [2150, 1780], [1700, 1850], [1200, 1840], [1010, 1700], [1000, 1600]], 78, D); way([[2150, 1790], [2160, 2100], [1800, 2220], [1300, 2210], [1080, 2060], [1060, 1800]], 74, D); way([[2180, 1330], [2480, 1350], [2700, 1180], [2690, 860], [2500, 660], [2230, 600], [1980, 680]], 78, D); way([[2480, 1360], [2640, 1600], [2580, 1880], [2170, 1960]], 74, D);
    way([[1050, 1740], [960, 1742]], 70, D); const pier = (x, y, w, h) => b.paint(P, x, y, w, h, true); pier(0, GW - 50, 890, 100); pier(440, GW + 40, 84, 260); pier(560, 1700, 400, 84);
    /* ---------- praça ---------- */
    lot('i', 1085, 560, { v: 1 }); lot('v', 1650, 560, { v: 1, npc: ['mor_bento', 'Taverneiro Bento'] }); T.bank(1955, 560, 130); d('tavtable', 1640, 620); d('well', 1500, 690) ; d('noticeboard', 1330, 650); T.stall(2, 1170, 790, ['mor_peixe', 'Peixeiro Dito']); T.stall(1, 1350, 820, ['mor_rede', 'Rendeira Jacinta']); T.stall(3, 1640, 820, ['mor_queijo', 'Queijeira Olga']); T.stall(4, 1820, 790, null); d('bench', 1400, 640); d('bench', 1700, 690); d('planter', 1180, 640); d('planter', 1900, 640); d('flagpole', 1080, 640, { v: 1 });
    /* ---------- galpões de frente para a doca ---------- */
    lot('b', 1070, 1050, { name: 'Galpão das Velas' }); lot('b', 1650, 1050, { name: 'Galpão dos Cascos' }); d('crates', 1360, 1030); d('woodpile', 1930, 1040); d('woodpile', 1940, 1010); d('woodpile', 1000, 1040); d('barrel', 1440, 1040); d('barrel', 1470, 1050);
    lot('f', 2290, 1230, { v: 2 }); d('crates', 2240, 1240); d('cart', 2100, 1120); d('woodpile', 2110, 1420); d('woodpile', 2120, 1390); d('crates', 1980, 1600); d('netrack', 1300, 1610); d('netrack', 1500, 1610); d('crates', 1120, 1600); d('barrel', 1750, 1600); d('sign', 2110, 1560).name = 'Doca do Estaleiro';
    [[1700, 1180], [1340, 1210], [1780, 1360], [1420, 1400], [1080, 1290], [640, 1050], [300, 860], [560, 540], [240, 1300], [480, 1580], [600, 2010], [300, 2200]].forEach((p) => b.decor('boat', p[0], p[1], { onWater: true, onPath: true, force: true })); [[700, 880], [780, 1440], [420, 500], [760, 1850], [1180, 1430]].forEach((p) => b.fish(p[0], p[1], { force: true }));
    /* ---------- casas ---------- */
    lot('t', 2105, 520, { v: 1, sign: 'espada', path: [[2205, 570], [2230, 600]] }); lot('p', 2350, 540, { v: 3 }); lot('h', 2570, 580, { v: 1, path: [[2630, 630], [2590, 720]] }); lot('t', 2420, 960, { v: 0, path: [[2520, 1020], [2680, 1030]] }); lot('c', 2760, 1000, { v: 2, path: [[2850, 1050], [2710, 1060]] }); lot('h', 2740, 1370, { v: 4, path: [[2800, 1420], [2560, 1430]] });
    lot('c', 2270, 1740, { v: 3, path: [[2360, 1790], [2600, 1800]] }); lot('p', 2660, 1780, { v: 0, path: [[2760, 1830], [2610, 1840]] }); lot('c', 1150, 1780, { v: 1 }); lot('p', 1380, 1790, { v: 3 }); lot('t', 1620, 1790, { v: 2, sign: 'cama' }); lot('h', 1880, 1760, { v: 2 });
    lot('p', 1160, 2140, { v: 1 }); lot('t', 1390, 2150, { v: 4 }); lot('c', 1630, 2160, { v: 2 }); lot('h', 1850, 2140, { v: 3 }); lot('c', 2250, 2110, { v: 0, path: [[2340, 2160], [2180, 2120]] }); d('veggies', 1450, 1940); d('veggies', 1550, 1940); d('scarecrow', 1660, 1950); d('clothesline', 1870, 1960); d('well', 1290, 1950);
    /* ---------- gente ---------- */
    T.npc('capita_marlene', 1010, 820, 'Capitã Marlene', null, 0); T.npc('estivador_porto', 1500, 1090, 'Estivador Bruno', null, 0); T.npc('mor_maru', 960, 900, 'Marujo Caetano', [[960, 1090], [960, 1000]]); T.npc('mor_vigia', 1560, 900, 'Vigia da Rua', [[1560, 1080], [1560, 900]]); T.npc('mor_clara', 1700, 1850, 'Clara', [[2150, 1780], [2160, 2100], [2150, 1780]]); T.npc('guard_npc', 1680, 200, 'Guarda do Estaleiro', null, 0);
    O.gate(T, 'n', GN, 210, 'Torre do Estaleiro', 82);
    T.ways.filter((w) => w.w > 90).forEach((w) => O.lamps(T, w, 320, w.w / 2 + 22, [900, 260, W - 140, H - 140])); [[960, 1620], [1260, 1100], [1560, 1640], [1860, 1100], [2040, 1640], [2180, 1240], [1000, 740], [1400, 1090]].forEach((p) => d('lamp', p[0], p[1]));
    [[1080, 300, 60, 0], [1250, 170, 90, 3], [1950, 230, 120, 4], [2350, 260, 140, 5], [2780, 350, 120, 5], [2860, 760, 70, 2], [2840, 1550, 80, 3], [2780, 2150, 130, 5], [2500, 2350, 130, 4], [2000, 2360, 130, 4], [1450, 2360, 140, 4], [1020, 2360, 110, 3], [2430, 1560, 60, 1], [2020, 1990, 40, 1], [2500, 1180, 50, 0]].forEach((q) => q[3] && O.grove(T, ...q));
    b.decors('boulder', 8, [900, 100, W - 60, H - 60], { pad: 14 }); b.decors('flowers', 26, [900, 200, W - 100, H - 80]); b.decors('bush', 16, [900, 100, W - 80, H - 60], { pad: 10 }); [[200, 1700], [500, 2300], [150, 300], [350, 1100]].forEach((p) => b.decor('lily', p[0], p[1], { force: true, onWater: true }));
    return O.finish(T, old, m, { porto_mares: GN, navio_sombrio: GW });
} };
