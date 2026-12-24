'use strict';
/* Teste de apagar monstros no Modo Construção (public/mapedit.js). Uso: node tests/mapedit.js   (precisa do playwright, como o smoke.js)
   Confere, com cliques de verdade nas duas câmeras: botão direito, borracha e Selecionar + Del tiram um monstro que veio com o mapa,
   clicando nos pés, no meio e na cabeça; só ele sai; Ctrl+Z traz de volta; o apagado não renasce nem volta ao entrar de novo. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mapedit-')), port = 3900 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', MOB_RESPAWN_MS: '1000' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const login = async () => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', (e) => errs.push(e.message));
        await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.campos; } catch (e) { return false; } }, null, { timeout: 30000 }); await page.waitForTimeout(2000); return page;
    };
    const has = (page, t) => page.evaluate((q) => gameMaps[q.map].entities.some((o) => o && o.id === q.id), t);
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        let page = await login(); const gone = []; await page.evaluate(() => { if (!isDevBuildMode) toggleDevBuild(); Object.keys(npcDB).forEach((k) => { if (npcDB[k].hp > 0) Object.assign(npcDB[k], { speed: 0.0001, behavior: 'passive' }); }); });   // parados e mansos: o clique mede o editor, não a pontaria
        for (const cam of ['flat', 'tilt']) for (const [how, map] of [['direito', 'campos'], ['borracha', 'floresta'], ['selecionar', 'covil']]) for (const [part, f] of [['pés', 0.08], ['meio', 0.5], ['cabeça', 0.94]]) {
            // um monstro do próprio mapa, sozinho naquele pedaço
            const t = await page.evaluate(async (a) => {
                Tilt.set(a.cam); player.stats.hp = player.stats.maxHp; const L = gameMaps[a.map].entities, far = (o) => !L.some((q) => q && q !== o && q.type !== 'paint' && q.x < o.x + o.w + 70 && q.x + (q.w || 30) > o.x - 70 && q.y < o.y + o.h + 90 && q.y + (q.h || 30) > o.y - 70);
                const M = L.filter((o) => o && o.type === 'enemy' && o.active && !o.wb), up = M.filter((o) => o.y < (gameMaps[a.map].height || 600) - 400), o = up.find(far) || up[0];   // longe do pé do mapa: lá a barra do editor fica por cima
                switchMap(a.map, o.x + 60, o.y + 50);
                MapEdit.setMode(a.how === 'selecionar' ? 'sel' : 'put'); await new Promise((r) => setTimeout(r, 400)); return { map: a.map, id: o.id, key: o.dbKey, n: M.length };
            }, { cam, how, map });
            if (how === 'borracha') await page.keyboard.press('x');
            const at = await page.evaluate((a) => {
                const o = gameMaps[a.t.map].entities.find((q) => q.id === a.t.id); if (!o || currentMap !== a.t.map) return null; draw();
                const r = canvas.getBoundingClientRect(), c = getCameraOffset(); let x = o.x + o.w / 2 + c.x, y = o.y + o.h * (1 - a.f) + c.y;
                if (Tilt.on()) { const s = Tilt.proj(o.x + o.w / 2, o.y + o.h); x = s.x; y = s.y - o.h * s.f * a.f; }
                return [r.left + x * r.width / (canvas._lw || canvas.width), r.top + y * r.height / (canvas._lh || canvas.height)];
            }, { t, f });
            const m = cam + ', ' + how + ', ' + part + ' (' + t.key + ')'; if (!at) { ok(false, m + ': o jogador saiu do mapa'); continue; }
            await page.mouse.move(at[0], at[1]); await page.mouse.click(at[0], at[1], { button: how === 'direito' ? 'right' : 'left' }); if (how === 'selecionar') await page.keyboard.press('Delete');
            const left = await page.evaluate((a) => gameMaps[a].entities.filter((o) => o && o.type === 'enemy' && !o.wb).length, map), out = !(await has(page, t));
            ok(out && left === t.n - 1, m + ' apagado, só ele' + (out ? '' : ': continua no mapa')); if (out) gone.push(t);
        }
        const u = gone.pop(); await page.keyboard.press('Control+z'); ok(await has(page, u), 'Ctrl+Z traz o último de volta');
        await page.evaluate(() => saveDataLogic(true, true)); await page.waitForTimeout(3500); const live = []; for (const t of gone) if (await has(page, t)) live.push(t.key); ok(!live.length, 'nenhum renasce depois do tempo de respawn' + (live.length ? ': ' + live : ''));
        await page.close(); page = await login(); const back = []; for (const t of gone) if (await has(page, t)) back.push(t.key);
        ok(gone.length > 0 && !back.length, gone.length + ' apagados continuam fora depois de sair e entrar de novo' + (back.length ? ': voltaram ' + back : '')); ok(await has(page, u), 'o desfeito continua no mapa'); ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs[0] : ''));
    } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
