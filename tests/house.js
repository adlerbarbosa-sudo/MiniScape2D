'use strict';
/* Teste do interior das casas (public/houseroom.js e public/housefurn.js) e do editor de móveis. Uso: node tests/house.js [editor|treino|visita]   (precisa do playwright, como o smoke.js)
   Confere, com mouse e dedo de verdade, nas duas câmeras: o fantasma segue o cursor, a peça cai onde o fantasma está, gira nos 4 lados sem sair do lugar, clicar na
   peça que se vê pega a peça certa, cancelar devolve, guardar vai para o estoque e nada se perde. A cama barra o jogador nos 4 lados e nada nela muda de tamanho a mais.
   Treinos rodam sem serem interrompidos, a saída leva para a rua, e recarregar a página dentro da casa de outro continua na casa do outro, sem mexer nos móveis de ninguém. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0; const only = process.argv[2], part = (n) => !only || only === n;   // node tests/house.js editor | treino | visita: só aquela parte
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ITEMS = [{ k: 'bed', x: 120, y: 200, r: 0 }, { k: 'table', x: 560, y: 260, r: 0 }, { k: 'library', x: 620, y: 160, r: 0 }, { k: 'bank', x: 260, y: 170, r: 0 }, { k: 'rug_red', x: 180, y: 330, r: 0 }];
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-casa-')), port = 3900 + Math.floor(Math.random() * 90), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const post = async (u, b) => (await fetch(base + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
    const open = async (user, pass, opt) => {
        const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, opt)), page = await ctx.newPage();
        page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); page.on('console', (m) => { if (/Draw Error|\[tilt\]/.test(m.text())) errs.push(user + ': ' + m.text().slice(0, 200)); }); await login(page, user, pass); return page;
    };
    const login = async (page, user, pass) => {
        await page.goto(base + '/'); await page.waitForTimeout(700);
        if (await page.evaluate(() => { try { return !currentUser; } catch (e) { return true; } })) { await page.fill('#auth-user', user).catch(() => { }); await page.fill('#auth-pass', pass).catch(() => { }); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); }); }
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.casa && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.addStyleTag({ content: '#modal-overlay,.toast{display:none!important}' });
    };
    const enter = async (page, owner) => { await page.evaluate(async (owner) => { const q = gameMaps.vila_real.entities.find((o) => o.type === 'house' && o.style !== 'castle'); switchMap('vila_real', q.x, q.y + q.h + 40); await World2.enterHouse({ owner, x: q.x + 20, y: q.y + q.h - 60, w: 60, h: 80 }); }, owner); await page.waitForTimeout(700); };
    const setHouse = (page, items, stock) => page.evaluate(([items, stock]) => { player.house.items = items; player.house.stock = stock; World2.refreshHouse(); }, [items, stock]);
    const house = (page) => page.evaluate(() => JSON.parse(JSON.stringify({ items: player.house.items, stock: player.house.stock })));
    const px = (page, x, y, z) => page.evaluate(([x, y, z]) => { const r = canvas.getBoundingClientRect(), k = r.width / canvas._lw, c = getCameraOffset(), p = Tilt.on() ? TiltWalls.P(x, y, z || 0) : { x: x + c.x, y: y + c.y - (z || 0) * 0.8 }; return [r.left + p.x * k, r.top + p.y * k]; }, [x, y, z]);
    const sorted = (l) => l.map((i) => [i.k, i.x, i.y, i.r | 0].join()).sort().join(' ');
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const A = await open('Admin', PW); await A.waitForTimeout(6000);   // o admin prepara o mundo no primeiro login
        await enter(A, 'Admin');
        if (part('editor')) for (const cam of ['flat', 'tilt']) {
            await A.evaluate((c) => Tilt.set(c), cam); await setHouse(A, ITEMS, { bed: 1 }); await A.evaluate(() => { player.x = 440; player.y = 470; player.destX = 440; player.destY = 470; World2.openDecor(); }); await A.waitForTimeout(400);
            // coloca a cama do estoque com o mouse, girando pelos 4 lados
            await A.click('#house-ed [data-hold="bed"]'); let p = await px(A, 420, 330); await A.mouse.move(p[0], p[1]); await A.waitForTimeout(80);
            const C = []; for (let i = 0; i < 4; i++) { C.push(await A.evaluate(() => { const F = CanvasRenderingContext2D.prototype, r = HouseRoom.ghost; let g = null; HouseRoom.ghost = (c, o, f, k) => { g = { x: f.x + f.w / 2, y: f.y + f.h / 2, r: o.rot, ok: k }; return r(c, o, f, k); }; draw(); HouseRoom.ghost = r; return g; })); await A.keyboard.press('r'); }
            ok(C.every((c) => c && c.ok) && C.map((c) => c.r).join() === '0,1,2,3' && C.every((c) => Math.abs(c.x - 420) < 7 && Math.abs(c.y - 330) < 7), cam + ': o fantasma aparece debaixo do cursor e gira no lugar ' + JSON.stringify(C.map((c) => c && [c.r, c.x, c.y])));
            await A.keyboard.press('r'); await A.mouse.move(p[0] + 1, p[1]); await A.mouse.down(); await A.mouse.up(); await A.waitForTimeout(150); let h = await house(A), n = h.items[h.items.length - 1];
            ok(h.items.length === ITEMS.length + 1 && n.k === 'bed' && n.r === 1 && !h.stock.bed, cam + ': a cama comprada foi colocada de lado e saiu do estoque ' + JSON.stringify(n));
            // em cima de outra peça ou da porta: vermelho e não coloca
            await setHouse(A, ITEMS, { bed: 1 }); await A.click('#house-ed [data-tab="loja"]'); await A.click('#house-ed [data-tab="estoque"]'); await A.click('#house-ed [data-hold="bed"]');
            for (const [x, y, t] of [[590, 285, 'mesa'], [450, 530, 'porta']]) { p = await px(A, x, y); await A.mouse.move(p[0], p[1]); await A.mouse.down(); await A.mouse.up(); h = await house(A); ok(h.items.length === ITEMS.length && h.stock.bed === 1, cam + ': não deixa pôr em cima da ' + t); }
            await A.keyboard.press('Escape'); h = await house(A); ok(sorted(h.items) === sorted(ITEMS) && h.stock.bed === 1, cam + ': cancelar não perde nada');
            // clicar na peça que se vê (até no alto dela) pega aquela peça; cancelar devolve ao mesmo lugar
            for (const [k, z] of [['bed', 8], ['table', 20], ['library', 60], ['bank', 14], ['rug_red', 0]]) {
                const c = await A.evaluate((k) => { const o = gameMaps.casa.entities.find((e) => e.hf && e.hi !== undefined && e.id.endsWith('_' + k)), f = World2.fpOf(o); return [f.x + f.w / 2, k === 'rug_red' ? f.y + f.h / 2 : f.y + f.h - 3]; }, k); p = await px(A, c[0], c[1], z);
                await A.mouse.move(p[0], p[1]); await A.mouse.down(); await A.mouse.up(); await A.waitForTimeout(60); h = await house(A); const miss = ITEMS.filter((i) => !h.items.some((j) => j.k === i.k)).map((i) => i.k).join(); await A.keyboard.press('Escape'); h = await house(A);
                ok(miss === k && sorted(h.items) === sorted(ITEMS), cam + ': clicar em ' + k + ' pega ' + (miss || 'nada') + ' e cancelar devolve');
            }
            await A.click('#house-ed [data-tab="casa"]'); await A.click('#house-ed [data-store="0"]'); h = await house(A); ok(h.items.length === ITEMS.length - 1 && Object.values(h.stock).reduce((a, b) => a + b, 0) === 2, cam + ': guardar vai para o estoque ' + JSON.stringify(h.stock)); await A.click('#house-ed [data-close]');
        }
        if (part('editor')) {
        // colisão: cada lado da cama barra, e a parte sólida nunca é maior que o espaço de antes
        const col = await A.evaluate(() => { const out = { bad: [], beds: [] }; for (const k of Object.keys(World2.FURN)) for (let r = 0; r < 4; r++) { const o = World2.furnEntity({ k, x: 300, y: 300, r }, 0); if (!o.foot) continue; const b = o.base, f = o.foot; if (f.x < b.x - 0.01 || f.y < b.y - 0.01 || f.x + f.w > b.x + b.w + 0.01 || f.y + f.h > b.y + b.h + 0.01) out.bad.push(k + r); if (k === 'bed') out.beds.push([Math.round(f.w), Math.round(f.h)]); } return out; });
        ok(!col.bad.length, 'nenhuma peça ficou mais larga do que era ' + col.bad.join()); ok(col.beds.length === 4 && col.beds[0][1] > col.beds[0][0] && col.beds[1][0] > col.beds[1][1], 'a cama ocupa o chão conforme o lado ' + JSON.stringify(col.beds));
        await A.evaluate(() => Tilt.set('flat'));
        for (let r = 0; r < 4; r++) {
            await setHouse(A, [{ k: 'bed', x: 420, y: 300, r }], {}); const f = await A.evaluate(() => { const o = gameMaps.casa.entities.find((e) => e.fk === 'bed'), b = getHitbox(o); player.x = b.x + b.w / 2; player.y = b.y + b.h + 45; player.destX = player.x; player.destY = player.y; return b; });
            await A.keyboard.down('w'); await A.waitForTimeout(1100); await A.keyboard.up('w'); const y = await A.evaluate(() => player.y); ok(y > f.y + f.h * 0.6 && y < f.y + f.h + 40, 'cama no lado ' + r + ': o jogador anda até ela e para ' + Math.round(y) + ' (borda ' + Math.round(f.y + f.h) + ')');
        }
        }
        if (part('treino')) {
        // treinos: começam, ganham XP e não são interrompidos por arrumações do mundo
        await setHouse(A, [{ k: 'hottub', x: 120, y: 200, r: 0 }, { k: 'dummy', x: 400, y: 230, r: 0 }, { k: 'archery', x: 560, y: 158, r: 0 }, { k: 'punchbag', x: 720, y: 240, r: 0 }, { k: 'library', x: 240, y: 160, r: 0 }], {}); await A.evaluate(() => { gameMaps.casa.trainSecs = 2; });
        for (const k of ['hottub', 'dummy', 'archery', 'punchbag', 'library']) {
            const s = await A.evaluate(async (k) => { const o = gameMaps.casa.entities.find((e) => e.fk === k), sk = World2.TRAIN[k].skill, xp = () => JSON.stringify([player.stats, player.skills]), W = (ms) => new Promise((r) => setTimeout(r, ms)); player.x = 450; player.y = 480; player.destX = 450; player.destY = 480; const a = xp(); tryInteract(o); await W(700); ensurePlayerFree(); await W(2600); const on = World2.training(), b = xp(); tryInteract(o); await W(150); const h = gameMaps.casa.entities.some((e) => { const q = e.type !== 'portal' && e.type !== 'paint' && getHitbox(e); return q && player.x > q.x && player.x < q.x + q.w && player.y > q.y && player.y < q.y + q.h; }); return { on, xp: a !== b, off: !World2.training(), stuck: h, sk }; }, k);
            ok(s.on && s.xp && s.off && !s.stuck, 'treino ' + k + ': continua, dá XP, para ao clicar e solta o jogador ' + JSON.stringify(s));
        }
        // saída
        await A.evaluate(() => { const e = gameMaps.casa.entities.find((o) => o.type === 'portal'); player.x = 440; player.y = 500; tryInteract(e); }); await A.waitForTimeout(1200); let where = await A.evaluate(() => currentMap);
        if (where === 'casa') { await A.keyboard.down('s'); await A.waitForTimeout(2500); await A.keyboard.up('s'); where = await A.evaluate(() => currentMap); } ok(where === 'vila_real', 'a porta leva para a rua (' + where + ')');
        }
        if (part('visita')) {
        // casa de outro: ver, recarregar, perder o convite
        await setHouse(A, ITEMS, { chair: 3 }); await enter(A, 'Admin'); await A.evaluate(() => { player.house.exit.zz = 1; saveDataLogic(false, true); }); await A.waitForTimeout(1500);
        const R = await post('/api/register', { username: 'Vizinho1', password: 'Abacate!9x' }); ok(R.success === true, 'segunda conta'); const inv = (l) => A.evaluate((l) => { player.house.guests = l; return api('/house', { a: 'guests', list: l }).catch((e) => String(e)); }, l);
        const gi = await inv(['Vizinho1']); const B = await open('Vizinho1', 'Abacate!9x', { hasTouch: true, viewport: { width: 900, height: 420 } }); await setHouse(B, [{ k: 'chair', x: 300, y: 300, r: 0 }], { lamp: 1 }); await enter(B, 'Admin');
        const kinds = (p) => p.evaluate(() => [currentMap, gameMaps.casa.entities.filter((o) => o.hf && o.hi !== undefined).map((o) => o.id.replace(/^hf_\w+?_/, '')).sort().join()]), want = ITEMS.map((i) => i.k).concat('chest').sort().join();   // chest: o baú que vem com a casa
        let v = await kinds(B); ok(v[0] === 'casa' && v[1] === want, 'o visitante vê os móveis do dono ' + v + ' ' + JSON.stringify(gi).slice(0, 80)); await B.evaluate(() => { World2.openDecor(); saveDataLogic(); }); ok(await B.evaluate(() => { const e = document.getElementById('house-ed'); return !e || e.style.display === 'none'; }), 'visitante não decora a casa do outro'); await B.waitForTimeout(1500);
        await login(B, 'Vizinho1', 'Abacate!9x'); await B.waitForTimeout(2500); v = await kinds(B); ok(v[0] === 'casa' && v[1] === want, 'recarregar dentro da casa do outro continua nela ' + v);
        ok(sorted((await house(B)).items) === 'chair,300,300,0', 'os móveis do visitante continuam os dele'); const now = await house(A); ok(sorted(now.items.filter((i) => i.k !== 'chest')) === sorted(ITEMS) && now.items.length === ITEMS.length + 1 && now.stock.chair === 3, 'os móveis do dono não mudaram');
        await B.evaluate(() => saveDataLogic()); await B.waitForTimeout(1200); await inv([]); await login(B, 'Vizinho1', 'Abacate!9x'); await B.waitForTimeout(2500); v = await kinds(B); ok(v[0] !== 'casa', 'sem convite, quem recarrega sai para a rua (' + v[0] + ')');
        // dedo, na própria casa, tela de celular
        await enter(B, 'Vizinho1'); for (const cam of ['flat', 'tilt']) {
            await B.evaluate((c) => Tilt.set(c), cam); await setHouse(B, [{ k: 'chair', x: 300, y: 300, r: 0 }], { lamp: 1 }); await B.evaluate(() => { player.x = 330; player.y = 400; player.destX = 330; player.destY = 400; World2.openDecor(); }); await B.waitForTimeout(400); await B.tap('#house-ed [data-hold="lamp"]'); const p = await px(B, 250, 360); await B.touchscreen.tap(p[0], p[1]); await B.waitForTimeout(150);
            let h = await house(B); ok(h.items.length === 1, cam + ', dedo: tocar move o fantasma, sem colocar'); await B.tap('#house-ed [data-place]'); h = await house(B); const l = h.items.find((i) => i.k === 'lamp'); ok(l && Math.abs(l.x + 15 - 250) < 24, cam + ', dedo: Colocar põe a peça onde tocou ' + JSON.stringify(l)); await B.tap('#house-ed [data-close]');
        }
        }
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); await new Promise((r) => { srv.once('exit', r); setTimeout(r, 3000); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
