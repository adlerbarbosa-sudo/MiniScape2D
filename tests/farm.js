'use strict';
/* Teste das plantações no chão (public/farmground.js). Uso: node tests/farm.js   (precisa do playwright, como o smoke.js)
   Confere: canteiro e horta são desenhados com o chão (nunca em pé), nas duas câmeras e nos dois estilos; crescer não refaz os
   blocos do chão; o clique acerta o canteiro na câmera inclinada; mundo intacto; custo por quadro. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-farm-')), port = 3900 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.campos; } catch (e) { return false; } }, null, { timeout: 30000 });
        /* cada canteiro com uma planta e uma fase: k = quanto já cresceu (null = vazio) */
        await page.evaluate(() => { window.sow = (id, f) => { const C = Content.CROPS, N = Object.keys(C); player.farm = player.farm || {}; gameMaps[id].entities.filter((o) => o && o.type === 'farm_plot').forEach((o, i) => { const q = f(i, N); if (!q) delete player.farm[o.id]; else player.farm[o.id] = { crop: q[0], at: Date.now() - q[1] * C[q[0]].secs * 1000 }; }); }; });
        const r = await page.evaluate(async () => {
            const o = {}, wait = (ms) => new Promise((f) => setTimeout(f, ms)), P = gameMaps.campos.entities.filter((e) => e && e.type === 'farm_plot'), before = JSON.stringify(gameMaps.campos.entities.filter((e) => FarmGround.is(e)));
            for (let i = 0; i < 200 && !GroundWork.on; i++) await wait(100);   // o segundo plano que monta o chão ainda pode estar carregando
            /* "refeito" = um bloco pedido outra vez, ou o mapa mandado montar de novo. Bloco que ainda não tinha chegado não conta: numa máquina lenta o chão demora a completar */
            const gt = GroundWork.tile, gm = GroundWork.map, asked = new Set(), again = new Set(); let tiles = 0, ready = false, lastAsk = performance.now();
            GroundWork.map = function () { const g = gm.apply(this, arguments); if (ready) again.add(g); return g; };
            GroundWork.tile = function (g, x, y) { const k = [g, x, y].join(); if (again.has(g) || asked.has(k)) tiles++; asked.add(k); lastAsk = performance.now(); return gt.apply(this, arguments); };
            Tilt.set('tilt'); switchMap('campos', 1080, 1037); for (let i = 0; i < 100 && !(Art.paintsBaked && Art.paintsBaked()); i++) await wait(50); await wait(1500);
            const real = window.renderEntity; let up = 0; window.renderEntity = function (c, e) { if (FarmGround.is(e)) up++; return real.apply(this, arguments); };
            const at = Tilt.at; let stand = 0; Tilt.at = function (c, y) { if (P.some((q) => q.y + q.h === y)) stand++; return at.apply(this, arguments); };
            draw(); o.up = up; o.stand = stand; window.renderEntity = real; Tilt.at = at;
            for (let i = 0; i < 300 && (!asked.size || performance.now() - lastAsk < 1200); i++) await wait(100); o.quiet = performance.now() - lastAsk >= 1200; tiles = 0; ready = true;   // chão completo: já pediu os blocos e passou 1,2 s sem pedir mais nada
            const shot = () => { const q = P[4], s = Tilt.proj(q.x + q.w / 2, q.y + q.h / 2), d = ctx.getImageData(Math.round((s.x - 24) * Tilt.S.sx), Math.round((s.y - 16) * Tilt.S.sy), 48, 32).data; let g = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] + 8) g++; return g; };
            sow('campos', () => null); draw(); o.empty = shot(); for (const k of [0, 0.2, 0.5, 0.9, 1.1]) { sow('campos', (i, N) => [N[i % N.length], k]); draw(); await wait(120); } o.green = shot(); await wait(600); o.tiles = tiles; o.ground = GroundWork.on && asked.size > 0; GroundWork.tile = gt; GroundWork.map = gm;
            const q = P[4], s = Tilt.proj(q.x + q.w / 2, q.y + q.h / 2), w = Tilt.unproj(s.x, s.y); o.click = P.find((e) => w.x > e.x && w.x < e.x + e.w && w.y > e.y && w.y < e.y + e.h) === q;
            const med = (l) => l.sort((a, b) => a - b)[l.length >> 1], A = [], B = [], fd = FarmGround.draw; for (let i = 0; i < 60; i++) { FarmGround.draw = i % 2 ? fd : () => { }; const t = performance.now(); draw(); ctx.getImageData(0, 0, 1, 1); (i % 2 ? A : B).push(performance.now() - t); } FarmGround.draw = fd; o.com = med(A); o.sem = med(B);
            const t0 = performance.now(); PX.set(false); draw(); PX.set(true); draw(); PX.set(null); o.style = performance.now() - t0;
            o.same = before === JSON.stringify(gameMaps.campos.entities.filter((e) => FarmGround.is(e))); o.stats = FarmGround._stats(); return o;
        });
        ok(!r.up && !r.stand, 'canteiro nunca é desenhado em pé na câmera inclinada'); ok(r.green > r.empty + 60, 'plantas aparecem sobre a terra (' + r.empty + ' -> ' + r.green + ' pixels verdes)');
        ok(r.ground && r.quiet, 'o chão terminou de montar antes da conferência'); ok(r.tiles === 0, 'crescer e colher não refaz o chão (' + r.tiles + ' blocos refeitos)'); ok(r.click, 'clique na câmera inclinada cai no canteiro certo'); ok(r.same, 'desenhar não muda os canteiros do mapa');
        ok(r.com < r.sem * 1.15 + 1, 'não pesa: ' + r.sem.toFixed(1) + ' ms sem, ' + r.com.toFixed(1) + ' ms com');
        const maps = await page.evaluate(async () => { let n = 0; for (const id of Object.keys(gameMaps)) { const L = (gameMaps[id].entities || []).filter((o) => FarmGround.is(o)); if (!L.length) continue; n++; sow(id, (i, N) => [N[i % N.length], (i % 6) / 5]); for (const px of [true, false]) { PX.set(px); for (const m of ['tilt', 'flat']) { Tilt.set(m); switchMap(id, L[0].x + 80, L[0].y + 60); draw(); await new Promise((f) => setTimeout(f, 20)); } } } PX.set(null); return n; });
        ok(maps > 5 && !errs.length, maps + ' mapas com plantação desenham sem erro nas duas câmeras e nos dois estilos' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
        const ed = await page.evaluate(() => { const e = [], oe = console.error; console.error = (...a) => e.push(a.join(' ')); const g = MapEdit.ghosts, o = { id: 'x', type: 'farm_plot', name: 'Canteiro', x: player.x - 20, y: player.y - 90, w: 56, h: 46, active: true }; let n = 0; const dg = MapEdit.drawGhost; isDevBuildMode = true; MapEdit.ghosts = () => [o]; MapEdit.drawGhost = function () { n++; return dg.apply(this, arguments); }; try { Tilt.set('tilt'); draw(); } finally { isDevBuildMode = false; MapEdit.ghosts = g; MapEdit.drawGhost = dg; console.error = oe; } return { e, n }; });
        ok(ed.n === 1 && !ed.e.length, 'visão fantasma do editor deita no chão, uma vez só' + (ed.e.length ? ': ' + ed.e[0] : ''));
        if (SHOTS) {
            fs.mkdirSync(SHOTS, { recursive: true }); await page.evaluate(() => { sow('campos', (i, N) => (i === 7 ? null : [N[i % N.length], [1.1, 1.1, 0.5][Math.floor(i / 5)]])); });
            for (const s of [['campos', 1080, 1037, 'tilt', true], ['campos', 1080, 1037, 'flat', false], ['vila_alta', 0, 0, 'tilt', true], ['charneca_corvos', 0, 0, 'tilt', true], ['vila_real', 0, 0, 'tilt', true]]) {
                await page.evaluate((p) => { const L = gameMaps[p[0]].entities.filter((o) => FarmGround.is(o)); if (p[0] !== 'campos') sow(p[0], (i, N) => [N[i % N.length], 1.1]); PX.set(p[4]); Tilt.set(p[3]); switchMap(p[0], p[1] || L[0].x + 120, p[2] || L[0].y + 70); }, s); await page.waitForTimeout(1500);
                fs.writeFileSync(path.join(SHOTS, s[0] + '_' + s[3] + (s[4] ? '' : '_liso') + '.png'), Buffer.from((await page.evaluate(() => canvas.toDataURL())).split(',')[1], 'base64'));
            }
        }
    } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
