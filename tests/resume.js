'use strict';
/* Voltar sozinho depois de uma atualização ou queda (resumesrv.js + public/resume.js), com reinícios de verdade do servidor.
   Uso: node tests/resume.js [parte...]   partes: casa mundo itens queda seguranca (sem nada: todas, uma depois da outra). Precisa do playwright, como o smoke.js.
   Na frente do servidor fica um repassador que, como o Caddy da VM, responde 502 enquanto ele está fora do ar. "Atualizar" = parar com SIGTERM, trocar a versão do jogo e subir de novo. */
const { spawn } = require('child_process'), http = require('http'), net = require('net'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PASS = 'Abacate!9x', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; return c; };

/* cópia do jogo (para poder "publicar" uma versão nova sem mexer no repositório), servidor e repassador */
async function world(store) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-volta-')), app = path.join(dir, 'jogo'), data = path.join(dir, 'dados'), back = 20000 + Math.floor(Math.random() * 9000), port = back + 10000; fs.mkdirSync(app); fs.mkdirSync(data);
    for (const f of fs.readdirSync(ROOT)) if (/\.(js|json)$/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(app, f)); fs.cpSync(path.join(ROOT, 'public'), path.join(app, 'public'), { recursive: true });
    if (fs.existsSync(path.join(ROOT, 'node_modules'))) fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(app, 'node_modules'), 'dir');
    const px = http.createServer((q, r) => { const p = http.request({ host: '127.0.0.1', port: back, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); a.on('error', () => r.destroy()); }); p.on('error', () => { if (!r.headersSent) r.writeHead(502); r.end(); }); q.pipe(p); });
    px.on('upgrade', (q, s, h) => { const c = net.connect(back, '127.0.0.1', () => { c.write(q.method + ' ' + q.url + ' HTTP/1.1\r\n' + Object.keys(q.headers).map((k) => k + ': ' + q.headers[k]).join('\r\n') + '\r\n\r\n'); if (h.length) c.write(h); s.pipe(c); c.pipe(s); }); const end = () => { c.destroy(); s.destroy(); }; c.on('error', end); s.on('error', end); c.on('close', end); s.on('close', end); });
    await new Promise((r) => px.listen(port, '127.0.0.1', r));
    const W = { base: 'http://127.0.0.1:' + port, data, log: '', srv: null };
    W.up = async () => { W.srv = spawn(process.execPath, ['server.js'], { cwd: app, env: Object.assign({}, process.env, { PORT: String(back), HOST: '127.0.0.1', DATA_DIR: data, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', STORAGE: store || '', NODE_NO_WARNINGS: '1' }), stdio: ['ignore', 'pipe', 'pipe'] }); W.srv.stdout.on('data', (d) => { W.log += d; }); W.srv.stderr.on('data', (d) => { W.log += d; }); for (let i = 0; i < 120; i++) { try { if ((await fetch(W.base + '/healthz')).ok) return; } catch (e) { } await sleep(100); } throw new Error('não subiu: ' + W.log.slice(-600)); };
    W.down = (sig) => new Promise((r) => { const t = Date.now(); W.srv.once('exit', () => r(Date.now() - t)); W.srv.kill(sig || 'SIGTERM'); });
    W.publish = () => { const t = new Date(Date.now() + 1000 + Math.random() * 1000); fs.utimesSync(path.join(app, 'public', 'pace.js'), t, t); };   // arquivo mais novo em public/ = versão nova do jogo
    W.update = async (gap) => { const ms = await W.down(); W.publish(); await sleep(gap || 1500); await W.up(); return ms; };
    W.api = async (p, body, token) => { const r = await fetch(W.base + '/api' + p, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}), body: body ? JSON.stringify(body) : undefined }); let j = {}; try { j = await r.json(); } catch (e) { } j._s = r.status; return j; };
    W.end = async () => { try { W.srv.kill('SIGKILL'); } catch (e) { } px.close(); px.closeAllConnections && px.closeAllConnections(); await sleep(200); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
    await W.up(); return W;
}
const until = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000 }).then(() => true, () => false);
/* jogadores: conta criada pela API, entrada com a senha pela tela */
async function players(W, names, errs) {
    const { chromium } = require('playwright'), browser = await chromium.launch(), P = { browser };
    P.open = async (user, pass) => {
        const ctx = await browser.newContext({ viewport: { width: 1000, height: 680 } }), page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); page.loads = 0; page.on('load', () => { page.loads++; }); page.user = user; await P.login(page, user, pass || PASS); return page;
    };
    P.login = async (page, user, pass) => { await page.goto(W.base + '/'); await page.fill('#auth-user', user); await page.fill('#auth-pass', pass || PASS); await page.click('.login-box button[type=submit]'); await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.casa && !window._worldHold && gameLoopStarted; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.addStyleTag({ content: '#modal-overlay,.toast{display:none!important}' }); };
    const M = P.admin = await P.open('Admin', PW); await until(M, () => !!(gameMaps.vila_real && gameMaps.vila_real.c9), null, 40000); await M.evaluate(() => saveDataLogic(false, true)); await sleep(1500);   // o primeiro login do Admin monta o mundo
    for (const u of names) { const r = await W.api('/register', { username: u, password: PASS }); if (!r.success) throw new Error('conta ' + u + ' ' + JSON.stringify(r)); }
    const L = await Promise.all(names.map((u) => P.open(u))); names.forEach((u, i) => { P[u] = L[i]; }); return P;
}
const HOUSE = [{ k: 'dummy', x: 120, y: 200, r: 0 }, { k: 'archery', x: 200, y: 180, r: 0 }, { k: 'punchbag', x: 330, y: 190, r: 0 }, { k: 'library', x: 560, y: 180, r: 0 }, { k: 'hottub', x: 700, y: 400, r: 0 }, { k: 'chair', x: 150, y: 430, r: 0 }, { k: 'furnace', x: 640, y: 170, r: 0 }];
const enter = (page, owner, x, y) => page.evaluate(async ([owner, x, y]) => { const q = gameMaps.vila_real.entities.find((o) => o.type === 'house' && o.style !== 'castle'); switchMap('vila_real', q.x, q.y + q.h + 40); await World2.enterHouse({ owner, x: q.x + 20, y: q.y + q.h - 60, w: 60, h: 80 }); player.x = player.destX = x; player.y = player.destY = y; }, [owner, x, y]);
const back = (page, ms) => until(page, () => { try { return !!currentUser && gameLoopStarted && !Resume.frozen() && document.getElementById('login-overlay').style.display === 'none'; } catch (e) { return false; } }, null, ms || 30000);
const note = (page) => until(page, () => !!document.getElementById('volta-nota'), null, 25000).then(() => page.evaluate(() => { const n = document.getElementById('volta-nota'); return n ? n.innerText.replace(/\n/g, ' ') : ''; }));

const PARTS = {
    /* em casa: cinco treinos, um deles na casa de outra pessoa, e alguém sentado */
    async casa(errs) {
        const W = await world('sqlite'), P = await players(W, ['Dona', 'Amiga', 'Primo', 'Tia', 'Vizinho', 'Solta'], errs), who = ['Dona', 'Amiga', 'Primo', 'Tia', 'Vizinho', 'Solta'];
        try {
            await enter(P.Dona, 'Dona', 440, 470); await P.Dona.evaluate((l) => { player.house.items = l; World2.refreshHouse(); return saveDataNow(true); }, HOUSE);
            const g = await P.Dona.evaluate(() => api('/house', { a: 'guests', list: ['Amiga', 'Primo', 'Tia', 'Vizinho', 'Solta'] })); await P.Dona.evaluate((l) => { player.house.guests = l; return saveDataNow(true); }, g.guests);
            await Promise.all(['Amiga', 'Primo', 'Tia', 'Vizinho', 'Solta'].map((u) => enter(P[u], 'Dona', 440, 470)));
            const fk = { Dona: 'dummy', Amiga: 'archery', Primo: 'punchbag', Tia: 'library', Vizinho: 'hottub' };
            for (const u of Object.keys(fk)) await P[u].evaluate((k) => { const o = gameMaps.casa.entities.find((e) => e.fk === k); player.x = player.destX = o.x + o.w / 2; player.y = player.destY = o.y + o.h + 24; tryInteract(o); }, fk[u]);
            await P.Solta.evaluate(() => { const o = gameMaps.casa.entities.find((e) => e.fk === 'chair'); player.x = player.destX = o.x + 14; player.y = player.destY = o.y + 60; Seat.click(o, player); }); await until(P.Solta, () => Seat.on());
            for (const p of Object.values(fk)) void p; await until(P.Dona, () => World2.trainInfo() && World2.trainInfo().n >= 1, null, 20000);
            const st = (u) => P[u].evaluate(() => ({ x: Math.round(player.x), y: Math.round(player.y), map: currentMap, house: World2.houseKey(), t: World2.trainInfo(), seat: Seat.info(), xp: Object.values(player.stats.skills).reduce((a, s) => a + s.xp, 0), coins: getInvCount('Coins'), inv: player.inventory.length }));
            const b = {}; for (const u of who) b[u] = await st(u);
            const ms = await W.update(); ok(/todos salvaram/.test(W.log), 'o servidor esperou os ' + (who.length + 1) + ' navegadores salvarem antes de fechar (' + ms + ' ms)');
            const r = await Promise.all(who.map((u) => back(P[u]))); ok(r.every(Boolean), 'todos entraram sozinhos, sem senha (' + who.filter((u, i) => r[i]).length + ' de ' + who.length + ')');
            const n = await Promise.all(who.map((u) => note(P[u]))); ok(P.Dona.loads === 2, 'a página recarregou uma vez só, com a versão nova');
            for (const u of who) {
                const a = await st(u), B = b[u], same = a.map === 'casa' && a.house === B.house && Math.hypot(a.x - B.x, a.y - B.y) < 8;
                ok(same && (u === 'Solta' ? !!a.seat && a.seat.sx === B.seat.sx : !!a.t && a.t.fk === fk[u] && a.t.id === B.t.id && a.t.n >= B.t.n), u + ': mesma casa, mesmo lugar e ' + (u === 'Solta' ? 'sentada na mesma cadeira' : 'no mesmo treino, ' + fk[u]) + (same ? '' : ' ' + JSON.stringify([B, a]))); ok(a.xp >= B.xp && a.coins === B.coins && a.inv === B.inv && a.xp - B.xp < 500, u + ': XP, moedas e mochila iguais ou com o que rendeu depois (+' + Math.round(a.xp - B.xp) + ' XP)');
            }
            ok(n.every((t) => /continua o que estava fazendo/.test(t)), 'o aviso diz que a ação continua' + (n.every((t) => /continua/.test(t)) ? '' : ' ' + JSON.stringify(n)));
            const n0 = await P.Tia.evaluate(() => World2.trainInfo().n); ok(await until(P.Tia, (n0) => World2.trainInfo() && World2.trainInfo().n > n0, n0, 15000), 'o treino segue rendendo depois da volta');
            // quem fica duas atualizações seguidas, e quem perde o convite no meio
            await P.Dona.evaluate(() => { player.house.guests = player.house.guests.filter((g) => g !== 'Primo'); return api('/house', { a: 'guests', list: player.house.guests }).then(() => 1); }); await W.update(); await Promise.all(['Dona', 'Primo'].map((u) => back(P[u])));
            ok(await until(P.Dona, () => !!World2.trainInfo(), null, 20000), 'segunda atualização seguida: volta de novo ao treino'); ok(await until(P.Primo, () => currentMap === 'vila_real', null, 15000), 'quem perdeu o convite volta para a rua, na porta da casa');
        } finally { await P.browser.close(); await W.end(); }
    }
};
module.exports = { world, players, until, back, note, enter, ok, sleep, HOUSE, PASS, PW };
if (require.main === module) (async () => {
    const only = process.argv.slice(2).filter((a) => PARTS[a]); for (const p of only.length ? only : Object.keys(PARTS)) { console.log(p + ':'); const errs = []; try { await PARTS[p](errs); } catch (e) { ok(false, 'exceção: ' + e.stack.split('\n').slice(0, 3).join(' ')); } ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 4).join(' | ') : '')); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
