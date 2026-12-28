/* ============================================================
   MiniScape 2D - CASTELOS POR DENTRO
   Cada cidade com castelo ganha um mapa próprio para o interior: salão do trono, galerias com quadros, quarto da princesa,
   aposentos do rei, quarto do príncipe, hóspedes, banho, conselho, biblioteca, banquete, cozinha, quartel e arsenal. O rei dá missões conforme o nível do jogador.
   • Só o admin cria (Castles.run, chamado depois de Towns.run no login); o mundo é salvo no servidor e os jogadores o recebem.
   • Feito uma vez por versão (VER): o interior guarda m.k1, e a cidade também. Depois disso o mapa é do editor: o que for mudado ou apagado não volta.
   • A porta fica no portão da casa de estilo 'castle' (nunca em coordenada fixa) e acompanha o castelo se ele mudar de lugar.
   • Para pôr castelo em outra cidade, acrescente uma linha em CASTLES.
   ============================================================ */
(function () {
    'use strict';
    const M2 = window.Maps2, CA = window.CastleArt; if (!M2 || !CA) return;
    const V = window.Vault, VER = V ? 3 : 2, W = 3360, H = 2800, CX = 1680, ENTRY = 2610, GATE = [96, 124];
    /* cidade -> interior */
    const CASTLES = { vila_real: { id: 'castelo_real', name: 'Castelo Real' } };

    /* ============================ QUEM MORA NO CASTELO ============================ */
    // [chave, nome, roupa, cor, pele, altura, fala]
    const FOLK = [
        ['npc_rei', 'Rei Teodoro', 'king', '#9b2233', '#e0ac7a', 52, 'Bem-vindo ao meu castelo, aventureiro. Quando o reino precisar de uma espada de confiança, é a você que vou chamar.'],
        ['npc_princesa', 'Princesa Isabela', 'princess', '#d86a9c', '#f1c27d', 48, 'Oh, uma visita! Este é o meu quarto. Da janela dá para ver o jardim inteiro.'],
        ['npc_capitao', 'Capitã Duarte', 'royalguard', '#8f1f2e', '#c68642', 48, 'Eu respondo pela segurança do Rei. Mantenha a espada na bainha aqui dentro.'],
        ['guarda_real', 'Guarda Real', 'royalguard', '#9b2233', '#e0ac7a', 46, 'Pela Coroa! Pode passar, mas se comporte.'],
        ['npc_conselheiro', 'Conselheiro Celso', 'wizard', '#2b4c9b', '#f1c27d', 50, 'O Rei chama cada um quando chega a hora. Fique mais forte e volte: sempre há trabalho para quem está pronto.'],
        ['npc_sombra', 'Kage, a Sombra do Rei', 'shadow', '#1c1a2c', '#d8b090', 48, 'Você me viu? Interessante. Quase ninguém olha atrás do trono. Eu protejo o Rei daquilo que os guardas não enxergam.'],
        ['npc_principe', 'Príncipe Henrique', 'prince', '#3a62b8', '#f1c27d', 46, 'Um dia tudo isto vai ser meu. Até lá, só queria que me deixassem sair do castelo.'],
        ['npc_duquesa', 'Duquesa Amélia', 'noble', '#6a3a7a', '#f1d6b8', 46, 'Já reparou no retrato riscado? Ninguém no castelo gosta de falar do Rei Aldric.'],
        ['npc_barao', 'Barão Fontes', 'baron', '#4a6a3a', '#e0ac7a', 46, 'Venho aqui só pelos quadros. E pelo banquete. Mais pelo banquete.'],
        ['npc_mordomo', 'Mordomo Baltazar', 'butler', '#2a2a38', '#f1d6b8', 46, 'Seja bem-vindo! Siga o tapete vermelho até o Rei. Pela Grande Galeria você chega ao banquete, à biblioteca e ao quartel. Os quartos ficam nos corredores ao lado do trono.'],
        ['npc_cozinheira', 'Cozinheira Zilda', 'cook', '#c8604a', '#8d5524', 46, 'Cuidado com a panela quente! Tem banquete quase toda noite e nunca sobra nada.'],
        ['npc_aia', 'Aia Leonor', 'maid', '#5a6a9a', '#e0ac7a', 46, 'Eu cuido da princesa desde pequena. Fale baixinho, por favor.']
    ];
    if (V) FOLK.push.apply(FOLK, V.FOLK);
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
        { id: 'k_rei4', giver: 'npc_rei', req: 'k_rei3', lvl: 24, title: 'Os Mortos Inquietos', intro: 'Fantasmas saíram das covas e assustam quem passa pela Estrada Sombria. Derrote 6 Almas Penadas.', done: 'Que eles descansem, enfim. E que o povo também consiga dormir.', obj: kill('grave_ghost', 6), reward: { coins: 800, xp: { combat: 260, prayer: 60 }, items: [['Mana Potion', 3]] }, where: 'Cemitério e Estrada Sombria' },
        { id: 'k_rei5', giver: 'npc_rei', req: 'k_rei4', lvl: 34, title: 'A Honra dos Antepassados', intro: 'Os cavaleiros da Cripta Real juraram servir à minha família. Hoje servem a outra vontade. Liberte 5 Guardiões da Cripta.', done: 'Eram homens leais. Obrigado por devolver a paz a eles.', obj: kill('crypt_knight', 5), reward: { coins: 1200, xp: { combat: 420 }, items: [['Greater Health Potion', 3]] }, where: 'Cemitério e Cripta Real' },
        { id: 'k_rei6', giver: 'npc_rei', req: 'k_rei5', lvl: 38, title: 'Vozes na Escuridão', intro: 'Alguém está acordando os mortos. O Conselheiro Celso aponta para os necromantes. Derrote 3 deles.', done: 'Então era verdade. Precisamos ficar atentos ao que vem da fortaleza.', obj: kill('necromancer', 3), reward: { coins: 1500, xp: { combat: 520, magic: 120 }, items: [['Amulet of Warding', 1]] }, where: 'Cemitério, Cripta Real e Fortaleza' },
        { id: 'k_rei7', giver: 'npc_rei', req: 'k_rei6', lvl: 42, title: 'As Muralhas Negras', intro: 'Cavaleiros negros se reúnem na fortaleza. Antes de marchar contra ela, preciso que você derrote 5 deles.', done: 'O caminho está aberto. Agora só falta o senhor daquele lugar.', obj: kill('dark_knight', 5), reward: { coins: 1900, xp: { combat: 700 }, items: [['Mithril Bar', 2]] }, where: 'Fortaleza e Cripta Real' },
        { id: 'k_rei8', giver: 'npc_rei', req: 'k_rei7', lvl: 50, title: 'Pela Coroa e Pelo Povo', intro: 'Chegou a hora. O senhor da guerra comanda tudo de dentro da fortaleza. Derrote-o, e talvez a gente descubra a quem ele obedece.', done: 'De joelhos ninguém fica diante de você. Hoje o Rei é quem se curva. Mas ele caiu dizendo que protegia o rei... e não era de mim que falava. Volte a me procurar.', obj: kill('warlord', 1), reward: { coins: 4000, xp: { combat: 1500, hp: 300 }, items: [['Mithril Sword', 1], ['Soul Gem', 1]] }, where: 'Fortaleza' },
        { id: 'k_princesa1', giver: 'npc_princesa', title: 'Chá para o Papai', intro: 'Papai anda cansado e não admite. Quero fazer um chá para ele. Você me traz 4 Erva Curativa?', done: 'Que cheiro bom! Ele vai dizer que não precisa e vai tomar tudo.', obj: have('Healing Herb', 4), reward: { coins: 180, xp: { farming: 60, alchemy: 40 }, items: [['Health Potion', 2]] } },
        { id: 'k_princesa2', giver: 'npc_princesa', req: 'k_princesa1', title: 'Carta para Silvaluz', intro: 'Tenho uma amiga elfa, a Nimwe, mas não me deixam viajar sem escolta. Você leva esta carta até ela?', done: 'Uma carta da Isabela! Ela desenhou o jardim do castelo... Diga que eu também sinto saudade.', obj: talk('mor_elfa'), reward: { coins: 300, xp: { combat: 80 }, items: [['Gold Ring', 1]] }, where: 'Silvaluz' },
        { id: 'k_capitao', giver: 'npc_capitao', lvl: 8, title: 'Treino de Verdade', intro: 'Quer respeito nesta sala? Então saia e derrote 5 orcs. Boneco de palha não revida, orc sim.', done: 'Voltou inteiro. A guarda agora conhece o seu nome.', obj: kill('orc_base', 5), reward: { coins: 280, xp: { combat: 110, defence: 60 }, items: [['Guard Potion', 1]] }, where: 'Mina de Pedra e Trilha da Serra' },
        { id: 'k_principe', giver: 'npc_principe', title: 'Uma Espada de Verdade', intro: 'Meu pai só me deixa treinar com espada de madeira! Você me consegue uma Espada de Aço? Fica entre nós.', done: 'Olha esse brilho! Se alguém perguntar, foi um presente do Barão.', obj: have('Steel Sword', 1), reward: { coins: 600, xp: { combat: 120, defence: 60 }, items: [['Guard Potion', 2]] } },
        { id: 'k_sombra1', giver: 'npc_sombra', lvl: 14, title: 'Olhos no Escuro', intro: 'Tenho ouvidos em cada cidade. Em Corvália, quem escuta por mim é a Veleira Agnes. Diga a ela: a vela queima dos dois lados.', done: 'A vela queima dos dois lados... Então foi a Sombra que te mandou. Diga que os mantos escuros voltaram.', obj: talk('mor_vela'), reward: { coins: 350, xp: { combat: 120 }, items: [['Mana Potion', 2]] }, where: 'Corvália' },
        { id: 'k_sombra2', giver: 'npc_sombra', req: 'k_sombra1', lvl: 24, title: 'Mantos Escuros', intro: 'A Ordem do Eclipse mandou gente para espionar o castelo. Apague 6 cultistas antes que cheguem perto do Rei. Sem testemunhas.', done: 'Silencioso e rápido. Você teria futuro nas sombras.', obj: kill('cultista_eclipse', 6), reward: { coins: 900, xp: { combat: 320 }, items: [['Greater Health Potion', 2]] }, where: 'Falésias do Vento e outras regiões' },
        { id: 'k_sombra3', giver: 'npc_sombra', req: 'k_sombra2', lvl: 34, title: 'Páginas Proibidas', intro: 'Os cultistas aprendem com livros que deviam ter queimado. Traga 3 Tomo Sombrio. Não leia nenhum em voz alta.', done: 'Vão para o fogo hoje à noite. Você leu? Não me responda.', obj: have('Dark Tome', 3), reward: { coins: 1400, xp: { magic: 260, combat: 200 }, items: [['Amulet of Warding', 1]] } },
        { id: 'k_sombra4', giver: 'npc_sombra', req: 'k_sombra3', lvl: 46, title: 'O Que Vem das Ruínas', intro: 'Um mago enlouquecido jurou apagar a linhagem do Rei. Os guardas nem sabem que ele existe. Encontre-o e termine isso.', done: 'O Rei dormiu bem esta noite e nunca vai saber por quê. É assim que deve ser. Obrigado.', obj: kill('mad_mage', 1), reward: { coins: 3500, xp: { combat: 1100, magic: 300 }, items: [['Soul Gem', 1], ['Mithril Shield', 1]] }, where: 'Torre do Mago, em Silvaluz' },
        { id: 'k_cozinha', giver: 'npc_cozinheira', title: 'Banquete Real', intro: 'O banquete é hoje e o pescador não apareceu! Preciso de 6 Peixe Assado, rápido!', done: 'Salvou o jantar! Olha, separei um pão para você também.', obj: have('Cooked Fish', 6), reward: { coins: 220, xp: { cooking: 90 }, items: [['Bread', 3]] } }
    ];
    if (window.Quests) QUESTS.forEach((q) => Quests.add(q));

    /* ============================ O MAPA ============================
       Sul: portão, salão de entrada, banquete, cozinha, quartel e arsenal. Meio: Grande Galeria, de ponta a ponta. Norte: salão do trono no centro,
       com dois corredores (oeste e leste) que levam aos quartos. Todo cômodo tem porta. */
    /* quadros: [modelo, nome, texto que aparece para quem chega perto] */
    const KINGS = [
        [4, 'Rei Aldemar I, o Fundador', 'Ergueu a primeira torre com as próprias mãos.'], [5, 'Rainha Yasmina', 'Trouxe as sementes que hoje enchem o jardim.'], [6, 'Rei Bertoldo, o Ruivo', 'Venceu a Guerra dos Três Invernos.'], [3, 'General Baldur', 'Irmão de Bertoldo. Segurou a ponte sozinho.'],
        [7, 'Rainha Violante', 'Abriu a biblioteca do castelo ao povo.'], [9, 'Rei Aldric, o Rei Esquecido', 'O retrato foi riscado. Ninguém diz por quem.'], [10, 'Lorde Tibúrcio', 'Construiu as muralhas de Vila Real.'], [11, 'Rainha Rosamund', 'Dizem que falava com as raposas da floresta.'],
        [12, 'Rei Osvaldo, o Breve', 'Reinou por nove dias. Oito deles, de cama.'], [1, 'Rei Teodoro', 'O rei de hoje, no dia da coroação.'], [2, 'Rainha Beatriz', 'Mãe de Isabela e Henrique. Faz muita falta.'], [8, 'Príncipe Henrique', 'O filho do rei, aos quinze anos.']];
    const ALDREN = 'Sir Aldren enfrenta Kharzul, o Dragão Negro.', ALDREN0 = 'Um cavaleiro sem nome enfrenta a fera.';   // ALDREN0 = legenda gravada nos castelos já criados
    const LANDS = [[1, 'Vila Real', 'O castelo visto da estrada do rei.'], [2, 'O Farol da Vila', 'A luz que guia os barcos na costa oeste.'], [3, 'Montanhas de Pedralta', 'De lá vem a pedra destas paredes.'], [4, 'A Queda do Dragão', ALDREN], [5, 'Areias do Sul', 'Presente dos mercadores do deserto.'], [6, 'Silvaluz ao Anoitecer', 'Os elfos levaram dez anos para pintar.'], [7, 'Inverno em Invernia', 'O frio parece sair da moldura.'], [8, 'Batalha dos Dois Estandartes', 'O dia em que o reino virou um só.']];

    function build(idx, C, town, landing) {
        const E = [], ground = []; let n = 0; const base = 600000 + (400 + idx) * 5000, nid = () => base + (n++);
        const S = (k) => M2.dsz(k);
        const floor = (kind, x, y, w, h) => { const col = Object.keys(CA.FLOORS).find((c) => CA.FLOORS[c].v === 'paint_' + kind); ground.push({ id: nid(), type: 'paint', name: 'Chão', color: col, x, y, w, h, active: true }); };
        const put = (kind, x, y, w, h, v) => { const o = { id: nid(), type: 'decor', kind, name: CATALOG.DECOR[kind].name, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), active: true }; if (v) o.v = v; E.push(o); return o; };
        /* peça pela base: cx = meio, b = linha onde encosta no chão */
        const d = (kind, cx, b, v, k) => { const s = S(kind); k = k || 1; return put(kind, cx - s[0] * k / 2, b - s[1] * k, s[0] * k, s[1] * k, v); };
        const wallV = (x, y0, y1) => put('castle_top', x, y0, 24, y1 - y0), topH = (x0, x1, y) => put('castle_top', x0, y, x1 - x0, 24);
        /* parede de x0 a x1 com portas: doors = [[meio, vão, modelo]] */
        const wallH = (x0, x1, y, v, doors) => { let x = x0; (doors || []).forEach((q) => { const a = q[0] - q[1] / 2, b = q[0] + q[1] / 2; if (a > x) put('castle_wall', x, y, a - x, 104, v); put('castle_door', a - 14, y - 22, q[1] + 28, 127, q[2]); x = b; }); if (x1 > x) put('castle_wall', x, y, x1 - x, 104, v); };
        const sideDoor = (x, y0, y1, v) => put('castle_sidedoor', x, y0, 24, y1 - y0, v);
        const npc = (key, x, b, o) => { const D = npcDB[key] || NPCS[key], e = Object.assign({ id: nid(), type: 'npc', dbKey: key, name: D.name, x: Math.round(x - D.w / 2), y: Math.round(b - D.h), w: D.w, h: D.h, active: true }, o || {}); if (e.walk) e.walk = [[x, b]].concat(e.walk).map((p) => p.join(',')).join(';'); E.push(e); return e; };
        const guard = (x, b, o) => npc('guarda_real', x, b, Object.assign({ shy: 80 }, o));
        const art = (q, land, cx, wy) => { const k = land ? 'kingdom_painting' : 'king_portrait', s = S(k), e = put(k, cx - s[0] / 2, wy + 22 + (80 - s[1]) / 2, s[0], s[1], q[0]); e.name = q[1]; e.info = q[2]; return e; };
        /* enche um trecho de parede (y = topo dela) com quadros, um a cada ~150 px, e arandelas entre eles */
        let ik = 0, il = 0; const hang = (x0, x1, wy, step) => {
            const w = x1 - x0, c = Math.max(1, Math.floor(w / (step || 150))), g = w / c; for (let i = 0; i < c; i++) { const land = i % 3 === 1 && g > 125, q = land ? LANDS[il++ % LANDS.length] : KINGS[ik++ % KINGS.length]; art(q, land, x0 + g * (i + 0.5), wy); if (i) d('wall_sconce', x0 + g * i, wy + 80); }
        };

        /* ---------- pisos ---------- */
        floor('marble_royal', 1136, 0, 1088, H); floor('marble_royal', 0, 1500, W, 460); floor('marble', 0, 620, 1136, 360); floor('marble', 2224, 620, 1136, 360); floor('marble', 0, 940, 256, 620); floor('marble', 3104, 940, 256, 620);
        floor('parquet_rose', 0, 0, 1136, 640); floor('parquet', 2224, 0, 648, 640); floor('mosaic', 2872, 0, 488, 640); floor('parquet', 256, 980, 880, 540); floor('parquet', 2224, 980, 880, 540);
        floor('slab', 0, 1960, 468, H - 1960); floor('parquet', 468, 1960, 680, H - 1960); floor('slab', 2212, 1960, 1148, H - 1960);
        floor('rug_blue', 64, 1730, W - 128, 110); floor('rug_purple', 64, 820, 1040, 90); floor('rug_purple', 2256, 820, 1040, 90); floor('rug_purple', 88, 940, 92, 540); floor('rug_purple', 3180, 940, 92, 540);
        floor('rug_red', CX - 80, 340, 160, H - 340);
        floor('rug_pink', 620, 300, 396, 200); floor('rug_red', 2380, 300, 330, 200); floor('rug_green', 330, 1210, 284, 200); floor('rug_blue', 2310, 1270, 254, 130); floor('rug_green', 2770, 1290, 226, 130); floor('rug_red', 540, 2230, 536, 460);

        /* ---------- paredes e portas ---------- */
        wallH(24, 476, 0, 4); wallH(500, 1136, 0, 4); wallH(1160, 2200, 0); wallH(2224, 2860, 0, 5); wallH(2884, 3336, 0, 6);
        wallH(24, 1136, 620, 0, [[250, 100, 3], [818, 100, 3]]); wallH(2224, 3336, 620, 0, [[2542, 100, 2], [3110, 100, 5]]);
        wallH(268, 676, 980, 7); wallH(700, 1136, 980, 8); wallH(2224, 2650, 980, 6); wallH(2674, 3092, 980, 7);
        wallH(24, W - 24, 1500, 0, [[134, 100, 1], [472, 100, 1], [918, 100, 1], [CX, 200, 2], [2437, 100, 5], [2883, 100, 1], [3226, 100, 1]]);
        wallH(24, 456, 1960, 0, [[240, 100, 1]]); wallH(480, 1136, 1960, 5, [[808, 160, 2]]); wallH(1160, 2200, 1960, 0, [[CX, 200, 2]]); wallH(2224, 2700, 1960, 0, [[2462, 100, 4]]); wallH(2724, W - 24, 1960, 0, [[3030, 100, 4]]);
        wallH(24, 456, 2420, 0, [[240, 100, 1]]); wallH(2724, W - 24, 2420, 0, [[3030, 100, 4]]);
        wallV(0, 0, H); wallV(W - 24, 0, H); wallV(476, 0, 640); wallV(2860, 0, 640); wallV(244, 980, 1520); wallV(676, 980, 1520); wallV(2650, 980, 1520); wallV(3092, 980, 1520); wallV(456, 1960, H); wallV(2700, 1960, H);
        [1136, 2200].forEach((x) => { wallV(x, 0, 770); wallV(x, 930, 1520); wallV(x, 1960, H); sideDoor(x, 760, 940, 2); });
        topH(0, CX - 60, H - 24); topH(CX + 60, W, H - 24);

        /* ---------- salão do trono ---------- */
        d('throne_drape', CX, 103); d('throne_dais', CX, 372, 0, 1.15); const TB = 268; d('throne', CX, TB, 0, 1.4);
        [1225, 1345, 2015, 2135].forEach((x) => d('royal_window', x, 102)); [1465, 1895].forEach((x, i) => d('tapestry', x, 100, i ? 2 : 1));
        { const r = npc('npc_rei', CX, TB - 14, { name: C.king || NPCS.npc_rei.name, sit: 40 }); r.x -= 5; r.w = 40; r.y -= 14; r.h += 14; }
        npc('npc_sombra', CX + 108, 188, { shy: 120, hide: 1 });   // atrás do trono, no escuro
        [CX - 150, CX + 150].forEach((x) => d('candelabra', x, 300)); [CX - 250, CX + 250].forEach((x) => { d('royal_vase', x, 190); d('bust', x, 330, x < CX ? 1 : 2); });
        [1330, 2030].forEach((x) => { for (let y = 420; y < 1450; y += 240) d('castle_column', x, y); for (let y = 540; y < 1450; y += 240) d('candelabra', x, y); });
        [1195, 2165].forEach((x, i) => { [300, 480, 660].forEach((y) => d('armor_stand', x, y, 2)); [1080, 1330].forEach((y) => d('indoor_plant', x, y, i + 1)); [1200, 1450].forEach((y) => d('bust', x, y, 3)); });
        guard(CX - 215, 420); guard(CX + 215, 420); for (let y = 500; y <= 1400; y += 100) { guard(CX - 118, y); guard(CX + 118, y); }
        guard(1460, 720, { name: 'Guarda da Ronda', walk: [[1460, 1400], [1240, 1400], [1240, 720]] }); guard(1900, 1400, { name: 'Guarda da Ronda', walk: [[1900, 720], [2110, 720], [2110, 1400]] });

        /* ---------- Grande Galeria ---------- */
        [[192, 414], [530, 860], [976, 1130], [1166, 1560], [1800, 2194], [2230, 2380], [2495, 2826], [2941, 3088]].forEach((s) => hang(s[0], s[1], 1500, 135));
        [330, 1050, 1280, 1420, 1940, 2080, 2310, 2660, 3020].forEach((x, i) => d(i % 2 ? 'bust' : 'royal_vase', x, 1662, i % 3 + 1)); [[600, 1], [1420, 1], [1940, 1], [2700, 3]].forEach((q) => d('royal_sofa', q[0], 1938, q[1])); [60, 380, 1000, 1200, 2160, 2330, 2860, 3300].forEach((x, i) => d('indoor_plant', x, 1938, i % 3 + 1)); [500, 1300, 2060, 2580].forEach((x) => d('candelabra', x, 1938)); [60, 3300].forEach((x) => d('armor_stand', x, 1680, 2));
        [[CX, 135], [808, 112]].forEach((q) => { guard(q[0] - q[1], 1645); guard(q[0] + q[1], 1645); }); [CX - 135, CX + 135].forEach((x) => guard(x, 1935));
        guard(200, 1875, { name: 'Guarda da Galeria', walk: [[1480, 1875]] }); guard(3160, 1700, { name: 'Guarda da Galeria', walk: [[1880, 1700]] });
        npc('npc_duquesa', 1130, 1720); npc('npc_barao', 2260, 1725);

        /* ---------- corredores dos quartos ---------- */
        [[30, 190], [310, 470], [505, 758], [878, 1130]].forEach((s) => { hang(s[0], s[1], 620, 125); hang(3360 - s[1], 3360 - s[0], 620, 125); });
        [[60, 1], [400, 2], [640, 3], [1000, 1]].forEach((q) => [q[0], W - q[0]].forEach((x) => d('bust', x, 782, q[1]))); [330, 560, 940].forEach((x) => [x, W - x].forEach((k) => d('candelabra', k, 966))); [420, 700, 1010].forEach((x, i) => [x, W - x].forEach((k) => d('indoor_plant', k, 966, i + 1)));
        [758, 878].forEach((x) => guard(x, 765, { name: 'Guarda da Princesa' })); [2482, 2602].forEach((x) => guard(x, 765, { name: 'Guarda do Rei' })); [1095, 2265].forEach((x) => { guard(x, 755); guard(x, 945); });
        guard(300, 930, { walk: [[1060, 930]] }); guard(3060, 930, { walk: [[2300, 930]] });
        [55, W - 55].forEach((x) => { [1100, 1300].forEach((y) => d('armor_stand', x, y, 2)); [1200, 1400].forEach((y) => d('candelabra', x, y)); }); [213, W - 213].forEach((x) => [1140, 1340].forEach((y) => d('royal_vase', x, y, 3)));

        /* ---------- quarto da princesa ---------- */
        [640, 996].forEach((x) => d('royal_window', x, 102, 2)); [720, 916].forEach((x) => d('wall_sconce', x, 78)); d('grand_bed', 818, 268, 1); [712, 924].forEach((x) => d('nightstand', x, 190)); d('wardrobe', 546, 172, 2); d('vanity', 1086, 178, 1); d('royal_portrait', 1086, 70, 2);
        d('folding_screen', 556, 300, 1); d('dress_form', 530, 395, 1); d('dress_form', 582, 400, 2); d('tall_mirror', 540, 500); d('harp', 1096, 300); d('jewel_case', 1104, 380); d('royal_sofa', 690, 420, 2); d('tea_table', 690, 478); d('royal_sofa', 946, 420, 2); d('tea_table', 946, 478); d('royal_rug', 818, 560, 2, 0.8);
        [[1040, 450, 1], [1075, 478, 2], [1040, 500, 3], [640, 540, 2]].forEach((q) => d('plush', q[0], q[1], q[2])); [530, 1106].forEach((x) => d('indoor_plant', x, 608, 3)); [690, 946].forEach((x) => d('candelabra', x, 606)); [600, 1040].forEach((x) => d('royal_vase', x, 606, 2)); d('royal_vase', 620, 172, 1); d('royal_vase', 1015, 172, 1);
        npc('npc_princesa', 818, 390); npc('npc_aia', 1010, 560);
        /* sala de brinquedos da princesa */
        d('royal_window', 250, 102, 2); [150, 350].forEach((x) => d('wall_sconce', x, 78)); d('dollhouse', 74, 172); d('dollhouse', 150, 168); d('bookcase', 415, 160); d('rocking_horse', 330, 200); d('royal_rug', 250, 400, 2, 1.1); d('toy_blocks', 215, 345); d('toy_blocks', 300, 385); d('easel', 60, 330, 6); d('easel', 60, 440, 1); d('royal_sofa', 405, 330, 2); d('tea_table', 405, 400);
        [[180, 385, 1], [250, 330, 3], [330, 335, 2], [120, 230, 2], [405, 470, 1], [130, 520, 3]].forEach((q) => d('plush', q[0], q[1], q[2])); d('indoor_plant', 60, 606, 3); d('candelabra', 440, 606); d('jewel_case', 120, 600); d('vanity', 380, 606, 1);

        /* ---------- aposentos do rei ---------- */
        [2364, 2720].forEach((x) => d('royal_window', x, 102, 1)); [2444, 2640].forEach((x) => d('wall_sconce', x, 78)); d('grand_bed', 2542, 268, 2); [2436, 2648].forEach((x) => d('nightstand', x, 190)); d('fireplace', 2292, 168); d('wardrobe', 2812, 172, 1); d('trophy_head', 2812, 64);
        d('royal_sofa', 2300, 330, 1); d('tea_table', 2300, 392); d('royal_chair', 2300, 470, 2); d('royal_chair', 2770, 335, 1); d('royal_desk', 2770, 395); d('globe', 2822, 480); d('treasure_chest', 2440, 372); d('treasure_chest', 2640, 372); d('royal_rug', 2542, 420, 1, 0.8);
        d('bookcase', 2280, 600); [2255, 2830].forEach((x, i) => d('armor_stand', x, i ? 606 : 250, 2)); d('weapon_rack', 2740, 602); d('indoor_plant', 2365, 606, 2); d('candelabra', 2430, 606); d('candelabra', 2655, 606); d('royal_vase', 2736, 180, 1); d('royal_vase', 2370, 180, 1);
        /* banho real */
        d('royal_window', 3110, 102, 3); [3010, 3210].forEach((x) => d('wall_sconce', x, 78)); d('washstand', 2950, 174); d('washstand', 3030, 174); d('wardrobe', 3290, 172, 2); d('folding_screen', 3185, 190, 2); d('royal_rug', 3110, 450, 3, 1.1); d('royal_bath', 3110, 395, 0, 1.2); d('tall_mirror', 2920, 330); d('dress_form', 2925, 440, 3); d('indoor_plant', 3300, 330, 1); d('indoor_plant', 3300, 606, 1); d('indoor_plant', 2925, 606, 1); [3000, 3220].forEach((x) => { d('candelabra', x, 340); d('royal_vase', x, 600, 3); }); d('royal_sofa', 3265, 470, 3);

        /* ---------- sala do conselho ---------- */
        art(LANDS[7], 1, 472, 980); [380, 565].forEach((x) => d('wall_sconce', x, 1058)); d('bookcase', 322, 1140); d('bookcase', 622, 1140); d('globe', 420, 1140); d('armor_stand', 530, 1140, 1); [400, 472, 544].forEach((x) => d('royal_chair', x, 1264)); d('war_table', 472, 1350); [410, 534].forEach((x) => d('royal_chair', x, 1405, 2)); d('candelabra', 300, 1300); d('candelabra', 645, 1300); d('indoor_plant', 300, 1486, 2); d('indoor_plant', 645, 1486, 2); d('bust', 380, 1486, 1); d('bust', 560, 1486, 2); npc('npc_conselheiro', 585, 1320);
        /* biblioteca */
        [752, 847, 990, 1085].forEach((x) => d('bookcase', x, 1140)); [752, 1085].forEach((x) => { d('bookcase', x, 1310); d('bookcase', x, 1480); }); d('royal_rug', 918, 1370, 4); d('royal_chair', 918, 1245); d('royal_desk', 918, 1300); d('globe', 850, 1470); d('candelabra', 835, 1300); d('candelabra', 1000, 1300); d('tea_table', 990, 1470); d('wall_sconce', 918, 1058);
        /* quarto do príncipe */
        d('royal_window', 2300, 1082, 3); art(KINGS[11], 0, 2570, 980); d('grand_bed', 2437, 1246, 3); d('nightstand', 2335, 1172); d('nightstand', 2540, 1172); d('bookcase', 2275, 1290); d('weapon_rack', 2600, 1290); d('straw_dummy', 2620, 1200); d('royal_chair', 2280, 1405); d('royal_desk', 2290, 1462); d('armor_stand', 2620, 1400, 1); d('rocking_horse', 2560, 1484); d('indoor_plant', 2625, 1488, 1); d('candelabra', 2370, 1484); d('trophy_head', 2370, 1050); npc('npc_principe', 2437, 1345);
        /* quarto de hóspedes */
        d('royal_window', 2750, 1082, 4); d('royal_window', 3016, 1082, 4); d('grand_bed', 2883, 1246, 4); d('nightstand', 2781, 1172); d('nightstand', 2985, 1172); d('wardrobe', 3050, 1290, 1); d('tall_mirror', 2705, 1280); d('royal_sofa', 2770, 1400, 4); d('tea_table', 2770, 1465); d('vanity', 3040, 1470, 2); d('indoor_plant', 2705, 1488, 1); d('candelabra', 2960, 1486); d('royal_vase', 2965, 1330, 1);

        /* ---------- salão de entrada ---------- */
        [[1166, 1560], [1800, 2194]].forEach((s) => hang(s[0], s[1], 1960, 130)); [1330, 2030].forEach((x) => { [2260, 2500, 2740].forEach((y) => d('castle_column', x, y)); [2380, 2620].forEach((y) => d('candelabra', x, y)); }); [1195, 2165].forEach((x) => { [2200, 2420, 2640].forEach((y) => d('armor_stand', x, y, 2)); [2310, 2530, 2750].forEach((y) => d('indoor_plant', x, y, 2)); }); [1440, 1920].forEach((x) => { d('royal_vase', x, 2130, 3); d('royal_vase', x, 2755, 1); });
        for (let y = 2180; y <= 2620; y += 110) { guard(CX - 118, y); guard(CX + 118, y); } npc('npc_mordomo', CX + 190, 2670);
        /* sala de banquete */
        [560, 1060].forEach((x) => d('royal_window', x, 2062, 1)); [650, 966].forEach((x) => d('tapestry', x, 2060, 1)); d('fireplace', 560, 2150); d('kitchen_counter', 1060, 2130, 1); [[2360], [2600]].forEach((q) => [675, 941].forEach((x) => { [-72, 0, 72].forEach((k) => { d('royal_chair', x + k, q[0] - 76); d('royal_chair', x + k, q[0] + 50, 2); }); d('feast_table', x, q[0]); })); [512, 1104].forEach((x) => { [2300, 2520].forEach((y) => d('candelabra', x, y)); [2420, 2755].forEach((y) => d('indoor_plant', x, y, 2)); }); d('harp', 1000, 2752); d('royal_vase', 620, 2752, 1);
        /* cozinha e despensa */
        [120, 370].forEach((x) => d('pot_rack', x, 2020)); d('kitchen_stove', 96, 2150); d('kitchen_counter', 360, 2130, 2); d('kitchen_stove', 96, 2290); d('kitchen_counter', 390, 2250, 1); d('kitchen_counter', 250, 2320, 1); d('barrel', 60, 2405); d('crates', 120, 2408); d('barrel', 420, 2405); d('barrel', 380, 2408); npc('npc_cozinheira', 240, 2225);
        d('pantry_shelf', 84, 2580); d('pantry_shelf', 400, 2580); d('wine_rack', 74, 2750); d('wine_rack', 408, 2750); d('barrel', 160, 2755); d('barrel', 200, 2758); d('crates', 310, 2755);
        /* quartel */
        [[2270, 1], [2355, 1], [2572, 3], [2657, 3]].forEach((q) => { d('bunk_bed', q[0], 2195, q[1]); d('bunk_bed', q[0], 2420, q[1]); }); [2310, 2615].forEach((x) => d('tapestry', x, 2060, x < 2462 ? 1 : 2)); d('tavtable', 2380, 2600); d('tavtable', 2560, 2600); d('weapon_rack', 2300, 2750); d('armor_stand', 2670, 2620, 1); d('armor_stand', 2670, 2750, 1); d('barrel', 2380, 2752); d('crates', 2600, 2752); d('candelabra', 2250, 2620); guard(2462, 2500, { name: 'Guarda de Folga' }); guard(2300, 2560, { name: 'Guarda de Folga' });
        /* arsenal e sala de treino */
        [2790, 2895, 3165, 3270].forEach((x) => d('weapon_rack', x, 2125)); [2800, 2900, 3160, 3260].forEach((x, i) => d('armor_stand', x, 2290, i % 3 + 1)); [2760, 3300].forEach((x) => d('treasure_chest', x, 2400)); [2860, 3200].forEach((x) => d('tapestry', x, 2060, 1)); d('crates', 2850, 2405); d('barrel', 3210, 2405); npc('npc_capitao', 3030, 2270);
        [2790, 2890, 3170, 3270].forEach((x, i) => { d('straw_dummy', x, 2620); guard(x, 2670 + i % 2 * 6, { name: 'Guarda em Treino' }); }); [2780, 3280].forEach((x) => d('weapon_rack', x, 2758)); d('barrel', 2880, 2760); d('barrel', 3180, 2760);

        E.push({ id: 'k_' + C.id + '_b', type: 'portal', look: 'exit', name: 'Sair do Castelo', x: CX - 60, y: H - 140, w: 120, h: 116, active: true, destMap: town, destX: landing[0], destY: landing[1] });
        const M = { id: C.id, name: C.name, width: W, height: H, color: '#4a4550', gridX: null, gridY: null, env: 'castle', indoor: 1, k1: VER, spawn: { x: CX, y: ENTRY }, entities: ground.concat(E) };
        if (V) V.patch(M, base); return M;
    }

    /* castelo de uma versão anterior: entra o desenho novo e o que o Dev colocou à mão fica, no lugar livre mais próximo.
       As missões não dependem do mapa (ficam no personagem, pela chave de quem dá), então o progresso continua. */
    function upgrade(old, fresh, idx) {
        const b0 = 600000 + (400 + idx) * 5000, made = (o) => (typeof o.id === 'number' && o.id >= b0 && o.id < b0 + 5000) || (typeof o.id === 'string' && o.id.indexOf('k_' + fresh.id) === 0);
        const dev = (old.entities || []).filter((o) => o && !made(o)), box = (o) => (o.type === 'decor' || o.type === 'house' ? getHitbox(o) : { x: o.x, y: o.y + (o.h || 30) * 0.6, w: o.w || 30, h: (o.h || 30) * 0.4 }), solid = fresh.entities.filter((o) => o.type === 'decor').map(box).filter(Boolean);
        dev.forEach((o) => {
            if (o.type !== 'paint') { const h = box(o); if (h) { const bad = (dx, dy) => h.x + dx < 26 || h.y + dy < 106 || h.x + dx + h.w > W - 26 || h.y + dy + h.h > H - 26 || solid.some((s) => h.x + dx < s.x + s.w && h.x + dx + h.w > s.x && h.y + dy < s.y + s.h && h.y + dy + h.h > s.y); let ok = !bad(0, 0); for (let r = 20; r < 1200 && !ok; r += 20) for (let a = 0; a < 16 && !ok; a++) { const dx = Math.round(Math.cos(a / 16 * 6.283) * r), dy = Math.round(Math.sin(a / 16 * 6.283) * r); if (!bad(dx, dy)) { o.x += dx; o.y += dy; ok = true; } } } }
            fresh.entities.push(o);
        });
        if (old.gridX !== undefined) { fresh.gridX = old.gridX; fresh.gridY = old.gridY; } return fresh;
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
        mergeFolk(); let n = follow(maps); const base = (i) => 600000 + (400 + i) * 5000;
        Object.keys(CASTLES).forEach((t, i) => {
            const m = maps[t], h = castleOf(m), C = CASTLES[t]; if (!m) return; const g = h && gateOf(h), land = g && [g[0], g[1] + 45], in0 = maps[C.id];
            let exit = in0 && (in0.entities || []).find((o) => o && o.id === 'k_' + C.id + '_b');
            const door = m.entities.find((o) => o && o.type === 'portal' && o.destMap === C.id), was = m.k1;
            if (V && in0 && in0.k1 >= VER) n += V.late(maps, base(i));
            if (V && in0 && in0.k1 === 2) { V.patch(in0, base(i)); V.maps(maps, base(i), C.id); in0.k1 = VER; m.k1 = VER; n++; }   // o castelo grande já existe: só ganha a sala do tesouro e o porão, sem mexer no resto
            else if (in0 && !(in0.k1 >= VER)) {   // interior antigo: entra o castelo novo, e a porta passa a levar ao salão novo
                maps[C.id] = upgrade(in0, build(i, C, t, exit ? [exit.destX, exit.destY] : land || [m.width / 2, m.height / 2]), i); if (door) { door.destX = CX; door.destY = ENTRY; } if (V) V.maps(maps, base(i), C.id); m.k1 = VER; n++;
                exit = maps[C.id].entities.find((o) => o && o.id === 'k_' + C.id + '_b');
            }
            /* A cidade pode ter sido refeita sem a porta (towns.js) no mesmo login em que o interior mudou de versão. m.kd = a porta já foi posta e conferida:
               sem essa marca, ou sem k1 (cidade refeita ou de uma cópia), a porta que falta volta; com ela, porta apagada no editor continua apagada. */
            if (!h || (was >= VER && m.kd)) return;
            if (!maps[C.id]) { maps[C.id] = build(i, C, t, land); if (V) V.maps(maps, base(i), C.id); } else if (exit && !door) { exit.destX = land[0]; exit.destY = land[1]; }
            if (!door) m.entities.push({ id: 'k_' + C.id + '_a', type: 'portal', look: 'gate', name: C.name, x: g[0] - GATE[0] / 2, y: g[1] + 8 - GATE[1], w: GATE[0], h: GATE[1], active: true, destMap: C.id, destX: CX, destY: ENTRY, gx: g[0], gy: g[1] });
            m.k1 = VER; m.kd = 1; n++;
        }); return n;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        const ids = []; Object.keys(CASTLES).forEach((t) => ids.push(t, CASTLES[t].id)); if (V) ids.push(V.T.id, V.P.id); const snap = {}; ids.forEach((id) => { snap[id] = gameMaps[id] && JSON.stringify(gameMaps[id]); });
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
    /* legenda do quadro mais próximo: nome e uma frase, para quem para na frente dele (vale para toque e mouse) */
    function caption(g) {
        const m = typeof gameMaps !== 'undefined' && gameMaps[currentMap]; if (!m || !m.indoor || typeof player === 'undefined' || !player) return; let b = null, bd = 1e9, txt = '';
        for (const o of m.entities) { if (!o || o.active === false) continue; const info = o.info || (o.relic && V && !window.RoyalFavor && V.RELICS[o.relic] && V.RELICS[o.relic][3]); if (!info) continue; const dx = Math.abs(player.x - o.x - o.w / 2), dy = player.y - o.y - o.h; if (dx > 70 || dy < -10 || dy > 110) continue; if (dx + dy * 0.2 < bd) { bd = dx + dy * 0.2; b = o; txt = info === ALDREN0 ? ALDREN : window.Lore ? Lore.caption(o, info) : info; } }
        if (!b) return; g.save(); g.textAlign = 'center'; g.font = 'bold 12px "Palatino Linotype", Georgia, serif'; const w1 = g.measureText(b.name).width; g.font = '11px "Palatino Linotype", Georgia, serif'; const w = Math.max(w1, g.measureText(txt).width) + 20, cx = b.x + b.w / 2, x = Math.max(4, Math.min((m.width || 800) - w - 4, cx - w / 2)), y = b.y - 40;
        g.fillStyle = 'rgba(28,17,8,0.92)'; g.fillRect(x, y, w, 35); g.strokeStyle = '#c9a24a'; g.lineWidth = 1.5; g.strokeRect(x + 1.5, y + 1.5, w - 3, 32); g.fillStyle = '#ffd98a'; g.font = 'bold 12px "Palatino Linotype", Georgia, serif'; g.fillText(b.name, x + w / 2, y + 14); g.fillStyle = '#f0e2bd'; g.font = '11px "Palatino Linotype", Georgia, serif'; g.fillText(txt, x + w / 2, y + 28); g.restore();
    }
    if (window.Art && Art.fxDraw) { const of = Art.fxDraw; Art.fxDraw = function (g) { const r = of.apply(this, arguments); try { caption(g); } catch (e) { } return r; }; }
    setInterval(() => { try { watch(); } catch (e) { } }, 3000);
    window.addEventListener('load', () => { try { mergeFolk(); } catch (e) { } });
    window.Castles = { VER, CASTLES, NPCS, QUESTS, apply, run, follow, castleOf };
})();
