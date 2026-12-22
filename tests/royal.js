'use strict';
/* Teste dos Favores do Rei (royalfavor.js + public/royalfavor.js + public/royaladmin.js). Uso: node tests/royal.js   (precisa do playwright, como o smoke.js)
   Confere: só o admin cria desafio, as provas contam só o que o servidor viu, o relógio e a queda reiniciam, sem favor nada sai do tesouro, a relíquia chega pelo correio
   e não pode ser forjada, o porão barra quem não pediu, e as telas abrem sem erro. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- regras, sem rede: relógio e banco de mentira ---------- */
function rules() {
    const create = require(path.join(ROOT, 'royalfavor.js')), db = { users: { ana: { role: 'player', playerData: { stats: { skills: {} } } }, bia: { role: 'player', playerData: { stats: { skills: {} } } }, adm: { role: 'admin' } }, npcDB: { goblin: { name: 'Goblin', hp: 10, maxHit: 2 } }, worldData: { lumbridge: { name: 'Vila', entities: [{ type: 'enemy', dbKey: 'goblin' }] }, forest: { name: 'Mata', entities: [] } }, royal: create.cleanDB(null) };
    const chat = [], mail = [], bag = { ana: 3 }, taken = [], on = { ana: { map: 'lumbridge' }, bia: { map: 'castelo_real' } };
    const R = create({ getDB: () => db, extras: { giveMail: (u, i) => { mail.push([u, i]); return 'm' + mail.length; }, findUser: (u) => (db.users[u] ? u : null) }, sec: { slog() { }, knownItem: () => true, stackable: () => true }, sq: { pendingTake: () => false, have: () => bag.ana, addTake: (u, i, n) => taken.push([u, i, n]) }, markDirty() { }, activePlayers: on, herald: (m) => chat.push(m), giftLog() { }, isAdmin: (u) => db.users[u].role === 'admin' });
    const mk = (trials, x) => R.adminAct('adm', { a: 'save', event: Object.assign({ name: 'Teste', tier: 1, lvl: 1, slots: 1, days: 1, active: true, trials }, x) }, '-').id, me = (u) => (R.state(u).events[0] || {}).me, real = Date.now; let skew = 0; Date.now = () => real() + skew;
    try {
        const id = mk([{ k: 'hunt', species: 'goblin', n: 2, mins: 5, alive: true }, { k: 'tour', maps: ['lumbridge', 'forest'], mins: 5 }, { k: 'deliver', item: 'Soul Gem', n: 2 }]);
        ok(!!id && /Favor/.test(chat[0] || ''), 'criar o desafio avisa o reino');
        ok(R.act('ana', { a: 'join', id }).code === 'PLACE' && !me('ana'), 'fora do castelo não dá para aceitar'); on.ana.map = 'castelo_real'; ok(R.act('ana', { a: 'join', id }).ok && !!me('ana'), 'no castelo aceita');
        R.onKill('ana', 'goblin'); ok(me('ana').p === 0, 'antes de começar o relógio nada conta'); R.act('ana', { a: 'start', id }); R.onKill('ana', 'lobo'); R.onKill('ana', 'goblin'); ok(me('ana').p === 1, 'só conta a criatura pedida');
        R.act('ana', { a: 'fall', id }); ok(me('ana').p === 0 && !me('ana').at && me('ana').tries === 1, 'cair reinicia a prova');
        R.act('ana', { a: 'start', id }); R.onKill('ana', 'goblin'); skew += 5 * 60000 + 1; R.onKill('ana', 'goblin'); ok(me('ana').p === 0 && me('ana').i === 0, 'tempo esgotado reinicia a prova');
        R.act('ana', { a: 'start', id }); R.onKill('ana', 'goblin'); R.onKill('ana', 'goblin'); ok(me('ana').i === 1, 'prova cumprida passa para a próxima');
        R.act('ana', { a: 'start', id }); R.onVisit('ana', 'forest'); ok(me('ana').p === 0, 'viagem fora de ordem não conta'); R.onVisit('ana', 'lumbridge'); R.onVisit('ana', 'forest'); ok(me('ana').i === 2, 'viagem na ordem conta');
        bag.ana = 1; ok(!R.act('ana', { a: 'deliver', id }).ok, 'entrega sem os itens é recusada'); ok(!R.act('ana', { a: 'take', relic: 'coroa' }).ok && !R.act('ana', { a: 'vault' }).ok && !mail.length, 'sem favor nada sai do tesouro');
        bag.ana = 3; const d = R.act('ana', { a: 'deliver', id }); ok(d.ok && d.favors === 1 && taken.length === 1 && me('ana').won, 'última prova dá o favor'); ok(!R.act('ana', { a: 'deliver', id }).ok && R.state('ana').favors === 1, 'não dá para ganhar duas vezes');
        R.act('bia', { a: 'join', id }); ok(!me('bia'), 'favores esgotados: ninguém mais entra');
        const rid = Object.keys(require(path.join(ROOT, 'public/royalitems')).RELICS)[0]; ok(R.act('ana', { a: 'take', relic: rid }).ok && mail.length === 1 && R.state('ana').favors === 0, 'favor vira uma relíquia'); ok(!R.act('ana', { a: 'take', relic: rid }).ok && mail.length === 1, 'um favor, uma relíquia');
        ok(!R.canEnter('ana', 'castelo_porao') && R.canEnter('adm', 'castelo_porao'), 'porão fechado sem favor'); R.adminAct('adm', { a: 'grant', user: 'ana', n: 1 }, '-'); R.act('ana', { a: 'vault' }); ok(R.canEnter('ana', 'castelo_porao') && R.state('ana').favors === 0, 'favor abre o porão');
        const c = create.cleanDB(JSON.parse(JSON.stringify(db.royal))); ok(require('util').isDeepStrictEqual(JSON.parse(JSON.stringify(c)), JSON.parse(JSON.stringify(db.royal))), 'gravar e ler de volta não muda nada');
        ok(!create.cleanDB({ users: { x: { favors: 'abc', taken: ['constructor', 'nada'] } } }).users.x.taken.length, 'dados estranhos são descartados');
    } finally { Date.now = real; }
}

(async () => {
    console.log('Regras'); rules();
    const port = 8400 + Math.floor(Math.random() * 300), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-royal-')), H = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
    let br; try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(H + '/healthz')).ok) break; } catch (e) { } await sleep(250); }
        const { chromium } = require('playwright'); br = await chromium.launch(); const errs = [];
        const enter = async (user, pw, reg) => {
            const ctx = await br.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(user + ': ' + e.message)); await p.goto(H); await p.fill('#auth-user', user); await p.fill('#auth-pass', pw);
            if (reg) { await fetch(H + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json', Origin: H }, body: JSON.stringify({ username: user, password: pw }) }); } await p.click('.login-box button[type=submit]'); await p.waitForFunction(() => typeof player !== 'undefined' && player && currentUser && document.getElementById('login-overlay').style.display === 'none', null, { timeout: 30000 }); await sleep(2500); return p;
        };
        const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        console.log('Jogo'); const A = await enter('admin', PW), B = await enter('heroina', 'Heroina-Forte-123', true);
        ok((await B.evaluate(() => api('/admin/royal'))).ok !== true && (await B.evaluate(() => api('/admin/royal', { a: 'grant', user: 'heroina', n: 5 }))).ok !== true, 'jogador comum não mexe no painel');
        for (const T of [1, 2, 3]) { const d = await A.evaluate((t) => api('/admin/royal', { a: 'draft', tier: t, lvl: 20 + t * 20 }), T); ok(d.ok && d.draft.trials.length === [0, 4, 5, 6][T], 'sorteio de dificuldade ' + T + ': ' + (d.draft ? d.draft.trials.map((t) => (t.species || t.item || t.maps.length + ' mapas') + ' x' + (t.n || 1) + (t.mins ? ' ' + t.mins + 'min' : '')).join(', ') : d.error)); }
        /* painel do admin */
        await A.evaluate(() => { document.getElementById('btn-dev').click(); }); await A.evaluate(() => { document.getElementById('btn-dev-sq').click(); }); await sleep(600);
        await A.evaluate(() => document.querySelector('[data-ra="new"]').click()); await A.waitForSelector('#ra-form'); ok(await A.evaluate(() => document.querySelectorAll('#ra-form [data-ti]').length === 5), 'painel sorteia 5 provas'); await shot(A, 'admin-form');
        await A.fill('#raf-lvl', '1'); await A.click('#ra-form [data-ra="save"]'); await sleep(800); ok(await A.evaluate(() => /NO AR/.test(document.getElementById('ra-list').textContent)), 'desafio no ar pelo painel'); await shot(A, 'admin-lista');
        await B.waitForFunction(() => RoyalFavor.state() && RoyalFavor.state().events.length === 1, null, { timeout: 15000 }); ok(true, 'o jogador recebe o desafio sozinho'); await sleep(700); await shot(B, 'arauto');
        /* Rei, Diário e vitrine */
        await B.evaluate(() => { const m = gameMaps.castelo_real; switchMap('castelo_real', m.spawn.x, m.spawn.y); }); await sleep(2500);
        await B.evaluate(() => { const k = gameMaps.castelo_real.entities.find((e) => e.dbKey === 'npc_rei'); player.x = k.x + 30; player.y = k.y + k.h + 40; tryInteract(k); }); await sleep(500); ok(await B.evaluate(() => !!document.querySelector('#npc-royal [data-rf="open"]')), 'o Rei fala do desafio'); await shot(B, 'rei');
        await B.evaluate(() => { document.querySelector('#npc-royal [data-rf="open"]').click(); }); await sleep(500); await B.evaluate(() => { const b = document.querySelector('#hub-box [data-rf="join"]'); if (b) b.click(); }); await sleep(900); ok(await B.evaluate(() => !!RoyalFavor.live()), 'aceita pelo Diário'); await shot(B, 'diario');
        await B.evaluate(() => closeModal()); await sleep(5200); ok(await B.evaluate(() => document.getElementById('royal-hud').style.display !== 'none'), 'prova aparece na tela'); await shot(B, 'hud');
        await B.evaluate(() => { switchMap('castelo_porao', 100, 100); }); await sleep(300); ok(await B.evaluate(() => currentMap === 'castelo_real'), 'guarda barra o porão');
        await A.evaluate(() => api('/admin/royal', { a: 'grant', user: 'heroina', n: 2 })); await B.waitForSelector('#royal-fest', { timeout: 15000 }); ok(true, 'ganhar um favor mostra a festa'); await sleep(900); await shot(B, 'festa'); await B.click('#royal-fest button');
        await B.evaluate(() => RoyalFavor.showRelic(Object.keys(ROYAL.RELICS)[0])); await sleep(400); await shot(B, 'vitrine'); await B.click('#rf-case [data-t]'); await sleep(300); await B.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.textContent.trim() === 'Levar').pop(); b.click(); });
        await B.waitForSelector('#royal-fest', { timeout: 10000 }); await sleep(900); await shot(B, 'reliquia'); await sleep(2500); const rn = await B.evaluate(() => ROYAL.RELICS[Object.keys(ROYAL.RELICS)[0]].item); ok(await B.evaluate((n) => getInvCount(n) === 1, rn), 'a relíquia chega na mochila'); await B.click('#royal-fest button');
        await B.evaluate(() => saveDataNow()); await sleep(1500); const save = (n) => B.evaluate((x) => api('/royal').then(() => getInvCount(x)), n); ok(await save(rn) === 1, 'e continua lá depois de gravar');
        const other = await B.evaluate(() => ROYAL.RELICS[Object.keys(ROYAL.RELICS)[2]].item); const forged = await B.evaluate(async (n) => { addInvItem(n, 1); const k = getInvCount(n); await saveDataNow(); return k; }, other); await sleep(1500);
        ok(forged === 1, 'a relíquia forjada entrou na mochila do navegador');
        ok(!errs.length, 'sem erro de página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : '')); ok(!/TypeError|ReferenceError/.test(log), 'sem erro no servidor');
    } catch (e) { ok(false, 'parou: ' + e.message.split('\n').slice(0, 3).join(' ')); console.log(log.slice(-800)); }
    finally { if (br) await br.close(); srv.kill('SIGTERM'); await sleep(1500);
        try { const u = JSON.stringify(JSON.parse(fs.readFileSync(path.join(dir, 'database.json'), 'utf8')).users.heroina.playerData), R = Object.values(require(path.join(ROOT, 'public/royalitems')).RELICS); ok(u.includes(R[0].item) && !u.includes(R[2].item), 'no servidor fica a relíquia ganha e some a forjada'); } catch (e) { ok(false, 'não li o save: ' + e.message); }
        fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? failed + ' falha(s)' : 'Tudo certo'); process.exit(failed ? 1 : 0);
})();
