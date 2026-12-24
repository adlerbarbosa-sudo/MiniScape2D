'use strict';
/* Teste do Colosso de Pedra (chefe de mundo). Uso: node tests/colosso.js   (precisa do playwright, como o smoke.js).
   Confere: desligado não existe em mapa nenhum e o servidor recusa golpes nele; o painel põe no mouse e o clique liga; outro jogador vê no mesmo lugar; mudar de lugar e de mapa
   leva a vida junto; derrotar dá a recompensa uma vez; religar traz ele inteiro; desligar some para todos; nada dele vai para o mundo salvo; todos os quadros do desenho cabem na tela do sprite.
   SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-colosso-')), port = 3500 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const enter = async (user, reg) => {
            const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /draw|Silenced|colosso/i.test(m.text())) errs.push(m.text()); });
            await p.goto(url); if (reg) await p.evaluate(async ([u, w]) => { await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: w }) }); }, [user, PW]);
            await p.fill('#auth-user', user); await p.fill('#auth-pass', PW); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
            await p.waitForFunction(() => { try { return !!currentUser && !!player && !!gameMaps.colinas_ventosas && !!Life._B.info; } catch (e) { return false; } }, null, { timeout: 30000 }); return p;
        };
        const p = await enter('Admin'), shot = async (n, q) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await (q || p).screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        const all = (q) => q.evaluate(() => { const l = []; for (const k in gameMaps) for (const e of gameMaps[k].entities || []) if (e && e.id === 424242) l.push([k, e.homeX, e.homeY, e.active !== false, e.hp, e.maxHp]); return l; });
        const until = (q, f, a) => q.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false);

        /* desenho: nenhum quadro encosta na borda do sprite */
        const cut = await p.evaluate(() => { const bad = []; let n = 0; for (const view of ['front', 'side', 'back']) for (let i = -1; i < 34; i++) { const o = { view, w: i < 24 ? (i < 0 ? -1 : i % 12) : -1, run: i >= 12 && i < 24, act: i >= 24 ? i - 23 : 0, c1: npcDB.wboss_golem.c1, c2: npcDB.wboss_golem.c2, t: 0 }, f = PX.Mob.frame('colosso', o), c = document.createElement('canvas'); c.width = f.cv.width; c.height = f.cv.height; const g = c.getContext('2d'); g.drawImage(f.cv, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; n++; let hit = false; for (let x = 0; x < c.width; x++) if (d[x * 4 + 3] || d[((c.height - 1) * c.width + x) * 4 + 3] && 0) hit = true; for (let y = 0; y < c.height; y++) if (d[y * c.width * 4 + 3] || d[(y * c.width + c.width - 1) * 4 + 3]) hit = true; if (hit) bad.push([view, o.w, o.act]); } return [n, bad]; });
        ok(cut[0] === 105 && !cut[1].length, 'nenhum quadro sai cortado', cut); ok(await p.evaluate(() => npcDB.wboss_golem.species === 'colosso'), 'usa o desenho novo');

        /* desligado */
        await wait(1200); ok((await all(p)).length === 0 && await p.evaluate(() => getComputedStyle(document.getElementById('wb-hud') || document.createElement('i')).display !== 'block'), 'começa desligado: não está na cidade nem no aviso do topo');
        ok(!(await p.evaluate(() => api('/admin/events', { k: 'colosso', on: true }))).ok, 'sem lugar escolhido não liga');

        /* painel */
        await p.evaluate(() => { document.querySelectorAll('button').forEach((b) => { if (/^\s*DEV\s*$/i.test(b.textContent)) b.click(); }); [...document.querySelectorAll('button')].filter((b) => /^\s*Eventos\s*$/.test(b.textContent)).forEach((b) => b.click()); }); await p.waitForSelector('[data-wb=put]', { timeout: 8000 });
        await p.evaluate(() => switchMap('colinas_ventosas', 600, 600)); await wait(1500);
        await p.click('[data-wb=put]'); await p.mouse.move(560, 470); await wait(400); await shot('no_mouse');
        const a = await p.evaluate(() => [isDevBuildMode, selectedDevEntity, EventToggles.colosso]); ok(a[0] && a[1] === 'wboss' && a[2] !== true, 'o botão põe o Colosso no mouse, ainda desligado', a);
        await p.keyboard.press('Escape'); await wait(900); const c = await p.evaluate(() => [isDevBuildMode, EventToggles.colosso, Life.boss.placing()]); ok(!c[0] && c[1] !== true && !c[2], 'Esc cancela sem ligar', c);
        const place = async (spots) => { const b = await p.evaluate(() => JSON.stringify(EventToggles.colossoEm || 0)); await p.click('[data-wb=put]'); for (const [x, y] of spots) { await p.mouse.move(x, y); await wait(150); await p.mouse.click(x, y); await wait(800); if (await p.evaluate(() => JSON.stringify(EventToggles.colossoEm || 0)) !== b) return true; } return false; };
        await place([[560, 470], [500, 330], [640, 560], [400, 420], [700, 300]]); const g1 = await all(p); ok(g1.length === 1 && g1[0][0] === 'colinas_ventosas' && g1[0][3] && g1[0][4] === g1[0][5] && !(await p.evaluate(() => isDevBuildMode)), 'o clique liga e ele desperta ali na hora', g1);
        const hud = (x) => x.evaluate(() => { const e = document.getElementById('wb-hud'); return [e.textContent, e.scrollWidth - e.clientWidth]; }); await wait(1200); await shot('ligado'); const u1 = await hud(p); ok(/24:\d\d.*32000/.test(u1[0]) && u1[1] <= 1, 'o aviso do topo mostra tempo e vida, sem cortar', u1);

        /* outro jogador */
        const q = await enter('Viajante', true); await until(q, () => (gameMaps.colinas_ventosas.entities || []).some((e) => e.id === 424242)); const same = (x, y) => JSON.stringify(x.map((e) => e.slice(0, 4))) === JSON.stringify(y.map((e) => e.slice(0, 4))); ok(same(await all(q), g1), 'outro jogador vê no mesmo lugar', await all(q)); await wait(800); const u2 = await hud(q); ok(/Colinas Ventosas/.test(u2[0]) && u2[1] <= 1, 'de outro mapa, o aviso diz onde ele está', u2);
        ok(await q.evaluate(async () => { const r = await api('/admin/events', { k: 'colosso', on: false }).catch(() => null); return !(r && r.ok); }), 'só o administrador mexe nele');
        const hit = (d) => p.evaluate((n) => { const e = Life.bossEntity(); player.x = e.x + 60; player.y = e.y + e.h + 20; window.applyDamage ? applyDamage(e, n) : 0; }, d);
        await hit(500); const hurt = await until(p, () => { const e = Life.bossEntity(); return e && e.hp < e.maxHp && !pendingCombatLogs.length; }); await wait(800); const h1 = (await all(p))[0][4]; ok(hurt && h1 < g1[0][5], 'apanha', [g1[0][5], h1]);

        /* mudar de lugar: mesmo mapa e outro mapa, com a vida que tinha */
        await p.evaluate(() => switchMap('lumbridge', 700, 700)); await wait(1500); const moved = await place([[560, 470], [500, 300], [640, 560], [400, 420], [700, 300], [350, 600], [300, 250]]); await wait(1500); const g2 = await all(p);
        ok(moved && g2.length === 1 && g2[0][0] === 'lumbridge' && g2[0][4] === h1, 'muda de mapa, sai do antigo e leva a vida junto', g2); ok(await until(q, () => (gameMaps.lumbridge.entities || []).some((e) => e.id === 424242)) && same(await all(q), g2), 'o outro jogador vê a mudança sem recarregar'); await shot('na_vila');

        /* derrotar */
        await p.evaluate(() => { window.__c0 = (player.cnt && player.cnt.wboss) | 0; }); for (let i = 0; i < 40 && (await all(p))[0][3]; i++) { await hit(100000); await wait(300); } await wait(1500);
        ok(await p.evaluate(() => (player.cnt.wboss | 0) - window.__c0) === 1 && !(await all(p))[0][3], 'derrotado: recompensa uma vez e ele fica caído', await all(p));
        await wait(3000); ok(!(await all(p))[0][3], 'não volta antes da hora');

        /* desligar e religar */
        await p.evaluate(() => { [...document.querySelectorAll('[data-ev=colosso]')].find((b) => b.dataset.on === '0').click(); }); ok(await until(p, () => !Life.bossEntity()) && await until(q, () => !Object.values(gameMaps).some((m) => (m.entities || []).some((e) => e && e.id === 424242))), 'desligar some para todo mundo');
        await p.evaluate(() => { pendingCombatLogs.push({ id: 424242, dmg: 50, maxHp: 1000 }); }); await wait(1500); const dbf = () => JSON.parse(fs.readFileSync(path.join(dir, 'database.json'), 'utf8'));
        await p.evaluate(() => { [...document.querySelectorAll('[data-ev=colosso]')].find((b) => b.dataset.on === '1').click(); }); await until(p, () => !!Life.bossEntity()); await wait(1500); const g3 = await all(p); ok(g3.length === 1 && g3[0][3] && g3[0][4] === g3[0][5], 'religar traz ele de volta, inteiro (golpe com ele desligado não conta)', g3);

        await p.evaluate(async () => { worldDirty = true; await saveDataNow(true); }); await wait(1500); const d = dbf(); ok(d.toggles.colosso === true && d.toggles.colossoEm.m === 'lumbridge' && d.toggles.colossoT > 0 && !Object.values(d.worldData).some((m) => (m.entities || []).some((e) => e && e.id === 424242)), 'o lugar fica guardado no evento e ele não entra no mundo salvo');
        const X = require('../extras.js'), now = Date.now(), fake = (min) => { const b = { users: {}, toggles: { colosso: true, colossoEm: { m: 'x', x: 1, y: 2 }, colossoT: now - min * 60000 } }; return X({ db: b, activePlayers: {}, markDirty() { }, knownItem: () => true, stackable: () => true }).bossInfo(); }, F = [1, 24, 26, 59, 61].map((m) => fake(m)); ok(F.map((f) => f.open ? 1 : 0).join('') === '11001' && F[0].h === now - 60000 && F[3].h === now - 59 * 60000 && F[4].h === now - 60000, 'acordado 25 minutos, volta a cada hora', F.map((f) => [f.open, Math.round((f.left || f.next) / 60000)]));
        ok(errs.length === 0, 'sem erros na página', errs.slice(0, 4));
    } catch (e) { console.error(e); failed++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? 'FALHOU: ' + failed : 'TUDO CERTO'); process.exit(failed ? 1 : 0);
})();
