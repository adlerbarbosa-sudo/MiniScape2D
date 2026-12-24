'use strict';
/* Teste do Prestígio (public/prestige.js, public/skilltree.js, security.js). Uso: node tests/prestige.js   (precisa do playwright, como o smoke.js)
   Confere no servidor: estrela só com nível 99 salvo, uma por vez, a perícia volta mesmo ao nível 1, save sem stats não inventa estrelas, ponto só em habilidade no rank máximo.
   Confere no jogo: conta comum e admin seguem a mesma regra, e se o servidor não gravar o nível 99 a perícia não é zerada. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PW2 = 'Abacate!9xz'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
const BAL = require('../public/balance.js'), SN = require('../public/skillnodes.js'), X99 = BAL.xpForLevel(99), copy = (o) => JSON.parse(JSON.stringify(o));

function server(dir) {
    const db = { users: {} }, sec = require('../security.js')({ dataDir: dir, root: ROOT, getDB: () => db });
    const base = (xp, extra) => Object.assign({ inventory: [], bank: [], equipment: {}, stats: { hp: 100, maxHp: 100, mp: 50, maxMp: 50, skills: { hp: { level: 1, xp: 0 }, mining: { level: 1, xp: 0 }, magic: { level: BAL.levelForXp(xp), xp } } } }, extra);
    let n = 0; const save = (prev, next) => { const u = 'P' + (++n); db.users[u] = { playerData: copy(prev) }; return sec.checkSave(u, 'player', copy(next), 'teste').pd; };
    let r = save(base(X99), base(0, { prestige: { magic: 1 } })); ok(r.prestige.magic === 1 && r.stats.skills.magic.level === 1, 'nível 99 salvo: ganha a estrela e volta ao nível 1');
    r = save(base(X99), base(5000, { prestige: { magic: 1 } })); ok(r.prestige.magic === 1 && r.stats.skills.magic.xp === 5000, 'XP ganho logo depois do Prestígio é mantido');
    r = save(base(BAL.xpForLevel(98)), base(0, { prestige: { magic: 1 } })); ok(!r.prestige.magic, 'nível 98 não ganha estrela');
    r = save(base(X99), base(0, { prestige: { magic: 3 } })); ok(!r.prestige.magic, 'não ganha mais de uma estrela por vez');
    r = save(base(X99), base(X99, { prestige: { magic: 1 } })); ok(r.prestige.magic === 1 && r.stats.skills.magic.level === 1, 'estrela nova sem zerar a perícia: o servidor zera');
    r = save(base(X99, { prestige: { magic: 1 } }), base(X99, { prestige: { magic: 1 } })); ok(r.prestige.magic === 1 && r.stats.skills.magic.level === 99, 'quem já tem a estrela e voltou ao 99 não perde nada');
    const nost = base(X99, { prestige: { magic: 5, mining: 5 } }); delete nost.stats; r = save(base(X99), nost); ok(!r.prestige || !Object.keys(r.prestige).length, 'save sem stats não inventa estrelas');
    const nost2 = base(X99); delete nost2.stats; r = save(base(X99, { prestige: { magic: 2 } }), nost2); ok(r.prestige && r.prestige.magic === 2, 'save sem stats não apaga as estrelas');
    r = save(base(X99, { prestige: { magic: 1 } }), base(X99, { prestige: { magic: 1 }, skillTree: { pts: { mage: { m_root: 1 } }, pr: { m_root: 1 } } })); ok(!Object.keys(r.skillTree.pr).length, 'habilidade abaixo do rank máximo não recebe o ponto');
    const full = { pts: { mage: { m_root: SN.NODES.m_root.max } }, pr: { m_root: 1 } };
    r = save(base(X99), base(X99, { skillTree: full })); ok(!Object.keys(r.skillTree.pr).length, 'rank máximo sem estrela não recebe Prestígio');
    r = save(base(X99, { prestige: { magic: 1 } }), base(X99, { prestige: { magic: 1 }, skillTree: full })); ok(r.skillTree.pr.m_root === 1, 'rank máximo com uma estrela de Magia recebe');
    const oft = { prestige: { mining: 5, defence: 5, combat: 5 }, skillTree: full }; r = save(base(X99, oft), base(X99, oft)); ok(!Object.keys(r.skillTree.pr).length && r.prestige.mining === 5, 'estrela de outra perícia não vale na árvore do Mago (mesmo já salva) e a estrela continua');
    ok(SN.prPoints('dragon', { combat: 2, ranged: 1, magic: 5, mining: 5 }) === 8, 'a árvore draconiana soma as três perícias');
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-prest-')); server(fs.mkdtempSync(path.join(os.tmpdir(), 'ms-prest-mod-')));
    const port = 3800 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    const enter = async (user, pw) => {
        const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
        await page.goto(url + '/'); await page.fill('#auth-user', user); await page.fill('#auth-pass', pw); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); await page.waitForTimeout(1500); return page;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        await fetch(url + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'Teste2', password: PW2 }) });
        for (const [user, pw] of [['Admin', PW], ['Teste2', PW2]]) {
            const p = await enter(user, pw);
            const r = await p.evaluate(async () => {
                const sk = player.stats.skills, id = 'm_root', o = {}, ev = (l) => { sk.magic.xp = Balance.xpForLevel(l); sk.magic.level = l; SkillTree.validate(); };
                ev(98); o.can98 = Prestige.can('magic'); ev(99); o.can99 = Prestige.can('magic');
                for (let i = 0; i < SkillNodes.NODES[id].max; i++) SkillTree.learn(id); o.semPonto = SkillTree.prestigeNode(id).ok;
                const real = window.fetch; window.fetch = (u, q) => (/\/save/.test(String(u)) ? Promise.reject(new Error('sem rede')) : real(u, q)); const f = await Prestige.doPrestige('magic'); window.fetch = real; o.falha = [f.ok, sk.magic.level, Prestige.stars('magic')];
                await new Promise((r) => setTimeout(r, 1000)); await Prestige.doPrestige('magic'); const d = (await api('/me')).playerData; o.fim = [d.prestige && d.prestige.magic, d.stats.skills.magic.level, SkillTree.prFree('mage'), SkillTree.prFree('warrior')]; player.prestige.mining = 5; o.oficio = SkillTree.prTotal('mage'); Prestige.open(); o.txt = document.getElementById('pr-box').textContent;
                return o;
            });
            ok(!r.can98 && r.can99, user + ': o botão da perícia só libera no nível 99'); ok(r.semPonto === false, user + ': magia no rank máximo sem ponto não recebe Prestígio');
            ok(r.falha.join() === 'false,99,0', user + ': sem o servidor gravar, a perícia fica no 99 ' + JSON.stringify(r.falha));
            if (user === 'Admin') ok(r.fim.join() === '1,1,1,0' && r.oficio === 1 && /Mago 1\/1/.test(r.txt), user + ': com o 99 salvo ganha 1 estrela e 1 ponto, e volta ao nível 1 ' + JSON.stringify(r.fim));
        }
    } catch (e) { ok(false, e.message); } finally { await browser.close(); srv.kill(); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
