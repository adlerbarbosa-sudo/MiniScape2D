'use strict';
/* Teste das cercas e muros em linha no Modo Construção (public/mapline.js). Uso: node tests/fence.js [flat|tilt] [fence|wall]   (precisa do playwright, como o smoke.js)
   Confere, com o mouse de verdade nas duas câmeras e com cerca e muro: dois cliques fazem uma linha sem buraco; clicar perto da ponta gruda
   (continua reto ou faz a quina); quatro lados mal mirados fecham um cercado exato; o meio aceita um T; o jogador não passa pelas emendas;
   Ctrl+Z tira a linha inteira; Esc e botão direito cancelam sem apagar nada; segurar e arrastar também vale; nada é empilhado; salva e volta.
   SHOTS=pasta grava as telas. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0; const only = (L) => { const a = L.filter((k) => process.argv.includes(k)); return a.length ? a : L; };
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-fence-')), port = +process.env.TEST_PORT || 3800 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const login = async () => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && /\[(art|tilt)\]/.test(m.text())) errs.push(m.text()); });
        await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.campos; } catch (e) { return false; } }, null, { timeout: 30000 }); await page.waitForTimeout(2000); return page;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await login();
        const at = (x, y) => page.evaluate((a) => { const r = canvas.getBoundingClientRect(), c = getCameraOffset(); let q = { x: a[0] + c.x, y: a[1] + c.y }; if (Tilt.on()) q = Tilt.proj(a[0], a[1]); return [r.left + q.x * r.width / (canvas._lw || canvas.width), r.top + q.y * r.height / (canvas._lh || canvas.height)]; }, [x, y]);
        const move = async (x, y) => { const q = await at(x, y); await page.mouse.move(q[0], q[1]); await page.waitForTimeout(60); }, click = async (x, y, button) => { await move(x, y); await page.mouse.down({ button: button || 'left' }); await page.mouse.up({ button: button || 'left' }); };
        const line = async (x0, y0, x1, y1) => { await click(x0, y0); await move((x0 + x1) / 2, (y0 + y1) / 2); await click(x1, y1); };
        const get = () => page.evaluate(() => gameMaps[currentMap].entities.filter((o) => o && o.type === 'decor' && /^(fence|wall)_/.test(o.kind)).map((o) => ({ id: o.id, k: o.kind.slice(-1), x: o.x, y: o.y, w: o.w, h: o.h, r: o.x + o.w, b: o.y + o.h })));
        const shot = async (n) => { if (process.env.SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }); } };
        const st = () => page.evaluate(() => MapEdit._state());
        await page.evaluate(() => { if (!isDevBuildMode) toggleDevBuild(); });
        for (const cam of only(['flat', 'tilt'])) for (const fam of only(['fence', 'wall'])) {
            const m = cam + ', ' + (fam === 'fence' ? 'cerca' : 'muro') + ': ';
            const C = await page.evaluate(async (a) => {   // pedaço de mapa vazio, com o jogador no meio
                Tilt.set(a.cam); const g = gameMaps.campos, cx = 1000, cy = 800; g.entities = g.entities.filter((o) => o && o.type === 'paint'); switchMap('campos', cx, cy);
                const v = 'd_' + a.fam + '_h', el = [...document.querySelectorAll('.dev-ent-item')].find((e) => e.dataset.v === v); setDevObj(v, el || document.createElement('div')); await new Promise((r) => setTimeout(r, 500)); return { x: player.x, y: player.y, W: g.width, H: g.height };
            }, { cam, fam });
            const X = Math.round(C.x) - 170, Y = Math.round(C.y) - 90, R = X + 340, B = Y + 190;
            await click(X, Y); await move(R - 60, Y + 9); await shot(cam + '-' + fam + '-1-esticando'); ok((await get()).length === 0 && (await st()).line, m + 'o primeiro clique só começa'); await click(R, Y + 9);
            let L = await get(); const h1 = L.slice().sort((p, q) => p.x - q.x), last = h1[h1.length - 1];
            ok(L.length >= 2 && h1.every((o, i) => o.k === 'h' && o.b === h1[0].b && (!i || o.x === h1[i - 1].r)), m + L.length + ' peças numa linha reta, sem buraco'); ok(Math.abs(h1[0].x - X) <= 2 && Math.abs(last.r - R) <= 2, m + 'vai de um clique ao outro');
            // quina: mira errada em até 20 px, a linha de lado nasce rente à ponta
            await line(last.r + 14, last.b + 12, last.r + 25, B); L = await get(); const vs = L.filter((o) => o.k === 'v').sort((p, q) => p.y - q.y);
            ok(vs.length >= 1 && vs[0].r === last.r && vs[0].y === last.b - 6 && vs.every((o, i) => !i || o.y === vs[i - 1].b), m + 'a quina gruda na ponta'); const vb = vs[vs.length - 1];
            await click(vb.x - 8, vb.b + 15); await move(h1[0].x + 11, vb.b - 4); await shot(cam + '-' + fam + '-2-alinhando'); await click(h1[0].x + 11, vb.b - 4); L = await get(); const low = L.filter((o) => o.k === 'h' && o.b > h1[0].b + 50).sort((p, q) => p.x - q.x);
            ok(low.length >= 2 && low[0].x === h1[0].x && low[low.length - 1].r === last.r && low[0].b === vb.b + 6, m + 'o lado de baixo gruda e alinha com o de cima');
            await line(low[0].x - 12, low[0].b + 10, h1[0].x - 14, h1[0].b + 16); L = await get(); const lf = L.filter((o) => o.k === 'v' && o.x === h1[0].x).sort((p, q) => p.y - q.y);
            ok(lf.length && lf[0].y === h1[0].b - 6 && lf[lf.length - 1].b === low[0].b - 6, m + 'o cercado fecha sem mirar');
            const inside = await page.evaluate((a) => {   // o que dá para alcançar a pé a partir do meio
                const E = gameMaps[currentMap].entities.map((o) => o && o.type === 'decor' && Art.hitboxFor(o)).filter(Boolean), S = 6, free = (x, y) => !E.some((h) => x + 9 > h.x && x - 9 < h.x + h.w && y + 5 > h.y && y - 5 < h.y + h.h), seen = new Set(), q = [[0, 0]];
                while (q.length) { const c = q.pop(), k = c.join(); if (seen.has(k)) continue; const x = a.x + c[0] * S, y = a.y + c[1] * S; if (!free(x, y)) continue; seen.add(k); if (Math.abs(c[0]) > 60) return false; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => q.push([c[0] + d[0], c[1] + d[1]])); } return seen.size > 50;
            }, { x: (X + R) / 2, y: (h1[0].b + low[0].b) / 2 }); ok(inside, m + 'ninguém passa pelas emendas');
            // continuar reto e fazer um T
            let n = L.length; await line(last.r + 9, last.b - 15, last.r + 130, last.b + 6); L = await get(); const ex = L.slice(n); ok(ex.length && ex[0].x === last.r && ex.every((o) => o.b === last.b), m + 'continua reto a partir da ponta');
            n = L.length; const tx = Math.round((h1[0].x + h1[0].r) / 2) + 6; await line(tx, h1[0].b + 8, tx + 5, low[0].b - 12); L = await get(); const t = L.slice(n); ok(t.length && t.every((o) => o.k === 'v') && t[0].y === h1[0].b - 6 && t[t.length - 1].b === low[0].b - 6, m + 'divide o cercado no meio (T nas duas pontas)');
            n = L.length; await page.evaluate(() => MapEdit.commit({ id: newEntId(), type: 'decor', kind: 'barrel', name: 'Barril', x: 40, y: 40, w: 30, h: 40, active: true })); await page.evaluate(() => MapEdit.undo());
            await line(h1[0].x + 6, h1[0].b + 4, last.r - 8, last.b + 3); ok((await get()).length === n, m + 'por cima de uma cerca pronta não empilha outra');
            await page.keyboard.press('Escape'); if (!(await page.evaluate(() => isDevBuildMode))) await page.evaluate(() => toggleDevBuild());
            await move(C.x, C.y + 260); await page.mouse.move(30, 790); await shot(cam + '-' + fam + '-3-pronto');
            // cancelar e desfazer
            await click(X, B + 60); await page.keyboard.press('Escape'); ok(!(await st()).line && (await page.evaluate(() => isDevBuildMode)) && (await get()).length === n, m + 'Esc cancela a linha e continua no modo construção');
            await click(X, B + 60); await click(tx, h1[0].b - 4, 'right'); ok(!(await st()).line && (await get()).length === n, m + 'botão direito cancela sem apagar'); await page.keyboard.press('Control+z'); ok((await get()).length === n - t.length, m + 'Ctrl+Z tira a linha inteira');
            // segurar, arrastar e soltar
            n = (await get()).length; await move(X, B + 60); await page.mouse.down(); await move(X + 120, B + 62); await move(X + 210, B + 62); await page.mouse.up(); L = await get(); ok(L.length > n && !(await st()).line, m + 'segurar, arrastar e soltar também fecha');
            n = L.length; await click(X + 280, B + 70); await click(X + 280, B + 70); L = await get(); ok(L.length === n + 1, m + 'dois cliques no mesmo lugar põem uma peça');
        }
        const want = (await get()).length; await page.evaluate(() => saveDataLogic(true, true)); await page.waitForTimeout(2500); await page.close(); const p2 = await login();
        ok(await p2.evaluate((n) => gameMaps.campos.entities.filter((o) => o && /^(fence|wall)_/.test(o.kind || '')).length === n, want), 'tudo continua no mapa depois de entrar de novo'); ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs[0] : ''));
    } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
