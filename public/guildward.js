/* ============================================================
   MiniScape 2D - BAIRRO DAS GUILDAS
   Um condomínio murado ao lado da Vila Real com cinco castelos de guilda, praça, parque e a Casa dos Aventureiros.
   • Cada castelo já nasce com a Entrada da Base (house_door com gb): o Admin só escolhe a guilda. Sem guilda, o estandarte é cinza e a plaquinha diz "Castelo livre" (o.vago).
   • Só o admin cria, uma vez só: a Vila Real guarda m.gw = VER. Depois o mapa é do editor; apagado no Dev, não volta.
   • Na Vila Real só se abre uma passagem no muro oeste, no fim de uma rua que já existe. O que o Dev pôs não sai do lugar: se atrapalhar, vale outra rua,
     e sem rua livre entra um portal. Nada mais na cidade muda.
   • Sem monstros: é lugar de encontro.
   ============================================================ */
(function (root) {
    'use strict';
    const M2 = root.Maps2, TW = root.Towns, C = root.CATALOG; if (!M2 || !TW || !TW.Town || !C || !C.BUILDINGS.guildhall) return;
    const VER = 1, ID = 'bairro_guildas', CITY = 'vila_real', LINK = 'l_vila_guildas', NAME = 'Bairro das Guildas', W = 3160, H = 1760, AV = 670, SOUTH = 1440, HALF = 48, STONE = 'stone', DIRT = 'dirt';

    /* ============================ MORADORES ============================ */
    const NPCS = {}; [['bg_porteiro', 'Porteiro Anselmo', 'guard', '#2b4c9b', '#e0ac7a', 'Bem-vindo ao Bairro das Guildas! Os castelos ficam ao longo da avenida, e a praça é logo ali na frente.'],
        ['bg_arauto', 'Arauto das Guildas', 'guide', '#7a2a3a', '#c68642', 'Cada castelo tem o estandarte da guilda que mora nele. O de estandarte cinza ainda está livre: o líder pode pedir a base.'],
        ['bg_jardineira', 'Jardineira Lourdes', 'farmer', '#4f8a4a', '#8d5524', 'As cerejeiras são o meu orgulho. Só não amarre o seu dragão nelas, por favor.'],
        ['bg_recruta', 'Recruta Davi', 'guard', '#8a5a2c', '#f1c27d', 'Estou treinando para entrar numa guilda grande. Dizem que a entrevista é com espada!']
    ].forEach((f) => { NPCS[f[0]] = { name: f[1], group: 'npc', species: f[2], behavior: 'npc', w: 30, h: f[2] === 'guard' ? 46 : 44, hp: 0, maxHit: 0, xp: 0, c1: f[3], c2: f[4], lootStr: '', dialog: f[5], shopStr: '', desc: 'Morador do Bairro das Guildas.', biome: 'Cidades' }; });
    function mergeFolk() { if (typeof npcDB === 'undefined') return; Object.keys(NPCS).forEach((k) => { if (!npcDB[k] || !npcDB[k].species) npcDB[k] = Object.assign({}, NPCS[k]); }); }

    /* ============================ O MAPA ============================ */
    // [meio do lote, chão da fachada, borda da rua, cor do telhado, jardim]
    const LOTS = [[1860, 470, 615, 0, 'fonte'], [1140, 470, 615, 1, 'treino'], [2580, 470, 615, 3, 'cristal'], [1140, 1250, 1395, 2, 'mesa'], [2580, 1250, 1395, 4, 'herois']];
    function build(color, hall) {
        const edge = { id: LINK, d: 'e', a: AV - HALF, b: AV + HALF, to: CITY, td: 'w', ta: 0, tb: 0 }, m = { id: ID, name: NAME, width: W, height: H, color: color || '#5b8b3d', edges: [edge] }, warn = [], T = TW.Town(60, ID, m, [], warn), b = T.b, D = T.d, X = (c, k) => [c - k, c + k], sz = M2.dsz;
        const mid = (kind, x, base, o) => D(kind, x - sz(kind)[0] / 2, base, o), tree = (x, base, tk, v) => { const e = b.tree(x - 38, base - 96, v || 0, { force: true }); if (e && tk) e.tk = tk; return e; }, cherry = (x, base) => tree(x, base, 'cherry');
        T.pathKind = STONE;
        /* ---- ruas, praça e parque ---- */
        T.street(430, AV, W, AV, 110); T.street(700, SOUTH, 2978, SOUTH, 90); T.street(745, AV, 745, SOUTH, 80); T.plaza(1530, AV, 660, SOUTH - AV); T.street(2950, AV, 2950, SOUTH, 56, DIRT);
        T.water(370, 1080, 215, 190); T.street(120, 830, 745, 830, 56, DIRT); T.street(120, 1330, 745, 1330, 56, DIRT); T.street(120, 830, 120, 1330, 56, DIRT); T.street(430, 1330, 430, 1560, 56, DIRT);
        /* ---- muro com torres, porteiro e placa na entrada ---- */
        b.E.push(...TW.cityWall(T)); b.occAdd({ x: 0, y: 0, w: W, h: 60, t: 'res' }); b.occAdd({ x: 0, y: H - 60, w: W, h: 60, t: 'res' });
        [606, 1002].forEach((y) => { T.house('g', W - 174, y, { v: 0, pots: false, name: 'Torre do Bairro' }); });
        Object.assign(D('sign', W - 226, 606), { id: 'gw_placa', name: NAME }); T.npc('bg_porteiro', W - 215, 640); T.npc('guard_npc', W - 110, 748, 'Vigia do Bairro');
        /* ---- os cinco castelos ---- */
        LOTS.forEach((L, i) => {
            const [cx, base, road, v, theme] = L, top = base - 400, front = road - 10, s = M2.bsz('guildhall'), e = b.house('guildhall', cx - s[0] / 2, base - s[1], { force: true }); if (v) e.v = v; e.name = 'Castelo da Guilda ' + (i + 1);
            b.E.push({ id: b.nid(), type: 'house_door', gb: 1, gk: '', guild: '', owner: '', vago: 'Castelo livre', name: 'Base de guilda', x: cx - 30, y: base - 66, w: 60, h: 60, active: true });
            b.paint(STONE, cx - 50, base - 6, 100, road - base + 12, true); b.paint(STONE, cx - 165, base - 4, 330, 56, true);
            // muros do lote dos lados, cerca viva na frente e o portão com dois mastros
            b.wallLine(cx - 330, top, cx - 330, front - 4); b.wallLine(cx + 330, top, cx + 330, front - 4);
            for (let k = 0; k < 3; k++) X(cx, 118 + k * 82 + 40).forEach((x) => mid('hedge', x, front)); X(cx, 82).forEach((x, k) => mid('flagpole', x, front + 2, { v: 1 + (i + k) % 3 }));
            // cantos com árvores, para o castelo não ficar solto no gramado
            X(cx, 275).forEach((x, k) => { tree(x, base - 210, null, 0); tree(x + (k ? 12 : -12), base - 108, null, 2); cherry(x, base - 6); });
            const by = base + 86;
            if (theme === 'fonte') X(cx, 180).forEach((x) => { T.fountain(x, by + 2, 104); }); else if (theme === 'cristal') X(cx, 130).forEach((x, k) => { mid('crystal', x, by); mid('brazier', x + (k ? 66 : -66), by - 4); });
            else if (theme === 'treino') { X(cx, 200).forEach((x, k) => { mid('straw_dummy', x, by + 4); mid('straw_dummy', x + (k ? -62 : 62), by - 2); }); X(cx, 268).forEach((x) => mid('weapon_rack', x, by + 2)); } else if (theme === 'herois') X(cx, 140).forEach((x, k) => { mid('statue', x, by); mid('planter', x + (k ? 60 : -60), by); mid('statue', x + (k ? 120 : -120), by); });
            else { X(cx, 190).forEach((x, k) => { mid('tavtable', x, by - 4); mid('barrel', x + (k ? 62 : -62), by); mid('planter', x + (k ? -56 : 56), by); }); }
            if (theme !== 'treino') X(cx, 262).forEach((x) => mid('flowerbed', x, by + 2)); X(cx, 74).forEach((x) => mid('lamp', x, base + 60)); b.reserve(cx - 340, top - 30, 680, road - top + 30);
        });
        /* atrás dos castelos de baixo: uma fileira de cerejeiras fecha o fundo do lote e acompanha a avenida */
        LOTS.slice(3).forEach((L) => { for (let x = L[0] - 290; x <= L[0] + 290; x += 116) cherry(x, 826); });
        /* ---- praça ---- */
        const px = 1860; T.fountain(px, 1150, 210); X(px, 170).forEach((x) => { mid('statue', x, 1130); mid('bench', x, 1016); }); X(px, 60).forEach((x) => mid('bench', x, 1244));
        T.stall(5, 1550, 945, ['mor_nina', null]); T.stall(3, 2016, 945, ['mor_queijo', null]); T.stall(1, 1550, 1262, ['mor_tamara', null]); T.stall(4, 2016, 1262, ['mor_rede', null]);
        T.bunting(1545, 1410, 221, 1); T.bunting(1954, 1410, 221, 2); X(px, 118).forEach((x) => mid('banner', x, 790, { v: 1 })); D('noticeboard', px + 150, 806); X(px, 310).forEach((x) => { mid('lamp', x, 790); mid('planter', x, 1080); }); T.npc('bg_arauto', px - 40, 900);
        /* ---- Casa dos Aventureiros, no fim da avenida (só se o mundo ainda não tem uma) ---- */
        if (hall) {
            const s = M2.bsz('advhall'), hx = 264, hb = 540, e = b.house('advhall', hx, hb - s[1], { force: true }); b.E.push({ id: b.nid(), type: 'house_door', adv: 1, owner: '', name: 'Casa dos Aventureiros', x: Math.round(e.x + e.w * 64 / 190 - 22), y: e.y + e.h - 40, w: 44, h: 44, active: true });
            b.paint(STONE, 230, hb - 4, 410, AV - hb + 58, true); D('tavtable', 470, 620); D('tavtable', 556, 610); D('barrel', 616, 560); mid('lamp', 330, 590); mid('lamp', 452, 590); T.npc('bg_recruta', 540, 660);
        } else { b.paint(STONE, 230, 480, 410, AV - 480 + 58, true); mid('dragon_statue', 430, 560, { onPath: true }); X(430, 130).forEach((x) => mid('bench', x, 580)); X(430, 180).forEach((x) => mid('planter', x, 520)); T.npc('bg_recruta', 540, 660); }
        b.reserve(200, 280, 460, 360); X(430, 262).forEach((x) => { cherry(x, 470); tree(x, 590); }); 
        /* ---- parque do lago ---- */
        [[270, 1060], [500, 1130], [330, 1190]].forEach((p) => mid('lily', p[0], p[1])); D('boat', 330, 1120, { noocc: true }); [[178, 960], [560, 990], [540, 1210], [190, 1200]].forEach((p) => mid('reeds', p[0], p[1]));
        [[260, 800], [480, 800]].forEach((p) => mid('bench', p[0], p[1])); [[250, 1388], [600, 1388]].forEach((p) => mid('bench', p[0], p[1])); [[660, 900], [660, 1010], [660, 1120], [660, 1230]].forEach((p) => cherry(p[0], p[1])); T.npc('bg_jardineira', 640, 1300);
        /* ---- acampamento de quem procura guilda ---- */
        T.house('T', 230, 1640, { v: 0, pots: false, name: 'Barraca de Viajante' }); T.house('T', 500, 1650, { v: 1, pots: false, name: 'Barraca de Viajante' }); mid('campfire', 430, 1630); X(430, 62).forEach((x) => mid('stump', x, 1660)); D('crates', 170, 1650); D('woodpile', 610, 1664); T.npc('mor_viajante', 390, 1600);
        /* ---- quem passeia ---- */
        T.npc('mor_vigia', 1000, AV + 20, null, [[2860, AV + 20], [1000, AV + 20], [480, AV + 20]]); T.npc('mor_clara', 2850, SOUTH, null, [[1700, SOUTH], [760, SOUTH], [745, AV + 40], [760, SOUTH], [1700, SOUTH]]); T.npc('mor_tonho', 150, 830, null, [[720, 830], [745, 1330], [120, 1330], [120, 830]]);
        T.npc('mor_corvo', 1735, 740, null, [[1735, 1420], [2300, SOUTH], [2880, SOUTH], [1735, 1420]]);
        /* ---- iluminação, canteiros e mato ---- */
        T.lamps(290); for (let x = 860; x < 2900; x += 96) if (Math.abs(x - px) > 380) b.decor(['flowerbed', 'hedge', 'planter'][Math.round(x / 96) % 3], x, 1500, { pad: 5 });
        T.verge(['bench', 'flowerbed', 'planter', 'flowers'], 210); T.green(40, () => (b.rnd() < 0.6 ? 0 : 2), { f: 80, b: 22, more: [['mushrooms', 5], ['stump', 2]] });
        b.E.forEach((o) => { delete o._g; }); if (warn.length) console.warn('[bairro]', warn.join(' | '));
        return Object.assign(m, { gridX: null, gridY: null, spawn: { x: W - 140, y: AV }, c7: { spots1: true }, c9: 2, c10: { v: 1, e: { [LINK]: 1 } }, c12: 1, gw: VER, entities: b.E });
    }

    /* ============================ A PASSAGEM NA VILA REAL ============================ */
    const ROAD = { '#7f8c8d': 1, '#5c4033': 1 }, own = (o) => TW.generated(CITY, o), box = (o) => { try { return getHitbox(o); } catch (e) { return null; } }, hit = (a, q) => a.x < q[0] + q[2] && a.x + a.w > q[0] && a.y < q[1] + q[3] && a.y + a.h > q[1];
    const wallAt = (o, r) => o.type === 'decor' && o.kind === 'wall_v' && o.x < 30 && own(o) && hit(o, r);
    const free = (c, r, skip) => !c.entities.some((o) => { if (!o || o.type === 'paint' || o.active === false || (skip && skip(o))) return false; if (o.type === 'decor' && !(C.DECOR[o.kind] || {}).solid) return false; const h = o.type === 'npc' ? (o.walk ? null : o) : box(o); return !!h && hit(h, r); });
    /* ruas que já chegam perto do muro oeste, da mais ao sul para a mais ao norte (a do sul não fica na frente da estrada que vem do oeste) */
    function gateY(c) {
        const ys = c.entities.filter((o) => o && o.type === 'paint' && ROAD[o.color] && o.x <= 260 && o.w >= 280 && o.h >= 60 && o.h <= 130).map((o) => Math.round(o.y + o.h / 2)).sort((p, q) => q - p);
        return ys.find((y) => { const r = [0, y - 52, 170, 104]; return y > 200 && y < (c.height || 600) - 120 && !(c.edges || []).some((e) => e.d === 'w' && y > e.a - 200 && y < e.b + 200) && free(c, r, (o) => wallAt(o, r)); });
    }
    const add = (c, o) => { c.entities.push(Object.assign({ active: true }, o)); };
    function decor(c, id, kind, x, base, more) { const s = M2.dsz(kind), r = [x - 4, base - s[1] * 0.5, s[0] + 8, s[1] * 0.5 + 4]; if (x < 32 || !free(c, r) || c.entities.some((o) => o && o.type === 'house' && hit(o, [x, base - s[1], s[0], s[1]]))) return false; add(c, Object.assign({ id: 'gw_' + id, type: 'decor', kind, name: C.DECOR[kind].name, x: Math.round(x), y: Math.round(base - s[1]), w: s[0], h: s[1] }, more)); return true; }
    function connect(maps) {
        const c = maps[CITY], m = maps[ID], y = gateY(c), e = m.edges.find((q) => q.id === LINK); if (!Array.isArray(c.edges)) c.edges = [];
        if (y !== undefined && e) {
            const r = [0, y - 60, 170, 120], gone = c.entities.filter((o) => o && wallAt(o, r)), s = M2.dsz('wall_v'); c.entities = c.entities.filter((o) => !gone.includes(o));
            if (gone.length) [[y - 60 - s[1], 'a'], [y + 60, 'b']].forEach((q) => add(c, Object.assign({}, gone[0], { id: 'gw_muro_' + q[1], x: 0, y: q[0], w: s[0], h: s[1] })));   // o muro termina certinho dos dois lados da passagem
            add(c, { id: 'gw_rua', type: 'paint', name: 'Chão', color: '#7f8c8d', x: 0, y: y - 42, w: 160, h: 84 }); c.edges.push({ id: LINK, d: 'w', a: y - HALF, b: y + HALF, to: ID, td: 'e', ta: AV - HALF, tb: AV + HALF }); e.ta = y - HALF; e.tb = y + HALF;
            [[y - 62, 'a'], [y + 122, 'b']].forEach((q) => decor(c, 'mastro_' + q[1], 'flagpole', 34, q[0], { v: 1 }) || decor(c, 'luz_' + q[1], 'lamp', 34, q[0])); [y + 112, y - 52].some((q) => [120, 160, 200, 250, 290].some((x) => decor(c, 'placa', 'sign', x, q, { name: '← ' + NAME })));
            const at = c.spawn || { x: 250, y: 700 }; [-58, 116].some((k) => [...Array(24).keys()].some((d) => decor(c, 'guia', 'sign', at.x - 60 + d * 16, at.y + k, { name: NAME + (y > c.height * 0.8 ? ': siga a última rua do sul até o muro oeste' : ': a passagem fica no muro oeste, mais ao sul') })));   // quem chega do oeste lê a placa logo na entrada
            c.c10 = Object.assign({ v: 1 }, c.c10, { e: Object.assign({}, c.c10 && c.c10.e, { [LINK]: 1 }) });   // a mata da cidade não é refeita por causa da passagem nova
        } else {   // nenhuma rua livre até o muro: um portal perto do ponto de chegada da cidade, e outro para voltar
            const at = c.spawn || { x: c.width / 2, y: c.height / 2 }; let p = null; for (let k = 90; k < 900 && !p; k += 30) for (let a = 0; a < 16 && !p; a++) { const x = Math.round(at.x + Math.cos(a / 16 * 6.283) * k), q = Math.round(at.y + Math.sin(a / 16 * 6.283) * k); if (x > 80 && q > 80 && x < c.width - 80 && q < c.height - 160 && free(c, [x - 40, q - 40, 80, 150])) p = [x, q]; }
            if (!p) return false; m.edges = m.edges.filter((q) => q.id !== LINK); add(c, { id: 'gw_portal', type: 'portal', name: NAME, x: p[0] - 32, y: p[1] - 32, w: 64, h: 64, destMap: ID, destX: W - 260, destY: AV }); add(m, { id: 'gw_volta', type: 'portal', name: 'Vila Real', x: W - 110, y: AV - 32, w: 64, h: 64, destMap: CITY, destX: p[0], destY: p[1] + 80 });
        }
        return true;
    }
    /* lugar no mapa-múndi: a casa vazia a sudoeste da Vila Real, ou a vazia mais perto dela */
    function cell(maps) {
        const P = (root.Hub && Hub.WM_POS) || {}, used = new Set(Object.values(P).map((p) => p.join())); Object.keys(maps).forEach((k) => { const q = maps[k]; if (q && Number.isInteger(q.gridX) && Number.isInteger(q.gridY)) used.add(q.gridX + ',' + q.gridY); });
        const [x, y] = P[CITY] || [3, 1]; for (const d of [[-1, 1], [1, 1], [-1, -1], [1, -1], [-2, 1], [2, 1], [0, 2], [0, -2]]) if (!used.has((x + d[0]) + ',' + (y + d[1]))) return [x + d[0], y + d[1]]; return [null, null];
    }
    const hasHall = (maps) => Object.keys(maps).some((k) => ((maps[k] && maps[k].entities) || []).some((o) => o && o.type === 'house_door' && o.adv && o.active !== false));
    const pending = (maps) => { const c = maps[CITY]; return !!(c && Array.isArray(c.entities) && !(c.gw >= VER)); };
    function apply(maps) {
        if (!pending(maps)) return 0; const c = maps[CITY]; mergeFolk();
        if (!maps[ID]) { const m = maps[ID] = build(c.color, !!maps.aventureiros && !hasHall(maps)); [m.gridX, m.gridY] = cell(maps); }
        const m = maps[ID]; if (!(c.edges || []).some((e) => e.to === ID) && !c.entities.some((o) => o && o.id === 'gw_portal')) {
            if (!(m.edges || []).some((e) => e.id === LINK)) (m.edges || (m.edges = [])).push({ id: LINK, d: 'e', a: AV - HALF, b: AV + HALF, to: CITY, td: 'w', ta: 0, tb: 0 }); m.entities = m.entities.filter((o) => !o || o.id !== 'gw_volta'); if (!connect(maps)) return 0;   // cidade que voltou de uma cópia: só a passagem é refeita
        }
        c.gw = VER; return 1;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined' || !pending(gameMaps)) return 0; running = true;
        const snap = [CITY, ID].map((k) => [k, gameMaps[k] && JSON.stringify(gameMaps[k])]), back = () => snap.forEach((q) => { if (q[1]) gameMaps[q[0]] = JSON.parse(q[1]); else delete gameMaps[q[0]]; });
        try {
            let n = 0; try { n = apply(gameMaps); } catch (e) { back(); throw e; } if (!n) { back(); return 0; } let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { back(); console.warn('[bairro] o servidor não aceitou; nada mudou'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } try { setActionText(NAME + ' pronto, ao lado da Vila Real', '#2ecc71'); } catch (e) { } return n;
        } finally { running = false; }
    }
    /* por último: a passagem depende de como a cidade ficou, e a Casa dos Aventureiros só entra se o interior dela já existe */
    const PA = root.PackAuto; if (PA && PA.run && !PA.run._ward) { const op = PA.run; PA.run = async function () {
        root._worldHold = (root._worldHold || 0) + 1; try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[bairro]', e); } finally { root._worldHold--; } }
    }; Object.assign(PA.run, op, { _ward: true }); }
    /* placas do bairro: o texto aparece para quem chega perto */
    let signs = [], seen = null, at0 = 0;
    function read(g) {
        const m = typeof gameMaps !== 'undefined' && gameMaps[currentMap]; if (!m || (currentMap !== ID && currentMap !== CITY)) return; const now = performance.now(); if (m !== seen || now - at0 > 2000) { seen = m; at0 = now; signs = m.entities.filter((o) => o && o.kind === 'sign' && /^gw_/.test(o.id) && o.active !== false); }
        for (const o of signs) { const cx = o.x + o.w / 2; if (Math.hypot(player.x - cx, player.y - o.y - o.h) > 150) continue; g.save(); g.font = 'bold 12px "Palatino Linotype", Georgia, serif'; g.textAlign = 'center'; const w = g.measureText(o.name).width + 20, x = Math.max(4, Math.min((m.width || 800) - w - 4, cx - w / 2)), y = o.y - 28; g.fillStyle = 'rgba(28,17,8,0.92)'; g.fillRect(x, y, w, 22); g.strokeStyle = '#c9a24a'; g.lineWidth = 1.5; g.strokeRect(x + 1.5, y + 1.5, w - 3, 19); g.fillStyle = '#ffd98a'; g.fillText(o.name, x + w / 2, y + 15); g.restore(); }
    }
    if (root.Art && Art.fxDraw) { const of = Art.fxDraw; Art.fxDraw = function (g) { const r = of.apply(this, arguments); try { read(g); } catch (e) { } return r; }; }
    root.addEventListener('load', () => { try { mergeFolk(); } catch (e) { } });
    root.GuildWard = { VER, ID, CITY, LINK, NPCS, build, apply, pending, gateY, run };
})(window);
