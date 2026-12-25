'use strict';
/* Outros jogadores no mapa (crowdsrv.js + public/crowd.js): o navegador recebe só o que mudou e monta a mesma lista de antes.
   Uso: node tests/crowd.js   (precisa do Playwright; ver README) */
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Crowd-Teste-Forte-123', PORT = 4600 + Math.floor(Math.random() * 90), H = 'http://127.0.0.1:' + PORT;
let failed = 0; const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x))); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-crowd-'));
let srv = null;
async function up() {
    srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    for (let i = 0; i < 80; i++) { try { if ((await fetch(H + '/healthz')).ok) return; } catch (e) { } await sleep(150); } throw new Error('servidor não subiu');
}
const down = () => new Promise((r) => { srv.once('exit', r); srv.kill('SIGTERM'); });
async function api(p, b, tok) { const r = await fetch(H + p, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json', Origin: H }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(b) }); return r.json(); }

(async () => {
    const { chromium } = require('playwright'); let browser = null;
    try {
        await up(); browser = await chromium.launch(); const errs = [];
        const bot = async (u) => { await api('/api/register', { username: u, password: 'Abacate!9x' }); const l = await api('/api/login', { username: u, password: 'Abacate!9x' }); const b = { u, tok: l.token, pa: 0, s: { x: 1000, y: 900, map: 'lumbridge', facing: { x: 0, y: 1 }, actionAnim: 0, combatLogs: [], ac: 1, lite: 1 } }; b.sync = async (extra) => { const r = await api('/api/sync', Object.assign({ pa: b.pa }, b.s, extra), b.tok); if (r.pn) b.pa = r.pn; return r; }; return b; };
        const open = async (u, pw) => {
            const pg = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); pg.on('pageerror', (e) => errs.push(e.message)); await pg.goto(H + '/');
            await pg.fill('#auth-user', u); await pg.fill('#auth-pass', pw); await pg.evaluate(() => [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click());
            await pg.waitForFunction(() => { try { return !!currentUser && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 30000 }); return pg;
        };
        const adm = await open('Admin', PW); for (let i = 0; i < 20; i++) { await sleep(700); if (await adm.evaluate(async () => { worldDirty = true; await saveDataNow(); const m = await api('/map'); return !!(m && m.worldData && Object.keys(m.worldData).length > 60); })) break; } await adm.close(); await sleep(5500);

        const B = await bot('Boneco'), C = await bot('Longe'), EQ = { weapon: { name: 'Espada de Bronze', slot: 'weapon' }, head: null };
        const LOOK = { sex: 'f', race: 'elf', hairStyle: 3, hair: '#aa3311', skin: '#f1c27d', shirt: '#22aa44', pants: '#4a3a2a', beard: 0 };
        console.log('\n== servidor');
        await B.sync({ equipment: EQ, look: LOOK }); let r = await C.sync();
        ok(r.pf === 1 && r.pl.Boneco && r.pl.Boneco.s.equipment.weapon.name === 'Espada de Bronze' && !r.players, '1ª resposta traz posição e aparência', r);
        await B.sync(); r = await C.sync(); ok(!r.pf && !r.pl, 'quem está parado não gera nada', r.pl);
        B.s.x += 12; await B.sync(); r = await C.sync(); ok(r.pl && r.pl.Boneco.p[0] === 1012 && !r.pl.Boneco.s, 'andou: só a posição', r.pl);
        ok(JSON.stringify(r.pl).length < 80, 'posição em ' + JSON.stringify(r.pl).length + ' bytes');
        await B.sync({ fx: [{ k: 'slash', c: '#ffffff', x: 1000, y: 900, tx: 1030, ty: 900 }] }); r = await C.sync(); const again = await C.sync(); ok(r.pl && r.pl.Boneco.f.length === 1 && !again.pl, 'magia chega uma vez só', [r.pl, again.pl]);
        B.s.x += 12; await B.sync(); C.pa = 5; r = await C.sync(); ok(r.pf === 1 && r.pl.Boneco.s && r.pl.Boneco.p[0] === 1024, 'resposta perdida: vai tudo de novo', r);
        const small = [0, 0, 300, 300]; await sleep(1100); await C.sync({ vr: small }); let seen = 0; for (let i = 0; i < 10; i++) { B.s.x += 5; await B.sync(); const q = await C.sync({ vr: small }); if (q.isHost) { seen = -1; break; } if (q.pl) seen++; await sleep(50); }
        ok(seen >= 0 && seen <= 1, 'fora da tela: no máximo 1 vez por segundo', seen); await sleep(1000); r = await C.sync({ vr: small }); ok(r.pl && r.pl.Boneco.p[0] === B.s.x, 'fora da tela: a posição ainda chega');
        C.s.x += 7; await C.sync(); r = await B.sync({ vr: small }); ok(r.isHost && r.pl && r.pl.Longe, 'anfitrião recebe todos a cada sync', r);
        r = await api('/api/sync', B.s, B.tok); ok(r.players && r.players.Longe && r.players.Longe.map === 'lumbridge' && !r.pn, 'aba antiga continua recebendo a lista completa');

        console.log('\n== navegador');
        await api('/api/register', { username: 'Olheiro', password: 'Abacate!9x' }); const pg = await open('Olheiro', 'Abacate!9x');
        const me = await pg.evaluate(() => ({ x: player.x, y: player.y })), live = [B, C]; Object.assign(B.s, { x: me.x + 80, y: me.y }); Object.assign(C.s, { x: 200, y: 200 });
        let run = true; const loop = (async () => { while (run) { for (const b of live) { const x = b.next || {}; b.next = null; try { await b.sync(x); } catch (e) { } } await sleep(90); } })();
        const other = (u) => pg.evaluate((n) => { const o = otherPlayers[n]; return o ? JSON.parse(JSON.stringify({ x: o.x, y: o.y, dx: o.displayX, w: o.equipment && o.equipment.weapon && o.equipment.weapon.name, hair: o.look && o.look.hairStyle, title: o.title, em: o._em && o._em.k, st: o.st })) : null; }, u);
        const until = async (f, ms) => { const t = Date.now(); let v; do { v = await f(); if (v) return v; await sleep(100); } while (Date.now() - t < (ms || 4000)); return v; };
        ok(await until(async () => { const o = await other('Boneco'); return o && o.w === 'Espada de Bronze' && o.hair === 3; }), 'vê a roupa e a aparência do outro', await other('Boneco'));
        ok(await until(async () => { const o = await other('Longe'); return o && o.x === 200; }), 'quem está longe aparece no mapa', await other('Longe'));
        for (let i = 0; i < 10; i++) { B.s.x += 8; await sleep(90); } ok(await until(async () => { const o = await other('Boneco'); return Math.abs(o.dx - B.s.x) < 1; }), 'anda até o lugar certo', [await other('Boneco'), B.s.x]);
        B.next = { equipment: { weapon: { name: 'Machado de Bronze', slot: 'weapon' } } }; ok(await until(async () => (await other('Boneco')).w === 'Machado de Bronze'), 'trocou de arma: aparece');
        B.next = { emote: 'heart' }; ok(await until(async () => (await other('Boneco')).em === 'heart'), 'emote aparece');
        await pg.evaluate(() => { window.__fx = 0; const o = SpellFx.play; SpellFx.play = function () { window.__fx++; return o.apply(this, arguments); }; });
        B.next = { fx: [{ k: 'slash', c: '#ffffff', x: B.s.x, y: B.s.y, tx: B.s.x + 30, ty: B.s.y }] }; await sleep(1200); const nfx = await pg.evaluate(() => window.__fx); ok(nfx === 1, 'golpe do outro é desenhado uma vez', nfx);
        B.s.st = 1; ok(await until(async () => (await other('Boneco')).st === 1), 'sentou'); delete B.s.st; ok(await until(async () => (await other('Boneco')).st === 0), 'levantou');
        await down(); await up(); B.next = { equipment: EQ, look: Object.assign({}, LOOK, { hairStyle: 5 }) }; ok(await until(async () => { const o = await other('Boneco'); return o && o.hair === 5 && o.w === 'Espada de Bronze'; }, 12000), 'servidor reiniciou: continua vendo com a aparência certa', await other('Boneco'));
        const m0 = C.s.map; C.s.map = 'floresta'; ok(await until(async () => !(await other('Longe'))), 'quem troca de mapa some'); C.s.map = m0; ok(await until(async () => !!(await other('Longe'))), 'quem volta aparece');
        live.length = 0; ok(await until(async () => !(await other('Boneco')) && !(await other('Longe')), 10000), 'quem sai do jogo some');
        run = false; await loop; ok(!errs.length, 'sem erro na página', errs.slice(0, 3));
    } catch (e) { console.error(e); failed++; } finally { if (browser) await browser.close(); if (srv && srv.exitCode === null) srv.kill('SIGTERM'); }
    await sleep(800); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' FALHA(S)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
