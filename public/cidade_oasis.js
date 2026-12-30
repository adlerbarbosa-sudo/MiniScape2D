/* ============================================================
   MiniScape 2D - PLANTA DO OÁSIS DE LAHUR (ver cityplan.js)
   Tudo gira em volta da água: um anel de areia batida abraça o lago, as casas de quem manda olham para ele do lado norte e o bazar fica na beira sul.
   A oeste, por onde vem o deserto, o pátio das caravanas com tendas e fogueira. A leste, o caminho quebrado das ruínas.
   ============================================================ */
CityPlan.PLANS.oasis = { build(old, warn) {
    const O = Obra, W = 3000, H = 2500, { m, T } = O.start('oasis', old, W, H, { x: 1450, y: 1700 }, warn), b = T.b, S = 'stone', D = '#b99d63', L = '#cdb57a', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o); T.pathKind = D;
    const GW = 1240, GN = 1780, CX = 1450, CY = 1200;
    T.water(CX, CY, 450, 260);
    /* ---------- anel em volta do lago, estrada do deserto e estrada da caravana ---------- */
    const ring = (rx, ry, a0, a1) => { const P = []; for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16; P.push([CX + Math.cos(a) * rx, CY + 20 + Math.sin(a) * ry]); } return P; };
    way(ring(660, 430, 0, 6.2832), 104, D); way([[0, GW], [260, GW], [520, 1225], [800, 1215]], 108, S); way([[GN, 0], [1775, 260], [1740, 520], [1700, 800]], 104, S);
    O.ell(T, CX, 1720, 560, 185, S); T.plazas.push([890, 1535, 1120, 370]);
    way([[2090, 1230], [2330, 1220], [2560, 1160], [2700, 1150]], 72, D);                                                     // caminho das ruínas
    way([[930, 1760], [700, 1850], [560, 2060], [820, 2220], [1450, 2260], [2080, 2220], [2330, 2050], [2190, 1850], [1970, 1760]], 78, D);     // rua do Barro: arco por trás do bazar
    way([[960, 850], [800, 640], [980, 470], [1400, 420], [1750, 450]], 70, D); way([[1750, 470], [2150, 500], [2360, 700], [2300, 950], [2060, 1080]], 70, D);   // volta de cima
    way([[2330, 2050], [2560, 1900], [2610, 1620], [2480, 1400], [2300, 1240]], 70, D);
    /* ---------- norte: quem tem vista para o lago ---------- */
    lot('v', 1130, 740, { v: 1, npc: ['barkeep_npc', 'Taverneiro Khalil'] }); d('tavtable', 1440, 750); T.bank(980, 770, 130); lot('p', 1560, 740, { v: 1, name: 'Casa da Lua', npc: ['priest_npc', 'Sacerdotisa Amara'] }); lot('p', 1850, 860, { v: 2 }); d('jars', 1780, 760); lot('p', 700, 990, { v: 1, sign: 'pocao', path: [[800, 1040]] }); b.cauldron(918, 960, { force: true });
    /* ---------- sul: bazar na beira da água ---------- */
    T.stall(4, 1010, 1700, ['merchant_base', 'Mercadora Samira']); T.stall(1, 1200, 1730, ['mor_tamara', null]); T.stall(6, 1560, 1730, null); T.stall(4, 1750, 1700, null); T.bunting(1236, 1590, 221, 1); T.bunting(1450, 1590, 221, 1);
    d('well', 1420, 1800); d('noticeboard', 960, 1780); d('jars', 1380, 1700); d('jars', 1500, 1690); d('crates', 1910, 1740); d('bench', 1240, 1840); d('bench', 1600, 1840); d('planter', 1140, 1830); d('planter', 1740, 1830); d('lamp', 1360, 1850); d('lamp', 1530, 1850); d('lamp', 910, 1640); d('lamp', 1890, 1600);
    /* ---------- oeste: pátio das caravanas ---------- */
    O.ell(T, 430, 1500, 240, 130, L); [[262, 1420, 1], [440, 1390, 2], [620, 1440, 4], [262, 1690, 3]].forEach((p) => T.house('T', p[0], p[1], { v: p[2], pots: false })); d('campfire', 420, 1530); d('bench', 340, 1510); d('bench', 480, 1500); d('cart', 560, 1590); d('crates', 660, 1570); d('barrel', 380, 1620); d('flagpole', 380, 1160, { v: 1 }); d('crates', 520, 1160); d('cart', 610, 1150);
    /* ---------- leste: ruínas e oleiro ---------- */
    O.moveSet(T, old, 'c6_l_oasis_ruinas_a', 2690, 1090, 190, ['ruinarch', 'pillar']); b.decor('pillar', 2500, 1010, { tone: 'sand', force: true }); b.decor('pillar', 2570, 1240, { tone: 'sand', force: true }); d('bones', 2440, 1260); lot('f', 2270, 1130, { v: 3 }); d('crates', 2230, 1120);
    lot('p', 2250, 1560, { v: 0, name: 'Casa do Oleiro', path: [[2350, 1610], [2560, 1640]] }); d('jars', 2460, 1540); d('jars', 2470, 1590); T.npc('mor_oleiro', 2440, 1660);
    /* ---------- casas ---------- */
    lot('p', 880, 410, { v: 3, path: [[980, 450]] }); lot('c', 1130, 360, { v: 1, path: [[1220, 420]] }); lot('p', 1390, 350, { v: 4, path: [[1490, 410]] }); lot('p', 2010, 440, { v: 0, path: [[2110, 480]] }); lot('T', 2330, 520, { v: 4, path: [[2400, 580], [2320, 620]] }); lot('c', 2400, 850, { v: 2, path: [[2490, 900], [2330, 900]] }); lot('p', 540, 620, { v: 3, path: [[640, 680], [790, 670]] });
    lot('p', 640, 2150, { v: 2 }); lot('c', 880, 2170, { v: 4 }); lot('p', 1130, 2190, { v: 3 }); lot('T', 1390, 2180, { v: 3 }); lot('c', 1600, 2190, { v: 2 }); lot('p', 1850, 2170, { v: 0 }); lot('c', 2110, 2140, { v: 1 }); d('well', 1340, 2190); d('clothesline', 1190, 2020); lot('p', 2640, 1850, { v: 1, path: [[2740, 1900], [2600, 1900]] }); lot('p', 330, 2060, { v: 4, path: [[430, 2110], [590, 2110]] });
    /* ---------- gente ---------- */
    T.npc('fisher_npc', 1840, 1420, 'Pescador Hamid', null, 0); T.npc('guide_npc', 1460, 1660, 'Guia Nômade'); T.npc('guard_npc', 1980, 1640, 'Guarda do Oásis'); T.npc('mor_vigia', 290, 1150, 'Vigia do Portão do Deserto', null, 0); T.npc('mor_vigia', 1880, 200, 'Vigia da Rota da Caravana', null, 0);
    T.npc('mor_nomade', 830, 1500, null, [[1040, 1600], [830, 1440], [790, 1220], [830, 1440], [1040, 1600]]); T.npc('mor_viajante', 300, 1240, null, [[700, 1220], [790, 1240], [700, 1220]]); T.npc('mor_dama', 820, 2220, 'Dona Soraya', [[1450, 2260], [2080, 2220], [1450, 2260]]);
    O.gate(T, 'w', GW, 170, 'Torre do Deserto', 80, { v: 0 }); O.gate(T, 'n', GN, 240, 'Torre da Caravana', 80);
    /* ---------- água, palmeiras e deserto ---------- */
    [[1290, 1090], [1560, 1150], [1420, 1270], [1650, 1260], [1220, 1230]].forEach((p) => b.fish(p[0], p[1], { force: true })); [[1330, 1180], [1540, 1290], [1470, 1060]].forEach((p) => b.decor('lily', p[0], p[1], { force: true, onWater: true })); [[1010, 1240], [1140, 1390], [1800, 1330], [1680, 1010]].forEach((p) => b.decor('reeds', p[0], p[1], { force: true, onWater: true }));
    const palm = (x, y) => b.decor('palm', x - 36, y - 100, { pad: 2, onPath: false }), rnd = b.rnd; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rnd() * 0.14, k = 1.06 + rnd() * 0.14; palm(CX + Math.cos(a) * 480 * k, CY + 40 + Math.sin(a) * 300 * k); }
    [[260, 960], [330, 1010], [620, 820], [2120, 980], [2160, 1040], [2080, 1520], [780, 1560], [1200, 560], [1600, 560], [2000, 600], [1040, 1990], [1500, 2030], [1760, 2000], [2280, 1960], [470, 1900], [700, 2380], [1300, 2400], [2000, 2390], [2660, 1500], [1000, 560]].forEach((p) => palm(p[0], p[1]));
    T.ways.filter((w) => w.w > 72).forEach((w) => O.lamps(T, w, w.w > 100 ? 330 : 360, w.w / 2 + 20, [200, 200, W - 200, H - 150]));
    b.decors('cactus', 26, [60, 100, 760, 1000], { pad: 26 }); b.decors('cactus', 26, [2350, 100, W - 60, H - 60], { pad: 26 }); b.decors('cactus', 12, [60, 2280, W - 60, H - 40], { pad: 26 }); b.decors('boulder', 9, [60, 100, 700, 900], { tone: 'sand', pad: 14 }); b.decors('boulder', 9, [2500, 100, W - 60, H - 60], { tone: 'sand', pad: 14 }); b.decors('boulder', 6, [60, 1760, 520, H - 60], { tone: 'sand', pad: 14 }); d('bones', 260, 520); d('bones', 2760, 2160);
    [[140, 260], [2840, 560], [200, 2300], [2800, 2320]].forEach((p) => b.decor('deadtree', p[0], p[1], { pad: 8 })); b.decors('flowers', 16, [900, 780, 2000, 1640]); b.decors('bush', 12, [600, 600, 2300, 2300], { pad: 10 });
    return O.finish(T, old, m, { deserto: GW, rota_caravana: GN });
} };
