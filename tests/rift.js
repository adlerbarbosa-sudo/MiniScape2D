'use strict';
/* Teste da Fenda Instável. Uso: node tests/rift.js   (precisa do playwright, como o smoke.js). `node tests/rift.js contas` roda só as contas, sem navegador.
   Confere: todo nível tem chão ligado do começo ao fim, um guardião diferente a cada 10 até o 200, criaturas que só crescem, prêmio e ponto de partida;
   e no jogo: ligar pelo painel e clicar no mapa, mudar de lugar, outro jogador ver, as camadas e guardiões desenharem sem erro, vencer, sair, cair, e nenhuma criatura da Fenda sobrar no mundo.
   SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const R = require('../public/riftdata.js');

function contas() {
    let bad = 0; for (let f = 1; f <= 300; f++) for (const seed of [f * 7, f * 991]) { const P = R.plan(f, seed), at = (p) => Math.floor(p.y / P.G) * P.cols + Math.floor(p.x / P.G); if (!P.mask[at(P.spawn)] || !P.mask[at(P.exit)] || P.dist[at(P.exit)] < 6 || P.dist[at(P.spawn)] < 0 || (!R.isBoss(f) && P.spots.length < 12)) bad++; }
    ok(bad === 0, 'todo nível tem chão ligado do começo à saída', bad);
    const B = []; for (let f = 10; f <= 200; f += 10) B.push(R.boss(f).k); ok(new Set(B).size === 20 && [9, 11, 15].every((f) => !R.isBoss(f)), 'guardião a cada 10 níveis, 20 diferentes', new Set(B).size);
    const L = new Set(); for (let f = 1; f <= 100; f += 10) L.add(R.layer(f).n); ok(L.size === 10, 'um tipo de mapa a cada 10 níveis', L.size);
    let up = true; for (let f = 2; f <= 400; f++) for (const t of ['comum', 'elite', 'chefe']) { const a = R.mob(f - 1, t), b = R.mob(f, t); if (b.hp < a.hp || b.hit < a.hit) up = false; } const g = [1, 100, 200].map((f) => R.mob(f, 'comum')); ok(up && g[1].hp > g[0].hp * 20 && g[2].hp > g[1].hp * 20, 'criaturas só ficam mais fortes, sem teto', g.map((x) => [x.hp, x.dmax]));
    ok(R.startMax(0, 1) === 1 && R.startMax(9, 1) === 1 && R.startMax(10, 1) === 11 && R.startMax(0, 99) === 51 && R.startMax(5000, 99) <= R.MAX, 'ponto de partida só abre depois do guardião');
    ok(R.guardians(1, 9) === 0 && R.guardians(1, 10) === 1 && R.guardians(11, 20) === 2 && R.score(1, 0) === 0 && R.score(11, 10) > R.score(1, 10) && R.reward(51, 5).coins > R.reward(1, 5).coins, 'pontos e prêmio crescem com o nível');
}

(async () => {
    contas(); if (process.argv[2] === 'contas') { console.log(failed ? 'FALHOU: ' + failed : 'TUDO CERTO'); process.exit(failed ? 1 : 0); }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-fenda-')), port = 3300 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const enter = async (user, reg) => {
            const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /fenda|draw/i.test(m.text())) errs.push(m.text()); });
            await p.goto(url); if (reg) await p.evaluate(async ([u, w]) => { await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: w }) }); }, [user, PW]);
            await p.fill('#auth-user', user); await p.fill('#auth-pass', PW); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
            await p.waitForFunction(() => { try { return !!currentUser && !!player && !!gameMaps.colinas_ventosas; } catch (e) { return false; } }, null, { timeout: 30000 }); return p;
        };
        const p = await enter('Admin'), shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        const gates = (q) => q.evaluate(() => { Fendas.where(); const l = []; for (const k in gameMaps) for (const e of gameMaps[k].entities || []) if (e && e.type === 'rift_gate') l.push([k, e.x, e.y, e.active !== false]); return l; });

        /* painel Dev > Eventos: ligar põe a fenda no mouse */
        await p.evaluate(() => { document.querySelectorAll('button').forEach((b) => { if (/^\s*DEV\s*$/i.test(b.textContent)) b.click(); }); [...document.querySelectorAll('button')].filter((b) => /^\s*Eventos\s*$/.test(b.textContent)).forEach((b) => b.click()); }); await p.waitForSelector('[data-rift=put]', { timeout: 8000 });
        await p.click('[data-rift=put]'); await p.mouse.move(700, 470); await wait(300); await shot('no_mouse');
        const a = await p.evaluate(() => [isDevBuildMode, selectedDevEntity, EventToggles.fenda]); ok(a[0] && a[1] === 'rift_gate' && a[2] !== true, 'o botão põe a fenda no mouse, ainda desligada', a);
        await p.keyboard.press('Escape'); await wait(500); const c = await p.evaluate(() => [isDevBuildMode, EventToggles.fenda]); ok(!c[0] && c[1] !== true, 'Esc cancela sem ligar', c);
        const place = async (spots) => { const b = await p.evaluate(() => JSON.stringify(EventToggles.fendaEm || 0)); await p.click('[data-rift=put]'); for (const [x, y] of spots) { await p.mouse.move(x, y); await wait(120); await p.mouse.click(x, y); await wait(700); if (await p.evaluate(() => JSON.stringify(EventToggles.fendaEm || 0)) !== b) break; } };
        await place([[700, 470], [560, 560], [500, 300]]); const g1 = await gates(p); ok(g1.length === 1 && g1[0][0] === 'lumbridge' && g1[0][3] && !(await p.evaluate(() => isDevBuildMode)), 'o clique liga e deixa a fenda ali', g1); await shot('na_vila');

        const q = await enter('Viajante', true); await q.waitForFunction(() => window.EventToggles && EventToggles.fendaEm, null, { timeout: 15000 }).catch(() => { }); ok(JSON.stringify(await gates(q)) === JSON.stringify(g1), 'outro jogador vê no mesmo lugar');
        const den = await q.evaluate(async () => { const r = await api('/admin/events', { k: 'fenda', on: true, at: { m: 'lumbridge', x: 5, y: 5 } }).catch(() => null); return !!(r && r.ok); }); ok(!den, 'só o administrador muda a fenda');
        await p.evaluate(() => switchMap('colinas_ventosas', 600, 600)); await wait(800); await place([[500, 420], [620, 300], [350, 550], [750, 600]]); const g2 = await gates(p); ok(g2.length === 1 && g2[0][0] === 'colinas_ventosas', 'muda de lugar, até para outro mapa, e sai do antigo', g2);
        await q.waitForFunction(() => { Fendas.where(); return (gameMaps.colinas_ventosas.entities || []).some((e) => e.type === 'rift_gate'); }, null, { timeout: 15000 }).catch(() => { }); ok(JSON.stringify(await gates(q)) === JSON.stringify(g2), 'o outro jogador vê a mudança sem recarregar'); await q.close();
        ok(await p.evaluate(async () => { const r = await api('/admin/events', { k: 'fenda', on: true, at: { m: 'nao_existe', x: 5, y: 5 } }); return !r.ok; }), 'lugar inválido é recusado');

        /* lá dentro: camadas, guardiões, desenho */
        await p.evaluate(async () => { player.stats.maxHp = 1e7; window.__god = setInterval(() => { player.stats.hp = player.stats.maxHp; }, 30); await Fendas._begin(1); }); ok(await p.evaluate(() => currentMap === 'fenda' && Fendas.active()), 'entra na fenda');
        const seen = []; for (const f of [1, 16, 27, 38, 49, 60, 61, 72, 83, 94, 100, 137, 200]) {
            seen.push(await p.evaluate(async (n) => { Fendas._enter(n); await new Promise((r) => setTimeout(r, 450)); const E = gameMaps.fenda.entities.filter((e) => e.type === 'enemy'); return [n, E.length, E.every((e) => /^rf_/.test(e.dbKey) && npcDB[e.dbKey].level === n && !npcDB[e.dbKey].lootStr), E.filter((e) => e.boss).length]; }, f)); await shot('nivel_' + f);
        } ok(seen.every((s) => s[1] > 0 && s[2] && s[3] === (s[0] % 10 ? 0 : 1)), 'criaturas próprias da fenda em cada nível', seen.map((s) => s[1]));
        const base = await p.evaluate(() => { const k = Object.keys(npcDB).find((x) => /^rf_goblin_base_/.test(x)); return [npcDB.goblin_base.level, npcDB.goblin_base.hp, k ? npcDB[k].hp : null]; }); ok(base[0] < 20 && base[1] < 500, 'o goblin do mundo não muda', base);
        const cost = await p.evaluate(() => { let t = 0; for (let i = 0; i < 40; i++) { const a = performance.now(); draw(); t += performance.now() - a; } return t / 40; }); ok(cost < 8, 'desenho leve (ms por quadro)', +cost.toFixed(2));

        /* golpe no chão avisa antes de ferir */
        const hz = await p.evaluate(async () => { clearInterval(window.__god); player.regenTimer = 600; Fendas._enter(9); const R = Fendas._state().run; gameMaps.fenda.entities.forEach((e) => { if (e.type === 'enemy') { e.x = 60; e.y = 60; e.aggroTarget = null; } }); player.stats.hp = player.stats.maxHp; R.haz.push({ x: player.x, y: player.y, r: 80, r0: 0, dur: 0, tk: 0, t0: R.clock, delay: 700, f: 0.2 }); await new Promise((r) => setTimeout(r, 450)); const a = player.stats.maxHp - player.stats.hp; await new Promise((r) => setTimeout(r, 700)); return [a, player.stats.maxHp - player.stats.hp]; }); ok(hz[0] === 0 && hz[1] > 0, 'golpe no chão avisa antes de ferir', hz);

        /* vencer, descer, salvar, sair */
        const win = await p.evaluate(async () => { window.__god = setInterval(() => { player.stats.hp = player.stats.maxHp; }, 30); const W = (ms) => new Promise((r) => setTimeout(r, ms)), N = () => gameMaps.fenda.entities.find((e) => e.type === 'rift_next'); Fendas._enter(10); await W(300); for (let i = 0; i < 20 && !N(); i++) { gameMaps.fenda.entities.forEach((e) => { if (e.type === 'enemy') { e.hp = 0; e.active = false; } }); await W(150); } if (!N()) return null; Fendas.interact(N()); await W(200); return Fendas._state().run.floor; }); ok(win === 11, 'vencer o guardião abre a fissura para o 11', win);
        await p.evaluate(async () => { try { await saveDataNow(true); } catch (e) { } }); await wait(800);
        const out = await p.evaluate(async () => { Fendas._state().run.cleared = 1; document.querySelector('#rift-hud button').click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Sair' && b.offsetParent && !b.closest('#rift-hud')).pop().click(); await new Promise((r) => setTimeout(r, 1500)); return [currentMap, Fendas.active(), !!gameMaps.fenda, Object.keys(npcDB).filter((k) => /^rf_/.test(k)).length, /Resultado/.test(document.getElementById('rift-ui').textContent)]; });
        ok(out[0] === 'colinas_ventosas' && !out[1] && !out[2] && out[3] === 0 && out[4], 'sair volta para a porta e apaga tudo da fenda', out);
        const fell = await p.evaluate(async () => { clearInterval(window.__god); await Fendas._begin(1); Fendas._enter(5); player.stats.maxHp = 100; player.stats.hp = 1; const e = gameMaps.fenda.entities.find((o) => o.type === 'enemy'); player.x = e.x; player.y = e.y + e.h + 4; for (let i = 0; i < 60 && Fendas.active(); i++) await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => setTimeout(r, 400)); return [Fendas.active(), currentMap, player.stats.hp > 0]; }); ok(!fell[0] && fell[1] === 'colinas_ventosas' && fell[2], 'quem cai volta para a porta da fenda', fell);
        await wait(1500); const db = fs.readFileSync(path.join(dir, 'database.json'), 'utf8'); ok(!/"rf_/.test(db) && /"fendaEm"/.test(db), 'nada da fenda vai para o mundo salvo, só o lugar dela');
        ok(await p.evaluate(async () => (await api('/engage', { a: 'rstart', from: 101 })).ok !== true && (await api('/engage', { a: 'rstart', from: 7 })).ok !== true), 'não dá para começar fundo demais');
        await p.evaluate(async () => { await api('/admin/events', { k: 'fenda', on: false }); }); await wait(3500); ok((await gates(p)).every((g) => !g[3]), 'desligar fecha a fenda'); ok(errs.length === 0, 'sem erros na página', errs.slice(0, 4));
    } catch (e) { console.error(e); failed++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? 'FALHOU: ' + failed : 'TUDO CERTO'); process.exit(failed ? 1 : 0);
})();
