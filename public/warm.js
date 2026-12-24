/* MiniScape 2D — adianta o desenho de casas, árvores, pedras e decoração que estão por aparecer.
   O primeiro desenho de cada peça é caro (vira pixel art e fica guardado); feito só quando ela entra na tela, a câmera engasga andando.
   Aqui, a cada quadro, sobra um tempinho para preparar as peças em volta da tela, da mais perto para a mais longe. */
(function (root) {
    'use strict';
    const AHEAD = 420, MS = 3, MS_VEIL = 45;   // px do mundo em volta da tela; ms por quadro andando e com a cortina fechada (entrada no mapa)
    const DRAW = { house: 'drawBuilding', decor: 'drawDecor', tree: 'drawTree' };
    let g = null, done = new WeakSet(), px = null, list = [], at = 0, map = null;
    const fnOf = (o) => DRAW[o.type] || (typeof o.type === 'string' && o.type.startsWith('rock') ? 'drawRock' : null);
    const bud = () => root.PX && root.PX.budget;
    function begin() { const b = bud(); if (b) { b.used = 0; b.miss = 0; b.ms = Art.veiled && Art.veiled() ? MS_VEIL : 5; } }
    function near(m, V) {
        list = []; const cx = V.x + V.w / 2, cy = V.y + V.h / 2;
        for (const o of m.entities || []) {
            if (!o || !o.type || o.active === false || done.has(o) || !fnOf(o)) continue; const w = o.w || 60, h = o.h || 60;
            const dx = Math.max(0, V.x - o.x - w, o.x - V.x - V.w), dy = Math.max(0, V.y - o.y - h, o.y - V.y - V.h); if (dx > AHEAD || dy > AHEAD) continue;
            list.push([dx || dy ? 1e4 + Math.hypot(dx, dy) : Math.hypot(o.x - cx, o.y - cy), o]);
        }
        list.sort((a, b) => b[0] - a[0]);   // o mais perto fica no fim (pop)
    }
    /* devolve true enquanto falta desenho de algo que já está na tela */
    function step(m, V, T) {
        const now = performance.now(), on = !!(root.PX && PX.on && PX.on()); if (px !== on) { px = on; done = new WeakSet(); at = 0; }
        if (!on) return false; if (!g) { const c = document.createElement('canvas'); c.width = c.height = 1; c._lw = 1; g = c.getContext('2d'); }
        if (map !== m || now - at > 400) { if (map !== m && Art.hasDeck) Art.hasDeck(m); map = m; at = now; near(m, V); }
        const b = bud(), veil = Art.veiled && Art.veiled(), lim = now + (veil ? MS_VEIL : MS);
        if (b) { b.used = 0; b.ms = veil ? MS_VEIL : MS; }
        while (list.length && performance.now() < lim) {
            const o = list[list.length - 1][1], m0 = b ? b.miss : 0; g.save(); try { Art[fnOf(o)](g, o, T); } catch (e) { } g.restore();
            if (b && b.miss !== m0) break;   // acabou o tempo no meio desta peça: continua no próximo quadro
            if (root.TiltFurn && !TiltFurn.prep(o, lim - performance.now())) break;   // o mesmo móvel com volume, para a câmera inclinada
            done.add(o); list.pop();
        }
        return list.length > 0 && list[list.length - 1][0] < 1e4;
    }
    root.Warm = { begin, step };
})(window);
