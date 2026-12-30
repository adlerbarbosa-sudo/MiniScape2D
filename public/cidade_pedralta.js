/* ============================================================
   MiniScape 2D - PLANTA DE PEDRALTA (ver cityplan.js)
   Cidade em três degraus, separados por muros de pedra. A Rua da Subida faz zigue-zague do portão da serra até a boca da mina, e uma escadaria no meio corta caminho.
   Em cima a mina, a forja e os mineiros. No meio a praça e o comércio, com a estrada do Passo Gelado. Embaixo as casas com horta.
   ============================================================ */
CityPlan.PLANS.pedralta = { build(old, warn) {
    const O = Obra, W = 3000, H = 2800, { m, T } = O.start('pedralta', old, W, H, { x: 900, y: 2360 }, warn), b = T.b, S = 'stone', D = 'dirt', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o); T.pathKind = D;
    const GS = 900, GE = 1420, CX = 1500, A1 = 960, A2 = 1840;
    /* ---------- rua da Subida: zigue-zague ---------- */
    way([[GS, H], [900, 2520], [1000, 2360], [1500, 2310], [2040, 2300], [2300, 2160], [2330, 1960], [2320, 1840], [2260, 1620], [2060, 1470], [1500, 1440], [980, 1440], [740, 1330], [660, 1140], [660, 960], [740, 760], [1040, 650], [1500, 640]], 108, S);
    way([[2060, 1470], [2400, 1430], [W, GE]], 108, S);
    way([[CX, 700], [CX, 2300]], 72, S);                                                          // escadaria
    O.ell(T, CX, 1480, 540, 200, S); O.ell(T, CX, 620, 330, 130, S);
    way([[1040, 650], [860, 520], [560, 480], [420, 620], [430, 800], [640, 860]], 70, D); way([[1960, 640], [1800, 640]], 70, D); way([[1800, 640], [2100, 660], [2380, 620], [2560, 760], [2420, 880], [2100, 870], [1500, 880]], 70, D);
    way([[740, 1330], [560, 1480], [420, 1640], [560, 1750], [900, 1740], [1060, 1600]], 70, D); way([[2300, 1700], [2560, 1710], [2720, 1600], [2690, 1430]], 70, D);
    way([[930, 2400], [620, 2330], [420, 2180], [520, 2030], [900, 2010], [1500, 2020], [2060, 2010], [2300, 2060]], 70, D); way([[2200, 2250], [2520, 2330], [2560, 2540], [2200, 2620], [1700, 2600], [1300, 2600], [1100, 2500], [960, 2460]], 70, D);
    /* ---------- degraus ---------- */
    O.wall(T, null, 150, A1, 2850, A1, [[660 - 62, 660 + 62], [CX - 48, CX + 48]]); O.wall(T, null, 150, A2, 2850, A2, [[2322 - 64, 2322 + 64], [CX - 48, CX + 48]]);
    [[1420, 988], [1540, 988], [1420, 1868], [1540, 1868]].forEach((p) => d('brazier', p[0], p[1] + 30));
    /* ---------- degrau de cima: mina e forja ---------- */
    O.moveSet(T, old, 'c6_l_pedralta_mina_a', CX - 32, 440, 200, ['minegate']); d('cart', 1310, 560); d('cart', 1640, 560); d('wheelbarrow', 1720, 640); d('crates', 1240, 600); d('sign', 1380, 580).name = 'Mina Abandonada: perigo'; d('lamp', 1400, 520); d('lamp', 1580, 520); [[1200, 420], [1290, 380], [1700, 400], [1790, 430], [1120, 470], [1880, 480]].forEach((p) => b.decor('boulder', p[0], p[1], { force: true }));
    lot('f', 900, 600, { v: 4 }); d('crates', 860, 600); d('barrel', 1160, 604); lot('h', 500, 430, { v: 3 }); lot('p', 230, 600, { v: 1, path: [[330, 650], [430, 660]] }); lot('h', 250, 830, { v: 1, path: [[320, 880], [440, 820]] }); lot('p', 730, 400, { v: 2, path: [[830, 460], [800, 510]] });
    lot('h', 1960, 590, { v: 1 }); lot('p', 2180, 590, { v: 3, sign: 'cama' }); lot('h', 2420, 570, { v: 2 }); lot('t', 2160, 840, { v: 0, path: [[2260, 880]] }); lot('h', 2600, 890, { v: 0, path: [[2660, 930], [2520, 890]] }); lot('h', 1760, 850, { v: 4 }); d('woodpile', 1640, 840); d('bench', 1980, 830);
    /* ---------- degrau do meio: praça ---------- */
    d('statue', 1474, 1440); lot('v', 1010, 1330, { v: 1, npc: ['barkeep_npc', 'Taverneiro Olaf'] }); d('tavtable', 1010, 1440); T.bank(1300, 1290, 130); lot('t', 1570, 1300, { v: 4, sign: 'bigorna' }); lot('p', 1800, 1330, { v: 2, sign: 'pocao', path: [[1900, 1400]] });
    T.stall(1, 1080, 1620, ['merchant_base', 'Mercadora Hilda']); T.stall(3, 1270, 1650, ['merchant_base', 'Mercador Dorn']); T.stall(4, 1576, 1650, null); T.stall(6, 1768, 1620, null); T.bunting(1090, 1480, 221, 1); T.bunting(1690, 1480, 221, 1); d('noticeboard', 1330, 1400); d('flagpole', 1610, 1410, { v: 0 }); d('bench', 1370, 1510); d('bench', 1570, 1510); d('planter', 1430, 1300); d('planter', 1540, 1310);
    lot('t', 300, 1540, { v: 1, sign: 'espada', path: [[410, 1600]] }); lot('p', 540, 1690, { v: 4 }); lot('h', 780, 1680, { v: 2 }); lot('h', 330, 1250, { v: 4, path: [[390, 1300], [560, 1330], [700, 1290]] }); lot('p', 240, 1790, { v: 0, path: [[440, 1750]] }); d('well', 860, 1560);
    lot('t', 2350, 1350, { v: 2 }); lot('p', 2090, 1330, { v: 3, path: [[2190, 1400]] }); lot('h', 2450, 1650, { v: 3 }); lot('h', 2560, 1180, { v: 1, path: [[2620, 1240], [2620, 1370]] }); lot('h', 2190, 1130, { v: 0, path: [[2260, 1180], [2330, 1370]] }); d('crates', 2350, 1560);
    /* ---------- degrau de baixo: casas e hortas ---------- */
    lot('t', 1090, 2240, { v: 2, path: [[1190, 2290]] }); lot('p', 1640, 2230, { v: 4 }); lot('h', 1880, 2230, { v: 0 }); lot('h', 560, 2270, { v: 3 }); lot('p', 210, 2150, { v: 2, path: [[310, 2200], [430, 2200]] }); lot('h', 330, 2420, { v: 1, path: [[400, 2460], [600, 2380]] }); d('veggies', 620, 2130); d('veggies', 720, 2130); d('scarecrow', 820, 2140); d('well', 1360, 2170); d('clothesline', 1880, 2060 + 80);
    lot('t', 1250, 2540, { v: 0 }); lot('p', 1510, 2530, { v: 3 }); lot('h', 1760, 2540, { v: 2 }); lot('p', 1960, 2540, { v: 1 }); lot('h', 2260, 2530, { v: 4 }); lot('p', 2580, 2240, { v: 0, path: [[2680, 2290], [2540, 2330]] }); lot('h', 2560, 2020, { v: 2, path: [[2620, 2070], [2340, 2080]] }); d('veggies', 2060, 2350 + 60); d('veggies', 2160, 2410);
    /* ---------- portões e gente ---------- */
    O.gate(T, 's', GS, 2700, 'Torre do Portão', 84); O.gate(T, 'e', GE, 2800, 'Torre do Portão', 84); T.npc('guard_npc', 1010, 2740, 'Guarda do Portão Sul', null, 0); T.npc('guard_npc', 2920, 1330, 'Guarda do Portão Leste', null, 0); T.npc('guard_npc', 1420, 620, 'Guarda da Mina', null, 0);
    T.npc('priest_npc', 1330, 1540, 'Irmão Matias'); T.npc('guide_npc', 960, 2330, 'Guia de Pedralta'); T.npc('farmer_npc', 700, 2170, 'Velho Minério');
    T.npc('mor_minero', 1590, 700, null, [[1000, 660], [740, 760], [1000, 660], [1500, 680]]); T.npc('mor_pedra', 1500, 1800, null, [[1500, 1960], [1500, 2260], [1500, 1960]]); T.npc('mor_dama', 1200, 2320, 'Dona Brunilda', [[1900, 2300], [2300, 2160], [1900, 2300]]);
    /* ---------- luz, pedra e pinheiro ---------- */
    T.ways.filter((w) => w.w > 100).forEach((w) => O.lamps(T, w, 370, w.w / 2 + 22, [120, 300, W - 120, H - 120]));
    const pine = () => (b.rnd() < 0.85 ? 'pine' : null); [[260, 300, 120, 4], [1050, 280, 110, 3], [2000, 280, 120, 4], [2650, 330, 130, 4], [180, 1120, 70, 2], [2700, 1080, 70, 1], [180, 2580, 110, 4], [560, 2620, 110, 3], [2780, 2560, 110, 4], [2790, 1990, 60, 2], [180, 1960, 60, 1], [1940, 1700, 70, 2], [1220, 780, 60, 1]].forEach((q) => O.grove(T, ...q, null, pine));
    b.decors('boulder', 30, [80, 200, W - 80, H - 80], { pad: 14 }); b.decors('stump', 5, [80, 200, W - 80, H - 80], { pad: 10 }); b.decors('flowers', 22, [100, 1900, W - 100, H - 100]); b.decors('bush', 14, [100, 1000, W - 100, H - 100], { pad: 10 });
    return O.finish(T, old, m, { trilha_serra: GS, passo_gelado: GE });
} };
