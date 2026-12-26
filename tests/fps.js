'use strict';
/* Teste do ritmo do desenho (public/fps.js, index.html, env.js, fx.js, pets.js, spellfx.js). Uso: node tests/fps.js   (precisa do playwright, como o smoke.js)
   Com um relógio de mentira, o jogo roda em telas de 30, 60, 144 e 240 Hz: andar, bater, coletar, chuva, números de dano, mortes e magias duram o mesmo tempo em todas;
   flechas e pet deslizam junto com a câmera; o limite de quadros é respeitado sem mudar a velocidade; e Menu > Gráficos mostra as taxas e a dica dos 60.
   BASE=1 só imprime os números (serve para comparar com uma versão antiga). SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS, BASE = process.env.BASE; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) failed++; };
const near = (l, tol) => l.every((v) => Math.abs(v - l[1]) <= Math.abs(l[1]) * tol);
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-fps-')), port = 4900 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/Draw Error|\[tilt\]|SpellFx/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.vila_real; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.waitForTimeout(2500);

        if (!BASE) {   // o painel, no relógio de verdade
            await page.evaluate(() => { switchMap('vila_real', gameMaps.vila_real.width >> 1, gameMaps.vila_real.height >> 1); openTab('cfg'); }); await page.waitForFunction(() => /^\d+ por segundo$/.test((document.getElementById('fps-nav') || {}).textContent), null, { timeout: 15000 }); await page.waitForTimeout(1500);
            const P = await page.evaluate(() => ({ nav: document.getElementById('fps-nav').textContent, jogo: document.getElementById('fps-jogo').textContent, tip: document.getElementById('fps-tip').offsetParent !== null, txt: document.getElementById('fps-tip').firstChild.textContent, cap: document.getElementById('cap-sel').value, b: Fps.browser(), wide: document.getElementById('fps-box').scrollWidth <= document.getElementById('fps-box').clientWidth + 1 }));
            ok(P.b > 20 && P.b <= 62 && P.tip && P.txt.includes('só ' + P.b), 'navegador em 60: Gráficos mostra a taxa e a dica', P); ok(P.cap === '0', 'sem limite é o padrão'); ok(P.wide, 'nada passa da largura do painel');
            if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.evaluate(() => { document.getElementById('fps-tip').open = true; document.getElementById('qual-panel').scrollIntoView(); }); await page.waitForTimeout(400); await page.locator('#qual-panel').screenshot({ path: path.join(SHOTS, 'graficos-60.png') }); }
            const quick = await page.evaluate(async () => { const el = document.getElementById('cap-sel'); el.value = '30'; el.dispatchEvent(new Event('change')); await new Promise((r) => setTimeout(r, 2600)); const o = { cap: Fps.cap(), g: Fps.game(), ls: localStorage.getItem('ms_fps_cap') }; el.value = '0'; el.dispatchEvent(new Event('change')); return o; });
            ok(quick.cap === 30 && quick.g <= 32 && quick.ls === '30', 'limite de 30 no seletor vale na hora e fica guardado', quick);
        }

        await page.evaluate(() => {   // relógio de mentira: todo requestAnimationFrame da página passa por pump()
            clearInterval(window._syncTimer); window._syncTimer = 1; isOfflineMode = true; const q0 = []; let q = q0, clock = performance.now(); const lone = []; window.requestAnimationFrame = (f) => { q.push(f); return q.length; }; performance.now = () => clock; window._pump = (hz, sec, each) => { const n = Math.round(hz * sec); for (let i = 0; i < n; i++) { clock += 1000 / hz; const l = q; q = []; for (const f of l) f(clock); if (each) each(i, clock); } }; window._clock = () => clock;
        });
        await page.waitForTimeout(300);   // o último quadro do relógio de verdade entra na fila de mentira
        const run = (hz, cap) => page.evaluate(([hz, cap]) => {
            const m = gameMaps.vila_real, o = {}, keepE = m.entities; if (window.Fps) Fps.cap(cap || 0); switchMap('vila_real', m.width >> 1, m.height >> 1); m.entities = []; Env.setDebugFrac(0.5); Env.forceWeather('clear'); player.pet = null; floatingTexts.length = 0; projectiles.length = 0; _pump(hz, 1.5);
            let mm = 0, dr = 0; const dm = drawMinimap, d0 = draw; drawMinimap = function () { mm++; return dm.apply(this, arguments); }; draw = function () { dr++; return d0.apply(this, arguments); };
            /* andar, esperar o próximo golpe e coletar */
            const x0 = player.x, tgt = { type: 'enemy', active: true, x: 0, y: 0, w: 30, h: 30 }; player.destX = player.x + 2000; player.destY = player.y; player.attackCooldown = 1000; player.isPerformingAction = false; _pump(hz, 2); o.andou = Math.round(player.x - x0); o.golpe = 1000 - player.attackCooldown; o.mini = mm / 2; o.quadros = Math.round(dr / 2); player.destX = player.x;
            player.isPerformingAction = true; player.actionTarget = tgt; player.actionType = 'x'; player.actionDelay = player.actionTimer = 5000; _pump(hz, 1); o.coleta = 5000 - player.actionTimer; player.isPerformingAction = false; player.actionTarget = null;
            /* números de dano, texto e morte: quanto tempo ficam na tela */
            const life = (add, has) => { add(); const t = _clock(); let end = 0; _pump(hz, 2.4, (i, c) => { if (!end && !has()) end = c - t; }); return Math.round(end); };
            let ft = null; const mine = () => floatingTexts.includes(ft); o.dano = life(() => { Fx.dmg(floatingTexts, player.x, player.y, 12, 'hit'); ft = floatingTexts[floatingTexts.length - 1]; }, mine); o.texto = life(() => floatingTexts.push(ft = { x: player.x, y: player.y, text: 'oi', color: '#fff', life: 60 }), mine);
            const dg = Fx.drawGhosts; let seen = 0; Fx.drawGhosts = function (c, f) { seen = 0; return dg.call(this, c, () => { seen++; }); }; o.morte = life(() => { Fx.ghost({ type: 'enemy', x: player.x, y: player.y, w: 30, h: 30 }); seen = 1; }, () => seen); Fx.drawGhosts = dg;
            /* barra de vida: o rastro claro desce no mesmo tempo */
            const e = { id: 'zz1', type: 'enemy', dbKey: Object.keys(npcDB).find((k) => npcDB[k].species), name: 'x', x: player.x + 60, y: player.y, w: 30, h: 30, hp: 50, maxHp: 100, _tr: 100, active: true, attackCooldown: 0 }; m.entities = [e]; let bar = 0; { const t = _clock(); e._tr = 100; _pump(hz, 1.5, (i, c) => { e.hp = 50; if (!bar && e._tr <= 50.5) bar = c - t; }); } o.rastro = Math.round(bar); m.entities = [];
            /* clima: quanto cai por segundo */
            const fall = (w, fn) => { Env.forceWeather(w); _pump(hz, 0.2); const ed = Env.draw, own = ctx[fn]; let on = false, y = null, prev = null, sum = 0, t = 0; Env.draw = function () { on = true; y = null; try { return ed.apply(this, arguments); } finally { on = false; } }; ctx[fn] = function (a, b) { if (on && y === null) y = b; return own.apply(ctx, arguments); };
                let last = _clock(); _pump(hz, 1.2, (i, c) => { if (y !== null) { if (prev !== null && y > prev) { sum += y - prev; t += c - last; } if (y !== prev) { prev = y; last = c; } } }); Env.draw = ed; delete ctx[fn]; return Math.round(sum / t * 1000); };
            o.chuva = fall('rain', 'moveTo'); o.neve = fall('snow', 'arc'); Env.forceWeather('clear'); _pump(hz, 0.2);
            /* magias que soltam faíscas por chamada */
            let n = 0; SpellFx.F.over(1000, () => { n++; }, null, 1); _pump(hz, 1.2); o.faiscas = n;
            /* flecha e pet: em tela rápida, posição nova em todo quadro */
            const L = [], dl = RemoteFx.drawLocal; RemoteFx.drawLocal = function (c, p) { L.push(p.x); return dl.apply(this, arguments); }; projectiles.push({ x: player.x - 260, y: player.y - 90, tx: player.x + 900, ty: player.y - 90, speed: 6, type: 'ranged', dmg: 0 }); const Fo = { x: player.x, y: player.y + 40 }, fol = Pets._P && Pets._P.fol, hadPet = fol && fol.me; _pump(hz, 0.6); RemoteFx.drawLocal = dl; projectiles.length = 0;
            let rep = 0, big = 0; for (let i = 2; i < L.length; i++) { const d = L[i] - L[i - 1]; if (Math.abs(d) < 0.01) rep++; big = Math.max(big, d); } o.flecha = [L.length, rep, Math.round(big * 10) / 10];
            drawMinimap = dm; draw = d0; m.entities = keepE; if (window.Fps) { o.nav = Fps.browser(); o.jogo = Fps.game(); } return o;
        }, [hz, cap]);
        const R = {}; for (const hz of [30, 60, 144, 240]) { R[hz] = await run(hz); console.log(hz + ' Hz', JSON.stringify(R[hz])); }
        if (!BASE) {
            console.log('\n== o mesmo tempo em qualquer tela'); const col = (k) => [30, 60, 144, 240].map((h) => R[h][k]);
            for (const [k, n, tol] of [['andou', 'distância andada', 0.03], ['golpe', 'espera entre golpes', 0.02], ['coleta', 'tempo de coleta e pesca', 0.03], ['dano', 'número de dano na tela (ms)', 0.06], ['texto', 'texto flutuante (ms)', 0.06], ['morte', 'bicho sumindo (ms)', 0.15], ['rastro', 'rastro da barra de vida (ms)', 0.08], ['chuva', 'queda da chuva por segundo', 0.05], ['neve', 'queda da neve por segundo', 0.1]]) ok(near(col(k), tol), n, col(k));
            ok(col('mini').every((v) => v >= 15 && v <= 21), 'minimapa: cerca de 20 vezes por segundo', col('mini')); ok(col('faiscas').slice(1).every((v) => v >= 58 && v <= 62), 'faíscas das magias por segundo', col('faiscas'));
            ok(R[144].flecha[1] === 0 && R[240].flecha[1] === 0 && R[240].flecha[2] < 2.2, 'flecha anda em todo quadro, sem pulinhos', [R[144].flecha, R[240].flecha]);
            ok(R[144].quadros === 144 && R[240].quadros === 240, 'sem limite: desenha na taxa da tela', col('quadros'));
            console.log('\n== limite'); for (const [hz, cap] of [[240, 60], [240, 144], [144, 60], [144, 30], [60, 60], [60, 120]]) { const r = await run(hz, cap), want = Math.min(hz, cap); ok(Math.abs(r.quadros - want) <= want * 0.03 && Math.abs(r.andou - R[60].andou) <= 8 && near([r.dano, R[60].dano], 0.07), 'tela de ' + hz + ', limite ' + cap + ': ' + r.quadros + ' por segundo e a mesma velocidade', [r.andou, r.golpe, r.dano]); }
            const nav = await page.evaluate(async () => { Fps.cap(0); let v = 0; Fps.measure(() => { }).then((x) => { v = x; }); _pump(144, 1); await 0; await 0; const a = Fps.browser(), d0 = draw; let n = 0; Fps.measure(() => { }); draw = function () { n++; return d0.apply(this, arguments); }; const x = player.x; player.destX = x + 300; _pump(240, 0.3); draw = d0; return { a, n, walk: Math.round(player.x - x) }; });
            ok(nav.a === 144 && nav.n === 0 && nav.walk > 15, 'mede o navegador sem desenhar, e o jogo continua andando', nav); ok(await page.evaluate(() => { _pump(240, 3); return Fps.browser() === 240 && Fps.game() === 240; }), 'tela de 240: navegador e jogo em 240');
        }
        ok(!errs.length, 'sem erro de desenho', errs.length ? errs.slice(0, 3) : undefined);
    } catch (e) { console.error(e); failed++; } finally { await browser.close(); srv.kill('SIGTERM'); }
    await new Promise((r) => setTimeout(r, 500)); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? failed + ' FALHA(S)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
