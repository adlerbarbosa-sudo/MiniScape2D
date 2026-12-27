/* ============================================================
   MiniScape 2D - LOJA DO FERREIRO
   A ferraria da vila vira uma loja de entrar: por fora fica só a casa; lá dentro o Ferreiro trabalha na bigorna, com as armaduras expostas.
   • Nada é criado em dobro: a casa é a mesma (só muda o estilo) e o Ferreiro, a fornalha e a bigorna que ficavam na rua são levados para dentro, com o mesmo id.
     Conversa, loja e missões não mudam, porque vão pela chave dele (smith_npc).
   • O interior é um mapa interno (campo inner, ver innerworlds.js): não aparece no mapa-múndi.
   • Só o Admin aplica (run, depois das cidades e do castelo no login); o servidor guarda e os jogadores recebem. Feito uma vez por versão da cidade: depois é do editor.
   • Para outra cidade ganhar a loja, acrescente uma linha em SHOPS.
   ============================================================ */
(function () {
    'use strict';
    const C = window.CATALOG, CA = window.CastleArt; if (!C || !CA || !C.DECOR.great_forge) return;
    const VER = 1, W = 900, B = 640, H = B + 110, CX = 450, SPAWN = B - 146, DOOR = [54, 62];   // B = parede do sul; embaixo dela sobra um pedaço escuro, para a barra de vida não tampar a saída. DOOR = área de clique da porta, na medida do mundo
    /* cidade -> interior */
    const SHOPS = { lumbridge: { id: 'loja_ferreiro', name: 'Loja do Ferreiro', key: 'smith_npc', base: 2650000 } };
    const doorOf = (h) => [Math.round(h.x + 105 * (h.w || 242) / 138), Math.round(h.y + h.h)], mid = (o) => o.x + (o.w || 30) / 2;

    /* ============================ O INTERIOR ============================
       Oeste: oficina (forja, bigorna, fole). Leste: salão com armaduras e armas. Sul: porta da rua. */
    function build(S, town, land, moved) {
        const E = [], ground = []; let n = 0; const nid = () => S.base + n++;
        const floor = (kind, x, y, w, h) => { const color = Object.keys(CA.FLOORS).find((c) => CA.FLOORS[c].v === 'paint_' + kind); ground.push({ id: nid(), type: 'paint', name: 'Chão', color, x, y, w, h, active: true }); };
        const put = (kind, x, y, w, h, v) => { const o = { id: nid(), type: 'decor', kind, name: C.DECOR[kind].name, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), active: true }; if (v) o.v = v; E.push(o); return o; };
        /* peça pela base: cx = meio, b = linha onde encosta no chão */
        const d = (kind, cx, b, v, k) => { const s = C.DECOR[kind]; k = k || 1; return put(kind, cx - s.w * k / 2, b - s.h * k, s.w * k, s.h * k, v); }, say = (e, name, info) => { e.name = name; e.info = info; return e; };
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
        return { id: S.id, name: S.name, width: W, height: H, color: '#0f0b0a', gridX: null, gridY: null, env: 'home', indoor: 1, inner: 'Lojas', music: 'forge', f1: VER, spawn: { x: CX, y: SPAWN }, entities: ground.concat(E) };
    }

    /* ============================ A PORTA NA RUA ============================ */
    const near = (L, h, f) => L.filter((o) => o && o.active !== false && f(o)).sort((a, b) => Math.hypot(mid(a) - h.x - h.w / 2, a.y - h.y - h.h) - Math.hypot(mid(b) - h.x - h.w / 2, b.y - h.y - h.h))[0];
    /* a loja mudou de lugar (editor): a porta e o ponto de saída vão junto */
    function follow(maps) {
        let n = 0; Object.keys(SHOPS).forEach((t) => {
            const S = SHOPS[t], m = maps[t], p = m && Array.isArray(m.entities) && m.entities.find((o) => o && o.id === 'l_' + S.id + '_a'); if (!p) return; const h = near(m.entities, { x: p.gx - 184, y: p.gy - 189, w: 242, h: 189 }, (o) => o.type === 'house' && o.style === 'smithy_shop'); if (!h) return;
            const g = doorOf(h), dx = g[0] - p.gx, dy = g[1] - p.gy; if (!isFinite(dx) || !isFinite(dy) || (!dx && !dy)) return; p.x += dx; p.y += dy; p.gx = g[0]; p.gy = g[1]; const q = maps[S.id] && (maps[S.id].entities || []).find((o) => o && o.id === 'l_' + S.id + '_b'); if (q) { q.destX += dx; q.destY += dy; } n++;
        }); return n;
    }
    /* maps: mundo; devolve quantas mudanças fez. m.f1c = versão da cidade em que a loja foi aberta: cidade refeita volta com a ferraria antiga, e a loja é aberta de novo */
    function apply(maps) {
        let n = follow(maps); Object.keys(SHOPS).forEach((t) => {
            const S = SHOPS[t], m = maps[t]; if (!m || !Array.isArray(m.entities) || (m.f1 >= VER && m.f1c === (m.c9 || 0))) return;
            const L = m.entities, npc0 = L.find((o) => o && o.type === 'npc' && o.dbKey === S.key), h = near(L, npc0 ? { x: npc0.x, y: npc0.y - 60, w: 30, h: 100 } : { x: 0, y: 0, w: 0, h: 0 }, (o) => o.type === 'house' && (o.style === 'smithy' || o.style === 'smithy_shop')); if (!h) return;
            const g = doorOf(h), land = [g[0], g[1] + 32], kit = (type) => near(L, h, (o) => o.type === type && mid(o) > h.x - 20 && mid(o) < h.x + h.w + 20 && o.y + (o.h || 40) > h.y + h.h - 30 && o.y + (o.h || 40) < h.y + h.h + 60);
            const out = [npc0, kit('furnace'), kit('anvil')], inside = maps[S.id], D = (typeof npcDB !== 'undefined' && npcDB[S.key]) || { name: 'Ferreiro', w: 32, h: 44 }, make = (i, o) => Object.assign({ id: S.base + 900 + i, active: true }, o);
            m.entities = L.filter((o) => !o || !out.includes(o));
            if (!inside) maps[S.id] = build(S, t, land, { smith: out[0] || make(0, { type: 'npc', dbKey: S.key, name: D.name, w: D.w, h: D.h }), furnace: out[1] || make(1, { type: 'furnace', name: 'Fornalha' }), anvil: out[2] || make(2, { type: 'anvil', name: 'Bigorna' }) });
            else { const q = inside.entities.find((o) => o && o.id === 'l_' + S.id + '_b'); if (q) { q.destX = land[0]; q.destY = land[1]; } }
            h.style = 'smithy_shop'; h.name = S.name; if (!m.entities.some((o) => o && o.id === 'l_' + S.id + '_a')) m.entities.push({ id: 'l_' + S.id + '_a', type: 'portal', look: 'shop', name: S.name, x: g[0] - DOOR[0] / 2, y: g[1] + 4 - DOOR[1], w: DOOR[0], h: DOOR[1], active: true, destMap: S.id, destX: CX, destY: SPAWN, gx: g[0], gy: g[1] });
            m.f1 = VER; m.f1c = m.c9 || 0; n++;
        }); return n;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        const ids = []; Object.keys(SHOPS).forEach((t) => ids.push(t, SHOPS[t].id)); const snap = {}; ids.forEach((id) => { snap[id] = gameMaps[id] && JSON.stringify(gameMaps[id]); });
        const back = () => ids.forEach((id) => { if (snap[id]) gameMaps[id] = JSON.parse(snap[id]); else delete gameMaps[id]; });
        try {
            let n = 0; try { n = apply(gameMaps); } catch (e) { back(); throw e; } if (!n) return 0;
            let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { back(); console.warn('[loja] o servidor não aceitou; nada mudou'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } return n;
        } finally { running = false; }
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
    window.SmithShop = { VER, SHOPS, apply, run, follow, work, swing, BEAT, HIT, drawSparks };

    /* ============================ PORTA ============================
       A folha da porta é da fachada; o portal só acende a soleira e diz o nome */
    const LOOK = (ctx, o, t) => {
        const cx = o.x + o.w / 2, b = o.y + o.h, p = 0.5 + 0.5 * Math.sin(t * 2 + o.x), g = ctx.createRadialGradient(cx, b, 2, cx, b, 34); g.addColorStop(0, 'rgba(255,206,120,' + (0.3 + 0.16 * p).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - 36, b - 22, 72, 34); CA.kit.label(ctx, o, cx, b + 13, '#ffe9b0');
    };
    if (window.Edges && Edges.LOOK) Edges.LOOK.shop = LOOK;
    window.addEventListener('load', () => { try { if (window.Sfx && Sfx.def) Sfx.def.anvil = () => { const f = 1700 + Math.random() * 160; Sfx.tone(f, 0.5, 'sine', 0.12); Sfx.tone(f * 1.51, 0.34, 'sine', 0.07); Sfx.tone(f * 2.76, 0.16, 'sine', 0.04); Sfx.noise(0.03, 'highpass', 3600, 1, 0.12); Sfx.tone(170, 0.07, 'triangle', 0.12, { to: 90 }); }; } catch (e) { } });
})();
