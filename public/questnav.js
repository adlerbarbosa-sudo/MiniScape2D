/* MiniScape 2D — navegação da missão ativa (a primeira do painel de missões).
   Mostra no minimapa onde está o alvo (NPC para entregar/conversar ou monstros a derrotar). Se o alvo estiver em outro mapa,
   acha o caminho mais curto pelos portais e passagens de borda e aponta a saída certa; o painel diz para qual mapa ir. */
(function () {
    'use strict';
    const G = () => (typeof gameMaps !== 'undefined' ? gameMaps : null);
    const curMap = () => (typeof currentMap !== 'undefined' ? currentMap : '');
    let cache = { k: '', v: null };

    function targetKeys(q) {
        if (!q || !q.obj) return null;
        const Q = window.Quests; const isReady = Q && Q.ready && Q.ready(q);
        if (q.obj.type === 'talk') return [q.obj.npc];
        if (isReady) return [q.giver];
        if (q.obj.type === 'kill') return [q.obj.mob];
        return null;   // 'have' ainda coletando: o item pode vir de vários lugares
    }
    function exitsOf(k) {   // saídas do mapa k: [{to, x, y}]
        const maps = G(), m = maps && maps[k]; if (!m) return [];
        const W = m.width || 800, H = m.height || 600, out = [];
        (m.entities || []).forEach((o) => { if (o && o.destMap && o.active !== false) out.push({ to: o.destMap, x: o.x + (o.w || 40) / 2, y: o.y + (o.h || 40) / 2 }); });
        (Array.isArray(m.edges) ? m.edges : []).forEach((e) => {
            if (!e || !e.to) return; const c = ((e.a || 0) + (e.b || 0)) / 2;
            out.push({ to: e.to, x: e.d === 'w' ? 0 : e.d === 'e' ? W : c, y: e.d === 'n' ? 0 : e.d === 's' ? H : c });
        });
        return out;
    }
    function mapsWith(keys) {
        const maps = G(), out = new Set(); if (!maps) return out;
        for (const k of Object.keys(maps)) { if (/^casa/.test(k)) continue; const m = maps[k]; if (m && (m.entities || []).some((o) => o && keys.includes(o.dbKey))) out.add(k); }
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
    function info() {
        const Q = window.Quests; if (!Q || !Q.summary || typeof player === 'undefined') return null;
        const s = Q.summary(); if (!s.length) return null;
        const q = (Q.QUESTS || []).find((x) => x.id === s[0].id); const keys = targetKeys(q); if (!keys) return null;
        const k = s[0].id + '|' + curMap() + '|' + (Q.ready(q) ? 1 : 0) + '|' + (typeof currentMapVersion !== 'undefined' ? currentMapVersion : 0);
        if (cache.k === k) return cache.v;
        const goals = mapsWith(keys); const r = goals.size ? route(curMap(), goals) : null;
        cache = { k, v: r ? Object.assign({ keys }, r) : null }; return cache.v;
    }
    const guiding = () => !!(window.Guia && Guia.on());   // guia até um mapa ligado (guia.js): a seta e o "siga para" da missão esperam ele acabar, para não haver dois caminhos na tela
    const mapName = (k) => { const m = G() && G()[k]; return (m && m.name) || k; };

    /* minimapa: anel dourado piscando nos alvos deste mapa, ou seta na borda apontando para a saída do caminho */
    function drawMini(g, sx, sy) {
        const r = info(); if (!r || (!r.here && guiding())) return;
        const big = window.Mobile && Mobile.on() ? 1.8 : 1;   // no celular a marca é maior
        const t = performance.now() / 1000, a = (big > 1 ? 0.75 : 0.55) + (big > 1 ? 0.25 : 0.45) * Math.sin(t * 5);
        g.save(); g.globalAlpha = a; g.strokeStyle = '#ffd54a'; g.fillStyle = '#ffd54a'; g.lineWidth = 1.5;
        if (r.here) {
            const m = G()[curMap()]; let n = 0;
            (m.entities || []).forEach((o) => { if (n > 12 || !o || !r.keys.includes(o.dbKey) || o.active === false) return; n++; g.beginPath(); g.arc((o.x + (o.w || 30) / 2) * sx, (o.y + (o.h || 30) / 2) * sy, 3.2 * big, 0, Math.PI * 2); g.stroke(); });
        } else {
            const x = Math.max(4 * big, Math.min(g.canvas.width - 4 * big, r.exit.x * sx)), y = Math.max(4 * big, Math.min(g.canvas.height - 4 * big, r.exit.y * sy));
            const px = player.x * sx, py = player.y * sy, ang = Math.atan2(y - py, x - px);
            g.translate(x, y); g.rotate(ang); g.scale(big, big); g.beginPath(); g.moveTo(4, 0); g.lineTo(-4, -3.5); g.lineTo(-2, 0); g.lineTo(-4, 3.5); g.closePath(); g.fill();
        }
        g.restore();
    }
    /* texto curto para o painel de missões */
    function hint() {
        const r = info(); if (!r || guiding()) return '';
        if (r.here) return '';
        return 'Caminho: siga para ' + mapName(r.next) + (r.goal !== r.next ? ' (destino: ' + mapName(r.goal) + ')' : '');
    }
    window.QuestNav = { info, guiding, drawMini, hint, _route: route };
})();
