'use strict';
/* Teste da folha de figuras (public/atlas.js). Uso: node tests/atlas.js   (precisa do playwright, como o smoke.js)
   A mesma cena com a folha e sem ela tem de sair igual; figura repintada sai da folha sozinha; sem placa de vídeo ela se desliga; e ela só fica ligada se não atrasar o quadro.
   SHOTS=pasta grava as fotos das cenas. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-atlas-')), port = 4900 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/Draw Error|\[tilt\]/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.vila_real; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.waitForTimeout(3000);
        const soft = await page.evaluate(() => ({ soft: Quality.soft(), on: Atlas.state().on })); ok(!soft.soft || !soft.on, 'sem placa de vídeo a folha se desliga', soft);

        await page.evaluate(() => {   // relógio parado: a mesma cena pode ser desenhada quantas vezes for preciso
            clearInterval(window._syncTimer); window._syncTimer = 1; isOfflineMode = true; window.gameLoop = () => { }; window.requestAnimationFrame = () => 0; let clock = performance.now(); performance.now = () => clock; window._go = (ms) => { clock += ms; };
        }); await page.waitForTimeout(300);
        for (const [map, w, day, cam] of [['vila_real', 'clear', 0.5, 'flat'], ['campos', 'rain', 0, 'flat'], ['floresta', 'clear', 0, 'flat'], ['vila_real', 'clear', 0.5, 'tilt'], ['castelo_real', 'clear', 0.5, 'tilt']]) {
            const r = await page.evaluate(async ([map, w, day, cam]) => {
                const sleep = (ms) => new Promise((q) => setTimeout(q, ms)), m = gameMaps[map]; Quality.set(2, true); Tilt.set(cam); Env.setDebugFrac(day); Env.forceWeather(w); switchMap(map, m.spawn ? m.spawn.x : m.width / 2, m.spawn ? m.spawn.y : m.height / 2);
                Atlas.set(true, true); const rnd = Math.random; renderPX = player.x; renderPY = player.y; Fps.k = 1;
                for (let i = 0; i < 110; i++) { _go(16.7); draw(); await sleep(i % 10 ? 0 : 25); }   // as figuras ficam prontas e entram na folha
                for (let i = 0; i < 30 && !Atlas.state().ready; i++) { _go(450); draw(); await sleep(40); }
                const shot = (v) => { Atlas.pause(v); let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; Fps.k = 0; draw(); Math.random = rnd; return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data; };
                shot(true); const u0 = Atlas.state().used, a = shot(false), uses = Atlas.state().used - u0, pa = ctx.canvas.toDataURL(), b = shot(true), c = shot(true), pb = ctx.canvas.toDataURL(); Atlas.pause(false);
                const cmp = (x, y) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 24) n++; return Math.round(n / (x.length / 4) * 1e5) / 1e3; };
                return { dif: cmp(a, b), base: cmp(b, c), uses, veu: Art.veiled(), pa, pb };
            }, [map, w, day, cam]);
            if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); for (const k of ['pa', 'pb']) fs.writeFileSync(path.join(SHOTS, map + '-' + cam + (k === 'pa' ? '-com' : '-sem') + '.png'), Buffer.from(r[k].split(',')[1], 'base64')); }
            ok(!r.veu && r.uses > 40 && r.dif <= r.base + 0.15, map + ' ' + cam + ': igual com a folha e sem ela (% de pontos diferentes)', { com: r.dif, repetindo: r.base, desenhos: r.uses });
        }

        const lado = await page.evaluate(async () => {   // câmera inclinada: o que não é desenhado por estar fora da tela não faz falta em nenhum lugar
            const sleep = (ms) => new Promise((q) => setTimeout(q, ms)), T = Tilt.sees, R = { fotos: 0, fora: 0, dif: [] }; Tilt.set('tilt'); Env.forceWeather('clear'); Atlas.set(false); const rnd = Math.random; let cut = 0;
            const shot = () => { let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; Fps.k = 0; draw(); Math.random = rnd; return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data; };
            for (const id of ['vila_real', 'silvaluz', 'campos', 'floresta', 'castelo_real', 'casa']) { const m = gameMaps[id]; if (!m) continue; Env.setDebugFrac(id === 'floresta' ? 0 : 0.5); for (const [u, v] of [[0.3, 0.3], [0.5, 0.5], [0.7, 0.62], [0.2, 0.8]]) {
                switchMap(id, m.width * u, m.height * v); renderPX = player.x; renderPY = player.y; Fps.k = 1; for (let i = 0; i < 130 && (Art.veiled() || i < 60); i++) { _go(16.7); draw(); await sleep(i % 10 ? 0 : 15); }
                Tilt.sees = () => true; shot(); shot(); const a = shot(); Tilt.sees = function () { const r = T.apply(this, arguments); if (!r) cut++; return r; }; const b = shot(); Tilt.sees = T; let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; R.fotos++; if (n) R.dif.push(id + ' ' + u + ' ' + v + ': ' + n);
            } } R.fora = cut; return R;
        }); ok(lado.fotos >= 16 && lado.fora > 100 && !lado.dif.length, 'câmera inclinada: peças fora da tela não fazem falta', lado);

        const mut = await page.evaluate(async () => {   // repintar uma figura já guardada: a folha não pode mostrar a antiga
            const sleep = (ms) => new Promise((q) => setTimeout(q, ms)), c = document.createElement('canvas'); c.width = c.height = 20; let g = c.getContext('2d'); g.fillStyle = '#ff0000'; g.fillRect(0, 0, 20, 20); Atlas.still(c); Atlas.set(true, true);
            const red = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(c, 5, 5); return [...ctx.getImageData(10, 10, 1, 1).data].slice(0, 3).join(); };
            red(); for (let i = 0; i < 12; i++) { _go(450); Atlas.tick(performance.now()); await sleep(30); } const kept = !!c._at, a = red(); g = c.getContext('2d'); g.fillStyle = '#00ff00'; g.fillRect(0, 0, 20, 20); return { kept, a, b: red(), out: !c._at };
        }); ok(mut.kept && mut.a === '255,0,0' && mut.b === '0,255,0' && mut.out, 'figura repintada sai da folha sozinha', mut);

        const judge = (on, off) => page.evaluate(async ([a, b]) => {   // quanto demora o quadro com a folha e sem ela, no relógio de mentira
            const sleep = (ms) => new Promise((q) => setTimeout(q, ms)), soft = Quality.soft; Quality.soft = () => false; Atlas.set(true); const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').fillRect(0, 0, 16, 16); Atlas.still(c); ctx.drawImage(c, 0, 0);
            for (let i = 0; i < 12; i++) { _go(450); Atlas.tick(performance.now()); await sleep(20); Atlas.end(); } for (let i = 0; i < 700 && !Atlas.state().trial; i++) { _go(10); Atlas.tick(performance.now()); const p = Atlas.state().paused; _go(p ? b : a); Atlas.end(); } Quality.soft = soft; const s = Atlas.state(); delete s.pages; return s;
        }, [on, off]);
        const slow = await judge(6, 2), fast = await judge(2, 2.2); ok(slow.trial && !slow.on, 'se a folha atrasa o quadro, sai de cena', slow); ok(fast.trial && fast.on && !fast.paused, 'se não atrasa, fica', fast);
        ok(!errs.length, 'nenhum erro na página', errs.slice(0, 3));
    } catch (e) { ok(false, 'erro: ' + e.message.split('\n')[0]); } finally { await browser.close(); srv.kill(); await new Promise((r) => setTimeout(r, 300)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch (e) { } }
    console.log(failed ? failed + ' falha(s)' : 'Tudo certo.'); process.exit(failed ? 1 : 0);
})();
