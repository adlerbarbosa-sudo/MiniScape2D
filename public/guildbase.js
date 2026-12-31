/* ============================================================
   MiniScape 2D - BASE DA GUILDA, lado do navegador (regras e contas: guildbase.js do servidor)
   • Dois mapas prontos: 'base_guilda' (o interior de toda base; cada guilda tem a sua sala no servidor) e 'aventureiros' (Casa dos Aventureiros).
     Só o admin cria, uma vez por versão (m.gb1); depois o mapa é do editor.
   • Porta: house_door com gb:1 e gk (base de guilda, o Admin escolhe a guilda) ou adv:1 (Casa dos Aventureiros). Entrar guarda o caminho de volta em player.gat.
   • gfn numa peça diz o que ela abre: recep (missões), chest (baú), don (doação), honor (quadro de honra), adv (o Mestre: criar guilda e, para a guilda sem base, doar e pegar a missão do dia).
   ============================================================ */
(function (root) {
    'use strict';
    const GF = root.GuildFlag, C = root.CATALOG, V = root.Vault, Art = root.Art; if (!GF || !C || !root.CastleArt || !Art) return;
    const $ = (id) => document.getElementById(id), esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fn = (n) => (root.fmtNum ? fmtNum(n) : String(n)), note = (t, c) => { try { setActionText(t, c || '#2ecc71'); } catch (e) { } }, sfx = (n) => { try { Sfx.play(n); } catch (e) { } };
    const VER = 1, IN = { id: 'base_guilda', name: 'Base da Guilda', W: 1800, H: 1560, cx: 900 }, AD = { id: 'aventureiros', name: 'Casa dos Aventureiros', W: 1200, H: 1000, cx: 600 };
    const call = async (a, x) => { let r = null; try { r = await api('/guild', Object.assign({ a }, x || {})); } catch (e) { } return r && (r.ok || r.error) ? r : { error: 'Sem conexão. Tente de novo em instantes.', _net: true }; };
    const say = (r) => note((r && r.error) || 'Não foi possível concluir.', '#e74c3c');

    /* ============================ MORADORES ============================ */
    const NAMES = ['Lina', 'Mirela', 'Yuna', 'Clarice', 'Aya', 'Sofia', 'Hana', 'Beatriz', 'Nina', 'Elisa', 'Mei', 'Rosa'];
    Object.assign(Art.NPCLOOK, {
        guildmaid1: { sex: 'f', hat: null, robe: true, apron: '#f4f0e6', hair: '#e8b84a', hs: 4 }, guildmaid2: { sex: 'f', hat: null, robe: true, apron: '#f4f0e6', hair: '#5a2f1a', hs: 7 },
        guildmaid3: { sex: 'f', hat: null, robe: true, apron: '#f4f0e6', hair: '#c8483a', hs: 1 }, guildmaid4: { sex: 'f', hat: null, robe: true, apron: '#f4f0e6', hair: '#3a3f6a', hs: 4 }, guildmaster: { hat: null, cape: '#2b4c9b', beard: '#8a8a92', hair: '#8a8a92', prop: 'scroll', hs: 0 }
    });
    const FOLK = [['npc_recep_1', 'Recepcionista', 'guildmaid1', '#2b4c9b', '#f1c27d'], ['npc_recep_2', 'Recepcionista', 'guildmaid2', '#7a2a3a', '#e0ac7a'], ['npc_recep_3', 'Recepcionista', 'guildmaid3', '#2f6b4a', '#f1d6b8'], ['npc_recep_4', 'Recepcionista', 'guildmaid4', '#5a3a7a', '#c68642'], ['npc_gerente', 'Mestre dos Aventureiros', 'guildmaster', '#3a4a6a', '#e0ac7a']];
    const NPCS = {}; FOLK.forEach((f) => { NPCS[f[0]] = { name: f[1], group: 'npc', species: f[2], behavior: 'npc', w: 30, h: 48, hp: 0, maxHit: 0, xp: 0, c1: f[3], c2: f[4], lootStr: '', dialog: 'Bem-vindo, aventureiro!', shopStr: '' }; });
    function mergeFolk() { if (typeof npcDB === 'undefined') return; Object.keys(NPCS).forEach((k) => { if (!npcDB[k] || !npcDB[k].species) npcDB[k] = Object.assign({}, NPCS[k]); }); }

    /* ============================ OS MAPAS ============================ */
    const furn = (K, k, cx, b, r) => { const f = World2.FURN[k], o = World2.furnEntity({ k, x: Math.round(cx - f.w / 2), y: Math.round(b - f.h), r: r || 0 }, 0); o.id = K.nid(); delete o.hi; K.E.push(o); return o; };
    const npc = (K, key, x, b, o) => { const e = Object.assign({ id: K.nid(), type: 'npc', dbKey: key, name: NPCS[key].name, x: x - 15, y: b - 48, w: 30, h: 48, active: true }, o); K.E.push(e); return e; };
    const out = (K, m, name) => K.E.push({ id: K.nid(), type: 'portal', look: 'exit', gout: 1, name, x: m.cx - 60, y: m.H - 140, w: 120, h: 116, active: true, destMap: 'lumbridge', destX: 1000, destY: 800 });
    const world = (m, K, color) => ({ id: m.id, name: m.name, width: m.W, height: m.H, color, gridX: null, gridY: null, env: 'castle', indoor: 1, inner: 'Guildas', gb1: VER, spawn: { x: m.cx, y: m.H - 190 }, entities: K.G.concat(K.E) });
    /* Base: salão da recepção no meio, sala do tesouro ao norte; a oeste o pátio de treino e a taverna, a leste o campo de tiro e a sala de estudos com os banhos */
    function base(n0) {
        const K = V.kit(n0), { d, floor, wallV, wallH, topH, side, say: info } = K, { W, H, cx } = IN, X = (k) => [cx - k, cx + k], L = 560, R = 1216, T = 470, M = 780;
        floor('slab', 0, 0, L + 24, M); floor('parquet', 0, M, L + 24, H - M); floor('slab', R, 0, W - R, M); floor('mosaic', R, M, W - R, H - M); floor('marble_royal', L, T, R - L + 24, H - T); floor('slab_dark', L, 0, R - L + 24, T + 40);
        floor('rug_blue', cx - 70, 900, 140, H - 900); floor('rug_blue', 640, 850, 520, 110); floor('rug_red', cx - 60, T + 104, 120, 90); floor('rug_purple', 700, 190, 400, 220); floor('rug_green', 90, 1010, 400, 260); floor('rug_red', 1310, 930, 400, 150);
        wallH(24, L, 0); wallH(L + 24, R, 0, 10); wallH(R + 24, W - 24, 0); wallH(24, L, M, 8); wallH(L + 24, R, T, 0, [[cx, 140, 1]]); wallH(R + 24, W - 24, M, 7);
        wallV(0, 0, H); wallV(W - 24, 0, H); [L, R].forEach((x, i) => { wallV(x, 0, 560); wallV(x, 720, 1160); wallV(x, 1320, H); side(x, 550, 730, i ? 4 : 1); side(x, 1150, 1330, i ? 2 : 1); }); topH(0, cx - 60, H - 24); topH(cx + 60, W, H - 24);
        /* recepção */
        Object.assign(d('guild_desk', cx, 850, 0, 1.15), { name: 'Balcão da Recepção', gfn: 'recep' }); npc(K, 'npc_recep_1', cx, 724, { gfn: 'recep', rec: 1 });
        Object.assign(d('quest_board', 700, T + 96, 0, 1.15), { gfn: 'recep' }); Object.assign(d('honor_board', 1100, T + 96, 0, 1.15), { gfn: 'honor' }); X(116).forEach((x) => d('guild_banner', x, T + 92)); X(72).forEach((x) => d('wall_sconce', x, T + 78));
        X(258).forEach((x) => { d('castle_column', x, 860); d('castle_column', x, 1120); d('castle_column', x, 1380); d('candelabra', x, 990); d('candelabra', x, 1250); }); X(250).forEach((x) => d('indoor_plant', x, 690, 2)); X(170).forEach((x) => d('bookcase', x, 680));
        X(170).forEach((x, i) => { d('royal_sofa', x, 1060, 3); d('tea_table', x, 1130); d('armor_stand', x + (i ? 40 : -40), 1510, 2); }); Object.assign(d('don_box', 1120, 780), { gfn: 'don' }); d('royal_vase', 660, 780, 3);
        /* sala do tesouro */
        X(200).forEach((x) => d('guild_banner', x, 98)); X(120).forEach((x) => d('wall_sconce', x, 80)); d('throne_dais', cx, 330, 0, 1); Object.assign(d('guild_chest', cx, 290, 0, 1.4), { gfn: 'chest', name: 'Baú da Guilda' }); X(110).forEach((x) => d('candelabra', x, 300));
        [[640, 190, 1], [1160, 190, 2], [645, 430, 3], [1150, 430, 1]].forEach((q) => d('gold_heap', q[0] + (q[0] < cx ? 20 : -5), q[1], q[2], 0.85)); [[760, 180], [1045, 180]].forEach((q) => d('gold_bars', q[0], q[1])); [[720, 440], [1080, 440]].forEach((q) => d('treasure_chest', q[0], q[1])); d('gold_scatter', 800, 420); d('gold_scatter', 1010, 420); X(265).forEach((x) => d('armor_stand', x, 330, 3));
        /* pátio de treino */
        [120, 280, 440].forEach((x) => { furn(K, 'dummy', x, 270); furn(K, 'punchbag', x, 520); }); [80, 210, 350, 480].forEach((x, i) => d(i % 2 ? 'wall_sconce' : 'tapestry', x, i % 2 ? 80 : 100, 1)); d('weapon_rack', 90, 720); d('weapon_rack', 210, 720); d('armor_stand', 330, 720, 1); d('barrel', 400, 720); d('crates', 460, 722); d('candelabra', 60, 400); d('candelabra', 510, 400);
        /* taverna */
        d('fireplace', 280, 950); d('kitchen_counter', 110, 935, 1); d('kitchen_counter', 450, 935, 2); d('wine_rack', 520, 1090); [190, 390].forEach((x) => { [-34, 34].forEach((k) => { d('royal_chair', x + k, 1090); d('royal_chair', x + k, 1238, 2); }); d('tavtable', x, 1180, 0, 1.3); }); [60, 520].forEach((x) => d('candelabra', x, 1300)); d('bunk_bed', 90, 1500, 1); d('bunk_bed', 190, 1500, 2); d('bunk_bed', 290, 1500, 3); d('barrel', 400, 1515); d('barrel', 440, 1518); d('pantry_shelf', 510, 1505); d('trophy_head', 170, M + 66); d('trophy_head', 390, M + 66);
        /* campo de tiro */
        [1350, 1510, 1670].forEach((x) => furn(K, 'archery', x, 250)); [1300, 1430, 1590, 1720].forEach((x, i) => d(i % 2 ? 'wall_sconce' : 'tapestry', x, i % 2 ? 80 : 100, 2)); d('weapon_rack', 1300, 720); d('weapon_rack', 1420, 720); d('crates', 1560, 722); d('barrel', 1620, 720); d('armor_stand', 1720, 720, 2); d('candelabra', 1275, 420); d('candelabra', 1740, 420);
        /* sala de estudos e banhos */
        [1290, 1380, 1640, 1730].forEach((x) => d('bookcase', x, 940)); Object.assign(d('kingdom_painting', 1510, M + 82, 6), { name: 'Silvaluz ao Anoitecer', info: 'Lembrança da primeira aventura.' }); furn(K, 'library', 1400, 1110); furn(K, 'library', 1620, 1110); d('globe', 1290, 1110); d('candelabra', 1510, 1100); [1400, 1620].forEach((x) => furn(K, 'hottub', x, 1400)); d('folding_screen', 1510, 1390, 1); d('indoor_plant', 1290, 1510, 1); d('indoor_plant', 1730, 1510, 3); d('washstand', 1730, 1300); d('candelabra', 1290, 1330); d('royal_vase', 1510, 1515, 1);
        out(K, IN, 'Sair da Base'); return world(IN, K, '#4a4550');
    }
    function hall(n0) {
        const K = V.kit(n0), { d, floor, wallV, wallH, topH } = K, { W, H, cx } = AD, X = (k) => [cx - k, cx + k];
        floor('parquet', 0, 0, W, H); floor('rug_blue', cx - 70, 470, 140, H - 470); floor('rug_red', 90, 520, 330, 300); floor('rug_green', 780, 520, 330, 300); wallH(24, W - 24, 0, 8); wallV(0, 0, H); wallV(W - 24, 0, H); topH(0, cx - 60, H - 24); topH(cx + 60, W, H - 24);
        Object.assign(d('guild_desk', cx, 420, 0, 1.15), { name: 'Registro de Guildas', gfn: 'adv' }); npc(K, 'npc_gerente', cx, 294, { gfn: 'adv' }); Object.assign(d('quest_board', cx, 92, 0, 1.15), { name: 'Quadro de Avisos', gfn: 'adv' }); X(130).forEach((x) => d('tapestry', x, 100, 2)); X(210).forEach((x) => d('wall_sconce', x, 80)); X(300).forEach((x) => d('trophy_head', x, 66)); X(440).forEach((x) => d('dragon_mural', x, 86, 1, 0.55));
        X(200).forEach((x) => d('bookcase', x, 190)); X(290).forEach((x) => d('armor_stand', x, 190, 2)); X(400).forEach((x) => d('weapon_rack', x, 200)); X(530).forEach((x) => d('indoor_plant', x, 210, 1)); X(300).forEach((x) => { d('castle_column', x, 400); d('castle_column', x, 900); });
        [170, 345, 860, 1035].forEach((x) => { [-34, 34].forEach((k) => { d('royal_chair', x + k, 575, 0); d('royal_chair', x + k, 730, 2); }); d('tavtable', x, 668, 0, 1.3); }); [70, 1130].forEach((x) => { d('candelabra', x, 480); d('candelabra', x, 860); }); d('fireplace', 140, 400); d('wine_rack', 1080, 395); d('kitchen_counter', 960, 380, 1);
        d('barrel', 80, 950); d('barrel', 120, 955); d('crates', 170, 955); d('royal_sofa', 330, 940, 3); d('royal_sofa', 870, 940, 3); d('globe', 1010, 950); d('bookcase', 1110, 950); X(120).forEach((x) => d('candelabra', x, 560));
        out(K, AD, 'Sair'); return world(AD, K, '#5a3f26');
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined' || !V || !root.World2) return null; mergeFolk(); const miss = [[IN.id, base, 790000], [AD.id, hall, 795000]].filter((q) => !gameMaps[q[0]]); if (!miss.length) return 0; running = true;
        const back = () => miss.forEach((q) => { delete gameMaps[q[0]]; });
        try { try { miss.forEach((q) => { gameMaps[q[0]] = q[1](q[2]); }); } catch (e) { back(); throw e; } let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { } if (ok !== true) { back(); return null; } return miss.length; } finally { running = false; }
    }
    const PA = root.PackAuto; if (PA && PA.run && !PA.run._guild) { const op = PA.run; PA.run = async function () { root._worldHold = (root._worldHold || 0) + 1; try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[guilda]', e); } finally { root._worldHold--; } } }; Object.assign(PA.run, op, { _guild: true }); }

    /* ============================ ENTRAR E SAIR ============================ */
    let here = null, busy = false, back = 0;   // here: base em que o jogador está { k, name, b }
    const inBase = () => currentMap === IN.id, key = () => { const k = inBase() ? (here ? here.k : first && player.gat && player.gat.k) : null; return k ? 'guilda_' + k : null; };   // first: o jogo acabou de abrir dentro da base e resume() ainda não rodou
    const doorBack = (o) => ({ m: currentMap, x: o.x + Math.round((o.w || 44) / 2) - 12, y: o.y + (o.h || 44) + 26 });
    /* a recepcionista é da própria guilda: rosto, roupa e nome saem da chave dela */
    function dress() {
        const m = gameMaps[IN.id]; if (!m || !here) return; let h = 7; for (const c of here.k) h = (h * 33 + c.charCodeAt(0)) >>> 0; const nm = NAMES[(h >>> 3) % NAMES.length];
        (m.entities || []).forEach((o) => { if (o && o.rec) { o.dbKey = 'npc_recep_' + (h % 4 + 1); o.name = nm + ', recepcionista'; } }); m.name = 'Base da guilda ' + here.name;
    }
    async function enter(o) {
        if (o.adv) { if (!gameMaps[AD.id]) return note('A Casa dos Aventureiros ainda não está pronta.', '#f1c40f'); player.gat = doorBack(o); switchMap(AD.id, AD.cx - 12, AD.H - 200); call('info').then((r) => { const g = r.ok && r.g; if (currentMap === AD.id) note('Casa dos Aventureiros: fale com o Mestre no balcão ' + (!g ? 'para criar a sua guilda.' : g.hasBase ? 'para ver a sua guilda.' : 'para doar e pegar a missão do dia.'), '#e0b84a'); }); return; }
        if (!o.gk) return note('Esta base ainda não tem guilda.', '#f1c40f'); if (busy) return; busy = true;
        try { const r = await call('enter', { k: o.gk }); if (!r.ok) return say(r); if (!gameMaps[IN.id]) return note('A base ainda não está pronta.', '#e74c3c'); player.gat = Object.assign(doorBack(o), { k: r.k }); here = { k: r.k, name: r.name, b: r.b }; dress(); gym.load(); switchMap(IN.id, IN.cx - 12, IN.H - 200); note(r.member ? 'Bem-vindo à base da guilda ' + r.name + '!' : 'Base da guilda ' + r.name, '#2ecc71'); } finally { busy = false; }
    }
    function leave(msg) {
        const g = player.gat; here = null; if (g && gameMaps[g.m] && !gameMaps[g.m].inner && g.m !== 'casa') switchMap(g.m, g.x, g.y); else { const s = gameMaps.lumbridge && gameMaps.lumbridge.spawn; switchMap('lumbridge', s ? s.x : 1000, s ? s.y : 800); }
        try { ensurePlayerFree(); } catch (e) { } if (msg) note(msg, '#e67e22');
    }
    /* recarregou ou reabriu o jogo dentro da base: volta para a sala da guilda, ou para a rua se não puder mais */
    async function resume() {
        const g = player.gat, k = g && g.k; if (!k) { if (userRole !== 'admin') leave(); return; } here = { k, name: '', b: GF.NEUTRAL }; const r = await call('enter', { k }); if (!inBase() || !here || here.k !== k) return;
        if (r.ok) { here = { k, name: r.name, b: r.b }; dress(); gym.load(); } else if (!r._net && r._status === 200) leave(r.error); else setTimeout(() => { if (inBase()) resume(); }, 4000);
    }
    let onMap = null, first = true;
    setInterval(() => { try { if (typeof player === 'undefined' || !currentUser) return; if (currentMap !== onMap) { onMap = currentMap; if (!inBase()) here = null; else if (!here && first) resume(); first = false; } } catch (e) { } }, 300);

    /* ============================ TREINO DA GUILDA ============================
       Níveis só daqui, guardados no servidor (guildbase.js): não mexem nas perícias do jogador nem no treino da casa. */
    const PIECE = { dummy: 'Manequim', punchbag: 'Saco de pancada', archery: 'Alvo de arco', library: 'Biblioteca', hottub: 'Banheira' };
    const gym = {
        t: null, why: '', at: 0,
        async load() { gym.at = Date.now(); const r = await call('trinfo'); gym.at = Date.now(); if (r.ok) { gym.t = r.t; gym.why = ''; } else if (!r._net) { gym.t = null; gym.why = r.error; } hud(); return r; },
        of: (k) => gym.t && gym.t.list.find((x) => x.k === k), secs: () => (gym.t ? gym.t.secs : 8), label: (k) => { const e = gym.of(k); return e ? e.n + ' da guilda, nível ' + e.lv : 'Treino da guilda'; },
        no: (k) => { if (!gym.t) { if (Date.now() - gym.at > 1000) gym.load(); return gym.why || 'Preparando o treino da guilda. Tente de novo em instantes.'; } return gym.t.off[k] ? 'O líder fechou este treino por enquanto.' : ''; },
        /* uma sessão terminou: o servidor confere e soma. { ok, x } ou { stop: motivo } */
        async lap(k) {
            const r = await call('train', { k }); if (!r.ok) { if (r.code === 'WAIT' || r._net) return {}; gym.load(); return { stop: r.error }; }
            const e = gym.of(k); if (e) { e.all += r.x; Object.assign(e, { lv: r.lv, xp: r.xp, at: r.at, need: r.need }); } hud(); if (isOpen() && tab === 'train') draw();
            note('+' + r.x + ' XP de ' + r.n + ' da guilda' + (r.need ? ' (' + fn(r.at) + ' de ' + fn(r.need) + ')' : ' (nível máximo)'), '#2ecc71');
            if (r.up) { note(r.n + ' da guilda subiu para o nível ' + r.lv + '! A guilda ganhou ' + r.gx + ' XP.', '#ffd24a'); sfx('levelup'); try { Art.burst(player.x, player.y - 14, '#ffd24a', 18, 1.6); } catch (x) { } } return { ok: 1, x: r.x };
        }
    };
    /* canto da tela, junto do relógio: menu do líder e o progresso de quem treina ou está ao lado de um móvel de treino */
    let box = null, boxS = '';
    function near() { const T = root.World2 && World2.trainInfo && World2.trainInfo(); if (T) return T.fk; let b = 130, k = ''; for (const o of (gameMaps[IN.id] || {}).entities || []) if (o && o.fk && PIECE[o.fk] && o.active !== false) { const d = Math.hypot(o.x + (o.w || 40) / 2 - player.x, o.y + (o.h || 60) - player.y); if (d < b) { b = d; k = o.fk; } } return k; }
    function hud() {
        const host = $('game-container'); if (!host) return; const on = inBase() && here && gym.t, k = on ? near() : ''; let h = '';
        if (on && gym.t.lead) h += '<button type="button" data-gh="menu">' + UIWin.icon('flag') + '<span>Menu da guilda</span></button>';
        if (k) h += '<div class="gh-t" data-gh="train"><b>Treino da guilda</b>' + gym.t.list.map((e) => `<div class="gh-r${e.k === k ? ' on' : ''}${gym.t.off[e.k] ? ' off' : ''}"><span>${e.n}${gym.t.f === e.k ? ' <i>2x</i>' : ''}</span><em>${gym.t.off[e.k] ? 'fechado' : 'nível ' + e.lv}</em>${bar(e.need ? e.at : 1, e.need || 1)}</div>`).join('') + '</div>';
        if (!box) { if (!h) return; box = document.createElement('div'); box.id = 'gb-hud'; host.appendChild(box); box.addEventListener('click', (ev) => { const b = ev.target.closest('[data-gh]'); if (b) { if (b.blur) b.blur(); open('train'); } }); }
        if (h !== boxS) { boxS = h; box.innerHTML = h; box.style.display = h ? '' : 'none'; }
    }
    setInterval(() => { try { if (typeof player === 'undefined' || !currentUser) return; if (inBase() && here && Date.now() - gym.at > (gym.t ? 20000 : 3000)) { gym.at = Date.now(); gym.load(); } hud(); } catch (e) { } }, 400);   // de tempos em tempos: o líder pode ter mudado os treinos

    /* ---------- estandartes (só os das guildas com base) ---------- */
    let myCape = null; const capeOf = (name, me) => { const k = me ? myCape : typeof otherPlayers !== 'undefined' && otherPlayers[name] && otherPlayers[name].gc, f = k && flags[k]; return f ? { k, b: f.b } : null; };
    let flags = {}, gv = null, asked = null, askAt = 0;
    async function loadFlags(v) { if (asked === v && Date.now() - askAt < 5000) return; asked = v; askAt = Date.now(); const r = await call('flags'); if (!r.ok) return; gv = v; const f = {}; r.list.forEach((x) => { const b = GF.clean(x.b); if (b) f[x.k] = { name: x.name, b }; }); flags = f; if (here && f[here.k]) { here.b = f[here.k].b; here.name = f[here.k].name; } }
    function onSync(d) { myCape = d.gc || null; if (d.gv !== undefined && d.gv !== gv) loadFlags(d.gv); if (d.hx === 3 && inBase() && Date.now() - back > 3000) { back = Date.now(); leave('Você não pode mais ficar nesta base.'); } }
    const flag = (k) => (flags[k] ? flags[k].b : null), gname = (k) => (flags[k] ? flags[k].name : ''), hereFlag = () => (inBase() && here ? flag(here.k) || here.b : null);

    /* ============================ JANELAS ============================ */
    const css = document.createElement('style'); css.textContent = `.gb-row{display:flex;align-items:center;gap:10px;padding:8px 10px;margin:5px 0;border-radius:8px;background:rgba(255,255,255,.05);border:1px solid rgba(232,196,105,.2);font-size:.82rem}.gb-row .g{flex:1;min-width:0}.gb-row small{display:block;opacity:.8}.gb-row.ok{border-color:#4caf6a;background:rgba(76,175,106,.12)}.gb-rk{flex:0 0 34px;height:34px;border-radius:8px;display:grid;place-items:center;font:800 1.1rem Georgia,serif;color:#1c120a;border:2px solid #1c120a}.gb-bar{height:7px;border-radius:4px;background:#0007;overflow:hidden;margin-top:5px}.gb-bar i{display:block;height:100%;background:linear-gradient(#6fd28a,#3b9a58)}
        .gb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:5px;margin:5px 0 10px}.gb-cell{position:relative;min-height:58px;border-radius:8px;background:#1c1208;border:1px solid #6a4c22;display:grid;place-items:center;cursor:pointer;color:#f0e2bd;padding:0}.gb-cell:hover{border-color:#e8c469}.gb-cell b{position:absolute;right:4px;bottom:2px;font-size:.68rem;text-shadow:0 1px 2px #000}.gb-h{margin:10px 0 3px;color:#e8c469;font-weight:700;font-size:.86rem}
        .gb-ed{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}.gb-ed canvas{touch-action:none;image-rendering:pixelated;border-radius:6px}.gb-ed .pal{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;max-width:300px}.gb-ed .pal button{aspect-ratio:1;min-width:26px;border-radius:5px;border:2px solid #0008;cursor:pointer;padding:0}.gb-ed .pal button.on{border-color:#fff;box-shadow:0 0 0 2px #e8c469}.gb-t{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}.gb-ctl{display:flex;flex-direction:column;gap:4px;flex:none}.gb-ctl .hb{min-height:30px;min-width:104px}.gb-tb{display:grid;grid-template-columns:minmax(80px,1.4fr) repeat(5,minmax(0,1fr));gap:3px 6px;font-size:.78rem;text-align:center;align-items:center}.gb-tb b{text-align:left;overflow:hidden;text-overflow:ellipsis}.gb-tb u{text-decoration:none;color:#cbb98a;font-size:.72rem}.gb-tb span.on{background:rgba(76,175,106,.35);border-radius:5px}
        #gb-hud{position:absolute;right:10px;top:112px;z-index:84;display:flex;flex-direction:column;align-items:flex-end;gap:6px;color:#f0e2bd}#gb-hud button{display:flex;align-items:center;gap:7px;padding:6px 12px;border-radius:9px;background:linear-gradient(#2f5aa8,#1d3a74);border:1px solid #e8c469;color:#fff3cf;font:700 .8rem var(--sans);cursor:pointer}#gb-hud button:hover{filter:brightness(1.18)}#gb-hud .ic{width:19px;height:19px}.gh-t{width:196px;padding:7px 9px;border-radius:9px;background:rgba(20,12,6,.84);border:1px solid rgba(232,196,105,.45);cursor:pointer;font-size:.72rem}.gh-t>b{color:#e8c469;font-size:.76rem}.gh-r{display:grid;grid-template-columns:1fr auto;margin-top:4px;opacity:.72}.gh-r.on{opacity:1;color:#fff}.gh-r em{font-style:normal}.gh-r i{font-style:normal;color:#ffd24a}.gh-r .gb-bar{grid-column:1/-1;margin-top:2px;height:5px}.gh-r.on .gb-bar{height:8px}.gh-r.on .gb-bar i{background:linear-gradient(#ffe08a,#d89a2a)}.gh-r.off{opacity:.45}
        html.touch #gb-hud{right:max(8px,env(safe-area-inset-right));top:calc(max(6px,env(safe-area-inset-top)) + 88px)}html.touch .gh-t{width:150px}html.touch .gh-r:not(.on){display:none}html.touch #gb-hud button{min-height:40px}html.hf:not(.touch) #gb-hud{top:126px}html.hf body.hf-peek #gb-hud{translate:-392px 0}
        .gb-t .hb{min-height:32px}.gb-t .hb.on{background:linear-gradient(#e8c469,#a8741a);color:#1c120a}`;
    document.head.appendChild(css);
    const RK = { F: '#b9a98a', E: '#a8d08a', D: '#7ac0d8', C: '#8a9ae8', B: '#c08ae0', A: '#f0a04a', S: '#ffd84a' };
    const TABS = [['recep', 'Missões', 'star'], ['chest', 'Baú', 'bag'], ['don', 'Doar', 'coin'], ['train', 'Treinos', 'sword'], ['honor', 'Honra', 'trophy'], ['me', 'Guilda', 'flag']];
    let tab = 'recep', G = null, data = {}, sending = false;
    const atHall = () => currentMap === AD.id, hallDesk = () => atHall() && !!G && !G.hasBase;   // sem base, o Mestre faz o papel da recepção: missão do dia e doação
    const isOpen = () => !!$('gb-box') && $('custom-modal-overlay').style.display !== 'none';
    async function open(t) {
        if (t === 'adv') return hallWin(); if (inBase() && !here) return note('Entre pela porta da base de uma guilda para usar.', '#f1c40f'); tab = t || tab; if (inBase() && here) { const r = await call('info'); if (!r.ok) return say(r); G = r.g; if (!G || G.k !== here.k) return note(userRole === 'admin' ? 'Você está vendo esta base como Admin. Só os membros usam a recepção e o baú.' : 'Isto é só para os membros desta guilda.', '#f1c40f'); }
        data = {}; gave = null; await load(); draw();
    }
    async function load() { const a = tab === 'recep' ? 'missions' : tab === 'chest' ? 'chest' : null; if (a) { const r = await call(a); data[tab] = r; if (!r.ok) { say(r); const i = await call('info'); if (i.ok && i.g) G = i.g; } } else { const r = await call('info'); if (r.ok) G = r.g; if (tab === 'train') await gym.load(); } }
    const bar = (a, b) => `<div class="gb-bar"><i style="width:${a > 0 ? Math.max(1.5, Math.min(100, Math.round(a / b * 1000) / 10)) : 0}%"></i></div>`, ic = (n, s) => { try { return Icons.html(n, s); } catch (e) { return ''; } };
    const mobName = (m) => { const q = typeof npcDB !== 'undefined' && npcDB[m.sp]; return (q && q.name) || m.nm; };
    function missionsHtml() {
        const M = data.recep && data.recep.m; if (!M) return '<i>Carregando...</i>';
        return `<div style="font-size:.8rem;margin-bottom:4px">Guilda nível <b>${M.lvl}</b>: missões até o posto <b style="color:${RK[M.top]}">${M.top}</b>. Hoje você ainda pode entregar <b>${M.left}</b> de ${M.per}.${M.per < M.max ? ` Com uma base, são ${M.max} por dia.` : ''}</div>` + M.list.map((m) => {
            const full = m.on && m.p >= m.need, act = m.done ? '<span style="color:#7bd68f">✔ entregue</span>' : full ? `<button class="hb go" data-gclaim="${m.id}" ${M.left ? '' : 'disabled'}>Entregar</button>` : m.on ? `<button class="hb" data-gdrop="${m.id}">Largar</button>` : `<button class="hb go" data-gtake="${m.id}" ${M.left ? '' : 'disabled'}>Aceitar</button>`;
            return `<div class="gb-row ${m.done || full ? 'ok' : ''}"><span class="gb-rk" style="background:${RK[m.rank]}">${m.rank}</span><div class="g"><b>${m.boss ? 'Caçada ao chefe' : 'Contrato: ' + esc(mobName(m))}</b><small>Derrote ${m.need} ${m.boss ? 'chefes de qualquer lugar' : '× ' + esc(mobName(m))}</small><small>${fn(m.coins)} moedas · +${m.xp} XP da guilda${m.items.length ? ' · ' + m.items.map((i) => i[1] + '× ' + esc(root.itemLabel ? itemLabel(i[0]) : i[0])).join(', ') : ''}</small>${m.on && !m.done ? bar(m.p, m.need) + `<small>${m.p}/${m.need}</small>` : ''}</div>${act}</div>`;
        }).join('') + '<div style="font-size:.72rem;opacity:.7;margin-top:6px">O quadro muda à meia-noite. O pagamento cresce com o nível da guilda.</div>';
    }
    const bag = () => { const inv = {}, U = Net.units(); Object.keys(U).forEach((k) => { if (k !== 'Coins' && !U[k].t) inv[k] = U[k].qty; }); return inv; };   // o baú guarda só peça comum: nível e raridade não entram
    const LOGT = { in: 'guardou', out: 'retirou', don: 'doou', mis: 'entregou missão de posto' };
    function chestHtml() {
        const c = data.chest; if (!c || !c.ok) return '<i>Carregando...</i>'; const inv = bag(), cell = (n, q, at) => `<button class="gb-cell" ${at} title="${esc(root.itemLabel ? itemLabel(n) : n)}">${ic(n, 34)}${q > 1 ? `<b>${fn(q)}</b>` : ''}</button>`;
        return `<div style="font-size:.8rem">Todos da guilda guardam e retiram. <b>${c.list.length}</b> de ${c.slots} espaços.</div><div class="gb-h">No baú (toque para retirar)</div><div class="gb-grid">${c.list.map((e) => cell(e.item, e.qty, `data-gout="${e.id}"`)).join('') || '<i style="grid-column:1/-1">O baú está vazio.</i>'}</div><div class="gb-h">Na sua mochila (toque para guardar)</div><div class="gb-grid">${Object.keys(inv).map((n) => cell(n, inv[n], `data-gin="${esc(n)}"`)).join('') || '<i style="grid-column:1/-1">Nada que possa ser guardado.</i>'}</div>` +
            `<div class="gb-h">Últimos movimentos</div>${c.log.filter((l) => l.a === 'in' || l.a === 'out').slice(0, 12).map((l) => `<div style="font-size:.76rem;opacity:.9;margin:2px 0"><b>${esc(l.u)}</b> ${LOGT[l.a]} ${fn(l.q)}× ${esc(root.itemLabel ? itemLabel(l.n) : l.n)} <span style="opacity:.6">${new Date(l.t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></div>`).join('') || '<i style="font-size:.76rem">Ninguém mexeu ainda.</i>'}`;
    }
    const lvBox = () => `<div class="gb-row"><canvas id="gb-flag" width="88" height="112" style="width:66px;height:84px"></canvas><div class="g"><b style="color:#6ec6ff;font-size:1rem">${esc(G.name)}</b><small>Nível ${G.lvl} · +${G.bonus}% XP de combate</small>${G.next ? bar(G.xp - G.base, G.next - G.base) + `<small>${fn(G.xp)} de ${fn(G.next)} XP da guilda · faltam <b>${fn(G.next - G.xp)}</b> para o nível ${G.lvl + 1}</small>` : '<small>Nível máximo</small>'}</div></div>`;
    let gave = null;   // última doação, para a janela mostrar o que ela rendeu
    function donHtml() { const c = getInvCount('Coins'); return lvBox() + (gave && gave.k === G.k ? `<div class="gb-row ok"><div class="g"><b style="color:#7bd68f">+${dec(gave.q / G.rate)} XP para a guilda</b><small>Sua doação de ${fn(gave.q)} moedas entrou agora.</small></div></div>` : '') + `<div style="font-size:.84rem;margin:8px 0">Cada <b>${G.rate} moedas</b> viram <b>1 XP da guilda</b>. A doação sobe o nível de todos e não volta.</div><div class="gb-row"><div class="g">Você tem ${ic('Coins', 20)} <b>${fn(c)}</b><small>Você já doou ${fn((G.hall.don.find((x) => x.u === currentUser) || { v: 0 }).v)} moedas</small></div><button class="hb go" data-gdon="1" ${c < 1 ? 'disabled' : ''}>Doar moedas</button></div>`; }
    const dec = (v) => (v % 1 ? String(Math.floor(v * 10) / 10).replace('.', ',') : fn(v));
    function trainHtml() {
        const t = gym.t; if (!t) return '<i>' + esc(gym.why || 'Carregando...') + '</i>'; const st = (k) => (t.off[k] ? '<span style="color:#ff9a8a">fechado</span>' : t.f === k ? '<span style="color:#ffd24a">foco: rende o dobro</span>' : '');
        return `<div style="font-size:.82rem;margin-bottom:4px">Vá até um móvel de treino da base e clique nele: são ${t.per} XP a cada ${t.secs} segundos. Cada nível que você sobe rende XP para a guilda.</div>` + t.list.map((e) => `<div class="gb-row${t.f === e.k ? ' ok' : ''}"${t.off[e.k] ? ' style="opacity:.6"' : ''}><div class="g"><b>${e.n}</b> <span style="color:#e8c469">nível ${e.lv}</span> ${st(e.k)}<small>${PIECE[e.k]} · ${e.need ? fn(e.at) + ' de ' + fn(e.need) + ' XP' : 'nível máximo'} · toda a guilda: ${fn(e.all)} XP</small>${bar(e.need ? e.at : 1, e.need || 1)}</div>${t.lead ? `<div class="gb-ctl"><button class="hb" data-gtf="${e.k}" ${t.off[e.k] ? 'disabled' : ''}>${t.f === e.k ? 'Tirar o foco' : 'Pôr em foco'}</button><button class="hb${t.off[e.k] ? ' go' : ''}" data-gto="${e.k}">${t.off[e.k] ? 'Abrir' : 'Fechar'}</button></div>` : ''}</div>`).join('') +
            `<div class="gb-h">Os membros</div><div class="gb-tb"><span></span>${t.list.map((e) => `<u>${e.n}</u>`).join('')}${t.who.map((m) => `<b>${esc(m.u)}</b>${m.l.map((n, i) => `<span${m.now === t.list[i].k ? ' class="on" title="Treinando agora"' : ''}>${n}</span>`).join('')}`).join('')}</div>` + (t.lead ? '<div style="font-size:.74rem;opacity:.75;margin-top:6px">Só você, líder, abre, fecha e escolhe o foco dos treinos. O foco rende o dobro para todos.</div>' : '');
    }
    const HALL = [['don', 'Melhor doador', 'moedas doadas'], ['mis', 'Mais missões feitas', 'missões entregues'], ['gxp', 'Quem mais treinou a guilda', 'XP trazido em lutas e missões']];
    const honorHtml = () => HALL.map((h) => `<div class="gb-h">${h[1]}</div>` + (G.hall[h[0]].map((x, i) => `<div class="gb-row ${i ? '' : 'ok'}" style="padding:5px 10px"><b style="width:26px;color:${['#ffd24a', '#d6dbe2', '#d08a4a'][i] || '#cbb98a'}">${i + 1}º</b><div class="g"><b>${esc(x.u)}</b>${i ? '' : ' <span style="color:#ffd24a">♛ ' + h[1] + '</span>'}</div><small>${fn(x.v)} ${h[2]}</small></div>`).join('') || '<i style="font-size:.8rem">Ainda sem ninguém. O posto está livre.</i>')).join('');
    function meHtml() {
        const cp = player.gcape !== false; return lvBox() + (G.desc ? `<p style="font-size:.86rem;margin:8px 2px">“${esc(G.desc)}”</p>` : '') + `<div class="gb-row"><div class="g"><b>Capa da guilda</b><small>${G.hasBase ? 'Com as cores e o desenho do estandarte. Todos veem. Se você usa um traje VIP, ele fica por cima.' : 'Libera quando a guilda tiver uma base.'}</small></div>${G.hasBase ? `<button class="hb" data-gcape="1">${cp ? 'Tirar a capa' : 'Vestir a capa'}</button>` : ''}</div>` +
            (G.lead ? `<div class="gb-row"><div class="g"><b>Estandarte e descrição</b><small>${G.b ? 'Mude o desenho quando quiser.' : 'Sua guilda ainda não tem desenho.'}</small></div><button class="hb go" data-gedit="1">Desenhar</button></div>` : '') + baseBox();
    }
    const whereBox = () => (hallDesk() || inBase() ? '' : `<div class="gb-row"><div class="g"><b>Doações e missões</b><small>${G.hasBase ? 'Na base da guilda: a doação é no Cofre de Doações e as missões, com a recepcionista.' : 'Com o Mestre, na Casa dos Aventureiros: doe quanto quiser e faça 1 missão por dia.'}</small></div></div>`);
    const baseBox = () => whereBox() + (G.hasBase ? '<div class="gb-row ok"><div class="g"><b>Base da guilda</b><small>O estandarte de vocês está pendurado nela.</small></div></div>' : `<div class="gb-row"><div class="g"><b>Deseja comprar uma base?</b><small>${G.asked ? 'Pedido enviado. O Admin vai falar com você para combinar.' : 'Entre em contato com o Admin. O seu pedido aparece para ele, e vocês combinam.'}</small></div>${G.asked || !G.lead ? '' : '<button class="hb go" data-gask="1">Quero uma base</button>'}</div>`);
    const SUB = { recep: 'Contratos só para membros, com pagamento na hora.', chest: 'O tesouro dividido entre todos da guilda.', don: 'Ajude a guilda a subir de nível.', train: 'Níveis só da guilda, separados das suas perícias e do treino da casa.', honor: 'Os membros que mais ajudaram.', me: 'O estandarte, a capa e a base.' };
    function draw() {
        const inside = inBase() && here, desk = hallDesk(); if (!G) return; const tabs = inside ? TABS : desk ? TABS.filter((t) => t[0] !== 'chest' && t[0] !== 'train') : TABS.slice(4); if (!tabs.some((t) => t[0] === tab)) tab = 'me';
        const old = $('gb-body'), sc = old ? old.scrollTop : 0, who = inside && ((gameMaps[IN.id].entities || []).find((o) => o && o.rec) || {}).name;
        openModal(UIWin.frame({ id: 'gb-box', title: desk && tab === 'recep' ? NPCS.npc_gerente.name : inside && tab === 'recep' && who ? who : 'Guilda ' + G.name, icon: 'flag', tabs, cur: tab, attr: 'gb', sub: SUB[tab], bodyId: 'gb-body', body: tab === 'recep' ? missionsHtml() : tab === 'chest' ? chestHtml() : tab === 'don' ? donHtml() : tab === 'train' ? trainHtml() : tab === 'honor' ? honorHtml() : meHtml() }));
        $('gb-body').scrollTop = sc; $('custom-modal-box').onclick = click; wave($('gb-flag'), () => (G && G.b) || GF.NEUTRAL);
    }
    /* estandarte mexendo dentro de uma janela, até ela fechar */
    function wave(cv, get, k) { if (!cv) return; const step = () => { if (!cv.isConnected) return; const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false; const c = GuildArt.frame(get(), 1, performance.now() / 1000), s = Math.min(cv.width / c.width, cv.height / c.height); g.drawImage(c, (cv.width - c.width * s) / 2, 0, c.width * s, c.height * s); setTimeout(step, 90); }; step(); }
    async function click(ev) {
        const t = ev.target.closest('button'); if (!t || sending) return; const D = t.dataset; if (D.gb) { tab = D.gb; $('gb-body').scrollTop = 0; await load(); return draw(); }
        const act = async (a, x, ok) => { sending = true; try { const r = await call(a, x); if (r.m) data.recep = r; if (!r.ok) say(r); else if (ok) ok(r); } finally { sending = false; } if (isOpen()) draw(); };
        if (D.gtake) return act('accept', { id: D.gtake }, () => { note('Missão aceita. Boa caçada!', '#e0b84a'); sfx('pickup'); });
        if (D.gdrop) return act('drop', { id: D.gdrop }); if (D.gclaim) return act('claim', { id: D.gclaim }, async (r) => { note('Missão entregue: +' + fn(r.coins) + ' moedas e +' + r.xp + ' XP para a guilda!', '#2ecc71'); sfx('quest'); Hub.claimMail(); });
        if (D.gcape) { player.gcape = player.gcape === false; saveDataLogic(); return draw(); } if (D.gedit) return editor({ edit: 1 }); if (D.gask) return act('ask', {}, (r) => { G = r.g; note('Pedido enviado ao Admin.', '#2ecc71'); });
        if (D.gdon) { const c = getInvCount('Coins'); return Qty.pick({ title: 'Doar para a guilda', name: 'Coins', max: Math.min(c, 999999), start: Math.min(c, 100), cost: (q) => q, currency: 'moedas', okLabel: 'Doar', confirmFrom: 1000, sub: (q) => '+' + dec(q / G.rate) + ' XP para a guilda', onOk: (q) => move('don', 'Coins', q), onCancel: () => draw() }); }
        if (D.gtf || D.gto) { const t = gym.t, off = Object.assign({}, t.off), k = D.gtf || D.gto; let f = t.f; if (D.gtf) f = f === k ? '' : k; else if (off[k]) delete off[k]; else off[k] = 1; return act('trset', { off, f }, (r) => { gym.t = r.t; hud(); note(D.gto ? 'Treino ' + (off[k] ? 'fechado.' : 'aberto.') : f ? 'Foco da guilda: ' + gym.of(k).n + ', rende o dobro.' : 'Sem foco.', '#2ecc71'); }); }
        if (D.gin) { const n = D.gin, mx = bag()[n] || 0; if (mx < 1) return; if (mx === 1) return move('in', n, 1); return Qty.pick({ title: 'Guardar no baú', name: n, max: mx, start: mx, cost: (q) => q, currency: 'para o baú', okLabel: 'Guardar', confirmFrom: 0, onOk: (q) => move('in', n, q), onCancel: () => draw() }); }
        if (D.gout) {
            const e = data.chest.list.find((x) => x.id === D.gout), cap = e ? Qty.capacity(e.item) : 0; if (!e) return; if (cap < 1) return note('Mochila cheia: libere espaço para retirar.', '#e74c3c'); const mx = Math.min(e.qty, cap), go = async (q) => { sending = true; try { const r = await call('take', { id: e.id, qty: q, nonce: nonce() }); if (!r.ok) say(r); else { sfx('pickup'); await Hub.claimMail(); } } finally { sending = false; } data.chest = await call('chest'); draw(); };
            if (mx === 1) return go(1); return Qty.pick({ title: 'Retirar do baú', name: e.item, max: mx, start: mx, cost: (q) => q, currency: 'para a mochila', okLabel: 'Retirar', confirmFrom: 0, onOk: go, onCancel: () => draw() });
        }
    }
    const nonce = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    /* guardar ou doar: o item sai da mochila, é gravado como pendente e só então vai (hub.js); se não der, volta uma vez só */
    async function move(k, item, q) { if (sending) return; sending = true; try { const r = await Hub.guildOp(k, item, q); if (r === true && k === 'don') { gave = { q, k: G.k }; sfx('coin'); } if (r === true) note(k === 'don' ? 'Obrigado! ' + fn(q) + ' moedas viraram +' + dec(q / G.rate) + ' XP para a guilda.' : 'Guardado no baú da guilda.', '#2ecc71'); } finally { sending = false; } await load(); const i = await call('info'); if (i.ok) G = i.g; draw(); }

    /* ---------- Casa dos Aventureiros ---------- */
    async function hallWin() { const r = await call('info'); if (!r.ok) return say(r); G = r.g; if (!G) return editor({}); data = {}; gave = null; tab = hallDesk() ? 'recep' : 'me'; await load(); draw(); }

    /* ============================ EDITOR DO ESTANDARTE ============================ */
    function editor(o) {
        const S = { b: GF.clean(o.edit && G && G.b) || GF.blank(25), col: '4', tool: 'pen', cloth: false, mir: false, un: [] }, touch = matchMedia('(max-width:850px)').matches, cell = touch ? 11 : 13;
        const body = (o.edit ? '' : `<label style="font-size:.84rem">Nome da guilda<input class="hub-in" id="ge-name" maxlength="16" placeholder="3 a 16 letras ou números"></label>`) + `<label style="font-size:.84rem;display:block;margin-top:6px">Descrição<input class="hub-in" id="ge-desc" maxlength="140" placeholder="O que a sua guilda faz?" value="${esc((o.edit && G.desc) || '')}"></label><div class="gb-h">Estandarte</div><div class="gb-ed"><canvas id="ge-cv" width="${GF.W * cell}" height="${GF.H * cell}"></canvas><div style="flex:1;min-width:210px"><div style="display:flex;gap:12px;align-items:flex-start"><canvas id="ge-pv" width="132" height="168" style="width:88px;height:112px;background:#5a8a4a"></canvas><div style="font-size:.78rem">Assim ele balança no jogo. Cada quadradinho aqui é um quadradinho lá.</div></div>
            <div class="gb-t"><button class="hb" data-e="pen">Lápis</button><button class="hb" data-e="fill">Balde</button><button class="hb" data-e="rub">Borracha</button><button class="hb" data-e="mir">Espelhar</button><button class="hb" data-e="undo">Desfazer</button><button class="hb" data-e="clear">Limpar</button></div><div class="gb-t"><button class="hb" data-e="ink">Cor do desenho</button><button class="hb" data-e="cloth">Cor do pano</button></div><div class="pal">${GF.PAL.map((c, i) => `<button data-c="${i}" style="background:${c}" aria-label="Cor ${i + 1}"></button>`).join('')}</div><div class="gb-h">Começar com um símbolo</div><div class="gb-t">${Object.keys(GF.LOGOS).map((k) => `<button class="hb" data-l="${k}">${GF.LOGOS[k][0]}</button>`).join('')}</div></div></div>` +
            (o.edit ? '' : '<div class="gb-row" style="margin-top:10px"><div class="g"><b>Deseja comprar uma base junto?</b><small>Entre em contato com o Admin. Marcando aqui, o seu pedido aparece para ele, e vocês combinam. Nada é cobrado no jogo.</small></div><label style="display:flex;gap:6px;align-items:center;white-space:nowrap"><input type="checkbox" id="ge-base" style="width:20px;height:20px"> Quero uma base</label></div>') + `<div style="font-size:.74rem;opacity:.75;margin:6px 0">O estandarte só aparece no mundo quando a guilda tiver uma base.</div><div style="text-align:right"><button class="hb go" id="ge-ok" style="padding:8px 18px;font-size:.86rem">${o.edit ? 'Salvar' : 'Criar guilda'}</button></div>`;
        openModal(UIWin.frame({ id: 'ge-box', title: o.edit ? 'Estandarte da guilda' : 'Criar uma guilda', icon: 'flag', sub: o.edit ? '' : 'Dê um nome, conte quem vocês são e desenhe o estandarte.', bodyId: 'ge-body', body }));
        const cv = $('ge-cv'), g = cv.getContext('2d'), at = (x, y) => y * GF.W + x;
        function paint() {
            for (let y = 0; y < GF.H; y++) for (let x = 0; x < GF.W; x++) { const c = S.b.d[at(x, y)]; g.fillStyle = GF.cut(x, y) ? ((x + y) % 2 ? '#241a10' : '#2c2014') : GF.PAL[c === '.' ? S.b.c : GF.KEYS.indexOf(c)]; g.fillRect(x * cell, y * cell, cell, cell); }
            g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= GF.W; x++) { g.moveTo(x * cell + 0.5, 0); g.lineTo(x * cell + 0.5, cv.height); } for (let y = 0; y <= GF.H; y++) { g.moveTo(0, y * cell + 0.5); g.lineTo(cv.width, y * cell + 0.5); } g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(cv.width / 2, 0); g.lineTo(cv.width / 2, cv.height); g.stroke();
            $('ge-body').querySelectorAll('[data-e]').forEach((b) => b.classList.toggle('on', b.dataset.e === S.tool || (b.dataset.e === 'mir' && S.mir) || b.dataset.e === (S.cloth ? 'cloth' : 'ink'))); $('ge-body').querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', +b.dataset.c === (S.cloth ? S.b.c : GF.KEYS.indexOf(S.col))));
        }
        const keep = () => { S.un.push({ c: S.b.c, d: S.b.d }); if (S.un.length > 60) S.un.shift(); }, put = (x, y, c) => { if (x < 0 || y < 0 || x >= GF.W || y >= GF.H || GF.cut(x, y)) return; const i = at(x, y); S.b.d = S.b.d.slice(0, i) + c + S.b.d.slice(i + 1); };
        const dot = (x, y) => { const c = S.tool === 'rub' ? '.' : S.col; put(x, y, c); if (S.mir) put(GF.W - 1 - x, y, c); };
        function fill(x, y) { if (GF.cut(x, y)) return; const from = S.b.d[at(x, y)], a = S.b.d.split(''); if (from === S.col) return; const q = [[x, y]]; while (q.length) { const [i, j] = q.pop(); if (i < 0 || j < 0 || i >= GF.W || j >= GF.H || GF.cut(i, j) || a[at(i, j)] !== from) continue; a[at(i, j)] = S.col; q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } S.b.d = a.join(''); }
        const pos = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * GF.W), Math.floor((e.clientY - r.top) / r.height * GF.H)]; }; let last = null;
        cv.onpointerdown = (e) => { e.preventDefault(); keep(); const p = pos(e); if (S.tool === 'fill') { fill(p[0], p[1]); paint(); return; } try { cv.setPointerCapture(e.pointerId); } catch (x) { } last = p; dot(p[0], p[1]); paint(); };
        cv.onpointermove = (e) => { if (!last) return; const p = pos(e), n = Math.max(Math.abs(p[0] - last[0]), Math.abs(p[1] - last[1])); for (let i = 1; i <= n; i++) dot(Math.round(last[0] + (p[0] - last[0]) * i / n), Math.round(last[1] + (p[1] - last[1]) * i / n)); if (n) { last = p; paint(); } }; cv.onpointerup = cv.onpointercancel = () => { last = null; };
        $('ge-body').onclick = async (ev) => {
            const t = ev.target.closest('button'); if (!t) return; const e = t.dataset.e;
            if (e === 'mir') S.mir = !S.mir; else if (e === 'undo') { const u = S.un.pop(); if (u) S.b = u; } else if (e === 'clear') { keep(); S.b.d = '.'.repeat(GF.N); } else if (e === 'cloth' || e === 'ink') S.cloth = e === 'cloth'; else if (e) S.tool = e;
            if (t.dataset.c) { if (S.cloth) { keep(); S.b.c = +t.dataset.c; } else { S.col = GF.KEYS[+t.dataset.c]; if (S.tool === 'rub') S.tool = 'pen'; } } if (t.dataset.l) { keep(); S.b.d = GF.stamp(S.b.d, t.dataset.l, S.col); }
            if (t.id === 'ge-ok') {
                const desc = $('ge-desc').value, name = o.edit ? '' : $('ge-name').value; t.disabled = true; const r = await call(o.edit ? 'edit' : 'create', { name, desc, b: S.b, base: $('ge-base') && $('ge-base').checked ? 1 : 0 }); if (!r.ok) { t.disabled = false; return say(r); }
                G = r.g; sfx('quest'); note(o.edit ? 'Estandarte salvo.' : 'Guilda ' + G.name + ' criada!', '#2ecc71'); tab = 'me'; return draw();
            }
            paint();
        };
        paint(); wave($('ge-pv'), () => S.b); root.GuildEd = S;
    }

    /* ============================ ADMIN ============================ */
    /* porta de base: em vez do dono, escolhe a guilda. Quem pediu base aparece primeiro */
    async function editDoor(o) {
        const mapId = currentMap, live = () => { const m = gameMaps[mapId]; return (o = (m && (m.entities || []).find((e) => e && e.type === 'house_door' && e.id === o.id)) || o); };
        openModal('<h3 style="margin-top:0">Entrada da Base da Guilda</h3><p>Carregando as guildas...</p>'); const r = await call('all'); if (!r.ok) { closeModal(); return say(r); }
        openModal(`<h3 style="margin-top:0">Entrada da Base da Guilda</h3><p style="font-size:.82rem;opacity:.85;margin:0 0 8px">Escolha de qual guilda é esta base. Só os membros entram, e o estandarte da construção passa a ser o dela.</p><label>Guilda:</label><select id="gd-k" class="dev-select" style="margin-bottom:8px"><option value="">Nenhuma (fechada)</option>${r.list.map((g) => `<option value="${g.k}"${o.gk === g.k ? ' selected' : ''}>${g.ask ? '★ ' : ''}${esc(g.name)} (líder: ${esc(g.leader)}, nível ${g.lvl})${g.at && o.gk !== g.k ? ' · já tem base' : ''}</option>`).join('')}</select><div style="display:flex;gap:12px;align-items:center"><canvas id="gd-cv" width="132" height="168" style="width:88px;height:112px"></canvas><small style="opacity:.8">★ = pediu uma base.</small></div><div style="text-align:right"><button class="dev-btn" id="gd-ok" style="background:#2a5a3a;color:#fff;border-radius:6px;padding:6px 16px">Salvar</button></div>`);
        const s = $('gd-k'), pick = () => r.list.find((g) => g.k === s.value); wave($('gd-cv'), () => GF.clean((pick() || {}).b) || GF.NEUTRAL);
        $('gd-ok').onclick = async () => { const g = pick(); live(); if (g) { o.gk = g.k; o.guild = g.name; o.name = 'Base da guilda ' + g.name; flags[g.k] = { name: g.name, b: GF.clean(g.b) || GF.NEUTRAL }; } else { o.gk = ''; o.guild = ''; o.name = 'Base de guilda'; } closeModal(); try { await saveDataLogic(true, true); } catch (e) { } note(g ? 'Base da guilda ' + g.name + ' aberta.' : 'Base sem guilda.', '#2ecc71'); };
    }
    async function adminList() {
        const box = $('dev-guilds'); if (!box) return; const r = await call('all'); if (!r.ok) { box.innerHTML = ''; return; } const n = r.list.filter((g) => g.ask).length;
        box.innerHTML = `<h4 style="color:#ffd24a;margin:14px 0 2px">Guildas${n ? ` · ${n} pedido(s) de base` : ''}</h4><p style="font-size:.78rem;opacity:.8;margin:0 0 6px">Para liberar uma base: Colocar &gt; Estações &gt; Entrada da Base da Guilda, em cima do portão da construção.</p>` + (r.list.map((g, i) => `<div class="dev-ent-item" style="display:flex;gap:10px;align-items:center;cursor:default;border-left:3px solid ${g.ask ? '#f1c40f' : g.at ? '#2ecc71' : '#7f8c8d'};margin:4px 0;padding:6px"><canvas data-gf="${i}" width="88" height="112" style="width:44px;height:56px;flex:none"></canvas><div style="flex:1;min-width:0"><b>${esc(g.name)}</b> <small>nível ${g.lvl} · líder ${esc(g.leader)} · ${g.n} membro(s)</small><br><small>${g.desc ? '“' + esc(g.desc) + '”<br>' : ''}${g.at ? 'Base em ' + esc((gameMaps[g.at] || {}).name || g.at) : g.ask ? '<b style="color:#f1c40f">Pediu uma base</b> (' + esc(g.ask.u) + ')' : 'Sem base'}</small></div><div style="display:flex;flex-direction:column;gap:4px">${g.ask ? `<button class="dev-save-btn" data-gx="askdone" data-k="${g.k}" style="margin:0;padding:4px 8px;width:auto;background:#555">Tirar pedido</button>` : ''}${g.b || g.desc ? `<button class="dev-save-btn" data-gx="wipe" data-k="${g.k}" style="margin:0;padding:4px 8px;width:auto;background:#8a2f2f">Apagar desenho</button>` : ''}</div></div>`).join('') || '<p style="opacity:.8">Nenhuma guilda criada.</p>');
        box.querySelectorAll('[data-gf]').forEach((c) => wave(c, () => GF.clean(r.list[+c.dataset.gf].b) || GF.NEUTRAL));
        box.onclick = async (ev) => { const b = ev.target.closest('[data-gx]'); if (!b) return; if (b.dataset.gx === 'wipe' && !await gameConfirm('Apagar o desenho e a descrição desta guilda? O líder pode desenhar outro.', { ok: 'Apagar' })) return; const q = await call(b.dataset.gx, { k: b.dataset.k }); if (!q.ok) say(q); adminList(); };
    }

    /* ============================ LIGAÇÕES ============================ */
    const is = (o) => !!o && !!o.gfn;
    root.addEventListener('load', () => {
        try { mergeFolk(); } catch (e) { }
        const oi = root.tryInteract; if (typeof oi === 'function') root.tryInteract = function (o) {
            if (o && o.active !== false) { if (o.gfn) { player.actionAnim = 15; open(o.gfn); return; } if (o.type === 'portal' && o.gout) { leave(); return; } if (o.type === 'house_door' && (o.gb || o.adv)) { player.actionAnim = 15; enter(o); return; } }
            return oi.apply(this, arguments);
        };
    });
    const hasHall = () => { try { return !!gameMaps[AD.id] && Object.keys(gameMaps).some((k) => (gameMaps[k].entities || []).some((o) => o && o.type === 'house_door' && o.adv && o.active !== false)); } catch (e) { return false; } };
    root.GuildBase = { hasHall, capeOf, IN, AD, NPCS, run, build: { base, hall }, enter, leave, key, inBase, here: hereFlag, flag, gname, onSync, open, gym, editor, editDoor, adminList, is, room: () => here, cape: () => (player.gcape === false ? 0 : 1), _flags: () => flags };
})(window);
