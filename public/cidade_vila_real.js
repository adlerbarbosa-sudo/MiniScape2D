/* ============================================================
   MiniScape 2D - PLANTA DE VILA REAL (ver cityplan.js)
   A capital é a única cidade em simetria: a Avenida do Rei sobe reta do portão sul, corta a Praça Real e termina na porta do castelo.
   Muralha dupla: a de fora fecha a cidade, a de dentro separa o jardim do Rei. Nobres e magos ao norte, ofícios junto dos portões, povo ao sul.
   ============================================================ */
CityPlan.PLANS.vila_real = { build(old, warn) {
    const O = Obra, W = 4000, H = 3100, AX = 2000, { m, T } = O.start('vila_real', old, W, H, { x: 620, y: 1500 }, warn), b = T.b, S = 'stone', D = 'dirt', d = T.d, way = (p, w, k) => O.way(T, p, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o), both = (f) => { f(1); f(-1); }, mx = (s, x) => (s > 0 ? x : 2 * AX - x), mw = (s, P, w, k) => way(P.map((p) => [mx(s, p[0]), p[1]]), w, k); T.pathKind = D; delete m.kd;
    const GY = 1500, GG = 2330, X0 = 410, X1 = 3590, Y0 = 140, Y1 = 2790;
    /* ---------- avenida, estrada de portão a portão e ruas dos quatro bairros ---------- */
    way([[AX, 640], [AX, H]], 150, S); way([[0, GY], [1500, GY]], 130, S); way([[2500, GY], [W, GY]], 130, S); O.ell(T, AX, 1560, 620, 310, S); T.plazas.push([1380, 1250, 1240, 620]);
    way([[0, GG], [640, GG], [900, 2300], [1400, 2330], [2000, 2330], [2600, 2330], [3050, 2290], [3300, 2050], [3360, 1780], [3340, 1500]], 104, S);
    both((s) => {
        mw(s, [[1210, 1470], [1140, 1240], [1170, 1060], [1400, 1020], [2000, 1020]], 84, S);                              // rua do Muro do Rei
        mw(s, [[1150, 1180], [860, 1140], [660, 960], [650, 740], [780, 560], [1010, 540], [1180, 680], [1170, 900], [1160, 1060]], 74, D);   // alameda dos Nobres / dos Magos
        mw(s, [[1380, 1700], [1190, 1780], [1150, 1960], [1180, 2320]], 74, D); mw(s, [[1160, 1960], [880, 1950], [690, 1800], [650, 1540]], 74, D);
        mw(s, [[1190, 2340], [1250, 2540], [1600, 2610], [2000, 2600]], 74, D);
    });
    /* ---------- castelo e jardim do Rei ---------- */
    b.wallLine(1330, Y0 + 20, 1330, 900); b.wallLine(2670, Y0 + 20, 2670, 900); b.wallLine(1330, 900, 2670, 900, [[AX - 84, AX + 84]]);
    T.house('k', AX - 227, 610, { v: 0, pots: false, name: 'Castelo Real' }); [AX - 74 - 133, AX + 74].forEach((x) => T.house('g', x, 930, { v: 0, pots: false, name: 'Torre do Castelo' })); T.arch(AX, 770);
    T.water(1530, 420, 90, 110); T.water(2470, 420, 90, 110); d('lily', 1510, 420); d('lily', 2450, 460); T.fountain(1600, 760, 130); T.fountain(2400, 760, 130); both((s) => { [[1420, 840], [1530, 840], [1700, 840]].forEach((p) => d('flowerbed', mx(s, p[0]) - (s < 0 ? 99 : 0), p[1])); d('hedge', mx(s, 1390) - (s < 0 ? 81 : 0), 620); d('hedge', mx(s, 1480) - (s < 0 ? 81 : 0), 620); d('bench', mx(s, 1700) - (s < 0 ? 62 : 0), 700); d('statue', mx(s, 1870) - (s < 0 ? 52 : 0), 700); });
    d('banner', AX - 130, 640); d('banner', AX + 99, 640); d('flagpole', AX - 230, 1010, { v: 0 }); d('flagpole', AX + 180, 1010, { v: 1 });
    if (!O.move(T, old, 'c8_aurelio', AX + 110, 1040)) T.npc('npc_aurelio', AX + 125, 1090, 'Cronista Aurélio');
    /* ---------- Praça Real ---------- */
    T.fountain(AX, 1610, 230); [[1770, 1480], [2178, 1480], [1770, 1690], [2178, 1690]].forEach((p) => d('statue', p[0], p[1])); b.reserve(1925, 1260, 150, 620);
    lot('i', 1450, 1262, { v: 1, npc: ['priest_npc', 'Padre Anselmo', -70] }); T.bank(1756, 1236, 130); lot('p', 2110, 1240, { v: 1, sign: 'moeda' }); lot('v', 2330, 1262, { v: 2, npc: ['barkeep_npc', 'Taverneira Berta'] }); d('tavtable', 2550, 1340); d('tavtable', 2330, 1350);
    T.stall(1, 1440, 1720, ['merchant_base', 'Mercadora Elda']); T.stall(3, 1600, 1790, ['mor_queijo', null]); T.stall(5, 2256, 1790, ['mor_nina', null]); T.stall(4, 2420, 1720, ['merchant_base', 'Mercador Zahir']); T.stall(6, 1430, 1440, ['mor_ingrid', 'Boticária Odete']);
    T.bunting(1700, 1840, 221, 1); T.bunting(2080, 1840, 221, 1); d('noticeboard', 2500, 1470); d('bench', 1660, 1560); d('bench', 2280, 1560); d('planter', 1890, 1300); d('planter', 2080, 1300); d('flowerbed', 1650, 1380); d('flowerbed', 2250, 1380);
    /* ---------- noroeste: magos e escribas ---------- */
    lot('w', 780, 880, { v: 0, npc: ['wizard_npc', 'Maga Isolda'], path: [[850, 960], [840, 1110]] }); b.enchant(970, 790, { force: true }); b.cauldron(1060, 790, { force: true }); b.fire(660, 2520, { force: true }); lot('t', 700, 500, { v: 2, sign: 'livro' }); lot('t', 960, 480, { v: 3, sign: 'lua' }); lot('p', 450, 800, { v: 3 }); d('hedge', 960, 1010); d('hedge', 1050, 1010);
    /* ---------- nordeste: solares com jardim ---------- */
    lot('M', 2820, 500, { v: 1, name: 'Solar dos Nobres' }); lot('M', 2890, 920, { v: 3, name: 'Solar da Colina', path: [[3052, 1000], [3080, 1130]] }); d('flowerbed', 2880, 950); d('flowerbed', 3100, 950); lot('p', 3385, 830, { v: 1 }); lot('c', 3220, 540, { v: 1 }); d('well', 3300, 1000);
    /* ---------- ofícios junto dos portões ---------- */
    lot('f', 510, 1405, { v: 1 }); d('cart', 770, 1395); lot('t', 890, 1420, { v: 4, sign: 'espada' }); d('weapon_rack', 1100, 1400); lot('p', 2810, 1415, { v: 1, sign: 'pocao' }); lot('t', 3020, 1420, { v: 0, sign: 'tecido' }); lot('t', 3270, 1410, { v: 1, sign: 'cama' });
    /* ---------- sudoeste e sudeste: o povo ---------- */
    lot('c', 860, 1880, { v: 3, sign: 'pao', path: [[950, 1940]] }); lot('h', 505, 1790, { v: 0, path: [[570, 1850], [690, 1840]] }); lot('p', 495, 2240, { v: 3 }); lot('c', 715, 2220, { v: 2 }); lot('h', 930, 2210, { v: 1 }); lot('t', 1260, 2240, { v: 3, sign: 'queijo' }); lot('c', 1510, 2230, { v: 4 }); lot('h', 1730, 2240, { v: 3 });
    lot('t', 1290, 1985, { v: 0, path: [[1390, 2024], [1180, 2024]] }); d('clothesline', 1530, 2030); d('well', 1720, 2040); d('veggies', 720, 2050); d('veggies', 820, 2050); d('scarecrow', 920, 2060);
    lot('t', 2110, 2240, { v: 2, sign: 'tesoura' }); lot('h', 2350, 2230, { v: 0 }); lot('c', 2540, 2240, { v: 1 }); lot('p', 2880, 2200, { v: 4 }); lot('c', 3000, 1880, { v: 0, path: [[3090, 1940]] }); lot('t', 2520, 2030, { v: 1, path: [[2620, 2080], [2820, 2090]] }); lot('p', 3380, 2240, { v: 3, path: [[3480, 2300], [3230, 2160]] }); d('veggies', 2280, 2040); d('scarecrow', 2380, 2040); d('clothesline', 2740, 1880);
    lot('c', 1330, 2520, { v: 2 }); lot('p', 1620, 2530, { v: 0 }); lot('h', 2150, 2530, { v: 2 }); lot('c', 2400, 2520, { v: 4 }); lot('t', 2900, 2620, { v: 4, path: [[3000, 2670], [2760, 2600]] }); T.water(3240, 2550, 120, 70); d('lily', 3220, 2550); d('bench', 3160, 2660);
    O.ell(T, 850, 2560, 200, 90, D); way([[850, 2500], [860, 2310]], 60, D); d('well', 820, 2580); d('tavtable', 930, 2560); d('bench', 720, 2540); d('haystack', 560, 2560); d('cart', 560, 2480);
    /* ---------- muralha e portões ---------- */
    b.wallLine(760, Y0, 3240, Y0); b.wallLine(760, Y0, 760, 330); b.wallLine(3240, Y0, 3240, 330); b.wallLine(X0, 330, 760, 330); b.wallLine(3240, 330, X1, 330); b.wallLine(X0, 330, X0, Y1, [[GY - 90, GY + 90], [GG - 84, GG + 84]]); b.wallLine(X1, 330, X1, Y1, [[GY - 90, GY + 90]]); b.wallLine(X0, Y1, X1, Y1, [[AX - 96, AX + 96]]);
    O.gate(T, 'w', GY, X0, 'Portão Oeste', 92); O.gate(T, 'e', GY, X1, 'Portão Leste', 92); O.gate(T, 's', AX, Y1, 'Portão da Avenida', 100); O.gate(T, 'w', GG, X0, 'Portão das Guildas', 86);
    T.npc('guard_npc', 300, 1412, 'Guarda do Portão Oeste', null, 0); T.npc('guard_npc', 3710, 1412, 'Guarda do Portão Leste', null, 0); T.npc('mor_vigia', 2120, 2930, 'Vigia do Portão da Avenida', null, 0); T.npc('mor_vigia', 300, 2250, 'Vigia do Portão das Guildas', null, 0);
    T.npc('guard_npc', AX - 100, 995, 'Capitão Reinaldo', null, 0); T.npc('guard_npc', AX + 200, 1130, 'Sentinela Real'); T.npc('guide_npc', 700, 1600, 'Guia de Vila Real');
    O.move(T, old, 'gw_placa', 200, 2400); const sg = (x, y, n) => { const s = d('sign', x, y); if (s) s.name = n; }; sg(540, 1610, 'Bairro das Guildas: portão oeste do sul, no fim da rua de pedra'); sg(270, 1620, 'Placa: ← Estrada do Rei'); sg(3680, 1620, 'Placa: Estrada das Areias →'); sg(1850, 2960, 'Placa: ↓ Estrada Sombria');
    /* ---------- moradores que passeiam ---------- */
    T.npc('mor_pajem', 1960, 980, 'Pajem Tomé', [[1960, 1240], [1960, 980]]); T.npc('mor_dama', 2790, 1030, null, [[2830, 1090], [2600, 1020], [2830, 1090]]); T.npc('mor_vigia', 1000, 1500, null, [[1380, 1500], [700, 1500]]); T.npc('mor_clara', 1180, 2300, null, [[1150, 1980], [1180, 1800], [1150, 1980]]); T.npc('mor_tonho', 1300, 2330, null, [[1950, 2330], [2600, 2330], [1950, 2330]]);
    /* ---------- luz e verde ---------- */
    T.ways.filter((w) => w.w > 72).forEach((w) => O.lamps(T, w, w.w > 100 ? 360 : 420, w.w / 2 + 22, [X0 + 60, Y0 + 60, X1 - 60, Y1 - 40]));
    both((s) => { for (let y = 1980; y < 2760; y += 130) if (Math.abs(y - 2330) > 90 && Math.abs(y - 2600) > 60) b.tree(Math.round(mx(s, 1865) - 38), y - 90, 0, { pad: 0, padT: -40, margin: 4 }); });
    const o0 = () => 0, mix = () => (b.rnd() < 0.7 ? 0 : 1); [[190, 300, 120, 5], [200, 760, 120, 4], [190, 1180, 90, 3], [190, 1830, 120, 4], [190, 2090, 70, 2], [200, 2660, 130, 5], [1000, 2950, 130, 4], [1500, 2950, 120, 3], [2500, 2950, 120, 3], [3000, 2950, 130, 4], [3780, 2700, 120, 4], [3790, 2200, 110, 3], [1440, 280, 60, 2], [2560, 280, 60, 2], [3480, 460, 60, 2], [560, 620, 80, 2], [3500, 2560, 60, 2], [1100, 2640, 70, 2], [580, 2040, 60, 1], [2430, 2660, 60, 1]].forEach((q) => O.grove(T, ...q, q[1] < 700 ? mix : o0));
    b.decors('cactus', 7, [3650, 400, W - 40, 1380], { pad: 30 }); b.decors('boulder', 4, [3650, 400, W - 40, 2000], { tone: 'sand', pad: 14 }); b.decors('hedge', 10, [X0 + 60, Y0 + 60, X1 - 60, Y1 - 60], { pad: 14 }); b.decors('flowers', 26, [X0 + 60, Y0 + 60, X1 - 60, Y1 - 60]); b.decors('bush', 12, [X0 + 40, Y0 + 40, X1 - 40, H - 60], { pad: 10 });
    return O.finish(T, old, m, { estrada_rei: GY, estrada_areias: GY, estrada_sombria: AX, bairro_guildas: GG });
} };
