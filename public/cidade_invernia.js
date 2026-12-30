/* ============================================================
   MiniScape 2D - PLANTA DE INVERNIA (ver cityplan.js)
   Povo do norte: o Salão do Jarl fica no alto, atrás de um muro baixo, olhando para o terreiro da grande fogueira. As casas compridas fazem uma meia-lua em volta do fogo.
   Três estradas chegam ao terreiro. O lago de pesca fica a nordeste, dentro do muro, com cabanas de pescador na beira.
   ============================================================ */
CityPlan.PLANS.invernia = { build(old, warn) {
    const O = Obra, W = 3100, H = 2700, { m, T } = O.start('invernia', old, W, H, { x: 1500, y: 1720 }, warn), b = T.b, S = 'stone', D = '#b8a78a', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o); T.pathKind = D;
    const GW = 1560, GE = 1380, GN = 2100, CX = 1500, CY = 1470, X0 = 300, X1 = 2800, Y0 = 400, Y1 = 2420;
    T.water(2400, 860, 250, 170);
    /* ---------- estradas e terreiro da fogueira ---------- */
    O.ell(T, CX, CY, 400, 250, S); way([[0, GW], [500, 1560], [800, 1500], [1120, 1480]], 108, S); way([[W, GE], [2650, 1380], [2300, 1430], [1880, 1470]], 108, S); way([[GN, 0], [2090, 480], [2000, 800], [1900, 1100], [1760, 1310]], 104, S); way([[CX, 850], [CX, 1260]], 92, S); O.ell(T, CX, 880, 360, 90, S);
    way([[1180, 1620], [1060, 1760], [1100, 1930], [1500, 2000], [1900, 1930], [1960, 1760], [1820, 1620]], 74, D); way([[800, 1500], [700, 1300], [760, 1080], [980, 960], [1160, 900]], 74, D); way([[700, 1300], [500, 1160], [470, 860], [640, 680], [900, 660], [1020, 780], [1020, 930]], 74, D);
    way([[760, 1530], [660, 1720], [700, 2000], [960, 2180], [1500, 2230], [2050, 2180], [2330, 2000], [2380, 1740], [2300, 1450]], 74, D); way([[1500, 2010], [1500, 2220]], 66, D); way([[1930, 1060], [2150, 1130], [2450, 1130], [2640, 1000], [2680, 780]], 70, D);
    /* ---------- salão no alto ---------- */
    b.wallLine(1080, 1040, 1920, 1040, [[CX - 66, CX + 66]]); lot('l', CX - 133, 800, { v: 1, name: 'Salão do Jarl', npc: ['npc_bjorna', 'Jarl Bjorna'] }); d('banner', CX - 170, 820); d('banner', CX + 140, 820); d('brazier', CX - 230, 900); d('brazier', CX + 190, 900); lot('l', 1050, 790, { v: 3, name: 'Casa dos Guerreiros', path: [[1180, 870]] }); d('weapon_rack', 1010, 900); lot('p', 1680, 780, { v: 2, sign: 'livro', path: [[1780, 860]] }); d('flagpole', CX - 110, 1010, { v: 1 }); d('flagpole', CX + 60, 1010, { v: 1 }); T.npc('npc_eirik', 1640, 960, 'Skald Eirik');
    /* ---------- terreiro ---------- */
    b.fire(CX - 17, 1450, { force: true }); [[1390, 1430], [1550, 1430], [1390, 1530], [1550, 1530]].forEach((p) => d('bench', p[0], p[1])); d('noticeboard', 1280, 1370); d('snowman', 1720, 1600); d('woodpile', 1620, 1390);
    lot('v', 1090, 1290, { v: 2, npc: ['npc_freya', 'Taverneira Freya'] }); T.bank(1690, 1240, 130);
    T.stall(3, 1190, 1590, ['npc_ulf', 'Mercador Ulf']); T.stall(2, 1370, 1680, ['mor_peixe', 'Peixeiro Dito']); T.stall(6, 1560, 1680, ['mor_ingrid', 'Ingrid']); T.stall(4, 1740, 1570, null); d('tavtable', 1150, 1390);
    /* ---------- meia-lua de casas ---------- */
    lot('l', 1130, 1880, { v: 0 }); lot('h', 1420, 1920, { v: 1 }); lot('l', 1620, 1880, { v: 2 });
    lot('h', 780, 1430, { v: 2, sign: 'pocao', path: [[840, 1480]] }); T.npc('npc_hella', 970, 1450, 'Curandeira Hella'); b.enchant(960, 1380, { force: true }); lot('l', 430, 1450, { v: 3, path: [[560, 1510]] }); lot('h', 790, 1000, { v: 3, path: [[850, 1040]] }); lot('l', 520, 1090, { v: 0, path: [[650, 1130], [710, 1200]] }); lot('h', 660, 620, { v: 1 }); lot('l', 840, 600, { v: 4 }); lot('h', 330, 800, { v: 0, path: [[400, 850], [480, 850]] });
    /* ---------- forja e lenha perto do portão leste; pescadores no lago ---------- */
    lot('f', 2360, 1330, { v: 3 }); d('crates', 2620, 1320); d('woodpile', 2280, 1330); d('woodpile', 2290, 1300); lot('l', 2010, 1360, { v: 3, path: [[2140, 1410]] }) ; lot('h', 2170, 640, { v: 4, path: [[2230, 690], [2080, 700]] }); lot('h', 2620, 720, { v: 2 }); lot('h', 2560, 1010, { v: 3, path: [[2610, 1060], [2560, 1090]] }); d('netrack', 2440, 1200); d('netrack', 2120, 1090); d('woodpile', 2540, 700); T.npc('npc_torvald', 2300, 1080, 'Pescador Torvald'); d('barrel', 2380, 1100);
    /* ---------- arco de fora, ao sul ---------- */
    lot('h', 430, 1760, { v: 0, path: [[490, 1810], [650, 1800]] }); lot('l', 430, 2060, { v: 1, path: [[560, 2110], [760, 2080]] }); lot('p', 780, 2060, { v: 0, path: [[880, 2130]] }); lot('h', 1050, 2130, { v: 3 }); lot('c', 1240, 2150, { v: 2 }); lot('h', 1560, 2160, { v: 1 }); lot('l', 1760, 2130, { v: 3 }); lot('p', 2090, 2080, { v: 1, path: [[2190, 2110]] }); lot('h', 2130, 1700, { v: 1, path: [[2190, 1760], [2370, 1770]] }); lot('l', 2440, 1660, { v: 4, path: [[2570, 1720], [2400, 1740]] }); lot('h', 2480, 2010, { v: 2, path: [[2540, 2060], [2330, 2020]] }); d('clothesline', 1310, 2360); d('well', 1700, 2020); d('cart', 860, 1690); d('woodpile', 1000, 1660); lot('h', 780, 1760, { v: 4, path: [[840, 1820], [690, 1830]] });
    /* ---------- muro, portões e gente ---------- */
    b.wallLine(X0, Y0, X1, Y0, [[GN - 88, GN + 88]]); b.wallLine(X0, Y0, X0, Y1, [[GW - 88, GW + 88]]); b.wallLine(X1, Y0, X1, Y1, [[GE - 88, GE + 88]]); b.wallLine(X0, Y1, X1, Y1);
    O.gate(T, 'w', GW, X0, 'Portão da Geleira', 88); O.gate(T, 'e', GE, X1, 'Portão da Tundra', 88); O.gate(T, 'n', GN, Y0, 'Portão do Lago Congelado', 88);
    T.npc('mor_vigia', 420, 1560, 'Vigia da Rua', [[1100, 1490], [420, 1560]]); T.npc('guard_npc', 200, 1460, 'Guarda da Geleira', null, 0); T.npc('guard_npc', 2920, 1290, 'Guarda da Tundra', null, 0); T.npc('guard_npc', 2230, 260, 'Guarda do Lago', null, 0);
    T.npc('mor_olaf', 1060, 1760, 'Lenhador Harald', [[1100, 1930], [1500, 2000], [1100, 1930]]); T.npc('mor_pastora', 960, 2180, 'Astrid', [[1500, 2230], [960, 2180]]);
    /* ---------- lago, gelo e pinheiros ---------- */
    [[2300, 860], [2450, 800], [2520, 920], [2350, 950]].forEach((p) => b.fish(p[0], p[1], { force: true })); T.ways.filter((w) => w.w > 90).forEach((w) => O.lamps(T, w, 340, w.w / 2 + 22, [X0 + 60, Y0 + 60, X1 - 60, Y1 - 60])); [[1180, 1720], [1800, 1720], [1130, 960], [1850, 960], [1000, 2090], [2000, 2120], [560, 960]].forEach((p) => d('lamp', p[0], p[1]));
    const pn = () => 'pine'; [[150, 300, 90, 4], [140, 900, 80, 4], [140, 1200, 60, 2], [150, 2000, 80, 4], [600, 2580, 130, 5], [1300, 2580, 130, 5], [2000, 2580, 130, 5], [2700, 2560, 130, 5], [2950, 2000, 90, 4], [2950, 800, 90, 4], [2700, 220, 130, 4], [1500, 220, 140, 5], [800, 230, 140, 5], [400, 540, 50, 1], [2700, 500, 60, 1], [2660, 2260, 70, 2], [420, 2290, 70, 2], [900, 850, 40, 1], [2150, 1900, 50, 1]].forEach((q) => O.grove(T, ...q, null, pn));
    b.decors('icespire', 14, [60, 60, W - 60, 340], { pad: 16 }); b.decors('icespire', 6, [40, 400, 260, H - 60], { pad: 16 }); b.decors('icespire', 6, [2840, 400, W - 40, H - 60], { pad: 16 }); b.decors('boulder', 16, [60, 60, W - 60, H - 60], { tone: 'snow', pad: 14 }); b.decors('snowman', 2, [400, 1900, 2700, 2400], { pad: 10 });
    return O.finish(T, old, m, { tundra_uivos: GE, geleira_azul: GW, lago_congelado: GN });
} };
