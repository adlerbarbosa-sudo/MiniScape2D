'use strict';
/* Teste das árvores e arbustos enraizados no terreno (public/rooted.js). Uso: node tests/rooted.js   (precisa do playwright, como o smoke.js)
   Confere: cada terreno dá um pé diferente e a divisa mistura os dois lados; a cor lida é a do chão desenhado; pintar outro chão embaixo muda a
   planta; peça nova posta com clique já sai enraizada; mundo salvo, colisão e Modo Clássico não mudam; as peças ficam guardadas e o quadro não pesa. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-root-')), port = 4100 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[art\]|\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.campos; } catch (e) { return false; } }, null, { timeout: 30000 });
        await page.evaluate(async () => { const wait = (ms) => new Promise((q) => setTimeout(q, ms)); for (let i = 0, k = 0; i < 200 && k < 4; i++) { k = window._worldHold > 0 || Object.keys(Biomes.pending(gameMaps)).length > 0 ? 0 : k + 1; await wait(200); } });   // o primeiro login do admin ainda remonta a vegetação

        const a = await page.evaluate(async () => {
            const wait = (ms) => new Promise((q) => setTimeout(q, ms)), cols = ['#4a6b2d', '#cdb57a', '#c9d8e5', '#5c4033', '#7f8c8d', '#4a3e34'], E = []; let id = 5000; Env.setDebugFrac(0.5); Env.forceWeather('clear');
            cols.forEach((c, i) => { if (i) E.push({ id: 100 + i, type: 'paint', name: 'Chão', color: c, x: 40 + (i % 3) * 400, y: 80 + (i > 2 ? 360 : 0), w: 400, h: 360, active: true }); });
            const S = cols.map((c, i) => { const X = 40 + (i % 3) * 400, Y = 80 + (i > 2 ? 360 : 0), t = { id: 7000, type: 'tree', tk: 'oak', name: 'Oak Tree', x: X + 60, y: Y + 60, w: 76, h: 96, hp: 3, maxHp: 3, active: true }, b = { id: 7001, type: 'decor', kind: 'bush', name: 'Arbusto', x: X + 220, y: Y + 120, w: 47, h: 36, active: true }; E.push(t, b); return [t, b]; });
            const edge = { id: 7000, type: 'tree', tk: 'oak', name: 'Oak Tree', x: 440 - 38, y: 300, w: 76, h: 96, hp: 3, maxHp: 3, active: true }, stump = { id: id++, type: 'tree', tk: 'oak', x: 300, y: 300, w: 76, h: 96, hp: 0, maxHp: 3, active: false }; E.push(edge, stump);
            gameMaps.teste_raiz = { id: 'teste_raiz', name: 'Teste', color: '#4a6b2d', width: 1300, height: 860, entities: E, spawn: { x: 640, y: 420 }, ed: 1, env: 'open' }; const before = JSON.stringify(E), hits = JSON.stringify(E.map((o) => (o.type === 'paint' ? 0 : getHitbox(o)))); Tilt.set('flat'); switchMap('teste_raiz', 640, 420); for (let i = 0; i < 60 && !Rooted.has(S[1][0]); i++) await wait(100); await wait(1200); draw();
            const foot = (o) => { const n = Rooted._look(o); return Rooted._patch(n).c.toDataURL() + Rooted._front(n).c.toDataURL(); }, crown = (o) => { const c = document.createElement('canvas'); c.width = 160; c.height = 160; const g = c.getContext('2d'); g.translate(40 - o.x, 40 - o.y); (o.type === 'tree' ? Art.drawTree : Art.drawDecor)(g, o, 0); return c.toDataURL(); };
            const r = { kinds: S.map((q) => Rooted._look(q[0]).T[0].kind).join(), tree: new Set(S.map((q) => foot(q[0]))).size, bush: new Set(S.map((q) => foot(q[1]))).size, crown: crown(S[0][1]) !== crown(S[1][1]) && crown(S[2][1]) !== crown(S[0][1]) && crown(S[2][0]) !== crown(S[0][0]), side: Rooted._look(edge).T.slice(1, 3).map((t) => t.kind).join(), stump: Rooted.has(stump) };
            r.same = before === JSON.stringify(E.map((o) => { const q = Object.assign({}, o); Object.keys(q).forEach((k) => { if (k[0] === '_') delete q[k]; }); return q; })) && hits === JSON.stringify(E.map((o) => (o.type === 'paint' ? 0 : getHitbox(o))));
            const was = foot(S[0][0]); E.unshift({ id: 199, type: 'paint', name: 'Chão', color: '#c9d8e5', x: 60, y: 90, w: 200, h: 200, active: true }); draw(); r.repaint = Rooted._look(S[0][0]).T[0].kind === 'snow' && foot(S[0][0]) !== was; E.shift(); draw();
            const real = Rooted._size(); for (let i = 0; i < 20; i++) { draw(); await wait(30); } r.grow = Rooted._size() - real; PX.set(false); draw(); r.classic = Rooted.has(S[0][0]) || !!Rooted.tone(S[0][0]); PX.set(null); draw(); r.back = Rooted.has(S[0][0]); return r;
        });
        ok(a.kinds === 'grass,sand,snow,dirt,stone,ash', 'terreno lido embaixo de cada árvore: ' + a.kinds); ok(a.tree === 6 && a.bush === 6, 'a mesma árvore e o mesmo arbusto saem com um pé para cada terreno (' + a.tree + ' e ' + a.bush + ' de 6)');
        ok(a.crown, 'a folhagem puxa para a cor do chão e ganha neve na neve'); ok(a.side === 'grass,sand', 'na divisa, cada lado segue o seu terreno (' + a.side + ')'); ok(a.stump, 'toco de árvore cortada continua enraizado');
        ok(a.same, 'nada gravado nas peças e mesma colisão'); ok(a.repaint, 'pintar neve embaixo da árvore muda o pé dela na hora'); ok(a.grow === 0, 'peça pronta fica guardada, não é pintada de novo'); ok(!a.classic && a.back, 'Modo Clássico segue com o desenho antigo');

        for (const cam of ['flat', 'tilt']) {   // clique de verdade no editor
            await page.evaluate((c) => { Tilt.set(c); switchMap('teste_raiz', 640, 420); if (!isDevBuildMode) toggleDevBuild(); MapEdit.setMode('put'); setDevObj('tree_pine', document.createElement('div')); }, cam); await page.waitForTimeout(500);
            const n0 = await page.evaluate(() => gameMaps.teste_raiz.entities.length), y = cam === 'flat' ? 330 : 350; const s = await page.evaluate((p) => { draw(); const r = canvas.getBoundingClientRect(), c = getCameraOffset(); let q = { x: p[0] + c.x, y: p[1] + c.y }; if (Tilt.on()) q = Tilt.proj(p[0], p[1]); return [r.left + q.x * r.width / (canvas._lw || canvas.width), r.top + q.y * r.height / (canvas._lh || canvas.height)]; }, [720, y]);
            await page.mouse.move(s[0], s[1]); await page.waitForTimeout(150); const gh = await page.evaluate(() => { draw(); return MapEdit.ghosts().some((g) => Rooted.has(g)); }); await page.mouse.click(s[0], s[1]); await page.waitForTimeout(200);
            const p = await page.evaluate((n) => { const E = gameMaps.teste_raiz.entities, o = E[E.length - 1]; toggleDevBuild(); draw(); return { n: E.length - n, has: Rooted.has(o), t: o.type }; }, n0); ok(gh && p.n === 1 && p.has && p.t === 'tree', cam + ': a visão fantasma e a árvore nova já saem enraizadas');
        }

        /* mapas do jogo: a cor lida é a que aparece no chão (com as manchas do bioma vizinho) */
        const c = await page.evaluate(() => ['vila_real', 'savana_dourada', 'praia_naufragios', 'estrada_areias', 'tundra_uivos'].map((id) => {
            const m = gameMaps[id], W = m.width, H = m.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = m.color; g.fillRect(0, 0, W, H); Biomes.ground(g, m, 0, 0, W, H, (x, k, col) => col);   // o mesmo desenho das manchas, em cor lisa
            NatGroup.frame(m, []); const P = m.entities.filter((o) => o && o.type === 'paint'); let n = 0, bad = 0, near = 0; for (const o of m.entities) if (o && Rooted.is(o)) {
                const x = Math.floor(o.x + (o.w || 76) / 2), y = Math.floor(o.y + (o.h || 96) - 3); if (x < 80 || y < 80 || x > W - 80 || y > H - 80 || P.some((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)) continue;
                const d = g.getImageData(x, y, 1, 1).data, v = parseInt(NatGroup.terrain(x, y).col.slice(1), 16), off = (q) => Math.hypot(d[0] - (q >> 16 & 255), d[1] - (q >> 8 & 255), d[2] - (q & 255)), other = Biomes.zones(m).map((z) => parseInt(z.color.slice(1), 16)).concat(parseInt(m.color.slice(1), 16)); n++; if (off(v) > Math.min(...other.map(off)) + 25) bad++; if (v !== parseInt(m.color.slice(1), 16)) near++;
            } return [id, n, bad, near];
        }));
        ok(c.every((q) => q[2] <= q[1] * 0.1) && c.some((q) => q[3] > 3), 'a cor lida é a do chão desenhado (' + c.map((q) => q[0] + ': ' + (q[1] - q[2]) + ' de ' + q[1]).join(', ') + ')');

        const s = await page.evaluate(async () => {
            const wait = (ms) => new Promise((q) => setTimeout(q, ms)), R = Rooted; Tilt.set('tilt'); switchMap('silvaluz', 900, 800); await wait(3500); const t = (on) => { window.Rooted = on ? R : null; draw(); const L = []; for (let i = 0; i < 15; i++) { const s = performance.now(); draw(); ctx.getImageData(0, 0, 1, 1); L.push(performance.now() - s); } return L.sort((p, q) => p - q)[7]; };
            const A = [], B = []; t(1); t(0); for (let i = 0; i < 4; i++) { A.push(t(0)); B.push(t(1)); } window.Rooted = R; return { off: Math.min(...A), on: Math.min(...B), size: R._size() };
        });
        ok(s.on < s.off * 1.3 + 2 && s.size <= 420, 'não pesa na mata fechada: ' + s.on.toFixed(1) + ' ms por quadro (' + s.off.toFixed(1) + ' sem isto), ' + s.size + ' pedaços guardados');
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); for (const cam of ['flat', 'tilt']) { await page.evaluate((c) => { Tilt.set(c); switchMap('teste_raiz', 640, 420); }, cam); await page.waitForTimeout(3000); await page.screenshot({ path: path.join(SHOTS, 'raiz_' + cam + '.png') }); } }
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs[0] : ''));
    } catch (e) { ok(false, 'o teste parou: ' + (e.stack || e)); }
    finally { await browser.close(); srv.kill(); await new Promise((r) => (srv.exitCode !== null || srv.signalCode ? r() : srv.once('exit', r))); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
