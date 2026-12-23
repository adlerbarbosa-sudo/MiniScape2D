'use strict';
/* Teste da vista das janelas (public/windowview.js). Uso: node tests/window.js   (precisa do playwright, como o smoke.js)
   Confere: a vista é do lugar da porta (casa em cidades diferentes e castelo), anima, muda de dia para noite, toda região desenha sem erro,
   é refeita no máximo ~10x por segundo, pesa pouco e nada vai para o mundo salvo. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-janela-')), port = 3600 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[janela\]|Draw Error|\[tilt\]/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.castelo_real && !!gameMaps.casa; } catch (e) { return false; } }, null, { timeout: 30000 });
        await page.evaluate(() => {
            window._sum = () => { const c = WindowView.scene().out, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0, l = 0; for (let i = 0; i < d.length; i += 4) { h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; l += d[i] + d[i + 1] + d[i + 2]; } return [h, l / d.length]; };
            window._enter = async (town) => { const h = gameMaps[town].entities.find((o) => o.type === 'house' && o.style !== 'castle'); switchMap(town, h.x, h.y + h.h + 40); await World2.enterHouse({ owner: 'Admin', x: h.x + h.w / 2 - 30, y: h.y + h.h - 60, w: 60, h: 80 }); };
            Env.setDebugFrac(0.5);
        });
        const see = (town) => page.evaluate(async (t) => { await _enter(t); await new Promise((r) => setTimeout(r, 1200)); const s = WindowView.scene(), a = _sum(); await new Promise((r) => setTimeout(r, 700)); return { map: currentMap, id: WindowView.place().id, reg: s.reg, houses: s.houses, left: s.jobs.length, moved: a[0] !== _sum()[0] }; }, town);
        for (const [t, reg] of [['vila_real', 'temperado'], ['invernia', 'gelo'], ['porto_mares', 'litoral'], ['oasis', 'oasis']]) { const r = await see(t); ok(r.map === 'casa' && r.id === t && r.reg === reg && r.houses > 0 && !r.left && r.moved, 'casa em ' + t + ' mostra ' + reg + ' com vida ' + JSON.stringify(r)); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'casa_' + t + '.png') }); } }
        const night = await page.evaluate(async () => { const a = _sum()[1]; Env.setDebugFrac(0); await new Promise((r) => setTimeout(r, 400)); const b = _sum()[1]; return [a, b]; }); ok(night[1] < night[0] * 0.75, 'de noite a vista escurece ' + night.map((x) => x.toFixed(0)));
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'casa_noite.png') });
        const cas = await page.evaluate(async () => { Env.setDebugFrac(0.5); switchMap('castelo_real', 818, 300); await new Promise((r) => setTimeout(r, 1200)); const s = WindowView.scene(), a = _sum()[0]; await new Promise((r) => setTimeout(r, 700)); return { id: WindowView.place().id, garden: s.garden, left: s.jobs.length, moved: a !== _sum()[0] }; });
        ok(cas.id === 'vila_real' && ['fountain', 'statue', 'flowerarch', 'flowerbed'].every((k) => cas.garden.includes(k)) && !cas.left && cas.moved, 'castelo mostra o jardim com as peças que existem nele ' + JSON.stringify(cas)); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'castelo.png') });
        const all = await page.evaluate(() => { const n = {}, slow = []; Object.keys(gameMaps).forEach((id) => { const m = gameMaps[id]; if (id === 'casa') return; const s = WindowView._sceneOf({ id, map: m, x: m.width / 2, y: m.height / 2 }); while (s.jobs.length) { const t = performance.now(); s.jobs.shift()(); slow.push(performance.now() - t); } for (const f of [0, 0.25, 0.5]) { Env.setDebugFrac(f); WindowView._paint(s, 5 + f); } n[s.reg] = 1; }); Env.setDebugFrac(0.5); slow.sort((a, b) => a - b); return { regs: Object.keys(n).length, med: slow[slow.length >> 1], p95: slow[fl(slow.length * 0.95)] }; function fl(v) { return Math.floor(v); } });
        ok(all.regs > 15, all.regs + ' regiões desenham; preparar uma casa: mediana ' + all.med.toFixed(1) + ' ms, 95% até ' + all.p95.toFixed(1) + ' ms');
        const cost = await page.evaluate(async () => {
            await new Promise((r) => setTimeout(r, 300)); const V = WindowView, s = V.scene(), g = s.g, real = g.drawImage; let n = 0; g.drawImage = function (c) { if (c === s.land) n++; return real.apply(this, arguments); }; const t0 = performance.now(); let fr = 0; while (performance.now() - t0 < 2000) { draw(); fr++; await new Promise((r) => requestAnimationFrame(r)); } const per = n / ((performance.now() - t0) / 1000); g.drawImage = real;
            const t = performance.now(); for (let i = 0; i < 400; i++) V._paint(s, i / 10); g.getImageData(0, 0, 1, 1); return { per, ms: (performance.now() - t) / 400 };
        });
        ok(cost.per <= 10.6 && cost.per > 1 && cost.ms < 2, 'cena refeita ' + cost.per.toFixed(1) + 'x por segundo, ' + cost.ms.toFixed(3) + ' ms cada');
        const tilt = await page.evaluate(async () => { const sig = () => JSON.stringify(gameMaps.castelo_real.entities.filter((o) => o.type === 'decor')), w = sig(); Tilt.set('tilt'); for (const m of [['castelo_real', 818, 300], ['casa', 438, 300]]) { switchMap(m[0], m[1], m[2]); await new Promise((r) => setTimeout(r, 400)); } Tilt.set('flat'); switchMap('vila_real', 900, 700); draw(); return [WindowView.place(), w === sig()]; });
        ok(tilt[0] === null && tilt[1], 'câmera inclinada, mapa aberto sem vista e mundo sem mudança'); ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
