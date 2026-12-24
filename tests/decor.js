'use strict';
/* Teste dos móveis e enfeites dos mapas (public/pixeldecor.js). Uso: node tests/decor.js   (precisa do playwright, como o smoke.js)
   Confere: toda peça desenha sem erro em qualquer tamanho e nas duas câmeras, fica dentro da área guardada e encosta no chão, o modo
   Clássico segue com o desenho antigo, o mundo não muda e pintar uma peça não pesa mais que o desenho convertido de antes. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-decor-')), port = 3800 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[art\]|\[tilt\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.vila_alta; } catch (e) { return false; } }, null, { timeout: 30000 });
        const r = await page.evaluate(() => {
            const bad = [], N = PX.Decor, med = (l) => l.sort((a, b) => a - b)[l.length >> 1]; let novo = 0, velho = 0;
            for (const k of N.KINDS) {
                const d = CATALOG.DECOR[k]; if (!d) { bad.push(k + ' fora do catálogo'); continue; }
                for (const [kx, ky] of [[1.3, 1.3], [1, 1], [2.1, 1.7]]) for (const id of [1, 2, 3]) {
                    const w = Math.round(d.w * kx), h = Math.round(d.h * ky), ML = 14 * w / d.w, MT = 26 * h / d.h, W = w + 2 * ML, H = h + 34 * h / d.h, o = { type: 'decor', kind: k, id, x: 0, y: 0, w, h };
                    let c; try { c = N.make(k, w, h, d, o, id, W, H, ML, MT); } catch (e) { bad.push(k + ' ' + e.message); break; }
                    if (c.width !== Math.ceil(W / 2) || c.height !== Math.ceil(H / 2)) bad.push(k + ' mudou de tamanho');
                    const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let foot = -1, n = 0, cut = false; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (p[(y * c.width + x) * 4 + 3] === 255) { n++; foot = y; if (!x || !y || x === c.width - 1) cut = true; }
                    if (cut) bad.push(k + ' cortado em ' + w + 'x' + h); if (n < 40) bad.push(k + ' quase vazio'); if (Math.abs(foot - (Math.round(MT / 2) + Math.round(h / 2))) > 2 + ky) bad.push(k + ' não encosta no chão em ' + w + 'x' + h + ' (' + foot + ')');
                }
                const w = Math.round(d.w * 1.3), h = Math.round(d.h * 1.3), o = { type: 'decor', kind: k, id: 1, x: 0, y: 0, w, h }, A = [], B = [], fn = Art.D[k];
                for (let i = 0; i < 7; i++) { let t = performance.now(); N.make(k, w, h, d, o, 0, w + 36, h + 44, 18, 34); A.push(performance.now() - t); t = performance.now(); PX.pixelize(w + 36, h + 44, (g) => { g.translate(18, 34); g.scale(1.3, 1.3); fn(g, 0, o); }); B.push(performance.now() - t); } novo += med(A); velho += med(B);
            }
            const NEW = ['tomb', 'minegate', 'cavemouth', 'ruinarch', 'craterrim', 'cactus', 'palm', 'deadtree', 'pillar', 'boulder', 'bones', 'gravestone', 'crystal', 'icespire', 'lava', 'boat', 'well'].filter((k) => !N.has(k)), px = (t, id) => { const c = document.createElement('canvas'); c.width = 120; c.height = 140; const g = c.getContext('2d', { willReadFrequently: true }); Art.drawTree(g, { type: 'tree', tk: t, id, x: 20, y: 20, w: 76, h: 96, hp: 3 }, 0); return c.toDataURL(); };
            return { bad, novo, velho, n: N.KINDS.length, falta: NEW, arv: ['dead', 'palm'].every((t) => px(t, 5) !== px(t, 6) && px(t, 5) === px(t, 5)) };
        });
        ok(!r.bad.length, r.n + ' peças desenham inteiras e com os pés no chão' + (r.bad.length ? ': ' + r.bad.slice(0, 8).join(' | ') : ''));
        ok(!r.falta.length, 'cenário (pixelscene.js) entra na lista' + (r.falta.length ? ': falta ' + r.falta.join() : '')); ok(r.arv, 'árvore seca e palmeira de cortar: cada número tem o seu desenho, sempre o mesmo');
        ok(r.novo < r.velho * 1.5 + 10, 'pintar todas uma vez: ' + r.novo.toFixed(1) + ' ms (o desenho convertido levava ' + r.velho.toFixed(1) + ' ms)');
        const h = await page.evaluate(async () => { switchMap('vila_real', 1476, 520); await new Promise((q) => setTimeout(q, 500)); draw(); const L = gameMaps.vila_real.entities.filter((e) => e.kind === 'statue').sort((p, q) => p.y - q.y || p.x - q.x); return { cidade: L.map(PX.Decor.look).join(), rei: PX.Decor.look({ kind: 'statue', v: 2, x: 0, y: 0 }), salvo: L.some((e) => e.v) }; });
        ok(/^(1,2,?)+$/.test(h.cidade) && h.rei === 2 && !h.salvo, 'par de estátuas da cidade: Sir Aldren à esquerda e o rei à direita, sem gravar nada no mundo (' + h.cidade + ')');
        const w = await page.evaluate(() => {   // muros, cercas, escadas (pixelwall.js) e conversão nítida (pixelcrisp.js)
            const med = (l) => l.sort((p, q) => p - q)[l.length >> 1], fill = (c) => { const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; let n = 0; const S = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { n++; S.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); } return [n, S.size, c.width * c.height]; };
            const T = PX.Wall.tex('face', 312, 54), g0 = T.getContext('2d'), a = g0.getImageData(0, 0, 78, 20).data, b = g0.getImageData(78, 0, 78, 20).data; let dif = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 60) dif++;
            const port = ['down', 'up', undefined].map((look) => { const c = document.createElement('canvas'); c.width = 120; c.height = 120; const r = PX.Wall.portal(c.getContext('2d'), { type: 'portal', id: 1, look, x: 30, y: 30, w: 64, h: 64, name: 'X' }, 1); return r && fill(c)[0] > 2000; });
            const st = Object.keys(CATALOG.BUILDINGS), bad = [], N = [], O = [], K = PX.crisp.SS; st.forEach((k) => { const d = CATALOG.BUILDINGS[k], W = d.w + 52, H = d.h + 90; let rec = []; const dr = (g) => { g.translate(26, 76); rec = Art.recBuild(() => Art.B[k](g, 0, { id: 1, x: 0, y: 0, w: d.w, h: d.h })); }; let t = performance.now(); const c = PX.crisp(W, H, dr); N.push(performance.now() - t); const f = fill(c); if (f[0] < 400 || f[1] > 260) bad.push(k + ' ' + f); if (rec.some((r) => r.m.a > K)) bad.push(k + ' escala'); t = performance.now(); PX.pixelize(W, H, dr); O.push(performance.now() - t); });
            return { dif, port, bad, novo: med(N), velho: med(O) };
        });
        ok(w.dif < 40, 'pedra do muro emenda sem marca (' + w.dif + ' pixels diferentes)'); ok(w.port.every(Boolean), 'escada que desce, escada que sobe e anel mágico desenham'); ok(!w.bad.length, 'prédios saem inteiros e com poucos tons' + (w.bad.length ? ': ' + w.bad.join(' | ') : '')); ok(w.novo < w.velho * 4 + 6, 'pintar um prédio pela primeira vez: ' + w.novo.toFixed(1) + ' ms (antes ' + w.velho.toFixed(1) + ' ms)');
        const s = await page.evaluate(async () => {
            const wait = (ms) => new Promise((q) => setTimeout(q, ms)), pick = () => JSON.stringify(gameMaps.vila_alta.entities.filter((e) => e.type === 'decor')); const setup = () => window._worldHold > 0 || Towns.needs('vila_alta', gameMaps.vila_alta) || Object.keys(Biomes.pending(gameMaps)).length > 0;
            for (let i = 0, ok = 0; i < 200 && ok < 5; i++) { ok = setup() ? 0 : ok + 1; await wait(200); }   // o primeiro login do admin remonta cidades e vegetação (towns.js, biomes.js): espera terminar
            switchMap('vila_alta', 1195, 1035); await wait(400); const before = pick();
            for (const c of ['flat', 'tilt']) { Tilt.set(c); await wait(700); draw(); } const real = PX.Decor.make; let n = 0, rep = 0; const done = new Set(); PX.Decor.make = function (k, w, h, d, o, f) { n++; const q = [k, w, h, o.id, o.v, o.tone, f].join('|'); if (done.has(q)) rep++; done.add(q); return real.apply(this, arguments); };   // peça com fogo ou bandeira tem vários quadros: cada um só pode ser pintado uma vez
            for (let i = 0; i < 20; i++) { draw(); await wait(60); } const again = n; PX.set(false); draw(); await wait(200); draw(); const classic = n - again; PX.set(true); PX.Decor.make = real; return { same: before === pick(), rep, classic };
        });
        ok(s.same, 'desenhar não muda as peças do mapa'); ok(s.rep === 0, 'peça pronta fica guardada, não é pintada de novo a cada quadro'); ok(s.classic === 0, 'modo Clássico segue com o desenho antigo'); ok(!errs.length, 'sem erro no jogo' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } finally { await browser.close(); const end = new Promise((r) => srv.once('exit', r)); srv.kill(); await end; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
