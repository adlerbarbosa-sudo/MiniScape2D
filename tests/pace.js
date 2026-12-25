'use strict';
/* Ritmo da conversa com o servidor (public/pace.js): devagar para quem está parado ou sozinho, rápido para quem joga com outros, golpes na hora, e o save automático espaçado sem perder o que foi feito.
   Uso: node tests/pace.js   (precisa do Playwright; ver README) */
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Pace-Teste-Forte-123', PORT = 4700 + Math.floor(Math.random() * 90), H = 'http://127.0.0.1:' + PORT;
let failed = 0; const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x === undefined ? '' : ' (' + JSON.stringify(x) + ')')); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-pace-'));
async function api(p, b, tok) { const r = await fetch(H + p, { method: b ? 'POST' : 'GET', headers: Object.assign({ 'content-type': 'application/json', Origin: H }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: b ? JSON.stringify(b) : undefined }); return r.json(); }

(async () => {
    const { chromium } = require('playwright'); let browser = null;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    try {
        for (let i = 0; i < 80; i++) { try { if ((await fetch(H + '/healthz')).ok) break; } catch (e) { } await sleep(150); }
        browser = await chromium.launch(); const errs = [];
        const open = async (u, pw) => {
            const pg = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.syncs = []; pg.saves = 0;
            pg.on('websocket', (w) => w.on('framesent', (f) => { try { const m = JSON.parse(f.payload); if (m.t === 'sync') pg.syncs.push([Date.now(), m.d]); } catch (e) { } })); pg.on('request', (r) => { if (r.url().endsWith('/api/save')) pg.saves++; });
            await pg.goto(H + '/'); await pg.fill('#auth-user', u); await pg.fill('#auth-pass', pw); await pg.evaluate(() => [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click());
            await pg.waitForFunction(() => { try { return !!currentUser && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 30000 }); return pg;
        };
        const adm = await open('Admin', PW); for (let i = 0; i < 20; i++) { await sleep(700); if (await adm.evaluate(async () => { worldDirty = true; await saveDataNow(); const m = await window.api('/map'); return !!(m && m.worldData && Object.keys(m.worldData).length > 60); })) break; } await adm.close(); await sleep(5500);
        await api('/api/register', { username: 'Olheiro', password: 'Abacate!9x' }); await api('/api/register', { username: 'Boneco', password: 'Abacate!9x' });
        const pg = await open('Olheiro', 'Abacate!9x'), tok = (await api('/api/login', { username: 'Boneco', password: 'Abacate!9x' })).token;
        await pg.evaluate(() => { switchMap('vila_real', gameMaps.vila_real.spawn ? gameMaps.vila_real.spawn.x : 1400, gameMaps.vila_real.spawn ? gameMaps.vila_real.spawn.y : 1000); }); await sleep(2500);   // mapa sem monstros
        const rate = async (ms) => { pg.syncs.length = 0; await sleep(ms || 2500); return +(pg.syncs.length / (ms || 2500) * 1000).toFixed(1); };
        const me = await pg.evaluate(() => ({ x: player.x, y: player.y, map: netMap() })); let r;

        console.log('\n== envios por segundo');
        r = await rate(); ok(r >= 2.4 && r <= 4, 'sozinho e parado: devagar', r);
        const walk = pg.evaluate(async () => { const x = player.x; for (let i = 0; i < 50; i++) { player.x = player.destX = x + (i % 7) * 2; await new Promise((q) => setTimeout(q, 50)); } player.x = player.destX = x; }); r = await rate(); await walk; ok(r <= 4, 'sozinho andando: devagar também', r);
        const B = { x: me.x + 80, y: me.y, map: me.map, facing: { x: 0, y: 1 }, actionAnim: 0, combatLogs: [], ac: 1, lite: 1 }; let pa = 0, run = true, go = false, base = B.x, at = Date.now();
        const loop = (async () => { while (run) { if (go) { if (Math.abs(B.x - base) > 150) go = B.x > base ? -1 : 1; const n = Date.now(); B.x += go * 0.15 * (n - at); at = n; } else at = Date.now(); try { const q = await api('/api/sync', Object.assign({ pa }, B), tok); if (q.pn) pa = q.pn; } catch (e) { } await sleep(90); } })();
        await sleep(3500); r = await rate(); ok(r <= 4, 'os dois parados: devagar', r);
        go = 1; await sleep(700); r = await rate(); ok(r <= 4, 'só olhando o outro andar: devagar', r);
        const jump = await pg.evaluate(async () => { const xs = []; const t = performance.now(); while (performance.now() - t < 2500) { await new Promise(requestAnimationFrame); const o = otherPlayers.Boneco; if (o) xs.push([performance.now(), o.displayX]); } let m = 0, still = 0, run = 0; for (let i = 1; i < xs.length; i++) { const d = Math.abs(xs[i][1] - xs[i - 1][1]), dt = xs[i][0] - xs[i - 1][0]; m = Math.max(m, d / Math.max(8, dt)); run = d < 0.01 ? run + dt : 0; still = Math.max(still, run); } return { m: +m.toFixed(2), still: Math.round(still) }; });
        ok(jump.m < 0.5 && jump.still < 120, 'e ele anda liso (px por ms, ms travado)', jump);
        go = false; await sleep(2500); r = await rate(); ok(r <= 4, 'parou: volta a devagar', r);
        const home = B.x; B.x = me.x > 1400 ? 60 : 2700; B.y = me.y > 900 ? 60 : 1800; base = B.x + (me.x > 1400 ? 160 : -160); await sleep(2500); go = 1; r = await rate(); ok(r <= 4, 'o outro anda longe da tela: devagar', r);
        go = false; B.x = base = home; B.y = me.y; await sleep(3500); const mv = pg.evaluate(async () => { const x = player.x; for (let i = 0; i < 60; i++) { player.x = player.destX = x + (i % 7) * 2; await new Promise((q) => setTimeout(q, 50)); } player.x = player.destX = x; }); await sleep(300); r = await rate(2300); await mv; ok(r >= 8, 'eu ando com alguém no mapa: rápido', r);
        await sleep(3000); const lat = []; for (let i = 0; i < 6; i++) { pg.syncs.length = 0; const t = Date.now(); await pg.evaluate(() => { pendingCombatLogs.push({ id: 'zz9', dmg: 0, maxHp: 10 }); }); let h = null; while (!h && Date.now() - t < 1500) { h = pg.syncs.find((s) => s[1].combatLogs.length); await sleep(5); } lat.push(h ? h[0] - t : 9999); await sleep(430); } ok(Math.max(...lat) < 190, 'golpe sai na hora (ms)', lat);
        run = false; await loop;

        console.log('\n== salvar');
        await sleep(10500); pg.saves = 0; const t0 = Date.now(); await pg.evaluate(() => { window.__iv = setInterval(() => { player.stats.skills.mining.xp += 1; saveDataLogic(); }, 200); }); while (!pg.saves && Date.now() - t0 < 6000) await sleep(20); const first = Date.now() - t0; ok(first < 3200, '1ª mudança salva logo (ms)', first);
        await sleep(20500); ok(pg.saves >= 2 && pg.saves <= 4, 'jogando sem parar por 23 s: saves', pg.saves);
        const xp = await pg.evaluate(() => { clearInterval(window.__iv); player.stats.skills.mining.xp += 7; return player.stats.skills.mining.xp; }); await pg.goto('about:blank'); await sleep(900);
        const back = (await api('/api/login', { username: 'Olheiro', password: 'Abacate!9x' })).playerData; ok(back && back.stats.skills.mining.xp === xp, 'fechou a página antes do próximo save: nada se perdeu', [back && back.stats.skills.mining.xp, xp]);
        ok(!errs.length, 'sem erro na página', errs.slice(0, 3));
    } catch (e) { console.error(e); failed++; } finally { if (browser) await browser.close(); srv.kill('SIGTERM'); }
    await sleep(800); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' FALHA(S)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
