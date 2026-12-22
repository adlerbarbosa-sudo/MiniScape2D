/* ============================================================
   MiniScape 2D - CASTELOS POR DENTRO
   Cada cidade com castelo ganha um mapa próprio para o interior: salão do trono, quarto da princesa, aposentos do rei,
   biblioteca, sala de banquete, cozinha e sala da guarda. O rei dá missões conforme o nível do jogador.
   • Só o admin cria (Castles.run, chamado depois de Towns.run no login); o mundo é salvo no servidor e os jogadores o recebem.
   • Feito uma vez só: a cidade guarda m.k1. Depois disso o mapa é do editor: o que for mudado ou apagado não volta.
   • A porta fica no portão da casa de estilo 'castle' (nunca em coordenada fixa) e acompanha o castelo se ele mudar de lugar.
   • Para pôr castelo em outra cidade, acrescente uma linha em CASTLES.
   ============================================================ */
(function () {
    'use strict';
    const M2 = window.Maps2, CA = window.CastleArt; if (!M2 || !CA) return;
    const VER = 1, W = 1680, H = 1440, CX = 840, GATE = [96, 124];
    /* cidade -> interior */
    const CASTLES = { vila_real: { id: 'castelo_real', name: 'Castelo Real' } };

    /* ============================ QUEM MORA NO CASTELO ============================ */
    // [chave, nome, roupa, cor, pele, altura, fala]
    const FOLK = [
        ['npc_rei', 'Rei Teodoro', 'king', '#9b2233', '#e0ac7a', 52, 'Bem-vindo ao meu castelo, aventureiro. Quando o reino precisar de uma espada de confiança, é a você que vou chamar.'],
        ['npc_princesa', 'Princesa Isabela', 'princess', '#d86a9c', '#f1c27d', 48, 'Oh, uma visita! Este é o meu quarto. Da janela dá para ver o jardim inteiro.'],
        ['npc_capitao', 'Capitã Duarte', 'royalguard', '#8f1f2e', '#c68642', 48, 'Eu respondo pela segurança do Rei. Mantenha a espada na bainha aqui dentro.'],
        ['guarda_real', 'Guarda Real', 'royalguard', '#9b2233', '#e0ac7a', 46, 'Pela Coroa! Pode passar, mas se comporte.'],
        ['npc_conselheiro', 'Conselheiro Otávio', 'wizard', '#2b4c9b', '#f1c27d', 50, 'O Rei chama cada um quando chega a hora. Fique mais forte e volte: sempre há trabalho para quem está pronto.'],
        ['npc_mordomo', 'Mordomo Baltazar', 'butler', '#2a2a38', '#f1d6b8', 46, 'Seja bem-vindo! O salão do trono fica em frente. À direita, a sala da guarda; à esquerda, a cozinha.'],
        ['npc_cozinheira', 'Cozinheira Zilda', 'cook', '#c8604a', '#8d5524', 46, 'Cuidado com a panela quente! Tem banquete quase toda noite e nunca sobra nada.'],
        ['npc_aia', 'Aia Leonor', 'maid', '#5a6a9a', '#e0ac7a', 46, 'Eu cuido da princesa desde pequena. Fale baixinho, por favor.']
    ];
    const NPCS = {};
    FOLK.forEach((f) => { NPCS[f[0]] = { name: f[1], group: 'npc', species: f[2], behavior: 'npc', w: 30, h: f[5], hp: 0, maxHit: 0, xp: 0, c1: f[3], c2: f[4], lootStr: '', dialog: f[6], shopStr: '' }; });
    function mergeFolk() { if (typeof npcDB === 'undefined') return; Object.keys(NPCS).forEach((k) => { if (!npcDB[k] || !npcDB[k].species) npcDB[k] = Object.assign({}, NPCS[k]); }); }

    /* ============================ MISSÕES ============================
       lvl = nível de combate em que o rei passa a precisar do jogador (quests.js) */
    const kill = (mob, qty) => ({ type: 'kill', mob, qty }), have = (item, qty) => ({ type: 'have', item, qty }), talk = (npc) => ({ type: 'talk', npc });
    const QUESTS = [
        { id: 'k_convite', giver: 'mor_pajem', title: 'Um Recado do Castelo', intro: 'Ei, você! O Rei Teodoro quer conhecer os aventureiros da cidade. Entre no castelo e fale com ele no salão do trono.', done: 'Então o Tomé conseguiu te achar! Aproxime-se, gosto de conhecer quem protege as minhas estradas.', obj: talk('npc_rei'), reward: { coins: 100, xp: { combat: 20 } }, where: 'salão do trono, dentro do castelo de Vila Real' },
        { id: 'k_rei1', giver: 'npc_rei', lvl: 10, title: 'A Serviço do Rei', intro: 'Goblins brutos descem a serra e roubam as carroças de trigo. Derrote 6 deles e mostre do que é capaz.', done: 'As carroças voltaram a passar. Você tem a gratidão da Coroa.', obj: kill('goblin_brute', 6), reward: { coins: 350, xp: { combat: 140 }, items: [['Health Potion', 3]] }, where: 'Trilha da Serra e Covil dos Goblins' },
        { id: 'k_rei2', giver: 'npc_rei', req: 'k_rei1', lvl: 16, title: 'Uivos em Silvaluz', intro: 'Os elfos de Silvaluz pediram ajuda: lobos atrozes cercam a mata à noite. Derrote 5 deles em meu nome.', done: 'Os elfos mandaram agradecer. Uma aliança se faz assim, com ajuda na hora certa.', obj: kill('dire_wolf', 5), reward: { coins: 450, xp: { combat: 180 }, items: [['Greater Health Potion', 1]] }, where: 'Silvaluz' },
        { id: 'k_rei3', giver: 'npc_rei', req: 'k_rei2', lvl: 20, title: 'Aço para a Guarda', intro: 'Minha guarda precisa de armas novas. Traga 4 Barra de Aço para a forja do castelo.', done: 'Aço de primeira! Meus guardas vão dormir abraçados com as lanças.', obj: have('Steel Bar', 4), reward: { coins: 700, xp: { smithing: 160 }, items: [['Steel Shield', 1]] } },
        { id: 'k_rei4', giver: 'npc_rei', req: 'k_rei3', lvl: 24, title: 'Os Mortos Inquietos', intro: 'Fantasmas saíram das covas e assustam quem passa pela Estrada Sombria. Derrote 6 Fantasmas do Cemitério.', done: 'Que eles descansem, enfim. E que o povo também consiga dormir.', obj: kill('grave_ghost', 6), reward: { coins: 800, xp: { combat: 260, prayer: 60 }, items: [['Mana Potion', 3]] }, where: 'Cemitério e Estrada Sombria' },
        { id: 'k_rei5', giver: 'npc_rei', req: 'k_rei4', lvl: 34, title: 'A Honra dos Antepassados', intro: 'Os cavaleiros da Cripta Real juraram servir à minha família. Hoje servem a outra vontade. Liberte 5 deles.', done: 'Eram homens leais. Obrigado por devolver a paz a eles.', obj: kill('crypt_knight', 5), reward: { coins: 1200, xp: { combat: 420 }, items: [['Greater Health Potion', 3]] }, where: 'Cemitério e Cripta Real' },
        { id: 'k_rei6', giver: 'npc_rei', req: 'k_rei5', lvl: 38, title: 'Vozes na Escuridão', intro: 'Alguém está acordando os mortos. O Conselheiro Otávio aponta para os necromantes. Derrote 3 deles.', done: 'Então era verdade. Precisamos ficar atentos ao que vem da fortaleza.', obj: kill('necromancer', 3), reward: { coins: 1500, xp: { combat: 520, magic: 120 }, items: [['Amulet of Warding', 1]] }, where: 'Cemitério, Cripta Real e Fortaleza' },
        { id: 'k_rei7', giver: 'npc_rei', req: 'k_rei6', lvl: 42, title: 'As Muralhas Negras', intro: 'Cavaleiros negros se reúnem na fortaleza. Antes de marchar contra ela, preciso que você derrote 5 deles.', done: 'O caminho está aberto. Agora só falta o senhor daquele lugar.', obj: kill('dark_knight', 5), reward: { coins: 1900, xp: { combat: 700 }, items: [['Mithril Bar', 2]] }, where: 'Fortaleza e Cripta Real' },
        { id: 'k_rei8', giver: 'npc_rei', req: 'k_rei7', lvl: 50, title: 'Pela Coroa e Pelo Povo', intro: 'Chegou a hora. O senhor da guerra comanda tudo de dentro da fortaleza. Derrote-o e o reino terá paz.', done: 'De joelhos ninguém fica diante de você. Hoje o Rei é quem se curva. Obrigado, herói de Vila Real!', obj: kill('warlord', 1), reward: { coins: 4000, xp: { combat: 1500, hp: 300 }, items: [['Mithril Sword', 1], ['Soul Gem', 1]] }, where: 'Fortaleza' },
        { id: 'k_princesa1', giver: 'npc_princesa', title: 'Chá para o Papai', intro: 'Papai anda cansado e não admite. Quero fazer um chá para ele. Você me traz 4 Erva Curativa?', done: 'Que cheiro bom! Ele vai dizer que não precisa e vai tomar tudo.', obj: have('Healing Herb', 4), reward: { coins: 180, xp: { farming: 60, alchemy: 40 }, items: [['Health Potion', 2]] } },
        { id: 'k_princesa2', giver: 'npc_princesa', req: 'k_princesa1', title: 'Carta para Silvaluz', intro: 'Tenho uma amiga elfa, a Nimwe, mas não me deixam viajar sem escolta. Você leva esta carta até ela?', done: 'Uma carta da Isabela! Ela desenhou o jardim do castelo... Diga que eu também sinto saudade.', obj: talk('mor_elfa'), reward: { coins: 300, xp: { combat: 80 }, items: [['Gold Ring', 1]] }, where: 'Silvaluz' },
        { id: 'k_capitao', giver: 'npc_capitao', lvl: 8, title: 'Treino de Verdade', intro: 'Quer respeito nesta sala? Então saia e derrote 5 orcs. Boneco de palha não revida, orc sim.', done: 'Voltou inteiro. A guarda agora conhece o seu nome.', obj: kill('orc_base', 5), reward: { coins: 280, xp: { combat: 110, defence: 60 }, items: [['Guard Potion', 1]] }, where: 'Floresta e Trilha da Serra' },
        { id: 'k_cozinha', giver: 'npc_cozinheira', title: 'Banquete Real', intro: 'O banquete é hoje e o pescador não apareceu! Preciso de 6 Peixe Assado, rápido!', done: 'Salvou o jantar! Olha, separei um pão para você também.', obj: have('Cooked Fish', 6), reward: { coins: 220, xp: { cooking: 90 }, items: [['Bread', 3]] } }
    ];
    if (window.Quests) QUESTS.forEach((q) => Quests.add(q));

    /* ============================ O MAPA ============================ */
    function build(idx, C, town, landing) {
        const E = [], ground = []; let n = 0; const base = 600000 + (400 + idx) * 5000, nid = () => base + (n++);
        const S = (k) => M2.dsz(k);
        const floor = (kind, x, y, w, h) => { const col = Object.keys(CA.FLOORS).find((c) => CA.FLOORS[c].v === 'paint_' + kind); ground.push({ id: nid(), type: 'paint', name: 'Chão', color: col, x, y, w, h, active: true }); };
        const put = (kind, x, y, w, h, v) => { const o = { id: nid(), type: 'decor', kind, name: CATALOG.DECOR[kind].name, x: Math.round(x), y: Math.round(y), w, h, active: true }; if (v) o.v = v; E.push(o); return o; };
        /* peça pela base: cx = meio, b = linha onde encosta no chão */
        const d = (kind, cx, b, v) => { const s = S(kind); return put(kind, cx - s[0] / 2, b - s[1], s[0], s[1], v); };
        const wallH = (x0, x1, y) => put('castle_wall', x0, y, x1 - x0, 104), wallV = (x, y0, y1) => put('castle_top', x, y0, 24, y1 - y0);
        const npc = (key, x, b, name, walk) => { const D = npcDB[key] || NPCS[key], o = { id: nid(), type: 'npc', dbKey: key, name: name || D.name, x: Math.round(x - D.w / 2), y: Math.round(b - D.h), w: D.w, h: D.h, active: true }; if (walk) o.walk = [[x, b]].concat(walk).map((p) => p.join(',')).join(';'); E.push(o); return o; };

        /* pisos */
        floor('marble', 440, 0, 800, H); floor('wood', 0, 0, 440, 940); floor('wood', 1240, 0, 440, 940); floor('slab', 0, 940, 440, H - 940); floor('slab', 1240, 940, 440, H - 940);
        floor('rug_red', 780, 260, 120, H - 260); floor('rug_red', 660, 150, 360, 130);
        floor('rug_blue', 130, 230, 200, 200); floor('rug_red', 70, 680, 320, 190); floor('rug_pink', 1340, 260, 220, 180); floor('rug_blue', 1340, 750, 220, 120);
        /* paredes: as laterais têm um vão de porta para cada cômodo */
        wallH(0, W, 0); [500, 900].forEach((y) => { wallH(24, 440, y); wallH(1240, 1656, y); }); wallH(464, 760, 960); wallH(920, 1216, 960);
        wallV(0, 0, H); wallV(1656, 0, H); [440, 1216].forEach((x) => [[0, 330], [460, 700], [830, 1180], [1310, H]].forEach((s) => wallV(x, s[0], s[1])));
        put('castle_top', 0, H - 24, 780, 24); put('castle_top', 900, H - 24, W - 900, 24); const ar = S('castle_arch'); put('castle_arch', CX - ar[0] / 2, 1065 - ar[1], ar[0], ar[1]);

        /* salão do trono */
        d('stained_glass', CX, 99); [[700, 1], [980, 1], [540, 3], [1140, 3]].forEach((p) => d('stained_glass', p[0], 99, p[1])); [620, 1060].forEach((x, i) => d('tapestry', x, 99, i ? 2 : 1));
        d('throne', CX, 232); [735, 945].forEach((x) => d('candelabra', x, 236)); [500, 1180].forEach((x) => d('royal_vase', x, 175)); [590, 1090].forEach((x) => [310, 560, 810].forEach((y) => d('castle_column', x, y))); [500, 1180].forEach((x) => { d('candelabra', x, 620); d('royal_vase', x, 930, 3); });
        npc('npc_rei', CX, 246, C.king); npc('guarda_real', 690, 310); npc('guarda_real', 990, 310); npc('guarda_real', 700, 925); npc('guarda_real', 980, 925); npc('guarda_real', 1185, 510, 'Guarda da Princesa');
        npc('guarda_real', 680, 480, 'Guarda da Ronda', [[680, 850], [1000, 850], [1000, 420], [680, 420]]);
        /* salão de entrada */
        [560, 1120].forEach((x, i) => d('tapestry', x, 1059, i ? 2 : 1)); [680, 1000].forEach((x, i) => d('royal_portrait', x, 1042, i + 1)); [495, 1185].forEach((x) => d('armor_stand', x, 1130, 2)); [590, 1090].forEach((x) => { d('castle_column', x, 1165); d('castle_column', x, 1395); }); [660, 1020].forEach((x) => { d('candelabra', x, 1215); d('royal_vase', x, 1385); });
        npc('guarda_real', 715, 1100); npc('guarda_real', 965, 1100); npc('npc_mordomo', 950, 1250);
        /* biblioteca e gabinete */
        d('bookcase', 76, 145); d('bookcase', 171, 145); d('fireplace', 284, 150); d('globe', 395, 150); d('royal_chair', 230, 262); d('royal_desk', 230, 318); d('candelabra', 60, 300); d('bookcase', 76, 480); d('royal_vase', 170, 482, 3); npc('npc_conselheiro', 320, 340);
        /* sala de banquete */
        [90, 374].forEach((x, i) => d('tapestry', x, 599, i ? 4 : 1)); d('royal_portrait', 232, 582, 3); [160, 232, 304].forEach((x) => { d('royal_chair', x, 722); d('royal_chair', x, 850, 2); }); d('feast_table', 232, 798); d('candelabra', 60, 690); d('candelabra', 408, 670); d('royal_vase', 52, 880, 1);
        /* cozinha */
        d('pot_rack', 232, 960); d('kitchen_stove', 92, 1050); d('kitchen_counter', 232, 1036); d('kitchen_counter', 360, 1036, 2); d('kitchen_counter', 180, 1240); d('barrel', 60, 1385); d('barrel', 100, 1392); d('crates', 170, 1390); d('barrel', 60, 1190); npc('npc_cozinheira', 200, 1110);
        /* quarto da princesa */
        d('stained_glass', 1360, 99, 2); d('stained_glass', 1532, 99, 2); d('wardrobe', 1284, 152, 2); d('royal_bed', 1448, 242, 1); d('vanity', 1605, 150, 1); d('candelabra', 1535, 225); d('royal_vase', 1352, 165, 2); d('dollhouse', 1612, 300); d('harp', 1612, 480); d('plush', 1372, 285, 1); d('plush', 1580, 330, 2); d('plush', 1300, 480, 3); npc('npc_princesa', 1448, 350); npc('npc_aia', 1530, 455);
        /* aposentos do rei */
        d('stained_glass', 1365, 599, 3); d('wardrobe', 1290, 652, 1); d('royal_bed', 1448, 742, 2); d('candelabra', 1370, 690); d('fireplace', 1580, 650); d('treasure_chest', 1610, 875); d('armor_stand', 1625, 760, 2); d('royal_vase', 1275, 885, 1);
        /* sala da guarda */
        d('bunk_bed', 1290, 1070, 1); d('bunk_bed', 1385, 1070, 1); d('weapon_rack', 1500, 1050); d('weapon_rack', 1605, 1050); d('tapestry', 1452, 999, 1); d('tavtable', 1470, 1290); d('armor_stand', 1630, 1180, 1); d('armor_stand', 1630, 1290, 1); d('barrel', 1625, 1390); d('crates', 1560, 1390); d('candelabra', 1275, 1395); npc('npc_capitao', 1440, 1160); npc('guarda_real', 1560, 1250);
        E.push({ id: 'k_' + C.id + '_b', type: 'portal', look: 'exit', name: 'Sair do Castelo', x: 780, y: 1300, w: 120, h: 116, active: true, destMap: town, destX: landing[0], destY: landing[1] });
        return { id: C.id, name: C.name, width: W, height: H, color: '#4a4550', gridX: null, gridY: null, env: 'castle', indoor: 1, k1: VER, spawn: { x: CX, y: 1260 }, entities: ground.concat(E) };
    }

    /* ============================ PORTA NA CIDADE ============================ */
    const castleOf = (m) => m && Array.isArray(m.entities) && m.entities.find((o) => o && o.type === 'house' && o.style === 'castle' && o.active !== false);
    const gateOf = (h) => { const k = (h.w || 455) / 260; return [Math.round(h.x + 130 * k), Math.round(h.y + h.h)]; };   // meio do portão desenhado e linha do chão
    /* o castelo mudou de lugar (editor ou cidade redesenhada): a porta e o ponto de saída vão junto, na mesma distância de antes */
    function follow(maps) {
        let n = 0; Object.keys(CASTLES).forEach((t) => {
            const m = maps[t], h = castleOf(m), id = CASTLES[t].id, p = h && m.entities.find((o) => o && o.id === 'k_' + id + '_a'); if (!p) return; const g = gateOf(h), dx = g[0] - p.gx, dy = g[1] - p.gy; if (!isFinite(dx) || !isFinite(dy) || (!dx && !dy)) return;
            p.x += dx; p.y += dy; p.gx = g[0]; p.gy = g[1]; const q = maps[id] && (maps[id].entities || []).find((o) => o && o.id === 'k_' + id + '_b'); if (q) { q.destX += dx; q.destY += dy; } n++;
        }); return n;
    }
    /* maps: mundo; devolve quantas mudanças fez */
    function apply(maps) {
        mergeFolk(); let n = follow(maps);
        Object.keys(CASTLES).forEach((t, i) => {
            const m = maps[t], h = castleOf(m), C = CASTLES[t]; if (!h || m.k1 >= VER) return; const g = gateOf(h);
            if (!maps[C.id]) maps[C.id] = build(i, C, t, [g[0], g[1] + 45]);
            else { const q = (maps[C.id].entities || []).find((o) => o && o.id === 'k_' + C.id + '_b'); if (q) { q.destX = g[0]; q.destY = g[1] + 45; } }   // a cidade voltou de uma cópia antiga, mas o interior já existe: só acerta a saída
            if (!m.entities.some((o) => o && o.id === 'k_' + C.id + '_a')) m.entities.push({ id: 'k_' + C.id + '_a', type: 'portal', look: 'gate', name: C.name, x: g[0] - GATE[0] / 2, y: g[1] + 8 - GATE[1], w: GATE[0], h: GATE[1], active: true, destMap: C.id, destX: CX, destY: 1260, gx: g[0], gy: g[1] });
            m.k1 = VER; n++;
        }); return n;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        const ids = []; Object.keys(CASTLES).forEach((t) => ids.push(t, CASTLES[t].id)); const snap = {}; ids.forEach((id) => { snap[id] = gameMaps[id] && JSON.stringify(gameMaps[id]); });
        const back = () => ids.forEach((id) => { if (snap[id]) gameMaps[id] = JSON.parse(snap[id]); else delete gameMaps[id]; });
        try {
            let n = 0; try { n = apply(gameMaps); } catch (e) { back(); throw e; } if (!n) return 0;
            let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { back(); console.warn('[castelos] o servidor não aceitou; nada mudou'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } return n;
        } finally { running = false; }
    }
    const PA = window.PackAuto; if (PA && PA.run && !PA.run._castles) { const op = PA.run; PA.run = async function () {   // sempre depois das cidades: a porta depende de onde o castelo ficou
        window._worldHold = (window._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[castelos]', e); } finally { window._worldHold--; } }
    }; PA.run._towns = PA.run._castles = true; }

    /* aviso de que o rei tem trabalho novo: aparece na hora em que a missão fica disponível */
    let had = null, who = null;
    function watch() {
        if (typeof player === 'undefined' || !player || !player.stats || !player.stats.skills || !window.Quests || !Quests.available || typeof currentUser === 'undefined' || !currentUser) return;
        const now = QUESTS.filter((q) => q.giver === 'npc_rei' && Quests.available(q)).map((q) => q.id); if (who !== currentUser) { who = currentUser; had = now; return; }
        const novo = now.find((id) => had.indexOf(id) < 0); had = now; if (novo && currentMap !== 'castelo_real') try { setActionText('O Rei Teodoro tem uma missão para você no castelo.', '#f1c40f'); } catch (e) { }
    }
    setInterval(() => { try { watch(); } catch (e) { } }, 3000);
    window.addEventListener('load', () => { try { mergeFolk(); } catch (e) { } });
    window.Castles = { VER, CASTLES, NPCS, QUESTS, apply, run, follow, castleOf };
})();
