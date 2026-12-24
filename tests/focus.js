'use strict';
/* Teste do alvo marcado: o Ctrl continua no primeiro inimigo atacado até clicar em outro. Uso: node tests/focus.js   (precisa do playwright, como o smoke.js)
   SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-foco-')), port = 3800 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage(); p.on('pageerror', (e) => errs.push(e.message));
        await p.goto(url); await p.fill('#auth-user', 'Admin'); await p.fill('#auth-pass', PW); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await p.waitForFunction(() => { try { return !!currentUser && !!player && !!gameMaps.colinas_ventosas; } catch (e) { return false; } }, null, { timeout: 30000 });
        await p.evaluate(() => {
            const m = gameMaps.colinas_ventosas; m.entities = []; switchMap('colinas_ventosas', m.width / 2, m.height / 2); window.__m = m;
            window.__mob = (id, dx, dy) => { const o = { id, type: 'enemy', name: 'Goblin', dbKey: 'goblin_base', active: true, hp: 1e6, maxHp: 1e6, x: player.x + dx - 15, y: player.y + dy - 15, w: 30, h: 30, speed: 0, damage: 0, attackCooldown: 1e9, level: 4 }; m.entities.push(o); return o; };
            window.__hits = []; const od = window.applyDamage; window.applyDamage = function (t) { window.__hits.push(t.id); const r = od.apply(this, arguments); pendingCombatLogs.length = 0; return r; };   // sem avisar o servidor: ele corrigiria a vida e mataria o bicho no meio do teste
            window.__reset = (tool) => { m.entities = []; focusTarget = null; rangedTarget = null; player.pendingAutoAction = null; player.isPerformingAction = false; projectiles.length = 0; player.x = player.destX = m.width / 2; player.y = player.destY = m.height / 2; player.attackCooldown = 0; player.stats.hp = player.stats.maxHp; player.stats.mp = player.stats.maxMp; player.equipment.weapon = tool ? Object.assign({}, itemDB[tool]) : null; player.activeSpell = 'arcane_bolt'; window.__hits.length = 0; };
        });
        const ctrl = async (n) => { for (let i = 0; i < n; i++) { await p.evaluate(() => { player.attackCooldown = 0; }); await p.keyboard.press('Control'); await wait(60); } };
        const st = () => p.evaluate(() => ({ foco: focusTarget && focusTarget.id, golpes: [...new Set(window.__hits)] }));
        const click = async (id) => { const c = await p.evaluate((id) => { const o = window.__m.entities.find((e) => e.id === id), r = canvas.getBoundingClientRect(); for (let y = r.top + 4; y < r.bottom; y += 6) for (let x = r.left + 4; x < r.right; x += 6) { const q = getCoords({ clientX: x, clientY: y, pageX: x, pageY: y }); if (Math.abs(q.x - o.x - 15) < 7 && Math.abs(q.y - o.y - 15) < 7 && document.elementFromPoint(x, y) === canvas) return [x, y]; } return null; }, id); if (!c) throw new Error('sem ponto de clique para ' + id); await p.mouse.click(c[0], c[1]); await wait(80); };

        for (const [tool, name, far, near] of [[null, 'corpo a corpo', 40, 24], ['Staff', 'cajado', 130, 50]]) {
            console.log(name);
            await p.evaluate(([t, d]) => { window.__reset(t); window.__mob('A', d, 0); }, [tool, far]);
            await ctrl(2); await p.evaluate((d) => window.__mob('B', -d, 0), near); await ctrl(4); await wait(700);
            let s = await st(); ok(s.foco === 'A' && s.golpes.join() === 'A', 'outro chega mais perto e o golpe continua no primeiro', s);
            if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, (tool || 'melee') + '.png') }); }
            await p.keyboard.down('ArrowUp'); await wait(100); await p.keyboard.up('ArrowUp'); s = await st(); ok(s.foco === 'A', 'andar não desmarca', s);
            await p.evaluate(() => { window.__hits.length = 0; projectiles.length = 0; }); await click('B'); await ctrl(3); await wait(700);
            s = await st(); ok(s.foco === 'B' && s.golpes.join() === 'B', 'clicar em outro troca o alvo', s);
            await p.evaluate(() => { const b = focusTarget; b.hp = 0; b.active = false; }); await wait(100); s = await st(); ok(s.foco === null, 'alvo morto desmarca', s);
            await p.evaluate(() => { const b = window.__m.entities.find((e) => e.id === 'B'); b.active = true; b.hp = 1e6; }); await wait(60); s = await st(); ok(s.foco === null, 'e não volta marcado quando renasce', s);
        }
        console.log('perseguir');
        await p.evaluate(() => { window.__reset(null); window.__mob('A', 40, 0); }); await ctrl(1);
        await p.evaluate(() => { const a = focusTarget; a.x += 120; window.__mob('B', -24, 0); window.__hits.length = 0; }); await ctrl(1); await p.waitForFunction(() => window.__hits.length > 0, null, { timeout: 8000 }).catch(() => { });
        let s = await st(); ok(s.foco === 'A' && s.golpes.join() === 'A', 'alvo que se afastou: vai atrás dele em vez de bater no vizinho', s);
        s = await p.evaluate(() => { const a = focusTarget, c = Object.assign({}, a); window.__m.entities = window.__m.entities.map((o) => (o === a ? c : o)); return { mesmo: liveFocus() === c }; }); ok(s.mesmo, 'mapa recarregado: continua no mesmo bicho', s);
        s = await p.evaluate(() => { const t = SkillTree.api.pickTarget(300, true); return { hab: t && t.id }; }); ok(s.hab === 'A', 'habilidades também seguem o marcado', s);
        s = await p.evaluate(() => { focusTarget.x += 900; return { foco: liveFocus() }; }); ok(s.foco === null, 'longe demais: solta', s);
        ok(!errs.length, 'sem erros na página', errs.slice(0, 4));
    } catch (e) { ok(false, 'exceção: ' + (e.stack || e)); }
    await browser.close(); srv.kill(); await new Promise((r) => { if (srv.exitCode !== null || srv.signalCode) r(); else srv.once('exit', r); }); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
