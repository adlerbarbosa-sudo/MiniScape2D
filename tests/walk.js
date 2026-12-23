'use strict';
/* Teste do andar (public/pixelhum.js, pixelhook.js, tilt.js). Uso: node tests/walk.js   (precisa do playwright, como o smoke.js)
   Confere: de frente e de costas a passada tem 8 quadros e mexe tanto quanto a de lado, parado não muda, o boneco do jogador não treme na tela
   andando em nenhum eixo e o chão da câmera inclinada entra em pixel inteiro, cobrindo a tela toda. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-walk-')), port = 3800 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.vila_real; } catch (e) { return false; } }, null, { timeout: 30000 });
        const w = await page.evaluate(() => {   // folha da passada: quantos quadros diferentes e quanto muda, por distância andada
            const c = document.createElement('canvas'); c.width = c.height = 120; const g = c.getContext('2d', { willReadFrequently: true }), o = {};
            for (const v of ['side', 'front', 'back']) for (const mv of [1, 0]) {
                const seen = new Set(); let prev = null, dif = 0, turns = 0;
                for (let i = 0; i <= 32; i++) { g.clearRect(0, 0, 120, 120); Art.drawLook(g, 60, 100, Art.defaultLook(), v, { mv, ph: i * Math.PI / 16 + 0.01, t: 1 }); const d = g.getImageData(0, 0, 120, 120).data; seen.add(d.join()); if (prev) { let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - prev[k]) + Math.abs(d[k + 1] - prev[k + 1]) + Math.abs(d[k + 2] - prev[k + 2]) + Math.abs(d[k + 3] - prev[k + 3]) > 24) n++; dif += n; if (n) turns++; } prev = d; }
                o[v + mv] = { n: seen.size, dif, turns };
            } return o;
        });
        ok(w.front1.n === 8 && w.back1.n === 8, 'frente e costas com 8 quadros (' + w.front1.n + ', ' + w.back1.n + ')');
        ok(w.front1.dif > w.side1.dif * 0.8 && w.back1.dif > w.side1.dif * 0.8, 'movimento por passada: lado ' + w.side1.dif + ', frente ' + w.front1.dif + ', costas ' + w.back1.dif);
        ok(w.front0.n === 1 && w.back0.n === 1, 'parado não mexe as pernas');
        const r = await page.evaluate(async () => {
            const m = gameMaps.vila_real, cx = m.width >> 1, cy = m.height >> 1, raf = window.requestAnimationFrame, out = {}; switchMap('vila_real', cx, cy); await new Promise((f) => setTimeout(f, 2000)); window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 60));
            const D = Art.drawPlayer, own = ctx.drawImage; let on = false, at = [];
            Art.drawPlayer = function (c, x, y, f, a, e, n, main) { on = !!main; try { return D.apply(this, arguments); } finally { on = false; } };
            ctx.drawImage = function (im, x, y) { if (on) { const t = ctx.getTransform(); at.push([t.e, t.f]); } return own.apply(ctx, arguments); };
            for (const mode of ['flat', 'tilt']) for (const ax of [0, 1]) {
                Tilt.set(mode); const P = []; for (let i = 0; i < 24; i++) { player.x = player.destX = renderPX = cx + (ax ? 0 : i * 1.3); player.y = player.destY = renderPY = cy + (ax ? i * 1.3 : 0); at = []; draw(); P.push(at[0]); }
                out[mode + 'xy'[ax]] = Math.max(...[0, 1].map((k) => Math.max(...P.map((p) => p[k])) - Math.min(...P.map((p) => p[k]))));
            }
            Tilt.set('flat'); const M = Pets.mountOf; Pets.mountOf = (it) => (it.isMain ? 'cav_marrom' : null); const PM = PetArt.mount; let mt = null; PetArt.mount = function (c, k, x, y) { const t = c.getTransform(); mt = [t.e + Math.round(x), t.f + Math.round(y)]; return PM.apply(this, arguments); };
            const Q = []; for (let i = 0; i < 24; i++) { renderPX = cx + i * 1.3; renderPY = cy + i * 0.9; draw(); Q.push(mt); } out.mount = Q[0] ? Math.max(...[0, 1].map((k) => Math.max(...Q.map((p) => p[k])) - Math.min(...Q.map((p) => p[k])))) : 99; Pets.mountOf = M; PetArt.mount = PM;
            delete ctx.drawImage; Art.drawPlayer = D; const T = []; let fill = true;
            for (let i = 0; i < 12; i++) { renderPX = cx + i * 0.37; renderPY = cy + i * 0.61; ctx.clearRect(0, 0, 9999, 9999); Tilt.frame(ctx, canvas, getCameraOffset(), canvas._lw, canvas._lh, {}); Tilt.ground(ctx, (g) => { const t = g.getTransform(); T.push(t.e, t.f); g.fillStyle = '#ff0000'; g.fillRect(0, 0, m.width, m.height); });
                for (const p of [[0, 0], [canvas.width - 1, 0], [0, canvas.height - 1], [canvas.width - 1, canvas.height - 1]]) if (ctx.getImageData(p[0], p[1], 1, 1).data[0] < 250) fill = false; }
            out.int = T.every(Number.isInteger); out.fill = fill; window.requestAnimationFrame = raf; return out;
        });
        for (const k of ['flatx', 'flaty', 'tiltx', 'tilty']) ok(r[k] < 0.05, 'boneco firme na tela, ' + k + ': ' + r[k].toFixed(2) + ' px');
        ok(r.mount < 0.05, 'montaria firme na tela: ' + r.mount.toFixed(2) + ' px');
        ok(r.int && r.fill, 'chão inclinado em pixel inteiro e até as bordas da tela'); ok(!errs.length, 'sem erro de desenho ' + errs.slice(0, 3).join(' | '));
    } finally { await browser.close(); const end = new Promise((f) => srv.once('exit', f)); srv.kill(); await end; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
