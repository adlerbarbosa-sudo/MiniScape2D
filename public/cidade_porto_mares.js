/* ============================================================
   MiniScape 2D - PLANTA DE PORTO DE MARÉS (ver cityplan.js)
   A cidade abraça a baía: o cais de pedra acompanha a água em meia-lua, a praça fica no fundo da curva e tudo desce para o mar.
   Peixe, redes e armazém ficam no cais; as casas sobem em arco atrás dele. A ponte de tábuas sai da praça e cruza a baía até o Estaleiro.
   ============================================================ */
CityPlan.PLANS.porto_mares = { build(old, warn) {
    const O = Obra, W = 3400, H = 2600, { m, T } = O.start('porto_mares', old, W, H, { x: 1700, y: 1260 }, warn), b = T.b, S = 'stone', D = '#cdb57a', P = '#7a5a3a', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o); T.pathKind = D;
    const GN = 1700, GW = 1160, GS = 1700;
    /* ---------- a baía: margem em meia-lua; do outro lado, a praia de onde sai a estrada do Estaleiro ---------- */
    const shore = (x) => 1470 + Math.pow(Math.abs(x - 1700) / 1700, 2.1) * 470 + O.wave(x, 1, 5) - Math.max(0, 200 - x) * 0.35, beach = (x) => (x < GS - 380 ? 9999 : 2440 - 26 * Math.sin(x / 210) + O.wave(x, 4, 8) + Math.max(0, 1 - (x - GS + 380) / 170) * 160);
    O.sea(T, (x, y) => y > shore(x) && y < beach(x), [0, 1400, W, H]);
    /* ---------- cais, ruas e píeres ---------- */
    const quay = [[250, 1800], [560, 1640], [900, 1505], [1300, 1418], [1700, 1400], [2100, 1418], [2500, 1505], [2840, 1640], [3150, 1800]], cais = way(quay, 118, S);
    way([[GN, 0], [1690, 300], [1720, 620], [1700, 1000]], 104, S); way([[0, GW], [330, GW], [640, 1190], [960, 1150], [1300, 1190]], 104, S);
    O.ell(T, 1700, 1215, 480, 200, S); T.plazas.push([1220, 1015, 960, 400]);
    way([[330, 1170], [370, 1420], [440, 1690]], 72, D);                                                              // travessa das Redes
    way([[820, 1160], [850, 940], [1080, 800], [1400, 730], [1700, 715], [2050, 735], [2370, 830], [2590, 1010], [2690, 1260], [2700, 1560]], 76, D);     // rua do Meio: arco de portão a cais
    way([[1000, 840], [980, 600], [1180, 430], [1700, 390]], 66, D); way([[1700, 390], [2230, 420], [2480, 590], [2440, 860]], 66, D);        // rua do Alto
    way([[2660, 1130], [2900, 1180], [3090, 1340], [3080, 1560], [2960, 1700]], 66, D);
    const pier = (x, y0, y1, w) => b.paint(P, x - w / 2, y0, w, y1 - y0, true); pier(GS, 1420, H, 116); pier(1010, 1480, 1990, 84); b.paint(P, 830, 1910, 184, 80, true); pier(2420, 1480, 1960, 84); b.paint(P, 2380, 1880, 250, 80, true);
    /* ---------- praça no fundo da baía ---------- */
    lot('i', 1330, 1020, { v: 2, npc: ['priest_npc', 'Irmã Maris', -70] }); lot('v', 1800, 1030, { v: 2, npc: ['barkeep_npc', 'Taverneiro Zeca'] }); d('tavtable', 2096, 1060); d('tavtable', 2120, 1140); T.bank(2120, 1000, 130);
    T.fountain(1700, 1190, 140); d('noticeboard', 1510, 1100); d('bench', 1560, 1180); d('bench', 1780, 1180); T.stall(1, 1290, 1300, ['mor_rede', null]); T.stall(2, 1468, 1326, ['merchant_base', 'Mercador de Redes']); T.stall(2, 1788, 1326, ['mor_peixe', null]); T.stall(3, 1968, 1300, null); d('flagpole', 1600, 1462, { v: 0 }); d('flagpole', 1760, 1462, { v: 1 });
    /* ---------- cais oeste: redes, barcos e casas de pescador ---------- */
    lot('b', 690, 1490, { name: 'Armazém do Cais', pots: false }); d('crates', 960, 1450); d('barrel', 646, 1500); d('crates', 600, 1540); d('netrack', 470, 1560); d('netrack', 1060, 1390); lot('h', 150, 1640, { v: 2 }); lot('c', 450, 1420, { v: 3, path: [[540, 1470], [400, 1500]] }); d('clothesline', 700, 1250);
    /* ---------- cais leste: forja, carga e estaleiro de botes ---------- */
    lot('f', 2300, 1420, { v: 2 }); d('crates', 2240, 1420); d('cart', 2560, 1420); lot('l', 2780, 1520, { v: 2, name: 'Casa das Cordas' }); d('woodpile', 3050, 1500); lot('h', 3090, 1730, { v: 1 }); d('netrack', 3000, 1720);
    /* ---------- casas em arco ---------- */
    lot('c', 2790, 830, { v: 1, path: [[2880, 880], [2740, 960], [2600, 1010]] }); lot('t', 1010, 1040, { v: 1, sign: 'cama' }); lot('c', 610, 1110, { v: 0 }); lot('p', 480, 940, { v: 3, path: [[560, 990], [700, 1000], [840, 960]] }); lot('h', 720, 800, { v: 2, path: [[790, 860], [960, 860]] }); d('veggies', 560, 1100);
    lot('c', 1180, 660, { v: 4, path: [[1270, 760]] }); lot('t', 1420, 640, { v: 2, sign: 'peixe', path: [[1520, 720]] }); lot('c', 1800, 640, { v: 1, sign: 'tesoura', path: [[1890, 720]] }); lot('t', 2070, 650, { v: 4, path: [[2170, 750]] }); lot('h', 2320, 700, { v: 3, path: [[2370, 800]] }); lot('c', 2440, 970, { v: 2, path: [[2530, 960]] }); lot('p', 2790, 1100, { v: 1 }); lot('c', 2960, 1290, { v: 4, path: [[3040, 1330]] });
    lot('c', 1030, 370, { v: 0, path: [[1120, 440]] }); lot('h', 1300, 330, { v: 1, path: [[1360, 410]] }); lot('p', 1900, 320, { v: 0, path: [[1950, 400]] }); lot('c', 2140, 340, { v: 3, path: [[2230, 415]] }); lot('h', 2560, 560, { v: 4, path: [[2600, 610], [2500, 620]] }); d('well', 1500, 480); d('well', 2310, 560); d('clothesline', 1970, 560); d('veggies', 1320, 460); d('veggies', 2100, 460);
    /* ---------- barcos e pesca ---------- */
    [[1080, 1760], [640, 1950], [1200, 1920], [2180, 1700], [2650, 1900], [3060, 1970], [300, 1930], [1880, 2080], [560, 2120]].forEach((p) => b.decor('boat', p[0], p[1], { onWater: true, onPath: true, force: true })); [[900, 1640], [1180, 1620], [2280, 1880], [2560, 1660], [1560, 1760], [420, 1960]].forEach((p) => b.fish(p[0], p[1], { force: true })); [[1300, 2010], [2050, 1930], [1440, 1620], [3000, 2130], [320, 2260]].forEach((p) => b.decor('lily', p[0], p[1], { force: true, onWater: true })); [[60, 1880], [3240, 1890], [2050, 2350], [2900, 2400]].forEach((p) => b.decor('reeds', p[0], p[1], { force: true, onWater: true }));
    /* ---------- gente ---------- */
    T.npc('guard_npc', 1620, 1330, 'Capitão do Porto'); T.npc('guide_npc', 1790, 1290, 'Guia do Porto'); T.npc('fisher_npc', 1040, 1700, 'Pescadora Nalu', null, 0); T.npc('fisher_npc', 2450, 1720, 'Mestre Pescador Osvaldo', null, 0);
    T.npc('mor_maru', 560, 1640, null, [[900, 1532], [1300, 1430], [900, 1532]]); T.npc('mor_clara', 1080, 800, null, [[1400, 730], [1700, 715], [2050, 735], [1700, 715], [1400, 730]]); T.npc('mor_dama', 380, 1420, null, [[440, 1680], [380, 1420], [335, 1190]]); T.npc('mor_vigia', 2100, 1425, null, [[2500, 1510], [2820, 1630], [2500, 1510]]); T.npc('mor_vigia', 250, 1080, 'Vigia do Portão Oeste', null, 0); T.npc('mor_vigia', 1790, 160, 'Vigia do Portão Norte', null, 0);
    O.gate(T, 'n', GN, 230, 'Torre da Estrada', 76); O.gate(T, 'w', GW, 150, 'Torre da Praia', 76);
    /* ---------- luz e verde ---------- */
    T.ways.filter((w) => w.w > 60).forEach((w) => O.lamps(T, w, w.w > 90 ? 300 : 350, w.w / 2 + 20, [60, 100, W - 60, 1700]));
    const o0 = () => 0, palm = (x, y) => b.decor('palm', x, y, { pad: 4 });
    [[200, 300, 170, 7], [520, 200, 150, 6], [240, 700, 150, 6], [800, 330, 120, 4], [3180, 300, 160, 7], [2830, 220, 160, 6], [3230, 760, 140, 6], [2900, 700, 130, 4], [1500, 130, 90, 2], [2420, 160, 120, 3]].forEach((q) => O.grove(T, ...q, o0));
    [[60, 1330], [380, 1840], [120, 1720], [3260, 1500], [3290, 1700], [3000, 1580], [2620, 1290], [2200, 2500], [2500, 2480], [2860, 2500], [3180, 2470], [1240, 1130], [560, 1320]].forEach((p) => palm(p[0], p[1]));
    b.decors('flowers', 22, [80, 120, W - 80, 1400]); b.decors('bush', 14, [80, 120, W - 80, 1400], { pad: 10 }); b.decors('planter', 6, [1250, 1040, 2200, 1400], { onPath: true, pad: 14 }); b.decors('boulder', 6, [60, 2440, W - 60, H - 30], { tone: 'sand', pad: 8 }); b.decors('boulder', 4, [60, 100, 700, 900], { tone: 'grey', pad: 8 });
    return O.finish(T, old, m, { estrada_costa: GN, praia_naufragios: GW, porto_aurora: GS });
} };
