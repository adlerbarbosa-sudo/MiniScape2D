'use strict';
/* Teste da vida dos animais (public/wildlife.js). Uso: node tests/wildlife.js [pasta das fotos]   (precisa do playwright, como o smoke.js)
   Confere: as poses de comer, ciscar e beber desenham em todas as vistas sem erro, sem corte e com os pés no chão; o bicho vai até o arbusto e a frutinha some;
   vai até a beira e bebe; outro jogador e quem entra depois veem a mesma ação e o mesmo arbusto; a frutinha volta; susto interrompe; nada entra no mundo salvo; não pesa. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PASS = 'Abacate!9x', SHOTS = process.argv[2]; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function sprites() {   // roda no navegador
    const out = [], K = { cow: 'cow_base', sheep: 'sheep_base', pig: 'pig_base', deer: 'deer_base', boar: 'boar_base', goat: 'bode_montes', chicken: 'chicken_base', rabbit: 'rabbit_base' }; let n = 0;
    const px = (r) => r.cv.getContext('2d').getImageData(0, 0, r.cv.width, r.cv.height).data;
    Object.keys(K).forEach((sp) => { const def = npcDB[K[sp]]; if (Wildlife.kindOf({ dbKey: K[sp] }) !== sp) out.push(K[sp] + ' ficou de fora');
        ['side', 'front', 'back'].forEach((view) => { const base = PX.Mob.frame(sp, { view, w: -1, c1: def.c1, c2: def.c2, t: 0 }), b0 = px(base).join(); for (let gz = 1; gz <= 9; gz++) {
            if ((gz === 6 || gz === 7) && sp !== 'chicken') continue; n++; const r = PX.Mob.frame(sp, { view, w: -1, gz, c1: def.c1, c2: def.c2, t: 0 }), d = px(r), w = r.cv.width, h = r.cv.height; let x0 = w, x1 = -1, y0 = h, y1 = -1;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
            const id = sp + '/' + view + '/' + gz; if (x0 < 1 || y0 < 1 || x1 > w - 2 || y1 > h - 2) out.push(id + ' cortado'); if (Math.abs(y1 - r.fy) > 3) out.push(id + ' pés ' + (y1 - r.fy)); if (view === 'side' && gz < 4 && d.join() === b0) out.push(id + ' igual ao parado');
        } }); });
    /* a cabeça desce inteira: o rosto comendo é o mesmo desenho do bicho em pé, só que mais embaixo (não estica nem inclina) */
    ['cow', 'sheep', 'pig', 'deer', 'boar', 'goat'].forEach((sp) => { const def = npcDB[K[sp]], get = (gz) => { const r = PX.Mob.frame(sp, { view: 'side', w: -1, gz, c1: def.c1, c2: def.c2, t: 0 }); return { d: new Uint32Array(px(r).buffer), w: r.cv.width, h: r.cv.height }; };
        const S = get(0); let x1 = 0; for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (S.d[y * S.w + x] >>> 24 > 60) x1 = Math.max(x1, x);
        const face = []; for (let y = 0; y < S.h * 0.6; y++) for (let x = x1 - 5; x < x1; x++) { const c = S.d[y * S.w + x], solid = [[1, 0], [-1, 0], [0, 1], [0, -1]].every((q) => S.d[(y + q[1]) * S.w + x + q[0]] >>> 24 > 60); if (c >>> 24 > 60 && solid) face.push([x, y, c]); }   // sem o contorno
        for (const gz of [8, 1, 9, 2, 3]) { const G = get(gz); let best = 0; for (let dy = 0; dy < 32; dy++) for (let dx = -8; dx <= 8; dx++) { let k = 0; for (const f of face) if (G.d[(f[1] + dy) * G.w + f[0] + dx] === f[2]) k++; best = Math.max(best, k / face.length); } if (!(best > 0.9)) out.push(sp + '/' + gz + ' rosto deformado ' + best.toFixed(2)); } });
    return { n, out };
}
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-bichos-')), port = 4300 + Math.floor(Math.random() * 90), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const open = async (user, pass) => {
        const page = await (await browser.newContext({ viewport: { width: 1100, height: 720 } })).newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); page.on('console', (m) => { if (/Error/.test(m.text()) && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto(base + '/'); await page.fill('#auth-user', user); await page.fill('#auth-pass', pass); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.addStyleTag({ content: '#modal-overlay,.toast{display:none!important}' }); return page;
    };
    const go = (page, x, y) => page.evaluate(([x, y]) => { if (currentMap !== 'campos') switchMap('campos', x, y); player.x = player.destX = x; player.y = player.destY = y; window._tpPending = true; }, [x, y]);
    const until = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 8000 }).then(() => true, () => false), shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
    try {
        for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 150)); }
        const A = await open('Admin', PW); await A.evaluate(() => saveDataLogic(false, true)); await A.waitForTimeout(1500);
        const s = await A.evaluate(sprites); ok(!s.out.length, s.n + ' poses sem erro, sem corte, com os pés no chão e o rosto inteiro' + (s.out.length ? ': ' + s.out.join(' | ') : ''));
        for (const u of ['Bia', 'Caio']) { const r = await (await fetch(base + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: PASS }) })).json(); if (!r.success) throw new Error('conta ' + JSON.stringify(r)); }
        await go(A, 1000, 700); await until(A, () => isMapHost && currentMap === 'campos'); const B = await open('Bia', PASS); await go(B, 1000, 760); ok(await until(B, () => !isMapHost && !!otherPlayers.Admin), 'dois jogadores no mesmo mapa');

        // arbusto: a galinha vai até lá e come
        const t = await A.evaluate(() => { const E = gameMaps.campos.entities; for (const o of E) if (o.type === 'enemy' && o.active && Wildlife.kindOf(o) && npcDB[o.dbKey].behavior === 'passive') { const P = Wildlife.start(o, 3); if (P) { P.left = 3; return { id: o.id, key: P.key, x: P.x, y: P.y }; } } return null; });
        ok(!!t, 'um bicho achou arbusto com frutinha'); await go(A, t.x + 60, t.y + 110); await go(B, t.x - 60, t.y + 110);
        const eating = (id) => { const o = gameMaps.campos.entities.find((q) => q.id === id); return o && Wildlife.code(o) >> 2 === 3; }, ate = (k) => { const b = gameMaps.campos.entities.find((q) => q.kind === 'bush' && Wildlife.keyOf(q) === k); return b ? Wildlife.eaten(b) : -1; };
        ok(await until(A, eating, t.id, 40000), 'chegou ao arbusto e começou a comer'); ok(await until(B, eating, t.id, 4000), 'o outro jogador vê o bicho comendo');
        await A.waitForTimeout(400); await Promise.all([shot(A, 'arbusto-host'), shot(B, 'arbusto-outro')]); ok(await until(A, (k) => Wildlife.eaten(gameMaps.campos.entities.find((q) => q.kind === 'bush' && Wildlife.keyOf(q) === k)) >= 2, t.key), 'as frutinhas somem do arbusto');
        await until(A, (id) => !(Wildlife.code(gameMaps.campos.entities.find((q) => q.id === id)) >> 2 === 3), t.id, 9000); await A.waitForTimeout(700); const n = await A.evaluate(ate, t.key), nb = await B.evaluate(ate, t.key); ok(n >= 2 && n === nb, 'os dois veem o mesmo arbusto (' + n + ' e ' + nb + ' comidas)');
        const C = await open('Caio', PASS); await go(C, 1000, 800); await until(C, () => !isMapHost && !!otherPlayers.Admin); await C.waitForTimeout(600); const [nc, na] = await Promise.all([C.evaluate(ate, t.key), A.evaluate(ate, t.key)]); ok(nc >= 2 && nc === na, 'quem entra depois vê o arbusto como está (' + nc + ' e ' + na + ')');   // outro bicho pode ter comido enquanto ele entrava
        const back = await C.evaluate((k) => { const b = gameMaps.campos.entities.find((q) => q.kind === 'bush' && Wildlife.keyOf(q) === k), real = performance.now.bind(performance), at = (ms) => { performance.now = () => real() + ms; const v = Wildlife.eaten(b); performance.now = real; return v; }; return [at(0), at(Wildlife.HOLD + 100), at(Wildlife.HOLD + Wildlife.EACH * 8)]; }, t.key); ok(back[1] === back[0] - 1 && back[2] === 0, 'as frutinhas voltam uma a uma (' + back + ')');

        // água
        const w = await A.evaluate(() => { for (const o of gameMaps.campos.entities) if (o.type === 'enemy' && o.active && Wildlife.kindOf(o) && npcDB[o.dbKey].behavior === 'passive') { const P = Wildlife.start(o, 4); if (P) { o.x = P.x - o.w / 2 - (P.dir === 0 ? 24 : P.dir === 1 ? -24 : 0); o.y = P.y - o.h - (P.dir === 2 ? 24 : P.dir === 3 ? -24 : 0); return { id: o.id, x: P.x, y: P.y, dir: P.dir }; } } return null; });
        ok(!!w, 'um bicho achou a beira da água'); await go(A, w.x + 70, w.y + 120); await go(B, w.x + 40, w.y + 130); const drink = (id) => Wildlife.code(gameMaps.campos.entities.find((q) => q.id === id)) >> 2 === 4;
        ok(await until(A, drink, w.id, 9000), 'chegou à beira e bebe'); ok(await until(B, drink, w.id, 3000), 'o outro jogador vê o bicho bebendo'); await A.waitForTimeout(700); await Promise.all([shot(A, 'agua-host'), shot(B, 'agua-outro')]);
        ok(await A.evaluate((w) => { const o = gameMaps.campos.entities.find((q) => q.id === w.id), m = gameMaps.campos, x = o.x + o.w / 2, y = o.y + o.h - 3, d = [[1, 0], [-1, 0], [0, 1], [0, -1]][w.dir]; return !Art.isWater(m, x, y) && Art.isWater(m, x + d[0] * 30, y + d[1] * 30); }, w), 'pés no seco, de frente para a água');
        ok(await A.evaluate(async (id) => { const o = gameMaps.campos.entities.find((q) => q.id === id); o.aggroTarget = currentUser; await new Promise((r) => setTimeout(r, 60)); const c = Wildlife.code(o); o.aggroTarget = null; return c === 0; }, w.id), 'atacado: larga o que fazia e foge');

        // nada no mundo salvo, só os bichos certos, e o custo
        ok(await A.evaluate(() => { const o = gameMaps.campos.entities.find((q) => q.dbKey === 'cow_base'); return !Object.keys(o).some((k) => /wild|plan|code/i.test(k)) && !Wildlife.kindOf({ dbKey: 'wolf_base' }) && !Wildlife.kindOf({ dbKey: 'goblin_base' }); }), 'nada gravado na peça; lobo e goblin ficam de fora');
        const cost = await A.evaluate(() => { const m = gameMaps.campos, E = m.entities, L = E.filter((o) => o.type === 'enemy' && o.active && Wildlife.kindOf(o)); const T = []; for (let i = 0; i < 6000; i++) { const t = performance.now(); for (const o of L) { if (o._idle > 1) o._idle--; Wildlife.step(o, E, m, 0.6, o.w, o.h, 1e7 + i); } T.push(performance.now() - t); } T.sort((a, b) => a - b); return { bichos: L.length, media: T.reduce((a, b) => a + b) / T.length, p999: T[5993], pior: T[5999] }; });
        ok(cost.media < 0.4 && cost.p999 < 8, 'não pesa: ' + JSON.stringify(cost, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)) + ' ms por passo');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); await new Promise((r) => { srv.once('exit', r); setTimeout(r, 3000); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
