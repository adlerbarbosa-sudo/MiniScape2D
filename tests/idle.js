'use strict';
/* Teste dos jogadores parados. Uso: node tests/idle.js [pasta das fotos]   (precisa do playwright, como o smoke.js)
   Com os tempos encurtados: quem para no mundo recebe o aviso e cai com o progresso salvo, mesmo com o personagem andando sozinho; tecla, clique ou o botão cancelam;
   dono e convidado dentro de casa e o Admin nunca são avisados; quem sai da casa ganha o tempo inteiro de novo. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PASS = 'Abacate!9x', SHOTS = process.argv[2]; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
/* regra pura, com relógio de mentira */
(() => {
    const M = 60000, I = require('../idlekick')({}), T = 1e12, k = (r) => JSON.stringify(r);
    I.check('a', 'lumbridge', false, 1, T); ok(I.check('a', 'lumbridge', false, 0, T + 17.9 * M) === null, '17,9 min parado: nada'); ok(k(I.check('a', 'lumbridge', false, 0, T + 18 * M)) === '{"s":120}', '18 min: aviso com 2 minutos');
    ok(k(I.check('a', 'lumbridge', false, 0, T + 20 * M)) === '{"k":1,"first":true}' && k(I.check('a', 'lumbridge', false, 0, T + 20.1 * M)) === '{"k":1}', '20 min: cai, e continua fora'); ok(I.check('a', 'lumbridge', false, 1, T + 21 * M) === null, 'uma ação zera tudo');
    I.check('b', 'lumbridge', false, 1, T); ok(k(I.check('b', 'lumbridge', false, 0, T + 50 * M)) === '{"s":120}', 'sumiu 50 min (aba dormindo, Fenda): recebe o aviso inteiro antes de cair');
    I.check('c', 'casa_x', false, 0, T); I.check('c', 'casa_x', false, 0, T + 300 * M); ok(I.check('c', 'lumbridge', false, 0, T + 301 * M) === null, '5 horas em casa não contam ao sair');
    I.check('d', 'lumbridge', false, undefined, T); ok(I.check('d', 'lumbridge', false, undefined, T + 99 * M) === null, 'página antiga, que não informa ações, não cai'); const off = require('../idlekick')({ IDLE_KICK_MIN: '0' }); off.check('a', 'x', false, 1, T); ok(off.check('a', 'x', false, 0, T + 999 * M) === null, 'IDLE_KICK_MIN=0 desliga');
})();
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-parado-')), port = 4100 + Math.floor(Math.random() * 90), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', IDLE_KICK_MIN: '0.3', IDLE_WARN_MIN: '0.12' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const login = async (page, user, pass) => {
        await page.goto(base + '/'); await page.waitForTimeout(700); await page.fill('#auth-user', user); await page.fill('#auth-pass', pass); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.casa && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold; } catch (e) { return false; } }, null, { timeout: 40000 });
        await page.evaluate(() => { window._warns = 0; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.id === 'idle-warn') window._warns++; }))).observe(document.body, { childList: true }); });
    };
    const open = async (user, pass, o) => { const ctx = await browser.newContext(o || { viewport: { width: 1100, height: 720 } }), page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); await login(page, user, pass); return page; };
    const enter = (page, x) => page.evaluate(async (x) => { const q = gameMaps.vila_real.entities.find((o) => o.type === 'house' && o.style !== 'castle'); switchMap('vila_real', q.x, q.y + q.h + 40); await World2.enterHouse({ owner: 'Dona', x: q.x + 20, y: q.y + q.h - 60, w: 60, h: 80 }); if (currentMap === 'casa') { player.x = player.destX = x; player.y = player.destY = 480; } return currentMap; }, x);
    const warned = (page, ms) => page.waitForSelector('#idle-warn', { timeout: ms || 45000 }).then(() => true, () => false), gone = (page, ms) => page.waitForSelector('#session-dead-overlay', { timeout: ms || 30000 }).then(() => true, () => false), clear = (page) => page.evaluate(() => !document.getElementById('idle-warn') && !/Mexa-se/.test(document.title));
    try {
        for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 150)); }
        const M = await open('Admin', PW); await M.evaluate(() => saveDataLogic(false, true)); await M.waitForTimeout(1500);   // o primeiro login do Admin monta o mundo
        for (const u of ['Dona', 'Amiga', 'Parado', 'Ativo']) { const r = await (await fetch(base + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: PASS }) })).json(); if (!r.success) throw new Error('conta ' + u + ' ' + JSON.stringify(r)); }
        const [D, A] = await Promise.all(['Dona', 'Amiga'].map((u) => open(u, PASS)));
        await enter(D, 380); await D.evaluate(() => { player.house.guests = ['Amiga']; return saveDataNow(true); }); ok(await enter(D, 380) === 'casa' && await enter(A, 440) === 'casa', 'dona e convidada estão na casa');
        const P = await open('Parado', PASS), V = await open('Ativo', PASS, { viewport: { width: 780, height: 360 }, isMobile: true, hasTouch: true });
        const spot = await P.evaluate(() => { const x0 = player.x; let k = 0; setInterval(() => { player.destX = x0 + (++k % 2 ? 30 : 0); }, 700); return { m: currentMap, x: Math.round(x0) }; });   // o personagem anda sozinho, sem ninguém no teclado
        const w = await Promise.all([warned(P), warned(V)]); ok(w[0], 'personagem agindo sozinho: avisa mesmo assim'); ok(w[1], 'parado no celular: avisa');
        const b = await V.evaluate(() => { const r = document.getElementById('idle-warn').getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom, t: document.getElementById('idle-warn').textContent }; }); ok(b.l >= 0 && b.r >= 0 && b.b >= 0 && /0:\d\d/.test(b.t), 'o aviso cabe na tela do celular e mostra a contagem');
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await P.screenshot({ path: path.join(SHOTS, 'aviso-pc.png') }); await V.screenshot({ path: path.join(SHOTS, 'aviso-celular.png') }); }
        const at = await V.evaluate(() => [player.destX, player.destY].join()); await V.tap('#idle-warn button'); await V.waitForTimeout(1200); ok(await clear(V) && at === await V.evaluate(() => [player.destX, player.destY].join()), 'Estou aqui: o aviso some e o personagem não anda');
        ok(await gone(P), 'quem não fez nada é desconectado'); const txt = await P.evaluate(() => document.getElementById('session-dead-overlay').textContent); ok(/muito tempo parado/.test(txt) && /foi salvo/.test(txt), 'a tela diz o motivo e que salvou'); if (SHOTS) await P.screenshot({ path: path.join(SHOTS, 'desconectado.png') });
        ok(!(await V.evaluate(() => 'Parado' in otherPlayers)), 'ele some do mapa dos outros'); ok(await V.evaluate(() => !!authToken), 'quem respondeu ao aviso segue no jogo');
        ok(await warned(V), 'parou de novo: novo aviso'); await V.keyboard.press('Shift'); await V.waitForTimeout(1200); ok(await clear(V), 'uma tecla também cancela');
        await login(P, 'Parado', PASS); const back = await P.evaluate(() => ({ m: currentMap, x: player.x })); ok(back.m === spot.m && Math.abs(back.x - spot.x) < 60, 'entra de novo no mesmo lugar'); await P.waitForTimeout(3000); ok(await clear(P) && await P.evaluate(() => !!authToken), 'e volta com o tempo zerado');
        for (const [n, p] of [['dona', D], ['convidada', A], ['Admin', M]]) ok(await p.evaluate(() => window._warns === 0 && !!authToken && !document.getElementById('session-dead-overlay')), n + ' ficou parada o tempo todo e nunca foi avisada'); ok(await A.evaluate(() => currentMap === 'casa' && 'Dona' in otherPlayers), 'as duas continuam juntas na casa');
        await A.evaluate(() => { const e = gameMaps.casa.entities.find((o) => o.type === 'portal'); switchMap(e.destMap, e.destX || 900, e.destY || 900); }); ok(!(await warned(A, 8000)), 'ao sair da casa não é avisada na hora'); ok(await warned(A), 'mas na rua o tempo volta a contar');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); await new Promise((r) => { srv.once('exit', r); setTimeout(r, 3000); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
