'use strict';
/* Teste das ninfas (public/ninfas.js). Uso: node tests/ninfas.js   (precisa do playwright, como o smoke.js).
   Confere: altares só em floresta, longe de casa, morador, estrada e água, e alcançáveis a pé; um deles sempre na Floresta Sombria; mudam de lugar a cada período; dois jogadores veem o mesmo;
   clique e Espaço abrem a conversa; a oferenda sai da mochila e a bênção vale, troca, renova, volta ao recarregar e acaba; o altar não entra no mundo salvo.   SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-ninfas-')), port = 3700 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const login = async (p, user) => {
            await p.evaluate(() => { try { Resume.forget(); } catch (e) { } }); await p.goto(url); await p.fill('#auth-user', user); await p.fill('#auth-pass', PW); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
            await p.waitForFunction(() => { try { return !!currentUser && !!player && !!gameMaps.floresta_cogumelos && !!gameMaps.clareira_fadas && !!window.Ninfas; } catch (e) { return false; } }, null, { timeout: 40000 });
        };
        const enter = async (user, reg) => {
            const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /draw|ninfa|Silenced/i.test(m.text())) errs.push(m.text()); });
            await p.goto(url); if (reg) await p.evaluate(async ([u, w]) => { await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: w }) }); }, [user, PW]);
            await login(p, user); return p;
        };
        const shot = async (q, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await q.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        const p = await enter('Admin'); await wait(2500);

        /* sorteio */
        const L = await p.evaluate(() => {
            const bad = [], seen = {}, maps = new Set(); let none = 0, n = 0, slowest = 0; const s0 = Ninfas.slotAt();
            for (let s = s0; s < s0 + 16; s++) {
                const w = Ninfas.where(s), ks = Object.keys(w); if (!ks.includes('floresta')) bad.push('sem Floresta Sombria ' + s); if (ks.length !== 6 || new Set(Object.values(w)).size !== 6) bad.push('não são 6 ' + s);
                for (const k of ks) {
                    maps.add(k); n++; const m = gameMaps[k], t0 = performance.now(), q = Ninfas.spot(k, m, s); slowest = Math.max(slowest, performance.now() - t0); if (!q) { none++; bad.push('sem lugar ' + k + s); continue; }
                    (seen[k] = seen[k] || new Set()).add(q.x + ',' + q.y); if (JSON.stringify(q) !== JSON.stringify(Ninfas.spot(k, m, s))) bad.push('muda sozinho');
                    const cx = q.x + 56, by = q.y + 132, box = { x: q.x, y: by - 28, w: 112, h: 28 };
                    for (const o of m.entities) { const d = Math.hypot(o.x + (o.w || 30) / 2 - cx, o.y + (o.h || 30) / 2 - by); if ((o.type === 'house' || o.type === 'bank') && d < 200) bad.push('perto de casa ' + k); if (o.type === 'npc' && d < 160) bad.push('perto de morador ' + k); if (o.type === 'paint' && o.color === '#5c4033' && box.x < o.x + o.w && box.x + box.w > o.x && box.y < o.y + o.h && box.y + box.h > o.y) bad.push('na estrada ' + k); }
                    if (Art.isWater(m, cx, by) || Art.isWater(m, q.x, by - 20) || Art.isWater(m, q.x + 112, by - 20)) bad.push('na água ' + k);
                }
            }
            return { bad: [...new Set(bad)], none, n, maps: [...maps], places: Object.values(seen).map((s) => s.size), slowest: Math.round(slowest) };
        });
        ok(!L.bad.length && !L.none, 'em 16 períodos, todo altar tem lugar bom', L); ok(L.maps.every((k) => !/lumbridge|vila|porto|cidad|aldeia|invernia|corvalia|pedralta|oasis|sol_poente|casa|castelo/.test(k)) && L.maps.length >= 8, 'só florestas, nunca cidades');
        ok(L.places.every((n) => n > 1), 'o lugar muda de um período para o outro');

        /* no mapa */
        const goTo = (q, k) => q.evaluate((id) => { switchMap(id, 1000, 700); Ninfas._tick(); const a = Ninfas.altar(); return a && [a.v, a.x, a.y]; }, k);
        const a1 = await goTo(p, 'floresta'); ok(!!a1, 'há um altar na Floresta Sombria', a1); const q = await enter('Viajante', true); await wait(2000); const a2 = await goTo(q, 'floresta'); ok(JSON.stringify(a1) === JSON.stringify(a2), 'outro jogador vê o mesmo altar', a2);
        ok(await q.evaluate(() => { switchMap('lumbridge', 700, 700); Ninfas._tick(); return !Ninfas.altar() && !gameMaps.lumbridge.entities.some((o) => o.nf) && !gameMaps.floresta.entities.some((o) => o.nf); }), 'na cidade não há altar, e o da floresta sai do mapa'); await goTo(q, 'floresta');
        ok(await q.evaluate(() => { const a = Ninfas.altar(), s = gameMaps.floresta.spawn || { x: 1000, y: 1300 }; const g = pfFind(gameMaps.floresta.entities, 2000, 1400, a.x + 56, a.y + 160, s.x, s.y); return !!g && g.length > 0; }), 'dá para chegar a pé');

        /* clique, conversa e oferenda */
        // sem monstros na tela deste jogador (só na memória dele): um lobo ao lado faria o Espaço atacar em vez de conversar, ou mataria o personagem
        const near = (dx, dy) => q.evaluate(([x, y]) => { const a = Ninfas.altar(); gameMaps.floresta.entities = gameMaps.floresta.entities.filter((o) => o.type !== 'enemy'); player.x = player.destX = a.x + 56 + x; player.y = player.destY = a.y + 132 + y; }, [dx, dy]);
        await near(150, 60); await wait(900); await shot(q, 'altar');
        const pt = await q.evaluate(() => { const a = Ninfas.altar(), c = document.querySelector('canvas#gameCanvas') || canvas, r = c.getBoundingClientRect(), o = getCameraOffset(), lw = c._lw || c.width, lh = c._lh || c.height; return [r.left + (a.x + 56 + o.x) * r.width / lw, r.top + (a.y + 105 + o.y) * r.height / lh]; });
        await q.mouse.click(pt[0], pt[1]); ok(await q.waitForFunction(() => Ninfas.isOpen(), null, { timeout: 8000 }).then(() => true, () => false), 'clicar no altar leva até ele e abre a conversa'); await wait(500); await shot(q, 'conversa_sem_oferenda');
        ok(await q.evaluate(() => document.querySelector('#nf-win .go').disabled), 'sem a oferenda o botão não funciona'); await q.keyboard.press('Escape'); ok(!(await q.evaluate(() => Ninfas.isOpen())), 'Esc fecha');
        await near(0, 24); await wait(300); await q.evaluate(() => { const a = Ninfas.altar(), n = Ninfas.NYMPHS[a.v]; player.inventory = []; addInvItem(n.ask[0], n.ask[1] + 3); updateUI(); }); await q.keyboard.press('Space'); await wait(500); ok(await q.evaluate(() => Ninfas.isOpen()), 'Espaço também abre'); await wait(400); await shot(q, 'conversa');
        await q.click('#nf-win .go'); await wait(500); await shot(q, 'bencao'); const g = await q.evaluate(() => { const v = Ninfas.altar().v, n = Ninfas.NYMPHS[v], b = Ninfas.active(); return { left: getInvCount(n.ask[0]), v: b && b.v === v, min: b && Math.round((b.until - Date.now()) / 60000), chip: !!document.querySelector('#fb-hud [data-k=ninfa] svg'), open: Ninfas.isOpen() }; });
        ok(g.left === 3 && g.v && g.min === 90 && g.chip && !g.open, 'a oferenda sai da mochila e a bênção começa, com aviso na tela', g);

        /* efeitos de cada uma */
        const fx = await q.evaluate(() => { const out = {}, set = (v) => { if (v) player.buffs.ninfa = { v, until: Date.now() + 60000 }; else delete player.buffs.ninfa; Stats.invalidate(); return Object.assign({}, Stats.get()); }, z = set(0); for (let v = 1; v <= 6; v++) { const s = set(v), n = Ninfas.NYMPHS[v]; out[v] = Object.keys(n.st || {}).every((k) => Math.abs(s[k] - z[k] - n.st[k]) < 0.11) && Object.keys(s).every((k) => (n.st && n.st[k]) || s[k] === z[k]); }
            set(2); out.xp = [Ninfas.xpMul('woodcutting'), Ninfas.xpMul('combat')]; set(3); player.stats.hp = 10; for (let i = 0; i < 10; i++) Ninfas._tick(); out.hp = player.stats.hp; set(1); player.stats.mp = 0; for (let i = 0; i < 10; i++) Ninfas._tick(); out.mp = player.stats.mp; return out; });
        ok([1, 2, 3, 4, 5, 6].every((v) => fx[v]) && fx.xp[0] === 1.1 && fx.xp[1] === 1 && fx.hp >= 30 && fx.mp >= 8, 'cada bênção faz só o que promete', fx);

        /* troca, renovação, recarregar e fim */
        const sw = await q.evaluate(() => { const a = Ninfas.altar(), o = a.v % 6 + 1; player.buffs.ninfa = { v: o, until: Date.now() + 1800000 }; const n = Ninfas.NYMPHS[a.v]; addInvItem(n.ask[0], n.ask[1]); Ninfas.open(a); const t = document.querySelector('#nf-win .nt').textContent + document.querySelector('#nf-win .go').textContent; const r = Ninfas.offer(a.v); return [t, r, Ninfas.active().v === a.v, Object.keys(player.buffs).filter((k) => k === 'ninfa').length]; });
        ok(/no lugar da/.test(sw[0]) && /trocar/.test(sw[0]) && sw[1] && sw[2], 'avisa e troca a bênção', sw); ok(await q.evaluate(() => { const v = Ninfas.altar().v; player.inventory = []; return Ninfas.offer(v) === false; }), 'sem o item não dá');
        await q.evaluate(() => saveDataNow(true)); await wait(600); const u0 = await q.evaluate(() => Ninfas.active().until); await login(q, 'Viajante'); await wait(1500); ok(await q.evaluate((u) => { const b = Ninfas.active(); return !!b && b.until === u; }, u0), 'recarregar mantém a bênção e o tempo');
        ok(await q.evaluate(() => { player.buffs.ninfa.until = Date.now() - 1; Stats.invalidate(); return !Ninfas.active() && Ninfas.xpMul('mining') === 1; }), 'acaba no tempo certo');
        ok(await q.evaluate(() => { switchMap('floresta', 1000, 700); Ninfas._tick(); const a = JSON.stringify(Ninfas.altar()); Ninfas._shift(Ninfas.PERIOD); const b = JSON.stringify(Ninfas.altar()), n = gameMaps.floresta.entities.filter((o) => o.nf).length; Ninfas._shift(0); return a !== b && n === 1; }), 'quando o período vira, o altar muda de lugar sem deixar outro para trás');

        /* mundo salvo */
        const live = await p.evaluate(async () => { player.stats.hp = player.stats.maxHp; switchMap('floresta', 1000, 700); Ninfas._tick(); const on = gameMaps.floresta.entities.some((o) => o.nf); worldDirty = true; const saved = await saveDataNow(true); return [on, saved, currentMap]; }); await wait(1500);   // o admin ficou parado na floresta e pode ter morrido: volta para lá
        const d = JSON.parse(fs.readFileSync(path.join(dir, 'database.json'), 'utf8')), left = Object.keys(d.worldData).filter((k) => (d.worldData[k].entities || []).some((e) => e && (e.nf || e.kind === 'ninfa_altar')));
        ok(live[0] && live[1], 'o admin salva o mundo com um altar no mapa', live); ok(!left.length && !!d.worldData.floresta, 'o altar não entra no mundo salvo', left);
        ok(errs.length === 0, 'sem erros na página', errs.slice(0, 4));
    } catch (e) { console.error(e); failed++; } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(failed ? 'FALHOU: ' + failed : 'TUDO CERTO'); process.exit(failed ? 1 : 0);
})();
