/* ============================================================
   MiniScape 2D - SALA DO TESOURO E PORÃO DO CASTELO
   Dois mapas ligados ao castelo (castles.js chama Vault.patch e Vault.maps ao montar ou atualizar o interior):
   • castelo_tesouro: aberta a todos, só para olhar. Cada relíquia é uma decoração com relic:'<id>'; quem tem favor do rei escolhe por ela (royalfavor.js).
   • castelo_porao: a porta (portal com royal:'porao') fica fechada até Vault.canEnter dizer que sim. O altar da ascensão tem ascend:1.
   ============================================================ */
(function () {
    'use strict';
    const CA = window.CastleArt, C = window.CATALOG; if (!CA || !CA.kit || !C || !C.DECOR.relic_case) return;
    const T = { id: 'castelo_tesouro', name: 'Sala do Tesouro', W: 1760, H: 1280, cx: 880 }, P = { id: 'castelo_porao', name: 'Porão dos Dragões', W: 1440, H: 1280, cx: 720 }, DOOR = 2075, CELLAR = 1528;

    /* ============================ RELÍQUIAS ============================ [peça, modelo, nome, texto] */
    const RELICS = {
        presa_kharzul: ['relic_fang', 0, 'Presa de Kharzul', 'A presa que falta no crânio do Dragão Negro.'],
        asa_kharzul: ['relic_wing', 0, 'Asa de Kharzul', 'Couro que nenhuma flecha atravessou.'],
        coroa_aldric: ['relic_case', 1, 'Coroa Rachada de Aldric', 'Rachou sozinha na noite em que o rei sumiu. Faltam as seis pedras.'],
        machado_hrimgar: ['relic_axe', 0, 'Machado de Hrimgar', 'O gelo do gigante nunca derreteu.'],
        cetro_sahrkal: ['relic_case', 4, 'Cetro de Sahr-Kal', 'O faraó ainda manda procurar por ele.'],
        arco_silvaluz: ['relic_bow', 0, 'Arco de Silvaluz', 'A madeira ainda brota na primavera.'],
        escudo_baldur: ['relic_shield', 0, 'Escudo do General Baldur', 'Segurou a ponte sozinho com ele.'],
        grimorio_zarthul: ['relic_tome', 1, 'Grimório de Zarthul', 'Dizem que o olho da página acompanha quem lê.'],
        tomo_eclipse: ['relic_tome', 2, 'Tomo do Eclipse', 'Tomado da Ordem. Não leia em voz alta.'],
        codice_estrelas: ['relic_tome', 3, 'Códice das Estrelas', 'O mapa do céu muda a cada noite.'],
        olho_serpente: ['relic_case', 3, 'Olho da Serpente', 'Pisca quando ninguém está olhando.'],
        anel_fundador: ['relic_case', 2, 'Anel do Fundador', 'Pertenceu ao Rei Aldemar I.']
    };
    const FOLK = [
        ['npc_tesoureira', 'Tesoureira Firmina', 'noble', '#8a6a1e', '#e0ac7a', 46, 'Pode olhar à vontade, mas não encoste em nada. Só quem ganha um favor do Rei leva uma peça daqui.'],
        ['npc_guardiao', 'Sir Ulrico, o Guardião', 'royalguard', '#3a3446', '#c68642', 50, 'Por esta grade só passa quem recebeu um favor do Rei. O que dorme lá embaixo é mais velho que o castelo.']
    ];

    /* ferramentas de montar mapa; n0 = primeiro id */
    function kit(n0) {
        const E = [], G = []; let n = n0; const nid = () => n++, D = (k) => C.DECOR[k];
        const put = (kind, x, y, w, h, v) => { const o = { id: nid(), type: 'decor', kind, name: D(kind).name, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), active: true }; if (v) o.v = v; E.push(o); return o; };
        const K = {
            E, G, nid, put, d: (kind, cx, b, v, k) => { const s = D(kind); k = k || 1; return put(kind, cx - s.w * k / 2, b - s.h * k, s.w * k, s.h * k, v); },
            floor: (kind, x, y, w, h) => { const color = Object.keys(CA.FLOORS).find((c) => CA.FLOORS[c].v === 'paint_' + kind); G.push({ id: nid(), type: 'paint', name: 'Chão', color, x, y, w, h, active: true }); },
            wallV: (x, y0, y1, v) => put('castle_top', x, y0, 24, y1 - y0, v), topH: (x0, x1, y, v) => put('castle_top', x0, y, x1 - x0, 24, v), side: (x, y0, y1, v) => put('castle_sidedoor', x, y0, 24, y1 - y0, v),
            wallH: (x0, x1, y, v, doors) => { let x = x0; (doors || []).forEach((q) => { const a = q[0] - q[1] / 2, b = q[0] + q[1] / 2; if (a > x) put('castle_wall', x, y, a - x, 104, v); put('castle_door', a - 14, y - 22, q[1] + 28, 127, q[2]); x = b; }); if (x1 > x) put('castle_wall', x, y, x1 - x, 104, v); },
            npc: (key, x, b, o) => { const q = (typeof npcDB !== 'undefined' && npcDB[key]) || Castles.NPCS[key], e = Object.assign({ id: nid(), type: 'npc', dbKey: key, name: q.name, x: Math.round(x - q.w / 2), y: Math.round(b - q.h), w: q.w, h: q.h, active: true }, o || {}); E.push(e); return e; },
            guard: (x, b, o) => K.npc('guarda_real', x, b, Object.assign({ shy: 80 }, o)),
            relic: (id, cx, b) => { const r = RELICS[id], e = K.d(r[0], cx, b, r[1], r[0] === 'relic_case' ? 1.2 : 1); e.name = r[2]; e.relic = id; return e; },
            say: (e, name, info) => { e.name = name; e.info = info; return e; }
        }; return K;
    }
    const portal = (id, look, name, x, y, w, h, to, dx, dy, more) => Object.assign({ id, type: 'portal', look, name, x, y, w, h, active: true, destMap: to, destX: dx, destY: dy }, more || {});

    /* ============================ SALA DO TESOURO ============================
       Oeste: ala dos grimórios. Centro: relíquias. Leste: antecâmara do porão. */
    function treasury(n0, castle) {
        const K = kit(n0), { d, floor, wallV, wallH, topH, side, npc, guard, relic, say } = K, { W, H, cx } = T, X = (k) => [cx - k, cx + k];
        floor('marble_royal', 440, 0, 880, H); floor('parquet', 0, 0, 440, H); floor('slab_dark', 1320, 0, 440, H); floor('rug_red', cx - 80, 390, 160, H - 390); floor('rug_purple', 60, 210, 344, 420); floor('rug_black', CELLAR - 56, 100, 112, 620); floor('rug_red', 470, 730, 250, 110); floor('rug_red', 1040, 730, 250, 110);
        wallH(24, 440, 0, 8); wallH(464, 1296, 0, 5); wallH(1320, W - 24, 0, 10); wallV(0, 0, H); wallV(W - 24, 0, H, 2); [440, 1296].forEach((x, i) => { wallV(x, 0, 890); wallV(x, 1050, H); side(x, 880, 1060, i ? 4 : 1); }); topH(0, cx - 60, H - 24); topH(cx + 60, W, H - 24);
        /* centro */
        d('trophy_head', cx, 66); X(80).forEach((x) => d('wall_sconce', x, 78)); X(190).forEach((x) => d('tapestry', x, 100, 1)); X(365).forEach((x) => d('wall_sconce', x, 78)); say(d('kingdom_painting', cx - 285, 80, 4), 'A Queda do Dragão', 'Kharzul caiu, e esta sala nasceu para guardar o que sobrou.'); say(d('kingdom_painting', cx + 285, 80, 8), 'Batalha dos Dois Estandartes', 'Metade deste ouro foi o resgate pago naquele dia.');
        d('throne_dais', cx, 400, 0, 1.15); say(d('dragon_skull', cx, 345), 'Crânio de Kharzul, o Dragão Negro', 'Os olhos voltaram a brilhar há pouco tempo. Ninguém sabe explicar.'); X(120).forEach((x) => d('candelabra', x, 340));
        relic('asa_kharzul', 612, 350); relic('presa_kharzul', 1082, 350); relic('machado_hrimgar', 1210, 350); [[500, 205, 1], [1228, 180, 2], [1105, 175, 1]].forEach((q) => d('gold_heap', q[0] + 45 * (q[0] < cx), q[1], q[2], q[0] < cx ? 1 : 0.8)); d('gold_bars', 660, 175);
        relic('escudo_baldur', 610, 590); relic('arco_silvaluz', 1150, 590); say(d('relic_case', 510, 590, 5, 1.2), 'Ovo de Grifo', 'Frio há duzentos anos. Pertence ao reino e não sai daqui.'); say(d('relic_case', 1250, 590, 6, 1.2), 'Pena de Fênix', 'Queima sem se apagar. Pertence ao reino e não sai daqui.');
        relic('coroa_aldric', 660, 800); relic('cetro_sahrkal', 535, 800); relic('olho_serpente', 1100, 800); relic('anel_fundador', 1225, 800); X(262).forEach((x) => d('velvet_rope', x, 410)); X(130).forEach((x) => { d('castle_column', x, 560); d('castle_column', x, 880); }); [[490, 440], [1270, 440], [718, 620], [1042, 620]].forEach((q) => d('candelabra', q[0], q[1]));
        [[560, 1090, 1, 1.05], [650, 1160, 2, 1.1], [545, 1225, 3, 1.15], [1200, 1090, 3, 1.05], [1110, 1160, 1, 1.1], [1215, 1225, 2, 1.15]].forEach((q) => d('gold_heap', q[0], q[1], q[2], q[3])); [[690, 1235], [1075, 1235]].forEach((q) => d('gold_bars', q[0], q[1])); d('treasure_chest', 660, 1040); d('treasure_chest', 1100, 1040); [[735, 1070], [1030, 1075], [600, 960], [1170, 965]].forEach((q) => d('gold_scatter', q[0], q[1]));
        [455, 690, 980].forEach((y) => X(105).forEach((x) => guard(x, y))); npc('npc_tesoureira', cx + 125, 1100);
        /* ala dos grimórios */
        [62, 402].forEach((x) => d('bookcase', x, 160)); [148, 318].forEach((x) => d('bookcase', x, 160)); d('wall_sconce', 105, 78); d('wall_sconce', 360, 78); say(d('dragon_mural', 233, 84, 2, 0.6), 'O Pacto do Fogo', 'Cópia de um mural mais antigo. O original está no porão.');
        relic('grimorio_zarthul', 110, 400); relic('codice_estrelas', 232, 350); relic('tomo_eclipse', 354, 400); [60, 404].forEach((x) => d('candelabra', x, 500)); d('royal_rug', 232, 590, 5, 0.9); [[110, 580], [354, 580]].forEach((q) => d('indoor_plant', q[0], q[1], 2)); guard(170, 700); guard(294, 700);
        d('bookcase', 64, 800); d('bookcase', 64, 960); d('bookcase', 64, 1120); d('bookcase', 140, 1240); d('bookcase', 216, 1240); d('globe', 300, 1238); d('indoor_plant', 402, 1240, 1); d('royal_rug', 230, 1080, 5); d('royal_chair', 230, 990); d('royal_desk', 230, 1045); d('candelabra', 140, 1050); d('candelabra', 320, 1050); d('tea_table', 390, 780); d('royal_sofa', 380, 730, 5);
        /* antecâmara do porão */
        [1375, 1681].forEach((x) => { d('wall_chains', x, 80); d('dragon_statue', x + (x < CELLAR ? 20 : -20), 320); d('dragon_brazier', x, 480); d('weapon_rack', x, 650); }); [1448, 1608].forEach((x) => { d('wall_sconce', x, 78); guard(x, 190); guard(x, 440); guard(x, 600); }); npc('npc_guardiao', CELLAR + 34, 260);
        [[1392, 1225, 2], [1520, 1238, 1], [1650, 1225, 3]].forEach((q) => d('gold_heap', q[0], q[1], q[2], 0.8)); [[1600, 1140], [1690, 1130]].forEach((q) => d('gold_bars', q[0], q[1])); [[1430, 1110], [1500, 1125]].forEach((q) => d('treasure_chest', q[0], q[1])); d('crates', 1700, 1040); d('barrel', 1690, 960); d('armor_stand', 1700, 830, 3); d('armor_stand', 1360, 790, 3); d('gold_scatter', 1540, 1060); d('candelabra', 1590, 860);
        K.E.push(portal('k_' + T.id + '_p', 'cellar', 'Porão', CELLAR - 52, -7, 104, 120, P.id, P.cx, P.H - 190, { royal: 'porao' }), portal('k_' + T.id + '_b', 'exit', 'Voltar ao Salão do Trono', cx - 60, H - 140, 120, 116, castle, DOOR, 150));
        return { id: T.id, name: T.name, width: W, height: H, color: '#4a4550', gridX: null, gridY: null, env: 'castle', indoor: 1, spawn: { x: cx, y: H - 190 }, entities: K.G.concat(K.E) };
    }

    /* ============================ PORÃO ============================
       Sul: chegada, arquivo (oeste) e ninho (leste). Norte: câmara da ascensão. */
    function cellar(n0) {
        const K = kit(n0), { d, floor, wallV, wallH, topH, side, guard, say } = K, { W, H, cx } = P, X = (k) => [cx - k, cx + k];
        floor('slab_dark', 0, 0, W, H); floor('rug_black', cx - 70, 600, 140, H - 600); wallH(24, W - 24, 0, 10); wallH(24, W - 24, 760, 10, [[cx, 160, 4]]); wallV(0, 0, H, 2); wallV(W - 24, 0, H, 2); [440, 976].forEach((x) => { wallV(x, 760, 970, 2); wallV(x, 1130, H, 2); side(x, 960, 1140, 4); }); topH(0, W, H - 24, 2);
        /* câmara da ascensão */
        d('rune_circle', cx, 590); altar(K.E, K.nid()); say(d('dragon_mural', 250, 86, 1), 'O Primeiro Voo', 'Antes dos reis, o céu tinha dono.'); say(d('dragon_mural', cx, 86, 2), 'O Pacto do Fogo', 'Alguns homens beberam da chama e não morreram.'); say(d('dragon_mural', W - 250, 86, 3), 'A Ascensão', 'Quem ascende deixa tudo para trás e recomeça do nada.');
        X(200).forEach((x) => d('wall_chains', x, 80)); X(350).forEach((x) => d('wall_chains', x, 80)); X(185).forEach((x) => d('dragon_statue', x, 330)); X(560).forEach((x) => d('dragon_statue', x, 330)); X(385).forEach((x) => d('dragon_brazier', x, 300)); X(300).forEach((x) => d('dragon_brazier', x, 640)); X(620).forEach((x) => d('dragon_brazier', x, 560)); d('dragon_bones', 220, 460); d('dragon_eggs', W - 220, 460); d('dragon_eggs', 200, 690); d('dragon_bones', W - 200, 700); X(120).forEach((x) => guard(x, 725));
        /* chegada */
        X(120).forEach((x) => { d('dragon_brazier', x, 950); guard(x, 1060); }); X(200).forEach((x) => d('dragon_statue', x, 1235));
        /* arquivo e ninho */
        [70, 150, 314, 394].forEach((x) => d('bookcase', x, 920)); d('royal_chair', 232, 1040, 2); d('royal_desk', 232, 1096); d('dragon_brazier', 120, 1100); d('dragon_brazier', 330, 1100); d('bookcase', 70, 1236); d('dragon_bones', 220, 1236); d('crates', 380, 1236);
        d('dragon_eggs', 1210, 940); d('dragon_brazier', 1080, 930); d('dragon_brazier', 1360, 930); d('dragon_eggs', 1340, 1080); d('gold_heap', 1320, 1235, 1); d('gold_heap', 1180, 1238, 2, 0.8); d('dragon_bones', 1180, 1100, 0, 0.8); d('gold_scatter', 1070, 1200);
        K.E.push(portal('k_' + P.id + '_b', 'up', 'Voltar à Sala do Tesouro', cx - 40, H - 130, 80, 80, T.id, CELLAR, 150));
        return { id: P.id, name: P.name, width: W, height: H, color: '#1c1822', gridX: null, gridY: null, env: 'dim', indoor: 1, spawn: { x: cx, y: H - 190 }, entities: K.G.concat(K.E) };
    }
    /* altar da ascensão: a peça é de draconic.js. Sem ela, o círculo de runas fica vazio até a próxima entrada do admin */
    function altar(E, id) { if (!C.DECOR.dragon_altar) return false; E.push({ id, type: 'decor', kind: 'dragon_altar', name: C.DECOR.dragon_altar.name || 'Altar da Ascensão', x: P.cx - 75, y: 370, w: 150, h: 130, ascend: 1, active: true }); return true; }

    /* castelo: tira os baús do quarto do rei e abre a porta do cofre na parede do salão do trono. base = primeiro id dos mapas do castelo */
    function patch(m, base) {
        const own = (o) => typeof o.id === 'number' && o.id >= base && o.id < base + 3000, at = (o, x, y) => Math.abs(o.x + o.w / 2 - x) < 3 && Math.abs(o.y + o.h - y) < 3;
        m.entities = m.entities.filter((o) => !(o && o.type === 'decor' && own(o) && ((o.kind === 'treasure_chest' && (at(o, 2440, 372) || at(o, 2640, 372))) || (o.kind === 'royal_window' && (at(o, 2015, 102) || at(o, 2135, 102))))));
        const K = kit(base + 2900); [-72, 72].forEach((k) => K.guard(DOOR + k, 178, { name: 'Guarda do Tesouro', shy: 45 })); K.E.push(portal('k_' + m.id + '_t', 'vault', 'Sala do Tesouro', DOOR - 56, 0, 112, 113, T.id, T.cx, T.H - 190)); m.entities = m.entities.concat(K.E);
    }
    const maps = (w, base, castle) => { if (!w[T.id]) w[T.id] = treasury(base + 3000, castle); if (!w[P.id]) { w[P.id] = cellar(base + 4000); if (w[P.id].entities.some((o) => o.ascend)) w[P.id].al = 1; } };
    /* o altar chega depois se o porão foi criado antes de draconic.js existir (uma vez só: apagar no editor vale) */
    function late(w, base) { const m = w[P.id]; if (!m || m.al || m.entities.some((o) => o && o.ascend)) return 0; if (!altar(m.entities, base + 4990)) return 0; m.al = 1; return 1; }

    /* ============================ PORTA DO PORÃO ============================
       Fechada para todos, menos o admin. royalfavor.js troca Vault.canEnter por quem tem o favor. */
    const V = window.Vault = { T, P, RELICS, FOLK, maps, patch, late, kit, canEnter: () => false };
    window.addEventListener('load', () => {
        const oi = window.tryInteract; if (typeof oi === 'function') window.tryInteract = function (o) {
            if (o && o.type === 'portal' && o.royal && o.active !== false && !(typeof userRole !== 'undefined' && userRole === 'admin') && !V.canEnter(o.royal, o)) { setActionText('Os guardas cruzam as lanças: só passa quem tem um favor do Rei.', '#e67e22'); return; }
            return oi.apply(this, arguments);
        };
    });
})();
