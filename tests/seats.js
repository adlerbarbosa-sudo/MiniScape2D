'use strict';
/* Teste de sentar nos bancos e cadeiras (public/seat.js). Uso: node tests/seats.js [mapas|clique|casa]   (precisa do playwright, como o smoke.js; SHOTS=pasta grava fotos)
   mapas: todo assento de todo mapa é alcançado a pé, saindo do ponto de chegada do mapa. clique: com mouse e dedo, nas duas câmeras, o clique leva até o assento e senta, o outro jogador vê,
   lugar ocupado não aceita outro, andar, clicar no chão, clicar de novo e perder vida levantam em chão livre. casa: a cadeira nos 4 lados, na própria casa e na de quem convidou. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0; const only = process.argv[2], part = (n) => !only || only === n;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-assento-')), port = 4000 + Math.floor(Math.random() * 900), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const open = async (user, pass, opt) => {
        const page = await (await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, opt))).newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); page.on('console', (m) => { if (/Draw Error|\[assento\]|\[tilt\]/.test(m.text())) errs.push(user + ': ' + m.text().slice(0, 200)); });
        await page.goto(base + '/'); await page.waitForTimeout(700); await page.fill('#auth-user', user); await page.fill('#auth-pass', pass); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.casa && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.addStyleTag({ content: '#modal-overlay,.toast{display:none!important}' }); return page;
    };
    const until = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 9000 }).then(() => true, () => false);
    const state = (page, s, ms) => until(page, (s) => Seat.state() === s, s, ms);
    /* ponto da tela em cima do assento n da peça (id), na altura z do desenho */
    const spot = (page, id, n, z) => page.evaluate(([id, n, z]) => { const o = gameMaps[currentMap].entities.find((e) => e.id === id), s = Seat.slots(o)[n], r = canvas.getBoundingClientRect(), k = r.width / canvas._lw, c = getCameraOffset(), f = o.y + o.h; let p; if (Tilt.on()) { const q = Tilt.proj(s.x, f); p = { x: q.x, y: q.y - z * q.f }; } else p = { x: s.x + c.x, y: f - z + c.y }; return [r.left + p.x * k, r.top + p.y * k]; }, [id, n, z]);
    const free = (page) => page.evaluate(() => !gameMaps[currentMap].entities.some((o) => { if (!o.active || ['paint', 'portal', 'house_door', 'ground_item', 'npc', 'enemy', 'fire', 'farm_plot', 'fishing_spot'].includes(o.type)) return false; const b = getHitbox(o); return b && player.x - 9 < b.x + b.w && player.x + 9 > b.x && player.y - 9 < b.y + b.h && player.y + 9 > b.y; }));
    const shot = async (page, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
    const near = (page, id, dx) => page.evaluate(([id, dx]) => { const o = gameMaps[currentMap].entities.find((e) => e.id === id); player.x = o.x + o.w / 2 + dx; player.y = o.y + o.h + 90; player.destX = player.x; player.destY = player.y; ensurePlayerFree(); }, [id, dx]);
    /* praça vazia de teste: banco, mesa com banquetas e cadeira, postos como o editor põe */
    const arena = (page) => page.evaluate(() => { const D = CATALOG.DECOR, E = [], put = (id, kind, x, y) => E.push({ id, type: 'decor', kind, name: D[kind].name, x, y, w: Math.round(D[kind].w * 1.3), h: Math.round(D[kind].h * 1.3), active: true }); put('t_bench', 'bench', 600, 500); put('t_table', 'tavtable', 760, 480); put('t_chair', 'royal_chair', 480, 480); put('t_hid', 'bench', 760, 760); put('t_bed', 'flowerbed', 745, 806); if (currentMap !== 'vila_real') switchMap('vila_real', 640, 640); gameMaps.vila_real.entities = E; player.x = 640; player.y = 640; player.destX = 640; player.destY = 640; });
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const A = await open('Admin', PW); await A.waitForTimeout(6000);   // o admin prepara o mundo no primeiro login
        const reg = async (username) => (await fetch(base + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'Abacate!9x' }) })).json();
        if (part('mapas')) {
            const r = await A.evaluate(() => {   // saindo do ponto de chegada do mapa
                const bad = [], n = {}, keep = [currentMap, player.x, player.y]; let far = 0;
                for (const k of Object.keys(gameMaps)) { const m = gameMaps[k], E = m.entities || []; if (!E.some((o) => o && o.type === 'decor')) continue; currentMap = k; const p = m.spawn || E.filter((o) => o.type === 'portal').map((o) => ({ x: o.x + (o.w || 40) / 2, y: o.y + (o.h || 40) + 20 }))[0] || { x: m.width / 2, y: m.height / 2 }; m.entities = E.filter((o) => o.type !== 'npc'); for (const o of E) if (Seat.is(o)) for (const s of Seat.slots(o)) { n[k] = (n[k] || 0) + 1; player.x = p.x; player.y = p.y; const d = Seat.door(o, s); if (!d) bad.push([k, o.kind, Math.round(o.x), Math.round(o.y)]); else far = Math.max(far, Math.hypot(d.x - s.x, d.y - s.y)); } m.entities = E; }   // sem os moradores: um guarda de passagem fecha a porta por um instante
                currentMap = keep[0]; player.x = keep[1]; player.y = keep[2]; player.destX = player.x; player.destY = player.y; return { bad, n, far: Math.round(far) };
            });
            const t = Object.values(r.n).reduce((a, b) => a + b, 0); ok(t > 200, t + ' lugares em ' + Object.keys(r.n).length + ' mapas'); ok(!r.bad.length, 'dá para chegar a pé a todos (o mais distante, a ' + r.far + ' px) ' + JSON.stringify(r.bad));
            ok(await A.evaluate(() => { const k = currentMap; currentMap = 'castelo_real'; const t = gameMaps.castelo_real.entities.find((o) => o.kind === 'throne'), v = t && !Seat.is(t); currentMap = k; return v; }), 'o trono com o Rei sentado não aceita jogador');
        }
        if (part('clique')) {
            await reg('Vizinho1'); const B = await open('Vizinho1', 'Abacate!9x', { hasTouch: true, isMobile: true, viewport: { width: 900, height: 420 } });
            for (const cam of ['flat', 'tilt']) {
                for (const p of [A, B]) { await p.evaluate((c) => Tilt.set(c), cam); await arena(p); } await A.waitForTimeout(500);
                await near(A, 't_bench', 0); await A.waitForTimeout(200); let p = await spot(A, 't_bench', 0, 24); await A.mouse.click(p[0], p[1]); ok(await state(A, 'on'), cam + ': clicar no banco leva até ele e senta'); await A.waitForTimeout(700);
                ok(await A.evaluate(() => { const s = Seat.slots(gameMaps.vila_real.entities[0])[0]; return Math.hypot(player.x - s.x, player.y - s.y) < 1; }), cam + ': sentou no lugar clicado');
                ok(await until(B, () => { const o = otherPlayers.Admin; return o && o.st === 1 && o._seat && !o._seat.out; }), cam + ': o outro jogador vê o personagem sentado'); await shot(A, cam + '-banco'); await shot(B, cam + '-visto-pelo-outro');
                await near(B, 't_bench', -10); await B.waitForTimeout(300); p = await spot(B, 't_bench', 0, 24); await B.touchscreen.tap(p[0], p[1]); ok(await state(B, 'on'), cam + ', dedo: tocar no banco senta'); await B.waitForTimeout(500); ok(await B.evaluate(() => { const s = Seat.slots(gameMaps.vila_real.entities[0])[1]; return Math.hypot(player.x - s.x, player.y - s.y) < 1; }), cam + ', dedo: com um lugar ocupado, vai para o outro');
                await A.waitForTimeout(700); await shot(A, cam + '-dois'); ok(await A.evaluate(() => { ensurePlayerFree(); return Seat.on(); }), cam + ': a arrumação do mundo não tira quem está sentado');
                await A.evaluate(() => { Seat.stand(); }); await state(A, ''); await A.evaluate(() => { player.x = 800; player.y = 900; player.destX = 800; player.destY = 900; }); await A.waitForTimeout(200); p = await spot(A, 't_hid', 0, 26); await A.mouse.click(p[0], p[1]); ok(await state(A, 'on'), cam + ': senta no banco que fica atrás de um canteiro');
                await A.waitForTimeout(600); await A.keyboard.down('s'); await A.waitForTimeout(500); await A.keyboard.up('s'); ok(await A.evaluate(() => Seat.state() === '') && await free(A), cam + ': andar levanta, em chão livre'); ok(await until(B, () => { const o = otherPlayers.Admin; return o && !o.st && !o._seat; }), cam + ': o outro vê levantar');
                await near(A, 't_table', 0); await A.waitForTimeout(250); p = await spot(A, 't_table', 1, 20); await A.mouse.click(p[0], p[1]); ok(await state(A, 'on'), cam + ': senta na banqueta da mesa'); await A.waitForTimeout(600); p = await spot(A, 't_table', 1, 20); await A.mouse.click(p[0], p[1]); ok(await state(A, '', 3000) && await free(A), cam + ': clicar de novo levanta');
                p = await spot(A, 't_chair', 0, 30); await A.mouse.click(p[0], p[1]); ok(await state(A, 'on'), cam + ': senta na cadeira'); await A.waitForTimeout(600); await near(B, 't_chair', 0); await state(B, ''); await B.waitForTimeout(500); p = await spot(B, 't_chair', 0, 30); await B.touchscreen.tap(p[0], p[1]); await B.waitForTimeout(1500); ok(await B.evaluate(() => Seat.state() === ''), cam + ': cadeira ocupada não aceita outro');
                await A.evaluate(() => { player.stats.hp = Math.max(1, player.stats.hp - 1); }); ok(await state(A, '', 3000), cam + ': levar dano levanta');
                await A.evaluate(() => { const o = gameMaps.vila_real.entities[2]; player.x = o.x + 20; player.y = o.y + o.h + 20; player.destX = player.x; player.destY = player.y; }); await A.waitForTimeout(150); await A.keyboard.press('Space'); ok(await state(A, 'on'), cam + ': Espaço ao lado da cadeira senta'); await A.waitForTimeout(600); await A.keyboard.press('Space'); ok(await state(A, '', 3000), cam + ': Espaço de novo levanta');
                p = await spot(A, 't_chair', 0, 30); await A.mouse.click(p[0], p[1]); await state(A, 'on'); await A.waitForTimeout(500); p = await spot(A, 't_bench', 0, -80); const g = await A.evaluate(() => [player.x, player.y]); await A.mouse.click(p[0], p[1]); await A.waitForTimeout(1500); ok(await A.evaluate((g) => Seat.state() === '' && Math.hypot(player.x - g[0], player.y - g[1]) > 60, g), cam + ': clicar no chão levanta e anda até lá');
            }
            await B.context().close();
        }
        if (part('casa')) {
            const enter = (page, owner) => page.evaluate(async (owner) => { const q = gameMaps.vila_real.entities.find((o) => o.type === 'house' && o.style !== 'castle') || { x: 600, y: 500, w: 100, h: 100 }; switchMap('vila_real', q.x, q.y + q.h + 40); await World2.enterHouse({ owner, x: q.x + 20, y: q.y + q.h - 60, w: 60, h: 80 }); }, owner);
            await reg('Visita1'); await enter(A, 'Admin'); await A.waitForTimeout(700);
            await A.evaluate(async () => { player.house.items = [0, 1, 2, 3].map((r) => ({ k: 'chair', x: 170 + r * 150, y: 300, r })); World2.refreshHouse(); player.house.guests = ['Visita1']; await api('/house', { a: 'guests', list: ['Visita1'] }).catch(() => 0); saveDataLogic(); }); await A.waitForTimeout(1800);
            const B = await open('Visita1', 'Abacate!9x', { hasTouch: true, isMobile: true, viewport: { width: 900, height: 420 } }); await enter(B, 'Admin'); await B.waitForTimeout(900);
            for (const cam of ['flat', 'tilt']) {
                await A.evaluate((c) => { Tilt.set(c); if (Seat.on()) Seat.stand(); }, cam); await state(A, ''); await A.evaluate(() => { player.x = 440; player.y = 460; player.destX = 440; player.destY = 460; }); await A.waitForTimeout(200);
                for (let r = 0; r < 4; r++) {
                    const p = await A.evaluate((r) => { const o = gameMaps.casa.entities.find((e) => e.fk === 'chair' && e.rot === r), q = HouseFurn.shape(o), R = canvas.getBoundingClientRect(), k = R.width / canvas._lw, c = getCameraOffset(), x = q.x + q.w / 2, y = q.y + q.d / 2, a = Tilt.on() ? TiltWalls.P(x, y, 18) : { x: x + c.x, y: y + c.y - 18 * 0.8 }; return [R.left + a.x * k, R.top + a.y * k]; }, r);
                    await A.mouse.click(p[0], p[1]); const sat = await until(A, (r) => { if (Seat.state() !== 'on') return false; const s = Seat.slots(gameMaps.casa.entities.find((e) => e.fk === 'chair' && e.rot === r))[0]; return Math.hypot(player.x - s.x, player.y - s.y) < 1; }, r);
                    ok(sat, cam + ', casa: senta na cadeira virada para o lado ' + r); if (r === 1) { ok(await until(B, () => { const o = otherPlayers.Admin; return currentMap === 'casa' && o && o.st === 1 && o._seat && !o._seat.out; }), cam + ', casa: quem foi convidado vê o dono sentado'); await A.waitForTimeout(500); await shot(A, cam + '-casa'); await shot(B, cam + '-casa-convidado'); }
                }
            }
            await A.keyboard.down('s'); await A.waitForTimeout(500); await A.keyboard.up('s'); ok(await free(A), 'casa: levanta em chão livre');
            await B.evaluate(() => { const o = gameMaps.casa.entities.find((e) => e.fk === 'chair'); tryInteract(o); }); ok(await state(B, 'on'), 'casa: o convidado também senta'); await A.waitForTimeout(600);
            await A.evaluate(() => { player.house.items = []; World2.refreshHouse(); saveDataLogic(); }); ok(await state(B, '', 12000), 'casa: se o dono guarda a cadeira, quem estava nela levanta');
        }
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); await new Promise((r) => { srv.once('exit', r); setTimeout(r, 3000); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
