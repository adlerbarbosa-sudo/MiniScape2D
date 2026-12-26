'use strict';
/* Teste dos minérios, flores e caixas que se juntam (public/natgroup.js). Uso: node tests/natgroup.js   (precisa do playwright, como o smoke.js)
   Confere: colocando com cliques de verdade, a peça entra no grupo; cada grupo sai com um formato; o terreno muda a rocha; minerar um não
   esgota os outros; minerar no meio do grupo sem entrar nele; o vão do paredão é sólido e nada fica inalcançável nos mapas do jogo; mundo salvo intacto; abelhas e beija-flor só de dia. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-nat-')), port = 4500 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.campos; } catch (e) { return false; } }, null, { timeout: 30000 }); await page.waitForTimeout(1500);

        /* mapas do jogo: ninguém perde o caminho até um minério, portal ou morador */
        const reach = await page.evaluate(() => {
            const lost = []; let groups = 0, joined = 0; const hit = NatGroup.hit;
            for (const id of Object.keys(gameMaps)) {
                const m = gameMaps[id], E = m.entities || []; if (!E.some((o) => o && /^rock/.test(o.type || ''))) continue; const before = JSON.stringify(E.filter((o) => o && (/^rock/.test(o.type || '') || o.kind === 'flowers')));
                NatGroup.frame(m, []); NatGroup._state().rocks.forEach((g) => { if (g.G.length > 1) { groups++; joined += g.G.length; } }); const W = m.width || 800, H = m.height || 600;
                const walk = () => { const { cols, rows, grid } = pfBlockedFn(E, W, H), S = new Uint8Array(cols * rows), q = []; const P = E.filter((o) => o && o.type === 'portal').map((o) => [o.x + (o.w || 60) / 2, o.y + (o.h || 60) / 2]); if (m.spawn) P.push([m.spawn.x, m.spawn.y]); const c = W / cols; P.forEach((p) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = Math.floor(p[0] / c) + dx, y = Math.floor(p[1] / c) + dy, i = y * cols + x; if (x >= 0 && y >= 0 && x < cols && y < rows && !grid[i] && !S[i]) { S[i] = 1; q.push(i); } } }); while (q.length) { const i = q.pop(), x = i % cols; for (const j of [x ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (j >= 0 && j < S.length && !S[j] && !grid[j]) { S[j] = 1; q.push(j); } } return (o) => { const x0 = Math.floor((o.x - 22) / c), x1 = Math.ceil((o.x + (o.w || 30) + 22) / c), y0 = Math.floor((o.y - 22) / c), y1 = Math.ceil((o.y + (o.h || 30) + 22) / c); for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) if (S[y * cols + x]) return true; return false; }; };
                NatGroup.hit = (o, b) => b; const a = walk(); NatGroup.hit = hit; const b = walk(); E.forEach((o) => { if (o && (/^rock/.test(o.type || '') || ['portal', 'npc', 'fishing_spot', 'tree'].includes(o.type)) && a(o) && !b(o)) lost.push(id + ':' + o.type); });
                if (before !== JSON.stringify(E.filter((o) => o && (/^rock/.test(o.type || '') || o.kind === 'flowers')))) lost.push(id + ': mapa mudou');
            } return { lost, groups, joined };
        });
        ok(!reach.lost.length, 'mapas do jogo: nada fica inalcançável nem muda (' + reach.joined + ' minérios em ' + reach.groups + ' grupos)' + (reach.lost.length ? ': ' + reach.lost.slice(0, 5) : ''));

        await page.evaluate(() => {
            const cols = ['#4a6b2d', '#cdb57a', '#c9d8e5', '#5c4033', '#7f8c8d', '#4a3e34'], E = []; cols.forEach((c, i) => { if (i) E.push({ id: 100 + i, type: 'paint', name: 'Chão', color: c, x: 40 + (i % 3) * 400, y: 80 + (i > 2 ? 360 : 0), w: 400, h: 360, active: true }); });
            gameMaps.teste_nat = { id: 'teste_nat', name: 'Teste', color: '#4a6b2d', width: 1300, height: 860, entities: E, spawn: { x: 640, y: 760 }, ed: 1, env: 'open' }; Env.setDebugFrac(0.5); Env.forceWeather('clear');
            window.shape = (o) => { const r = NatGroup._row(o), c = r.sp.c, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = c.width + ':'; for (let x = 0; x < c.width; x++) { let y = 0; while (y < c.height && !d[(y * c.width + x) * 4 + 3]) y++; s += y + ','; } return s; };
        });
        const sc = (x, y) => page.evaluate((p) => { draw(); const r = canvas.getBoundingClientRect(), c = getCameraOffset(); let s = { x: p[0] + c.x, y: p[1] + c.y }; if (Tilt.on()) s = Tilt.proj(p[0], p[1]); return [r.left + s.x * r.width / (canvas._lw || canvas.width), r.top + s.y * r.height / (canvas._lh || canvas.height)]; }, [x, y]);
        for (const cam of ['flat', 'tilt']) {   // quatro minérios em linha, duas vezes, e quatro flores: cliques de verdade
            await page.evaluate((c) => { Tilt.set(c); switchMap('teste_nat', 330, 330); gameMaps.teste_nat.entities = gameMaps.teste_nat.entities.filter((o) => o.type === 'paint'); if (!isDevBuildMode) toggleDevBuild(); MapEdit.setMode('put'); }, cam); await page.waitForTimeout(500);
            const put = async (val, pts) => { await page.evaluate((v) => { const el = document.createElement('div'); setDevObj(v, el); }, val); for (const p of pts) { const s = await sc(...p); await page.mouse.move(s[0], s[1]); await page.waitForTimeout(40); await page.mouse.click(s[0], s[1]); } };
            await put('rock_copper', [0, 1, 2, 3].map((i) => [150 + i * 42, 200])); await put('rock_copper', [0, 1, 2, 3].map((i) => [150 + i * 42, 290])); await put('d_flowers', [[420, 390], [452, 394], [484, 388], [450, 414]]);
            const r = await page.evaluate(() => {
                const E = gameMaps.teste_nat.entities, R = E.filter((o) => o.type === 'rock_copper'), F = E.filter((o) => o.kind === 'flowers'); toggleDevBuild(); draw(); const A = R.filter((o) => o.y < 230), B = R.filter((o) => o.y >= 230), o = { n: [A.length, B.length, F.length], g: [NatGroup.of(A[0]).length, NatGroup.of(B[0]).length, NatGroup.of(F[0]).length] };
                o.diff = shape(A[0]) !== shape(B[0]); const im = (q) => { const c = NatGroup._row(q).sp.c; return c.toDataURL(); }, full = im(A[1]); A[1].active = false; o.dep = im(A[1]) !== full && im(A[0]) === full; const a = getHitbox(A[0]), b = getHitbox(A[1]), c = getHitbox(A[2]), d = getHitbox(A[3]); o.solid = d.x - (c.x + c.w) < 1; o.open = c.x - b.x > 0; A[1].active = true; o.solid = o.solid && getHitbox(A[1]).x - (getHitbox(A[0]).x + getHitbox(A[0]).w) < 1;
                o.keys = Object.keys(A[0]).filter((k) => !['id', 'x', 'y', 'w', 'h', 'active', 'type', 'name', 'hp', 'maxHp', 'color'].includes(k)); return o;
            });
            ok(r.n.join() === '4,4,4' && r.g.join() === '4,4,4', cam + ': colocados com cliques, 4 minérios e 4 flores viram um grupo cada (' + r.g + ')'); ok(r.diff, cam + ': dois grupos iguais no mapa têm formatos diferentes');
            ok(r.dep, cam + ': esgotar um minério troca só o desenho dele'); ok(r.solid, cam + ': o vão do paredão é sólido'); ok(!r.keys.length, cam + ': nada a mais gravado na peça' + (r.keys.length ? ': ' + r.keys : ''));
        }
        /* minerar no meio do grupo: clique de verdade no minério cercado; o personagem para do lado de fora, pega e nunca fica dentro da pedra, nem com ela esgotada, nem quando ela volta */
        for (const cam of ['flat', 'tilt']) {
            await page.evaluate((c) => {
                Tilt.set(c); const m = gameMaps.teste_nat; m.entities = m.entities.filter((o) => o.type === 'paint'); let id = 5e5; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) m.entities.push(MapEdit.make('rock_copper', 400 + i * 40, 300 + j * 36, 38, 38, id += 41));
                switchMap('teste_nat', 250, 560); const R = m.entities.filter((o) => o.type === 'rock_copper'); window.alvo = R[14]; window.ruim = 0; window.pior = ''; clearInterval(window._vig);   // R[14]: 3ª fileira, 3ª coluna
                const inv = () => (player.inventory || []).reduce((n, i) => n + (i && /cobre|copper/i.test(i.name || i.id || '') ? i.qty || 1 : 0), 0); window.cobre = inv;
                window._vig = setInterval(() => { for (const o of gameMaps.teste_nat.entities) { if (!/^rock/.test(o.type)) continue; const h = getHitbox(o); if (player.x + 9 > h.x && player.x - 9 < h.x + h.w && player.y + 9 > h.y && player.y - 9 < h.y + h.h) { ruim++; pior = [player.x | 0, player.y | 0, o.x, o.y].join(); } } }, 15);
            }, cam); await page.waitForTimeout(700);
            const vis = await page.evaluate(() => { draw(); const c = getCameraOffset(); for (let y = 404; y > 320; y -= 2) { let q = { x: 499 + c.x, y: y + c.y }; if (Tilt.on()) q = Tilt.proj(499, y); if ((NatGroup.pick(499, y, { sx: q.x, sy: q.y }) || {}).id === alvo.id) return y - 4; } return 0; }), p = await sc(499, vis); await page.mouse.move(p[0], p[1]); const alvo = await page.evaluate(() => { window.antes = cobre(); return alvo.id; }); await page.mouse.click(p[0], p[1]);
            const mined = await page.waitForFunction(() => { const o = player.actionTarget; return o && /^rock/.test(o.type) && !o.active; }, null, { timeout: 45000 }).then(() => true, () => false);
            const r = await page.evaluate(() => { const o = player.actionTarget; return { id: o && o.id, x: player.x | 0, y: player.y | 0, n: cobre() - antes, ruim, pior }; });
            ok(mined && r.id === alvo, cam + ': minerou o minério clicado, cercado pelos outros (parou em ' + r.x + ',' + r.y + ')' + (mined ? r.id === alvo ? '' : ': minerou outro, ' + r.id + ' em vez de ' + alvo : ': não minerou nada'));
            await page.waitForTimeout(12000); const e = await page.evaluate(() => { clearInterval(_vig); return { ruim, pior, back: player.actionTarget.active, mv: Math.hypot(player.x - 499, player.y - 392) }; });
            ok(!e.ruim && e.back && e.mv < 170, cam + ': nunca entrou no meio das pedras, nem esgotadas, nem quando voltaram' + (e.ruim ? ' (' + e.ruim + ' vezes: ' + e.pior + ')' : ''));
        }
        /* caixas */
        const cx = await page.evaluate(() => {
            const m = gameMaps.teste_nat; m.entities = m.entities.filter((o) => o.type === 'paint'); const mk = (x, y, id) => { const o = { id, type: 'decor', kind: 'crates', name: 'Caixas', x, y, w: 44, h: 38, active: true }; m.entities.push(o); return o; };
            const A = [0, 1, 2, 3].map((i) => mk(150 + i * 46, 300, 6e5 + i * 41)), B = [0, 1, 2, 3].map((i) => mk(150 + i * 46, 334, 61e4 + i * 37)), one = mk(700, 300, 63e4), D = [0, 1, 2, 3].map((i) => mk(150 + i * 46, 600, 64e4 + i * 53)), before = JSON.stringify(m.entities); switchMap('teste_nat', 500, 500); draw();
            const h = [A[0], A[1]].map(getHitbox), top = (o) => { const r = NatGroup._row(o); return r.sp.c.height; }, g = document.createElement('canvas').getContext('2d'), r = { n: NatGroup.of(A[0]).length, one: NatGroup.of(one).length, diff: shape(B[0]) !== shape(D[0]), solid: h[1].x - (h[0].x + h[0].w) < 1, same: before === JSON.stringify(m.entities) };
            PX.set(false); r.cls = NatGroup.crate(g, one, 0); PX.set(null); return r;
        });
        ok(cx.n === 8 && cx.one === 1, 'oito caixas perto viram uma pilha só; a caixa longe fica sozinha'); ok(cx.diff, 'pilhas diferentes têm arrumações diferentes'); ok(cx.solid, 'ninguém passa no meio das caixas juntas'); ok(cx.same, 'nada a mais gravado nas caixas'); ok(!cx.cls, 'caixas no Modo Clássico continuam com o desenho antigo');
        const s = await page.evaluate(() => {
            const m = gameMaps.teste_nat, E = m.entities, seen = new Set(); let id = 7e5; const add = (o) => (E.push(o), o); E.splice(0, E.length, ...E.filter((o) => o.type === 'paint'));
            const T = ['rock_copper', 'rock_tin', 'rock_iron', 'rock_coal', 'rock_gold', 'rock_mithril'], one = []; for (let i = 0; i < 6; i++) { const x = 90 + (i % 3) * 400, y = 130 + (i > 2 ? 360 : 0); [[0, 0], [44, 8], [88, -4], [130, 6], [24, 44], [70, 50]].forEach((p, k) => { const o = add(MapEdit.make(T[k > 4 ? (i + 1) % 6 : i], x + p[0], y + p[1], 38, 38, id += 41)); if (!k) one.push(o); }); [[210, 170], [244, 176], [276, 166], [230, 200], [266, 204]].forEach((p) => add({ id: id += 53, type: 'decor', kind: 'flowers', name: 'Flores', x: x + p[0] - 20, y: y + p[1], w: 30, h: 22, active: true })); }
            NatGroup.frame(m, []); one.forEach((o) => { const S = NatGroup._row(o).sp.c; const d = S.getContext('2d').getImageData(0, 0, S.width, S.height).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } seen.add([r / n >> 2, g / n >> 2, b / n >> 2].join()); });
            const V = { x: 0, y: 0, w: 1300, h: 860 }, count = () => { let bees = 0, none = 0; for (let t = 0; t < 300; t += 2) { NatGroup._t = t; const Q = []; NatGroup.queue(Q, V, 0); bees = Math.max(bees, Q.length); if (!Q.length) none++; } NatGroup._t = 0; return bees; }; /* gráfico escolhido à mão: numa máquina lenta o jogo passa sozinho para Baixo, que desliga os visitantes */ Quality.set(0, true); const low = count(); Quality.set(2, true); const day = count(); Env.setDebugFrac(0); const night = count(); Env.setDebugFrac(0.5); Env.forceWeather('rain'); Env.tick && Env.tick(); Env.forceWeather('clear');
            const t0 = performance.now(); for (let i = 0; i < 300; i++) NatGroup.frame(m, []); const cost = (performance.now() - t0) / 300; const f = E.find((o) => o.kind === 'flowers'), g = document.createElement('canvas').getContext('2d'); PX.set(false); const cls = NatGroup.flower(g, f); PX.set(null); return { kinds: seen.size, day, night, low, cost, cls };
        });
        ok(s.kinds === 6, 'a rocha muda com o terreno (' + s.kinds + ' de 6)'); ok(s.day > 0 && s.night === 0, 'abelhas e beija-flor de dia (' + s.day + ' ao mesmo tempo no mapa todo), nenhum à noite'); ok(s.low === 0, 'no gráfico Baixo os visitantes ficam desligados (' + s.low + ')'); ok(!s.cls, 'Modo Clássico continua com o desenho antigo'); ok(s.cost < 0.5, 'não pesa: ' + s.cost.toFixed(3) + ' ms por quadro');
        if (SHOTS) {
            fs.mkdirSync(SHOTS, { recursive: true }); for (const cam of ['tilt', 'flat']) for (const [n, x, y] of [['a', 420, 420], ['b', 860, 420]]) { await page.evaluate((p) => { Tilt.set(p[0]); switchMap('teste_nat', p[1], p[2]); }, [cam, x, y]); await page.waitForTimeout(3000); await page.screenshot({ path: path.join(SHOTS, cam + '_' + n + '.png') }); }
        }
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs[0] : ''));
    } catch (e) { ok(false, 'o teste parou: ' + (e.stack || e)); }
    finally { await browser.close(); srv.kill(); await new Promise((r) => (srv.exitCode !== null || srv.signalCode ? r() : srv.once('exit', r))); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
