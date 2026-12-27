'use strict';
/* Voltar sozinho depois de uma atualização ou queda (resumesrv.js + public/resume.js), com reinícios de verdade do servidor.
   Uso: node tests/resume.js [parte...]   partes: fechar casa mundo itens mapa versao queda fogos luzes seguranca (sem nada: todas, uma depois da outra). Precisa do playwright, como o smoke.js.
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

const tough = async (page) => { const f = () => setInterval(() => { try { if (player.stats.hp > 0) player.stats.hp = player.stats.maxHp; } catch (e) { } }, 60); await page.addInitScript(f); await page.evaluate(f); };   // arqueiro que não cai antes do fim do teste

const PARTS = {
    /* a cópia de rotina caindo entre o último retrato e a saída do servidor: os itens do chão continuam guardados (sem navegador) */
    async fechar() {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-fechar-')), si = global.setInterval, jobs = [], open = () => { const drops = { pantano: {} }, seen = {}; global.setInterval = (f, ms) => { if (ms === 15000) jobs.push(f); return { unref() { } }; };
            try { const R = require('../resumesrv')({ getDB: () => ({ users: {}, sessions: {} }), dataDir: dir, activePlayers: { Ana: { lastSeen: Date.now(), map: 'pantano' } }, markDirty() { }, slog() { } }); R.add('drops', (clean) => (clean ? drops : undefined), (d) => { seen.d = d; }); return { R, drops, seen }; } finally { global.setInterval = si; } };
        try {
            const a = open(); a.drops.pantano.moeda1 = { item: 'Coins', qty: 777, by: 'Ana' }; jobs[0](); const b = open(); b.R.load(); ok(!b.seen.d, 'parou sem aviso: os itens do chão ficam por conta de quem largou');
            a.R.save(true); jobs[0](); const c = open(), l = c.R.load(); ok(l && l.clean && c.seen.d && c.seen.d.pantano.moeda1.qty === 777, 'fechou normalmente: a cópia de rotina não apaga os itens do chão já guardados');
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
    /* fogueiras: a fixa do mapa é uma só, aconteça o que acontecer; a acesa por alguém aparece para todos uma vez; nada mais se repete */
    async fogos(errs) {
        const W = await world(''), P = await players(W, ['Ana', 'Bia'], errs), { Ana, Bia, admin } = P, all = [Ana, Bia, admin];
        const count = (p) => p.evaluate(() => { const E = gameMaps[currentMap].entities.filter((o) => o && o.active !== false), f = E.filter((o) => o.type === 'fire'); return { map: currentMap, fixa: f.filter((o) => o.x === 1050 && o.y === 880).length, acesa: f.filter((o) => o.x === 900 && o.y === 900).length, pilha: E.filter((o) => o.type === 'ground_item' && o.item === 'Coins' && o.qty === 777).length, resto: Object.keys(gameMaps).filter((k) => !/^casa|^fenda$/.test(k)).map((k) => k + ':' + gameMaps[k].entities.filter((o) => o && o.type !== 'fire' && o.type !== 'ground_item' && !o.wb && !o.nf).length).join(' ') }; });
        const fine = (c) => c.every((q) => q.map === 'pantano' && q.fixa === 1 && q.acesa === 1 && q.pilha === 1);
        const same = async (msg) => { let c = await Promise.all(all.map(count)); const t = Date.now(); while (!fine(c) && Date.now() - t < 6000) { await sleep(150); c = await Promise.all(all.map(count)); } const good = fine(c);   /* mapa recém-trocado: o que é dos outros volta no sync seguinte */ ok(good, msg + ': uma fogueira fixa, uma acesa e uma pilha de moedas para cada um' + (good ? '' : ' ' + JSON.stringify(c.map((q) => [q.map, q.fixa, q.acesa, q.pilha])))); return c; };
        try {
            await tough(Ana); await tough(Bia); await Promise.all(all.map((p) => p.evaluate(() => { switchMap('pantano', 960, 930); })));
            await Ana.evaluate(() => { gameMaps.pantano.entities.push({ id: newEntId(), type: 'fire', name: 'Fire', x: 900, y: 900, w: 30, h: 30, active: true, life: 17000 }, { id: newEntId(), type: 'ground_item', item: 'Coins', qty: 777, x: 950, y: 940, w: 20, h: 20, active: true, np: 1, life: 17000 }); });
            await until(Bia, () => gameMaps.pantano.entities.some((o) => o.type === 'ground_item' && o.qty === 777)); await sleep(1200); const a = await same('no começo');
            const save = async () => { await admin.evaluate(() => { saveDataLogic(false, true); return saveDataNow(true); }); await sleep(1500); };
            for (let i = 1; i <= 3; i++) { await save(); await W.update(); await Promise.all(all.map((p) => back(p))); await sleep(1200); await save(); await save(); await same('depois de ' + i + ' atualização(ões) e ' + i * 3 + ' mapas salvos'); }
            const b = await Promise.all(all.map(count)); ok(b.every((q, i) => q.resto === a[i].resto), 'nenhuma árvore, móvel, bicho, canteiro ou construção se repetiu em nenhum mapa');
            await Bia.evaluate(() => { DropSync.onSync([], []); }); await sleep(400); ok((await count(Bia)).fixa === 1, 'a fogueira fixa não apaga quando o servidor esquece as acesas');
            const n = (p) => p.evaluate(() => getInvCount('Coins')), n0 = await n(Ana) + await n(Bia); await Promise.all([Ana, Bia].map((p) => p.evaluate(() => { player.x = player.destX = 950; player.y = player.destY = 940; gameMaps.pantano.entities.filter((o) => o.type === 'ground_item' && o.qty === 777).forEach((o) => { DropSync.pick(o); DropSync.pick(o); }); }))); await sleep(2500);
            ok(await n(Ana) + await n(Bia) - n0 === 777, 'os dois tentam pegar a pilha juntos: as moedas vão para um só, uma vez');
            // um mundo que já estava guardado com a pilha
            await Promise.all(all.map((p) => p.close())); await W.down(); const F = path.join(W.data, 'database.json'), d = JSON.parse(fs.readFileSync(F, 'utf8')), m = d.worldData.pantano, base = m.entities.length, one = m.entities.find((o) => o.type === 'fire');
            for (let i = 0; i < 2500; i++) m.entities.push(Object.assign({}, one, { life: 2e9 - i, sid: 'abc' + (100000 + i) })); m.entities.push(Object.assign({}, one, { x: 1100 }), { id: 5, type: 'fire', name: 'Fire', x: 300, y: 300, w: 30, h: 30, active: true, life: 800 }, { id: 6, type: 'fire', name: 'Fire', x: 600, y: 600, w: 30, h: 30, active: true, sh: 1, sid: 'xyz123456', life: 9000 }, { id: 7, type: 'fire', name: 'Fire', x: 600, y: 600, w: 30, h: 30, active: true, life: 8000 }); fs.writeFileSync(F, JSON.stringify(d)); W.log = ''; await W.up();
            const back2 = await P.open('Ana'), g = await back2.evaluate(() => { const E = gameMaps.pantano.entities, f = E.filter((o) => o.type === 'fire'); return { n: E.length, f: f.map((o) => [o.x, o.y, !!o.sid]) }; });
            ok(g.n === base + 2 && JSON.stringify(g.f) === '[[1050,880,false],[1100,880,false],[600,600,false]]', 'mundo guardado com 2500 cópias: ao subir ficam só as fogueiras de lugares diferentes, e o resto do mapa igual' + (g.n === base + 2 ? '' : ' ' + JSON.stringify([base, g]).slice(0, 300)));
            ok(fs.readdirSync(path.join(W.data, 'backups')).some((f) => /^world-/.test(f) && /antes de tirar fogueiras/.test(fs.readFileSync(path.join(W.data, 'backups', f), 'utf8').slice(-200))), 'o mundo de antes foi guardado em backups');
        } finally { await P.browser.close(); await W.end(); }
    },

    /* luzes empilhadas nunca viram um borrão branco, e uma luz sozinha continua igual */
    async luzes(errs) {
        const W = await world(''), P = await players(W, [], errs), p = P.admin;
        try {
            const look = (what, n) => p.evaluate(([what, n]) => {
                const cv = document.createElement('canvas'); cv.width = 400; cv.height = 400; const g = cv.getContext('2d'); g.fillStyle = '#46503c'; g.fillRect(0, 0, 400, 400); const E = [];
                for (let i = 0; i < n; i++) E.push(Object.assign({ id: 9e5 + i, x: 185, y: 185, w: 30, h: 30, active: true }, what)); Env.setDebugFrac(0); Env.forceWeather('clear'); Quality.set(2, true);
                const V = { x: 0, y: 0, w: 400, h: 400 }, go = (l) => Env.draw(g, cv, { x: 0, y: 0 }, { id: 'pantano', width: 2000, height: 1400, entities: l }, V, { x: 3000, y: 3000 }, window._lt = (window._lt || 1e6) + 0.1);
                for (let i = 0; i < 120; i++) go([]); g.fillStyle = '#46503c'; g.globalAlpha = 1; g.fillRect(0, 0, 400, 400); const t = performance.now(); go(E); const ms = performance.now() - t; const px = (x, y) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3); return { mid: px(200, 200), side: px(240, 200), ms };
            }, [what, n]);
            const F = { type: 'fire', life: 2e9 }; const one = await look(F, 1);
            for (const [nm, w, n] of [['3000 fogueiras', F, 3000], ['60 postes', { type: 'decor', kind: 'lamp' }, 60], ['60 tochas', { type: 'decor', kind: 'torch' }, 60], ['60 fornalhas', { type: 'furnace' }, 60], ['80 portais', { type: 'portal' }, 80], ['200 itens raros', { type: 'ground_item', item: 'Dragon Sword' }, 200]]) { const q = await look(w, n), white = (c) => c[0] > 250 && c[1] > 250 && c[2] > 250; ok(!white(q.mid) && !white(q.side) && Math.min(...q.side) < 190, nm + ' no mesmo lugar: a luz não estoura (centro ' + q.mid + ', ao lado ' + q.side + ', ' + q.ms.toFixed(1) + ' ms)'); }
            ok(one.mid[0] > one.side[0] && one.side[0] > 100, 'uma fogueira sozinha ilumina como antes (centro ' + one.mid + ', ao lado ' + one.side + ')');
        } finally { await P.browser.close(); await W.end(); }
    },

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
    },

    /* fora de casa: um jogador no meio de cada tipo de ação */
    async mundo(errs) {
        const who = ['Lenha', 'Minas', 'Rede', 'Vara', 'Cozinha', 'Forja', 'Arco', 'Fraco', 'Anda'], W = await world('sqlite'), P = await players(W, who, errs), inv = (p, n) => p.evaluate((n) => getInvCount(n), n), busyAs = (p, t) => until(p, (t) => player.isPerformingAction && player.actionType === t, t, 20000);
        try {
            const near = (p, type, give) => p.evaluate(([type, give]) => { give.forEach(([n, q]) => addInvItem(n, q)); const mk = Object.keys(gameMaps).find((k) => k !== 'casa' && (gameMaps[k].entities || []).some((o) => o.type === type && o.active !== false)); const o = gameMaps[mk].entities.find((e) => e.type === type && e.active !== false); switchMap(mk, o.x + (o.w || 30) / 2, o.y + (o.h || 30) + 22); setPendingAction(o); return mk + ' ' + o.id; }, [type, give]);
            await near(P.Lenha, 'tree', [['Bronze Axe', 1]]); await near(P.Minas, 'rock_copper', [['Bronze Pickaxe', 1]]); await near(P.Forja, 'furnace', [['Copper Ore', 6], ['Tin Ore', 6]]);
            await P.Rede.evaluate(() => { addInvItem(Fishing.NET, 1); const mk = Object.keys(gameMaps).find((k) => (gameMaps[k].entities || []).some((o) => o.type === 'fishing_spot')), o = gameMaps[mk].entities.find((e) => e.type === 'fishing_spot'); switchMap(mk, o.x + 23, o.y + 23); player.x = player.destX = o.x + 23; player.y = player.destY = o.y + 40; Fishing.start(o, 'net'); });
            await P.Vara.evaluate(() => { addInvItem(Fishing.ROD, 1); addInvItem(Fishing.BAITS[0].n, 9); const mk = Object.keys(gameMaps).find((k) => (gameMaps[k].entities || []).some((o) => o.type === 'fishing_spot')), o = gameMaps[mk].entities.find((e) => e.type === 'fishing_spot'); switchMap(mk, o.x + 23, o.y + 23); player.x = player.destX = o.x + 23; player.y = player.destY = o.y + 40; Fishing.cfg.wait = 0.05; Fishing.start(o, 'rod'); });
            await P.Cozinha.evaluate(() => { addInvItem('Raw Fish', 12); const m = gameMaps[currentMap]; m.entities.push({ id: newEntId(), type: 'fire', name: 'Fire', x: player.x - 15, y: player.y - 40, w: 30, h: 30, active: true, life: 9000 }); tryInteract(m.entities[m.entities.length - 1]); });
            const mob = (p, bow) => p.evaluate((bow) => { let best = null; for (const k of Object.keys(gameMaps)) for (const o of gameMaps[k].entities || []) if (o.type === 'enemy' && o.active && !o.wb && npcDB[o.dbKey] && (bow ? o.dbKey === 'golem_rubro' : npcDB[o.dbKey].behavior === 'aggressive') && k !== 'casa' && (!best || o.maxHp < best.o.maxHp) && o.maxHp > 60) best = { k, o }; switchMap(best.k, best.o.x + best.o.w / 2 + (bow ? 90 : 0), best.o.y + best.o.h + 14); if (bow) { player.equipment.weapon = Object.assign({}, itemDB.Shortbow); player.equipment.ammo = Object.assign({}, itemDB['Bronze Arrow'], { qty: 300 }); beginAttack(best.o); window._foe = String(best.o.id); } else { player.stats.hp = 3; best.o.aggroTarget = currentUser; window._foe = String(best.o.id); } return best.o.dbKey + ' ' + best.k; }, bow);
            await tough(P.Arco); await mob(P.Arco, true); await P.Anda.evaluate(() => { player.mounts = { cavalo: { lvl: 1, xp: 0 } }; const id = Object.keys(Pets.MOUNTS || {}).find((k) => k) || 'cavalo'; player.mounts = { [id]: { lvl: 1, xp: 0 } }; player.mount = id; Pets.mount(); });
            ok(await busyAs(P.Lenha, 'chop'), 'preparo: cortando árvore'); ok(await busyAs(P.Minas, 'mine'), 'preparo: minerando'); ok(await busyAs(P.Forja, 'smelt'), 'preparo: fundindo'); ok(await busyAs(P.Rede, 'fish'), 'preparo: pescando com rede'); ok(await busyAs(P.Cozinha, 'cook'), 'preparo: cozinhando');
            await until(P.Arco, () => rangedTarget && rangedTarget.hp < rangedTarget.maxHp, null, 25000); await mob(P.Fraco, false);
            await P.Vara.evaluate(() => { window._bite = 0; const t = setInterval(() => { const s = Fishing.state(); if (s && s.phase === 'bite') { window._baitN = getInvCount(Fishing.BAITS[0].n); Fishing.setHold('test', true); } if (s && s.phase === 'fight') { window._bite = 1; Fishing._S().mg.P = 0.9; Fishing._S().mg.d = 0; } }, 15); });
            await Promise.all(['Lenha', 'Minas', 'Forja', 'Cozinha'].map((u) => P[u].evaluate(() => { const t = setInterval(() => { if (player.isPerformingAction && player.actionTimer < 200) { player.actionTimer = 400; clearInterval(t); } }, 5); })));
            await P.Anda.evaluate(() => { const m = gameMaps[currentMap]; player.destX = Math.min(m.width - 60, player.x + 700); player.destY = player.y; });
            const fish = await until(P.Vara, () => window._bite === 1 && Fishing.state() && Fishing.state().phase === 'fight', null, 20000) ? await P.Vara.evaluate(() => { const f = Fishing.state().fish; return { id: f && f.id, bait: window._baitN }; }) : null; ok(!!fish, 'preparo: peixe na linha');
            const st = (p) => p.evaluate(() => ({ x: Math.round(player.x), y: Math.round(player.y), map: currentMap, hp: player.stats.hp, xp: Object.values(player.stats.skills).reduce((a, s) => a + s.xp, 0), inv: player.inventory.reduce((a, i) => a + (i.qty || 1), 0), t: player.actionType, at: player.actionTarget && String(player.actionTarget.id), foeHp: window._foe ? (gameMaps[currentMap].entities.find((o) => String(o.id) === window._foe) || {}).hp : undefined }));
            const B = {}; for (const u of who) B[u] = await st(P[u]); await W.update(); ok(/todos salvaram/.test(W.log), 'todos salvaram antes de fechar');
            const early = P.Fraco.waitForFunction(() => { try { return !!currentUser && gameLoopStarted && document.getElementById('login-overlay').style.display === 'none' && { hp: player.stats.hp, map: currentMap, x: player.x, y: player.y }; } catch (e) { return false; } }, null, { timeout: 40000 }).then((h) => h.jsonValue());
            // cada página é olhada assim que mostra o aviso da volta (esperar uma pela outra daria tempo de a árvore acabar e o monstro cair)
            const seen = who.map((u) => back(P[u]).then((b) => note(P[u]).then(async () => ({ b, a: await st(P[u]) })))), arcP = seen[who.indexOf('Arco')].then(() => until(P.Arco, (h) => rangedTarget && rangedTarget.hp <= h + 1, B.Arco.foeHp, 1500)).then(() => P.Arco.evaluate(() => { const o = gameMaps[currentMap].entities.find((e) => rangedTarget && e === rangedTarget); return { on: !!o, id: o && String(o.id), hp: o && o.hp, max: o && o.maxHp }; })), varaP = seen[who.indexOf('Vara')].then(() => P.Vara.evaluate(() => ({ s: Fishing.state(), f: Fishing.cfg.force, n: getInvCount(Fishing.BAITS[0].n) }))), andaP = seen[who.indexOf('Anda')].then(() => P.Anda.evaluate((x) => (player.x > x + 5 || Math.hypot(player.destX - player.x, player.destY - player.y) > 5) && Pets.isMounted(), B.Anda.x)), lenhaP = seen[who.indexOf('Lenha')].then(() => P.Lenha.evaluate(async () => { const x = player.stats.skills.woodcutting.xp; for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 200)); if (player.stats.skills.woodcutting.xp > x) return true; } return false; }));
            const S = await Promise.all(seen), A = {}, r = S.map((q) => q.b); who.forEach((u, i) => { A[u] = S[i].a; }); ok(r.every(Boolean), 'os ' + who.length + ' entraram sozinhos'); const f = await early; ok(f.hp >= 3 && f.map === B.Fraco.map && Math.hypot(f.x - B.Fraco.x, f.y - B.Fraco.y) < 40, 'quem lutava com 3 de vida volta vivo e no mesmo lugar (' + f.hp + ' de vida)');
            const same = async (u, extra, msg) => { const a = A[u], b = B[u], c = extra(a, b); ok(c && a.map === b.map && Math.hypot(a.x - b.x, a.y - b.y) < 60 && a.xp >= b.xp && a.xp - b.xp < 900, msg + (c ? '' : ' ' + JSON.stringify([b, a, await P[u].evaluate(() => (document.getElementById('volta-nota') || {}).innerText)]))); };
            await same('Lenha', (a, b) => a.t === 'chop' && a.at === b.at && a.inv - b.inv < 3, 'volta a cortar a mesma árvore'); await same('Minas', (a, b) => a.t === 'mine' && a.at === b.at, 'volta a minerar a mesma pedra'); await same('Rede', (a) => a.t === 'fish', 'volta a pescar com a rede no mesmo ponto');
            await same('Cozinha', (a, b) => a.t === 'cook' && a.inv === b.inv, 'volta a cozinhar no mesmo fogo, sem perder peixe'); await same('Forja', (a, b) => a.t === 'smelt' && a.inv <= b.inv && a.inv >= b.inv - 1, 'volta a fundir na mesma fornalha, sem perder minério');
            const arc = await arcP; ok(arc.on && arc.hp < arc.max && arc.hp <= B.Arco.foeHp + 1, 'volta a atirar no mesmo monstro, que continua ferido (' + Math.round(B.Arco.foeHp) + ' antes, ' + Math.round(arc.hp || 0) + ' de ' + arc.max + ' agora)');
            const v = await varaP; ok(v.s && v.s.mode === 'rod' && (!fish.id || (v.f && v.f.id === fish.id) || (v.s.fish && v.s.fish.id === fish.id)) && v.n >= fish.bait, 'peixe na linha: a linha volta para a água, a isca voltou e é o mesmo peixe que morde (' + (fish.id || 'baú ou bota') + ')' + (v.s && v.n >= fish.bait ? '' : ' ' + JSON.stringify([fish, v]).slice(0, 500)));
            ok(await andaP, 'quem ia montado continua montado e segue o caminho');
            ok(await lenhaP, 'a árvore continua rendendo');
        } finally { await P.browser.close(); await W.end(); }
    },

    /* nada some e nada duplica: itens no chão, troca no meio, grupo, reinício sem versão nova */
    async itens(errs) {
        const W = await world(''), P = await players(W, ['Ana', 'Bia'], errs), { Ana, Bia } = P, cnt = (p, n) => p.evaluate((n) => getInvCount(n), n), ground = (p, q) => p.evaluate((q) => gameMaps[currentMap].entities.filter((o) => o.type === 'ground_item' && o.item === 'Coins' && o.qty === q && o.active !== false && !o.wi).length, q);
        try {
            await Promise.all([Ana, Bia].map((p) => p.evaluate(() => { switchMap('lumbridge', gameMaps.lumbridge.spawn.x, gameMaps.lumbridge.spawn.y); addInvItem('Coins', 500); return saveDataNow(true); })));
            const drop = (p, n, q) => p.evaluate(([n, q]) => { removeInvItem(n, q); gameMaps[currentMap].entities.push({ id: newEntId(), type: 'ground_item', item: n, qty: q, x: player.x + 40, y: player.y + 30, w: 20, h: 20, active: true, np: 1, life: 9000 }); }, [n, q]);
            await until(Ana, () => Object.keys(otherPlayers).includes('Bia')); await drop(Ana, 'Coins', 77); ok(await until(Bia, () => gameMaps[currentMap].entities.some((o) => o.sh && o.item === 'Coins' && o.qty === 77)), 'preparo: a outra jogadora vê as moedas no chão');
            await Ana.evaluate(() => Net.socialCall('party_invite', { to: 'Bia' })); await until(Bia, () => Net.state().invite); await Bia.evaluate(() => Net.socialCall('party_accept')); ok(await until(Ana, () => Net.state().party && Net.state().party.members.length === 2), 'preparo: em grupo');
            const c0 = [await cnt(Ana, 'Coins'), await cnt(Bia, 'Coins')];
            await W.update(); ok((await Promise.all([back(Ana), back(Bia)])).every(Boolean), 'as duas voltam sozinhas'); await note(Ana); await note(Bia); ok(await until(Bia, () => gameMaps[currentMap].entities.some((o) => o.sh && o.item === 'Coins' && o.qty === 77)) && await ground(Ana, 77) === 1, 'as moedas continuam no chão para as duas, uma vez só');
            ok(await until(Ana, () => Net.state().party && Net.state().party.members.length === 2), 'o grupo continua');
            await Bia.evaluate(() => { const o = gameMaps[currentMap].entities.find((e) => e.sh && e.item === 'Coins' && e.qty === 77); player.x = player.destX = o.x + 10; player.y = player.destY = o.y + 10; }); await sleep(600); await Bia.evaluate(() => tryInteract(gameMaps[currentMap].entities.find((e) => e.sh && e.item === 'Coins' && e.qty === 77))); await until(Bia, (n) => getInvCount('Coins') === n + 77, c0[1]); await until(Ana, () => !gameMaps[currentMap].entities.some((o) => o.item === 'Coins' && o.qty === 77 && o.active !== false));
            ok(await cnt(Bia, 'Coins') === c0[1] + 77 && await ground(Ana, 77) === 0 && await cnt(Ana, 'Coins') === c0[0], 'uma pega e some para a outra: total igual');
            // só o servidor mudou: a página nem recarrega
            const L = Ana.loads; await drop(Ana, 'Coins', 33); await sleep(700); await W.down(); await sleep(1200); await W.up(); ok(await back(Ana, 20000) && await until(Ana, () => /continua de onde parou/.test((document.getElementById('volta-nota') || {}).innerText || '')) && Ana.loads === L, 'reinício sem versão nova: continua sem nem recarregar a página'); await back(Bia);
            await sleep(1500); ok(await ground(Ana, 33) === 1 && await until(Bia, () => gameMaps[currentMap].entities.some((o) => o.sh && o.item === 'Coins' && o.qty === 33)), 'o item no chão continua lá');
            // dentro de casa o chão só existe no navegador
            await enter(Ana, 'Ana', 440, 470); await Ana.evaluate(() => { removeInvItem('Coins', 11); gameMaps.casa.entities.push({ id: newEntId(), type: 'ground_item', item: 'Coins', qty: 11, x: 300, y: 400, w: 20, h: 20, active: true, np: 1, life: 9000 }); World2.openDecor(); player.house.items = [{ k: 'table', x: 200, y: 250, r: 0 }]; World2.refreshHouse(); document.querySelector('#house-ed [data-tab="casa"]').click(); document.querySelector('#house-ed [data-pick="0"]').click(); }); const held = await Ana.evaluate(() => player.house.items.length);
            await W.update(); await back(Ana); await back(Bia); await note(Ana); ok(await ground(Ana, 11) === 1, 'item largado no chão da casa continua lá'); ok(held === 0 && await Ana.evaluate(() => player.house.items.some((i) => i.k === 'table') && World2.decorOpen()), 'móvel que estava na mão volta para a sala, e a janela de decorar reabre');
            // troca: as duas confirmam no mesmo instante em que o servidor fecha
            for (const when of ['aberta', 'concluindo']) {
                await Ana.evaluate(() => { World2.dropHeld(); switchMap('lumbridge', gameMaps.lumbridge.spawn.x, gameMaps.lumbridge.spawn.y); }); await Bia.evaluate(() => switchMap('lumbridge', gameMaps.lumbridge.spawn.x + 20, gameMaps.lumbridge.spawn.y)); await until(Ana, () => Object.keys(otherPlayers).includes('Bia')); await sleep(600);
                const n0 = [await cnt(Ana, 'Coins'), await cnt(Bia, 'Coins')]; await until(Ana, () => !Net.state().trade); await Ana.evaluate(() => Net.socialCall('trade_request', { to: 'Bia' })); await until(Bia, () => Net.state().trade); await Bia.evaluate(() => Net.socialCall('trade_accept')); await Ana.evaluate(() => Net.socialCall('trade_offer', { items: [['Coins', 50]] })); await Bia.evaluate(() => Net.socialCall('trade_offer', { items: [['Coins', 20]] }));
                if (when === 'concluindo') { await Ana.evaluate(() => Net.socialCall('trade_ok', { v: true })); Bia.evaluate(() => { Net.socialCall('trade_ok', { v: true }); }); await sleep(120); }
                await W.update(); await back(Ana); await back(Bia); await Promise.all([Ana, Bia].map((p) => until(p, () => !Net.state().trade && !player.escrow, null, 40000))); await sleep(800); const n1 = [await cnt(Ana, 'Coins'), await cnt(Bia, 'Coins')], d = n1[0] - n0[0]; ok(n1[0] + n1[1] === n0[0] + n0[1] && (d === 0 || d === -30), 'troca ' + when + ' na hora de fechar: ' + (d ? 'terminou certa' : 'foi desfeita') + ', e o total é o mesmo (' + n0 + ' -> ' + n1 + ')');
            }
        } finally { await P.browser.close(); await W.end(); }
    },

    /* o Admin salva o mapa com todo mundo jogando (acontece logo depois de quase toda atualização): ninguém para o que está fazendo nem perde o que largou */
    async mapa(errs) {
        const who = ['Lia', 'Noa', 'Teo', 'Gil'], W = await world('sqlite'), P = await players(W, who, errs), { Lia, Noa, Teo, Gil } = P;
        try {
            await enter(Lia, 'Lia', 440, 470); await Lia.evaluate((l) => { player.house.items = l; World2.refreshHouse(); const o = gameMaps.casa.entities.find((e) => e.fk === 'dummy'); player.x = player.destX = o.x + 20; player.y = player.destY = o.y + 90; tryInteract(o); addInvItem('Coins', 40); removeInvItem('Coins', 9); gameMaps.casa.entities.push({ id: newEntId(), type: 'ground_item', item: 'Coins', qty: 9, x: 300, y: 400, w: 20, h: 20, active: true, np: 1, life: 9000 }); }, HOUSE);
            await Noa.evaluate(() => { addInvItem('Bronze Axe', 1); const mk = Object.keys(gameMaps).find((k) => k !== 'casa' && (gameMaps[k].entities || []).some((o) => o.type === 'tree' && o.active !== false)), o = gameMaps[mk].entities.find((e) => e.type === 'tree' && e.active !== false); switchMap(mk, o.x + (o.w || 30) / 2, o.y + (o.h || 30) + 22); setPendingAction(o); });
            await Teo.evaluate(() => { switchMap('lumbridge', gameMaps.lumbridge.spawn.x, gameMaps.lumbridge.spawn.y); addInvItem('Coins', 90); removeInvItem('Coins', 31); gameMaps.lumbridge.entities.push({ id: newEntId(), type: 'ground_item', item: 'Coins', qty: 31, x: player.x + 60, y: player.y + 40, w: 20, h: 20, active: true, np: 1, life: 9000 }); });
            await tough(Gil); await Gil.evaluate(() => { let b = null; for (const k of Object.keys(gameMaps)) for (const o of gameMaps[k].entities || []) if (o.type === 'enemy' && o.active && !o.wb && o.dbKey === 'golem_rubro') b = { k, o }; switchMap(b.k, b.o.x + b.o.w / 2 + 90, b.o.y + b.o.h + 14); player.equipment.weapon = Object.assign({}, itemDB.Shortbow); player.equipment.ammo = Object.assign({}, itemDB['Bronze Arrow'], { qty: 300 }); beginAttack(b.o); });
            await until(Noa, () => player.isPerformingAction && player.actionType === 'chop', null, 20000); await until(Gil, () => rangedTarget && rangedTarget.hp < rangedTarget.maxHp, null, 25000); await until(Lia, () => !!World2.trainInfo()); await sleep(800);
            const v = await Promise.all(who.map((u) => P[u].evaluate(() => currentMapVersion))), hp = await Gil.evaluate(() => rangedTarget && rangedTarget.hp);
            await P.admin.evaluate(() => { gameMaps.lumbridge.entities.push({ id: newEntId(), type: 'wall', x: 20, y: 20, w: 20, h: 20, active: true }); return saveDataLogic(true, true); });
            ok((await Promise.all(who.map((u, i) => until(P[u], (v) => currentMapVersion > v && gameMaps.lumbridge.entities.some((o) => o.type === 'wall' && o.x === 20 && o.y === 20), v[i], 20000)))).every(Boolean), 'preparo: o mapa novo chegou para os 4'); await sleep(2500);
            ok(await Lia.evaluate(() => !!World2.trainInfo() && gameMaps.casa.entities.some((o) => o.fk === 'dummy')), 'o treino na casa segue'); ok(await Lia.evaluate(() => gameMaps.casa.entities.filter((o) => o.type === 'ground_item' && o.item === 'Coins' && o.qty === 9).length) === 1, 'o item no chão da casa continua lá');
            ok(await Noa.evaluate(() => player.isPerformingAction && player.actionType === 'chop' && gameMaps[currentMap].entities.indexOf(player.actionTarget) >= 0) || await until(Noa, () => getInvCount('Logs') > 0, null, 100), 'quem cortava árvore segue cortando, já na árvore do mapa novo');
            ok(await Gil.evaluate((h) => !!rangedTarget && gameMaps[currentMap].entities.indexOf(rangedTarget) >= 0 && rangedTarget.hp <= h, hp), 'quem atirava segue no mesmo monstro, ainda ferido');
            const g = (p) => p.evaluate(() => gameMaps.lumbridge.entities.filter((o) => o.type === 'ground_item' && o.item === 'Coins' && o.qty === 31 && o.active !== false).length); ok(await g(Teo) === 1, 'as moedas largadas no chão continuam lá, uma vez só'); await Noa.evaluate(() => switchMap('lumbridge', gameMaps.lumbridge.spawn.x, gameMaps.lumbridge.spawn.y)); ok(await until(Noa, () => gameMaps.lumbridge.entities.filter((o) => o.type === 'ground_item' && o.qty === 31).length === 1), 'e os outros também as veem');
        } finally { await P.browser.close(); await W.end(); }
    },

    /* saiu versão nova e a página está aberta: na tela de entrada, com a senha pela metade, criando personagem, com o salvamento falhando, dentro da fenda e escrevendo no chat */
    async versao(errs) {
        const W = await world('sqlite'), P = await players(W, ['Rui', 'Mia', 'Tom', 'Bel'], errs), { Rui, Mia, Tom, Bel } = P, ver = async () => (await (await fetch(W.base + '/healthz')).json()).ver, nova = async (p, ms) => { const v = await ver(); return until(p, (v) => window.__BUILD === v, v, ms || 15000); };
        const tela = async (opt) => { const c = await P.browser.newContext(Object.assign({ viewport: { width: 1000, height: 680 } }, opt || {})), p = await c.newPage(); p.loads = 0; p.on('load', () => { p.loads++; }); p.on('pageerror', (e) => errs.push('tela: ' + e.message)); await p.goto(W.base + '/'); return p; }, olha = (p) => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
        try {
            const html = await (await fetch(W.base + '/')).text(), u = /src="(pace\.js\?v=[\w-]+)"/.exec(html)[1], cc = async (q) => (await fetch(W.base + '/' + q)).headers.get('cache-control');
            ok(/immutable/.test(await cc(u)) && await cc('pace.js?v=AAAAAAAAAA') === 'no-store', 'arquivo com o endereço certo fica guardado; com o endereço de outra versão, não');
            const vazia = await tela(), cel = await tela({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }), auto = await tela(), senha = await tela(), cria = await tela();
            await auto.evaluate(() => { document.getElementById('auth-user').value = 'Bel'; document.getElementById('auth-pass').value = 'guardada'; });   // o navegador preencheu: ninguém digitou
            await senha.click('#auth-user'); await senha.keyboard.type('Bel'); await senha.click('#auth-pass'); await senha.keyboard.type(PASS); await Bel.evaluate(() => { addInvItem('Coins', 37); return saveDataNow(true); }); const belC = await Bel.evaluate(() => getInvCount('Coins')); await Bel.close();
            await cria.evaluate(() => { document.getElementById('auth-user').value = 'Novo'; document.getElementById('auth-pass').value = 'Senha!123'; Chargen.open({ mode: 'create', name: 'Novo', onConfirm: async () => null }); });
            await Rui.evaluate(() => addInvItem('Coins', 11)); const ruiC = await Rui.evaluate(() => getInvCount('Coins')); await Rui.evaluate(() => { new MutationObserver(() => { if (/ainda não foi salvo/.test((document.getElementById('volta-nota') || {}).innerText || '')) window._viuNota = 1; }).observe(document.body, { childList: true }); }); /* o aviso some sozinho: anota que apareceu */ await Rui.route('**/api/save', (r) => r.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"dados inválidos","code":"INVALID"}' }));
            await P.admin.evaluate(() => api('/admin/events', { k: 'fenda', on: true })); await sleep(600); await Mia.evaluate(async () => { player.stats.hp = player.stats.maxHp; setInterval(() => { player.stats.hp = player.stats.maxHp; }, 60); await Fendas._begin(1); }); const dentro = await Mia.evaluate(() => Fendas.active());
            await W.update(); await sleep(4500); await Promise.all([vazia, cel, auto, senha, cria].map(olha));
            const pegou = await Promise.all([vazia, cel, auto].map((p) => nova(p, 60000))); for (let i = 0; i < 80 && [vazia, cel, auto].some((p) => p.loads < 2); i++) await sleep(100); ok(pegou.every(Boolean) && [vazia, cel, auto].every((p) => p.loads === 2), 'tela de entrada parada: pega a versão nova sozinha, no computador, no celular e com a senha preenchida pelo navegador, recarregando uma vez só');
            ok(await until(senha, () => /Saiu versão nova/.test(document.getElementById('login-msg').innerText), null, 60000) && senha.loads === 1 && await senha.evaluate(() => document.getElementById('auth-pass').value) === PASS, 'com a senha digitada não recarrega, e avisa');
            ok(cria.loads === 1 && await cria.evaluate(() => Chargen.isOpen()), 'criando personagem não recarrega');
            await senha.click('.login-box button[type=submit]'); ok(await nova(senha, 20000) && await back(senha) && await senha.evaluate(() => [currentUser, getInvCount('Coins')].join()) === 'Bel,' + belC && senha.loads === 2, 'ao entrar pela página antiga, já abre a versão nova, com tudo no lugar');
            ok(dentro && Mia.loads === 1 && await Mia.evaluate(() => Fendas.active()), 'dentro da fenda não recarrega'); await Mia.evaluate(() => { Fendas._state().run.cleared = 1; document.querySelector('#rift-hud button').click(); setTimeout(() => { const b = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Sair' && b.offsetParent && !b.closest('#rift-hud')).pop(); if (b) b.click(); }, 300); });
            ok(await nova(Mia, 45000) && await back(Mia), 'e pega a versão nova quando a fenda termina');
            const parou = await Rui.evaluate(async () => { let n = 0; for (let i = 0; i < 50; i++) { if (Resume.frozen()) n++; await new Promise((r) => setTimeout(r, 100)); } return n; }); ok(Rui.loads === 1 && await Rui.evaluate(() => getInvCount('Coins')) === ruiC && await until(Rui, () => window._viuNota, null, 45000) && parou < 10, 'com o salvamento falhando não recarrega, avisa e deixa jogar (' + parou / 10 + ' s parado em 5 s, ' + (Rui.loads - 1) + ' recargas)');
            await Rui.unroute('**/api/save'); ok(await nova(Rui, 60000) && await back(Rui) && await Rui.evaluate(() => getInvCount('Coins')) === ruiC, 'quando volta a salvar, pega a versão nova sem perder nada');
            await back(Tom); const n = Tom.loads; await Tom.evaluate(() => chatOpenInput()); await Tom.keyboard.type('escrevendo uma mensagem'); await Tom.evaluate(() => { Resume.versionChanged('outra'); }); await sleep(17000); ok(Tom.loads === n && await Tom.evaluate(() => document.getElementById('chat-input').value) === 'escrevendo uma mensagem', 'escrevendo no chat não recarrega no meio da frase'); await Tom.keyboard.press('Enter'); ok(await until(Tom, () => !document.getElementById('chat-input').value) && await (async () => { for (let i = 0; i < 100 && Tom.loads === n; i++) await sleep(100); return Tom.loads === n + 1; })() && await back(Tom), 'e recarrega depois de enviar');
        } finally { await P.browser.close(); await W.end(); }
    },

    /* o servidor morre sem aviso */
    async queda(errs) {
        const W = await world('sqlite'), P = await players(W, ['Eva', 'Rui'], errs), { Eva, Rui } = P;
        try {
            await enter(Eva, 'Eva', 440, 470); await Eva.evaluate((l) => { player.house.items = l; World2.refreshHouse(); return saveDataNow(true); }, HOUSE); await Eva.evaluate(() => { const o = gameMaps.casa.entities.find((e) => e.fk === 'dummy'); player.x = player.destX = o.x + 20; player.y = player.destY = o.y + 90; tryInteract(o); });
            await Rui.evaluate(() => { switchMap('lumbridge', gameMaps.lumbridge.spawn.x, gameMaps.lumbridge.spawn.y); return saveDataNow(true); }); await sleep(400);
            await Rui.evaluate(() => { addInvItem('Coins', 123); addXP('mining', 40); }); const b = await Rui.evaluate(() => [getInvCount('Coins'), player.stats.skills.mining.xp]);   // ainda não salvo quando o servidor morre
            await W.down('SIGKILL'); ok(await until(Rui, () => Resume.frozen() && /Sem conexão/.test(document.getElementById('volta').innerText), null, 15000), 'sem aviso: em segundos o jogo para e mostra que está sem conexão'); const n = await Eva.evaluate(() => World2.trainInfo().n);
            W.publish(); await sleep(1500); await W.up(); ok((await Promise.all([back(Eva), back(Rui)])).every(Boolean), 'os dois voltam sozinhos'); await note(Eva); await note(Rui);
            const a = await Rui.evaluate(() => [getInvCount('Coins'), player.stats.skills.mining.xp]); ok(a[0] === b[0] && a[1] === b[1], 'o que ainda não tinha sido salvo não se perdeu (' + b + ' -> ' + a + ')'); ok(await Eva.evaluate((n) => currentMap === 'casa' && World2.trainInfo() && World2.trainInfo().n >= n, n), 'o treino na casa continua');
            // queda curta da rede, sem reinício
            const L = Rui.loads; await Rui.context().setOffline(true); ok(await until(Rui, () => Resume.frozen(), null, 20000), 'internet caiu: o jogo espera'); await Rui.context().setOffline(false); ok(await back(Rui, 25000) && Rui.loads === L, 'internet voltou: continua sem recarregar');
            // muita gente batendo ao mesmo tempo: quantas perguntas por segundo cada página faz enquanto espera
            let hits = 0; Rui.on('request', () => { hits++; }); await W.down(); await sleep(8000); ok(hits < 14, 'esperando, cada página faz poucas perguntas ao servidor (' + hits + ' em 8 s)'); await W.up(); ok(await back(Rui), 'e volta quando ele sobe');
            // F5 no meio do jogo entra sozinho com o último estado, mesmo o que ainda não estava salvo
            await Rui.evaluate(() => { addInvItem('Coins', 9); }); const c = await Rui.evaluate(() => getInvCount('Coins')); await Rui.reload(); ok(await back(Rui) && await Rui.evaluate(() => getInvCount('Coins')) === c, 'recarregar a página (F5) entra sozinho com o que tinha na mochila');
        } finally { await P.browser.close(); await W.end(); }
    },

    /* o código de volta: uso único, validade, cancelamento */
    async seguranca(errs) {
        const W = await world('sqlite'), reg = (u) => W.api('/register', { username: u, password: PASS }), login = (u) => W.api('/login', { username: u, password: PASS }), volta = (code) => W.api('/resume', { code }), me = (t) => W.api('/me', undefined, t);
        const dbf = path.join(W.data, 'database.sqlite'), sql = (fn) => { const { DatabaseSync } = require('node:sqlite'), d = new DatabaseSync(dbf); try { return fn(d); } finally { d.close(); } };
        try {
            await reg('Leo'); await reg('Mel'); const a = await login('Leo'); ok(/^[\w-]{43}$/.test(a.back) && a.back !== a.token, 'ao entrar, a conta recebe um código de volta, diferente da sessão');
            ok((await me(a.back))._s === 401, 'o código não serve como sessão: sozinho não lê nem muda a conta'); ok((await W.api('/save', { playerData: {} }, a.back))._s === 401, 'nem salva');
            await sleep(1800); const raw = Buffer.concat(['database.sqlite', 'database.sqlite-wal'].map((f) => { try { return fs.readFileSync(path.join(W.data, f)); } catch (e) { return Buffer.alloc(0); } })); ok(!raw.includes(a.back) && !raw.includes(a.token), 'o banco guarda só o hash');
            const b = await volta(a.back); ok(b.success && b.username === 'Leo' && b.token !== a.token && b.back !== a.back, 'o código entra e já vem outro no lugar'); ok((await volta(a.back)).success === true, 'resposta perdida no caminho: o mesmo código ainda vale enquanto a sessão nova não foi usada');
            const c = await volta(a.back); await me(c.token); ok((await volta(a.back))._s === 401, 'depois de usada a sessão nova, o código antigo morre'); ok((await me(b.token))._s === 401, 'e a sessão que ficou para trás também');
            const d = await login('Leo'), e1 = await volta(c.back); ok(e1._s === 401 && e1.code === 'REPLACED', 'entrou com a senha em outro lugar: o código daqui não derruba quem entrou lá'); ok((await me(d.token))._s === 200, 'a sessão de lá segue');
            await W.api('/logout', {}, d.token); ok((await volta(d.back))._s === 401, 'quem sai do jogo não volta sozinho');
            const f = await login('Leo'); await W.down(); sql((q) => { const r = q.prepare('SELECT h,x FROM sessions WHERE user=? AND rep=0').get('Leo'), x = JSON.parse(r.x); ok(x.rx - Date.now() > 11.9 * 3600000 && x.rx - Date.now() <= 12 * 3600000, 'validade: 12 horas'); x.rx = Date.now() - 1000; q.prepare('UPDATE sessions SET x=? WHERE h=?').run(JSON.stringify(x), r.h); }); await W.up(); ok((await volta(f.back))._s === 401, 'código vencido pede a senha');
            const g = await login('Leo'); await W.down(); sql((q) => { const m = q.prepare('SELECT password FROM users WHERE name=?').get('Mel').password; q.prepare('UPDATE users SET password=? WHERE name=?').run(m, 'Leo'); }); await W.up(); ok((await volta(g.back))._s === 401, 'senha trocada cancela o código');
            const h = await login('Mel'); await W.down(); await W.up(); ok((await volta(h.back)).success, 'o código atravessa o reinício do servidor'); ok((await volta('x'.repeat(43)))._s === 401 && (await volta(null))._s === 401 && (await volta({ a: 1 }))._s === 401, 'código inventado é recusado');
            const ad = await W.api('/login', { username: 'Admin', password: PW }), av = await volta(ad.back); ok(av.role === 'admin', 'o admin também volta'); ok((await W.api('/users/role', { targetUser: 'Mel', newRole: 'admin' }, av.token))._s === 403 && (await W.api('/backup', undefined, av.token))._s === 403, 'mas mudar cargo e baixar o banco pedem a senha de novo');
            // na tela
            const P = await players(W, ['Ivo'], errs), I = P.Ivo; try {
                const keys = await I.evaluate(() => JSON.stringify([Object.assign({}, localStorage), Object.assign({}, sessionStorage)])); ok(!keys.includes(PASS), 'a senha não fica guardada no navegador');
                const two = await I.context().newPage(), s = await I.evaluate(() => sessionStorage.getItem('ms_volta')); await two.addInitScript((s) => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); sessionStorage.setItem('ms_volta', s); } }, s); await two.goto(W.base + '/'); ok(await until(two, () => /outra aba/.test(document.getElementById('login-msg').innerText)) && await I.evaluate(() => !_sessionDead), 'aba duplicada pede a senha e não derruba a primeira'); await two.close();
                const x = await I.context().newPage(); await x.goto(W.base + '/'); await x.waitForTimeout(800); ok(await x.evaluate(() => !currentUser), 'aba nova não entra sozinha'); await x.close();
                const ctx = await P.browser.newContext(), o = await ctx.newPage(); await P.login(o, 'Ivo'); ok(await until(I, () => _sessionDead), 'outro aparelho entra: a regra de uma sessão continua'); await W.update(); await back(o); await I.waitForTimeout(1500); ok(await I.evaluate(() => _sessionDead && !!document.getElementById('session-dead-overlay')), 'quem foi desconectado não volta sozinho depois da atualização');
                await I.click('#sd-again'); await I.waitForLoadState('load'); await I.waitForTimeout(800); ok(await I.evaluate(() => !currentUser), '"Entrar novamente" pede a senha'); await Promise.all([o.waitForNavigation(), o.evaluate(() => { logOut(); })]); await o.waitForTimeout(800); ok(await o.evaluate(() => !currentUser && !sessionStorage.getItem('ms_volta')), 'quem clica em Sair cai na tela de senha');
            } finally { await P.browser.close(); }
        } finally { await W.end(); }
    }
};
module.exports = { world, players, until, back, note, enter, ok, sleep, HOUSE, PASS, PW };
if (require.main === module) (async () => {
    const only = process.argv.slice(2).filter((a) => PARTS[a]); for (const p of only.length ? only : Object.keys(PARTS)) { console.log(p + ':'); const errs = []; try { await PARTS[p](errs); } catch (e) { ok(false, 'exceção: ' + e.stack.split('\n').slice(0, 3).join(' ')); } ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 4).join(' | ') : '')); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
