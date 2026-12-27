/* ============================================================
   MiniScape 2D - LOJA DO FERREIRO
   Toda ferraria do mundo é uma loja de entrar: por fora fica só a casa; lá dentro o Ferreiro trabalha na bigorna, com as armaduras expostas.
   • Vale para as que já existem e para as que o Admin colocar no editor: sync olha as casas (Ferraria ou Loja do Ferreiro) e deixa cada uma com a porta e o interior dela.
     Casa nova, movida, copiada, redimensionada, apagada ou desfeita: a porta e a saída acompanham na hora.
   • Nada é criado em dobro: a casa é a mesma (só muda a fachada) e o Ferreiro, a fornalha e a bigorna que ficavam na rua são levados para dentro, com o mesmo id.
     Conversa, loja e missões não mudam, porque vão pela chave do morador. Ferraria sem ferreiro por perto ganha um.
   • Casa apagada: quem veio da rua volta para a rua (m.mv guarda o lugar) e o interior sai do mundo. closeAll desfaz tudo assim, inclusive a fachada.
   • Cada interior é um mapa interno (campo inner, ver innerworlds.js) e guarda em hid a casa dele. O Admin pode mudar o que quiser lá dentro.
   • Só o Admin aplica: no login (run, depois das cidades e do castelo) e a cada mudança no editor (index.html, saveDataLogic). O servidor guarda e os jogadores recebem.
   ============================================================ */
(function () {
    'use strict';
    const C = window.CATALOG, CA = window.CastleArt; if (!C || !CA || !C.DECOR.great_forge) return;
    const VER = 2, W = 900, B = 640, H = B + 110, CX = 450, SPAWN = B - 146, DOOR = [54, 62];   // B = parede do sul; embaixo dela sobra um pedaço escuro, para a barra de vida não tampar a saída. DOOR = área de clique da porta, na medida do mundo
    const FIRST = 'loja_ferreiro', BASE = 2650000, MAXMAPS = 290, REACH = 300;   // FIRST = a loja da vila, a primeira. MAXMAPS: o servidor aceita 300 mapas. REACH: até onde um ferreiro da rua é da casa
    const isShop = (id) => /^loja_ferreiro(_\d+)?$/.test(id), isSmithy = (o) => !!o && o.type === 'house' && o.active !== false && (o.style === 'smithy' || o.style === 'smithy_shop');
    const mid = (o) => o.x + (o.w || 30) / 2, doorOf = (h) => [Math.round(h.x + 105 * (h.w || 242) / 138), Math.round(h.y + (h.h || 189))];
    const PLAIN = /^(Ferraria|House|Casa|Loja d[oa] Ferreir[oa])?$/;   // nome de fábrica: a loja escolhe o dela; nome posto pelo Admin fica
    /* ferreiro de verdade: o ofício 'smith' também veste mineiro, canteira e carpinteira */
    const isSmith = (o) => !!o && o.type === 'npc' && o.active !== false && (o.dbKey === 'smith_npc' || /^ferreir/.test(o.dbKey || '') || /ferreir|fundidor|armeir/i.test(o.name || ''));
    const crafts = (o) => { const d = o && o.type === 'npc' && o.active !== false && typeof npcDB !== 'undefined' && npcDB[o.dbKey]; return !!d && d.species === 'smith'; }, smithIn = (m) => m.entities.find(isSmith) || m.entities.find(crafts);   // quem atende dentro da loja

    /* ============================ O INTERIOR ============================
       Oeste: oficina (forja, bigorna, fole). Leste: salão com armaduras e armas. Sul: porta da rua. */
    function build(S, town, land, moved, first) {
        const E = [], ground = []; let n = 0; const nid = () => S.base + n++;
        const floor = (kind, x, y, w, h) => { const color = Object.keys(CA.FLOORS).find((c) => CA.FLOORS[c].v === 'paint_' + kind); ground.push({ id: nid(), type: 'paint', name: 'Chão', color, x, y, w, h, active: true }); };
        const put = (kind, x, y, w, h, v) => { const o = { id: nid(), type: 'decor', kind, name: C.DECOR[kind].name, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), active: true }; if (v) o.v = v; E.push(o); return o; };
        /* peça pela base: cx = meio, b = linha onde encosta no chão */
        const d = (kind, cx, b, v, k) => { const s = C.DECOR[kind]; k = k || 1; return put(kind, cx - s.w * k / 2, b - s.h * k, s.w * k, s.h * k, v); }, say = (e, name, info) => { e.name = name; e.info = first || !/desfile|não diz|melhor lâmina/.test(info) ? info : 'Peça de exposição. Não está à venda.'; return e; };   // as lendas são da primeira loja
        /* o que veio da rua: mesmo objeto, lugar novo */
        const bring = (o, cx, b, w, h, more) => { E.push(Object.assign(o, { x: Math.round(cx - w / 2), y: Math.round(b - h), w, h, active: true }, more || {})); };

        floor('void', 0, B - 12, W, H - B + 12); floor('parquet', 0, 0, W, B - 12); floor('slab_dark', 0, 0, 420, 520); floor('rug_red', CX - 60, 470, 120, B - 494); floor('rug_green', 590, 320, 214, 156);
        put('castle_wall', 24, 0, 396, 104, 2); put('castle_wall', 420, 0, W - 444, 104, 8); put('castle_top', 0, 0, 24, B); put('castle_top', W - 24, 0, 24, B); put('castle_top', 0, B - 24, W, 24);

        /* oficina */
        d('great_forge', 214, 238); bring(moved.furnace, 214, 250, 132, 120); bring(moved.anvil, 270, 352, 62, 52); bring(moved.smith, 226, 350, moved.smith.w || 32, moved.smith.h || 44, { work: 1 });
        d('tool_wall', 78, 86); d('bellows', 76, 234); d('coal_pile', 62, 306); d('quench_barrel', 336, 236); d('ingot_stack', 58, 372, 1); d('ingot_stack', 58, 420, 2); d('workbench', 92, 498); d('grindstone', 194, 504); d('barrel', 50, 590); d('crates', 100, 592); d('weapon_rack', 188, 590); d('barrel', 252, 590);

        /* balcão e paredes */
        d('shop_counter', CX, 418); d('sword_wall', 348, 86, 3); d('wall_sconce', 400, 84); d('helmet_shelf', 496, 86); d('shield_wall', 594, 86, 1); d('axe_wall', 650, 92, 3); d('shield_wall', 706, 86, 3); d('wall_sconce', 752, 84); d('shield_wall', 798, 86, 5); d('wall_sconce', 842, 84);
        /* armaduras expostas */
        [[546, 1, 'Armadura de Bronze', 'A primeira de todo aventureiro. Aguenta mais do que parece.'], [634, 2, 'Armadura de Ferro', 'Pesada e honesta. A guarda da vila usa uma igual.'], [722, 3, 'Armadura de Aço', 'Três noites de forja em cada peça.'], [810, 4, 'Armadura de Mithril', 'Leve como couro. O minério vem do fundo da serra.']].forEach((q) => say(d('armor_display', q[0], 246, q[1]), q[2], q[3]));
        say(d('armor_display', 838, 412, 5), 'Armadura Dourada', 'Feita para um desfile do Rei. Ninguém nunca lutou com ela.'); say(d('armor_display', 838, 540, 6), 'Armadura Rubra', 'O Ferreiro não diz de onde veio, nem para quem está guardada.');
        say(d('sword_case', 696, 420, 4), 'Primeira Luz', 'A melhor lâmina que já saiu desta forja. Não está à venda.');
        d('weapon_rack', 636, 536); d('weapon_rack', 736, 536); d('candelabra', 556, 500); d('candelabra', 344, 500); d('indoor_plant', 346, 594, 2); d('indoor_plant', 554, 594, 2); d('ingot_stack', 624, 594, 4); d('barrel', 690, 592);

        E.push({ id: 'l_' + S.id + '_b', type: 'portal', look: 'exit', name: 'Sair da loja', x: CX - 54, y: B - 112, w: 108, h: 88, active: true, destMap: town, destX: land[0], destY: land[1] });
        return { id: S.id, name: S.name, width: W, height: H, color: '#0f0b0a', gridX: null, gridY: null, env: 'home', indoor: 1, inner: 'Lojas', music: 'forge', f1: VER, hid: S.hid, mv: S.mv, spawn: { x: CX, y: SPAWN }, entities: ground.concat(E) };
    }

    /* ============================ CADA CASA COM A LOJA DELA ============================ */
    const far = (o, h) => Math.hypot(mid(o) - h.x - (h.w || 242) / 2, o.y + (o.h || 40) - h.y - (h.h || 189)), near = (L, h, f) => L.filter((o) => o && o.active !== false && f(o)).sort((p, q) => far(p, h) - far(q, h))[0];
    const outside = (maps, id) => { const m = maps[id]; return !!m && Array.isArray(m.entities) && !m.inner && !m.indoor && !m.isHome && !/^casa/.test(id) && id !== 'fenda'; };
    const exitOf = (m, id) => m.entities.find((o) => o && o.id === 'l_' + id + '_b'), townOf = (m, id) => { const e = exitOf(m, id); return (e && e.destMap) || m.town || null; }, set = (o, p) => { let n = 0; Object.keys(p).forEach((k) => { if (o[k] !== p[k]) { o[k] = p[k]; n = 1; } }); return n; };
    const put = (o, x, y) => { if (o._a) { o._a.x += x - o.x; o._a.y += y - o.y; } o.x = x; o.y = y; };
    const shut = new Map();   // lojas fechadas nesta visita: o Desfazer do editor traz a casa de volta, e a loja volta igual
    const shopsIn = (maps) => Object.keys(maps).filter((id) => isShop(id) && maps[id] && Array.isArray(maps[id].entities));
    const label = (h, npc) => (PLAIN.test(h.name || '') ? (npc && /^(Mestra )?Ferreira/.test(npc.name || '') ? 'Loja da Ferreira' : 'Loja do Ferreiro') : h.name);
    /* o que fica na rua em frente à forja da casa */
    const kit = (L, h, type) => near(L, h, (o) => o.type === type && mid(o) > h.x - 20 && mid(o) < h.x + (h.w || 242) + 20 && o.y + (o.h || 40) > h.y + (h.h || 189) - 30 && o.y + (o.h || 40) < h.y + (h.h || 189) + 60);
    function smithFor(L, h) { return near(L, h, (o) => isSmith(o) && far(o, h) < REACH && near(L, { x: mid(o) - 1, y: o.y, w: 2, h: o.h || 40 }, isSmithy) === h) || near(L, h, (o) => crafts(o) && far(o, h) < 150) || null; }   // sem ferreiro por perto, vale quem cuida da forja, parado na frente dela

    /* a porta da rua e a saída de dentro, sempre onde a casa está */
    function join(maps, town, h, id) {
        const m = maps[id], L = maps[town].entities, g = doorOf(h), k = (h.w || 242) / 242, npc = smithIn(m), name = label(h, npc); let n = set(h, { style: 'smithy_shop', name }), a = L.find((o) => o && o.id === 'l_' + id + '_a'), b = exitOf(m, id);
        const w = Math.round(DOOR[0] * k), t = Math.round(DOOR[1] * (h.h || 189) / 189), want = { type: 'portal', look: 'shop', name, x: Math.round(g[0] - w / 2), y: g[1] + 4 - t, w, h: t, active: true, destMap: id, destX: CX, destY: SPAWN, gx: g[0], gy: g[1] };
        if (a) n |= set(a, want); else { L.push(Object.assign({ id: 'l_' + id + '_a' }, want)); n = 1; }
        for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; if (o && o.type === 'portal' && isShop(o.destMap || '') && !/^l_loja_ferreiro/.test(o.id) && Math.abs(mid(o) - g[0]) < 60 && Math.abs(o.y + (o.h || 40) - g[1]) < 70) { L.splice(i, 1); n = 1; } }   // portal posto à mão no lugar da porta
        const out = { type: 'portal', look: 'exit', active: true, destMap: town, destX: g[0], destY: g[1] + 32 }; if (b) n |= set(b, out); else { m.entities.push(Object.assign({ id: 'l_' + id + '_b', name: 'Sair da loja', x: CX - 54, y: B - 112, w: 108, h: 88 }, out)); n = 1; }
        n |= set(m, { name: PLAIN.test(m.name || '') || !PLAIN.test(h.name || '') ? name : m.name, hid: h.id, town }); if (m.f1 !== VER) { m.f1 = VER; n = 1; } return n;
    }
    /* o que veio da rua, com o lugar contado a partir da porta: é para lá que volta se a loja for fechada */
    const memo = (o, g) => { const r = { id: o.id, dx: o.x - g[0], dy: o.y - g[1], w: o.w || 30, h: o.h || 40 }; if (o.walk) r.walk = o.walk; return r; };
    /* tira da rua o ferreiro e o kit da casa. inside: a loja já tem os dela (cidade refeita), e os repetidos saem */
    function takeIn(maps, town, h, inside) {
        const T = maps[town], g = doorOf(h), out = [smithFor(T.entities, h), kit(T.entities, h, 'furnace'), kit(T.entities, h, 'anvil')], has = out.filter(Boolean);
        T.entities = T.entities.filter((o) => !has.includes(o)); const mv = has.map((o) => memo(o, g)); has.forEach((o) => { delete o.walk; });
        if (inside) { const old = smithIn(inside); if (out[0] && old && old.dbKey !== out[0].dbKey) inside.entities.push(Object.assign(out[0], { x: old.x + 60, y: old.y + 40 })); else mv.forEach((r) => { const o = has.find((q) => q.id === r.id), i = inside.entities.findIndex((q) => q && q.type === o.type && (o.type !== 'npc' || q.dbKey === o.dbKey)); if (i >= 0) inside.entities[i].id = o.id; }); if (mv.length) inside.mv = mv; }
        return { out, mv };
    }
    function open(maps, town, h) {
        const key = town + '|' + h.id, back = shut.get(key); let id = back && !maps[back.id] ? back.id : null;
        if (!id) { if (Object.keys(maps).length >= MAXMAPS) return null; const used = (k) => !!maps[k] || [...shut.values()].some((q) => q.id === k); let k = 2; id = town === 'lumbridge' ? FIRST : FIRST + '_2'; while (used(id)) id = FIRST + '_' + k++; }
        if (back && back.id === id) { const ids = new Set((back.map.mv || []).map((r) => r.id)); maps[town].entities = maps[town].entities.filter((o) => !o || !ids.has(o.id)); maps[id] = back.map; shut.delete(key); return id; }
        const { out, mv } = takeIn(maps, town, h), num = id === FIRST ? 0 : +id.slice(FIRST.length + 1), base = BASE + num * 1000, D = (typeof npcDB !== 'undefined' && npcDB.smith_npc) || { name: 'Ferreiro', w: 32, h: 44 }, make = (i, o) => Object.assign({ id: base + 900 + i, active: true }, o);
        maps[id] = build({ id, name: 'Loja do Ferreiro', base, hid: h.id, mv }, town, doorOf(h), { smith: out[0] || make(0, { type: 'npc', dbKey: 'smith_npc', name: D.name, w: D.w, h: D.h, hp: 0, maxHp: 0 }), furnace: out[1] || make(1, { type: 'furnace', name: 'Fornalha' }), anvil: out[2] || make(2, { type: 'anvil', name: 'Bigorna' }) }, id === FIRST);
        return id;
    }
    function close(maps, id, keep) {
        const m = maps[id], town = townOf(m, id), T = maps[town], a = T && T.entities.find((o) => o && o.id === 'l_' + id + '_a'), b = exitOf(m, id), g = a && a.gx !== undefined ? [a.gx, a.gy] : b ? [b.destX, b.destY - 32] : [400, 400];
        if (keep) shut.set(town + '|' + m.hid, { id, map: JSON.parse(JSON.stringify(m)) }); delete maps[id]; if (!T) return;
        const here = new Set(T.entities.filter(Boolean).map((o) => o.id)); T.entities = T.entities.filter((o) => o !== a);
        (m.mv || []).forEach((r) => { const o = m.entities.find((q) => q && q.id === r.id); if (!o || here.has(o.id)) return; put(o, g[0] + r.dx, g[1] + r.dy); o.w = r.w; o.h = r.h; delete o.work; if (r.walk) o.walk = r.walk; T.entities.push(o); });
    }
    /* loja da primeira versão (só a da vila): não guardava a casa nem o lugar da rua. O lugar é o que as cidades usam (towns.js) */
    function upgrade(maps) {
        const m = maps[FIRST]; if (!m || !Array.isArray(m.entities) || m.mv) return 0; const b = exitOf(m, FIRST), T = maps[(b && b.destMap) || 'lumbridge']; m.mv = []; if (!T || !Array.isArray(T.entities)) return 1;
        const a = T.entities.find((o) => o && o.id === 'l_' + FIRST + '_a'), g = a ? [a.gx, a.gy] : b ? [b.destX, b.destY - 32] : null, h = g && T.entities.filter(isSmithy).sort((p, q) => Math.hypot(doorOf(p)[0] - g[0], doorOf(p)[1] - g[1]) - Math.hypot(doorOf(q)[0] - g[0], doorOf(q)[1] - g[1]))[0]; if (h && Math.hypot(doorOf(h)[0] - g[0], doorOf(h)[1] - g[1]) < 400) m.hid = h.id;
        [[isSmith, -135, 36, 32, 44], [(o) => o.type === 'furnace', -147, -62, 48, 72], [(o) => o.type === 'anvil', -94, -27, 46, 39]].forEach((q) => { const o = m.entities.find((e) => e && q[0](e)); if (o && !(o.id >= BASE && o.id < BASE + 1000)) m.mv.push({ id: o.id, dx: q[1], dy: q[2], w: q[3], h: q[4] }); }); return 1;
    }
    /* maps: mundo; devolve quantas lojas mudaram. Sem nada a fazer, não mexe em nada */
    function sync(maps, live) {
        let n = upgrade(maps); const homes = []; Object.keys(maps).forEach((t) => { if (outside(maps, t)) maps[t].entities.forEach((h) => { if (isSmithy(h)) homes.push([t, h]); }); });
        const of = new Map(), free = []; shopsIn(maps).forEach((id) => { const t = townOf(maps[id], id), q = homes.find((e) => e[0] === t && e[1].id === maps[id].hid && !of.has(e[1])); if (q) of.set(q[1], id); else free.push([id, t]); });
        /* cidade refeita: as casas são outras. A loja que sobrou fica com a ferraria nova do mesmo mapa */
        free.forEach(([id, t]) => { const L = homes.filter((e) => e[0] === t && e[1].style === 'smithy' && !of.has(e[1])), b = exitOf(maps[id], id), g = b ? [b.destX, b.destY] : [0, 0]; L.sort((p, q) => Math.hypot(doorOf(p[1])[0] - g[0], doorOf(p[1])[1] - g[1]) - Math.hypot(doorOf(q[1])[0] - g[0], doorOf(q[1])[1] - g[1])); if (L.length) of.set(L[0][1], id); else { close(maps, id, live); n++; } });
        homes.forEach(([t, h]) => {
            let id = of.get(h), c = 0; if (id && h.style === 'smithy') { takeIn(maps, t, h, maps[id]); c = 1; } if (!id) { id = open(maps, t, h); c = 1; } if (!id) { full = true; return; } if (join(maps, t, h, id) || c) n++;
        });
        if (n) _idx = null; return n;
    }
    let full = false, ready = false;   // ready: as cidades já estão prontas. Antes disso o editor não abre loja, senão a porta nova desviaria as ruas
    const apply = (maps) => sync(maps, false);
    /* desfaz tudo: o Ferreiro, a fornalha e a bigorna voltam para a rua, a porta e o interior saem e a casa volta a ser a ferraria aberta */
    function closeAll(maps) { let n = upgrade(maps) && 0; shopsIn(maps).forEach((id) => { const t = townOf(maps[id], id), h = maps[t] && maps[t].entities.find((o) => isSmithy(o) && o.id === maps[id].hid); close(maps, id); if (h) { h.style = 'smithy'; if (PLAIN.test(h.name || '')) h.name = 'Ferraria'; } n++; }); _idx = null; return n; }
    /* editor: chamado antes de cada gravação do mundo (index.html) */
    function edited() {
        if (!ready || window._worldHold || typeof gameMaps === 'undefined' || typeof userRole === 'undefined' || userRole !== 'admin') return 0; const was = new Set(shopsIn(gameMaps)); full = false; let n = 0; try { n = sync(gameMaps, true); } catch (e) { console.error('[loja]', e); return 0; }
        if (full) setActionText('O mundo chegou ao limite de mapas: esta ferraria ficou sem loja por dentro.', '#e74c3c'); else if (shopsIn(gameMaps).some((id) => !was.has(id))) setActionText('A loja do Ferreiro já está aberta: entre pela porta.', '#2ecc71'); return n;
    }
    /* o ferreiro que aparece na vitrine da casa (forgeart.js): o que está lá dentro. undefined = casa sem loja (prévia do editor); null = a loja está sem ninguém */
    let _idx = null, _idxOf = null, _idxAt = 0;
    function smithOf(h) {
        const G = typeof gameMaps !== 'undefined' ? gameMaps : null, now = performance.now(); if (!G || !h) return undefined;
        if (!_idx || _idxOf !== G || now - _idxAt > 1000) { _idx = new Map(); _idxOf = G; _idxAt = now; shopsIn(G).forEach((id) => { const m = G[id]; _idx.set(townOf(m, id) + '|' + m.hid, smithIn(m) || null); }); }
        return _idx.get((typeof currentMap !== 'undefined' ? currentMap : '') + '|' + h.id);
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        const snap = {}; Object.keys(gameMaps).forEach((id) => { if (isShop(id) || (outside(gameMaps, id) && gameMaps[id].entities.some(isSmithy))) snap[id] = JSON.stringify(gameMaps[id]); });
        const back = () => { Object.keys(gameMaps).forEach((id) => { if (isShop(id) && !snap[id]) delete gameMaps[id]; }); Object.keys(snap).forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); _idx = null; };
        try {
            let n = 0; try { n = apply(gameMaps); } catch (e) { back(); throw e; } if (!n) return 0;
            let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { back(); console.warn('[loja] o servidor não aceitou; nada mudou'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } return n;
        } finally { running = false; ready = true; }
    }
    const PA = window.PackAuto; if (PA && PA.run && !PA.run._loja) { const op = PA.run; PA.run = async function () {   // depois das cidades e do castelo
        window._worldHold = (window._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[loja]', e); } finally { window._worldHold--; } }
    }; PA.run._towns = PA.run._castles = PA.run._loja = true; }

    /* ============================ O FERREIRO TRABALHANDO ============================
       Morador com work: 1 martela a bigorna virado para ela; quando alguém chega perto ou abre a loja, ele para e olha para a pessoa. Só desenho: nada é salvo. */
    const BEAT = 1.15, HIT = 0.5; let sparks = [], lastHit = 0;
    const swing = (p) => (p < HIT - 0.12 ? 0.06 + p / (HIT - 0.12) * 0.28 : p < HIT ? 0.35 + (p - HIT + 0.12) / 0.12 * 0.65 : p < HIT + 0.16 ? 1 : 0);   // p = 0 a 1 de uma martelada
    function work(o, now, fx, fy) {
        const pl = typeof player !== 'undefined' && player, dist = pl ? Math.hypot(player.x - fx, player.y - fy + 10) : 1e9; if (dist < 66 || (typeof isNPCOpen !== 'undefined' && isNPCOpen && dist < 160)) return null;
        const p = (now / BEAT) % 1, k = Math.floor(now / BEAT); if (p >= HIT && lastHit !== k) { lastHit = k; if (p < HIT + 0.3) { const s = o.face0 < 0 ? -1 : 1; for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.12 + Math.random() * 0.76), v = 50 + Math.random() * 70; sparks.push({ x: fx + s * 40, y: fy - 32, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: now, l: 0.25 + Math.random() * 0.3 }); } try { if (window.Sfx && Sfx.def.anvil && dist < 520) Sfx.play('anvil', Math.max(0.12, 0.5 - dist / 1100)); } catch (e) { } } }
        return { view: 'side', face: o.face0 < 0 ? -1 : 1, atk: swing(p) };
    }
    function drawSparks(g) {
        if (!sparks.length) return; const now = performance.now() / 1000; sparks = sparks.filter((s) => now - s.t < s.l && now >= s.t);
        for (const s of sparks) { const q = now - s.t, x = s.x + s.vx * q, y = s.y + s.vy * q + 190 * q * q; g.fillStyle = q < s.l * 0.5 ? '#fff2a8' : '#ff9a3a'; g.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 2, 2); }
    }
    window.SmithShop = { VER, isShop, isSmith, smithIn, apply, sync, edited, closeAll, run, smithOf, work, swing, BEAT, HIT, drawSparks };

    /* ============================ PORTA ============================
       A folha da porta é da fachada; o portal só acende a soleira e diz o nome */
    const LOOK = (ctx, o, t) => {
        const cx = o.x + o.w / 2, b = o.y + o.h, p = 0.5 + 0.5 * Math.sin(t * 2 + o.x), g = ctx.createRadialGradient(cx, b, 2, cx, b, 34); g.addColorStop(0, 'rgba(255,206,120,' + (0.3 + 0.16 * p).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - 36, b - 22, 72, 34); CA.kit.label(ctx, o, cx, b + 13, '#ffe9b0');
    };
    if (window.Edges && Edges.LOOK) Edges.LOOK.shop = LOOK;
    window.addEventListener('load', () => { try { if (window.Sfx && Sfx.def) Sfx.def.anvil = () => { const f = 1700 + Math.random() * 160; Sfx.tone(f, 0.5, 'sine', 0.12); Sfx.tone(f * 1.51, 0.34, 'sine', 0.07); Sfx.tone(f * 2.76, 0.16, 'sine', 0.04); Sfx.noise(0.03, 'highpass', 3600, 1, 0.12); Sfx.tone(170, 0.07, 'triangle', 0.12, { to: 90 }); }; } catch (e) { } });
})();
