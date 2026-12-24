'use strict';
/* Teste dos móveis com volume na câmera inclinada (public/tiltfurn.js). Uso: node tests/tiltfurn.js   (precisa do playwright, como o smoke.js)
   Confere: cada móvel desenha com volume em todas as cores e tamanhos, sem erro; a borda de estante e janela sai reta, sem degraus;
   a câmera plana não usa este desenho; posição, colisão e mundo ficam iguais. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-tf-')), port = 4400 + Math.floor(Math.random() * 90), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto(base + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.castelo_real; } catch (e) { return false; } }, null, { timeout: 40000 });
        const r = await page.evaluate(() => {
            const o = { bad: [], n: 0 }, kinds = Object.keys(CATALOG.DECOR).filter((k) => TiltFurn.has({ type: 'decor', kind: k })); o.kinds = kinds.length; Tilt.set('tilt'); switchMap('castelo_real', 1680, 1700); draw(); player.y = renderPY = 2600;   // longe das peças: na frente do jogador elas ficam translúcidas
           
            const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const g = c.getContext('2d', { willReadFrequently: true }), X = Tilt.S.cx - Tilt.S.off.x, Y = Tilt.S.cy - Tilt.S.off.y;
            const paint = (e) => { let q = []; for (let i = 0; i < 400 && !q.length; i++) { TiltFurn.prep(e, 1e4); TiltWalls.queue(q, e, e.y + e.h); } if (!q.length) return -1; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.save(); q[0].fn(g); g.restore(); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 200) n++; return n; };
            for (const k of kinds) { const d = CATALOG.DECOR[k]; for (let v = 0; v <= (d.nv || 3); v++) for (const s of [1, 1.3, 1.8]) for (const dx of v ? [-300] : [-300, 0, 260]) { const e = { type: 'decor', kind: k, id: 7, v, x: X + dx - d.w / 2, y: Y - 40, w: Math.round(d.w * s), h: Math.round(d.h * s), active: true }, was = JSON.stringify(e); let n; try { n = paint(e); } catch (x) { o.bad.push(k + v + ': ' + x.message); continue; } o.n++; if (n < d.w * d.h * 0.1) o.bad.push(k + ' v' + v + ' x' + s + ' vazio ' + n); if (JSON.stringify(e) !== was) o.bad.push(k + ' mudou a peça'); } }
            // borda esquerda da estante longe do meio: anda aos poucos de uma linha para a outra
            paint({ type: 'decor', kind: 'bookcase', id: 7, x: X - 380, y: Y - 60, w: 94, h: 120, active: true }); const d = g.getImageData(0, 0, c.width, c.height).data, L = []; for (let y = 0; y < c.height; y++) { let x = 0; while (x < c.width && d[(y * c.width + x) * 4 + 3] < 250) x++; if (x < c.width) L.push(x); }
            const k = c.width / canvas._lw, mid = L.slice(Math.round(L.length * 0.3), Math.round(L.length * 0.85)); o.step = Math.max(...mid.slice(1).map((x, i) => Math.abs(x - mid[i]))) / k; o.rows = L.length;
            const E = gameMaps.castelo_real.entities, w0 = JSON.stringify(E.filter((e) => e.type === 'decor')); let n = 0; const real = TiltFurn.queue; TiltFurn.queue = function () { const a = real.apply(this, arguments); if (a) n++; return a; };
            for (let i = 0; i < 60; i++) { player.x = renderPX = 830; player.y = renderPY = 420; draw(); } o.tilt = n; n = 0; Tilt.set('flat'); draw(); o.flat = n; TiltFurn.queue = real; o.same = w0 === JSON.stringify(E.filter((e) => e.type === 'decor')); return o;
        });
        ok(r.kinds >= 25 && !r.bad.length, r.kinds + ' móveis com volume, ' + r.n + ' desenhos sem erro ' + r.bad.slice(0, 6).join(' | ')); ok(r.rows > 60 && r.step <= 2.5, 'a borda da estante é reta, sem degraus (maior passo ' + r.step.toFixed(1) + ' px)');
        ok(r.tilt > 0 && r.flat === 0, 'só a câmera inclinada usa este desenho (' + r.tilt + ' / ' + r.flat + ')'); ok(r.same, 'posição, tamanho e mundo iguais'); ok(!errs.length, 'sem erros na página ' + errs.slice(0, 3).join(' | '));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); await new Promise((r) => { srv.once('exit', r); setTimeout(r, 3000); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
