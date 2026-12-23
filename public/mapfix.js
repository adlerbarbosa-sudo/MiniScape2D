/* ============================================================
   MiniScape 2D - RETOQUES DOS MAPAS
   Acertos pontuais achados na revisão de todos os mapas: pedra e árvore dentro do mar, árvore no meio da estrada, casa escondida
   atrás da igreja, rua de pedra por cima da água e faixas retas de grama na Estrada da Costa.
   Uma vez por mapa (marca m.c11), no login do admin e depois de tudo (pacotes, cidades, castelos, biomas).
   Mapa editado no Dev (m.ed) ou que voltou de uma cópia (c9x, c10x) fica como está.
   ============================================================ */
(function (root) {
    'use strict';
    const VER = 1, WOOD = '#7a5a3a', NATURE = { boulder: 1, deadtree: 1, cactus: 1, palm: 1 };
    const natural = (o) => o.type === 'tree' || (o.type === 'decor' && NATURE[o.kind] === 1);
    const base = (o) => { const h = getHitbox(o) || o; return [h.x + h.w / 2, h.y + h.h / 2]; };
    const drop = (m, f) => { const n = m.entities.length; m.entities = m.entities.filter((o) => !o || !f(o)); return n - m.entities.length; };
    const byId = (m, id) => m.entities.find((o) => o && String(o.id) === String(id));
    /* natureza sólida com o pé dentro de uma estrada de ligação (tira comprida de terra ou pedra) */
    const ROAD = { '#5c4033': 1, '#7f8c8d': 1, '#8b5a2b': 1, '#cdb57a': 1 };
    function clearRoads(m) {
        const R = m.entities.filter((o) => o && o.type === 'paint' && ROAD[(o.color || '').toLowerCase()] && Math.min(o.w, o.h) <= 150 && Math.max(o.w, o.h) > 100);
        return drop(m, (o) => { if (!natural(o)) return false; const [x, y] = base(o); return R.some((q) => x > q.x + 8 && x < q.x + q.w - 8 && y > q.y + 8 && y < q.y + q.h - 8); });
    }
    const inSea = (m) => drop(m, (o) => (natural(o) || o.kind === 'sign') && Art.isWater(m, ...base(o)));
    const FIX = {
        colinas_ventosas: clearRoads, floresta_cogumelos: clearRoads, montanha_trovao: clearRoads, floresta_murcha: clearRoads, cratera_cinzas: clearRoads,
        costa_ossos: (m) => inSea(m) + clearRoads(m),
        estrada_costa: (m) => drop(m, (o) => o.type === 'paint' && o.color === '#27ae60' && o.w >= 300 && o.h >= 300),   // a mistura do chão (biomes.js) já faz a passagem
        porto_mares(m) {   // a rua acaba no cais e segue como píer de madeira até a saída do sul
            const sea = m.entities.find((o) => o && o.type === 'paint' && o.color === '#3498db' && o.w > 2000), road = byId(m, 'pk_road_som_porto_mares_r'); if (!sea || !road) return 0;
            let n = drop(m, (o) => o.kind === 'sign' && Art.isWater(m, ...base(o))); const x = road.x;
            n += drop(m, (o) => o.type === 'paint' && o.color === '#5c4033' && o.w === 90 && o.y >= sea.y - 20 && o.x > x && o.x < x + road.w);
            m.entities.forEach((o) => { if (o && o !== road && o.type === 'paint' && o.color === '#7f8c8d' && o.x === x && o.w === road.w && o.y < sea.y && o.y + o.h > sea.y) { o.h = sea.y - o.y; n++; } });
            const end = road.y + road.h; road.y = sea.y - 10; road.h = end - road.y; road.color = WOOD; return n + 1;
        },
        porto_aurora(m) {
            const c = m.entities.find((o) => o && o.type === 'house' && o.style === 'church'); if (!c) return 0; const h = getHitbox(c);
            const hid = (o) => { if (o === c || !(o.type === 'house' || o.kind === 'crates')) return false; const q = getHitbox(o); return q && q.x < h.x + h.w - 3 && q.x + q.w > h.x + 3 && q.y < h.y + h.h - 3 && q.y + q.h > h.y + 3; };
            return drop(m, hid);
        },
        aldeia_yara(m) { const o = byId(m, 2130211); if (!o || o.kind !== 'netrack' || o.x !== 590) return 0; o.x = 548; return 1; },
        bosque_morto(m) { const o = byId(m, 'c7_l3_corvalia_bosque_w_0'); if (!o || o.color !== '#5c4033') return 0; o.color = '#4a3e34'; return 1; },
        mina(m) { const o = byId(m, 'pk_road_sol_mina_colinas_r'); if (!o || o.x !== 1500) return 0; o.x -= 150; o.w += 150; return 1; }   // a estrada do leste não chegava no pátio
    };
    const pending = (maps) => Object.keys(FIX).filter((id) => maps[id] && Array.isArray(maps[id].entities) && !(maps[id].c11 >= VER));
    function apply(maps) {
        const done = [];
        pending(maps).forEach((id) => {
            const m = maps[id], snap = JSON.stringify(m.entities); let n = 0;
            if (!m.ed && !m.c9x && !m.c10x) try { n = FIX[id](m); } catch (e) { console.error('[retoques] ' + id, e); m.entities = JSON.parse(snap); }
            m.c11 = VER; done.push({ id, n });
        });
        return done;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        try {
            const ids = pending(gameMaps); if (!ids.length) return []; const snap = {}; ids.forEach((id) => { snap[id] = JSON.stringify(gameMaps[id]); });
            const done = apply(gameMaps); let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { ids.forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); console.warn('[retoques] o servidor não aceitou; os mapas ficaram como estavam'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } return done;
        } finally { running = false; }
    }
    const PA = root.PackAuto; if (PA && PA.run && !PA.run._mapfix) { const op = PA.run; PA.run = async function () {
        root._worldHold = (root._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[retoques]', e); } finally { root._worldHold--; } }
    }; Object.assign(PA.run, op, { _mapfix: true }); }
    root.MapFix = { VER, pending, apply, run };
})(window);
