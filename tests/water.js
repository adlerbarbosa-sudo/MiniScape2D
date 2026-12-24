'use strict';
/* Teste da água viva e da pesca em qualquer lago (public/waterlife.js, fishing.js). Uso: node tests/water.js   (precisa do playwright, como o smoke.js; SHOTS=pasta grava fotos)
   Confere: água feita com cliques no editor ganha peixes, plantas e sapos sozinha; poça não tem peixe nem pesca; clicar no lago (duas câmeras) e Espaço na beira pescam com vara e com rede,
   até o peixe entrar na mochila; sem ferramenta o clique anda; os pontos de pesca dos mapas continuam funcionando; o mapa salvo não muda; o quadro não fica mais caro. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-agua-')), port = 4000 + Math.floor(Math.random() * 900), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.addInitScript(() => localStorage.setItem('ms_quality', '2'));   // gráficos no Alto: sem isso o jogo baixa sozinho na máquina de teste e a medida do quadro não vale
        await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.waitForTimeout(3000);
        const until = (fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 9000 }).then(() => true, () => false);
        const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        const sc = (x, y) => page.evaluate((p) => { draw(); const r = canvas.getBoundingClientRect(), c = getCameraOffset(); let s = { x: p[0] + c.x, y: p[1] + c.y }; if (Tilt.on()) s = Tilt.proj(p[0], p[1]); return [r.left + s.x * r.width / (canvas._lw || canvas.width), r.top + s.y * r.height / (canvas._lh || canvas.height)]; }, [x, y]);
        const click = async (x, y, o) => { const s = await sc(x, y); await page.mouse.move(s[0], s[1]); await page.waitForTimeout(40); await page.mouse.click(s[0], s[1], o); };
        const place = (x, y) => page.evaluate((p) => { Fishing.cancel(); player.pendingAutoAction = null; player.isPerformingAction = false; player.x = player.destX = p[0]; player.y = player.destY = p[1]; }, [x, y]);
        const tools = (l) => page.evaluate((l) => { player.inventory = l.map((n) => Object.assign({}, itemDB[n], { qty: 1 })).concat([Object.assign({}, itemDB.Minhoca, { qty: 50 })]); localStorage.removeItem('ms_fishmode'); }, l);

        /* mapas do jogo */
        const maps = await page.evaluate(() => {
            const bad = [], slow = []; let lakes = 0, spots = 0; for (const k of Object.keys(gameMaps)) {
                const m = gameMaps[k], E = m.entities || []; if (k === 'casa' || k === 'fenda' || !E.some((o) => o && o.type === 'paint' && o.color === '#3498db')) continue; if (!m.id) m.id = k; const was = JSON.stringify(E), t = performance.now(), w = WaterLife._w(m), ms = performance.now() - t; if (ms > 60) slow.push(k + ' ' + Math.round(ms));
                if (JSON.stringify(E) !== was) bad.push(k + ': mapa mudou'); lakes += w.bodies.filter((b) => b && b.fish).length; if (w.fish.length > 170) bad.push(k + ': peixe demais');
                w.fish.forEach((f) => { if (!Art.isWater(m, f.x, f.y)) bad.push(k + ': peixe no seco'); }); w.frogs.forEach((f) => { if (!f.at.pad && Art.isWater(m, f.x, f.y) && Art.isWater(m, f.x - f.at.nx * 8, f.y - f.at.ny * 8)) bad.push(k + ': sapo dentro da água'); });
                E.forEach((o) => { if (o && o.type === 'fishing_spot') { spots++; if (Art.isWater(m, o.x + 23, o.y + 23) && !WaterLife.fishable(m, o.x + 23, o.y + 23)) bad.push(k + ': ponto antigo em água sem pesca'); } });
            } return { bad: [...new Set(bad)], lakes, spots, slow };
        });
        ok(!maps.bad.length && maps.lakes > 30, 'mapas do jogo: ' + maps.lakes + ' lagos, rios e mares com vida, ' + maps.spots + ' pontos antigos em água pescável ' + JSON.stringify(maps.bad.slice(0, 6))); ok(!maps.slow.length, 'medir a água de um mapa é rápido ' + maps.slow);

        /* água feita no editor, com cliques: um lago de 6x4 quadrados e uma poça de 2x2 */
        await page.evaluate(() => { gameMaps.teste_agua = { id: 'teste_agua', name: 'Teste', color: '#4a6b2d', width: 1300, height: 900, entities: [], spawn: { x: 640, y: 760 }, ed: 1, env: 'open' }; Env.setDebugFrac(0.5); Env.forceWeather('clear'); Tilt.set('flat'); switchMap('teste_agua', 640, 560); if (!isDevBuildMode) toggleDevBuild(); MapEdit.setMode('put'); setDevObj('paint_water', document.createElement('div')); }); await page.waitForTimeout(400);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) await click(460 + x * 40 + 20, 320 + y * 40 + 20);
        for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) await click(800 + x * 40 + 20, 480 + y * 40 + 20);
        ok(await until(() => { const w = WaterLife._w(gameMaps.teste_agua), b = w.bodies.filter(Boolean); return b.length === 2 && b.some((q) => q.fish && q.n === 384) && b.some((q) => !q.fish && q.n === 64) && w.fish.length >= 2 && w.items.length > 0; }), 'editor: o lago novo ganha peixes e plantas sozinho; a poça não tem peixe');
        ok(await page.evaluate(() => { const w = WaterLife._w(gameMaps.teste_agua); return w.fish.every((f) => w.bodies[f.b].fish) && !JSON.stringify(gameMaps.teste_agua.entities).match(/frog|fish/); }), 'editor: nada disso entra no mapa salvo');
        await page.evaluate(() => { if (isDevBuildMode) toggleDevBuild(); }); await page.waitForTimeout(600); await shot('editor');

        /* pescar */
        for (const cam of ['flat', 'tilt']) {
            await page.evaluate((c) => Tilt.set(c), cam); await tools(['Vara de Pesca']); await place(580, 640); await page.waitForTimeout(150); await click(580, 400);
            ok(await until(() => { const s = Fishing.state(); return s && s.mode === 'rod' && s.phase === 'wait'; }), cam + ', vara: clicar no lago anda até a beira e lança');
            ok(await page.evaluate(() => { const m = gameMaps[currentMap], b = Fishing._S().bob; return !Art.isWater(m, player.x, player.y) && player.y > 478 && player.y < 520 && Art.isWater(m, b.x, b.y) && b.y < 470; }), cam + ', vara: fica no seco e a boia cai na água, para o lado do clique'); await shot(cam + '-vara');
            await page.evaluate(() => { Fishing.cfg.wait = 0.2; Fishing.cfg.force = { id: 'tilapia', t: 0.4 }; Fishing.cfg.forceD = 0.04; });
            const got = await page.evaluate(async () => { const n = () => getInvCount('Tilápia Crua'), a = n(), end = Date.now() + 25000; while (Date.now() < end && n() === a) { const s = Fishing._S(); if (!s) return 'parou'; if (s.phase === 'bite') { Fishing.setHold('test', false); Fishing.setHold('test', true); } else if (s.phase === 'fight') Fishing.setHold('test', s.mg.pos + s.mg.v * 0.12 < s.mg.zc); await new Promise((r) => setTimeout(r, 16)); } Fishing.setHold('test', false); return n() - a; });
            ok(got === 1, cam + ', vara: o peixe vai para a mochila (' + got + ')');
            await place(840, 640); await page.waitForTimeout(150); await click(840, 520); await page.waitForTimeout(1800); ok(await page.evaluate(() => !Fishing.busy() && Art.isWater(gameMaps[currentMap], player.x, player.y)), cam + ': na poça não pesca, o clique só anda');
            await place(580, 500); await page.evaluate(() => { player.facing = { x: 0, y: -1 }; }); await page.keyboard.press('Space'); ok(await until(() => Fishing.busy()), cam + ': Espaço na beira do lago pesca');
            await place(840, 575); await page.keyboard.press('Space'); await page.waitForTimeout(300); ok(await page.evaluate(() => !Fishing.busy()), cam + ': Espaço na poça não pesca');
            await tools(['Rede de Pesca']); await place(580, 640); await page.waitForTimeout(150); await click(580, 420); ok(await until(() => { const s = Fishing.state(); return s && s.mode === 'net' && Fishing._S().catches > 0; }, null, 12000), cam + ', rede: clicar no lago entra na água e pesca');
            await tools([]); await place(580, 640); await page.waitForTimeout(150); await click(580, 440); await page.waitForTimeout(2200); ok(await page.evaluate(() => !Fishing.busy() && player.y < 460), cam + ': sem vara nem rede, clicar na água anda');
        }
        await page.evaluate(() => { Tilt.set('flat'); }); await tools(['Vara de Pesca', 'Rede de Pesca']); await place(580, 540); await page.waitForTimeout(150); await click(580, 440, { button: 'right' });
        ok(await page.evaluate(() => /Pescar com a Rede/.test(osrsMenu.textContent) && /Pescar com a Vara/.test(osrsMenu.textContent) && /Andar aqui/.test(osrsMenu.textContent)), 'botão direito na água: pescar com rede, com vara ou andar'); await page.evaluate(() => { osrsMenu.style.display = 'none'; });

        /* pontos antigos, em três águas */
        await tools(['Vara de Pesca']); await page.evaluate(() => { Fishing.cfg.force = null; Fishing.cfg.wait = 1; });
        for (const k of ['rio', 'porto_mares', 'mina_abandonada']) { const r = await page.evaluate(async (k) => { const o = gameMaps[k].entities.find((e) => e && e.type === 'fishing_spot'); switchMap(k, o.x + 23, o.y + 100); await new Promise((r) => setTimeout(r, 400)); player.stats.hp = player.stats.maxHp; tryInteract(o); return Fishing.busy() && Fishing._S().spot === o; }, k); ok(r, 'ponto de pesca antigo continua valendo: ' + k); await page.evaluate(() => Fishing.cancel()); }

        /* custo do quadro: com a vida nova contra a água de antes, no maior mar e no maior rio */
        for (const [k, x, y] of [['porto_mares', 1300, 1500], ['rio', 1000, 700]]) for (const cam of ['flat', 'tilt']) {
            const t = await page.evaluate(async ([k, x, y, cam]) => { Tilt.set(cam); switchMap(k, x, y); await new Promise((r) => setTimeout(r, 1500)); const W = window.WaterLife, g = canvas.getContext('2d'), med = (on) => { window.WaterLife = on ? W : undefined; const a = []; for (let i = 0; i < 12; i++) { const s = performance.now(); draw(); g.getImageData(0, 0, 1, 1); a.push(performance.now() - s); } a.sort((p, q) => p - q); return a[6]; }; med(true); med(false); let n = 0, o = 0; for (let i = 0; i < 3; i++) { o += med(false); n += med(true); } window.WaterLife = W; return [o / 3, n / 3]; }, [k, x, y, cam]);
            ok(t[1] < t[0] * 1.25 + 1.5, 'quadro em ' + k + ' (' + cam + '): antes ' + t[0].toFixed(1) + ' ms, agora ' + t[1].toFixed(1) + ' ms');
        }
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.stack.slice(0, 400)); } finally { await browser.close(); srv.kill(); await new Promise((r) => { srv.once('exit', r); setTimeout(r, 3000); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
