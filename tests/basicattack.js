'use strict';
/* Teste do Dardo Arcano, o ataque básico do cajado. Uso: node tests/basicattack.js   (precisa do playwright, como o smoke.js)
   Confere: gasta só mana, dano menor que o das magias com runas e que cresce com a Magia, troca automática sem runas, espera sem mana, Fonte Arcana e a aba Magias.
   SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-basico-')), port = 3700 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage(); p.on('pageerror', (e) => errs.push(e.message));
        const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        await p.goto(url); await p.fill('#auth-user', 'Admin'); await p.fill('#auth-pass', PW); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await p.waitForFunction(() => { try { return !!currentUser && !!player && !!gameMaps.colinas_ventosas; } catch (e) { return false; } }, null, { timeout: 30000 });
        await p.evaluate(() => {
            const m = gameMaps.colinas_ventosas; switchMap('colinas_ventosas', m.width / 2, m.height / 2); m.entities = m.entities.filter((e) => e.type !== 'enemy');
            window.__foe = { id: 'alvo', type: 'enemy', name: 'Goblin', dbKey: 'goblin_base', active: true, hp: 1e7, maxHp: 1e7, x: player.x + 90, y: player.y - 15, w: 30, h: 30, speed: 0, damage: 0, attackCooldown: 1e9, level: 4 }; m.entities.push(window.__foe);
            window.__runes = (n) => { player.inventory = player.inventory.filter((i) => !/ Rune$/.test(i.name)); if (n) { addInvItem('Air Rune', n); addInvItem('Mind Rune', n); } };
            window.__hit = (spell) => { if (spell) player.activeSpell = spell; projectiles.length = 0; player.attackCooldown = 0; const mp = player.stats.mp, r = getInvCount('Air Rune'); tryInteract(window.__foe); const q = projectiles[0]; return { n: projectiles.length, col: q && q.color, dmg: q && q.dmg, mp: mp - player.stats.mp, runes: r - getInvCount('Air Rune') }; };
            player.equipment.weapon = Object.assign({}, itemDB.Staff); player.stats.mp = player.stats.maxMp; window.__runes(5);
        });
        const a = await p.evaluate(() => window.__hit('arcane_bolt')); ok(a.n === 1 && a.mp === 2 && a.runes === 0, 'Dardo Arcano gasta 2 de mana e nenhuma runa', a);
        const b = await p.evaluate(() => window.__hit('wind_strike')); ok(b.n === 1 && b.mp === 0 && b.runes === 1 && b.col !== a.col, 'com runas, a magia escolhida continua igual', b);
        const c = await p.evaluate(() => { window.__runes(0); return window.__hit('wind_strike'); }); ok(c.n === 1 && c.mp === 2 && c.col === a.col, 'sem runas, passa sozinho para o Dardo Arcano', c);
        const l = await p.evaluate(() => { window.__runes(5); const r = window.__hit('fire_strike'); player.activeSpell = 'arcane_bolt'; return r; }); ok(l.n === 1 && l.col === a.col, 'sem nível para a magia escolhida, também', l);
        const g = await p.evaluate(() => { const s = player.stats.skills.magic, o = s.level, w = player.equipment.weapon, R = (id) => playerRange('magic', w, spellbookDB.find((x) => x.id === id)).base, out = []; for (const L of [1, 30, 60, 99]) { s.level = L; out.push([Math.round(R('arcane_bolt') * 10) / 10, Math.min(...spellbookDB.filter((x) => !x.basic).map((x) => Math.round(R(x.id) * 10) / 10))]); } s.level = o; return out; });
        ok(g.every(([x, y], i) => x < y * 0.8 && (!i || x > g[i - 1][0])), 'dano cresce com a Magia e fica abaixo de toda magia com runas', g);

        /* sem mana: não perde o alvo e volta a atirar */
        const z = await p.evaluate(async () => { rangedTarget = null; projectiles.length = 0; for (let v = -1, t = performance.now(), q = t; q - t < 1200;) { await new Promise((r) => setTimeout(r, 100)); q = performance.now(); if (window.__foe.hp !== v) { v = window.__foe.hp; t = q; } }   // a vida do alvo ainda acertava com o servidor os golpes de antes
            projectiles.length = 0; player.activeSpell = 'arcane_bolt'; player.stats.mp = 0; player.attackCooldown = 0; const h0 = window.__foe.hp; beginAttack(window.__foe); await new Promise((r) => setTimeout(r, 250)); const early = { n: projectiles.length, on: rangedTarget === window.__foe, hp: window.__foe.hp === h0 }; let lo = 0; const t0 = performance.now(); while (performance.now() - t0 < 8000 && window.__foe.hp === h0) { lo = Math.min(lo, player.stats.mp); await new Promise((r) => setTimeout(r, 50)); } return { early, hit: window.__foe.hp < h0, on: rangedTarget === window.__foe, lo }; });
        ok(z.early.n === 0 && z.early.on && z.early.hp && z.hit && z.on && z.lo === 0, 'sem mana espera, mantém o alvo e volta a atirar sozinho', z);
        await p.evaluate(() => { player.stats.mp = player.stats.maxMp; }); await p.waitForFunction(() => projectiles.length > 0, null, { timeout: 5000, polling: 20 }); await wait(120); await shot('dardo');

        /* Fonte Arcana */
        const F = await p.evaluate(() => {
            rangedTarget = null; SkillTree.ensure(); player.stats.skills.magic.level = 99; SkillNodes.clean = (t) => ({ tree: t, forged: 0, trimmed: 0 }); const T = player.skillTree.pts.mage; SkillNodes.ORDER.mage.forEach((id) => { T[id] = SkillNodes.NODES[id].max; }); player.skillTree.tg = { m_fonte_cap: true }; SkillTree.recompute(); window.__runes(0);
            player.stats.mp = player.stats.maxMp; const basic = window.__hit('arcane_bolt'), rune = window.__hit('wind_strike'); player.stats.mp = 3; const low = window.__hit('wind_strike'); player.stats.mp = 0; const none = window.__hit('wind_strike'); return { cap: SkillTree.api.capOn('m_fonte_cap'), basic, rune, low, none };
        }); ok(F.cap && F.basic.mp === 2 && F.rune.col !== a.col && F.rune.mp > 2 && F.low.mp === 2 && F.low.col === a.col && F.none.n === 0 && F.none.mp === 0, 'Fonte Arcana: não cobra duas vezes e cai no Dardo com pouca mana', F);

        const ui = await p.evaluate(() => { player.activeSpell = 'arcane_bolt'; openTab('mag'); updateUI(); return new Promise((r) => setTimeout(() => { const c = document.querySelector('[data-spell="arcane_bolt"]'); r({ t: c && c.textContent, img: !!(c && c.querySelector('img')), on: c && c.classList.contains('spell-active'), first: c === document.querySelector('[data-spell]') }); }, 400)); });
        ok(ui.t && /ataque básico/.test(ui.t) && /2 de mana, sem runas/.test(ui.t) && ui.img && ui.on && ui.first, 'aba Magias mostra o ataque básico', ui); await shot('aba-magias');
        ok(!errs.length, 'sem erros na página', errs.slice(0, 4));
    } catch (e) { ok(false, 'exceção: ' + (e.stack || e)); }
    await browser.close(); srv.kill(); await new Promise((r) => { if (srv.exitCode !== null || srv.signalCode) r(); else srv.once('exit', r); }); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
