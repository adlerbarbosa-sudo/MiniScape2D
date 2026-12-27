/* MiniScape 2D — navegação da missão em destaque no menu (missoes.js).
   Mostra no minimapa onde está o alvo (NPC para entregar/conversar ou monstros a derrotar). Se o alvo estiver em outro mapa,
   acha o caminho mais curto pelos portais e passagens de borda e aponta a saída certa; o menu diz em qual mapa é. */
(function () {
    'use strict';
    const G = () => (typeof gameMaps !== 'undefined' ? gameMaps : null);
    const curMap = () => (typeof currentMap !== 'undefined' ? currentMap : '');
    const cache = new Map();

    function exitsOf(k) {   // saídas do mapa k: [{to, x, y}]
        const maps = G(), m = maps && maps[k]; if (!m) return [];
        const W = m.width || 800, H = m.height || 600, out = [];
        (m.entities || []).forEach((o) => { if (o && o.destMap && o.active !== false) out.push({ to: o.gout && player.gat && maps[player.gat.m] ? player.gat.m : o.destMap, x: o.x + (o.w || 40) / 2, y: o.y + (o.h || 40) / 2 }); });
        (Array.isArray(m.edges) ? m.edges : []).forEach((e) => {
            if (!e || !e.to) return; const c = ((e.a || 0) + (e.b || 0)) / 2;
            out.push({ to: e.to, x: e.d === 'w' ? 0 : e.d === 'e' ? W : c, y: e.d === 'n' ? 0 : e.d === 's' ? H : c });
        });
        return out;
    }
    function mapsWith(hit) {
        const maps = G(), out = new Set(); if (!maps) return out;
        for (const k of Object.keys(maps)) { if (/^casa/.test(k)) continue; const m = maps[k]; if (m && (m.entities || []).some((o) => o && hit(o, k))) out.add(k); }
        return out;
    }
    function route(from, goals) {   // BFS: próximo mapa e a saída para ele
        if (goals.has(from)) return { here: true };
        const prev = new Map([[from, null]]), queue = [from];
        while (queue.length) {
            const k = queue.shift();
            for (const ex of exitsOf(k)) {
                if (prev.has(ex.to) || !G()[ex.to]) continue; prev.set(ex.to, { k, ex }); if (!goals.has(ex.to)) { queue.push(ex.to); continue; }
                let step = ex.to; while (prev.get(step) && prev.get(step).k !== from) step = prev.get(step).k;
                const first = prev.get(step); return { here: false, next: step, exit: first.ex, goal: ex.to };
            }
        }
        return null;
    }
    /* onde está o alvo da missão m (missoes.js): { here } ou { next, exit, goal }, sempre com hit. Sem m: a que o menu destaca, menos árvore, rocha e estação, que estão por toda parte */
    function info(m, t) {
        if (typeof player === 'undefined' || !player || !window.Missoes) return null; if (!m) { m = Missoes.focus(); t = Missoes.target(m); if (t && t.what) return null; } if (!t || !t.hit) return null;
        const k = t.sig + '|' + curMap() + '|' + (typeof currentMapVersion !== 'undefined' ? currentMapVersion : 0); if (cache.has(k)) return cache.get(k);
        const goals = mapsWith(t.hit), r = goals.size ? route(curMap(), goals) : null, v = r ? Object.assign({ hit: t.hit }, r) : null; if (cache.size > 60) cache.clear(); cache.set(k, v); return v;
    }
    const guiding = () => !!(window.Guia && Guia.on());   // guia até um mapa ligado (guia.js): a seta e o "siga para" da missão esperam ele acabar, para não haver dois caminhos na tela

    /* minimapa: anel dourado piscando nos alvos deste mapa, ou seta na borda apontando para a saída do caminho */
    function drawMini(g, sx, sy) {
        const r = info(); if (!r || (!r.here && guiding())) return;
        const big = window.Mobile && Mobile.on() ? 1.8 : 1;   // no celular a marca é maior
        const t = performance.now() / 1000, a = (big > 1 ? 0.75 : 0.55) + (big > 1 ? 0.25 : 0.45) * Math.sin(t * 5);
        g.save(); g.globalAlpha = a; g.strokeStyle = '#ffd54a'; g.fillStyle = '#ffd54a'; g.lineWidth = 1.5;
        if (r.here) {
            const m = G()[curMap()]; let n = 0;
            (m.entities || []).forEach((o) => { if (n > 12 || !o || o.active === false || !r.hit(o, curMap())) return; n++; g.beginPath(); g.arc((o.x + (o.w || 30) / 2) * sx, (o.y + (o.h || 30) / 2) * sy, 3.2 * big, 0, Math.PI * 2); g.stroke(); });
        } else {
            const x = Math.max(4 * big, Math.min(g.canvas.width - 4 * big, r.exit.x * sx)), y = Math.max(4 * big, Math.min(g.canvas.height - 4 * big, r.exit.y * sy));
            const px = player.x * sx, py = player.y * sy, ang = Math.atan2(y - py, x - px);
            g.translate(x, y); g.rotate(ang); g.scale(big, big); g.beginPath(); g.moveTo(4, 0); g.lineTo(-4, -3.5); g.lineTo(-2, 0); g.lineTo(-4, 3.5); g.closePath(); g.fill();
        }
        g.restore();
    }
    window.QuestNav = { info, guiding, drawMini, _route: route };
})();
