'use strict';
/* Teste das paredes na câmera inclinada (public/tiltwalls.js). Uso: node tests/tilt.js   (precisa do playwright, como o smoke.js)
   Confere: parede comprida não vira pilastra na tela, o lado visível é o que olha para o meio e cresce com a distância,
   desenho sem erro em todos os mapas com parede ou cerca, câmera plana sem mudança e mundo intacto. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-tilt-')), port = 3700 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.castelo_real; } catch (e) { return false; } }, null, { timeout: 30000 });
        const r = await page.evaluate(() => {
            const W = TiltWalls, o = {}; Tilt.set('tilt'); switchMap('castelo_real', 1680, 1700); draw();
            const E = gameMaps.castelo_real.entities, long = E.filter((e) => e.kind === 'castle_top' && e.h > 500), q = []; long.forEach((e) => W.queue(q, e, e.y + e.h));
            o.seg = q.length > long.length && q.every((i) => i.type === 'w3'); const c = Tilt.S.cx - Tilt.S.off.x, lean = (d) => W.P(c + d, 1700, 84).x - W.P(c + d, 1700, 0).x;
            o.lean = [lean(-400), lean(-100), lean(0), lean(100), lean(400)];
            const sd = (mode) => { Tilt.set(mode); const before = JSON.stringify(gameMaps.castelo_real.entities.filter((e) => W.is(e))); draw(); return before === JSON.stringify(gameMaps.castelo_real.entities.filter((e) => W.is(e))); }; o.same = sd('tilt');
            const real = W.queue; let n = 0; W.queue = function () { n++; return real.apply(this, arguments); }; Tilt.set('flat'); draw(); o.flat = n; Tilt.set('tilt'); draw(); o.tilt = n; W.queue = real; return o;
        });
        ok(r.seg, 'parede comprida entra em trechos na fila'); ok(r.lean[0] < r.lean[1] && r.lean[1] < 0 && Math.abs(r.lean[2]) < 0.01 && r.lean[3] > 0 && r.lean[4] > r.lean[3], 'lado aparece mais longe do meio ' + r.lean.map((x) => x.toFixed(1)));
        ok(r.same, 'desenhar não muda as paredes do mapa'); ok(r.flat === 0 && r.tilt > 0, 'câmera plana não usa as paredes com volume');
        const maps = await page.evaluate(async () => { let n = 0; for (const id of Object.keys(gameMaps)) { const w = (gameMaps[id].entities || []).filter((o) => TiltWalls.is(o)); if (!w.length) continue; n++; for (const o of [w[0], w[w.length >> 1], w[w.length - 1]]) { switchMap(id, o.x + 60, o.y + o.h + 40); draw(); await new Promise((f) => setTimeout(f, 20)); } } return n; });
        ok(maps > 10 && !errs.length, maps + ' mapas com parede ou cerca desenham sem erro' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); for (const s of [['castelo_real', 818, 450], ['castelo_real', 1000, 860], ['torre_mago', 800, 700]]) { await page.evaluate((p) => switchMap(p[0], p[1], p[2]), s); await page.waitForTimeout(1500); await page.screenshot({ path: path.join(SHOTS, s.join('_') + '.png') }); } }
    } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
