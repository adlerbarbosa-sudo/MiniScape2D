/* ============================================================
   MiniScape 2D - PLANTA DA ALDEIA DE YARA (ver cityplan.js)
   Aldeia redonda: as malocas em roda, viradas para o terreiro, com a fogueira no meio. Nada de pedra nem de rua reta, só trilha de terra na mata.
   A trilha da selva chega pelo leste. Para oeste desce o caminho do rio, com pesca e canoas. As roças ficam no norte, numa clareira.
   ============================================================ */
CityPlan.PLANS.aldeia_yara = { build(old, warn) {
    const O = Obra, W = 2900, H = 2500, { m, T } = O.start('aldeia_yara', old, W, H, { x: 1500, y: 1330 }, warn), b = T.b, D = 'dirt', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o); T.pathKind = D;
    const GE = 1180, CX = 1480, CY = 1250;
    /* ---------- rio que vem da mata e faz um poço na frente da aldeia ---------- */
    O.sea(T, (x, y) => { const c = 330 + Math.sin(y / 330) * 130, w = 62 + O.wave(y, 1, 12), e = ((x - 420) / 270) ** 2 + ((y - 1530) / 210) ** 2; return Math.abs(x - c) < w || e < 1 + O.wave(x + y, 0, 0.05); }, [0, 0, 900, H]);
    /* ---------- terreiro, roda das malocas e trilhas ---------- */
    O.cells(T, D, (x, y) => ((x - CX) / 400) ** 2 + ((y - CY) / 250) ** 2 < 1 + Math.sin(Math.atan2(y - CY, x - CX) * 5) * 0.05, [900, 800, 2060, 1700]);
    const ring = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.2832; ring.push([CX + Math.cos(a) * 690 + Math.sin(a * 3) * 22, CY + 10 + Math.sin(a) * 505]); } way(ring, 66, D);
    way([[W, GE], [2640, 1160], [2380, 1230], [2130, 1270], [1840, 1260]], 88, D); way([[1090, 1290], [900, 1360], [760, 1480], [690, 1540]], 74, D); way([[1480, 1010], [1500, 860], [1460, 745]], 66, D); way([[1420, 1490], [1400, 1620], [1450, 1760]], 66, D);
    way([[1460, 745], [1420, 560], [1260, 430], [1100, 380]], 60, D); way([[2010, 1000], [2210, 830], [2330, 620], [2280, 420]], 60, D); way([[930, 1560], [820, 1760], [860, 1960], [1060, 2100]], 60, D); way([[1960, 1600], [2140, 1760], [2230, 1960], [2160, 2110]], 60, D);
    /* ---------- fogueira e cozinha da aldeia ---------- */
    b.fire(1463, 1230, { force: true }); [[1360, 1200], [1530, 1200], [1360, 1310], [1530, 1310]].forEach((p) => d('bench', p[0], p[1])); d('totem', 1390, 1110); d('totem', 1560, 1110); d('brazier', 1210, 1320); d('brazier', 1720, 1320); T.stall(4, 1560, 1470, ['npc_tiberio', 'Mercador Tibério']); T.bank(1190, 1110, 130); d('jars', 1240, 1440); d('tavtable', 1130, 1200);
    /* ---------- roda: malocas compridas ao norte, cabanas dos lados e ao sul ---------- */
    lot('l', 1330, 730 - 20, { v: 2, name: 'Maloca da Anciã', npc: ['npc_jacira', 'Anciã Jacira'] }); lot('l', 960, 800, { v: 1, path: [[1090, 850]] }); lot('l', 1740, 790, { v: 3, path: [[1880, 850]] }); lot('h', 700, 1010, { v: 2, sign: 'pocao', npc: ['npc_moema', 'Curandeira Moema'], path: [[770, 1060], [840, 1080]] }); b.cauldron(900, 990, { force: true }); lot('h', 2150, 1030, { v: 1, path: [[2210, 1080], [2110, 1110]] }); b.furnace(2330, 960, { force: true });
    lot('h', 640, 1300, { v: 1, path: [[710, 1350], [800, 1350]] }); lot('l', 2200, 1470, { v: 0, path: [[2330, 1520], [2120, 1500]] }); lot('h', 920, 1590 + 70, { v: 3, path: [[985, 1700]] }); lot('l', 1140, 1700, { v: 4 }); lot('h', 1530, 1710, { v: 2 }); lot('h', 1730, 1650, { v: 1 });
    [[900, 780], [1660, 760], [2120, 1000], [1120, 1690]].forEach((p) => d('jars', p[0], p[1]));
    /* ---------- casas na mata ---------- */
    lot('l', 960, 340, { v: 3 }); lot('h', 1290, 350, { v: 0, path: [[1350, 400]] }); lot('h', 2220, 380, { v: 3 }); lot('l', 2380, 560, { v: 4, path: [[2500, 610], [2350, 620]] }); lot('l', 900, 2060, { v: 1 }); lot('h', 640, 1900, { v: 2, path: [[710, 1950], [840, 1920]] }); lot('h', 1230, 2090, { v: 0, path: [[1290, 2130], [1080, 2110]] }); lot('l', 2060, 2070, { v: 0 }); lot('h', 2330, 1900, { v: 2, path: [[2390, 1950], [2240, 1970]] }); lot('h', 1800, 2080, { v: 3, path: [[1870, 2130], [2130, 2120]] });
    /* ---------- roças ---------- */
    way([[1460, 640], [1600, 560], [1800, 520]], 54, D); T.plots(1700, 400, 4, 4); d('veggies', 1980, 440); d('veggies', 2070, 440); d('scarecrow', 1620, 460); d('well', 1560, 480);
    /* ---------- rio ---------- */
    [[500, 1480], [380, 1600], [580, 1590], [420, 1400]].forEach((p) => b.fish(p[0], p[1], { force: true })); [[270, 1500], [470, 1690]].forEach((p) => b.decor('boat', p[0], p[1] - 20, { onWater: true, onPath: true, force: true })); d('netrack', 720, 1620); d('netrack', 660, 1440 + 20); T.npc('npc_iara', 720, 1500, 'Pescadora Iara'); [[320, 1450], [600, 1500], [430, 1560], [380, 700], [260, 1050], [420, 2200], [230, 2000]].forEach((p) => b.decor('lily', p[0], p[1], { force: true, onWater: true })); [[180, 1560], [560, 1710], [330, 1330], [460, 500], [400, 900], [260, 2100]].forEach((p) => b.decor('reeds', p[0], p[1], { force: true, onWater: true }));
    /* ---------- gente ---------- */
    T.npc('npc_ubirata', 2700, 1090, 'Caçador Ubiratã', null, 0); T.npc('mor_artesa', 1210, 1470, 'Artesã Potira'); T.npc('mor_curumim', 1300, 1250, 'Curumim Raoni', [[1310, 1390], [1480, 1400], [1650, 1390], [1480, 1400], [1310, 1390], [1300, 1250]]); T.npc('mor_tonho', 1000, 1550, 'Seu Tonho', [[1090, 1300], [1000, 1550]]); T.npc('mor_pastora', 1460, 900, 'Menina Jaci', [[1480, 1080], [1460, 780], [1480, 1080]]);
    /* ---------- luz e mata fechada em volta ---------- */
    T.ways.filter((w) => w.w > 72).forEach((w) => O.lamps(T, w, 340, w.w / 2 + 22, [700, 300, W - 60, H - 200])); [[1100, 1010], [1860, 1020], [1050, 1500], [1900, 1480], [1480, 960]].forEach((p) => d('lamp', p[0], p[1]));
    const tk = (...a) => () => a[Math.floor(b.rnd() * a.length)]; const wild = tk('palm', null, null, 'oak');
    [[120, 250, 110, 7], [110, 650, 90, 6], [100, 1080, 80, 5], [90, 1900, 80, 5], [110, 2300, 100, 7], [620, 250, 170, 10], [620, 640, 130, 7], [640, 2250, 170, 10], [1050, 2330, 140, 7], [1500, 2310, 170, 10], [1950, 2330, 160, 9], [2400, 2250, 190, 12], [2720, 1900, 140, 10], [2640, 1480, 130, 7], [2700, 830, 130, 8], [2720, 420, 140, 9], [2520, 230, 140, 7], [1950, 230, 130, 6], [1500, 200, 120, 5], [2060, 620, 80, 3], [1120, 560, 80, 3], [1620, 1950, 90, 4], [1450, 2010, 60, 2], [2500, 1740, 80, 3]].forEach((q) => O.grove(T, ...q, null, wild)); [[560, 1250], [520, 1800], [250, 800], [470, 250]].forEach((p) => O.grove(T, p[0], p[1], 50, 1, null, 'willow'));
    b.decors('flowers', 34, [500, 200, W - 100, H - 100]); b.decors('bush', 26, [500, 200, W - 100, H - 100], { pad: 8 }); b.decors('mushrooms', 14, [500, 200, W - 100, H - 100], { pad: 6 });
    return O.finish(T, old, m, { selva_jade: GE }, D);
} };
