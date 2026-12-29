'use strict';
/* Praça cheia (crowdsrv.js + public/crowd.js + public/pace.js): com muita gente na tela a posição de cada pessoa vem em respostas alternadas, e o andar tem de continuar liso.
   Uso: node tests/praca.js   (precisa do Playwright; ver README) */
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Pace-Teste-Forte-123', PORT = 4700 + Math.floor(Math.random() * 90), H = 'http://127.0.0.1:' + PORT;
let failed = 0; const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x === undefined ? '' : ' (' + JSON.stringify(x) + ')')); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-praca-'));
async function api(p, b, tok, ip) { const r = await fetch(H + p, { method: b ? 'POST' : 'GET', headers: Object.assign({ 'content-type': 'application/json', Origin: H }, tok ? { Authorization: 'Bearer ' + tok } : {}, ip ? { 'x-forwarded-for': ip } : {}), body: b ? JSON.stringify(b) : undefined }); return r.json(); }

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
        const me = await pg.evaluate(() => ({ x: player.x, y: player.y, map: netMap() })); let r;
        console.log('\n== praça cheia');
        {   // 30 pessoas andando em volta: a posição de cada uma vem em respostas alternadas e, com o servidor cheio, mais espaçada; na tela o andar continua liso
            await pg.evaluate(([x, y]) => { player.x = player.destX = x; player.y = player.destY = y; }, [me.x, me.y]);
            const who = []; for (let i = 0; i < 30; i++) { const u = 'Gente' + i; const ip = '10.0.0.' + (i + 1); await api('/api/register', { username: u, password: 'Abacate!9x' }, null, ip); who.push({ tok: (await api('/api/login', { username: u, password: 'Abacate!9x' }, null, ip)).token, a: i, x: me.x + (i % 6 - 2.5) * 90, y: me.y + ((i / 6 | 0) - 2) * 70 }); }
            let on = true, gap = 100; const t0 = Date.now(), all = who.map(async (w, i) => { await sleep(i * 9); while (on) { const n = Date.now(), a = w.a + (n - t0) / 1000 * 2.6; try { await api('/api/sync', { x: w.x + Math.cos(a) * 38, y: w.y + Math.sin(a) * 38, map: me.map, facing: { x: 0, y: 1 }, actionAnim: 0, combatLogs: [], ac: 1, lite: 1, pa: 0, vr: [0, 0, 1, 1] }, w.tok); } catch (e) { } await sleep(Math.max(5, gap - (Date.now() - n))); } });
            const smooth = () => pg.evaluate(async () => { const P = {}, t0 = performance.now(); let k = 0; while (performance.now() - t0 < 5000) { await new Promise(requestAnimationFrame); if (++k % 6 === 0) { player.x += k % 12 ? 2 : -2; player.destX = player.x; } const t = performance.now(); for (const u in otherPlayers) if (/^Gente/.test(u)) (P[u] || (P[u] = [])).push([t, otherPlayers[u].displayX, otherPlayers[u].displayY]); } let bad = 0, n = 0; for (const u in P) { const v = P[u]; for (let i = 1; i < v.length; i++) { const dt = v[i][0] - v[i - 1][0]; if (dt < 4) continue; const s = Math.hypot(v[i][1] - v[i - 1][1], v[i][2] - v[i - 1][2]) / dt * 1000; n += dt; if (s < 20 || s > 250) bad += dt; } } return { n: Object.keys(P).length, bad: +(bad / n * 100).toFixed(1), full: Crowd.full, delay: Math.round(Pace.delay()) }; });
            await pg.evaluate(() => switchMap('floresta', 600, 600)); await sleep(6000);   // sai e volta: quem chega primeiro no mapa é o anfitrião, e ele recebe todas as posições sempre
            await pg.evaluate(([x, y]) => switchMap('vila_real', x, y), [me.x, me.y]); await sleep(3500);
            r = await smooth(); ok(r.n === 30 && r.full && r.delay >= 400 && r.bad < 12, '30 pessoas na tela, posição em respostas alternadas: todas andam lisas (% do tempo aos trancos)', r);
            const real = await pg.evaluate(() => Object.keys(otherPlayers).filter((u) => /^Gente/.test(u) && otherPlayers[u].map === netMap()).length); ok(real === 30, 'a lista de gente no mapa está completa', real);
            on = false; await Promise.all(all);
        }

        ok(!errs.length, 'sem erro na página', errs.slice(0, 3));
    } catch (e) { console.error(e); failed++; } finally { if (browser) await browser.close(); srv.kill('SIGTERM'); }
    await sleep(800); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' FALHA(S)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
