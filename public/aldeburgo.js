/* ============================================================
   MiniScape 2D - PLANTA DE ALDEBURGO (ver cityplan.js)
   Vila de cruzamento: a estrada da Floresta à Mina corta a vila de oeste a leste e se abre na praça, com a igreja no eixo do chafariz e a taverna na esquina.
   Cada portão tem o ofício do que entra por ele: caça e madeira a oeste, ferro a leste, quartel ao norte (Covil), horta e moinho ao sul (Rio).
   As ruas só chegam em outra rua; nenhuma acaba no vazio. Bichos bravos ficam fora: os da vila velha mudam para o Vale do Rio.
   ============================================================ */
CityPlan.PLANS.lumbridge = { wild: 'rio', build(old, warn) {
    const O = Obra, W = 3900, H = 3070, m = Object.assign({}, old, { width: W, height: H, spawn: { x: 1950, y: 1420 } });
    const T = Towns.Town(0, 'lumbridge', m, old.entities.filter(Boolean), warn), b = T.b, S = 'stone', D = 'dirt', way = (P, w, k) => O.way(T, P, w, k), lot = (st, x, base, o) => O.lot(T, st, x, base, o), d = T.d, rnd = b.rnd;
    T.pathKind = D;
    /* ---------- ruas: 1 estrada de portão a portão, 2 ruas que chegam na praça, travessas de terra que dão a volta e voltam ---------- */
    way([[0, 1400], [420, 1400], [700, 1400], [1100, 1425], [1460, 1350]], 128, S);
    way([[2380, 1350], [2660, 1310], [3000, 1240], [3260, 1240], [3480, 1240], [3900, 1240]], 128, S);
    way([[1680, 0], [1680, 300], [1680, 560], [1700, 820], [1760, 1150]], 100, S);
    way([[2150, 1560], [2200, 1800], [2270, 2050], [2250, 2300], [2250, 2480], [2250, 2680], [2250, 3070]], 100, S);
    way([[1060, 1420], [1010, 1200], [960, 1010], [1120, 950], [1400, 940], [1690, 900]], 72, D);          // travessa do Poço (noroeste)
    way([[1210, 1410], [1190, 1620], [1250, 1870], [1560, 1940], [1900, 1930], [2240, 1970]], 72, D);      // rua das Hortas (sudoeste)
    way([[1230, 1860], [1130, 2020], [1170, 2230], [1500, 2295], [1900, 2275], [2250, 2260]], 72, D);       // volta de baixo
    way([[2790, 1280], [2800, 1110], [2740, 975], [2560, 905], [2330, 885], [2100, 760], [1900, 670], [1690, 660]], 72, D); // travessa da Colina (nordeste)
    way([[2920, 1270], [2960, 1500], [2880, 1810], [2600, 1920], [2270, 2000]], 84, D);                      // rua da Forja (sudeste)
    /* ---------- praça ---------- */
    O.ell(T, 1920, 1335, 550, 285, S); T.plazas.push([1370, 1050, 1100, 570]);
    T.fountain(1930, 1290, 170); b.occAdd({ x: 1780, y: 1100, w: 300, h: 220, t: 'res' }); b.reserve(1400, 1310, 1040, 90);
    lot('i', 1799, 1060, { v: 0, npc: ['priest_npc', 'Sacerdote', -66] });                                  // igreja: no eixo da fonte, alta, vista de todo lado
    b.cauldron(2078, 1014, { force: true }); [[2130, 870], [2180, 860], [2230, 874], [2130, 930], [2180, 924], [2230, 936]].forEach((p) => d('gravestone', p[0], p[1])); d('hedge', 2120, 960); d('hedge', 2200, 960);
    lot('v', 1346, 1120, { v: 0, npc: ['barkeep_npc', 'Taverneiro'] });                                    // taverna: dona do canto noroeste, com mesas na frente
    [[1400, 1216], [1600, 1204]].forEach((p) => d('tavtable', p[0], p[1])); d('barrel', 1636, 1118); d('barrel', 1666, 1126);
    T.bank(2140, 1096, 130); lot('p', 2304, 1130, { v: 3, sign: 'livro' });                                // banco e casa do escrivão
    T.stall(1, 1470, 1506, ['merchant_base', 'Mercador']); T.stall(3, 1660, 1536, ['mor_queijo', null]); T.stall(5, 2010, 1536, ['mor_nina', null]); T.stall(2, 2216, 1500, ['mor_peixe', null]);
    T.bunting(1820, 1550, 221, 1); d('noticeboard', 2230, 1246); d('bench', 1716, 1290); d('bench', 2084, 1290); d('bench', 1856, 1592); d('bench', 1940, 1592);
    d('flowerbed', 1700, 1190); d('flowerbed', 2066, 1190); d('statue', 2330, 1250); d('planter', 1770, 1092); d('planter', 2030, 1106); d('well', 2480, 1530);
    /* ---------- oeste: madeira e caça (portão da Floresta) ---------- */
    lot('t', 1086, 1296, { v: 3, sign: 'espada', path: [[1190, 1360]], name: 'Casa do Arqueiro' }); d('woodpile', 1300, 1300); d('woodpile', 1312, 1324);
    lot('h', 790, 1270, { v: 1, path: [[850, 1360]], name: 'Cabana do Caçador' }); d('netrack', 944, 1262); d('woodpile', 716, 1262); d('crates', 730, 1310);
    /* ---------- noroeste: largo do Poço ---------- */
    O.ell(T, 1000, 990, 150, 90, D); d('well', 972, 1015); d('bench', 1076, 1000);
    lot('c', 830, 890, { v: 0, path: [[930, 950]] }); d('veggies', 740, 870); d('jars', 800, 1080);
    lot('t', 1080, 880, { v: 4, sign: 'tesoura', path: [[1190, 940]] }); d('clothesline', 1310, 860);
    /* ---------- norte: quartel e pátio de treino (portão do Covil) ---------- */
    lot('l', 1300, 722, { v: 1, path: [[1500, 748], [1680, 748]], name: 'Quartel da Guarda' });
    T.pen(1830, 520, 3, 1, { side: 'l', at: 580, len: 200 }); [1920, 1990, 2060].forEach((x) => d('straw_dummy', x, 606)); d('weapon_rack', 2170, 600); d('flagpole', 1790, 640, { v: 1 });
    /* ---------- nordeste: casas boas, com jardim ---------- */
    lot('M', 2380, 836, { v: 1, name: 'Casa do Prefeito', path: [[2560, 900]] }); d('hedge', 2374, 866); d('hedge', 2454, 866); d('hedge', 2620, 866); d('flowerbed', 2720, 850); d('flowerbed', 2270, 840);
    lot('c', 2960, 850, { v: 2, path: [[3040, 900], [2900, 950], [2760, 990]] }); d('veggies', 2850, 830);
    /* ---------- leste: pão perto da praça, fogo e ferro no portão da Mina ---------- */
    lot('c', 2566, 1200, { v: 1, sign: 'pao', npc: ['mor_bento'], path: [[2660, 1260]] }); d('barrel', 2540, 1196);
    lot('f', 2876, 1140, { npc: ['smith_npc', 'Ferreiro', -120], path: [[3070, 1190]] }); d('crates', 3130, 1130);
    O.ell(T, 3070, 1440, 110, 80, D); d('cart', 3030, 1420); d('crates', 3110, 1490); d('wheelbarrow', 3090, 1400); d('barrel', 3010, 1520); d('haystack', 3090, 1550);     // pátio das carroças
    lot('p', 2590, 1700, { v: 2, sign: 'pocao', path: [[2700, 1830], [2710, 1870]] }); d('veggies', 2490, 1690); b.enchant(2810, 1650, { force: true });
    /* ---------- sudoeste: casas com horta e quintal ---------- */
    lot('p', 840, 1790, { v: 4, path: [[970, 1860], [1210, 1840]] }); d('veggies', 770, 1920); d('veggies', 860, 1920); d('scarecrow', 950, 1930);
    lot('t', 1376, 1850, { v: 2, path: [[1480, 1910]] }); d('clothesline', 1610, 1820); lot('c', 1800, 1850, { v: 2, path: [[1890, 1910]] }); d('planter', 1996, 1850);
    lot('h', 840, 2180, { v: 2, path: [[900, 2240], [1140, 2210]] }); d('woodpile', 1010, 2170); lot('c', 1350, 2200, { v: 3, path: [[1440, 2260]] }); d('well', 1590, 2170); lot('p', 1800, 2190, { v: 0, path: [[1900, 2250]] }); d('veggies', 2020, 2180); d('scarecrow', 2112, 2180);
    /* ---------- sudeste: lago e parque ---------- */
    T.water(2760, 2180, 190, 95); [[2640, 2170], [2830, 2220], [2760, 2120]].forEach((p) => d('lily', p[0], p[1])); d('bench', 2560, 2090); d('bench', 2900, 2060); d('reeds', 2590, 2230); d('reeds', 2920, 2250);
    way([[2420, 1970], [2500, 2110], [2520, 2270], [2680, 2340], [2920, 2310], [3010, 2160], [2950, 2000], [2880, 1830]], 60, D);
    /* ---------- muro com quatro portões; do lado de fora, os arredores ---------- */
    const GW = 1400, GE = 1240, GN = 1680, GS = 2250, X0 = 650, X1 = 3260, Y0 = 470, Y1 = 2420;
    b.wallLine(900, Y0, 3000, Y0, [[GN - 84, GN + 84]]); b.wallLine(900, Y0, 900, 650); b.wallLine(X0, 650, 900, 650); b.wallLine(X0, 650, X0, Y1, [[GW - 84, GW + 84]]);
    b.wallLine(3000, Y0, 3000, 700); b.wallLine(3000, 700, X1, 700); b.wallLine(X1, 700, X1, 2190, [[GE - 84, GE + 84]]); b.wallLine(3070, 2190, X1, 2190); b.wallLine(3070, 2190, 3070, Y1); b.wallLine(X0, Y1, 3070, Y1, [[GS - 74, GS + 74]]);
    const tw = (x, base, n) => T.house('g', x, base, { v: 0, pots: false, name: n }); tw(X0 - 66, GW - 74, 'Portão da Floresta'); tw(X0 - 66, GW + 340, 'Portão da Floresta'); tw(X1 - 66, GE - 74, 'Portão da Mina'); tw(X1 - 66, GE + 340, 'Portão da Mina'); tw(GN - 66 - 133, 545, 'Portão do Covil'); tw(GN + 66, 545, 'Portão do Covil'); tw(GS - 66 - 133, Y1 + 40, 'Portão do Rio'); tw(GS + 66, Y1 + 40, 'Portão do Rio');
    const gd = (x, y, n) => T.npc('mor_vigia', x, y, n, null, 0); gd(560, 1330, 'Guarda do Portão da Floresta'); gd(3370, 1180, 'Guarda do Portão da Mina'); gd(1610, 610, 'Guarda do Portão do Covil'); gd(2330, 2530, 'Guarda do Portão do Rio');
    T.npc('guard_npc', 1776, 1170, 'Guarda Real'); T.npc('guide_npc', 2090, 1420, 'Guia Aldeão');
    /* ---------- arredores ---------- */
    way([[2250, 2680], [1960, 2710], [1500, 2760], [1100, 2760]], 64, D); way([[2250, 2680], [2500, 2740], [2740, 2780]], 56, D);
    T.house('b', 1500, 2720, { npc: ['farmer_npc', 'Fazendeiro'], pots: false }); lot('c', 1220, 2712, { v: 0, path: [[1320, 2750]] }); d('haystack', 1780, 2710); d('haystack', 1800, 2736); d('wheelbarrow', 1420, 2710);
    T.plots(1880, 2540, 3, 6); d('scarecrow', 2080, 2640); for (let i = 0; i < 6; i++) d('veggies', 1240 + (i % 3) * 96, 2850 + Math.floor(i / 3) * 70);
    T.pen(620, 2560, 4, 2, { side: 't', at: 830, len: 110 }, [['cow_base', 5]]); T.pen(1640, 2830, 4, 2, { side: 't', at: 1850, len: 110 }, [['sheep_base', 4], ['pig_base', 1]]);
    T.house('m', 2700, 2760, { pots: false }); for (let i = 0; i < 6; i++) d('veggies', 2960 + (i % 3) * 96, 2640 + Math.floor(i / 3) * 76); d('cart', 2560, 2710);
    d('cart', 3560, 1180); d('crates', 3660, 1170); d('boulder', 3500, 1130); d('boulder', 3620, 1340); d('boulder', 3560, 1360);
    [[250, 1330], [330, 1340]].forEach((p) => d('stump', p[0], p[1])); d('woodpile', 380, 1330);
    const sg = (x, y, n) => { const s = d('sign', x, y); if (s) s.name = n; }; sg(500, 1328, 'Placa: ← Floresta Sombria'); sg(3430, 1336, 'Placa: Mina de Pedra →'); sg(1760, 260, 'Placa: ↑ Covil do Dragão'); sg(2140, 2540, 'Placa: ↓ Vale do Rio');
    /* moradores que passeiam */
    T.npc('mor_tonho', 1010, 1200, null, [[1044, 1060], [1044, 940], [1120, 950], [1400, 945], [1640, 912], [1400, 945], [1120, 950], [1044, 940], [1044, 1060]]); T.npc('mor_clara', 1500, 1370, null, [[1640, 1410], [1930, 1420], [2200, 1400], [2420, 1360], [2200, 1400], [1930, 1420], [1640, 1410]]); T.npc('mor_dama', 1260, 1875, null, [[1560, 1940], [1900, 1930], [2230, 1965], [1900, 1930], [1560, 1940]]); T.npc('mor_curumim', 2925, 1330, null, [[2955, 1500], [2880, 1810], [2600, 1920], [2880, 1810], [2955, 1500]]);
    /* luz ao longo das ruas, só dentro do muro */
    const inside = [X0 + 60, Y0 + 60, X1 - 60, Y1 - 40]; T.ways.filter((w) => w.w >= 72).forEach((w) => O.lamps(T, w, w.w > 90 ? 300 : 340, w.w / 2 + 22, inside));
    /* verde: cada lado do mapa puxa o mapa vizinho */
    const v02 = () => (rnd() < 0.7 ? 0 : 2), F = (n, r, v) => b.forest(n, r, { v: v || v02, pad: 10 });
    /* bosque: moitas de árvores com clareiras entre elas, mais fechado longe da estrada */
    const grove = (cx, cy, r, n, v) => { for (let i = 0, k = 0; i < n * 14 && k < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r, x = cx + Math.cos(a) * q * 1.25 - 38, y = cy + Math.sin(a) * q - 48; if (b.tree(Math.round(x), Math.round(y), v ? v() : v02(), { pad: 2, padT: -58, margin: 4 })) k++; } };
    const o0 = () => 0, o1 = () => 1, o2 = () => 2, mix = () => (rnd() < 0.5 ? 1 : 0);
    [[270, 240, 110, 5], [470, 300, 110, 4], [260, 560, 110, 6], [500, 620, 90, 4], [260, 900, 110, 5], [470, 980, 90, 4], [270, 1210, 80, 3], [270, 1620, 110, 5], [480, 1820, 90, 4], [290, 2070, 120, 5], [470, 2320, 90, 4], [260, 2660, 110, 4], [440, 2920, 80, 1]].forEach((q) => grove(...q, o0));
    [[800, 250, 120, 4], [1200, 280, 120, 4], [2060, 270, 120, 4], [2500, 250, 120, 4], [2860, 310, 100, 4]].forEach((q) => grove(...q, o1)); [[3260, 380, 120, 4], [3570, 330, 120, 4], [3500, 740, 110, 4], [3600, 1010, 80, 1]].forEach((q) => grove(...q, mix));
    [[3530, 1640, 110, 4], [3620, 2020, 110, 4], [3430, 2200, 90, 4], [3560, 2500, 120, 4], [3440, 2860, 100, 4]].forEach((q) => grove(...q));
    grove(1960, 850, 70, 2, o2); grove(2310, 720, 60, 2); grove(2880, 620, 110, 4, o2); grove(760, 760, 60, 0); grove(1180, 700, 90, 3); grove(1620, 2060, 120, 3); grove(860, 2040, 110, 3); grove(3130, 1860, 110, 4, o2); grove(2430, 2210, 60, 2); grove(3150, 2070, 80, 2, o2); grove(900, 1560, 90, 2); grove(2440, 1830, 40, 1, o2); grove(720, 2320, 90, 2); grove(1640, 2020, 60, 0); grove(3170, 1000, 60, 2, o2);
    b.decors('boulder', 6, [600, 40, 2900, 380], { pad: 10 }); b.decors('flowers', 16, [680, 680, 3220, 2390]); b.decors('bush', 6, [680, 680, 3220, 2390], { pad: 10 }); b.decors('bush', 6, [40, 60, 3860, 2900], { pad: 10 }); b.decors('flowers', 6, [40, 60, 3860, 2900]); b.decors('mushrooms', 5, [40, 60, 560, 2300]);
    b.mobs('rabbit_base', 6, [80, 1500, 560, 2360]); b.mobs('chicken_base', 5, [1240, 2740, 2100, 2810], { margin: 30, pad: 4 });
    O.flush(T, S);
    /* ---------- juntar: chão embaixo, coisas em cima; o que o jogo prende a este mapa vem junto ---------- */
    const keep = old.entities.filter((o) => o && (o.type === 'rift_gate')).map((o) => Object.assign({}, o, { x: 2290, y: 560 })), paint = b.E.filter((o) => o.type === 'paint'), th = b.E.filter((o) => o.type !== 'paint'); th.forEach((o) => delete o._g);
    const water = paint.filter((o) => o.color === '#3498db'), rest = paint.filter((o) => o.color !== '#3498db').sort((p, q) => (p.color === '#7f8c8d') - (q.color === '#7f8c8d'));
    m.entities = water.concat(rest, keep, th);
    /* a planta é escrita com folga em volta; aqui a folga sai (OX, OY à esquerda e em cima, EX à direita) */
    const OX = 170, OY = 90, EX = 170, NW = W - OX - EX, NH = H - OY; m.width = NW; m.height = NH; m.spawn = { x: m.spawn.x - OX, y: m.spawn.y - OY };
    m.entities = m.entities.filter((o) => { o.x -= OX; o.y -= OY; if (o.walk) o.walk = o.walk.split(';').map((p) => { const q = p.split(',').map(Number); return (q[0] - OX) + ',' + (q[1] - OY); }).join(';'); if (o.homeX !== undefined) { delete o.homeX; delete o.homeY; }
        if (o.type === 'paint') { const x1 = Math.min(NW, o.x + o.w), y1 = Math.min(NH, o.y + o.h); o.x = Math.max(0, o.x); o.y = Math.max(0, o.y); o.w = x1 - o.x; o.h = y1 - o.y; return o.w > 0 && o.h > 0; }
        return o.x >= 0 && o.y >= 0 && o.x + (o.w || 30) <= NW && o.y + (o.h || 30) <= NH; });
    const G = { w: GW - OY, e: GE - OY, n: GN - OX, s: GS - OX }; m.edges = old.edges.map((e) => Object.assign({}, e, { a: G[e.d] - 48, b: G[e.d] + 48 }));  return m;
} };
