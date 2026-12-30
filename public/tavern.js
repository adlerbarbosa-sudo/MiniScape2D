/* ============================================================
   MiniScape 2D - TAVERNA
   A taverna da cidade com planta (cityplan.js) é uma casa de entrar: balcão de frente para a porta (quem entra já vê o Taverneiro), cozinha atrás dele, lareira, mesas em ilhas, palco do bardo e três quartos.
   • O Taverneiro que ficava na rua vai para trás do balcão com o mesmo id: conversa e missões não mudam, porque vão pela chave do morador.
   • Cada interior é um mapa interno (campo inner, ver innerworlds.js): 'taverna' em Aldeburgo e 'taverna_<cidade>' nas outras. O Admin pode mudar o que quiser lá dentro.
   • sync deixa a porta sempre na casa: casa movida no editor leva a porta; casa apagada, ou cidade que voltou para a cópia antiga, fecha a taverna e o Taverneiro volta para a rua.
   • Só o Admin aplica: no login, depois da planta e das lojas, e a cada mudança no editor (index.html, saveDataLogic).
   ============================================================ */
(function () {
    'use strict';
    const C = window.CATALOG, CA = window.CastleArt; if (!C || !CA || !window.Obra) return;
    const W = 1280, B = 740, H = B + 110, DX = 380, SPAWN = B - 146, DOOR = [58, 62], BASE = 2700000;   // B = parede do sul; embaixo dela, um pedaço escuro para a barra de vida não tampar a saída
    const isTavern = (id) => /^taverna(_[a-z_]+)?$/.test(id), idOf = (town) => (town === 'lumbridge' ? 'taverna' : 'taverna_' + town), mid = (o) => o.x + (o.w || 30) / 2;
    const PLAIN = /^(Taverna|House|Casa)?$/;
    /* gente da casa. [chave, nome, roupa, cor, pele, fala] */
    const NPCS = {}, FOLK = [['tav_cozinha', 'Cozinheira Zulmira', 'barkeep', '#d8d2c0', '#a0662a', 'Sopa do dia: o que o caçador trouxe e a horta deixou.'], ['tav_bardo', 'Bardo Lírio', 'guide', '#7a3a8a', '#e0ac7a', 'Peça uma canção. Se for triste, eu canto com alegria.'],
        ['tav_lenha', 'Lenhador Ovídio', 'farmer', '#8a4a2a', '#c68642', 'Machado descansa pendurado. Eu descanso sentado.'], ['tav_folga', 'Guarda de Folga', 'guard', '#5a5a6a', '#f1c27d', 'Hoje o portão é problema dos outros.'], ['tav_viajante', 'Viajante Aurora', 'merchant', '#3a7a8a', '#8d5524', 'Cama limpa e porta que tranca. É tudo que eu peço numa estrada.']];
    FOLK.forEach((f) => { NPCS[f[0]] = { name: f[1], group: 'npc', species: f[2], behavior: 'npc', w: 30, h: f[2] === 'guard' ? 46 : 44, hp: 0, maxHit: 0, xp: 0, c1: f[3], c2: f[4], lootStr: '', dialog: f[5], shopStr: '', desc: 'Morador do reino.', biome: 'Cidades' }; });
    function mergeFolk() { if (typeof npcDB === 'undefined') return; Object.keys(NPCS).forEach((k) => { if (!npcDB[k] || !npcDB[k].species) npcDB[k] = Object.assign({}, NPCS[k]); }); }

    /* ============================ O INTERIOR ============================
       Norte: cozinha e balcão. Meio: salão. Sudoeste: palco. Leste: quartos. Sul: porta da rua. */
    function build(S, town, land, keeper) {
        const E = [], G = []; let n = 0; const nid = () => S.base + n++;
        const floor = (k, x, y, w, h) => G.push({ id: nid(), type: 'paint', name: 'Chão', color: Object.keys(CA.FLOORS).find((c) => CA.FLOORS[c].v === 'paint_' + k), x, y, w, h, active: true });
        const put = (k, x, y, w, h, v) => { const q = { id: nid(), type: 'decor', kind: k, name: C.DECOR[k].name, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), active: true }; if (v) q.v = v; E.push(q); return q; };
        const d = (k, cx, b, v, s) => { const z = C.DECOR[k]; s = s || 1; return put(k, cx - z.w * s / 2, b - z.h * s, z.w * s, z.h * s, v); };   // peça pela base: cx = meio, b = linha onde encosta no chão
        const npc = (key, cx, b) => { const q = NPCS[key]; E.push({ id: nid(), type: 'npc', dbKey: key, name: q.name, x: cx - 15, y: b - q.h, w: q.w, h: q.h, hp: 0, maxHp: 0, active: true }); };
        floor('void', 0, B - 12, W, H - B + 12); floor('wood', 0, 0, W, B - 12); floor('slab', 24, 104, 500, 196); floor('parquet', 936, 104, 320, B - 128);
        floor('rug_red', DX - 56, B - 170, 112, 146); floor('rug_green', 646, 250, 250, 150); floor('rug_purple', 60, 560, 230, 134);
        /* paredes */
        put('castle_wall', 24, 0, 912, 104, 8); put('castle_wall', 936, 0, W - 960, 104, 9); put('castle_top', 0, 0, 24, B); put('castle_top', W - 24, 0, 24, B); put('castle_top', 0, B - 24, W, 24);
        /* três quartos, um embaixo do outro, com vão para o salão */
        put('castle_top', 924, 0, 20, 206); put('castle_top', 924, 290, 20, 136); put('castle_top', 924, 510, 20, 122); put('castle_wall', 944, 290, W - 968, 74, 9); put('castle_wall', 944, 510, W - 968, 74, 9);
        [[104, 1], [364, 2], [584, 1]].forEach(([y, v], i) => { d('bunk_bed', 1206, y + 110, v); d('nightstand', 1150, y + 66); d('wardrobe', 1090, y + 84, v); if (i) d('kingdom_painting', 1012, y - 22, i, 0.75); else d('royal_window', 1012, y - 26, 0, 0.9); });
        /* cozinha e balcão */
        d('kitchen_stove', 90, 176); d('pot_rack', 180, 70); d('pantry_shelf', 262, 156); d('pantry_shelf', 344, 156); d('wine_rack', 424, 150); d('barrel', 482, 152, 0, 1.3); d('barrel', 60, 236, 0, 1.2);
        for (let i = 0; i < 4; i++) d('kitchen_counter', 186 + i * 92, 318, i % 2); d('kitchen_counter', 94, 318, 1);
        E.push(Object.assign(keeper, { x: Math.round(DX - (keeper.w || 32) / 2), y: 262 - (keeper.h || 44), bal: 56, active: true }));   // bal: atende por cima do balcão (index.html, headTo)
        npc('tav_cozinha', 156, 236);
        /* parede do salão e lareira */
        d('trophy_head', 574, 74); d('quest_board', 664, 98); d('fireplace', 772, 176, 0, 1.25); d('wall_sconce', 852, 74); d('sword_wall', 512, 70, 1, 0.8); d('bench', 700, 392); d('bench', 842, 392); d('tavtable', 772, 330, 0, 1.1); d('woodpile', 878, 178);
        /* mesas: ilhas com corredor de 3 passos no meio e 2 em volta */
        [[104, 424], [104, 520], [262, 402], [262, 508], [556, 446], [556, 572], [712, 480], [850, 512], [712, 604], [850, 636]].forEach((p) => d('tavtable', p[0], p[1], 0, 1.55));
        /* palco */
        d('harp', 110, 668); d('candelabra', 76, 606); d('candelabra', 276, 606); npc('tav_bardo', 176, 668);
        d('barrel', 520, B - 26, 0, 1.2); d('crates', 572, B - 28, 0, 1.1); d('jars', 876, B - 28); d('indoor_plant', DX - 74, B - 28, 2); d('indoor_plant', DX + 74, B - 28, 2);
        npc('tav_lenha', 616, 474); npc('tav_folga', 652, 624); npc('tav_viajante', 580, 376);
        E.push({ id: 'tv_' + S.id + '_b', type: 'portal', look: 'exit', name: 'Sair da taverna', x: DX - 54, y: B - 112, w: 108, h: 88, active: true, destMap: town, destX: land[0], destY: land[1] + 32 });
        return { id: S.id, name: S.name, width: W, height: H, color: '#0f0b0a', gridX: null, gridY: null, env: 'home', indoor: 1, inner: 'Lojas', tv: 1, town, spawn: { x: DX, y: SPAWN }, entities: G.concat(E) };
    }

    /* ============================ PORTA E CASA ============================ */
    const set = (o, p) => { let n = 0; Object.keys(p).forEach((k) => { if (o[k] !== p[k]) { o[k] = p[k]; n = 1; } }); return n; };
    const houseIn = (m) => m && m.c9 >= 3 && Array.isArray(m.entities) && m.entities.find((o) => o && o.type === 'house' && o.style === 'tavern' && o.active !== false);
    const isKeeper = (o) => !!o && o.type === 'npc' && o.active !== false && (o.dbKey === 'barkeep_npc' || /^Taverneir[oa]/.test(o.name || ''));
    const far = (o, h) => Math.hypot(mid(o) - mid(h), o.y + (o.h || 40) - h.y - h.h);
    function close(maps, id) {
        const m = maps[id], T = maps[m.town]; delete maps[id]; if (!T || !Array.isArray(T.entities)) return; T.entities = T.entities.filter((o) => !o || o.id !== 'tv_' + id + '_a');
        const k = m.entities.find(isKeeper), b = m.entities.find((o) => o && o.id === 'tv_' + id + '_b'); if (!k || !b || T.entities.some((o) => o && (o.id === k.id || isKeeper(o)))) return; delete k.walk; delete k.bal; k.x = b.destX - 80; k.y = b.destY - (k.h || 44); T.entities.push(k);
    }
    /* maps: mundo; devolve quantas tavernas mudaram. Sem nada a fazer, não mexe em nada */
    function sync(maps) {
        let n = 0; mergeFolk(); Object.keys(maps).forEach((id) => { if (isTavern(id) && maps[id] && maps[id].tv && !(maps[id].town && idOf(maps[id].town) === id && houseIn(maps[maps[id].town]))) { close(maps, id); n++; } });
        Object.keys(maps).forEach((town) => {
            const T = maps[town], h = !isTavern(town) && houseIn(T); if (!h) return; const id = idOf(town), g = [Obra.DOORX(h), Math.round(h.y + h.h)], name = PLAIN.test(h.name || '') ? 'Taverna' : h.name; let c = 0;
            if (!maps[id]) {
                if (Object.keys(maps).length >= 290) return; const out = T.entities.filter((o) => isKeeper(o) && far(o, h) < 300).sort((p, q) => far(p, h) - far(q, h))[0], D = (typeof npcDB !== 'undefined' && npcDB.barkeep_npc) || { name: 'Taverneiro', w: 32, h: 44 };
                const base = BASE + Object.keys(maps).filter(isTavern).length * 1000; if (out) { T.entities = T.entities.filter((o) => o !== out); delete out.walk; } maps[id] = build({ id, name: town === 'lumbridge' ? 'Taverna de Aldeburgo' : 'Taverna', base }, town, g, out || { id: base + 900, type: 'npc', dbKey: 'barkeep_npc', name: D.name, w: D.w || 32, h: D.h || 44, hp: 0, maxHp: 0 }); c = 1;
            }
            const m = maps[id], a = T.entities.find((o) => o && o.id === 'tv_' + id + '_a'), b = m.entities.find((o) => o && o.id === 'tv_' + id + '_b'), want = { type: 'portal', look: 'shop', name, x: Math.round(g[0] - DOOR[0] / 2), y: g[1] + 4 - DOOR[1], w: DOOR[0], h: DOOR[1], active: true, destMap: id, destX: DX, destY: SPAWN }, out = { type: 'portal', look: 'exit', active: true, destMap: town, destX: g[0], destY: g[1] + 32 };
            if (a) c |= set(a, want); else { T.entities.push(Object.assign({ id: 'tv_' + id + '_a' }, want)); c = 1; } if (b) c |= set(b, out); else { m.entities.push(Object.assign({ id: 'tv_' + id + '_b', name: 'Sair da taverna', x: DX - 54, y: B - 112, w: 108, h: 88 }, out)); c = 1; }
            if (c) n++;
        });
        return n;
    }
    let ready = false, running = false;
    /* editor: chamado antes de cada gravação do mundo (index.html) */
    function edited() { if (!ready || window._worldHold || typeof gameMaps === 'undefined' || typeof userRole === 'undefined' || userRole !== 'admin') return 0; try { return sync(gameMaps); } catch (e) { console.error('[taverna]', e); return 0; } }
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        const snap = {}; Object.keys(gameMaps).forEach((id) => { if (isTavern(id) || houseIn(gameMaps[id])) snap[id] = JSON.stringify(gameMaps[id]); });
        const back = () => { Object.keys(gameMaps).forEach((id) => { if (isTavern(id) && !snap[id]) delete gameMaps[id]; }); Object.keys(snap).forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); };
        try {
            let n = 0; try { n = sync(gameMaps); } catch (e) { back(); throw e; } if (!n) return 0;
            let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { } if (ok !== true) { back(); console.warn('[taverna] o servidor não aceitou; nada mudou'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } return n;
        } finally { running = false; ready = true; }
    }
    const PA = window.PackAuto; if (PA && PA.run && !PA.run._taverna) { const op = PA.run; PA.run = async function () {
        window._worldHold = (window._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[taverna]', e); } finally { window._worldHold--; } }
    }; ['_towns', '_planta', '_castles', '_loja', '_taverna'].forEach((k) => { PA.run[k] = true; }); }
    window.addEventListener('load', () => { try { mergeFolk(); } catch (e) { } });
    window.Tavern = { isTavern, idOf, sync, edited, run, NPCS };
})();
