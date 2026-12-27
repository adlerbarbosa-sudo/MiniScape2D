'use strict';
/* Além da borda do mapa (public/scenery.js e a trava de public/tilt.js). Uso: node tests/scenery.js   (precisa do playwright, como o smoke.js) */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function junctions() {   // a estrada de um lado encontra a do outro, e os dois mapas concordam
    const bad = []; let n = 0; Object.keys(gameMaps).forEach((id) => {
        const m = gameMaps[id]; if (!m.id) m.id = id; if (!Scenery.on(m)) return; const L = Scenery.around(m);
        (m.edges || []).forEach((e) => {
            const p = L.find((q) => q.id === e.to && q.d === e.d); if (!p) { bad.push(id + ' sem ' + e.to); return; } n++; const hz = e.d === 'e' || e.d === 'w', c = (e.ta + e.tb) / 2 + (hz ? p.dy : p.dx); if (Math.abs(c - (e.a + e.b) / 2) > 2) bad.push(id + ' > ' + e.to + ' desalinhado ' + c);
            const back = Scenery.around(gameMaps[e.to]).find((q) => q.id === id && Math.abs(q.dx + p.dx) < 3 && Math.abs(q.dy + p.dy) < 3); if (!back) bad.push(id + ' > ' + e.to + ' não bate na volta');
        });
    }); return { bad, n };
}
function camera() {   // em toda a beira, nas duas câmeras: o jogador inteiro na tela
    const bad = [], W0 = canvas._lw, H0 = canvas._lh, V = { x: 0, y: 0, w: 0, h: 0 }; let n = 0, was = Tilt.mode(), map = currentMap; for (const [W, H] of [[W0, H0], [900, 500], [1700, 900]]) {
        canvas._lw = W; canvas._lh = H; Tilt.set('tilt'); for (const id of ['lumbridge', 'estrada_rei', 'trilha_elfica', 'navio_sombrio', 'campos', 'castelo_real', 'cripta_real']) {
            const m = gameMaps[id], w = m.width, h = m.height; currentMap = id; for (let i = 0; i <= 24; i++) for (const [x, y] of [[15 + (w - 30) * i / 24, 15], [15 + (w - 30) * i / 24, h - 15], [15, 15 + (h - 30) * i / 24], [w - 15, 15 + (h - 30) * i / 24]]) {
                renderPX = player.x = x; renderPY = player.y = y; const o = getCameraOffset(); Tilt.frame(ctx, canvas, o, W, H, V); const p = Tilt.proj(x, y + 8); n++; const wall = !Scenery.on(m); if (p.y < 40 || p.y > H + (wall ? 12 : 0) || (!wall && (p.x < 20 || p.x > W - 20))) bad.push([id, Math.round(x), Math.round(y), Math.round(p.x), Math.round(p.y), W + 'x' + H].join());
                if (wall && w > W * 1.4 && h > H * 1.4 && V.y + V.h > h + 8) bad.push(id + ' mostra o escuro embaixo');
            }
        }
    } canvas._lw = W0; canvas._lh = H0; currentMap = map; Tilt.set(was); return { bad, n };
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-cenario-')), port = 3600 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = []; const show = (r, name) => ok(!r.length, name + (r.length ? ' (' + r.length + '): ' + r.slice(0, 8).join(' | ') : ''));
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1500, height: 800 } }); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/401|404|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.addInitScript(() => localStorage.setItem('ms_quality', '2')); await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.click('.login-box button[type=submit]');
        await page.waitForFunction(() => { try { return !window._worldHold && gameLoopStarted && gameMaps.deserto && gameMaps.deserto.c12; } catch (e) { return false; } }, null, { timeout: 60000 });
        await page.evaluate(() => { Env.setDebugFrac(0.5); Env.forceWeather('clear'); setInterval(() => { player.stats.hp = player.stats.maxHp; }, 30); });
        const j = await page.evaluate(junctions); show(j.bad, j.n + ' passagens emendadas nos dois sentidos'); const c = await page.evaluate(camera); show(c.bad, 'jogador sempre na tela na beira dos mapas (' + c.n + ' pontos)');
        const ready = () => page.waitForFunction(() => { const s = Scenery._state(); return !s || (!s.wantC && !s.wantP); }, null, { timeout: 40000 }).then(() => true, () => false);
        const go = async (m, x, y, cam) => { await page.evaluate(([m, x, y, cam]) => { Tilt.set(cam); switchMap(m, x, y); }, [m, x, y, cam]); await page.waitForTimeout(700); const r = await ready(); await page.waitForTimeout(500); return r; };
        const before = await page.evaluate(() => { const f = () => JSON.stringify(Object.keys(gameMaps).map((id) => [id, gameMaps[id].entities.filter((o) => o && !['enemy', 'npc', 'ground_item', 'fire'].includes(o.type)).map((o) => [o.id, o.type, o.kind, o.x, o.y, o.w, o.h])])); window._sig = f; return f(); });
        const bad = [], late = []; for (const s of [['lumbridge', 60, 1200, 'tilt'], ['lumbridge', 2780, 60, 'tilt'], ['lumbridge', 60, 1900, 'tilt'], ['estrada_rei', 800, 350, 'flat'], ['estrada_rei', 800, 350, 'tilt'], ['trilha_elfica', 350, 700, 'tilt'], ['passo_gelado', 60, 60, 'tilt'], ['deserto', 1940, 1340, 'tilt']]) {
            if (!await go(...s)) late.push(s.join()); const dark = await page.evaluate(() => { draw(); const q = document.createElement('canvas'); q.width = 300; q.height = 200; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, 300, 200); const d = g.getImageData(0, 0, 300, 200).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 24) n++; return n / 60000; }); if (dark > 0.02) bad.push(s.join() + ' ' + (dark * 100).toFixed(1) + '%');
        }
        show(bad, 'nenhum fundo preto além da borda'); show(late, 'o cenário termina de montar');
        const priv = await page.evaluate(() => { const L = Scenery._state().all.list; return L.filter((e) => ['enemy', 'npc', 'ground_item', 'house_door', 'portal', 'fire', 'fishing_spot'].includes(e.o.type) || e.o.hf).length; }); ok(!priv, 'nada de monstro, morador, item no chão ou plaquinha de dono no cenário');
        const cost = await page.evaluate(async () => { Tilt.set('tilt'); Scenery._drop(); const v = [], st = Scenery.step; Scenery.step = (ms) => { const t = performance.now(); st(ms); v.push(performance.now() - t); }; switchMap('lumbridge', 60, 700); await new Promise((r) => setTimeout(r, 6000)); Scenery.step = st; v.sort((a, b) => a - b); return [v[Math.floor(v.length * 0.95)], v[v.length - 1]]; });
        ok(cost[0] < 20, 'montar não engasga: 95% dos quadros em até ' + cost[0].toFixed(1) + ' ms, o pior ' + cost[1].toFixed(1) + ' ms (sem placa de vídeo)');
        const click = await page.evaluate(async () => { switchMap('estrada_rei', 800, 200); await new Promise((r) => setTimeout(r, 1500)); const b = canvas.getBoundingClientRect(), x = b.left + b.width * 0.7, y = b.top + 6; for (const t of ['mousedown', 'mouseup', 'click']) canvas.dispatchEvent(new MouseEvent(t, { clientX: x, clientY: y, bubbles: true, button: 0 })); await new Promise((r) => setTimeout(r, 2500)); return { map: currentMap, x: player.x, y: player.y, t: player.actionTarget ? 1 : 0 }; });
        ok(click.map === 'estrada_rei' && click.y >= 15 && !click.t, 'clicar no cenário não pega nada nem tira o jogador do mapa (' + [click.map, Math.round(click.x), Math.round(click.y)].join() + ')');
        ok(before === await page.evaluate(() => _sig()), 'o mundo não muda'); show([...new Set(errs)], 'sem erros na página');
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
