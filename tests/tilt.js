'use strict';
/* Teste das paredes na câmera inclinada (public/tiltwalls.js). Uso: node tests/tilt.js   (precisa do playwright, como o smoke.js)
   Confere: parede comprida não vira pilastra na tela, o lado visível é o que olha para o meio e cresce com a distância,
   desenho sem erro em todos os mapas com parede ou cerca, câmera plana sem mudança e mundo intacto. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-tilt-')), port = 3700 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.addInitScript(() => {   // leitura de um canvas que mora na placa de vídeo (direto, ou copiando dele para um que mora na memória): o jogo para até a placa terminar a fila
            window._gpu = null; const cpu = (g) => !!g.getContextAttributes().willReadFrequently, big = (c) => c.width * c.height > 16384, note = (k) => { const e = k + ' ' + new Error().stack.split('\n').slice(3, 6).map((x) => x.replace(/http.*\/|\?[^:]*/g, '').trim()).join(' < '); _gpu[e] = (_gpu[e] || 0) + 1; };
            for (const P of [CanvasRenderingContext2D.prototype, OffscreenCanvasRenderingContext2D.prototype]) {
                const get = P.getImageData, img = P.drawImage; P.getImageData = function () { if (window._gpu && !cpu(this)) note('lê'); return get.apply(this, arguments); };
                P.drawImage = function (c) { if (window._gpu && cpu(this) && c.getContext && big(c)) { const g = c.getContext('2d'); if (g && !cpu(g)) note('copia'); } return img.apply(this, arguments); };
            }
        });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.castelo_real; } catch (e) { return false; } }, null, { timeout: 30000 });
        await page.evaluate(() => { const P = CanvasRenderingContext2D.prototype, real = P.fillText; P.fillText = function (s) { if (window._sizes && this === ctx) _sizes.push([s, this.getTransform().d]); return real.apply(this, arguments); }; });   // antes do primeiro quadro inclinado
        const r = await page.evaluate(() => {
            const W = TiltWalls, o = {}; Tilt.set('tilt'); switchMap('castelo_real', 1680, 1700); draw();
            const E = gameMaps.castelo_real.entities, long = E.filter((e) => e.kind === 'castle_top' && e.h > 500), q = []; long.forEach((e) => W.queue(q, e, e.y + e.h));
            o.seg = q.length > long.length && q.every((i) => i.type === 'w3'); const c = Tilt.S.cx - Tilt.S.off.x, lean = (d) => W.P(c + d, 1700, 84).x - W.P(c + d, 1700, 0).x;
            o.lean = [lean(-400), lean(-100), lean(0), lean(100), lean(400)];
            const sd = (mode) => { Tilt.set(mode); const before = JSON.stringify(gameMaps.castelo_real.entities.filter((e) => W.is(e))); draw(); return before === JSON.stringify(gameMaps.castelo_real.entities.filter((e) => W.is(e))); }; o.same = sd('tilt');
            const real = W.queue; let n = 0; W.queue = function () { n++; return real.apply(this, arguments); }; Tilt.set('flat'); draw(); o.flat = n; Tilt.set('tilt'); draw(); o.tilt = n; W.queue = real; return o;
        });
        ok(r.seg, 'parede comprida entra em trechos na fila'); ok(r.lean[0] < r.lean[1] && r.lean[1] < 0 && Math.abs(r.lean[2]) < 0.01 && r.lean[3] > 0 && r.lean[4] > r.lean[3], 'lado aparece mais longe do meio ' + r.lean.map((x) => x.toFixed(1)));
        ok(r.same, 'desenhar não muda as paredes do mapa'); ok(r.flat === 0 && r.tilt > 0, 'câmera plana não usa as paredes com volume');
        const maps = await page.evaluate(async () => { let n = 0; for (const id of Object.keys(gameMaps)) { const w = (gameMaps[id].entities || []).filter((o) => TiltWalls.is(o)); if (!w.length) continue; n++; for (const o of [w[0], w[w.length >> 1], w[w.length - 1]]) { switchMap(id, o.x + 60, o.y + o.h + 40); draw(); await new Promise((f) => setTimeout(f, 20)); } } return n; });
        ok(maps > 10 && !errs.length, maps + ' mapas com parede ou cerca desenham sem erro' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
        const casas = await page.evaluate(async () => {   // cada estilo e cor, dos dois lados da tela, com e sem volume
            const bad = [], oe = console.error; console.error = (...a) => bad.push(a.map((x) => (x && x.message) || x).join(' ')); switchMap('vila_real', 1500, 1100); await new Promise((r) => setTimeout(r, 1000)); draw(); const g = ctx, y = player.y + 60;
            for (const k of Object.keys(CATALOG.BUILDINGS)) for (const v of [0, 1, 4]) for (const dx of [-320, 200]) { const d = CATALOG.BUILDINGS[k], o = { type: 'house', style: k, id: 3, v, w: Math.round(d.w * 1.75), h: Math.round(d.h * 1.75), x: player.x + dx, y: y - d.h * 1.75 }; for (let i = 0; i < 6; i++) { g.save(); try { if (!TiltWalls.house(g, o)) bad.push('não é casa: ' + k); } catch (e) { bad.push(k + ': ' + e.message); } const m = g.getTransform(); if ([m.a, m.b, m.c, m.d, m.e, m.f].some((n) => !isFinite(n)) || m.a <= 0) bad.push(k + ': transformação ' + m); if (window.RoundTowers && RoundTowers.KIND[k] ? m.c !== 0 : dx < 0 ? m.c <= 0 : m.c >= 0) bad.push(k + ' v' + v + ': inclina para o lado errado'); g.restore(); await new Promise((r) => setTimeout(r)); } }
            console.error = oe; const med = (l) => l.sort((a, b) => a - b)[l.length >> 1], A = [], B = [], real = TiltWalls.house; for (let i = 0; i < 40; i++) draw();
            for (let i = 0; i < 60; i++) { TiltWalls.house = i % 2 ? real : () => false; const t = performance.now(); draw(); g.getImageData(0, 0, 1, 1); (i % 2 ? A : B).push(performance.now() - t); } TiltWalls.house = real; return { bad, com: med(A), sem: med(B) };
        });
        ok(!casas.bad.length, 'casas com lateral desenham sem erro' + (casas.bad.length ? ': ' + casas.bad.slice(0, 4).join(' | ') : '')); ok(casas.com < casas.sem * 1.25 + 1, 'lateral das casas não pesa: ' + casas.sem.toFixed(1) + ' ms sem, ' + casas.com.toFixed(1) + ' ms com');
        const fundo = await page.evaluate(async () => {   // cada construção com o seu comprimento, sem engolir a vizinha; quem está ao lado fica na frente da parede
            const m = gameMaps.vila_real, n = m.entities.length, D = {}; Object.keys(CATALOG.BUILDINGS).forEach((k, i) => { if (window.RoundTowers && RoundTowers.KIND[k]) return; const d = CATALOG.BUILDINGS[k], o = { type: 'house', style: k, id: 9e6 + i, x: 9e4 + i * 2e3, y: 9e4, w: d.w * 1.75, h: d.h * 1.75, active: true }; D[k] = TiltWalls.room(o).d; });
            const b = { type: 'house', style: 'cottage', id: 9e6, x: player.x - 400, y: player.y - 168, w: 182, h: 168, active: true }, w = { type: 'house', style: 'cottage', id: 9e6 + 1, x: b.x, y: b.y - 90, w: 182, h: 168, active: true }; m.entities.push(b, w); draw(); const y = b.y + b.h, z = TiltWalls.room(b), r = { D, perto: z.d, lado: TiltWalls.beside(z.r + 10, y - 40, y - 40) > y, longe: TiltWalls.beside(z.l - 20, y - 40, y - 40) === y - 40 }; m.entities.length = n; draw(); return r;
        });
        ok(new Set(Object.values(fundo.D)).size >= 8 && fundo.D.church > fundo.D.cottage && fundo.D.cottage > fundo.D.market && Math.min(...Object.values(fundo.D)) >= 48, 'cada construção tem o seu comprimento ' + JSON.stringify(fundo.D)); ok(fundo.perto < 90, 'casa encurta para não engolir a de trás (' + fundo.perto + ')'); ok(fundo.lado && fundo.longe, 'quem está do lado visível fica na frente da parede');
        const obras = await page.evaluate(async () => {   // banco, fornalha, poço, mausoléu, bocas de caverna: volume dos dois lados da tela, em pixel e liso, e clique no telhado do banco
            const bad = [], oe = console.error; console.error = (...a) => bad.push(a.map((x) => (x && x.message) || x).join(' ')); switchMap('vila_real', 1500, 1100); await new Promise((r) => setTimeout(r, 1000)); draw(); const g = ctx, m = gameMaps.vila_real, n = m.entities.length, L = [['bank', 80, 48], ['furnace', 48, 72]].concat(['well', 'noticeboard', 'tomb', 'minegate', 'cavemouth', 'craterrim', 'ruinarch'].map((k) => [k, CATALOG.DECOR[k].w, CATALOG.DECOR[k].h]));
            const real = CanvasRenderingContext2D.prototype.drawImage; let faces = 0; CanvasRenderingContext2D.prototype.drawImage = function () { if (this === g) faces++; return real.apply(this, arguments); };
            for (const on of [true, false]) { PX.set(on); for (const [k, w, h] of L) for (const dx of [-420, 300]) { const st = k === 'bank' || k === 'furnace', o = { type: st ? k : 'decor', kind: st ? undefined : k, id: 7e6, x: player.x + dx, y: player.y - h - 40, w, h, active: true }; m.entities.length = n; m.entities.push(o); let ok = false, f = 0; for (let i = 0; i < 5; i++) { faces = 0; g.save(); try { ok = TiltWalls.house(g, o); } catch (e) { bad.push(k + ': ' + e.message); } g.restore(); f = Math.max(f, faces); await new Promise((r) => setTimeout(r, 18)); } if (!ok || !f) bad.push(k + (on ? '' : ' liso') + ' sem volume'); } }
            CanvasRenderingContext2D.prototype.drawImage = real; PX.set(true); m.entities.length = n; const b = { type: 'bank', id: 7e6, x: player.x + 9000, y: player.y, w: 130, h: 48, active: true }; b.x = player.x - 65; b.y = player.y - 60; const keep = m.entities; m.entities = [b]; draw(); const q = PX.station(b), p = TiltWalls.P(b.x + 65, b.y + 48, (b.y + 48 - q.y) * 0.8), hit = TiltWalls.houseAt(p.x, p.y) === b; m.entities = keep; PX.set(null); draw(); console.error = oe; return { bad, hit, alto: Math.round(q.h) };
        });
        ok(!obras.bad.length, 'banco, fornalha, poço, mausoléu e bocas de caverna têm volume' + (obras.bad.length ? ': ' + obras.bad.slice(0, 6).join(' | ') : '')); ok(obras.hit, 'clicar no alto do banco escolhe o banco');
        const torres = await page.evaluate(async () => {   // moinho e torre do mago: redondos na inclinada, desenho antigo na plana, porta que dá a volta na parede
            const bad = [], g = ctx, y = player.y + 60, turns = {}; let ms = 0;
            for (const k of ['windmill', 'wizard_tower']) { turns[k] = []; for (const dx of [-420, 0, 360]) { const d = CATALOG.BUILDINGS[k], w = d.w * 1.75, h = d.h * 1.75, o = { type: 'house', style: k, id: 3, w, h, x: player.x + dx - w / 2, y: y - h }; turns[k].push(RoundTowers.doorShift(o)); for (let i = 0; i < 30; i++) { g.save(); TiltWalls.house(g, o); const t = performance.now(); if (!RoundTowers.draw(g, o, i * 0.1)) bad.push(k); ms = Math.max(ms, performance.now() - t); g.restore(); await new Promise((r) => setTimeout(r, 17)); } } }
            const o = { type: 'house', style: 'windmill', id: 3, w: 193, h: 277, x: player.x, y: player.y - 277 }; Tilt.set('flat'); const flat = RoundTowers.draw(g, o, 0); Tilt.set('tilt'); draw(); return { bad, turns, flat, ms };
        });
        ok(!torres.bad.length && !torres.flat && Object.values(torres.turns).every((l) => l[0] < -5 && Math.abs(l[1]) < 5 && l[2] > 5), 'moinho e torre do mago redondos, com a porta dando a volta ' + JSON.stringify(torres.turns)); ok(torres.ms < 60, 'primeiro desenho da torre redonda: ' + torres.ms.toFixed(1) + ' ms no pior quadro');
        const nomes = await page.evaluate(() => {   // andando para cima e para baixo, os nomes reaproveitam poucos tamanhos de letra (tamanho novo a cada quadro travava as cidades)
            Tilt.set('tilt'); switchMap('vila_real', 1400, 960); while (Art.veiled()) draw(); window._sizes = [];
            for (let i = 0; i < 80; i++) { player.x = player.destX = renderPX = 1400; player.y = player.destY = renderPY = 880 + i * 2; draw(); }
            const S = _sizes, g = ctx, txt = () => { const m = g.getTransform(); return [m.a, m.b, m.c, m.d, m.e, m.f].join(); }; window._sizes = null; g.save(); g.setTransform(1.234, 0, 0, 1.234, 5, 7); const was = txt(); g.fillText('a', 10, 10); const kept = txt() === was; g.restore();
            return { n: S.length, sizes: new Set(S.map((x) => x[1].toFixed(4))).size, kept };
        });
        ok(nomes.n > 1000 && nomes.sizes < 60, 'nomes usam poucos tamanhos ao andar na vertical: ' + nomes.sizes + ' em ' + nomes.n + ' textos'); ok(nomes.kept, 'escrever um nome não mexe na posição do desenho');
        const volta = await page.evaluate(async () => {
            Tilt.set('tilt'); window._gpu = {}; let n = 0;
            for (const id of ['vila_real', 'castelo_real', ...Object.keys(gameMaps).filter((k, i) => i % 6 === 0)]) { const m = gameMaps[id]; n++; switchMap(id, m.width / 2, m.height / 2); for (let i = 0; i < 14; i++) { player.y = player.destY = renderPY = m.height / 2 + i * 20; draw(); } await new Promise((r) => setTimeout(r, 0)); }
            const g = _gpu; window._gpu = null; return { n, g };
        });
        ok(!Object.keys(volta.g).length, 'nenhum desenho é lido de volta da placa de vídeo em ' + volta.n + ' mapas ' + Object.entries(volta.g).slice(0, 6).map((e) => e.join(' x')).join(' | '));
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); for (const s of [['castelo_real', 818, 450], ['castelo_real', 1000, 860], ['torre_mago', 800, 700]]) { await page.evaluate((p) => switchMap(p[0], p[1], p[2]), s); await page.waitForTimeout(1500); await page.screenshot({ path: path.join(SHOTS, s.join('_') + '.png') }); } }
    } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
