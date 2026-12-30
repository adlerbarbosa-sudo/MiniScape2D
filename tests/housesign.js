'use strict';
/* Teste da plaquinha com o nick do dono (public/housesign.js). Uso: node tests/housesign.js   (precisa do playwright, como o smoke.js)
   Confere: definir o dono mostra a plaquinha com o nick como foi criado, tirar o dono a esconde, nome que não existe é avisado, ela balança,
   fica à frente da própria casa e atrás de quem está na rua, não recebe clique, funciona nas duas câmeras e não pesa. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-placa-')), port = 3800 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/Draw Error|\[tilt\]/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!(gameMaps.vila_real && gameMaps.vila_real.c9); } catch (e) { return false; } }, null, { timeout: 30000 });
        await page.evaluate(() => {
            switchMap('vila_real', 1000, 760); const E = gameMaps.vila_real.entities, h = E.find((o) => o.type === 'house' && o.style === 'cottage' && o.active !== false), k = h.w / 104;
            window._casaT = h; const d = { id: 987654, type: 'house_door', name: 'Casa', owner: '', x: Math.round(h.x + 52 * k - 22), y: Math.round(h.y + h.h - 44), w: 44, h: 44, active: true }; E.push(d); switchMap('vila_real', d.x + 10, d.y + 90);
            Object.defineProperty(window, '_d', { get: () => gameMaps.vila_real.entities.find((o) => o && o.id === 987654) }); window._seen = () => { const r = HouseSign.draw, l = []; HouseSign.draw = function (c, o) { const n = c.drawImage; let hit = 0; c.drawImage = function () { hit++; return n.apply(c, arguments); }; try { r.apply(this, arguments); } finally { delete c.drawImage; } if (hit) l.push(o.owner); }; draw(); HouseSign.draw = r; return l; };
        });
        await page.waitForTimeout(1500);
        const set = async (n) => { await page.evaluate(() => World2.editDoor(_d)); await page.fill('#hd-owner', n); await page.click('#hd-ok'); await page.waitForTimeout(500); return page.evaluate(() => ({ owner: _d.owner, seen: _seen() })); };
        ok(!(await page.evaluate(() => _seen())).length, 'porta sem dono não tem plaquinha');
        let r = await set('aDmIn'); ok(r.owner === 'Admin' && r.seen.join() === 'Admin', 'dono definido: plaquinha com o nick certo ' + JSON.stringify(r));
        r = await set('NaoExiste9'); ok(/Não existe/.test(await page.evaluate(() => document.body.innerText)), 'nome que não existe é avisado');
        r = await set(''); ok(!r.seen.length, 'sem dono de novo: a plaquinha some'); await set('Admin');
        const s = await page.evaluate(() => {
            const o = {}, ang = (t) => { let a = null; const c = { save() { }, restore() { }, translate() { }, rotate(v) { a = v; }, drawImage() { } }; HouseSign.draw(c, _d, t); return a; }, A = []; for (let t = 0; t < 12; t += 0.1) A.push(ang(t)); o.swing = Math.max(...A) - Math.min(...A); o.max = Math.max(...A.map(Math.abs)); o.jump = Math.max(...A.slice(1).map((v, i) => Math.abs(v - A[i])));
            const base = _casaT.y + _casaT.h, sy = HouseSign.sortY(_d); o.front = sy > base && sy < base + 1; const n = HouseSign.nail(_d); o.dbg = [sy, base, n, _d, currentMap, HouseSign.home(_d)]; o.above = n.y < _d.y && n.y > _casaT.y && n.x > _casaT.x && n.x < _casaT.x + _casaT.w;
            o.ents = gameMaps.vila_real.entities.filter((e) => e.type === 'house_door' && e.id === 987654).length; o.keys = Object.keys(_d).sort().join();
            o.tilt = {}; for (const m of ['flat', 'tilt']) { Tilt.set(m); o.tilt[m] = _seen().join(); } Tilt.set('flat');
            const c = document.createElement('canvas'); c.width = 1280; c.height = 800; const g = c.getContext('2d'); g.translate(640 - n.x, 400 - n.y); HouseSign.draw(g, _d, 0); const size = HouseSign._signs.size;
            /* custo: comparado, na mesma hora e na mesma máquina, com o navegador só pintando a mesma imagem girada. Assim máquina lenta não reprova e plaquinha pesada não passa */
            let im = null; HouseSign.draw({ save() { }, restore() { }, translate() { }, rotate() { }, drawImage(...a) { im = a; } }, _d, 0);
            const run = (f) => { const t0 = performance.now(); for (let i = 0; i < 1000; i++) f(i / 60); g.getImageData(0, 0, 1, 1); return (performance.now() - t0) / 1000; }, med = (l) => l.sort((a, b) => a - b)[l.length >> 1], ours = [], bare = [];
            for (let q = 0; q < 9; q++) { ours.push(run((t) => HouseSign.draw(g, _d, t))); bare.push(run((t) => { g.save(); g.translate(n.x, n.y); g.rotate(Math.sin(t * 1.6) * 0.1); g.imageSmoothingEnabled = true; g.drawImage(...im); g.restore(); })); }
            o.ms = med(ours); o.min = med(bare); o.cached = HouseSign._signs.size === size;
            for (let i = 0; i < 300; i++) HouseSign.draw(g, Object.assign({}, _d, { owner: 'Jogador' + i }), 0); o.cap = HouseSign._signs.size; return o;
        });
        ok(s.swing > 0.05 && s.max <= 0.1 && s.jump < 0.03, 'balança de leve, sem pulo ' + s.swing.toFixed(3)); ok(s.front && s.above, 'fica acima da porta, à frente da casa e atrás de quem está na rua' + (s.front && s.above ? '' : ' ' + JSON.stringify(s.dbg)));
        ok(s.ents === 1 && s.keys === 'active,h,id,name,owner,type,w,x,y', 'é só desenho: a porta continua igual no mundo salvo'); ok(s.tilt.flat === 'Admin' && s.tilt.tilt === 'Admin', 'aparece na câmera plana e na inclinada');
        ok(s.ms < s.min * 1.35 && s.cached && s.cap <= 80, 'leve: ' + s.ms.toFixed(4) + ' ms por plaquinha (só pintar a imagem: ' + s.min.toFixed(4) + '), desenho guardado'); ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
