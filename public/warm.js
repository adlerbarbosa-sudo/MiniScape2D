/* MiniScape 2D — adianta o desenho de casas, árvores, pedras, decoração e criaturas que estão por aparecer.
   O primeiro desenho de cada peça é caro (vira pixel art e fica guardado); feito só quando ela entra na tela, a câmera engasga andando.
   Aqui, a cada quadro, sobra um tempinho para preparar as peças em volta da tela, da mais perto para a mais longe. */
(function (root) {
    'use strict';
    const AHEAD = 420, MS = 3, MS_VEIL = 45;   // px do mundo em volta da tela; ms por quadro andando e com a cortina fechada (entrada no mapa)
    const DRAW = { house: 'drawBuilding', decor: 'drawDecor', tree: 'drawTree' };
    let g = null, done = new WeakSet(), px = null, list = [], at = 0, map = null, mobs = [], queue = [], tilt = null, had = new Set(), scene = 0;   // scene: ensaio da cena inteira antes de a cortina abrir (0 falta, 1 é neste quadro, 2 feito)
    const fnOf = (o) => DRAW[o.type] || (typeof o.type === 'string' && o.type.startsWith('rock') ? 'drawRock' : null);
    const bud = () => root.PX && root.PX.budget;
    const part = () => Math.max(0.2, Math.min(1, root.Fps ? Fps.k : 1));   // tela rápida: o quadro é mais curto e o tempinho também, para dar o mesmo por segundo
    function begin() { const b = bud(); if (b) { b.used = 0; b.miss = 0; b.ms = Art.veiled && Art.veiled() ? MS_VEIL : 5 * part(); } }
    function near(m, V) {
        list = []; mobs = []; const cx = V.x + V.w / 2, cy = V.y + V.h / 2;
        for (const o of m.entities || []) {
            const mob = o && (o.type === 'enemy' || o.type === 'npc'); if (!o || !o.type || o.active === false || done.has(o) || !(mob || fnOf(o))) continue; const w = o.w || 60, h = o.h || 60;
            const dx = Math.max(0, V.x - o.x - w, o.x - V.x - V.w), dy = Math.max(0, V.y - o.y - h, o.y - V.y - V.h); if (dx > AHEAD || dy > AHEAD) continue;
            (mob ? mobs : list).push([dx || dy ? 1e4 + Math.hypot(dx, dy) : Math.hypot(o.x - cx, o.y - cy), o]);
        }
        list.sort((a, b) => b[0] - a[0]); mobs.sort((a, b) => b[0] - a[0]);   // o mais perto fica no fim (pop)
    }
    /* criaturas: primeiro como cada uma está agora; os quadros da passada ficam na fila, para quando sobrar tempo. Devolve true enquanto falta alguma da tela */
    function creatures(lim) {
        while (mobs.length) {
            const [d, o] = mobs[mobs.length - 1]; if (performance.now() >= lim) return d < 1e4;
            const s = Art.creatureSprites && Art.creatureSprites(o, typeof npcDB !== 'undefined' ? npcDB[o.dbKey] : null); if (s && !had.has(s.key)) { for (let i = 0; i < s.now; i++) { try { s.list[i](); } catch (e) { } } had.add(s.key); queue.push(...s.list.slice(s.now)); }
            done.add(o); mobs.pop();
        }
        while (queue.length && performance.now() < lim) { try { queue.shift()(); } catch (e) { } }
        return false;
    }
    /* devolve true enquanto falta desenho de algo que já está na tela */
    function step(m, V, T) {
        const now = performance.now(), on = !!(root.PX && PX.on && PX.on()); const tl = !!(root.Tilt && Tilt.on()); if (px !== on || tilt !== tl) { px = on; tilt = tl; done = new WeakSet(); at = 0; }
        if (!on) return false; if (!g) { const c = document.createElement('canvas'); c.width = c.height = 1; c._lw = 1; g = c.getContext('2d'); }
        if (map !== m || now - at > 400) { if (map !== m && Art.hasDeck) Art.hasDeck(m); if (map !== m) { queue = []; had = new Set(); scene = 0; } map = m; at = now; near(m, V); }
        const b = bud(), veil = Art.veiled && Art.veiled(), ms = veil ? MS_VEIL : MS * part(), lim = now + ms;
        if (b) { b.used = 0; b.ms = ms; }
        while (list.length && performance.now() < lim) {
            const o = list[list.length - 1][1], m0 = b ? b.miss : 0; g.save(); let ok = true; try { if (!(root.NatGroup && NatGroup.prep(g, o, T))) Art[fnOf(o)](g, o, T); if (tl && root.RoundTowers) RoundTowers.draw(g, o, T); ok = !root.Rooted || Rooted.prep(o); } catch (e) { } g.restore();
            if (!ok || (b && b.miss !== m0)) break;   // acabou o tempo no meio desta peça: continua no próximo quadro
            if (tl && root.TiltWalls && !TiltWalls.warm(g, o, lim)) break;   // laterais e telhado, na câmera inclinada
            if (root.TiltFurn && !TiltFurn.prep(o, lim - performance.now())) break;   // o mesmo móvel com volume, para a câmera inclinada
            done.add(o); list.pop();
        }
        const busy = list.length > 0 && list[list.length - 1][0] < 1e4; if (busy || creatures(lim)) return true;
        if (!veil) scene = 2; if (scene === 2) return false; scene++; return scene === 1;   // tudo pronto: pinta a cena uma vez atrás da cortina, e o que só nasce na hora de pintar não engasga a chegada
    }
    const rehearse = () => scene === 1;
    root.Warm = { begin, step, rehearse };
})(window);
