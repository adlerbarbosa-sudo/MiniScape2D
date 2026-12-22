/* ============================================================
   MiniScape 2D - CIDADES
   Remodela as cidades do reino: ruas de verdade com casas de frente para elas, praças, feiras, quintais, currais, banco na rua
   principal e cada morador perto do lugar onde trabalha.
   • Só o admin remodela (Towns.run, chamado depois do PackAuto no login); o mundo é salvo no servidor e os jogadores o recebem.
   • Idempotente: cada mapa guarda m.c9 = versão do desenho. Para redesenhar uma cidade, aumente VER.
   • Só sai do mapa o que o próprio jogo gerou. O que o Dev colocou no editor fica (se cair em cima de uma rua ou casa nova, vai para
     o lugar livre mais próximo). Portais, bordas, entradas de masmorra, portas de casa de jogador e a fenda também ficam.
   • Moradores com rota (o.walk) passeiam só na tela de cada jogador (townlife.js).
   ============================================================ */
(function () {
    'use strict';
    const M2 = window.Maps2; if (!M2 || !M2.Builder) return;
    const VER = 1, PATH = 1, WATER = 2;
    const STONE = 'stone', DIRT = 'dirt', SAND = '#b99d63', SANDL = '#cdb57a', SNOWP = '#b8a78a', PIER = '#7a5a3a';

    /* ============================ MORADORES NOVOS ============================ */
    // [chave, nome, espécie (roupa), cor da roupa, pele, fala]
    const FOLK = [
        ['mor_nina', 'Nina, a Florista', 'merchant', '#e0608a', '#f1c27d', 'Flor fresca alegra qualquer janela. Já reparou nas floreiras da vila?'],
        ['mor_bento', 'Bento Padeiro', 'barkeep', '#c98a3a', '#c68642', 'Sinta esse cheiro! O pão saiu do forno agora há pouco.'],
        ['mor_tonho', 'Seu Tonho', 'farmer', '#5a7a3a', '#8d5524', 'Todo dia eu dou a volta na vila. Faz bem para as pernas e para a fofoca.'],
        ['mor_clara', 'Clara', 'guide', '#3f8fb0', '#f1c27d', 'As crianças adoram brincar em volta do chafariz.'],
        ['mor_vigia', 'Vigia da Rua', 'guard', '#3a5fa8', '#e0ac7a', 'Ronda tranquila hoje. Do jeito que eu gosto.'],
        ['mor_dama', 'Dona Eulália', 'priest', '#a84a7a', '#f1c27d', 'No meu tempo esta rua era de terra. Agora olhe só que beleza!'],
        ['mor_pajem', 'Pajem Tomé', 'guide', '#b0402f', '#c68642', 'Levo recados do castelo o dia todo. Desculpe, estou com pressa!'],
        ['mor_queijo', 'Queijeira Olga', 'merchant', '#d8a02f', '#f1d6b8', 'Queijo curado por seis meses. Vale cada moeda.'],
        ['mor_maru', 'Marujo Caetano', 'fisher', '#2a6a9a', '#8d5524', 'O mar ensina paciência. E a dar nó, muito nó.'],
        ['mor_rede', 'Rendeira Jacinta', 'merchant', '#4aa8a0', '#a0662a', 'Minha mão conserta rede e faz renda. O ponto é quase o mesmo.'],
        ['mor_peixe', 'Peixeiro Dito', 'fisher', '#3a8a7a', '#c68642', 'Olha o peixe fresquinho! Hoje de manhã ainda nadava.'],
        ['mor_nomade', 'Nômade Yasmin', 'guide', '#c8782a', '#a0662a', 'A sombra das palmeiras vale mais que ouro ao meio-dia.'],
        ['mor_oleiro', 'Oleiro Rashid', 'merchant', '#b8602f', '#8d5524', 'Barro do oásis, sol do deserto e um pouco de capricho.'],
        ['mor_minero', 'Mineiro Gil', 'smith', '#6a5a4a', '#e0ac7a', 'Fim de turno. Agora é banho, sopa e cama.'],
        ['mor_pedra', 'Canteira Ruth', 'smith', '#8a6a4a', '#f1c27d', 'Cada pedra desta cidade passou pela mão da minha família.'],
        ['mor_curumim', 'Curumim Raoni', 'guide', '#d8602f', '#8d5524', 'Aposto que chego no totem antes de você!'],
        ['mor_artesa', 'Artesã Potira', 'merchant', '#c84a6a', '#8d5524', 'Faço colar de semente, cesto e cocar. Tudo com o que a selva dá.'],
        ['mor_tamara', 'Vendedor de Tâmaras', 'merchant', '#a8682a', '#5a3a1a', 'Tâmara doce, tâmara boa! Prove uma, a segunda você paga.'],
        ['mor_viajante', 'Viajante Samir', 'guide', '#7a8a4a', '#8d5524', 'Cheguei com a última caravana e ainda tenho areia nas botas.'],
        ['mor_ingrid', 'Ingrid', 'priest', '#8ab0d0', '#f1d6b8', 'Fogo aceso e meia de lã. O resto a gente resolve.'],
        ['mor_olaf', 'Lenhador Harald', 'farmer', '#a83a3a', '#f1d6b8', 'Lenha seca é o melhor presente que se dá no norte.'],
        ['mor_corvo', 'Acendedor de Lampiões', 'guide', '#4a4a6a', '#e0ac7a', 'Enquanto houver luz na rua, a névoa fica do lado de fora.'],
        ['mor_vela', 'Veleira Agnes', 'merchant', '#6a3a7a', '#f1c27d', 'Vela de cera, vela de cheiro e vela contra assombração.'],
        ['mor_pastora', 'Pastorinha Mel', 'farmer', '#d8a86a', '#f1c27d', 'Uma, duas, três... Ué, faltou uma ovelha!'],
        ['mor_elfa', 'Elfa Nimwe', 'wizard', '#4a9a7a', '#f1d6b8', 'As árvores daqui conhecem o nome de cada um de nós.'],
        ['mor_elfo', 'Elfo Thalan', 'guard', '#3a7a5a', '#f1d6b8', 'Ande sem pressa. Silvaluz mostra mais a quem olha devagar.'],
        ['mor_estaleiro', 'Carpinteira Naval Rute', 'smith', '#9a6a3a', '#c68642', 'Barco bom começa com madeira boa. E termina com café.']
    ];
    const NPCS = {};
    FOLK.forEach((f) => { NPCS[f[0]] = { name: f[1], group: 'npc', species: f[2], behavior: 'npc', w: 30, h: f[2] === 'wizard' ? 50 : f[2] === 'guard' || f[2] === 'priest' ? 46 : 44, hp: 0, maxHit: 0, xp: 0, c1: f[3], c2: f[4], lootStr: '', dialog: f[5], shopStr: '', desc: 'Morador do reino.', biome: 'Cidades' }; });
    function mergeFolk() { if (typeof npcDB === 'undefined') return; Object.keys(NPCS).forEach((k) => { if (!npcDB[k] || !npcDB[k].species) npcDB[k] = Object.assign({}, NPCS[k]); }); }

    /* ============================ FERRAMENTAS DE CIDADE ============================ */
    const ST = { c: 'cottage', t: 'townhouse', v: 'tavern', f: 'smithy', i: 'church', w: 'wizard_tower', g: 'watchtower', k: 'castle', m: 'windmill', b: 'barn', p: 'stone_house', l: 'longhouse', M: 'manor', h: 'cabin', T: 'tent' };
    const DOOR = { cottage: 52, townhouse: 56, tavern: 80, smithy: 105, church: 75, wizard_tower: 43, watchtower: 38, castle: 130, windmill: 55, barn: 74, stone_house: 56, longhouse: 75, manor: 92, cabin: 31, tent: 42 };
    const SB = () => (typeof SCALE_BUILD === 'number' ? SCALE_BUILD : 1.75);
    const cxOf = (o) => o.x + (o.w || 30) / 2, cyOf = (o) => o.y + (o.h || 30) / 2;
    const inR = (x, y, r) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
    const LOWID = /^(c7_|c5_rift|c6_|pkv_|pk_)/;
    const NONSOLID = { ground_item: 1, fishing_spot: 1, farm_plot: 1, rift_gate: 1, rift_next: 1, portal: 1, fire: 1, paint: 1, enemy: 1, npc: 1, house_door: 1 };

    function Town(idx, id, m, old, warn) {
        const W = m.width, H = m.height, b = M2.Builder(300 + idx, id, m.name, W, H, m.color, 90 + idx), T = { b, W, H, m, houses: [], ground: [], streets: [] };
        const plots = old.filter((o) => o.type === 'farm_plot').map((o) => o.id); let nv = idx;
        const force = { force: true }, on = { onPath: true };
        T.warn = (s) => warn.push(id + ': ' + s);
        /* chão que fica por baixo de tudo (terra batida, areia, neve pisada) */
        T.ground_ = (kind, x, y, w, h) => { const n = b.E.length; b.paint(kind, x, y, w, h); T.ground.push(...b.E.splice(n)); };
        /* rua reta de (x0,y0) a (x1,y1), com largura w */
        T.street = (x0, y0, x1, y1, w, kind) => { const hz = y0 === y1, a = Math.min(x0, x1), c = Math.min(y0, y1); if (hz) b.paint(kind || STONE, a, y0 - w / 2, Math.abs(x1 - x0), w, true); else b.paint(kind || STONE, x0 - w / 2, c, w, Math.abs(y1 - y0), true); T.streets.push({ hz, x0: a, y0: c, x1: Math.max(x0, x1), y1: Math.max(y0, y1), w }); };
        T.plaza = (x, y, w, h, kind) => b.paint(kind || STONE, x, y, w, h, true);
        /* coisa solta no chão: d(tipo, x, y da base, opções) — a base é onde ela encosta no chão */
        T.d = (kind, x, base, o) => { const s = M2.dsz(kind), e = b.decor(kind, x, base - s[1], Object.assign({}, on, force, o)); if (e && o && o.v) e.v = o.v; return e; };
        /* igual, mas só se couber */
        T.try = (kind, x, base, o) => { const s = M2.dsz(kind); return b.decor(kind, x, base - s[1], Object.assign({ pad: 5 }, o)); };
        /* morador: no ponto pedido ou no lugar livre mais próximo (nunca fica sem nascer) */
        T.npc = (key, x, y, name, walk, pad) => {
            const nm = name || (npcDB[key] || {}).name || key; let e = null;
            if (walk) e = b.npc(key, x - 15, y - 44, nm, force);
            for (let r = 0; r < 400 && !e; r += 14) for (let a = 0; a < (r ? 14 : 1) && !e; a++) e = b.npc(key, x - 15 + Math.cos(a / 14 * 6.283 + 1.57) * r, y - 44 + Math.sin(a / 14 * 6.283 + 1.57) * r, nm, { pad: pad === undefined ? 10 : pad });
            if (!e) { e = b.npc(key, x - 15, y - 44, nm, force); T.warn('morador sem lugar livre: ' + nm); }
            if (walk) { e.walk = [[x, y]].concat(walk).map((p) => Math.round(p[0]) + ',' + Math.round(p[1])).join(';'); }
            return e;
        };
        /* casa pela porta: base = linha do chão, x = canto esquerdo */
        T.house = (st, x, base, o) => {
            o = o || {}; const style = ST[st] || st, s = M2.bsz(style), e = b.house(style, x, base - s[1], force); e.v = o.v !== undefined ? o.v : (nv++ % 5); if (!e.v) delete e.v; if (o.sign) e.sign = o.sign; if (o.name) e.name = o.name;
            const dx = x + DOOR[style] * SB(); T.houses.push(e);
            if (o.to) b.paint(o.pathKind || T.pathKind || DIRT, dx - 24, base - 4, 48, o.to - base + 8, true);
            if (st === 'f') {   // ferraria completa: a fornalha e a bigorna são as da própria forja
                if (o.forge !== false) { b.E.push({ id: b.nid(), type: 'furnace', name: 'Fornalha', x: Math.round(x + 37), y: base + 10 - 72, w: 48, h: 72, active: true }, { id: b.nid(), type: 'anvil', name: 'Bigorna', x: Math.round(x + 90), y: base + 12 - 39, w: 46, h: 39, active: true }); b.occAdd({ x: x + 30, y: base - 20, w: 110, h: 36, t: 'res' }); }
            }
            if (o.npc) T.npc(o.npc[0], dx + (o.npc[2] || 46), base + 24, o.npc[1]);
            if (o.pots !== false && st !== 'T') [dx - 24 - 34, dx + 27].forEach((px, i) => { if (!(o.npc && i)) T.try('planter', px, base + 9, { onPath: true, pad: 2 }); });
            return { e, dx };
        };
        T.bank = (x, base, w) => { const e = b.bank(x, base - 48, force); e.w = w || 130; b.occAdd({ x: x - 6, y: base - 112, w: e.w + 12, h: 124, t: 'bank' }); T.d('lamp', x - 24, base + 8); T.d('lamp', x + e.w + 4, base + 8); return e; };
        const itemW = (it) => (it.bank ? 130 : it.gap !== undefined ? it.gap : M2.bsz(ST[it.s] || it.s)[0]);
        /* fileira de construções ao norte de uma rua, todas de frente para ela, com o espaço que sobra repartido entre elas.
           base = linha das fachadas; to = borda da rua (as portas ganham uma entradinha até lá) */
        T.row = (base, x0, x1, to, items, o) => {
            o = o || {}; items = items.map((it) => (typeof it === 'string' ? { s: it } : it)); const sum = items.reduce((a, it) => a + itemW(it), 0), n = items.length;
            let gap = (x1 - x0 - sum) / Math.max(1, n + (o.tight ? -1 : 0)); if (gap < 8) T.warn('fileira apertada em ' + x0 + ',' + base + ' (sobra ' + Math.round(gap) + ')'); gap = Math.max(6, gap);
            let x = x0 + (o.tight ? 0 : gap / 2); const spots = [];
            for (const it of items) {
                const w = itemW(it), h = it.bank ? 110 : it.gap !== undefined ? 0 : M2.bsz(ST[it.s] || it.s)[1], up = it.up !== undefined ? it.up : (it.bank || it.gap !== undefined ? 0 : Math.round(b.rnd() * 10)); let g = 0;
                while (h && g < 260 && b.occHit(x, base - up - h * 0.8, w, h * 0.8 + 8, 4, -9999, true)) { x += 10; g += 10; }
                if (x + w > x1 + 60) T.warn((it.s || 'banco') + ' passou do fim da fileira em ' + Math.round(x) + ',' + base);
                if (it.bank) T.bank(x, base, 130); else if (it.gap === undefined) T.house(it.s, Math.round(x), base - up, Object.assign({ to }, it));
                if (it.fn) it.fn(x, base); spots.push([x - gap, x]); x += w + gap;
            }
            // vãos entre as casas
            const G = o.fill || T.fill || ['bush', 'barrel', 'woodpile', 'hedge', 'crates', 'flowers'];
            for (const s of spots) { const wv = s[1] - s[0]; if (wv < 34) continue; const k = G[Math.floor(b.rnd() * G.length)], sz = M2.dsz(k); if (sz[0] <= wv - 8) T.try(k, s[0] + (wv - sz[0]) / 2, base - 2 - b.rnd() * 8, { pad: 3 }); }
        };
        /* chafariz grande no centro (cx = meio, base = chão) */
        T.fountain = (cx, base, w) => { w = w || 150; const h = Math.round(w * 74 / 84); return b.decor('fountain', cx - w / 2, base - h, Object.assign({ size: [w, h] }, on, force)); };
        T.stall = (v, x, base, seller) => { const e = b.house('market', x, base - M2.bsz('market')[1], force); e.v = v; e.name = ['', 'Barraca de Frutas', 'Barraca de Peixes', 'Barraca de Pães e Queijos', 'Barraca de Tecidos', 'Barraca de Flores', 'Barraca de Poções'][v] || e.name; if (seller) T.npc(seller[0], x + (seller[2] || 78), base + 48, seller[1], null, 2); return e; };
        T.bunting = (x, base, w, v) => { const e = b.decor('bunting', x, base - 109, Object.assign({ size: [w || 221, 109], noocc: true }, on, force)); if (v) e.v = v; return e; };
        T.arch = (cx, base) => b.decor('flowerarch', cx - 68, base - 120, Object.assign({ noocc: true }, on, force));
        T.pen = (x, y, nx, ny, gate, mobs) => { const w = nx * 104, h = ny * 104; b.fenceRect(x, y, w, h, gate); (mobs || []).forEach((q) => b.mobs(q[0], q[1], [x + 26, y + 40, x + w - 60, y + h - 60], { margin: 30, pad: 8 })); };
        T.plots = (x, y, cols, n) => { for (let i = 0; i < n; i++) { const e = b.plot(x + (i % cols) * 62, y + Math.floor(i / cols) * 52, force); const id0 = plots.shift(); if (id0 !== undefined) e.id = id0; } };   // mesmos ids: a plantação de quem já plantou continua lá
        T.water = (cx, cy, rx, ry) => b.lake(cx, cy, rx, ry, { irr: 0.18 });
        /* postes ao longo das ruas */
        T.lamps = (step) => {
            const ok = (x, y) => !b.mask.hit(PATH, x - 10, y - 3, 20, 3) && !b.occHit(x - 11, y - 74, 22, 76, 2, 2) && !b.mask.hit(WATER, x - 30, y - 20, 60, 30) && x > 30 && y > 60 && x < W - 30 && y < H - 20;
            T.streets.forEach((s) => { if (s.hz) for (let x = s.x0 + step * 0.4; x < s.x1 - 20; x += step) { const y = Math.ceil((s.y0 + s.w / 2) / 20) * 20 + 5; if (ok(x, y)) T.d('lamp', x - 10, y); } else for (let y = s.y0 + step * 0.6, k = 0; y < s.y1 - 20; y += step, k++) { const x = k % 2 ? Math.floor((s.x0 - s.w / 2) / 20) * 20 - 11 : Math.ceil((s.x0 + s.w / 2) / 20) * 20 + 11; if (ok(x, y)) T.d('lamp', x - 10, y); } });
        };
        /* enfeites encostados na beira das ruas, do lado oposto às casas */
        T.verge = (kinds, step) => T.streets.forEach((s) => { if (!s.hz) return; for (let x = s.x0 + step * 0.75; x < s.x1 - 40; x += step * (0.8 + b.rnd() * 0.5)) { const k = kinds[Math.floor(b.rnd() * kinds.length)], z = M2.dsz(k); T.try(k, x, Math.ceil((s.y0 + s.w / 2) / 20) * 20 + z[1] * 0.5 + 3, { pad: 8 }); } });
        T.green = (nt, v, o) => { o = o || {}; const R = o.reg || [70, 70, W - 70, H - 70]; b.forest(nt, R, { v, pad: 8 }); b.decors('flowers', o.f === undefined ? 34 : o.f, R); b.decors('bush', o.b === undefined ? 14 : o.b, R, { pad: 8 }); (o.more || []).forEach((q) => b.decors(q[0], q[1], q[2] || R, q[3])); };
        return T;
    }

    /* ============================ AS CIDADES ============================ */
    const H = {};   // id -> { area?, keep?, border?, build(T) }

    /* Vila de Aldeburgo: vila camponesa. Praça com feira no cruzamento, rua de cima com casas e taverna, bairro da igreja ao sul e fazenda a sudeste */
    H.lumbridge = { build(T) {
        const b = T.b; T.fill = ['bush', 'barrel', 'woodpile', 'hedge', 'flowerbed'];
        T.street(0, 700, 2000, 700, 100, DIRT); T.street(1000, 0, 1000, 1400, 100, DIRT);
        T.street(60, 350, 1940, 350, 80, DIRT); T.street(250, 350, 250, 1130, 70, DIRT); T.street(1660, 350, 1660, 700, 70, DIRT);
        T.street(60, 1130, 1000, 1130, 80, DIRT); T.street(1000, 1060, 1900, 1060, 70, DIRT);
        T.plaza(700, 440, 600, 320); b.reserve(1385, 762, 90, 104); T.fountain(1000, 610, 160);
        T.stall(1, 722, 590, ['merchant_base', 'Mercador']); T.stall(5, 1124, 590, ['mor_nina', null]);
        T.bunting(716, 720, 221, 1); T.bunting(1064, 720, 221, 1);
        T.row(296, 60, 940, 312, [{ s: 't', sign: 'livro', v: 1 }, { s: 'c', v: 0 }, { s: 't', sign: 'tesoura', v: 4 }, { s: 'p', v: 1 }]);
        T.row(296, 1060, 1940, 312, [{ s: 'v', v: 0, npc: ['barkeep_npc', 'Taverneiro'] }, { s: 't', sign: 'cama', v: 2 }, { s: 'c', sign: 'pao', v: 1, npc: ['mor_bento'] }]);
        T.row(636, 295, 690, 650, [{ bank: 1 }, { s: 't', sign: 'espada', v: 2 }], { tight: 1 });
        T.row(636, 1320, 1615, 650, [{ s: 'f', npc: ['smith_npc', 'Ferreiro', -120] }]); T.row(636, 1705, 1940, 650, [{ s: 'c', v: 2 }]);
        T.row(1076, 52, 214, 1090, [{ s: 'h', v: 1 }]); T.row(1076, 295, 940, 1090, [{ s: 'i', npc: ['priest_npc', 'Sacerdote'], v: 0 }, { s: 'm' }]);
        b.cauldron(570, 1040, { force: true });
        // fazenda
        T.row(1011, 1070, 1270, 1025, [{ s: 'c', v: 0 }]); T.d('veggies', 1080, 830); T.plots(1310, 880, 3, 6); T.d('scarecrow', 1505, 975); T.row(1011, 1560, 1900, 1025, [{ s: 'b', npc: ['farmer_npc', 'Fazendeiro'] }]);
        T.d('wheelbarrow', 1515, 1020); T.d('haystack', 1850, 1008); T.d('haystack', 1868, 1030);
        T.pen(1076, 1120, 4, 2, { side: 't', at: 1284, len: 110 }, [['cow_base', 5]]); T.pen(1520, 1120, 4, 2, { side: 't', at: 1728, len: 110 }, [['sheep_base', 4], ['pig_base', 1]]);
        b.mobs('chicken_base', 4, [1090, 780, 1600, 860], { margin: 30, pad: 6 });
        // pátios e enfeites
        T.d('clothesline', 90, 620); T.d('veggies', 100, 820); T.d('veggies', 100, 890); T.d('well', 420, 830); T.try('clothesline', 520, 800); T.d('noticeboard', 1330, 765); T.d('bench', 850, 748); T.d('bench', 1090, 748); T.d('statue', 1236, 752); T.d('banner', 940, 440, { v: 1 }); T.d('banner', 1030, 440, { v: 1 });
        b.item('Coins', 1000, 660, 5);
        T.npc('guide_npc', 890, 640, 'Guia Aldeão'); T.npc('guard_npc', 1290, 690, 'Guarda Real');
        T.npc('mor_tonho', 160, 1130, null, [[900, 1130], [250, 1130], [250, 700], [640, 700], [250, 700], [250, 1130]]); T.npc('mor_clara', 1100, 350, null, [[1840, 350], [1660, 350], [1660, 690], [1340, 690], [1660, 690], [1660, 350]]);
        T.lamps(300); T.verge(['hedge', 'bench', 'flowerbed', 'planter'], 230);
        T.green(26, () => (b.rnd() < 0.7 ? 0 : 2), { more: [['stump', 3], ['mushrooms', 5]] }); b.forest(14, [60, 1190, 940, 1340], { v: () => 0, pad: 8 });
        b.mobs('slime_base', 2, [80, 1200, 900, 1350]); b.mobs('goblin_base', 3, [60, 1210, 900, 1350]); b.mobs('rabbit_base', 6, [60, 760, 940, 1350]);
    } };

    /* Vila Real: capital. Castelo sobre a praça real, ruas de sobrados, feira ao sul e o bairro do mago e da igreja */
    H.vila_real = { build(T) {
        const b = T.b; T.pathKind = STONE; T.fill = ['hedge', 'flowerbed', 'planter', 'barrel'];
        T.street(0, 700, 1800, 700, 100); T.street(900, 740, 900, 1300, 110); T.street(60, 360, 640, 360, 80); T.street(1160, 360, 1740, 360, 80); T.street(610, 360, 610, 700, 70); T.street(1190, 360, 1190, 700, 70);
        T.street(170, 1040, 900, 1040, 80); T.street(900, 1140, 1740, 1140, 80);
        T.plaza(640, 400, 520, 260); T.house('k', 672, 410, { v: 0, to: 420, pots: false, name: 'Castelo Real' }); T.fountain(900, 610, 170);
        [[660, 480], [1090, 480]].forEach((p) => T.d('flowerbed', p[0] - 14, p[1])); T.d('statue', 680, 640); T.d('statue', 1070, 640); T.d('bench', 770, 645); T.d('bench', 975, 645); T.d('flagpole', 640, 440, { v: 1 }); T.d('flagpole', 1120, 440, { v: 2 });
        T.row(306, 45, 590, 320, [{ s: 't', v: 2, sign: 'livro' }, { s: 'c', v: 1 }], {}); T.row(306, 1210, 1755, 320, [{ s: 't', v: 3, sign: 'lua' }, { s: 't', v: 1, sign: 'cama' }]);
        T.row(636, 45, 565, 650, [{ s: 'v', v: 2, npc: ['barkeep_npc', 'Taverneira Berta'] }, { bank: 1 }]); T.row(636, 1235, 1755, 650, [{ s: 'f', npc: ['smith_npc', 'Mestre Ferreiro Gorm', -120] }, { s: 't', v: 4, sign: 'espada' }]);
        T.row(986, 170, 830, 1000, [{ s: 'c', v: 3, sign: 'pao', npc: ['mor_queijo'] }, { s: 't', v: 0 }, { s: 'p', v: 2, sign: 'tecido' }]);
        T.row(1086, 965, 1755, 1100, [{ s: 'w', npc: ['wizard_npc', 'Maga Isolda'], v: 0 }, { s: 'i', v: 0, npc: ['priest_npc', 'Padre Anselmo'] }, { s: 'p', v: 1, sign: 'pocao' }]);
        b.enchant(1130, 1050, { force: true }); b.cauldron(1690, 1040, { force: true });
        // feira
        T.plaza(180, 1080, 660, 170); T.stall(1, 196, 1200, ['merchant_base', 'Mercadora Elda', 78]); T.stall(3, 390, 1200); T.stall(4, 575, 1200, ['merchant_base', 'Mercador Zahir', 78]); T.stall(5, 760, 1200); T.bunting(200, 1075, 221, 1); T.bunting(600, 1075, 221, 1);
        T.d('banner', 832, 690, { v: 2 }); T.d('banner', 945, 690, { v: 2 }); T.d('noticeboard', 1000, 800); T.d('well', 1280, 830); T.try('clothesline', 1400, 830); T.try('clothesline', 640, 795); T.d('barrel', 1010, 1230); T.d('crates', 1050, 1236);
        b.fire(1560, 830, { force: true }); T.d('tavtable', 180, 800); T.d('tavtable', 268, 806);
        T.npc('guide_npc', 960, 690, 'Guia de Vila Real'); T.npc('guard_npc', 70, 640, 'Guarda do Portão Oeste'); T.npc('guard_npc', 1745, 640, 'Guarda do Portão Leste'); T.npc('guard_npc', 850, 440, 'Capitão Reinaldo'); T.npc('guard_npc', 950, 440, 'Sentinela Real');
        T.npc('mor_pajem', 900, 450, null, [[900, 480], [752, 480], [752, 690], [620, 690], [620, 370], [150, 370], [620, 370], [620, 690], [752, 690], [752, 480]]); T.npc('mor_dama', 1000, 1140, null, [[1700, 1140]]); T.npc('mor_vigia', 1200, 700, null, [[1700, 700], [1190, 700], [1190, 370], [1700, 370], [1190, 370]]);
        T.lamps(280); T.verge(['hedge', 'bench', 'flowerbed', 'planter', 'bush'], 210); T.green(30, () => (b.rnd() < 0.6 ? 0 : 2));
    } };

    /* Porto de Marés: calçadão do cais com feira de peixe, rua do comércio e ruelas de pescadores */
    H.porto_mares = { keep: [[0, 895, 1800, 405]], build(T) {
        const b = T.b; T.fill = ['barrel', 'crates', 'netrack', 'planter', 'flowers']; T.pathKind = SANDL;
        T.street(900, 0, 900, 900, 100); T.street(120, 290, 1690, 290, 80); T.street(0, 620, 1700, 620, 90); T.street(330, 290, 330, 760, 70); T.street(1450, 290, 1450, 760, 70);
        T.plaza(110, 760, 1580, 130); T.plaza(845, 880, 110, 130);
        T.row(236, 120, 840, 250, [{ s: 'c', v: 1 }, { s: 'h', v: 2 }, { s: 'c', v: 3 }]); T.row(236, 960, 1690, 250, [{ s: 'c', v: 2, sign: 'tesoura' }, { s: 'h', v: 1 }, { s: 'c', v: 0 }]);
        T.row(561, 95, 290, 575, [{ s: 'c', v: 0, npc: ['priest_npc', 'Irmã Maris'] }]); T.row(561, 375, 840, 575, [{ bank: 1 }, { s: 't', v: 2, sign: 'peixe' }], {}); T.row(561, 955, 1405, 575, [{ s: 'v', v: 2, npc: ['barkeep_npc', 'Taverneiro Zeca'] }]); T.row(561, 1492, 1715, 575, [{ s: 't', v: 1, sign: 'cama' }]);
        T.stall(2, 440, 850, ['mor_peixe', null]); T.stall(2, 120, 850, ['merchant_base', 'Mercador de Redes']); T.stall(1, 1010, 850, ['mor_rede', null]); T.house('f', 1200, 850, { npc: ['smith_npc', 'Ferreiro Naval Bruno', 50], pots: false });
        T.fountain(705, 865, 140); T.d('noticeboard', 760, 745);
        ['crates', 'barrel', 'netrack', 'crates', 'barrel'].forEach((k, i) => T.try(k, 130 + i * 24 + (i > 1 ? 1330 : 0) + i * 40, 880, { onPath: true })); T.d('bench', 785, 882); T.d('flagpole', 965, 745, { v: 2 }); T.d('flagpole', 700, 745, { v: 2 });
        T.npc('guard_npc', 985, 790, 'Capitão do Porto'); T.npc('fisher_npc', 420, 885, 'Pescadora Nalu'); T.npc('fisher_npc', 1140, 885, 'Mestre Pescador Osvaldo'); T.npc('guide_npc', 850, 700, 'Guia do Porto');
        T.npc('mor_maru', 450, 890, null, [[600, 890]]); T.npc('mor_clara', 1000, 290, null, [[1650, 290], [1450, 290], [1450, 620], [1000, 620], [1450, 620], [1450, 290]]);
        T.lamps(290); T.verge(['flowerbed', 'bench', 'planter', 'barrel'], 250); T.green(12, () => 2, { b: 8, f: 22, more: [['palm', 16], ['boulder', 5]] });
    } };

    /* Oásis de Azahar: casas e tendas coloridas em volta da lagoa, bazar na sombra das palmeiras */
    H.oasis = { keep: [[530, 170, 540, 280]], build(T) {
        const b = T.b; T.fill = ['jars', 'crates', 'barrel', 'planter']; T.pathKind = SANDL;
        T.street(0, 550, 1500, 550, 90); T.street(1200, 0, 1200, 960, 90, SANDL); T.street(150, 930, 1480, 930, 80, SANDL); T.street(330, 270, 330, 930, 70, SANDL); T.street(60, 270, 480, 270, 70, SANDL);
        T.plaza(560, 460, 500, 230);
        T.row(228, 75, 500, 242, [{ s: 'p', v: 3 }, { s: 'c', v: 1, npc: ['fisher_npc', 'Pescador Hamid'] }]); T.row(491, 75, 290, 505, [{ s: 'p', v: 1, npc: ['priest_npc', 'Sacerdotisa Amara'] }]); T.row(491, 375, 545, 505, [{ bank: 1 }], { tight: 1 });
        T.row(300, 1255, 1530, 314, [{ s: 'p', v: 2 }], {}); T.street(1200, 330, 1530, 330, 60, SANDL);
        T.row(880, 60, 290, 890, [{ s: 'T', v: 1 }]); T.row(880, 385, 1150, 890, [{ s: 'p', v: 1, sign: 'pocao' }, { s: 'v', v: 1, npc: ['barkeep_npc', 'Taverneiro Khalil'] }, { s: 'T', v: 2 }]); T.row(880, 1255, 1540, 890, [{ s: 'f', npc: ['smith_npc', 'Ferreiro Tariq', -120] }]);
        b.cauldron(600, 860, { force: true }); T.stall(4, 585, 660, ['merchant_base', 'Mercadora Samira']); T.stall(1, 880, 660, ['mor_tamara', null]); T.d('well', 790, 640); T.bunting(560, 520, 221, 1); T.bunting(845, 520, 221, 1);
        T.d('jars', 770, 700); T.d('brazier', 535, 480); T.d('brazier', 1075, 480); T.d('cart', 950, 1020); T.d('flagpole', 1250, 640, { v: 5 }); T.d('jars', 1330, 640); T.house('T', 90, 715, { v: 3, pots: false }); T.d('campfire', 250, 760); [[500, 215], [610, 165], [770, 150], [960, 160], [1090, 240], [1085, 395], [470, 400], [1480, 450], [80, 640]].forEach((p) => T.d('palm', p[0], p[1]));
        T.npc('guide_npc', 850, 560, 'Guia Nômade'); T.npc('guard_npc', 1010, 500, 'Guarda do Oásis'); T.npc('mor_oleiro', 1390, 650);
        T.npc('mor_nomade', 1190, 940, null, [[200, 940], [330, 940], [330, 280], [120, 280], [330, 280], [330, 940]]); T.npc('mor_viajante', 80, 550, null, [[1180, 550], [1200, 100], [1200, 550]]);
        T.lamps(300); T.verge(['jars', 'bench', 'planter', 'crates'], 260); T.green(0, () => 0, { b: 6, f: 20, more: [['palm', 24], ['boulder', 3, null, { tone: 'sand' }], ['cactus', 5]] });
    } };

    /* Pedralta: cidade mineira. Rua da forja que desce da mina, armazéns, vila dos mineiros e a capela */
    H.pedralta = { keep: [[780, 0, 270, 250]], build(T) {
        const b = T.b; T.fill = ['crates', 'barrel', 'woodpile', 'boulder']; T.pathKind = STONE;
        T.street(900, 220, 900, 1300, 110); T.street(120, 350, 1640, 350, 80); T.street(120, 650, 1800, 650, 100); T.street(120, 1010, 1640, 1010, 80); T.street(180, 350, 180, 1010, 70);
        T.plaza(636, 600, 528, 270); T.fountain(900, 845, 150);
        T.row(296, 120, 780, 310, [{ s: 'p', v: 1 }, { s: 'h', v: 3 }, { s: 'p', v: 2 }]); T.row(296, 1040, 1640, 310, [{ s: 'p', v: 3, sign: 'cama' }, { s: 'h', v: 1 }, { s: 'h', v: 2 }]);
        T.row(586, 225, 690, 600, [{ s: 'f', npc: ['smith_npc', 'Mestre Fundidor Borin', -120] }, { bank: 1 }]); T.row(586, 965, 1640, 600, [{ s: 'v', v: 1, npc: ['barkeep_npc', 'Taverneiro Olaf'] }, { s: 't', v: 4, sign: 'bigorna' }]);
        T.row(956, 225, 625, 970, [{ s: 't', v: 1, sign: 'espada' }, { s: 'h', v: 1 }]); T.row(956, 1185, 1650, 970, [{ s: 'p', v: 2, sign: 'pocao' }, { s: 't', v: 2 }]);
        T.row(1230, 130, 830, 1240, [{ s: 'h', v: 1 }, { s: 'p', v: 0 }, { s: 'h', v: 2 }]); T.street(120, 1245, 860, 1245, 34, DIRT); T.row(1230, 1200, 1700, 1240, [{ s: 'h', v: 3 }, { s: 'p', v: 3, npc: ['priest_npc', 'Irmão Matias'] }]);
        T.stall(1, 648, 800, ['merchant_base', 'Mercadora Hilda', 78]); T.stall(3, 998, 800, ['merchant_base', 'Mercador Dorn', 78]); T.d('bench', 700, 868); T.d('bench', 1040, 868); T.bunting(640, 660, 221, 1); T.bunting(939, 660, 221, 1);
        b.rock('rock_iron', 1120, 90); b.rock('rock_coal', 1200, 130); T.d('cart', 1060, 305); T.d('wheelbarrow', 700, 440); T.d('brazier', 832, 300); T.d('brazier', 960, 300); T.d('crates', 740, 200); T.d('noticeboard', 1190, 765); T.d('flagpole', 575, 770, { v: 1 });
        T.npc('guide_npc', 900, 640, 'Guia de Pedralta'); T.npc('guard_npc', 820, 1240, 'Guarda do Portão Sul'); T.npc('guard_npc', 1600, 720, 'Guarda do Portão Leste'); T.npc('guard_npc', 990, 290, 'Guarda da Mina'); T.npc('farmer_npc', 480, 1100, 'Velho Minério');
        T.npc('mor_minero', 900, 270, null, [[900, 350], [180, 350], [180, 1010], [900, 1010], [900, 885], [815, 885], [815, 660], [180, 650], [180, 350], [900, 350]]); T.npc('mor_pedra', 960, 1010, null, [[1600, 1010]]);
        T.lamps(270); T.verge(['bench', 'barrel', 'crates', 'planter', 'boulder'], 240); T.green(14, () => 1, { b: 8, f: 14, more: [['boulder', 12]] });
    } };

    /* Vila do Farol: rua do cais ao longo do mar, farol na ponta e casinhas coloridas */
    H.vila_farol = { keep: [[0, 0, 342, 1300]], build(T) {
        const b = T.b; T.fill = ['barrel', 'crates', 'netrack', 'planter', 'flowerbed']; T.pathKind = SANDL;
        T.street(400, 100, 400, 1230, 90); T.street(400, 650, 1800, 650, 90); T.street(400, 330, 1640, 330, 80); T.street(900, 650, 900, 1300, 90); T.street(400, 1000, 1640, 1000, 80); T.street(1500, 330, 1500, 1000, 70);
        T.plaza(636, 690, 528, 215);
        T.house('g', 455, 285, { v: 0, to: 295, npc: ['npc_marina', null], pots: false, name: 'Farol' }); T.row(276, 640, 1640, 290, [{ s: 'c', v: 1 }, { s: 'c', v: 3, sign: 'flor' }, { s: 'h', v: 2 }, { s: 'c', v: 2 }]);
        T.row(591, 460, 860, 605, [{ bank: 1 }, { s: 'c', v: 0, sign: 'peixe' }]); T.row(591, 900, 1455, 605, [{ s: 'v', v: 2, npc: ['npc_nuno', null] }, { s: 't', v: 1, sign: 'cama' }]);
        T.row(946, 455, 632, 960, [{ s: 'h', v: 2, sign: 'pocao' }]); T.row(946, 1185, 1455, 960, [{ s: 'f', npc: ['npc_dalva', null, -120] }]); T.row(1235, 460, 840, 1250, [{ s: 'c', v: 3 }, { s: 'h', v: 1 }]); T.row(1235, 970, 1640, 1250, [{ s: 'p', v: 3 }, { s: 'h', v: 3 }, { s: 'c', v: 1 }]);
        T.street(400, 1258, 1640, 1258, 28, SANDL); b.cauldron(660, 910, { force: true });
        T.fountain(900, 875, 150); T.stall(2, 648, 830, ['npc_italo', null, 78]); T.stall(5, 998, 830, ['mor_nina', null, 78]); T.bunting(640, 690, 221, 2); T.bunting(939, 690, 221, 2); T.d('noticeboard', 1180, 755);
        T.d('netrack', 465, 440); T.d('crates', 470, 780); T.d('barrel', 540, 785); T.d('netrack', 465, 1120); T.d('flagpole', 470, 1100, { v: 2 }); T.d('bench', 1010, 615); b.fire(1250, 1090, { force: true }); T.d('cart', 1150, 1110);
        T.npc('npc_lucia', 1010, 660); T.npc('npc_joaquim', 372, 980); T.npc('mor_maru', 400, 1200, null, [[400, 200]]); T.npc('mor_dama', 960, 1000, null, [[1500, 1000], [1500, 330], [700, 330], [1500, 330], [1500, 1000]]);
        T.lamps(280); T.verge(['flowerbed', 'bench', 'planter', 'barrel'], 250); T.green(10, () => 2, { b: 10, f: 26, reg: [440, 60, 1740, 1240], more: [['palm', 16, [440, 60, 1740, 1240]]] });
    } };

    /* Aldeia de Yara: malocas em roda do terreiro com totem e fogueira, trilhas de terra e roça */
    H.aldeia_yara = { keep: [[40, 830, 520, 360]], build(T) {
        const b = T.b; T.fill = ['jars', 'woodpile', 'bush', 'planter'];
        b.road([[1800, 650], [430, 650]], 90, { amp: 20 }); T.streets.push({ hz: true, x0: 430, y0: 650, x1: 1650, y1: 650, w: 120 }); T.street(300, 360, 1560, 360, 70, DIRT); T.street(900, 360, 900, 1010, 80, DIRT); T.street(600, 1010, 1560, 1010, 70, DIRT); T.street(1420, 360, 1420, 1010, 70, DIRT);
        T.plaza(660, 480, 480, 330, DIRT);
        T.row(312, 320, 1580, 326, [{ s: 'l', v: 1 }, { s: 'h', v: 1, npc: ['npc_iara', null] }, { s: 'l', v: 3 }, { s: 'h', v: 2 }]); T.row(585, 1140, 1385, 600, [{ s: 'h', v: 2, sign: 'pocao', npc: ['npc_moema', null] }]); T.row(585, 380, 660, 600, [{ s: 'l', v: 2, npc: ['npc_jacira', null], name: 'Maloca da Anciã' }]);
        T.row(962, 960, 1385, 976, [{ s: 'l', v: 0 }]); T.row(962, 1450, 1640, 976, [{ s: 'h', v: 1 }]); T.row(962, 560, 860, 976, [{ s: 'h', v: 3 }]); T.bank(690, 800, 130);
        T.d('totem', 870, 610); b.fire(900, 700, { force: true }); T.d('bench', 790, 720); T.d('bench', 970, 720); T.d('totem', 676, 560); T.d('totem', 1090, 560); T.stall(4, 965, 820, ['npc_tiberio', null]); T.bunting(700, 500, 221, 3); T.bunting(900, 500, 221, 3);
        b.cauldron(1330, 560, { force: true }); b.furnace(1500, 540, { force: true }); T.plots(120, 420, 4, 4); T.d('scarecrow', 380, 480); T.d('veggies', 120, 580); T.d('jars', 1190, 720); T.d('brazier', 1660, 560); T.d('brazier', 1660, 760); T.d('netrack', 590, 900);
        T.npc('npc_ubirata', 1600, 720); T.npc('mor_artesa', 1240, 740); T.npc('mor_curumim', 900, 850, null, [[900, 760], [860, 650], [770, 640], [770, 530], [1040, 530], [1040, 650], [1420, 650], [1420, 1000], [900, 1000]]); T.npc('mor_tonho', 440, 360, null, [[1500, 360]]);
        T.lamps(420); T.verge(['bush', 'jars', 'planter'], 260); T.green(46, () => (b.rnd() < 0.6 ? 0 : 1), { b: 16, f: 34, more: [['palm', 12], ['mushrooms', 8]] });
    } };

    /* Sol-Poente: bazar na praça do chafariz, casas coloridas de barro e curral da caravana */
    H.sol_poente = { build(T) {
        const b = T.b; T.fill = ['jars', 'crates', 'barrel', 'planter']; T.pathKind = SANDL;
        T.street(900, 0, 900, 1000, 90, SANDL); T.street(150, 350, 1640, 350, 80, SANDL); T.street(150, 670, 1640, 670, 90, SANDL); T.street(150, 1000, 1500, 1000, 80, SANDL); T.street(330, 350, 330, 1000, 70, SANDL); T.street(1430, 670, 1430, 1000, 70, SANDL);
        T.plaza(636, 540, 528, 360); T.fountain(900, 805, 150);
        T.row(296, 140, 690, 310, [{ s: 'p', v: 1 }, { s: 'c', v: 2, sign: 'pao' }]); T.row(611, 130, 290, 625, [{ s: 'T', v: 1 }]); T.row(611, 375, 640, 625, [{ bank: 1 }], {}); T.row(611, 1175, 1660, 625, [{ s: 'v', v: 1, npc: ['npc_salma', null] }, { s: 'c', v: 1 }]);
        T.row(946, 375, 630, 960, [{ s: 'p', v: 3, sign: 'tecido' }]); T.row(946, 1146, 1400, 960, [{ s: 'f', npc: ['npc_baruk', null, -120] }]); T.row(1235, 130, 850, 1250, [{ s: 'M', v: 1, npc: ['npc_nadira', null] }, { s: 'p', v: 2 }]); T.row(1235, 930, 1480, 1250, [{ s: 'c', v: 3 }, { s: 'p', v: 1 }]);
        T.street(140, 1252, 1500, 1252, 32, SANDL); T.pen(1140, 100, 4, 2, { side: 'b', at: 1350, len: 110 }, [['cow_base', 2]]); T.npc('npc_kofi', 1420, 350);
        T.stall(4, 648, 700, ['npc_zuri', null, 78]); T.stall(1, 998, 700, ['mor_tamara', null, 78]); T.stall(3, 648, 880); T.stall(6, 998, 880); T.bunting(640, 575, 221, 1); T.bunting(939, 575, 221, 1);
        T.d('well', 1520, 860); T.d('haystack', 1580, 300); T.d('cart', 1580, 370); T.d('jars', 1130, 730); T.d('brazier', 822, 880); T.d('brazier', 940, 880); T.d('flagpole', 1470, 1190, { v: 5 }); T.d('noticeboard', 580, 780); T.house('T', 1510, 1180, { v: 3, pots: false }); T.d('campfire', 1660, 1190);
        T.npc('npc_amani', 1590, 1000); T.npc('mor_viajante', 900, 60, null, [[900, 640], [1600, 640], [1430, 670], [1430, 1000], [330, 1000], [330, 350], [900, 350]]); T.npc('mor_nomade', 180, 670, null, [[640, 670]]);
        T.lamps(300); T.verge(['jars', 'bench', 'planter', 'crates'], 260); T.green(0, () => 0, { b: 6, f: 20, more: [['palm', 20], ['deadtree', 4], ['cactus', 8], ['boulder', 5, null, { tone: 'sand' }]] });
    } };

    /* Invernia: salão do Jarl no alto da praça, casas compridas ao longo das ruas, lago com pesca e braseiros acesos */
    H.invernia = { keep: [[1340, 180, 360, 220]], build(T) {
        const b = T.b; T.fill = ['woodpile', 'barrel', 'crates', 'icespire']; T.pathKind = SNOWP;
        T.street(0, 650, 1800, 650, 90, SNOWP); T.street(900, 0, 900, 650, 90, SNOWP); T.street(150, 330, 1300, 330, 80, SNOWP); T.street(170, 1010, 1640, 1010, 80, SNOWP); T.street(900, 850, 900, 1010, 90, SNOWP); T.street(240, 330, 240, 1010, 70, SNOWP); T.street(1500, 650, 1500, 1010, 70, SNOWP);
        T.plaza(636, 600, 528, 310); T.fountain(900, 855, 160); T.d('statue', 700, 820); T.d('statue', 1050, 820);
        T.row(276, 150, 690, 290, [{ s: 'l', v: 2 }, { s: 'h', v: 3 }]); T.row(276, 1120, 1330, 290, [{ s: 'h', v: 1 }]);
        T.row(591, 290, 640, 605, [{ bank: 1 }, { s: 'h', v: 2, sign: 'pocao' }]); T.row(591, 965, 1640, 605, [{ s: 'v', v: 2, npc: ['npc_freya', null] }, { s: 'l', v: 1, npc: ['npc_bjorna', null], name: 'Salão do Jarl' }]);
        T.row(956, 290, 650, 970, [{ s: 'l', v: 3, npc: ['npc_hella', null] }]); T.row(956, 1155, 1455, 970, [{ s: 'f', npc: ['npc_sigrid', null, -120] }]); T.row(1225, 180, 850, 1240, [{ s: 'h', v: 1 }, { s: 'l', v: 0 }, { s: 'h', v: 3 }]); T.row(1225, 930, 1640, 1240, [{ s: 'p', v: 2, sign: 'livro' }, { s: 'h', v: 2 }, { s: 'c', v: 2 }]);
        T.street(170, 1246, 1640, 1246, 34, SNOWP); b.enchant(665, 925, { force: true });
        T.stall(3, 648, 720, ['npc_ulf', null, 78]); T.stall(6, 998, 720, ['mor_ingrid', null, 78]); T.bunting(604, 908, 221, 2); T.bunting(975, 908, 221, 2); T.d('brazier', 820, 760); T.d('brazier', 942, 760);
        T.d('snowman', 540, 430); T.d('snowman', 1560, 860); T.d('noticeboard', 1160, 745); T.d('netrack', 1370, 470); T.d('flagpole', 575, 790, { v: 2 }); T.d('banner', 836, 590, { v: 2 }); T.d('banner', 940, 590, { v: 2 }); T.d('woodpile', 330, 770); T.d('woodpile', 340, 800); T.d('cart', 420, 790);
        T.npc('npc_eirik', 830, 860); T.npc('npc_torvald', 1480, 425); T.npc('mor_vigia', 80, 650, null, [[1720, 650]]); T.npc('mor_olaf', 260, 1010, null, [[1500, 1010], [1500, 660], [1500, 1010], [240, 1010], [240, 330], [860, 330], [240, 330], [240, 1010]]);
        T.lamps(280); T.verge(['woodpile', 'bench', 'barrel', 'icespire', 'crates'], 250); T.green(26, () => 1, { b: 0, f: 0, more: [['boulder', 8, null, { tone: 'snow' }], ['icespire', 6]] });
    } };

    /* Corvália: cidade antiga de pedra, cemitério atrás da igreja, solar e lampiões contra a névoa */
    H.corvalia = { build(T) {
        const b = T.b; T.fill = ['barrel', 'hedge', 'crates', 'woodpile', 'gravestone']; T.pathKind = STONE;
        T.street(900, 0, 900, 1010, 90); T.street(460, 340, 1640, 340, 80); T.street(120, 650, 1800, 650, 90); T.street(150, 1010, 1640, 1010, 80); T.street(500, 340, 500, 1010, 70); T.street(1400, 650, 1400, 1010, 70);
        T.plaza(636, 590, 528, 310); T.fountain(900, 850, 150); T.d('statue', 826, 740); T.d('statue', 922, 740);
        T.pen(75, 80, 4, 2, { side: 'b', at: 283, len: 110 }); [[120, 170], [180, 170], [240, 170], [330, 170], [390, 170], [120, 240], [180, 240], [390, 240], [330, 240]].forEach((p, i) => T.d(i === 6 ? 'deadtree' : 'gravestone', p[0], p[1])); T.npc('npc_silas', 285, 230);
        T.row(596, 100, 460, 610, [{ s: 'i', v: 0, npc: ['npc_bartolomeu', null] }]); T.d('hedge', 580, 290); T.d('hedge', 660, 290); T.row(286, 1120, 1665, 300, [{ s: 'c', v: 1, sign: 'livro' }, { s: 'M', v: 0, npc: ['npc_edmundo', null], name: 'Casa do Prefeito' }]);
        T.row(591, 540, 690, 605, [{ bank: 1 }], { tight: 1 }); T.row(591, 1120, 1650, 605, [{ s: 'v', v: 0, npc: ['npc_ambrosio', null] }, { s: 'c', v: 3 }]);
        T.row(956, 130, 460, 970, [{ s: 't', v: 2, sign: 'pocao', npc: ['npc_morgana', null] }]); T.row(956, 1180, 1360, 970, [{ s: 'h', v: 3 }]); T.row(956, 1440, 1660, 970, [{ s: 'p', v: 3, sign: 'lua' }]); T.row(1235, 160, 850, 1250, [{ s: 'c', v: 3 }, { s: 'p', v: 0 }, { s: 'h', v: 1 }]); T.row(1235, 950, 1640, 1250, [{ s: 'c', v: 1 }, { s: 'p', v: 2, sign: 'cama' }]);
        T.street(150, 1252, 1640, 1252, 32); T.stall(6, 648, 850, ['npc_celeste', null, 78]); T.stall(3, 998, 850, ['mor_vela', null, 78]); T.d('bench', 740, 640); T.d('bench', 1000, 640); T.bunting(640, 725, 221, 2); T.bunting(939, 725, 221, 2); T.d('well', 420, 820); T.d('noticeboard', 1190, 750); T.d('banner', 838, 570, { v: 4 }); T.d('banner', 940, 570, { v: 4 });
        T.npc('npc_livia', 1580, 720); T.npc('mor_corvo', 940, 340, null, [[1620, 340], [900, 340], [900, 660], [500, 660], [500, 1010], [180, 1010], [500, 1010], [500, 660], [900, 660], [900, 340]]); T.npc('mor_dama', 960, 1010, null, [[1400, 1010], [1400, 650], [1700, 650], [1400, 650], [1400, 1010]]);
        T.lamps(210); T.verge(['hedge', 'bench', 'barrel', 'flowerbed'], 250); T.green(12, () => 1, { b: 10, f: 10, more: [['deadtree', 9], ['mushrooms', 6]] });
    } };

    /* Vila Alta: vila de pastores no alto da colina, com moinho, lavoura, currais e a torre da erudita */
    H.vila_alta = { build(T) {
        const b = T.b; T.fill = ['hedge', 'flowerbed', 'woodpile', 'bush', 'barrel']; T.pathKind = STONE;
        T.street(0, 650, 1620, 650, 90); T.street(170, 380, 1100, 380, 80, DIRT); T.street(900, 380, 900, 1010, 80); T.street(170, 1010, 1620, 1010, 80, DIRT); T.street(420, 650, 420, 1010, 70, DIRT); T.street(1375, 650, 1375, 1010, 70, DIRT);
        T.plaza(636, 690, 528, 230); T.fountain(900, 880, 150);
        T.row(326, 170, 860, 340, [{ s: 'p', v: 1 }, { s: 'h', v: 2 }, { s: 'c', v: 0, npc: ['npc_rosalia', null] }]); T.row(596, 160, 860, 610, [{ s: 'c', v: 2 }, { bank: 1 }, { s: 'c', v: 1, sign: 'queijo', npc: ['mor_queijo', null] }]); T.row(596, 960, 1300, 610, [{ s: 't', v: 3, npc: ['npc_otavio', null], sign: 'livro' }]); T.row(596, 1310, 1640, 610, [{ s: 'm' }]);
        T.row(956, 120, 375, 970, [{ s: 'p', v: 2, sign: 'pocao' }]); T.row(956, 455, 632, 970, [{ s: 'h', v: 3, sign: 'tecido' }]); T.row(956, 1175, 1340, 970, [{ s: 'h', v: 1 }]); T.row(956, 1412, 1665, 970, [{ s: 'f', npc: ['npc_brom', null, -120] }]);
        T.row(1215, 170, 850, 1228, [{ s: 'c', v: 1 }, { s: 'h', v: 3 }, { s: 'p', v: 3 }], {}); T.street(170, 1234, 860, 1234, 30, DIRT); T.house('w', 1010, 1225, { v: 0, npc: ['npc_selene', null], to: 1230 });
        T.pen(1160, 150, 4, 2, { side: 'b', at: 1368, len: 110 }, [['sheep_base', 4]]); T.plots(1220, 1100, 3, 6); T.d('scarecrow', 1430, 1200); T.d('veggies', 1480, 1130); T.d('veggies', 1480, 1200); b.cauldron(330, 780, { force: true });
        T.stall(3, 648, 840, ['npc_iris', null, 78]); T.stall(5, 998, 840, ['mor_nina', null, 78]); T.bunting(600, 700, 221, 3); T.bunting(979, 700, 221, 3); T.arch(900, 700); T.d('well', 560, 780); T.try('clothesline', 200, 790); T.d('haystack', 1090, 340); T.d('noticeboard', 1180, 755); T.d('flagpole', 960, 330, { v: 3 });
        T.npc('npc_tiburcio', 110, 730); T.npc('mor_pastora', 960, 380, null, [[230, 380]]); T.npc('mor_tonho', 250, 1010, null, [[1560, 1010], [1375, 1010], [1375, 650], [420, 650], [420, 1010]]);
        T.lamps(290); T.verge(['hedge', 'bench', 'flowerbed', 'planter', 'bush'], 230); T.green(34, () => (b.rnd() < 0.7 ? 0 : 2), { more: [['boulder', 8, null, { tone: 'moss' }], ['mushrooms', 5]] });
    } };

    /* Silvaluz: vila élfica na clareira; a mata e os bichos em volta continuam como estavam */
    H.silvaluz = { area: [560, 380, 900, 640], build(T) {
        const b = T.b; T.fill = ['crystal', 'flowerbed', 'bush', 'planter'];
        T.street(1000, 380, 1000, 1020, 80, DIRT); T.street(620, 650, 1420, 650, 70, DIRT); T.street(620, 960, 1420, 960, 70, DIRT);
        T.plaza(780, 690, 420, 210); T.fountain(1000, 850, 140);
        T.row(602, 620, 950, 616, [{ s: 'c', v: 2, sign: 'flor' }], {}); T.row(602, 1050, 1420, 616, [{ s: 'w', v: 0, npc: ['wizard_npc', 'Anciã Lorelei'] }, { s: 'h', v: 2 }]); T.row(912, 600, 810, 926, [{ bank: 1 }]); T.row(912, 1190, 1430, 926, [{ s: 'c', v: 2, sign: 'pocao', npc: ['mor_elfa', null] }]);
        b.cauldron(1200, 1000, { force: true }); b.enchant(1330, 1000, { force: true });
        T.stall(6, 782, 800, ['merchant_base', 'Mercadora de Ervas', 78]); T.d('statue', 1120, 790); T.d('crystal', 1080, 880); T.d('crystal', 890, 880); T.arch(1000, 700); T.arch(1000, 1010); T.bunting(890, 915, 221, 3); T.d('bench', 1110, 890);
        T.npc('guide_npc', 1090, 760, 'Sentinela Aelin'); T.npc('mor_elfo', 680, 650, null, [[1390, 650], [1000, 650], [1000, 420], [1000, 650]]);
        T.lamps(300); T.verge(['flowerbed', 'crystal', 'bush'], 200); T.green(12, () => 2, { b: 8, f: 26, reg: [580, 400, 1440, 1000], more: [['mushrooms', 8, [580, 400, 1440, 1000]]] });
    } };

    /* Estaleiro de Porto dos Mares: cais de madeira, oficina naval e o bairro dos marinheiros */
    H.porto_aurora = { keep: [[0, 0, 595, 1400]], pier: [0, 655, 905, 120], build(T) {   // pier: o píer de madeira do cais, que leva à saída oeste (fica por cima da água)
        const b = T.b; T.fill = ['barrel', 'crates', 'netrack', 'woodpile']; T.pathKind = STONE;
        T.ground_('#8a8478', 600, 0, 1400, 1400); T.street(650, 100, 650, 1300, 100, PIER); T.street(900, 0, 900, 1330, 100); T.street(690, 715, 1900, 715, 100); T.street(690, 380, 1900, 380, 80); T.street(690, 1050, 1900, 1050, 80); T.street(1480, 380, 1480, 1050, 70);
        T.plaza(940, 740, 510, 245); T.fountain(1185, 945, 150);
        T.row(326, 960, 1900, 340, [{ s: 'p', v: 1 }, { s: 't', v: 2, sign: 'cama' }, { s: 'c', v: 3 }]); T.row(651, 960, 1435, 665, [{ s: 'v', v: 1, npc: ['mor_bento', 'Taverneiro Bento'] }, { bank: 1 }]); T.row(651, 1530, 1900, 665, [{ s: 't', v: 1, sign: 'espada' }]); T.row(996, 1530, 1900, 1010, [{ s: 'f', npc: ['mor_estaleiro', null, -120] }], {});
        T.row(1310, 1000, 1900, 1325, [{ s: 'c', v: 1 }, { s: 'c', v: 2 }, { s: 'p', v: 3 }], {}); T.street(700, 1340, 1900, 1340, 36); T.house('i', 1590, 326, { v: 0, to: 340 }); T.stall(2, 950, 880, ['mor_peixe', null, 78]); T.stall(1, 1282, 880, ['mor_rede', null, 78]); T.bunting(845, 745, 221, 2); T.bunting(1245, 745, 221, 2);
        [[720, 200, 'crates'], [775, 205, 'barrel'], [720, 290, 'netrack'], [715, 480, 'woodpile'], [790, 490, 'woodpile'], [720, 560, 'crates'], [780, 570, 'barrel'], [715, 850, 'netrack'], [720, 930, 'crates'], [785, 925, 'barrel'], [720, 1180, 'netrack'], [720, 1240, 'boat']].forEach((q) => T.d(q[2], q[0], q[1])); T.d('flagpole', 720, 660, { v: 2 }); T.d('flagpole', 720, 800, { v: 2 });
        { const s = T.d('sign', 800, 660); s.name = 'Placa: Cais para as Terras Sombrias — recomendado vit/def 30+ (siga o cais para oeste)'; const r = T.d('sign', 975, 110); r.name = 'Placa: → Porto dos Mares'; }
        T.npc('capita_marlene', 700, 735, 'Capitã Marlene'); T.npc('estivador_porto', 790, 760, 'Estivador Bruno'); T.npc('mor_maru', 650, 180, null, [[650, 1240]]); T.npc('mor_vigia', 1000, 1050, null, [[1840, 1050], [1480, 1050], [1480, 390], [950, 390], [1480, 390], [1480, 1050]]);
        T.lamps(290); T.verge(['bench', 'barrel', 'crates', 'planter'], 260); T.green(16, () => 1, { b: 8, f: 16, reg: [960, 60, 1940, 1340] });
    } };

    /* ============================ MIGRAÇÃO ============================ */
    const IDX = { lumbridge: 0, vila_real: 1, porto_mares: 2, oasis: 3, pedralta: 4, vila_farol: 5, aldeia_yara: 6, sol_poente: 7, invernia: 8, corvalia: 9, vila_alta: 10, silvaluz: 11, porto_aurora: 12 };
    /* foi o jogo que gerou esta entidade? (só essas podem sair do mapa) */
    function generated(id, o) {
        const k = o.id;
        if (typeof k === 'number') {
            if (o.pk) return id === 'porto_aurora' && k < 1e9;   // pacote: só o estaleiro é redesenhado por inteiro
            return k >= 600000 && k < 1e7 || (id === 'lumbridge' && k < 100000);   // Maps2.Builder e mundo inicial (o editor do Dev usa ids de data, muito maiores)
        }
        return typeof k === 'string' && /^(c3_plot_|c3_cauldron|c8_aurelio)/.test(k);
    }
    function isBorder(o, W, H) {
        if (o.type === 'decor' && (o.kind === 'wall_h' || o.kind === 'wall_v')) return true;
        if (o.type === 'decor' && o.kind === 'boulder') return o.x < 14 || o.y < 14 || o.x + o.w > W - 14 || o.y + o.h > H - 14;
        return o.type === 'tree' && (o.x < 24 || o.y < 72 || o.x + o.w > W - 24 || o.y + o.h > H - 24);
    }
    const needs = (id, m) => !!(m && Array.isArray(m.entities) && !m.c9x && !(m.ed && m.c9) && (!(m.c9 >= VER) || (id === 'porto_aurora' && m.entities.some((o) => o && o.type === 'house' && typeof o.id === 'number' && o.pk && o.id < 1e6))));

    function rebuild(id, m, warn) {
        const D = H[id], W = m.width, HH = m.height, old = m.entities.filter(Boolean), keep = [], water = [], gone = [];
        for (const o of old) {
            const gen = generated(id, o), cx = cxOf(o), cy = cyOf(o), live = o.type === 'npc' || o.type === 'enemy';
            if (D.area && gen && o.type === 'enemy' && Math.hypot(cx - 1000, cy - 700) < 600) { (D.roam = D.roam || []).push(o.dbKey); gone.push(o); continue; }   // bicho bravo sai de perto da vila (volta mais longe)
            if (D.area) { if (gen && (inR(cx, cy, D.area) || (o.type === 'npc')) && o.type !== 'portal' && o.type !== 'paint') gone.push(o); else keep.push(o); continue; }
            if (!gen || o.type === 'portal' || o.type === 'house_door' || o.type === 'rift_gate') { keep.push(o); continue; }
            if (o.type === 'paint' && o.color === '#3498db') { water.push(o); continue; }
            if (!live && (D.keep || []).some((r) => (o.type === 'paint' ? o.x >= r[0] && o.y >= r[1] - 30 && o.x + o.w <= r[0] + r[2] + 5 && o.y + o.h <= r[1] + r[3] : inR(cx, cy, r)))) { (o.type === 'paint' ? water : keep).push(o); continue; }
            if (o.type === 'paint' && D.pier && o.x >= D.pier[0] && o.y >= D.pier[1] && o.x + o.w <= D.pier[0] + D.pier[2] && o.y + o.h <= D.pier[1] + D.pier[3]) { water.push(o); continue; }
            if (o.type === 'fishing_spot' || isBorder(o, W, HH)) { keep.push(o); continue; }
            gone.push(o);
        }
        const T = Town(IDX[id], id, m, old, warn), b = T.b;
        // o que fica no mapa já ocupa o lugar dele antes da cidade ser desenhada (menos o que o Dev pôs: esse se ajeita depois)
        const dev = keep.filter((o) => !generated(id, o) && !(typeof o.id === 'string' && LOWID.test(o.id)) && o.type !== 'paint' && o.type !== 'portal' && o.type !== 'house_door');
        const isDev = new Set(dev), soft = new Set();
        for (const o of water) if (o.color === '#3498db') b.mask.mark(WATER, o.x, o.y, o.w, o.h); else b.mask.mark(PATH, o.x, o.y, o.w, o.h);
        for (const o of keep) {
            if (isDev.has(o) || o.type === 'house_door') continue;
            if (o.type === 'paint') { if (typeof o.id === 'string' && /^(c7_|pk_)/.test(o.id)) b.mask.mark(PATH, o.x, o.y, o.w, o.h); else if (o.color === '#3498db') b.mask.mark(WATER, o.x, o.y, o.w, o.h); continue; }
            if (isBorder(o, W, HH) && o.type === 'tree') { soft.add(o); continue; }
            if (o.type === 'portal') { b.occAdd({ x: o.x - 20, y: o.y - 10, w: (o.w || 64) + 40, h: (o.h || 64) + 80, t: 'res' }); continue; }
            b.occAdd({ x: o.x, y: o.y, w: o.w || 30, h: o.h || 30, t: o.type });
        }
        (m.edges || []).forEach((e) => { const c = (e.a + e.b) / 2, w = e.b - e.a + 24; if (e.d === 'e' || e.d === 'w') b.mask.mark(PATH, e.d === 'w' ? 0 : W - 200, c - w / 2, 200, w); else b.mask.mark(PATH, c - w / 2, e.d === 'n' ? 0 : HH - 200, w, 200); });
        // as copas da borda da mata também barram as árvores novas
        soft.forEach((o) => b.occAdd({ x: o.x, y: o.y, w: o.w, h: o.h, t: 'tree' }));
        D.build(T);
        try { b.topUp(); } catch (e) { console.error('[cidades] bichos ' + id, e); }
        if (D.roam) { b.safe.push([1000, 700, 600]); const n = {}; D.roam.forEach((k) => { n[k] = (n[k] || 0) + 1; }); D.roam = null; Object.keys(n).forEach((k) => b.mobs(k, n[k], [70, 70, W - 70, HH - 70], { pad: 6 })); try { b.topUp(); } catch (e) { } }
        const E = b.E, paint = E.filter((o) => o.type === 'paint'), things = E.filter((o) => o.type !== 'paint');
        // árvore da borda que ficou em cima de casa, praça ou coisa nova sai
        const vis = things.filter((o) => o.type !== 'enemy' && o.type !== 'tree' && !(o.type === 'decor' && (o.kind === 'flowers' || o.kind === 'mushrooms')));
        const cut = new Set(); soft.forEach((o) => { if (b.mask.hit(PATH, o.x + 20, o.y + 70, 36, 24) || vis.some((v) => o.x - 6 < v.x + v.w && o.x + o.w + 6 > v.x && o.y - 20 < v.y + v.h && o.y + o.h - 14 > v.y)) cut.add(o); });
        if (D.area) keep.forEach((o) => { if (generated(id, o) && (o.type === 'tree' || o.type === 'decor') && vis.some((v) => o.x - 4 < v.x + v.w && o.x + o.w + 4 > v.x && o.y - 20 < v.y + v.h && o.y + o.h > v.y)) cut.add(o); });
        const rest = keep.filter((o) => !cut.has(o));
        // Cronista Aurélio (mapa Vila Real) mora agora ao lado do castelo, com o mesmo id de sempre
        const au = gone.find((o) => o.id === 'c8_aurelio'); if (au) { const n = T.npc(au.dbKey, 730, 560, au.name); n.id = au.id; things.push(n); }
        if (id === 'lumbridge') { const r = rest.find((o) => o.id === 'c5_rift'); if (r) { r.x = 1395; r.y = 770; } }
        // coisas do Dev: se caíram em cima de uma casa ou de uma rua nova, vão para o lugar livre mais próximo
        const box = (o) => { let h = null; try { h = getHitbox(o); } catch (e) { } return h || { x: o.x, y: o.y, w: o.w || 30, h: o.h || 30 }; };
        const solid = things.filter((o) => !NONSOLID[o.type] && !(o.type === 'decor' && !(CATALOG.DECOR[o.kind] || {}).solid)).map(box);
        const hit = (h, p) => solid.some((s) => h.x - p < s.x + s.w && h.x + h.w + p > s.x && h.y - p < s.y + s.h && h.y + h.h + p > s.y);
        let moved = 0;
        for (const o of dev) {
            const h0 = box(o), block = !NONSOLID[o.type] && !(o.type === 'decor' && !(CATALOG.DECOR[o.kind] || {}).solid), bad = (x, y) => { const h = { x: h0.x + x - o.x, y: h0.y + y - o.y, w: h0.w, h: h0.h }; return h.x < 10 || h.y < 10 || h.x + h.w > W - 10 || h.y + h.h > HH - 10 || hit(h, 6) || (block && b.mask.hit(PATH, h.x, h.y, h.w, h.h)); };
            if (o.type === 'fishing_spot' || !bad(o.x, o.y)) { if (block) solid.push(h0); continue; }
            let ok = false; for (let r = 20; r < 700 && !ok; r += 20) for (let a = 0; a < 16 && !ok; a++) { const x = Math.round(o.x + Math.cos(a / 16 * 6.283) * r), y = Math.round(o.y + Math.sin(a / 16 * 6.283) * r); if (!bad(x, y)) { o.x = x; o.y = y; ok = true; moved++; } }
            if (block) solid.push(box(o));
        }
        // portas de casa de jogador: acompanham uma casa do mesmo tipo
        const used = new Set();
        rest.filter((o) => o.type === 'house_door').forEach((o) => {
            const cx = cxOf(o), was = old.filter((h) => h.type === 'house' && cx > h.x && cx < h.x + h.w && o.y + (o.h || 44) > h.y + h.h * 0.5 && o.y < h.y + h.h + 20)[0]; if (was && rest.indexOf(was) >= 0) return;
            const pool = T.houses.filter((h) => !used.has(h) && !h.sign && ['cottage', 'townhouse', 'stone_house', 'cabin', 'longhouse', 'manor'].indexOf(h.style) >= 0), d = (h) => Math.hypot(cxOf(h) - cx, h.y + h.h - o.y) + (was && h.style !== was.style ? 5000 : 0);
            const h = pool.sort((p, q) => d(p) - d(q))[0]; if (!h) { warn.push(id + ': porta de casa sem casa livre'); return; } used.add(h);
            o.x = Math.round(h.x + DOOR[h.style] * SB() - (o.w || 44) / 2); o.y = Math.round(h.y + h.h - (o.h || 44));
        });
        const devPaint = rest.filter((o) => o.type === 'paint'), others = rest.filter((o) => o.type !== 'paint');
        m.entities = T.ground.concat(water, devPaint, paint, others, things);
        m.c9 = VER; return { id, n: m.entities.length, gone: gone.length, moved };
    }

    /* maps: mundo; devolve a lista do que foi remodelado */
    function apply(maps, warn) {
        mergeFolk(); const done = []; warn = warn || [];
        Object.keys(H).forEach((id) => { const m = maps[id]; if (!needs(id, m)) return; const snap = m.entities.map((o) => (o ? Object.assign({}, o) : o)), c9 = m.c9; try { done.push(rebuild(id, m, warn)); } catch (e) { console.error('[cidades] ' + id, e); m.entities = snap; if (c9 === undefined) delete m.c9; else m.c9 = c9; } });
        return done;
    }
    let running = false, again = false;
    async function run() {
        if (running) { again = true; return null; }   // pediram de novo no meio (ex.: o pacote do estaleiro chegou agora): repete no fim
        if (typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null;
        const ids = Object.keys(H).filter((id) => needs(id, gameMaps[id])); if (!ids.length) return []; running = true;
        const snap = {}; ids.forEach((id) => { snap[id] = JSON.stringify(gameMaps[id]); });
        try {
            const warn = [], done = apply(gameMaps, warn); if (warn.length) console.warn('[cidades]', warn.join(' | '));
            if (!done.length) return done;
            let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { ids.forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); console.warn('[cidades] o servidor não aceitou; as cidades ficaram como estavam'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { }
            try { setActionText('Cidades remodeladas: ' + done.length, '#2ecc71'); } catch (e) { }
            return done;
        } finally { running = false; if (again) { again = false; setTimeout(() => { run().catch((e) => console.error('[cidades]', e)); }, 200); } }
    }
    // roda depois dos pacotes (um deles traz o mapa do estaleiro), mesmo quando não há pacote novo
    const PA = window.PackAuto; if (PA && PA.run && !PA.run._towns) { const op = PA.run; PA.run = async function () {
        window._worldHold = (window._worldHold || 0) + 1;   // enquanto o mundo muda aqui, a sincronização não troca os mapas por uma cópia antiga do servidor
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[cidades]', e); } finally { window._worldHold--; } }
    }; PA.run._towns = true; }
    window.addEventListener('load', () => { try { mergeFolk(); } catch (e) { } });
    window.Towns = { VER, H, NPCS, apply, run, needs, rebuild, generated };
})();
