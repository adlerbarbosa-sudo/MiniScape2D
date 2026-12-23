/* ============================================================
   MiniScape 2D - NINGUÉM CHEGA PERTO DO REI
   • Em volta do Rei no trono (npc_rei com sit) há uma área em que o jogador não entra: nem a pé, nem montado, nem voando.
   • Quem se aproxima pela frente faz os guardas mais próximos correrem para barrar o caminho; depois eles voltam ao posto.
   • Falar com o Rei: um clique nele (ou no trono) abre a conversa de qualquer distância. Espaço também serve, para quem está parado na frente.
   Só na tela de cada jogador: a posição dos guardas não é salva no mundo.
   ============================================================ */
(function () {
    'use strict';
    /* área proibida, contada do meio dos pés do Rei: [x0, x1, y0, y1]. A segunda parte é estreita para deixar livre quem conversa com Kage, atrás do trono */
    const FRONT = [-158, 158, -14, 135], BEHIND = [-120, 90, -160, -14], WIDE = 26, ALERT = 60, TALK = 250, RUN = 250, BACK = 110;
    const LINES = ['Alto lá! Daqui ninguém passa.', 'Para trás! Este é o Rei.', 'Fale daqui mesmo, aventureiro.'], AIR = ['Nem voando! Para trás.', 'Desça daí! Ninguém voa até o Rei.'];
    let last = 0, prev = null, prevMap = '', team = [], said = null, sayT = -1e9, hintT = -1e9;
    const building = () => typeof isDevBuildMode !== 'undefined' && isDevBuildMode, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const here = () => (typeof gameMaps !== 'undefined' && typeof player !== 'undefined' && player && gameMaps[currentMap]) || null;
    const kingOf = (m) => (m && m.indoor && m.entities.find((o) => o && o.type === 'npc' && o.dbKey === 'npc_rei' && o.sit && o.active !== false)) || null;
    const foot = (k) => [k.x + (k.w || 30) / 2, k.y + (k.h || 50)];
    const flying = () => !!(window.Pets && Pets.flying && Pets.flying()), gap = () => (flying() ? WIDE : 0);   // a montaria voadora é larga: para um pouco antes, sem cobrir os guardas
    const inside = (f, x, y) => { const e = gap(); return [FRONT, BEHIND].some((z) => x > f[0] + z[0] - e && x < f[0] + z[1] + e && y > f[1] + z[2] && y < f[1] + z[3] + (z === FRONT ? e : 0)); };

    /* o jogador entrou na área: desliza pela beirada; se apareceu lá dentro, vai para a frente do tapete */
    function push(f) {
        const p = prev && Math.hypot(player.x - prev[0], player.y - prev[1]) < 80 && !inside(f, prev[0], prev[1]) ? prev : null;
        if (!p) { player.x = clamp(player.x, f[0] + FRONT[0], f[0] + FRONT[1]); player.y = f[1] + FRONT[3] + gap(); } else if (!inside(f, player.x, p[1])) player.y = p[1]; else if (!inside(f, p[0], player.y)) player.x = p[0]; else { player.x = p[0]; player.y = p[1]; }
        if (inside(f, player.destX, player.destY)) { player.destX = player.x; player.destY = player.y; player.pendingAutoAction = null; }
    }
    function talk(k) {
        const f = foot(k), dx = f[0] - player.x, dy = f[1] - 30 - player.y; player.pendingAutoAction = null; player.destX = player.x; player.destY = player.y; player.facing.x = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0; player.facing.y = player.facing.x ? 0 : dy > 0 ? 1 : -1; tryInteract(k);
    }

    /* ---------- guardas ---------- */
    /* na barreira, os nomes ficariam uns em cima dos outros: shy = 1 esconde nome e balão de conversa */
    const quiet = (g, on) => { if (on) g.o.shy = 1; else if (g.shy === undefined) delete g.o.shy; else g.o.shy = g.shy; };
    const home = () => { team.forEach((g) => { g.o.x = g.hx; g.o.y = g.hy; quiet(g, false); }); team = []; };
    function guards(m, f, dt) {
        const dx = player.x - f[0], dy = player.y - f[1], on = dy > FRONT[2] && dy < FRONT[3] + ALERT && Math.abs(dx) < FRONT[1] + ALERT;
        if (team.some((g) => m.entities.indexOf(g.o) < 0)) team = [];   // o mapa veio de novo do servidor
        if (on && !team.length) team = m.entities.filter((o) => o && o.type === 'npc' && o.dbKey === 'guarda_real' && !o.walk && o.active !== false).map((o) => ({ o, hx: o.x, hy: o.y, shy: o.shy, d: Math.hypot(o.x + o.w / 2 - f[0], o.y + o.h - f[1] - FRONT[3]) })).filter((g) => g.d < 330).sort((a, b) => a.d - b.d).slice(0, 4);
        if (on) team.forEach((g) => quiet(g, true));
        if (!team.length) return; const front = dy > FRONT[3] - 25, s = dx < 0 ? -1 : 1, n = team.length; let away = false;
        /* cada um vai para a vaga da sua ordem, para ninguém cruzar com ninguém */
        team.slice().sort((a, b) => (front ? a.hx - b.hx : a.hy - b.hy)).forEach((g, i) => {
            const k = i - (n - 1) / 2, o = g.o; let tx = g.hx, ty = g.hy; if (on) { tx = (front ? f[0] + clamp(dx, -100, 100) + k * 34 : f[0] + s * (FRONT[1] - 26)) - o.w / 2; ty = (front ? f[1] + FRONT[3] - 20 : f[1] + clamp(dy, 40, 95) + 14 + k * 26) - o.h; }
            const ex = tx - o.x, ey = ty - o.y, d = Math.hypot(ex, ey), v = (on ? RUN : BACK) * dt; if (d <= v) { o.x = tx; o.y = ty; } else { o.x += ex / d * v; o.y += ey / d * v; } if (o.x !== g.hx || o.y !== g.hy) away = true;
        });
        if (!on && !away) home();
    }
    function step() {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; const m = here(), k = kingOf(m);
        if (!k || building()) { if (team.length) home(); prev = null; return; } if (prevMap !== currentMap) { prevMap = currentMap; prev = null; }
        const f = foot(k); if (inside(f, player.x, player.y)) {
            push(f); if (now - sayT > 3500) { const L = flying() ? AIR : LINES; said = L[Math.floor(Math.random() * L.length)]; sayT = now; if (now - hintT > 12000) { hintT = now; setActionText('Clique no Rei para falar com ele daqui.', '#f1c40f'); } }
        }
        prev = [player.x, player.y]; guards(m, f, dt);
    }
    function balloon(g) {
        if (!said || performance.now() - sayT > 2600 || !team.length) return; const L = team.slice().sort((a, b) => Math.abs(a.o.x - player.x) - Math.abs(b.o.x - player.x))[0].o, x = L.x + L.w / 2, y = L.y - 34;
        g.save(); g.font = 'bold 12px "Palatino Linotype", Georgia, serif'; g.textAlign = 'center'; const w = g.measureText(said).width + 20; g.fillStyle = '#fff8e4'; g.strokeStyle = '#4a2c12'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 6, y + 11); g.lineTo(x, y + 20); g.lineTo(x + 6, y + 11); g.closePath(); g.fill(); g.stroke(); g.fillRect(x - w / 2, y - 12, w, 24); g.strokeRect(x - w / 2, y - 12, w, 24); g.fillRect(x - 5, y + 9, 10, 4); g.fillStyle = '#3a2010'; g.fillText(said, x, y + 4); g.restore();
    }

    /* clique no trono conta como clique no Rei */
    function aim(e) {
        if (!e || (e.button !== 0 && e.button !== undefined) || building() || document.getElementById('login-overlay').style.display !== 'none') return; const k = kingOf(here()); if (!k) return;
        const p = getCoords(e), f = foot(k); if (p && Math.abs(p.x - f[0]) < 46 && p.y > f[1] - 118 && p.y < f[1] + 16) player.pendingAutoAction = k;
    }
    window.addEventListener('load', () => {
        const ou = window.update; window.update = function () {
            try { const k = !building() && kingOf(here()); if (k && player.pendingAutoAction === k) talk(k); } catch (e) { }
            const r = ou.apply(this, arguments); try { step(); } catch (e) { if (!step._e) { step._e = 1; console.error('[castelos] guarda do rei', e); } } return r;
        };
        const om = window.onCanvasMouseDown; if (typeof om === 'function') window.onCanvasMouseDown = function (e) { const r = om.apply(this, arguments); aim(e); return r; };
        const cv = document.getElementById('gameCanvas') || (typeof canvas !== 'undefined' && canvas); if (cv) cv.addEventListener('mousedown', aim);
        const os = window.tryPickupOrInteract; if (typeof os === 'function') window.tryPickupOrInteract = function () {
            const m = here(), k = !building() && kingOf(m); if (k) { const f = foot(k), D = (o) => Math.hypot(player.x - o.x - (o.w || 30) / 2, player.y - o.y - (o.h || 30) / 2); if (Math.hypot(player.x - f[0], player.y - f[1]) < TALK && player.y > f[1] && !m.entities.some((o) => o && o.active && !team.some((g) => g.o === o) && !['paint', 'decor', 'house_wall'].includes(o.type) && D(o) < (o.type === 'ground_item' ? 35 : 60))) { talk(k); return; } }
            return os.apply(this, arguments);
        };
        /* rotas do clique contornam a área em vez de atravessar o altar */
        const op = window.pfBlockedFn; if (typeof op === 'function') window.pfBlockedFn = function () {
            const r = op.apply(this, arguments), k = kingOf(here()); if (k) { const f = foot(k); for (let y = 0; y < r.rows; y++) for (let x = 0; x < r.cols; x++) if (inside(f, (x + 0.5) * PF_CELL, (y + 0.5) * PF_CELL)) r.grid[y * r.cols + x] = 1; } return r;
        };
        /* guarda correndo não prende quem está passando: quem barra é a área */
        const oh = window.getHitbox; if (typeof oh === 'function') window.getHitbox = function (o) { return team.length && o && o.type === 'npc' && team.some((g) => g.o === o) ? null : oh.apply(this, arguments); };
        /* mundo salvo pelo admin: guardas sempre no posto */
        const ow = window.buildWorldCopy; if (typeof ow === 'function') window.buildWorldCopy = function () { const at = team.map((g) => [g.o, g.o.x, g.o.y]); const t = team; team.forEach((g) => { g.o.x = g.hx; g.o.y = g.hy; quiet(g, false); }); try { return ow.apply(this, arguments); } finally { at.forEach((a) => { a[0].x = a[1]; a[0].y = a[2]; }); t.forEach((g) => quiet(g, true)); } };
        if (window.Art && Art.fxDraw) { const of = Art.fxDraw; Art.fxDraw = function (g) { const r = of.apply(this, arguments); try { balloon(g); } catch (e) { } return r; }; }
    });
    window.KingGuard = { FRONT, BEHIND, inside, foot, kingOf, team: () => team };
})();
