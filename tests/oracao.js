'use strict';
/* Teste das orações (public/oracao.js e public/oracaodata.js). Uso: node tests/oracao.js   (precisa do playwright, como o smoke.js; "contas" roda só as regras, sem navegador)
   Confere: tabela e limites do servidor; missão do Sacerdote; Y, vela, números e janela; oração de luta acorda no golpe, dorme sem gastar e soma no dano, na defesa, na vida e na mana de verdade; Milagre uma vez a cada 10 minutos;
   clarão do Amanhecer; Canto de União no grupo; enterrar, oferecer e rezar; igreja no clique; volta igual ao entrar de novo; conta antiga; toque no celular.   SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS, D = require('../public/oracaodata.js'); let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- regras ---------- */
{
    const L = D.LIST.slice(1), T = 1e12; ok(L.length === 8 && L.every((p, i) => !i || p.lvl > L[i - 1].lvl) && L.every((p) => p.n && p.fx && p.s && p.cost > 0 && /^#[0-9a-f]{6}$/.test(p.col)), 'oito orações, em ordem de nível, todas com nome, texto e gasto');
    ok(D.maxFe(1) === 52 && D.maxFe(99) === 248 && D.maxFe(1e9) === 248 && D.maxFe('x') === 52, 'Fé máxima acompanha o nível'); ok(L.every((p) => D.maxFe(p.lvl) / p.cost >= 70), 'recém-liberada, toda oração aguenta mais de um minuto de luta');
    ok(D.clean(undefined, 50) === null && D.clean([], 50) === null && D.clean('x', 50) === null, 'lixo no lugar da Fé é recusado');
    const c = D.clean({ v: 9999, on: 8, mi: T * 9, k: 500, x: 1 }, 30, null, T); ok(c.v === 110 && c.on === 0 && c.mi === T + D.SAVE_CD && c.k === 99 && !('x' in c), 'Fé acima do máximo, oração sem nível e campos estranhos são cortados', c);
    ok(D.clean({ v: 5, on: 7, mi: 0 }, 60, { mi: T + 5000 }, T).mi === T + 5000, 'a recarga do Milagre não encurta'); ok(D.clean({ v: NaN, on: 1.5, mi: 'a' }, 60, null, T).v === 0, 'número quebrado vira zero');
    ok(D.isDark('zombie', { species: 'zombie' }) && D.isDark('skeleton_knight', { species: 'skeleton' }) && D.isDark('umbragor') && !D.isDark('forest_wisp', { species: 'ghost' }) && !D.isDark('cow_base', { species: 'cow' }), 'mortos-vivos e servos do Eclipse, sem os espíritos da natureza');
    const { fight } = require('../tools/sim_oracao.js'), win = (id, tier, o) => fight(60, 60, tier, id && D.byId(id), Object.assign({ n: 3000 }, o)).win, none = win(null, 'elite');
    ok(['pedra', 'furia', 'cura', 'uniao'].every((k) => win(k, 'elite') > none + 6), 'cada oração de luta melhora uma briga apertada', Math.round(none)); ok(L.every((p) => win(p.id, 'boss', { pot: 0.25 }) < 45), 'e nenhuma faz um chefe do mesmo nível virar passeio');
}
if (process.argv.includes('contas')) { console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0); }

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-oracao-')), port = 3800 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const login = async (p, user) => {
            await p.goto(url); await p.fill('#auth-user', user); await p.fill('#auth-pass', PW); await p.evaluate(() => document.querySelector('.login-box button[type=submit]').click());
            await p.waitForFunction(() => { try { return gameLoopStarted && !!currentUser && !!player && !!gameMaps.corvalia && !!window.Oracao; } catch (e) { return false; } }, null, { timeout: 40000 }); await wait(1200); await p.evaluate(() => {
                try { closeModal(); } catch (e) { } window.lvl = (k, l) => { const s = player.stats.skills[k]; s.xp = Balance.xpForLevel(l); s.level = l; s.next = Balance.xpNext(l); if (k === 'hp') { player.stats.maxHp = Balance.maxHp(l, player.class, player.race, 0); player.stats.hp = player.stats.maxHp; } updateUI(); };
                window.calm = () => { gameMaps[currentMap].entities = gameMaps[currentMap].entities.filter((o) => o.type !== 'enemy'); };   // sem monstros na tela deste jogador, para nada atrapalhar a conta
            });
        };
        const enter = async (user, reg, cel) => {
            const p = await (await browser.newContext(cel ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /draw|oração|Silenced/i.test(m.text())) errs.push(m.text()); });
            if (reg) await fetch(url + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body: JSON.stringify({ username: user, password: PW }) }); await login(p, user); return p;
        };
        const shot = async (q, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await q.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        await enter('Admin'); await wait(2500);   // o Dev cria o mundo na primeira vez
        const [p, q, m] = await Promise.all([enter('Monge', true), enter('Clarice', true), enter('Bolso', true, true)]);

        /* conta nova e missão */
        const n0 = await p.evaluate(() => { switchMap('lumbridge', 1760, 1002); calm(); return { v: Oracao.fe().v, on: Oracao.on(), orb: !!document.querySelector('#or-orb') && document.querySelector('#or-orb').offsetWidth > 40 }; }); ok(n0.v === 52 && n0.on === 0 && n0.orb, 'conta nova começa com a Fé cheia e a vela na tela', n0);
        const gm = await p.evaluate(() => { const s = player.stats.skills.prayer, a = s.level; addInvItem('Bones', 10); Quests.accept('q_fe'); Quests.turnIn('q_fe'); return [a, s.level, getInvCount('Bones'), Quests.done('q_fe')]; }); ok(gm[0] === 1 && gm[1] === 10 && gm[2] === 0 && gm[3], 'a missão "Reze Comigo" leva 10 ossos e já libera a Pele de Pedra', gm);

        /* escolher */
        await p.evaluate(() => { lvl('prayer', 62); lvl('combat', 40); lvl('hp', 40); Oracao._.tick(); Oracao.fe().v = 174; player.inventory = []; addInvItem('Bones', 60); addInvItem('Dragon Bones', 2); updateUI(); });
        await p.keyboard.press('y'); await wait(200); ok(await p.evaluate(() => Oracao.picking()), 'Y abre as escolhas'); await shot(p, 'escolhas'); await p.keyboard.press('8'); ok(await p.evaluate(() => Oracao.on() === 0 && Oracao.picking()), 'oração sem nível não liga'); await p.keyboard.press('2'); await wait(100);
        ok(await p.evaluate(() => Oracao.on() === 2 && !Oracao.picking() && Oracao.live() === 0), 'a tecla 2 liga a Pele de Pedra, dormindo'); await p.click('#or-orb'); ok(await p.evaluate(() => Oracao.picking()), 'a vela também abre'); await p.keyboard.press('Escape'); ok(await p.evaluate(() => !Oracao.picking() && document.getElementById('custom-modal-overlay').style.display !== 'flex'), 'Esc fecha só as escolhas');
        const f0 = await p.evaluate(() => Oracao.fe().v); await wait(1200); ok(await p.evaluate((v) => Oracao.fe().v === v, f0), 'fora da luta não gasta Fé');

        /* defesa, dano, vida, mana e gasto */
        const st = await p.evaluate(async () => {
            const w = (ms) => new Promise((r) => setTimeout(r, ms)), avg = (f, n) => { let s = 0; for (let i = 0; i < n; i++) s += f(); return s / n; }, o = {}; player.stats.hp = player.stats.maxHp = 1e6;
            const red = () => Math.round(avg(() => Stats.reduce(1000), 1) * 10) / 10; Oracao.set(0); if (Oracao.on()) Oracao.set(Oracao.on()); Oracao._.sleep(); const r0 = red(); Oracao.set(2); o.dr = 1 - red() / r0;   // o próprio golpe acorda a oração
            await w(1100); o.spent = 174 - Oracao.fe().v; Oracao.fe().v = 174;
            const foe = (k) => ({ type: 'enemy', dbKey: k, x: player.x, y: player.y, w: 30, h: 30, active: true, hp: 1e9, maxHp: 1e9 }), z = foe('zombie'), v = foe('cow_base'); Oracao.set(4); Oracao._.fight(); o.furia = avg(() => Oracao._.boost(v, 100), 400) / 100; o.dark = avg(() => Oracao._.boost(z, 100), 400) / 100; const top = Balance.hitCap(40); o.cap = Oracao._.boost(z, Math.floor(top * 0.86)) <= top * 0.95;
            lvl('hp', 40); Oracao.set(5); Oracao._.fight(); player.stats.hp = 1; await w(2300); o.heal = player.stats.hp > 1; Oracao.set(3); Oracao._.fight(); player.stats.maxMp = 1000; player.stats.mp = 0; await w(1600); o.mp = player.stats.mp; player.stats.hp = player.stats.maxHp; return o;
        });
        ok(Math.abs(st.dr - 0.12) < 0.02, 'Pele de Pedra corta 12% do dano', st.dr); ok(st.spent > 0.3 && st.spent < 1.6, 'e lutando gasta Fé', st.spent); ok(Math.abs(st.furia - 1.12) < 0.01 && Math.abs(st.dark - 1.25) < 0.01, 'Fúria Santa: 12% a mais, 25% nos mortos-vivos', [st.furia, st.dark]); ok(st.cap, 'sem passar do maior golpe que o servidor aceita'); ok(st.heal, 'Luz que Cura devolve vida'); ok(st.mp >= 10, 'Sopro Sereno devolve mana', st.mp);

        /* Milagre */
        const mi = await p.evaluate(() => { lvl('hp', 40); if (Oracao.on() !== 7) Oracao.set(7); Oracao.fe().v = 174; const a = Stats.reduce(1e7), s = player.stats, r = { a, hp: s.hp / s.maxHp, v: Oracao.fe().v, on: Oracao.on(), cd: Oracao.fe().mi - Date.now() }; Oracao.fe().v = 174; Oracao.set(7); r.again = Oracao._.canSave(); return r; });
        ok(mi.a === 0 && Math.abs(mi.hp - 0.3) < 0.02 && mi.v === 0 && mi.on === 0 && mi.cd > 590000, 'Milagre salva do golpe mortal, com 30% da vida, e leva a Fé toda', mi); ok(!mi.again, 'e não acontece de novo antes de 10 minutos');

        /* Amanhecer: queima monstros de verdade em volta */
        const sun = await p.evaluate(async () => { lvl('prayer', 80); Oracao._.tick(); player.stats.skills.prayer.level = 80; Oracao.fe().v = 200; if (Oracao.on() !== 8) Oracao.set(8); const mk = (dx) => { const e = spawnTest(dx); return e; }; function spawnTest(dx) { const e = { id: 'tst' + dx, type: 'enemy', dbKey: 'cow_base', x: player.x + dx, y: player.y, w: 40, h: 30, active: true, hp: 500, maxHp: 500, spawnX: player.x, spawnY: player.y }; gameMaps[currentMap].entities.push(e); return e; } const a = mk(50), b = mk(400); Oracao._.sunburst(); await new Promise((r) => setTimeout(r, 700)); const o = [500 - a.hp, 500 - b.hp]; calm(); return o; });
        ok(sun[0] > 0 && sun[1] === 0, 'o clarão fere quem está perto e só quem está perto', sun);

        /* ossos e igreja */
        const bo = await p.evaluate(() => { Oracao._.sleep(); calm(); const s = player.stats.skills.prayer, tot = () => s.xp, x0 = tot(); Oracao.fe().v = 10; useItem(player.inventory.findIndex((i) => i && i.name === 'Bones')); const one = tot() - x0, v = Oracao.fe().v; useItem(player.inventory.findIndex((i) => i && i.name === 'Dragon Bones')); return { one, v, dragon: tot() - x0 - one, v2: Oracao.fe().v, max: Oracao.max(), left: [getInvCount('Bones'), getInvCount('Dragon Bones')] }; });
        ok(bo.v === 14 && bo.v2 === bo.max && bo.dragon > bo.one * 20 && bo.left.join() === '59,1', 'enterrar osso devolve Fé; o de dragão enche e dá mais de 20 vezes o XP', bo);
        const of = await p.evaluate(() => { const s = player.stats.skills.prayer, h = !!Oracao.holy(), x0 = s.xp, x = Oracao.offer('Bones', 10); return { h, per: x / 10, left: getInvCount('Bones'), same: s.xp - x0 === x }; }); ok(of.h && of.per > bo.one * 1.9 && of.per < bo.one * 2.1 && of.left === 49, 'na igreja, ossos dão o dobro', of);
        await p.evaluate(() => { player.x = player.destX = 1830; player.y = player.destY = 1040; calm(); Oracao.fe().v = 20; }); await wait(700);
        const pt = await p.evaluate(() => { const a = gameMaps.lumbridge.entities.find(Oracao.isChurch), c = document.querySelector('canvas#gameCanvas') || canvas, r = c.getBoundingClientRect(), o = getCameraOffset(), lw = c._lw || c.width, lh = c._lh || c.height; return [r.left + (a.x + a.w / 2 + o.x) * r.width / lw, r.top + (a.y + a.h - 60 + o.y) * r.height / lh]; });
        await p.mouse.click(pt[0], pt[1]); ok(await p.waitForFunction(() => !!document.getElementById('or-win') && document.querySelector('#or-win [data-ot=igreja]').classList.contains('on'), null, { timeout: 9000 }).then(() => true, () => false), 'clicar na igreja leva até a porta e abre a janela'); await wait(300); await shot(p, 'igreja');
        await p.click('#or-win [data-or=pray]'); await wait(1500); ok(await p.evaluate(() => Oracao.praying() && Oracao.sync() === 9), 'Rezar ajoelha o personagem'); await shot(p, 'rezando'); await wait(3300); ok(await p.evaluate(() => !Oracao.praying() && Oracao.fe().v === Oracao.max()), 'e a Fé enche');
        ok(await p.evaluate(async () => { Oracao.fe().v = 20; Oracao.kneel(); await new Promise((r) => setTimeout(r, 700)); player.destX += 60; await new Promise((r) => setTimeout(r, 300)); return !Oracao.praying() && Oracao.fe().v < 90; }), 'andar interrompe a reza');
        ok(await p.evaluate(() => { openShop(npcDB.priest_npc); const a = !!document.querySelector('.npc-or'); openShop(npcDB.farmer_npc); return a && !document.querySelector('.npc-or'); }), 'o padre tem o botão de rezar, o fazendeiro não');

        /* grupo: Canto de União */
        await q.evaluate(() => { switchMap('lumbridge', 1808, 1030); lvl('prayer', 55); Oracao._.tick(); }); await p.evaluate(() => { player.x = player.destX = 1758; player.y = player.destY = 1030; }); await q.evaluate(() => saveDataLogic()); await wait(2500);
        await q.evaluate(() => { Oracao.fe().v = 150; Oracao.set(6); Oracao._.fight(); window._k = setInterval(() => Oracao._.fight(), 500); }); await wait(1500); const seen = await p.evaluate(() => (otherPlayers.Clarice || {}).pr); ok(seen === 6, 'o outro jogador vê a oração ligada', seen);
        ok(!(await p.evaluate(() => Oracao._.ally)), 'fora do grupo, o canto não vale'); await p.evaluate(() => { const s = Net.state(); s.party = { id: 'x', members: [{ u: 'Monge' }, { u: 'Clarice' }] }; Oracao._.tick(); window._al = Oracao._.ally; }); ok(await p.evaluate(() => window._al), 'no grupo e perto, vale'); await shot(p, 'uniao'); await q.evaluate(() => clearInterval(window._k));

        /* o servidor não acredita em oração sem nível */
        await q.evaluate(() => { window._pr = Oracao.sync; Oracao.sync = () => 8; }); await wait(1500); ok(await p.evaluate(() => !(otherPlayers.Clarice || {}).pr), 'oração sem nível não chega aos outros'); await q.evaluate(() => { Oracao.sync = window._pr; });

        /* entra de novo */
        await p.evaluate(async () => { Oracao._.sleep(); if (Oracao.on() !== 4) Oracao.set(4); Oracao.fe().v = 77.4; Oracao.fe().k = 80; await saveOnce(true, { wait: true }); }); await wait(1500); await p.evaluate(() => { try { Resume.forget(); } catch (e) { } }); await login(p, 'Monge');
        const re = await p.evaluate(() => [Oracao.on(), Oracao.fe().v, Oracao.fe().mi > Date.now()]); ok(re[0] === 4 && re[1] === 77.4 && re[2], 'entrar de novo volta com a mesma oração, a mesma Fé e a mesma recarga do Milagre', re);
        const old = await p.evaluate(() => { delete player.fe; Oracao._.tick(); const f = Oracao.fe(); return [f.v === Oracao.max(), f.on, f.k, D9()]; function D9() { return player.stats.skills.prayer.level; } }); ok(old[0] && old[1] === 0 && old[2] === old[3], 'conta antiga: Fé cheia e as orações do nível que já tinha', old);

        /* celular */
        await m.evaluate(() => { switchMap('lumbridge', 1760, 1002); calm(); lvl('prayer', 45); Oracao._.tick(); }); await wait(400); await m.tap('#or-orb'); await wait(300); const box = await m.evaluate(() => { const r = document.querySelector('#or-pick').getBoundingClientRect(), b = [...document.querySelectorAll('#or-pick .p')].map((e) => e.getBoundingClientRect()); return { in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, w: Math.min(...b.map((x) => x.width)), fs: parseFloat(getComputedStyle(document.querySelector('#or-pick .t')).fontSize) }; });
        ok(box.in && box.w >= 44 && box.fs >= 14, 'no celular as escolhas cabem na tela, com botão do tamanho do dedo', box); await m.tap('#or-pick .p[data-o="5"]'); await wait(200); ok(await m.evaluate(() => Oracao.on() === 5), 'tocar liga'); await shot(m, 'celular'); await m.tap('#or-pick [data-o=w]'); await wait(400); ok(await m.evaluate(() => !!document.getElementById('or-win')), 'Ver todas abre a janela'); await shot(m, 'celular-janela');
        ok(!errs.length, 'sem erro no navegador', errs.slice(0, 4));
    } catch (e) { console.error(e); failed++; } finally { await browser.close(); srv.kill(); await wait(400); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
