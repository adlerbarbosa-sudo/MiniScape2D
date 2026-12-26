'use strict';
/* Teste do aluguel das casas (houserent.js + public/houserent.js). Uso: node tests/rent.js   (precisa do playwright, como o smoke.js)
   Confere: casa sem prazo e casa em dia nunca são apagadas, vencida fecha com tudo guardado, só some 15 dias depois, renovar salva, aba antiga não traz a casa de volta,
   a plaquinha some junto, só o Admin mexe, e as telas do Admin e do jogador funcionam. SHOTS=pasta grava fotos; STORAGE=sqlite testa o outro banco. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PP = 'Moradora-Forte-123', SHOTS = process.env.SHOTS, HOUR = 3600000, DAY = 24 * HOUR; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), copy = (o) => JSON.parse(JSON.stringify(o));
const HOUSE = { items: [{ k: 'bed', x: 200, y: 200, r: 0 }, { k: 'table', x: 400, y: 300, r: 0 }], stock: { chair: 3 }, guests: [], exit: { m: 'vila_real', x: 900, y: 900 } };

/* ---------- regras, sem rede: relógio e banco de mentira ---------- */
function rules() {
    const create = require(path.join(ROOT, 'houserent.js')), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-rentr-')), users = {}; for (const u of ['Ana', 'Bia', 'Caio']) users[u] = { role: 'player', playerData: { gold: 7, bank: [1], house: copy(HOUSE) } }; users.adm = { role: 'admin' };
    const door = (id, owner) => ({ id, type: 'house_door', name: 'Casa de ' + owner, owner }), db = { users, rent: Object.create(null), worldData: { vila: { name: 'Vila', entities: [door(1, 'ana'), door(2, 'Bia'), door(3, 'Caio')] } } }, W = () => db.worldData.vila.entities; let saved = 0;
    const err = console.error, R = create({ getDB: () => db, dataDir: dir, sec: { slog() { }, rotate() { } }, findUser: (n) => Object.keys(db.users).find((k) => k.toLowerCase() === String(n).toLowerCase()) || null, touch() { }, markDirty() { }, persist() { saved++; }, isAdmin: (u) => u === 'adm', setWorld(w) { db.worldData = Object.assign({}, w); } });
    const real = Date.now; let skew = 0; Date.now = () => real() + skew; const go = (ms) => { skew += ms; R.tick(); }, act = (a, u, ms) => R.adminAct('adm', { a, user: u, ms }, '-');
    try {
        ok(act('add', 'ANA', 10 * DAY).ok && R.state('Ana') === 'on', 'liberar por 10 dias'); act('add', 'Bia', 100 * DAY);
        ok(!act('add', 'Ana', 0).ok && !act('set', 'Ana', -DAY).ok && !act('add', 'Ana', 1e13).ok && !act('add', 'Ninguem', DAY).ok, 'tempo inválido ou jogador que não existe é recusado');
        go(5 * DAY); act('add', 'Ana', 10 * DAY); ok(Math.abs(db.rent.Ana.until - Date.now() - 15 * DAY) < 1000, 'renovar antes do fim soma ao que falta'); ok(!R.whyShut('Ana', 'Ana'), 'em dia a porta abre');
        go(15 * DAY + 1000); ok(R.state('Ana') === 'late' && /venceu/.test(R.whyShut('Ana', 'Ana')) && R.blocks('Ana', 'Ana') && !R.blocks('adm', 'Ana'), 'venceu: fecha para o dono, o Admin entra');
        go(14.9 * DAY); ok(users.Ana.playerData.house.items.length === 2 && W()[0].owner === 'ana', '14,9 dias depois ainda está tudo lá');
        act('add', 'Ana', DAY); ok(R.state('Ana') === 'on' && !db.rent.Ana.seen, 'renovar no fim salva a casa'); go(DAY + 1000); go(14.9 * DAY); ok(users.Ana.playerData.house.items.length === 2, 'e o prazo de 15 dias recomeça');
        const block = path.join(dir, 'arquivo'); fs.writeFileSync(block, 'x'); const before = users.Ana.playerData; go(0.2 * DAY); const pd = users.Ana.playerData;
        ok(R.state('Ana') === 'gone' && !pd.house.items.length && !pd.house.stock && pd.house.rv === 1 && pd.bank.length === 1 && pd.gold === 7 && pd !== before && saved === 1, '15 dias sem pagar: some a casa e só a casa');
        ok(W()[0].owner === '' && W()[0].name === 'Casa' && W()[1].owner === 'Bia' && W()[2].owner === 'Caio', 'a porta dela fica sem dono, as outras não mudam');
        ok(users.Bia.playerData.house.items.length === 2 && users.Caio.playerData.house.items.length === 2, 'em dia e sem prazo continuam inteiras'); go(3000 * DAY); ok(users.Caio.playerData.house.items.length === 2 && W()[2].owner === 'Caio', 'casa sem prazo não some nem em 8 anos');
        ok(JSON.parse(fs.readFileSync(path.join(dir, create.LOG), 'utf8').split('\n')[0]).items.length === 2, 'o que havia fica anotado fora do banco');
        const tab = { house: copy(HOUSE) }; ok(R.guard('Ana', tab, pd) && !tab.house.items.length, 'aba antiga não traz os móveis de volta'); const now = { house: { items: [{ k: 'bed', x: 1, y: 1 }], rv: 1 } }; ok(!R.guard('Ana', now, pd) && now.house.items.length === 1, 'casa nova salva normalmente'); const c = { house: copy(HOUSE) }; ok(!R.guard('Caio', c, users.Caio.playerData) && c.house.items.length === 2, 'quem não tem aluguel salva como sempre');
        const w = { x: { entities: [door(9, 'ANA'), door(8, 'Caio')] } }; ok(R.strip(w).length === 1 && w.x.entities[1].owner === 'Caio', 'mundo antigo do Admin não devolve a porta'); act('add', 'Ana', DAY); w.x.entities[0].owner = 'Ana'; ok(!R.strip(w).length && db.rent.Ana.rv === 1, 'liberada de novo, a porta aceita o dono');
        /* cópia antiga restaurada / servidor desligado */
        db.rent.Caio = { until: Date.now() - 60 * DAY, seen: Date.now() - 40 * DAY }; R.rebind(); R.tick(); ok(R.state('Caio') === 'late' && users.Caio.playerData.house.items.length === 2, 'backup antigo restaurado: ganha 15 dias, não some na hora'); go(14.9 * DAY); ok(users.Caio.playerData.house.items.length === 2, 'e o prazo é inteiro'); act('free', 'Caio'); go(400 * DAY); ok(R.state('Caio') === '' && users.Caio.playerData.house.items.length === 2, 'tirar o prazo deixa a casa livre');
        ok(require('util').isDeepStrictEqual(copy(create.cleanDB(copy(db.rent), users)), copy(db.rent)) && !Object.keys(create.cleanDB({ Ana: { until: 'x' }, sumiu: { until: 5 } }, users)).length, 'gravar e ler não muda nada; dado estranho é descartado');
        /* sem lugar para anotar, nada é apagado */
        const R2 = create({ getDB: () => db, dataDir: block, sec: { slog() { }, rotate() { } }, findUser: () => null, touch() { }, markDirty() { }, persist() { }, isAdmin: () => false, setWorld() { } }); db.rent.Caio = { until: 5, seen: 6 }; console.error = () => { }; R2.tick(); console.error = err; ok(users.Caio.playerData.house.items.length === 2, 'se não der para anotar, não apaga');
    } finally { Date.now = real; console.error = err; fs.rmSync(dir, { recursive: true, force: true }); }
}

(async () => {
    console.log('Regras'); rules(); const SQL = process.env.STORAGE === 'sqlite';
    const port = 8800 + Math.floor(Math.random() * 300), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-rent-')), H = 'http://127.0.0.1:' + port; let srv, br;
    const up = async () => { srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', RENT_TICK_MS: '500' }), stdio: ['ignore', 'inherit', 'inherit'] }); for (let i = 0; i < 60; i++) { try { if ((await fetch(H + '/healthz')).ok) return; } catch (e) { } await sleep(250); } };
    const down = () => new Promise((r) => { srv.once('exit', r); srv.kill('SIGTERM'); });
    /* mexe no banco com o servidor parado: é assim que o teste "passa o tempo" */
    const edit = async (fn) => {
        await down(); let out;
        if (SQL) { const { DatabaseSync } = require('node:sqlite'), c = new DatabaseSync(path.join(dir, 'database.sqlite')), g = (k) => JSON.parse(c.prepare('SELECT v FROM kv WHERE k=?').get(k).v), d = { rent: g('rent'), worldData: g('worldData'), users: {} }; for (const r of c.prepare('SELECT name,player FROM users').all()) d.users[r.name] = { playerData: JSON.parse(r.player) }; out = fn(d); c.prepare('UPDATE kv SET v=? WHERE k=?').run(JSON.stringify(d.rent), 'rent'); c.close(); }
        else { const f = path.join(dir, 'database.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); out = fn(d); fs.writeFileSync(f, JSON.stringify(d)); }
        await up(); return out;
    };
    try {
        await up(); const { chromium } = require('playwright'); br = await chromium.launch(); const errs = [];
        const enter = async (user, pw, vp) => { const c = await br.newContext({ viewport: vp || { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(user + ': ' + e.message)); await p.goto(H); await p.fill('#auth-user', user); await p.fill('#auth-pass', pw); await p.click('.login-box button[type=submit]'); await p.waitForFunction(() => typeof player !== 'undefined' && player && currentUser && document.getElementById('login-overlay').style.display === 'none', null, { timeout: 40000 }); return p; };
        const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        console.log('Jogo'); const A = await enter('Admin', PW); await A.waitForFunction(() => !!(gameMaps.vila_real && gameMaps.vila_real.c9 && gameMaps.casa), null, { timeout: 40000 }); await A.waitForTimeout(6000);
        await fetch(H + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json', Origin: H }, body: JSON.stringify({ username: 'Moradora', password: PP }) }); const M = await enter('Moradora', PP);
        await M.evaluate((h) => { player.house = h; return saveDataNow(true); }, HOUSE);
        ok(!(await M.evaluate(() => api('/admin/rent'))).ok && !(await M.evaluate(() => api('/admin/rent', { a: 'add', user: 'Moradora', ms: 9e8 }))).ok, 'jogador comum não libera a própria casa');
        /* porta com dono pela janela do Dev */
        await A.evaluate(() => { const E = gameMaps.vila_real.entities, h = E.find((o) => o.type === 'house' && o.style === 'cottage' && o.active !== false), k = h.w / 104, d = { id: 987654, type: 'house_door', name: 'Casa', owner: '', x: Math.round(h.x + 52 * k - 22), y: Math.round(h.y + h.h - 44), w: 44, h: 44, active: true }; E.push(d); switchMap('vila_real', d.x + 10, d.y + 90); window._d = () => gameMaps.vila_real.entities.find((o) => o && o.id === 987654); World2.editDoor(_d()); });
        await A.fill('#hd-owner', 'moradora'); await A.waitForSelector('#hd-rent [data-hu]'); ok(/SEM PRAZO/.test(await A.textContent('#hd-rent')), 'a janela da porta mostra o aluguel do dono'); await shot(A, 'porta'); await A.click('#hd-ok'); await sleep(3500);
        const enterHome = async () => { await M.evaluate(() => { closeModal(); World2.enterHouse(gameMaps.vila_real.entities.find((o) => o && o.id === 987654)); }); await sleep(1500); return M.evaluate(() => currentMap); };
        await M.waitForFunction(() => { const d = gameMaps.vila_real.entities.find((o) => o && o.id === 987654); return d && d.owner; }, null, { timeout: 20000 });
        ok(await enterHome() === 'casa', 'casa sem prazo abre como hoje');
        /* seção Casas */
        await A.evaluate(() => { document.getElementById('btn-dev').click(); document.getElementById('btn-dev-casas').click(); }); await A.waitForSelector('#hr-list [data-hu="Moradora"]'); ok(await A.evaluate(() => !!document.querySelector('#dev-casas #dt-secs')), 'Dev > Casas reúne aluguel e treinos');
        await A.fill('#hr-user', 'moradora'); await A.fill('#hr-new .hr-n', '2'); await A.click('#hr-new [data-hr="add"]'); await A.waitForFunction(() => /EM DIA/.test(document.querySelector('#hr-list').textContent)); await shot(A, 'casas');
        await M.waitForFunction(() => { const c = document.getElementById('rent-chip'); return c && c.style.display !== 'none' && /Aluguel acaba em/.test(c.textContent); }, null, { timeout: 8000 }); ok(true, 'o jogador vê quanto falta dentro da casa'); await shot(M, 'jogador-dentro');
        /* venceu, com a jogadora dentro da casa */
        await edit((d) => { d.rent.Moradora = { until: Date.now() - HOUR }; }); await M.waitForFunction(() => currentMap !== 'casa', null, { timeout: 30000 }); ok(true, 'venceu: quem está dentro sai'); await M.waitForFunction(() => /Aluguel vencido/.test(document.getElementById('custom-modal-box').textContent), null, { timeout: 8000 }); ok(await M.evaluate(() => { const b = document.getElementById('custom-modal-box'); return /\d\d\/\d\d\/\d{4}/.test(b.textContent) && b.scrollWidth <= b.clientWidth + 1; }), 'e recebe o aviso com a data, inteiro na janela'); await shot(M, 'vencido');
        ok(await enterHome() !== 'casa', 'a porta não abre vencida'); ok(await M.evaluate(() => player.house.items.map((i) => i.k).sort().join()) === 'bed,chest,table', 'os móveis continuam guardados (mais o baú que vem com a casa)');
        await A.evaluate(() => HouseRent.load()); await A.waitForFunction(() => /VENCIDA/.test(document.querySelector('#hr-list').textContent), null, { timeout: 15000 }); await shot(A, 'casas-vencida'); await A.click('#hr-list [data-hu="Moradora"] [data-hr="add"]'); await sleep(1500); ok(await enterHome() === 'casa', 'renovou: a casa abre de novo, com tudo');
        /* 15 dias sem pagar, com as duas abas abertas */
        await M.evaluate(() => saveDataNow()); const at = await edit((d) => { d.rent.Moradora = { until: Date.now() - 16 * DAY, seen: Date.now() - 15 * DAY - 1000 }; return d.users.Moradora.playerData.house.items.length; }); ok(at === 3, 'até ali os móveis estavam no banco');
        await M.waitForFunction(() => currentMap !== 'casa' && player.house.rv === 1 && !player.house.items.length, null, { timeout: 40000 }); ok(true, 'removida: a aba aberta sai e troca pela casa vazia'); await sleep(400); await shot(M, 'encerrada');
        await M.evaluate((h) => { player.house = h; return saveDataNow(true); }, HOUSE); ok(!(await M.evaluate(() => api('/me'))).playerData.house.items.length, 'salvar os móveis antigos não os traz de volta');
        await A.waitForFunction(() => _d() && !_d().owner, null, { timeout: 30000 }); ok(true, 'a plaquinha some para todos'); const D2 = A.waitForResponse((r) => /api\/save/.test(r.url()) && /worldData/.test(r.request().postData() || ''), { timeout: 20000 }); await A.evaluate(() => { _d().owner = 'Moradora'; saveDataLogic(false, true); }); await D2; await A.waitForFunction(() => !_d().owner, null, { timeout: 15000 }); ok(true, 'mundo antigo do Admin não devolve a porta');
        await A.evaluate(() => World2.editDoor(_d())); await A.fill('#hd-owner', 'Moradora'); await A.waitForSelector('#hd-rent [data-hs], #hd-rent [data-hr="add"]'); await A.click('#hd-rent [data-hr="add"]'); await sleep(800); await A.click('#hd-ok'); await sleep(5000); ok(await A.evaluate(() => _d().owner) === 'Moradora', 'liberar pela porta devolve o dono'); await M.waitForFunction(() => { const d = gameMaps.vila_real.entities.find((o) => o && o.id === 987654); return d && d.owner; }, null, { timeout: 20000 }); ok(await enterHome() === 'casa', 'e a jogadora entra na casa nova, vazia');
        const kept = await edit((d) => [d.rent.Moradora.rv, d.users.Moradora.playerData.house.items.filter((i) => i.k !== 'chest').length]); ok(kept.join() === '1,0', 'tudo gravado no banco (só o baú, que toda casa ganha) ' + kept);
        const P = await enter('Admin', PW, { width: 400, height: 800 }); await P.waitForTimeout(3000); await P.evaluate(() => { openTab('dev'); document.getElementById('btn-dev-casas').click(); }); await P.waitForSelector('#hr-list [data-hu]'); ok(await P.evaluate(() => { const b = document.getElementById('dev-casas'); return b.scrollWidth <= b.clientWidth + 1; }), 'a seção cabe na tela do celular'); await P.evaluate(() => document.getElementById('dev-rent').scrollIntoView()); await shot(P, 'casas-celular');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { if (br) await br.close(); if (srv) srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
