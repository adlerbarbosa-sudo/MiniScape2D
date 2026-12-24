'use strict';
/* Teste do VIP com prazo e da promoção de lançamento (vippromo.js + public/vippromo.js). Uso: node tests/vip.js   (precisa do playwright, como o smoke.js). STORAGE=sqlite testa o outro banco; SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PP = 'Novata-Forte-123', SHOTS = process.env.SHOTS, DAY = 24 * 3600000; let failed = 0;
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

(async () => {
    console.log('Regras'); rules();
    if (Date.now() >= create.END) { console.log('Promoção encerrada: a parte do jogo não se aplica.'); process.exit(failed ? 1 : 0); }
    console.log('No jogo'); const SQL = process.env.STORAGE === 'sqlite', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-vip-')), port = 9200 + Math.floor(Math.random() * 300), H = 'http://127.0.0.1:' + port; let srv, br;
    const up = async () => { srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', VIP_TICK_MS: '300' }), stdio: ['ignore', 'ignore', 'inherit'] }); for (let i = 0; i < 60; i++) { try { if ((await fetch(H + '/healthz')).ok) return; } catch (e) { } await sleep(250); } };
    const down = () => new Promise((r) => { srv.once('exit', r); srv.kill('SIGTERM'); });
    const post = (u, b, t) => fetch(H + '/api' + u, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}), body: JSON.stringify(b) }).then((r) => r.json());
    try {
        await up(); br = await require('playwright').chromium.launch(); const errs = [], open = async () => { const q = await (await br.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); q.on('pageerror', (e) => errs.push(e.message)); return q; }, p = await open();
        const enter = async (q = p, u = 'Novata', w = PP) => { await q.goto(H + '/'); await q.fill('#auth-user', u); await q.fill('#auth-pass', w); await q.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); }); await q.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); await q.evaluate(() => { try { Chargen.close(); } catch (e) { } }); await sleep(1200); };
        const a = await open(); await enter(a, 'Admin', PW); ok(await a.evaluate(async () => { worldDirty = true; return saveDataNow(true); }), 'o Admin grava o mundo'); await a.context().close();
        ok((await post('/register', { username: 'Novata', password: PP })).success, 'conta criada'); await enter();
        ok(await p.evaluate(() => /30 dias de VIP Lord/.test(document.getElementById('quest-tracker').textContent) && /31\/01\/2027/.test(VipPromo.hint())), 'o painel das missões mostra o prêmio e a data'); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'vip-painel.png') }); }
        ok(await p.evaluate(async () => (await saveDataNow(true)) && userRole === 'player'), 'conta nova sem as missões continua comum');
        ok(await p.evaluate(async (K) => { for (const k of K) { const s = player.stats.skills[k]; s.xp = 20; } const r = await saveDataNow(true); return r && userRole === 'vip_full' && chatMessages.some((m) => /ganhou VIP Lord/.test(m.msg)); }, KEYS), 'missões feitas: vira VIP Lord na hora e o jogo avisa'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'vip-ganhou.png') });
        await down(); await up(); await enter(); ok(await p.evaluate(() => userRole === 'vip_full' && chatMessages.some((m) => /vale até/.test(m.msg))), 'continua depois de reiniciar o servidor e entrar de novo');
        /* passa o tempo: mexe no banco com o servidor parado */
        await down();
        if (SQL) { const f = fs.readdirSync(dir).find((n) => /\.(sqlite|db)$/.test(n)), { DatabaseSync } = require('node:sqlite'), c = new DatabaseSync(path.join(dir, f)), v = JSON.parse(c.prepare("SELECT v FROM kv WHERE k='vip'").get().v); v.Novata.until = Date.now() + 4000; c.prepare("UPDATE kv SET v=? WHERE k='vip'").run(JSON.stringify(v)); c.close(); }
        else { const f = path.join(dir, 'database.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); d.vip.Novata.until = Date.now() + 4000; fs.writeFileSync(f, JSON.stringify(d)); }
        await up(); await sleep(4500); await enter(); ok(await p.evaluate(async () => { await saveDataNow(true); return userRole === 'player' && !VipPromo.hint(); }), 'no fim do prazo volta a jogador comum e não ganha outra vez');
        const adm = await post('/login', { username: 'Admin', password: PW }); ok((await post('/users/role', { targetUser: 'Novata', newRole: 'vip_full' }, adm.token)).success && await p.evaluate(async () => { await saveDataNow(true); return userRole === 'vip_full'; }), 'cargo dado pelo Admin chega ao jogador sem novo login');
        for (const [role, name, xp] of [['vip_light', 'Nobre', 1.2], ['vip_full', 'Lord', 1.35], ['vip_rei', 'Rei', 1.5]]) {
            await post('/users/role', { targetUser: 'Novata', newRole: role }, adm.token); await sleep(1600);
            ok(await p.evaluate(async ([role, xp]) => { await saveDataNow(true); return userRole === role && Balance.roleXpMul(userRole) === xp; }, [role, xp]) && JSON.stringify(await p.evaluate((n) => api('/chat', { msg: 'sou ' + n }), name)).includes('[' + name + '] Novata'), 'VIP ' + name + ': x' + xp + ' de XP e título no chat');
        }
        ok(!errs.length, 'sem erros na página ' + errs.slice(0, 3).join(' | '));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { if (br) await br.close(); srv.kill(); await sleep(300); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
