/* MiniScape 2D — magias e flechas dos OUTROS jogadores (só visual). O servidor repassa eventos curtos { k, c, x, y, tx, ty, t }; aqui viram orbes/flechas que voam até o alvo. Opção em Menu > Gráficos para desligar em PCs fracos. */
(function () {
    'use strict';
    let on = true; try { if (localStorage.getItem('ms_remote_fx') === '0') on = false; } catch (e) { }
    const out = [], live = [], seen = Object.create(null), known = Object.create(null); let lastMap = null;
    function drawArrow(ctx, x, y, a) { if (window.SpellCast) SpellCast.arrow(ctx, x, y, a || 0, '#e8d8b8'); }   // mesmo desenho para a flecha própria e a dos outros jogadores
    function drawOrb(ctx, p, a, q) { if (!window.SpellCast) return; q = q || p; const el = p.el || (p.el = SpellArt.elOf(p.c || p.color || '#1abc9c')); SpellArt.glow(ctx, el, q.x, q.y, 24, 0.5); SpellArt.proj(ctx, el, q.x, q.y, a, performance.now() / 1000, 1.1); }
    const seen0 = (p) => (p.dg ? Draco.fly(p, p.tx, p.ty) : p);   // na forma de dragão o tiro nasce na boca (draconic.js); null = ainda não saiu
    const RemoteFx = {
        /* projéteis do PRÓPRIO jogador (index.html): flecha e orbe com o mesmo visual que os outros jogadores veem */
        drawLocal(ctx, p) {
            const q = seen0(p); if (!q) return; const a = p.dg ? q.a : Math.atan2((p.ty || p.y) - p.y, (p.tx || p.x) - p.x); if (p.type === 'ranged') { drawArrow(ctx, q.x, q.y, a); return; }
            if (p._trf !== p.x + ',' + p.y) { p._trf = p.x + ',' + p.y; if (window.SpellCast) SpellCast.trail(p.el || SpellArt.elOf(p.color || '#1abc9c'), q.x, q.y, 6); }
            drawOrb(ctx, p, a, q);
        },
        get on() { return on; },
        set(v) { on = !!v; try { localStorage.setItem('ms_remote_fx', on ? '1' : '0'); } catch (e) { } if (!on) live.length = 0; },
        /* chamado quando o jogador lança: vai no próximo sync */
        out(k, c, x, y, tx, ty, r, n) { if (out.length < 24) { const o = { k, c: /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#1abc9c', x: Math.round(x), y: Math.round(y), tx: Math.round(tx), ty: Math.round(ty) }; if (r) o.r = Math.round(r); if (n) o.n = n; out.push(o); } },
        take() { return out.splice(0, 14); },
        onSync(players) {
            try {
                const map = typeof currentMap !== 'undefined' ? currentMap : null; if (map !== lastMap) { lastMap = map; live.length = 0; for (const u in known) delete known[u]; }
                if (!players) return;
                for (const u of Object.keys(players)) {
                    const fx = players[u] && players[u].fx; if (!Array.isArray(fx)) continue;
                    const first = !known[u]; known[u] = 1; const s = seen[u] || (seen[u] = Object.create(null));
                    for (const f of fx) {
                        const id = f.t + '|' + f.k + (f.n || '') + '|' + f.tx + '|' + f.ty + '|' + f.x; if (s[id]) continue; s[id] = 1;
                        if (first || !on || live.length >= 40) continue;   // na 1ª vez só marca como visto (evita repetir o que já passou)
                        if (f.k === 'xp') { try { if (Math.hypot(f.x - player.x, f.y - player.y) < 700 && f.r > 0) addFloatingText(f.x, f.y - 6, '+' + (window.fmtNum ? fmtNum(f.r) : f.r) + ' XP', '#f1c40f'); } catch (e) { } continue; }
                        if (f.k === 'sp') { try { if (window.SpellFx && Math.hypot(f.x - player.x, f.y - player.y) < 900) SpellFx.play(f.n, { x: f.x, y: f.y, tx: f.tx, ty: f.ty, r: f.r, c: f.c, remote: true, by: u }); } catch (e) { } continue; }   // magia inteira num evento só
                        if (!/^(magic|ranged|ring|flash|slash|arrow|cone|bolt|beam|dmg|burst)$/.test(f.k)) continue;
                        if (f.k === 'dmg') { try { const ty = { '#dd3333': 'hit', '#ffe27a': 'crit', '#ff8a00': 'big', '#aaaaaa': 'miss' }[f.c] || 'hit'; if (Math.hypot(f.tx - player.x, f.ty - player.y) < 700) { Fx.dmg(floatingTexts, f.tx, f.ty, f.r || 0, ty); if (f.r > 0 && window.Art && Art.burst) Art.burst(f.tx, f.ty + 14, ty === 'hit' ? '#d33' : '#ffe27a', ty === 'hit' ? 5 : 10, ty === 'hit' ? 1 : 1.6); } } catch (e) { } continue; }
                        if (f.k === 'burst') { try { if (Math.hypot(f.tx - player.x, f.ty - player.y) < 700 && window.Art && Art.burst) Art.burst(f.tx, f.ty, f.c, Math.min(14, Math.max(4, f.r || 8)), 1.2); } catch (e) { } continue; }
                        try { if (window.Sfx && Math.hypot(f.x - player.x, f.y - player.y) < 500) Sfx.play(f.k === 'magic' ? 'magic' : 'bow', 0.4); } catch (e) { }
                        if (f.k === 'magic' || f.k === 'ranged') live.push({ k: f.k, c: f.c, x: f.x, y: f.y, tx: f.tx, ty: f.ty, sp: f.k === 'ranged' ? 8 : 6, age: 0, dg: f.r === 1 && window.Draco ? Draco.launch(u, f.tx, f.ty) : null });   // r = 1: saiu da boca de um dragão
                        else { if (window.SpellFx && Math.hypot(f.x - player.x, f.y - player.y) < 900) SpellFx.play('p_' + f.k, { x: f.x, y: f.y, tx: f.tx, ty: f.ty, r: f.r || 40, c: f.c, remote: true, by: u }); }
                    }
                    const ks = Object.keys(s); if (ks.length > 40) for (const k of ks.slice(0, ks.length - 20)) delete s[k];
                }
                for (const u of Object.keys(seen)) if (!players[u]) { delete seen[u]; delete known[u]; }
            } catch (e) { }
        },
        _liveCount() { return live.length; }, live: () => live,
        step() {
            for (let i = live.length - 1; i >= 0; i--) {
                const p = live[i];
                const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
                if (d <= p.sp + 1 || ++p.age > 150) { try { if (p.k === 'magic') SpellFx.play('hit', { x: p.tx, y: p.ty, r: 30, c: p.c, remote: true }); else if (Quality.level > 0) Art.burst(p.tx, p.ty, p.c, 4, 1); } catch (e) { } live.splice(i, 1); continue; }
                p.a = Math.atan2(dy, dx); p.x += dx / d * p.sp; p.y += dy / d * p.sp;
                if (p.k === 'magic' && window.SpellCast) { const q = seen0(p); if (q) SpellCast.trail(SpellArt.elOf(p.c), q.x, q.y, 6); }
            }
        },
        draw(ctx) {
            if (on && typeof otherPlayers !== 'undefined' && typeof Quality !== 'undefined' && Quality.level > 0) {
                const f = (performance.now() / 16) | 0;
                for (const u in otherPlayers) {
                    const o = otherPlayers[u]; if (!o || !o.au || o.map !== netMap()) continue; const x = o.displayX !== undefined ? o.displayX : o.x, y = o.displayY !== undefined ? o.displayY : o.y;
                    ctx.save(); ctx.globalCompositeOperation = 'lighter';
                    if (o.au.f) { ctx.globalAlpha = 0.28 + 0.12 * Math.sin(f / 6); ctx.strokeStyle = o.au.f; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 4, 17 + Math.sin(f / 8) * 2, 8, 0, 0, 6.3); ctx.stroke(); const g = ctx.createLinearGradient(0, y + 4, 0, y - 30); g.addColorStop(0, o.au.f); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = 0.14; ctx.fillStyle = g; ctx.fillRect(x - 15, y - 30, 30, 34); }
                    if (o.au.b) { ctx.globalAlpha = 0.22 + 0.1 * Math.sin(f / 7); ctx.fillStyle = o.au.b; ctx.beginPath(); ctx.ellipse(x, y - 14, 20, 28, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 0.6; ctx.strokeStyle = o.au.b; ctx.lineWidth = 1.5; ctx.stroke(); }
                    ctx.restore();
                }
            }
            for (const p of live) { const q = seen0(p); if (!q) continue; const a = p.dg ? q.a : p.a || 0; if (p.k === 'ranged') drawArrow(ctx, q.x, q.y, a); else drawOrb(ctx, p, a, q); }
        }
    };
    window.RemoteFx = RemoteFx;
    function panel() {
        const host = document.getElementById('qual-panel'); if (!host || document.getElementById('rfx-row')) return;
        const l = document.createElement('label'); l.id = 'rfx-row'; l.className = 'aud-row'; l.style.marginTop = '6px';
        l.innerHTML = `<span>Magias de outros jogadores</span><input type="checkbox" id="rfx-chk" ${on ? 'checked' : ''}>`; host.appendChild(l);
        const n = document.createElement('div'); n.style.cssText = 'font-size:.7rem;opacity:.7'; n.textContent = 'Desmarque em computadores fracos para não desenhar magias e flechas dos outros.'; host.appendChild(n);
        document.getElementById('rfx-chk').addEventListener('change', (e) => RemoteFx.set(e.target.checked));
    }
    setInterval(panel, 1500);
})();
