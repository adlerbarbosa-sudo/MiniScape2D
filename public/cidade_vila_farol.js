/* ============================================================
   MiniScape 2D - PLANTA DA VILA DO FAROL (ver cityplan.js)
   Vila de beira de mar: a Rua do Cais acompanha a costa inteira e termina no farol, na ponta de pedra.
   As casas sobem o morro em arcos, todas viradas para a água, com jardim de flores entre elas.
   ============================================================ */
CityPlan.PLANS.vila_farol = { build(old, warn) {
    const O = Obra, W = 3000, H = 2700, { m, T } = O.start('vila_farol', old, W, H, { x: 1060, y: 1440 }, warn), b = T.b, S = 'stone', D = '#b99d63', L = '#cdb57a', P = '#7a5a3a', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o); T.pathKind = D;
    const GE = 1250, GS = 1400;
    /* ---------- costa: ponta de pedra ao norte, enseada no meio, praia ao sul ---------- */
    const C = [[0, 900], [140, 620], [260, 330], [420, 190], [600, 180], [740, 330], [860, 560], [1020, 730], [1250, 850], [1500, 880], [1750, 830], [2000, 780], [2300, 800], [2700, 830]], cx = (y) => { for (let i = 1; i < C.length; i++) if (y <= C[i][0]) { const a = C[i - 1], q = C[i], t = (y - a[0]) / (q[0] - a[0]), k = t * t * (3 - 2 * t); return a[1] + (q[1] - a[1]) * k; } return 830; };
    O.cells(T, L, (x, y) => x > cx(y) - 30 && x < cx(y) + (y > 1740 ? Math.min(1, (y - 1740) / 260) : 1) * 74 + O.wave(y, 2, 14) && (y > 1750 || y < 780), [0, 0, 1200, H]); O.sea(T, (x, y) => x < cx(y) + O.wave(y, 1, 8), [0, 0, 1100, H]);
    /* ---------- rua do Cais, estrada das Falésias e estrada da Baía ---------- */
    way([[GS, H], [1400, 2440], [1340, 2200], [1120, 2010], [990, 1800], [975, 1500], [950, 1260], [840, 1040], [680, 860], [500, 740], [420, 600]], 100, S);
    way([[1010, 1440], [1500, 1400], [2000, 1330], [2500, 1260], [W, GE]], 108, S); O.ell(T, 1440, 1440, 380, 190, S); O.ell(T, 420, 560, 150, 90, S);
    way([[1440, 1280], [1400, 1100], [1230, 960], [1000, 860], [760, 800]], 74, D);                                      // subida das Flores
    way([[1400, 1080], [1700, 1010], [2050, 1010], [2350, 1080], [2440, 1240]], 74, D); way([[1230, 950], [1300, 700], [1620, 620], [2050, 640], [2350, 760], [2380, 1060]], 74, D);
    way([[1560, 1600], [1700, 1760], [2050, 1780], [2350, 1660], [2430, 1300]], 74, D); way([[1700, 1770], [1660, 2030], [1720, 2230], [2050, 2270], [2340, 2130], [2360, 1680]], 74, D); way([[1390, 2280], [1560, 2260], [1720, 2230]], 74, D);
    const pier = (y, x0, x1, w) => b.paint(P, x0, y - w / 2, x1 - x0, w, true); pier(1330, 440, 890, 80); b.paint(P, 440, 1200, 80, 170, true); pier(1640, 520, 900, 80);
    /* ---------- farol na ponta ---------- */
    lot('g', 350, 530, { v: 1, name: 'Farol', npc: ['npc_marina', 'Faroleira Marina'] }); d('bench', 500, 560); d('flagpole', 540, 520, { v: 1 }); d('barrel', 330, 560); d('brazier', 300, 620); d('brazier', 540, 640); lot('c', 620, 560, { v: 1, path: [[710, 640], [600, 770]] });
    /* ---------- praça da vila ---------- */
    lot('v', 1130, 1320, { v: 2, npc: ['npc_nuno', 'Taverneiro Nuno'] }); d('tavtable', 1120, 1400); T.bank(1520, 1290, 130); lot('t', 1690, 1310, { v: 1, sign: 'cama' }); T.stall(2, 1170, 1560, ['npc_italo', 'Mercador Ítalo']); T.stall(5, 1380, 1590, ['mor_nina', null]); T.stall(1, 1590, 1550, null); d('fountain', 1410, 1430) || d('well', 1420, 1430); d('noticeboard', 1700, 1430); d('bench', 1320, 1440); d('bench', 1560, 1430); d('planter', 1100, 1500); d('planter', 1770, 1490); T.npc('npc_lucia', 1040, 1360, 'Capitã Lúcia Brisamar');
    /* ---------- cais ---------- */
    lot('c', 1070, 1800, { v: 0, sign: 'peixe', path: [[1160, 1860], [1020, 1850]] }); d('netrack', 1080, 1640); b.fire(1100, 2290, { force: true }); d('netrack', 930, 2060); d('crates', 1050, 1560); d('barrel', 1040, 1240); d('crates', 960, 1130); lot('h', 1090, 1080, { v: 2, sign: 'pocao', path: [[1160, 1130], [930, 1160]] }); b.cauldron(1270, 1070, { force: true }); lot('f', 1400, 1990, { v: 0, path: [[1590, 2040], [1660, 2040]] }); T.npc('npc_joaquim', 850, 1330, 'Pescador Joaquim', null, 0);
    /* ---------- morro das flores ---------- */
    lot('c', 860, 770, { v: 2, path: [[950, 840]] }); lot('c', 1020, 580, { v: 3, sign: 'flor', path: [[1110, 640], [1280, 740]] }); lot('h', 1360, 560, { v: 2, path: [[1420, 620], [1450, 660]] }); lot('c', 1580, 550, { v: 2 }); lot('c', 1820, 560, { v: 1 }); lot('c', 2060, 580, { v: 3 }); lot('h', 2340, 660, { v: 0, path: [[2400, 710], [2340, 760]] }); lot('p', 2500, 930, { v: 0, path: [[2600, 980], [2400, 960]] });
    lot('c', 1540, 950, { v: 3 }); lot('p', 1780, 940, { v: 3 }); lot('c', 2030, 940, { v: 0 }); lot('c', 1980, 1260, { v: 1, path: [[2070, 1320]] }); lot('h', 2260, 1230, { v: 3, path: [[2320, 1280]] }); [[1480, 790], [1700, 790], [1920, 790], [2140, 790]].forEach((p) => d('flowerbed', p[0], p[1])); [[1540, 1130], [1760, 1130], [1980, 1110]].forEach((p) => d('flowerbed', p[0], p[1]));
    /* ---------- lado sul ---------- */
    lot('c', 1790, 1710, { v: 3 }); lot('p', 2040, 1720, { v: 4 }); lot('c', 2480, 1560, { v: 4, path: [[2570, 1610], [2410, 1610]] }); lot('p', 2480, 1960, { v: 3, path: [[2580, 2010], [2380, 1980]] }); lot('h', 1790, 2170, { v: 1 }); lot('c', 1990, 2200, { v: 2 }); lot('h', 2220, 2100, { v: 3, path: [[2280, 2150]] }); d('veggies', 1840, 1950); d('veggies', 1940, 1950); d('scarecrow', 2040, 1960); d('well', 2160, 1920); d('clothesline', 1880, 1900 - 20); lot('h', 1050, 2380, { v: 4, path: [[1110, 2430], [1370, 2400]] }); d('netrack', 960, 2320); lot('c', 1610, 2470, { v: 0, path: [[1700, 2520], [1430, 2490]] });
    /* ---------- portões, gente e água ---------- */
    O.gate(T, 'e', GE, 2780, 'Torre do Portão', 84, { guard: ['mor_vigia', 'Vigia das Falésias'] }); O.gate(T, 's', GS, 2610, 'Torre da Baía', 80);
    T.npc('mor_maru', 1000, 1700, 'Marujo Caetano', [[1080, 1960], [1000, 1700], [960, 1300], [1000, 1700]]); T.npc('mor_dama', 1700, 1010, 'Dona Eulália', [[2050, 1010], [2380, 1080], [2050, 1010]]); T.npc('mor_clara', 1700, 1770, 'Clara', [[1660, 2030], [1720, 2230], [1660, 2030]]);
    [[640, 1470], [700, 1200], [560, 1790], [380, 1030]].forEach((p) => b.fish(p[0], p[1], { force: true })); [[650, 1220], [620, 1740], [330, 1500], [180, 1190], [420, 1960], [600, 2200], [160, 820]].forEach((p) => b.decor('boat', p[0], p[1] - 20, { onWater: true, onPath: true, force: true })); [[250, 1700], [400, 2300], [150, 2100], [600, 1000]].forEach((p) => b.decor('lily', p[0], p[1], { force: true, onWater: true }));
    b.decors('boulder', 9, [200, 360, 760, 760], { pad: 8 }); [[900, 1900], [880, 2060], [900, 2280], [880, 2480], [960, 2600], [560, 420], [700, 330]].forEach((p) => b.decor('palm', p[0] - 36, p[1] - 100, { pad: 2, onPath: false }));
    T.ways.filter((w) => w.w > 95).forEach((w) => O.lamps(T, w, 340, w.w / 2 + 22, [260, 400, W - 160, H - 140]));
    const o0 = () => 0; [[1000, 300, 130, 4], [1500, 260, 150, 5], [2000, 280, 130, 4], [2600, 420, 170, 7], [2720, 800, 90, 3], [2740, 1560, 90, 3], [2720, 1900, 100, 4], [2650, 2400, 160, 6], [2150, 2510, 130, 4], [1880, 2540, 90, 2], [1560, 1160, 50, 1], [2160, 1530, 70, 2], [1880, 1500, 60, 1]].forEach((q) => O.grove(T, ...q, o0));
    b.decors('flowers', 46, [900, 380, 2700, 2500]); b.decors('bush', 20, [900, 300, 2800, 2600], { pad: 10 });
    return O.finish(T, old, m, { falesias: GE, baia_piratas: GS });
} };
