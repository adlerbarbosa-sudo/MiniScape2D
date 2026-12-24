'use strict';
/* Teste das visitas às casas com vários jogadores ao mesmo tempo. Uso: node tests/visit.js [pasta das fotos]   (precisa do playwright, como o smoke.js)
   Dono e dois convidados na mesma casa: convite pela aba Visitas, aviso ao convidado, todos se veem (no mapa e em Social > Por perto) e veem os móveis do dono;
   recarregar o mundo ou reabrir o jogo em outra aba não separa ninguém; quem perde o convite sai para a rua; quem não foi convidado não entra. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PASS = 'Abacate!9x', SHOTS = process.argv[2]; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
const ITEMS = [{ k: 'bed', x: 120, y: 200, r: 0 }, { k: 'table', x: 560, y: 260, r: 0 }, { k: 'rug_red', x: 180, y: 330, r: 0 }];
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-visita-')), port = 4000 + Math.floor(Math.random() * 90), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const login = async (page, user, pass) => {
        await page.goto(base + '/'); await page.waitForTimeout(700);
        if (await page.evaluate(() => { try { return !currentUser; } catch (e) { return true; } })) { await page.fill('#auth-user', user); await page.fill('#auth-pass', pass); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); }); }
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.casa && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.addStyleTag({ content: '#modal-overlay,.toast{display:none!important}' });
    };
    const open = async (user, pass) => { const ctx = await browser.newContext({ viewport: { width: 1100, height: 720 } }), page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); await login(page, user, pass); return page; };
    const enter = (page, x) => page.evaluate(async (x) => { const q = gameMaps.vila_real.entities.find((o) => o.type === 'house' && o.style !== 'castle'); switchMap('vila_real', q.x, q.y + q.h + 40); window._said = []; const o = window.setActionText; if (!o._t) { window.setActionText = function (t) { window._said.push(String(t)); return o.apply(this, arguments); }; window.setActionText._t = 1; } await World2.enterHouse({ owner: 'Dona', x: q.x + 20, y: q.y + q.h - 60, w: 60, h: 80 }); if (currentMap === 'casa') { player.x = player.destX = x; player.y = player.destY = 480; } }, x);
    const sees = (page) => page.evaluate(() => Object.keys(otherPlayers).sort().join()), until = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 6000 }).then(() => true, () => false);
    const seesAll = (page, l) => until(page, (l) => currentMap === 'casa' && Object.keys(otherPlayers).sort().join() === l, l);
    const kinds = (page) => page.evaluate(() => gameMaps.casa.entities.filter((o) => o.hf && o.hi !== undefined).map((o) => o.id.replace(/^hf_\w+?_/, '')).sort().join());
    try {
        for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 150)); }
        const M = await open('Admin', PW); await M.evaluate(() => saveDataLogic(false, true)); await M.waitForTimeout(1500);   // o primeiro login do Admin monta o mundo
        for (const u of ['Dona', 'Amiga', 'Primo', 'Penetra']) { const r = await (await fetch(base + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: PASS }) })).json(); if (!r.success) throw new Error('conta ' + u + ' ' + JSON.stringify(r)); }
        const [D, A, P, X] = await Promise.all(['Dona', 'Amiga', 'Primo', 'Penetra'].map((u) => open(u, PASS)));

        await enter(D, 380); await D.evaluate((l) => { player.house.items = l; World2.refreshHouse(); return saveDataNow(true); }, ITEMS);
        await enter(A, 440); ok(await A.evaluate(() => currentMap !== 'casa' && window._said.some((t) => /convid/i.test(t))), 'sem convite não entra, e o motivo aparece');
        // convite pela janela, com o nome em minúsculas
        await D.evaluate(() => World2.openDecor()); await D.click('#house-ed [data-tab="visitas"]');
        for (const n of ['amiga', 'primo']) { await D.fill('#gst-name', n); await D.click('#house-ed [data-ga]'); await D.waitForFunction((n) => [...document.querySelectorAll('#house-ed .he-r')].some((r) => r.textContent.toLowerCase().includes(n)), n, { timeout: 5000 }).catch(() => ok(false, n + ' na lista de visitantes')); }
        ok(await until(A, () => chatMessages.some((c) => /^Dona convidou você/.test(c.msg))) && !(await X.evaluate(() => chatMessages.some((c) => /^Dona convidou/.test(c.msg)))), 'a convidada recebe um aviso do convite, e só ela');
        await D.fill('#gst-name', 'NaoExiste'); await D.click('#house-ed [data-ga]'); await D.waitForTimeout(500); ok(await D.evaluate(() => player.house.guests.join()) === 'Amiga,Primo', 'nome que não existe não apaga os outros convites');
        if (SHOTS) await D.screenshot({ path: path.join(SHOTS, 'visitas.png') }); await D.click('#house-ed [data-close]'); await D.waitForTimeout(3000);
        await Promise.all([enter(A, 440), enter(P, 500)]); const want = ITEMS.map((i) => i.k).sort().join();
        const trio = async (when) => { const r = await Promise.all([seesAll(D, 'Amiga,Primo'), seesAll(A, 'Dona,Primo'), seesAll(P, 'Amiga,Dona')]); ok(r.every(Boolean), when + ': os três se veem' + (r.every(Boolean) ? '' : ' ' + JSON.stringify([await sees(D), await sees(A), await sees(P)]))); };
        await trio('na casa'); ok(await kinds(A) === want && await kinds(P) === want, 'os convidados veem os móveis da dona');
        if (SHOTS) for (const [n, p] of [['dona', D], ['amiga', A], ['primo', P]]) await p.screenshot({ path: path.join(SHOTS, n + '.png') });
        const near = await A.evaluate(async () => { [...document.querySelectorAll('.soc-btn')][0].click(); await new Promise((r) => setTimeout(r, 300)); const t = document.getElementById('soc-body').textContent; closeModal(); return t; }); ok(/Dona/.test(near) && /Primo/.test(near), 'Social > Por perto mostra quem está na casa (' + near.slice(0, 60) + ')');
        await D.evaluate(() => { player.house.items.push({ k: 'chair', x: 300, y: 400, r: 0 }); World2.refreshHouse(); return saveDataNow(true); }); ok(await until(A, () => gameMaps.casa.entities.some((o) => o.fk === 'chair'), null, 12000), 'móvel novo aparece para quem já está dentro');

        // o Admin salva o mundo com gente dentro da casa
        const v = await A.evaluate(() => currentMapVersion); await M.evaluate(() => { gameMaps.vila_real.name += ' '; saveDataLogic(false, true); }); await until(A, (v) => currentMapVersion !== v, v, 12000); await A.waitForTimeout(2500);
        await trio('depois de o Admin salvar o mapa'); ok(await A.evaluate(() => gameMaps.casa.entities.some((o) => o.fk === 'bed') && gameMaps.casa.entities.find((o) => o.type === 'portal').destMap === 'vila_real'), 'móveis e saída continuam certos');
        // fechar a aba e abrir o jogo de novo
        await A.evaluate(() => { sessionStorage.removeItem('ms_casa'); return saveDataNow(true); }); await login(A, 'Amiga', PASS); await trio('convidada fechou e abriu o jogo');
        await enter(X, 440); await X.evaluate(() => { player.house = { items: [], exit: { m: 'vila_real', x: 900, y: 900 } }; player.currentMap = currentMap = 'casa'; return saveDataNow(true); }); await login(X, 'Penetra', PASS); ok(await until(X, () => currentMap === 'vila_real'), 'save antigo dentro de uma casa, sem casa própria: volta para a rua');
        await D.evaluate(() => saveDataNow(true)); await login(D, 'Dona', PASS); await trio('dona recarregou a página'); ok(await kinds(A) === want.replace('bed,', 'bed,chair,'), 'a convidada segue vendo os móveis da dona ' + await kinds(A));
        // perder o convite com a visita em andamento
        await D.evaluate(() => World2.openDecor()); await D.click('#house-ed [data-tab="visitas"]'); await D.click('#house-ed [data-gd="0"]'); ok(await until(A, () => currentMap === 'vila_real', null, 9000), 'convite retirado: a convidada sai para a rua'); ok(await seesAll(D, 'Primo'), 'a dona continua vendo o outro convidado');
        await enter(X, 440); ok(await X.evaluate(() => currentMap !== 'casa'), 'quem não foi convidado não entra');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); await new Promise((r) => { srv.once('exit', r); setTimeout(r, 3000); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
