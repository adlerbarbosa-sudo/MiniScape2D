'use strict';
/* Teste do toque nas listas de itens (public/inv2.js). Uso: node tests/touchitems.js [pasta das fotos]   (precisa do playwright, como o smoke.js)
   Celular: deslizar o dedo rola a mochila, o banco e o baú sem mover nada; segurar o dedo pega o item; tocar continua selecionando. Computador: arrastar com o mouse pega na hora. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.argv[2]; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    const port = 9500 + Math.floor(Math.random() * 300), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-toque-')), H = 'http://127.0.0.1:' + port; let br;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: ['ignore', 'ignore', 'inherit'] });
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(H + '/healthz')).ok) break; } catch (e) { } await sleep(250); }
        const { chromium } = require('playwright'); br = await chromium.launch(); const errs = [];
        const enter = async (opt) => {
            const c = await br.newContext(opt), p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(H); await p.fill('#auth-user', 'Admin'); await p.fill('#auth-pass', PW); await p.click('.login-box button[type=submit]');
            await p.waitForFunction(() => typeof player !== 'undefined' && player && currentUser && document.getElementById('login-overlay').style.display === 'none', null, { timeout: 40000 }); await sleep(4000);
            await p.evaluate(() => { const n = Object.keys(itemDB).filter((k) => !itemDB[k].stackable); const mk = (k) => Object.assign({}, itemDB[k], { name: k, qty: 1 }); player.inventory = n.slice(0, 80).map(mk); player.bank = n.slice(80, 170).map(mk); player.chest = n.slice(0, 55).map(mk); player.qb = [n[0], n[1], null, null, null]; closeModal(); updateUI(); }); return p;
        };
        const inv = (p) => p.evaluate(() => player.inventory.map((i) => i.name)), top = (p, id) => p.evaluate((id) => document.getElementById(id).scrollTop, id);
        const at = (p, sel) => p.evaluate((sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, sel), cell = (n) => '#inv-grid .item-slot:nth-child(' + (n + 1) + ')';

        /* ---------- celular ---------- */
        const p = await enter({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: SHOTS ? 2 : 1 }), cdp = await p.context().newCDPSession(p);
        const T = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
        const go = async (a, b, n) => { for (let i = 1; i <= n; i++) { await T('touchMove', [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); await sleep(16); } };
        const swipe = async (a, dx, dy) => { await T('touchStart', a); await go(a, [a[0] + dx, a[1] + dy], 10); await T('touchEnd'); await sleep(500); };
        const hold = async (a, b, wait, mid) => { await T('touchStart', a); await sleep(wait || 450); if (b) await go(a, b, 12); if (mid) await mid(); await T('touchEnd'); await sleep(250); };
        const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        await p.tap('#m-menu'); await p.evaluate(() => openTab('inv')); await sleep(500); await shot('mochila-antes');
        let I = await inv(p); await swipe(await at(p, cell(16)), 0, -120); ok(await top(p, 'tab-inv') > 60, 'deslizar o dedo em cima de um item rola a mochila'); ok(String(await inv(p)) === String(I), 'e nenhum item sai do lugar'); await shot('mochila-rolada');
        ok(await p.evaluate(() => !ItemSel.selected && !document.querySelector('.inv2-ghost')), 'nem é selecionado');
        await swipe(await at(p, cell(16)), 0, 130); await p.evaluate(() => { document.getElementById('tab-inv').scrollTop = 0; });
        await swipe(await at(p, cell(6)), -90, 0); ok(String(await inv(p)) === String(I), 'deslizar para o lado também não move');
        await p.tap(cell(5)); await sleep(150); ok(await p.evaluate(() => ItemSel.selected) === I[5], 'tocar seleciona'); await p.evaluate(() => ItemSel.clear()); await sleep(500);
        await hold(await at(p, cell(3)), await at(p, cell(9)), 0, () => shot('segurando')); let J = await inv(p); ok(J[3] === I[9] && J[9] === I[3], 'segurar e arrastar troca o item de lugar'); ok(await top(p, 'tab-inv') === 0, 'e a lista não rola junto');
        await hold(await at(p, cell(4)), null, 800); ok(String(await inv(p)) === String(J) && await p.evaluate(() => !ItemSel.selected && !Inv2.dragging && !document.querySelector('.inv2-ghost')), 'segurar e soltar no mesmo lugar não faz nada');
        const b = await p.evaluate(() => { const r = document.getElementById('tab-inv').getBoundingClientRect(); return r.bottom - 8; }), c0 = await at(p, cell(2)); await hold(c0, [c0[0], b], 0, () => sleep(900)); J = await inv(p); ok(await top(p, 'tab-inv') > 60 && J.indexOf(I[2]) > 25, 'segurar o item perto da borda rola a mochila até os de baixo (posição ' + J.indexOf(I[2]) + ')');
        await p.evaluate(() => { document.getElementById('tab-inv').scrollTop = 0; }); I = await inv(p); await T('touchStart', await at(p, cell(3))); await sleep(400); await p.evaluate(() => { document.getElementById('inv-grid')._sig = ''; updateUI(); }); await go(await at(p, cell(3)), await at(p, cell(17)), 10); await T('touchEnd'); await sleep(250); J = await inv(p); ok(J[17] === I[3], 'a mochila redesenhada no meio do arrasto não o interrompe');
        for (const [what, nm] of [[undefined, 'banco'], ['chest', 'baú da casa']]) {
            await p.evaluate((w) => { closeMenus(); Bank.open(w); }, what); await sleep(600); const n = await p.evaluate(() => Bank.list().length), m = (await inv(p)).length, bc = (i) => '#bank-grid [data-i="' + i + '"]';
            await swipe(await at(p, bc(12)), 0, -100); ok(await top(p, 'bank-grid') > 40, nm + ': deslizar rola'); await p.evaluate(() => { document.getElementById('bank-grid').scrollTop = 0; });
            await swipe(await at(p, bc(6)), 330, 0); await swipe(await at(p, cell(3)), 0, -90); ok(await top(p, 'tab-inv') > 40, nm + ': a mochila ao lado também rola'); ok(await p.evaluate(() => Bank.list().length) === n && (await inv(p)).length === m, nm + ': nada foi retirado nem guardado'); ok(await p.evaluate(() => { const t = document.getElementById('osrs-tooltip') || document.getElementById('tooltip'); return !!t && getComputedStyle(t).display === 'none'; }), nm + ': rolar não abre o cartão do item'); ok(/Segure o dedo/.test(await p.textContent('#bk-f')), nm + ': a dica fala em segurar o dedo'); await p.evaluate(() => { document.getElementById('tab-inv').scrollTop = 0; }); if (!what) await shot('banco');
            await hold(await at(p, bc(2)), await at(p, cell(8))); ok(await p.evaluate(() => Bank.list().length) === n - 1 && (await inv(p)).length === m + 1, nm + ': segurar e arrastar retira'); await hold(await at(p, cell(2)), await at(p, bc(7))); ok(await p.evaluate(() => Bank.list().length) === n && (await inv(p)).length === m, nm + ': e guarda');
        }
        await p.evaluate(() => { closeMenus(); if (document.body.classList.contains('m-drawer')) document.getElementById('m-menu').click(); }); await sleep(500); const q = await p.evaluate(() => player.qb.slice()), qs = (i) => '#qb .qb-s:nth-child(' + (i + 1) + ')';
        await swipe(await at(p, qs(0)), 90, 0); ok(String(await p.evaluate(() => player.qb)) === String(q), 'barra rápida: esbarrar o dedo não mexe'); await hold(await at(p, qs(0)), await at(p, qs(3))); ok(await p.evaluate(() => player.qb[3]) === q[0], 'barra rápida: segurar e arrastar troca'); await p.context().close();

        /* ---------- computador ---------- */
        const d = await enter({ viewport: { width: 1280, height: 720 } }); await d.evaluate(() => openTab('inv')); await sleep(300); I = await inv(d); const s = await at(d, cell(3)), e = await at(d, cell(9));
        await d.mouse.move(s[0], s[1]); await d.mouse.down(); await d.mouse.move(s[0] + 10, s[1]); ok(await d.evaluate(() => Inv2.dragging), 'computador: arrastar com o mouse pega o item na hora'); await d.mouse.move(e[0], e[1], { steps: 4 }); await d.mouse.up(); J = await inv(d); ok(J[3] === I[9] && J[9] === I[3], 'computador: e troca de lugar');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { if (br) await br.close(); srv.kill(); await sleep(400); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
