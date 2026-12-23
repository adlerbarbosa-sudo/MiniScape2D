/* ============================================================
   MiniScape 2D - BORDAS NATURAIS
   Os mapas de passagem eram fechados por fileiras de pedra (100 a 150 por mapa). Aqui elas saem e o limite passa a ser o próprio terreno:
   relevo pintado no chão (Biomes.ground, em biomes.js) e, soltas, algumas plantas e pedras do bioma do lugar.
   Uma vez por mapa, no login do admin e depois de tudo. Marca: m.c12 = 2 (pedras trocadas), 1 (não havia fileira, ou o mapa voltou de uma cópia).
   Só saem pedras em fila encostadas na borda; no mapa editado no Dev (m.ed) nada mais muda.
   ============================================================ */
(function (root) {
    'use strict';
    const MIN = 6;   // pedras coladas uma na outra para contar como fileira
    const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
    const pick = (L, r) => L[Math.min(L.length - 1, Math.floor(r * L.length))];
    const box = (o) => { let h = null; try { h = getHitbox(o); } catch (e) { } return h || { x: o.x, y: o.y, w: o.w || 30, h: o.h || 30 }; };
    const hit = (a, b, p) => a.x - p < b.x + b.w && a.x + a.w + p > b.x && a.y - p < b.y + b.h && a.y + a.h + p > b.y;
    /* pedras em fila: vizinhas quase no mesmo alinhamento, em grupos de MIN ou mais que encostam na borda do mapa */
    function rows(m) {
        const W = m.width || 800, H = m.height || 600, S = m.entities.filter((o) => o && o.type === 'decor' && o.kind === 'boulder'), seen = new Set(), out = [];
        const near = (a, b) => { const x = Math.abs(a.x - b.x), y = Math.abs(a.y - b.y); return (x <= 70 && y <= 14) || (x <= 14 && y <= 58); };
        const rim = (o) => o.x < 14 || o.y < 14 || o.x + o.w > W - 14 || o.y + o.h > H - 14;
        S.forEach((o) => {
            if (seen.has(o)) return; const g = [o]; seen.add(o); for (let i = 0; i < g.length; i++) S.forEach((q) => { if (!seen.has(q) && near(g[i], q)) { seen.add(q); g.push(q); } });
            if (g.length >= MIN && g.filter(rim).length >= g.length * 0.3) out.push(...g); else if (g.length >= MIN * 2 && !m.ed) out.push(...g);   // fila comprida no meio (margem do rio)
        });
        return out;
    }
    function swap(id, m) {
        const R = rows(m); if (!R.length) return 0; const W = m.width || 800, H = m.height || 600, gone = new Set(R); m.entities = m.entities.filter((o) => !gone.has(o));
        const E = m.entities, ids = new Set(E.map((o) => o && String(o.id))); let seq = 1; const nid = () => { let i; do { i = 'c12_' + id + '_' + (seq++); } while (ids.has(i)); ids.add(i); return i; };
        const DEC = root.CATALOG.DECOR, busy = E.filter((o) => o && o.type !== 'paint' && o.type !== 'ground_item'), roads = E.filter((o) => o && o.type === 'paint' && o.color !== '#27ae60');
        const gate = (x, y) => (m.edges || []).some((e) => { const hz = e.d === 'e' || e.d === 'w', s = hz ? y : x, far = e.d === 'w' ? x : e.d === 'e' ? W - x : e.d === 'n' ? y : H - y; return s > e.a - 60 && s < e.b + 60 && far < 240; });
        R.forEach((o) => {   // moitas aqui e ali, com trechos livres entre elas
            const r = (k) => h2(o.x * 0.31 + k * 13.7, o.y * 0.47 + k * 4.9), thick = Math.sin(o.x / 97 + H) + Math.sin(o.y / 71 + W) + Math.sin((o.x + o.y) / 53); if (thick < 0.2 || r(1) > 0.6) return;
            const cx = o.x + o.w / 2, by = o.y + o.h, ix = cx < 70 ? 1 : cx > W - 70 ? -1 : 0, iy = by < 70 ? 1 : by > H - 20 ? -1 : 0;
            const x = cx + ix * r(2) * 70 + (r(3) - 0.5) * 30, y = Math.min(H - 6, by + iy * r(4) * 84 + (r(5) - 0.5) * 20); if (gate(x, y)) return;
            const b = root.Biomes.nativeAt(m, x, y), k = r(6), what = k < 0.42 + b.d * 0.2 ? pick(b.tall, r(7)) : k < 0.8 ? pick(b.low, r(7)) : 'boulder'; if (what === 'bones' && r(8) > 0.35) return;
            const n = root.Biomes.become({ id: nid(), x: x - 20, y: y - 40, w: 40, h: 40 }, what); if (what === 'boulder') n.tone = b.tone; n.x = Math.max(-12, Math.min(W - n.w + 12, n.x));
            const h = box(n), solid = n.type === 'tree' || !!(DEC[n.kind] || {}).solid; if (roads.some((q) => hit(h, q, 4)) || busy.some((q) => hit(h, box(q), solid ? 26 : 4))) return;   // sempre sobra passagem entre duas peças
            E.push(n); busy.push(n);
        });
        // pedras do meio que ainda formavam alameda ao lado da estrada: parte vira mato baixo
        if (!m.ed) { const S = E.filter((o) => o && o.type === 'decor' && o.kind === 'boulder' && !/^(c12|pk|k)_/.test(o.id)); S.forEach((o) => { const cx = o.x + o.w / 2, by = o.y + o.h; if (!S.some((q) => q !== o && q.kind === 'boulder' && Math.hypot(q.x - o.x, q.y - o.y) < 150) || h2(o.x, o.y) > 0.75) return; const low = root.Biomes.nativeAt(m, cx, by).low.filter((k) => k !== 'bones' && !(DEC[k] || {}).solid); if (low.length) root.Biomes.become(o, pick(low, h2(o.y, o.x))); else E.splice(E.indexOf(o), 1); }); }
        return R.length;
    }
    const pending = (maps) => Object.keys(maps).filter((id) => { const m = maps[id]; return m && Array.isArray(m.entities) && Array.isArray(m.edges) && m.edges.length && !m.c12 && !m.isHome; });
    function apply(maps) {
        const done = []; pending(maps).forEach((id) => {
            const m = maps[id], snap = m.entities; if (!m.id) m.id = id; let n = 0;
            try { n = swap(id, m); } catch (e) { console.error('[bordas] ' + id, e); m.entities = snap; n = 0; }
            m.c12 = n ? 2 : 1; done.push({ id, n });
        }); return done;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        try {
            const ids = pending(gameMaps); if (!ids.length) return []; const snap = {}; ids.forEach((id) => { snap[id] = JSON.stringify(gameMaps[id]); });
            const done = apply(gameMaps); let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { ids.forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); console.warn('[bordas] o servidor não aceitou; os mapas ficaram como estavam'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } return done;
        } finally { running = false; }
    }
    const PA = root.PackAuto; if (PA && PA.run && !PA.run._mapedge) { const op = PA.run; PA.run = async function () {
        root._worldHold = (root._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[bordas]', e); } finally { root._worldHold--; } }
    }; Object.assign(PA.run, op, { _mapedge: true }); }
    root.MapEdge = { rows, pending, apply, run };
})(window);
