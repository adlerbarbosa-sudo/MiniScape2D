'use strict';
/* Teste do VIP com prazo e da promoção de lançamento (vippromo.js + public/vippromo.js). Uso: node tests/vip.js   (precisa do playwright, como o smoke.js). `promo` ou `trajes` roda só uma parte do jogo; STORAGE=sqlite testa o outro banco; SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PP = 'Novata-Forte-123', SHOTS = process.env.SHOTS, PART = process.argv[2] || '', DAY = 24 * 3600000; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const create = require(path.join(ROOT, 'vippromo.js'));
const KEYS = ['woodcutting', 'mining', 'smithing', 'crafting', 'combat', 'cooking'], pdOf = (keys) => ({ stats: { skills: Object.fromEntries([...KEYS, 'ranged', 'magic', 'hp'].map((k) => [k, { level: 1, xp: keys.includes(k) ? 5 : 0 }])) } });

function rules() {
    const real = Date.now; let t = create.END - 10 * DAY; Date.now = () => t;
    try {
        const db = { users: {}, vip: Object.create(null) }, add = (u, role, fresh) => { db.users[u] = { role }; if (fresh) V.born(u); }; let saved = 0;
        const V = create({ getDB: () => db, sec: { slog() { } }, persist() { saved++; } }); add('Nova', 'player', 1); add('Velha', 'player'); add('Light', 'vip_light', 1); add('Arq', 'player', 1); add('Tarde', 'player', 1); add('Manual', 'player', 1);
        ok(V.info('Nova').promo === create.END && !V.info('Velha'), 'só conta nova vê a promoção');
        ok(KEYS.every((k) => !V.check('Nova', pdOf(KEYS.filter((x) => x !== k)))) && !V.check('Nova', null) && !V.check('Nova', {}) && db.users.Nova.role === 'player', 'faltando qualquer missão não ganha');
        ok(V.check('Nova', pdOf(KEYS)) && db.users.Nova.role === 'vip_full' && V.info('Nova').until === t + 30 * DAY && saved === 1, 'terminou as 8: VIP Lord por 30 dias, gravado na hora');
        ok(V.check('Arq', pdOf(KEYS.map((k) => k === 'combat' ? 'ranged' : k))), 'lutar de arco também conta');
        ok(!V.check('Velha', pdOf(KEYS)) && !V.check('Light', pdOf(KEYS)) && db.users.Light.role === 'vip_light', 'conta antiga e outro cargo não mudam');
        V.check('Manual', pdOf(KEYS)); V.manual('Manual'); t += 29.9 * DAY; V.tick(); ok(db.users.Nova.role === 'vip_full', 'com 29,9 dias ainda é VIP');
        t += 0.2 * DAY; V.tick(); ok(db.users.Nova.role === 'player' && !V.info('Nova'), 'com 30 dias volta a jogador comum'); ok(db.users.Manual.role === 'vip_full', 'VIP dado na mão pelo Admin não vence');
        ok(!V.check('Nova', pdOf(KEYS)), 'não ganha duas vezes'); ok(!V.check('Tarde', pdOf(KEYS)) && !V.info('Tarde'), 'depois de 31/01 não ganha');
        ok(JSON.stringify(create.cleanDB(JSON.parse(JSON.stringify(db.vip)), db.users)) === JSON.stringify(db.vip) && !Object.keys(create.cleanDB({ Nova: { until: 'x' }, sumiu: { born: 5 } }, db.users)).length, 'gravar e ler não muda nada; dado estranho é descartado');
    } finally { Date.now = real; }
}
/* VIP vendido por dias, Pacote Fundador e trajes */
function sold() {
    const real = Date.now; let t = create.END + DAY; Date.now = () => t;
    try {
        const db = { users: {}, vip: Object.create(null), toggles: { fundador: t + 30 * DAY } }, said = [], house = []; for (const u of ['Ana', 'Beto', 'Caio', 'Duda', 'Eva']) db.users[u] = { role: 'player' }; db.users.Chefe = { role: 'admin' };
        const V = create({ getDB: () => db, sec: { slog() { } }, persist() { }, markDirty() { }, findUser: (n) => Object.keys(db.users).find((u) => u.toLowerCase() === String(n).toLowerCase()), say: (m) => said.push(m), house: (u, d) => { house.push(u + d); return 'casa'; } }), act = (b) => V.adminAct('Chefe', b, '-'), role = (u) => db.users[u].role;
        ok(act({ a: 'add', user: 'ana', role: 'vip_light', days: 30 }).ok && role('Ana') === 'vip_light' && !house.length, 'Nobre por 30 dias, sem casa'); act({ a: 'add', user: 'Ana', role: 'vip_light', days: 90 }); ok(V.row('Ana').until === t + 120 * DAY, 'o mesmo VIP soma ao que falta');
        ok(act({ a: 'add', user: 'Ana', role: 'vip_rei', days: 30 }).ok && role('Ana') === 'vip_rei' && house.join() === 'Ana30', 'Rei começa agora e traz a casa pelos mesmos dias');
        ok(!act({ a: 'add', user: 'Ana', role: 'vip_full', days: 30 }).ok && role('Ana') === 'vip_rei', 'VIP menor não derruba o maior'); t += 31 * DAY; V.tick(); ok(role('Ana') === 'vip_light' && V.info('Ana').until === t + 89 * DAY, 'acabou o Rei: volta ao Nobre que ainda tinha prazo'); t += 90 * DAY; V.tick(); ok(role('Ana') === 'player' && !V.info('Ana'), 'e depois a jogador comum');
        db.users.Beto.role = 'vip_full'; ok(!act({ a: 'add', user: 'Beto', role: 'vip_full', days: 30 }).ok, 'VIP sem prazo não vira VIP com prazo'); act({ a: 'add', user: 'Beto', role: 'vip_rei', days: 30 }); t += 31 * DAY; V.tick(); ok(role('Beto') === 'vip_full' && !V.info('Beto'), 'e volta sem prazo depois do Rei');
        ok([{ a: 'add', user: 'Ana', role: 'admin', days: 30 }, { a: 'add', user: 'Ana', role: 'toString', days: 30 }, { a: 'add', user: 'Ana', role: 'vip_rei', days: 0 }, { a: 'add', user: 'Ana', role: 'vip_rei', days: 1.5 }, { a: 'add', user: 'Ana', role: 'vip_rei', days: 9999 }, { a: 'x', user: 'Ana' }, { a: 'founder', user: 'Ninguem' }, { a: 'add', user: 'Chefe', role: 'vip_rei', days: 30 }, null].every((b) => !act(b).ok) && role('Ana') === 'player' && role('Chefe') === 'admin', 'pedido estranho é recusado');
        ok(!act({ a: 'founder', user: 'Eva' }).ok && !V.row('Eva').founder, 'Fundador fora do mês de venda é recusado'); db.toggles.fundador = t - 2 * DAY; ok(act({ a: 'founder', user: 'Eva' }).ok, 'com 3 dias de folga para quem pagou no fim');
        db.toggles.fundador = t + DAY; ok(act({ a: 'founder', user: 'Caio' }).ok && role('Caio') === 'vip_rei' && V.look('Caio', { sex: 'm' }).of === 'founder' && V.look('Caio', {}).bd === 'r', 'Fundador: traje já vestido e VIP Rei'); ok(!act({ a: 'founder', user: 'Caio' }).ok, 'não dá para comprar duas vezes');
        t += 31 * DAY; V.tick(); ok(role('Caio') === 'player' && V.look('Caio', { bd: 'r' }).of === 'founder' && !V.look('Caio', { bd: 'r' }).bd && V.title('Caio', 'Fundador') === 'Fundador', 'acaba o Rei, mas traje e título de Fundador ficam para sempre');
        ok(!V.title('Duda', 'Fundador') && V.title('Duda', 'Pescador') === 'Pescador' && !V.wear('Duda', 'founder').ok && !V.wear('Duda', 'rei').ok && !V.wear('Duda', '__proto__').ok && !V.look('Duda', { of: 'rei', bd: 'r' }).of, 'quem não tem não usa traje, título nem brasão');
        db.users.Duda.role = 'vip_full'; ok(V.wear('Duda', 'nobre').ok && V.wear('Duda', 'lord').ok && !V.wear('Duda', 'rei').ok && V.look('Duda', {}).of === 'lord', 'Lord usa os trajes de Lord e de Nobre'); db.users.Duda.role = 'player'; ok(!V.look('Duda', {}).of, 'sem VIP o traje sai');
        db.users.Duda.role = 'vip_rei'; ok(V.hello('Duda') && !V.hello('Duda') && !V.hello('Beto') && said.length === 1, 'a chegada do Rei é anunciada uma vez a cada 30 minutos');
        ok(JSON.stringify(create.cleanDB(JSON.parse(JSON.stringify(db.vip)), db.users)) === JSON.stringify(Object.fromEntries(Object.entries(db.vip).filter((e) => Object.keys(e[1]).length))), 'gravar e ler mantém tudo');
    } finally { Date.now = real; }
}

(async () => {
    console.log('Regras'); rules(); console.log('VIP por dias e Fundador'); sold();
    if (Date.now() >= create.END) { console.log('Promoção encerrada: a parte do jogo não se aplica.'); process.exit(failed ? 1 : 0); }
    console.log('No jogo'); const SQL = process.env.STORAGE === 'sqlite', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-vip-')), port = 9200 + Math.floor(Math.random() * 300), H = 'http://127.0.0.1:' + port; let srv, br;
    const up = async () => { srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', VIP_TICK_MS: '300' }), stdio: ['ignore', 'ignore', 'inherit'] }); for (let i = 0; i < 60; i++) { try { if ((await fetch(H + '/healthz')).ok) return; } catch (e) { } await sleep(250); } };
    const down = () => new Promise((r) => { srv.once('exit', r); srv.kill('SIGTERM'); });
    const post = (u, b, t) => fetch(H + '/api' + u, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}), body: JSON.stringify(b) }).then((r) => r.json());
    try {
        await up(); br = await require('playwright').chromium.launch(); const errs = [], open = async () => { const q = await (await br.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); q.on('pageerror', (e) => errs.push(e.message)); return q; }, p = await open();
        const enter = async (q = p, u = 'Novata', w = PP) => { await q.evaluate(() => { try { Resume.forget(); } catch (e) { } }); await q.goto(H + '/'); await q.fill('#auth-user', u); await q.fill('#auth-pass', w); await q.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); }); await q.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); await q.evaluate(() => { try { Chargen.close(); } catch (e) { } }); await sleep(1200); };
        const a = await open(); await enter(a, 'Admin', PW); ok(await a.evaluate(async () => { worldDirty = true; return saveDataNow(true); }), 'o Admin grava o mundo'); await a.context().close();
        ok((await post('/register', { username: 'Novata', password: PP })).success, 'conta criada'); await enter();
        if (PART !== 'trajes') {
        ok(await p.evaluate(() => /30 dias de VIP Lord/.test(document.getElementById('quest-tracker').textContent) && /31\/01\/2027/.test(VipPromo.hint())), 'o painel das missões mostra o prêmio e a data'); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'vip-painel.png') }); }
        ok(await p.evaluate(async () => (await saveDataNow(true)) && userRole === 'player'), 'conta nova sem as missões continua comum');
        ok(await p.evaluate(async (K) => { for (const k of K) { const s = player.stats.skills[k]; s.xp = 20; } const r = await saveDataNow(true); return r && userRole === 'vip_full' && chatMessages.some((m) => /ganhou VIP Lord/.test(m.msg)); }, KEYS), 'missões feitas: vira VIP Lord na hora e o jogo avisa'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'vip-ganhou.png') });
        await down(); await up(); await enter(); ok(await p.evaluate(() => userRole === 'vip_full' && chatMessages.some((m) => /vale até/.test(m.msg))), 'continua depois de reiniciar o servidor e entrar de novo');
        /* passa o tempo: mexe no banco com o servidor parado */
        await down();
        if (SQL) { const f = fs.readdirSync(dir).find((n) => /\.(sqlite|db)$/.test(n)), { DatabaseSync } = require('node:sqlite'), c = new DatabaseSync(path.join(dir, f)), v = JSON.parse(c.prepare("SELECT v FROM kv WHERE k='vip'").get().v); v.Novata.until = Date.now() + 4000; c.prepare("UPDATE kv SET v=? WHERE k='vip'").run(JSON.stringify(v)); c.close(); }
        else { const f = path.join(dir, 'database.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); d.vip.Novata.until = Date.now() + 4000; fs.writeFileSync(f, JSON.stringify(d)); }
        await up(); await sleep(4500); await enter(); ok(await p.evaluate(async () => { await saveDataNow(true); return userRole === 'player' && !VipPromo.hint(); }), 'no fim do prazo volta a jogador comum e não ganha outra vez');
        }
        const adm = await post('/login', { username: 'Admin', password: PW }); if (PART !== 'trajes') { ok((await post('/users/role', { targetUser: 'Novata', newRole: 'vip_full' }, adm.token)).success && await p.evaluate(async () => { await saveDataNow(true); return userRole === 'vip_full'; }), 'cargo dado pelo Admin chega ao jogador sem novo login');
        for (const [role, name, xp] of [['vip_light', 'Nobre', 1.2], ['vip_full', 'Lord', 1.35], ['vip_rei', 'Rei', 1.5]]) {
            await post('/users/role', { targetUser: 'Novata', newRole: role }, adm.token); await sleep(1600);
            ok(await p.evaluate(async ([role, xp]) => { await saveDataNow(true); return userRole === role && Balance.roleXpMul(userRole) === xp; }, [role, xp]) && JSON.stringify(await p.evaluate((n) => api('/chat', { msg: 'sou ' + n }), name)).includes('[' + name + '] Novata'), 'VIP ' + name + ': x' + xp + ' de XP e título no chat');
        }
        }
        if (PART !== 'promo') {
        /* trajes, brasão, banco, mercado, emotes e Pacote Fundador, vistos por outro jogador */
        const role = (u, r) => post('/users/role', { targetUser: u, newRole: r }, adm.token), shot = async (q, n) => { if (SHOTS) await q.screenshot({ path: path.join(SHOTS, n + '.png') }); };
        ok((await post('/register', { username: 'Vizinha', password: PP })).success, 'segunda conta'); const v = await open(); await enter(v, 'Vizinha', PP); const spot = await v.evaluate(() => ({ m: currentMap, x: player.x, y: player.y }));
        await p.evaluate((s) => { if (currentMap !== s.m) switchMap(s.m, s.x + 40, s.y); player.x = s.x + 40; player.y = s.y; player.destX = player.x; player.destY = player.y; }, spot);
        const sees = (w) => v.waitForFunction((w) => { const o = otherPlayers.Novata; return !!o && (w.em ? !!o._em && o._em.k === w.em : !!o.look && o.look.of === w.of && o.look.bd === w.bd); }, w, { timeout: 8000 }).then(() => true, () => false);
        await role('Novata', 'player'); await sleep(1600); await p.evaluate(() => saveDataNow(true)); ok(await p.evaluate(async () => Balance.perks(userRole).bank === 120 && !(await api('/outfit', { k: 'rei' })).ok && !Life.emote('crown')), 'jogador comum: banco de 120, sem traje e sem emote de VIP');
        for (const [r, of, bank, em] of [['vip_light', 'nobre', 160, false], ['vip_full', 'lord', 200, true], ['vip_rei', 'rei', 200, true]]) {
            await role('Novata', r); await sleep(1600); await p.evaluate(() => saveDataNow(true)); await p.evaluate(() => VipPromo.open()); await p.click('#vt [data-wear="' + of + '"]'); await p.waitForFunction((of) => player.look.of === of, of, { timeout: 5000 }); await sleep(1500);
            ok(await p.evaluate((bank) => { const c = Bank.cap(); return c === bank; }, bank), of + ': banco com ' + bank + ' espaços'); ok(await sees({ of, bd: of[0] }), of + ': a outra jogadora vê o traje e o brasão');
            await shot(p, 'janela-' + of); await p.evaluate(() => closeModal()); ok(await p.evaluate(() => Life.emote('crown')) === em, of + ': emote exclusivo ' + (em ? 'liberado' : 'bloqueado')); if (em) ok(await sees({ em: 'crown' }), of + ': a outra vê o emote'); await sleep(1700); await shot(v, 'vista-' + of);
        }
        await v.evaluate(() => { player.look = Object.assign({}, player.look, { of: 'rei', bd: 'r' }); }); await sleep(1500); ok(await p.evaluate(() => { const o = otherPlayers.Vizinha; return !!o && !o.look.of && !o.look.bd; }), 'forjar traje e brasão no navegador não aparece para os outros');
        await role('Novata', 'player'); await sleep(300); const f = await post('/admin/vip', { a: 'founder', user: 'Novata' }, adm.token); ok(f.ok && f.row.role === 'vip_rei' && /casa/i.test(f.note), 'Pacote Fundador pelo Dev: VIP Rei, com casa'); ok((await post('/admin/vip', { a: 'founder', user: 'Vizinha' }, (await post('/login', { username: 'Vizinha', password: PP })).token)).ok !== true, 'jogador comum não dá VIP');
        await sleep(1600); await p.evaluate(() => saveDataNow(true)); ok(await p.evaluate(() => chatMessages.some((m) => /Fundador do reino/.test(m.msg)) && VipPromo.founder() && player.look.of === 'founder' && HouseRent.state().s === 'on'), 'a jogadora é avisada, veste o traje e a casa fica paga');
        await p.evaluate(() => { player.title = 'Fundador'; player.bank = Array.from({ length: 190 }, (_, i) => ({ name: 'Bronze Sword', type: 'equip', slot: 'weapon' })); }); await p.evaluate(() => VipPromo.open()); await sleep(400); await shot(p, 'janela-founder'); await p.evaluate(() => closeModal());
        const dev = await open(); await enter(dev, 'Admin', PW); ok(await dev.evaluate(async () => { openDevSub('dev-players'); await new Promise((r) => setTimeout(r, 900)); const r = document.querySelector('[data-vu="Novata"]'); return !!r && /VIP Rei até .* Fundador/.test(r.textContent); }), 'Dev > Contas mostra o prazo e o Fundador');
        const end = await dev.evaluate(() => EventToggles.fundador); await dev.context().close(); await down(); await up(); await enter(); await sleep(800); ok(end > Date.now() + 29 * DAY && await p.evaluate((end) => EventToggles.fundador === end && player.look.of === 'founder', end), 'depois de reiniciar: mesmo fim de venda e mesmo traje');
        ok(await p.evaluate(() => chatMessages.some((m) => /Abram os portões! Novata/.test(m.msg))), 'chegada do VIP Rei anunciada');
        }
        ok(!errs.length, 'sem erros na página ' + errs.slice(0, 3).join(' | '));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { if (br) await br.close(); srv.kill(); await sleep(300); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
