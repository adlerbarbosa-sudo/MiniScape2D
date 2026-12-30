/* MiniScape 2D — efeitos de combate e de ambiente: números de dano, morte animada, poeira, lascas, faíscas e respingos. */
(function () {
    'use strict';
    const ghosts = [];
    const KIND = {
        hit: { fill: '#fff3c4', line: '#7a1f12', size: 18 }, big: { fill: '#ffd36a', line: '#8a1a0a', size: 22 }, crit: { fill: '#ff9a2a', line: '#5a0a00', size: 28 },
        miss: { fill: '#cfd6de', line: '#2a3038', size: 13 }, hurt: { fill: '#ff6a55', line: '#3a0a06', size: 19 },
        block: { fill: '#7fc3ff', line: '#0c2440', size: 14 }, dodge: { fill: '#d8f0ff', line: '#12304a', size: 14 }, heal: { fill: '#6ff09a', line: '#0c3a1c', size: 15 }, xp: { fill: '#e6c8ff', line: '#301048', size: 13 }
    };
    // cria o texto flutuante de dano (usa a lista do jogo: floatingTexts)
    function dmg(list, x, y, val, kind) {
        const k = KIND[kind] || KIND.hit; const nv = (window.Balance && typeof val === 'number') ? Balance.fmtK(val) : val;   // 12345 vira "12,3k" (legível com 3 a 4 dígitos)
        const text = kind === 'crit' ? 'CRIT! ' + nv : kind === 'big' ? nv + '!' : kind === 'miss' ? 'Errou' : kind === 'dodge' ? 'Esquivou' : kind === 'block' ? 'Bloqueou' : kind === 'heal' ? '+' + nv : String(nv);
        list.push({ x, y, text, dmg: true, kind, age: 0, life: kind === 'crit' ? 78 : 56, vx: (Math.random() - 0.5) * 0.7, k });
    }
    function drawDmg(ctx, ft) {
        const age = ft.age, k = ft.k, big = ft.kind === 'crit' || ft.kind === 'big';
        const rise = age < 16 ? age * 1.5 : 24 + (age - 16) * 0.28, pop = age < 9 ? 1 + (9 - age) * (big ? 0.1 : 0.06) : 1, a = Math.min(1, ft.life / 18);
        if (big && ft.sa !== (age | 0)) { ft.sa = age | 0; ft.sh = (Math.random() - 0.5) * 2.2; } const sh = big && age < 12 ? ft.sh : 0;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(ft.x + ft.vx * age + sh, ft.y - rise); ctx.scale(pop, pop);
        ctx.font = 'bold ' + k.size + 'px "Trebuchet MS", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4.5; ctx.strokeStyle = k.line; ctx.strokeText(ft.text, 0, 0);
        if (big) { ctx.strokeStyle = 'rgba(255,138,0,0.35)'; ctx.lineWidth = 8; ctx.strokeText(ft.text, 0, 0); }   // brilho do golpe forte (sem shadowBlur, que é lento)
        ctx.fillStyle = k.fill; ctx.fillText(ft.text, 0, 0); ctx.restore(); ft.age += Fps.k; ft.life -= Fps.k;
    }
    // morte: o bicho encolhe, escurece e some (em vez de sumir de uma vez). _dn: quadros da queda, mais longa em bicho grande; _def: a ficha dele, que pode sair da tabela na hora da morte
    function ghost(o) { try { const c = Object.assign({}, o); c.active = true; if (typeof npcDB !== 'undefined') c._def = npcDB[o.dbKey]; c._dn = (o.w || 30) >= 56 ? 72 : 26; ghosts.push({ o: c, age: 0 }); if (ghosts.length > 30) ghosts.shift(); } catch (e) {} }
    function drawGhosts(ctx, drawFn) {
        for (let i = ghosts.length - 1; i >= 0; i--) {
            const g = ghosts[i], t = g.age, N = g.o._dn || 26; g.age += Fps.k; if (t >= N) { ghosts.splice(i, 1); continue; }
            const o = g.o, cx = o.x + (o.w || 30) / 2, fy = o.y + (o.h || 30), p = t / N;
            ctx.save(); ctx.globalAlpha = 1 - p * p; ctx.translate(cx, fy); ctx.scale(1 + p * 0.25, 1 - p * 0.55); ctx.translate(-cx, -fy);
            try { drawFn(ctx, o); if (t < 4) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.6; drawFn(ctx, o); } } catch (e) { ghosts.splice(i, 1); }   // clarão do golpe final (sem ctx.filter, que tira o canvas da GPU)
            ctx.restore();
        }
    }
    window.Fx = { dmg, drawDmg, ghost, drawGhosts, KIND };

    /* ---------- partículas ligadas às ações do jogador ---------- */
    function wire() {
        let lx = null, ly = null, acc = 0, lastAnim = 0;
        setInterval(() => {
            try {
                if (typeof player === 'undefined' || !window.Art || !Art.puff) return; if (document.getElementById('login-overlay').style.display !== 'none') return;
                if (lx != null) { const mv = Math.hypot(player.x - lx, player.y - ly); if (mv < 40) acc += mv; } lx = player.x; ly = player.y;
                if (acc > (window.Stats && Stats.running ? 15 : 24)) { acc = 0; const m = gameMaps[currentMap]; const wet = window.Env && Env.rainLevel && Env.rainLevel() > 0.4; Art.puff(player.x, player.y + 8, wet ? 'rgba(120,150,190,' : 'rgba(165,145,112,', wet ? 1 : 2, wet ? 2 : 3); }
                if (player.isPerformingAction && player.actionAnim === 10 && lastAnim !== 10) {
                    const t = player.actionTarget, ty = player.actionType; if (t) {
                        const cx = t.x + (t.w || 30) / 2, cy = t.y + (t.h || 30) * 0.55;
                        if (ty === 'chop') Art.burst(cx, cy, '#b8874f', 7, 1.1);
                        else if (ty === 'mine') { Art.burst(cx, cy, '#ffe7a0', 5, 1.6); Art.burst(cx, cy, t.color || '#9aa0a8', 4, 0.9); }
                        else if (ty === 'fish') { Art.burst(cx, cy, '#a8dcff', 9, 1.3); }
                        else if (ty === 'smelt_brz' || ty === 'smelt_iron') Art.burst(cx, cy, '#ff9a3c', 6, 1.4);
                        else if (ty === 'cook') Art.puff(cx, cy - 10, 'rgba(200,200,205,', 2, 4, 0.5);
                    }
                }
                lastAnim = player.actionAnim;
            } catch (e) {}
        }, 60);
        if (typeof window.addFloatingText === 'function') { const o = window.addFloatingText; window.addFloatingText = function (x, y, t) { const r = o.apply(this, arguments); try { if (t === 'Level Up!') { Art.burst(player.x, player.y - 10, '#ffd24a', 22, 1.8); Art.burst(player.x, player.y - 10, '#fff2b0', 10, 1); } } catch (e) {} return r; }; }
    }
    window.addEventListener('load', wire);
})();
