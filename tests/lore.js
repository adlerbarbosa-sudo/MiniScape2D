'use strict';
/* Teste da história em livros (public/lore.js). Uso: node tests/lore.js   (precisa do playwright, como o smoke.js)
   Confere: quem dá, alvo, criatura e item de cada missão existem no mundo e dá para chegar lá; a campanha inteira pode ser jogada em ordem;
   exigência dupla e nível mínimo; nomes antigos corrigidos sem mexer no resto; falas, cenas e Diário; criatura terminada por outro jogador. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function checkData() {
    const out = [], at = {}, all = Quests.QUESTS, ids = new Set();
    const seen = new Set(['lumbridge']), st = ['lumbridge']; while (st.length) { const m = gameMaps[st.pop()]; (m.entities || []).map((o) => o && o.destMap).concat((m.edges || []).map((e) => e.to)).forEach((t) => { if (t && gameMaps[t] && !seen.has(t)) { seen.add(t); st.push(t); } }); }
    seen.forEach((k) => (gameMaps[k].entities || []).forEach((o) => { if (o && o.dbKey) at[o.dbKey] = 1; }));
    all.forEach((q) => {
        if (ids.has(q.id)) out.push('id repetido ' + q.id); ids.add(q.id);
        if (!at[q.giver]) out.push(q.id + ': quem dá não está no mundo: ' + q.giver); if (q.obj.npc && !at[q.obj.npc]) out.push(q.id + ': destino ausente ' + q.obj.npc);
        if (q.obj.mob && !(at[q.obj.mob] && npcDB[q.obj.mob])) out.push(q.id + ': criatura ausente ' + q.obj.mob); if (q.obj.item && !itemDB[q.obj.item]) out.push(q.id + ': item ausente ' + q.obj.item);
        (q.reward.items || []).forEach((i) => { if (!itemDB[i[0]]) out.push(q.id + ': recompensa ausente ' + i[0]); }); [].concat(q.req || []).forEach((r) => { if (!Quests.byId(r)) out.push(q.id + ': exige missão que não existe ' + r); });
    });
    Lore.SCENES.forEach((s) => { if (!Quests.byId(s[0])) out.push('cena sem missão ' + s[0]); }); Lore.TALK.forEach((t) => { if (!Quests.byId(t[1]) || !at[t[0]]) out.push('fala solta ' + t); });
    Lore.BOOKS.forEach((b) => b.chapters.forEach((c) => { if (!Story.quests(c).length) out.push('capítulo vazio ' + c.title); }));
    return out;
}
function playAll() {   // joga todas as missões dos livros na ordem que o jogo libera
    const out = [], qs = [].concat(...Lore.BOOKS.map((b) => [].concat(...b.chapters.map((c) => Story.quests(c))))), sv = saveDataLogic; saveDataLogic = () => Promise.resolve();
    player.quests = {}; const inv = JSON.stringify(player.inventory), lv = (n) => Object.values(player.stats.skills).forEach((s) => { s.level = n; s.xp = Balance.xpFor ? Balance.xpFor(n) : s.xp; });
    const talk = (key) => { try { tryInteract({ type: 'npc', dbKey: key, x: player.x, y: player.y, w: 30, h: 44, active: true, id: 'tst' }); } catch (e) { out.push('conversa ' + key + ': ' + e.message); } };
    lv(1); if (Quests.available(Quests.byId('n3_farinha'))) out.push('nível mínimo ignorado'); lv(99);
    if (Quests.available(Quests.byId('n6_baixo'))) out.push('livro 6 aberto cedo demais');
    player.quests.h6_coroa = { s: 'done' }; if (Quests.available(Quests.byId('n6_baixo'))) out.push('exigência dupla: bastou uma'); player.quests.n3_cronista = { s: 'done' }; if (!Quests.available(Quests.byId('n6_baixo'))) out.push('exigência dupla: não abriu com as duas'); player.quests = {};
    let left = qs.slice(), n = 0;
    while (left.length) {
        const q = left.find((x) => Quests.available(x)); if (!q) { out.push('travou em: ' + left.map((x) => x.id).join(', ')); break; } player.inventory = [];
        talk(q.giver); Quests.accept(q.id); if (!Quests.active(q.id)) { out.push(q.id + ': não aceitou'); break; }
        if (q.obj.type === 'have') addInvItem(q.obj.item, q.obj.qty); if (q.obj.type === 'kill') for (let i = 0; i < q.obj.qty; i++) Quests.onKill(q.obj.mob);
        talk(q.obj.npc || q.giver); Quests.turnIn(q.id); if (!Quests.done(q.id)) { out.push(q.id + ': não entregou'); break; } n++; left = left.filter((x) => x !== q);
    }
    player.inventory = JSON.parse(inv); saveDataLogic = sv; return { out, n, total: qs.length };
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-lore-')), port = 4300 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[lore\]/.test(m.text())) errs.push(m.text()); });
        const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!gameMaps.cripta_abissal && !!gameMaps.castelo_porao && !!gameMaps.colinas_ventosas && !window._worldHold; } catch (e) { return false; } }, null, { timeout: 90000 });
        await page.waitForTimeout(2500);
        const bad = await page.evaluate(checkData); bad.forEach((x) => console.log('         ' + x)); ok(!bad.length, 'todas as missões têm quem dá, alvo e prêmio num mapa alcançável');

        // nomes: nada antigo sobra, o texto do admin fica e rodar de novo não muda nada
        const nm = await page.evaluate(() => {
            const out = [], t = JSON.stringify(gameMaps) + JSON.stringify(npcDB); ['Porto dos Mares', 'Conselheiro Otávio', 'Rainha Helena', 'Cetro de Sahrkal'].forEach((x) => { if (t.includes(x)) out.push('sobrou ' + x); }); if (Lore.fix(gameMaps, npcDB)) out.push('segunda passada mudou algo');
            const w = { a: { name: 'Estaleiro de Porto dos Mares', edges: [{ label: 'Porto dos Mares' }], entities: [{ name: 'Conselheiro Otávio' }, { name: 'Rainha Helena', info: 'texto do admin' }, { name: 'Burgomestre Otávio' }] } }, d = { npc_tiburcio: { dialog: 'fala do admin' } }; Lore.fix(w, d);
            if (JSON.stringify([w.a.name, w.a.edges[0].label, w.a.entities, d]) !== JSON.stringify(['Estaleiro de Porto de Marés', 'Porto de Marés', [{ name: 'Conselheiro Celso' }, { name: 'Rainha Beatriz', info: 'texto do admin' }, { name: 'Burgomestre Otávio' }], { npc_tiburcio: { dialog: 'fala do admin' } }])) out.push('troca errada: ' + JSON.stringify(w)); return out;
        }); nm.forEach((x) => console.log('         ' + x)); ok(!nm.length, 'nomes antigos corrigidos sem tocar no que o admin escreveu');

        const p = await page.evaluate(playAll); p.out.forEach((x) => console.log('         ' + x)); ok(!p.out.length && p.n === p.total, 'campanha jogada do começo ao fim (' + p.n + ' de ' + p.total + ')');

        const tk = await page.evaluate(() => { tryInteract({ type: 'npc', dbKey: 'npc_rei', x: player.x, y: player.y, w: 30, h: 52, active: true, id: 'tst' }); openShop(npcDB.npc_rei); const a = document.getElementById('npc-dialog').innerText; const q = player.quests; player.quests = {}; openShop(npcDB.npc_rei); const b = document.getElementById('npc-dialog').innerText; player.quests = q; return [a, b, npcDB.npc_rei.dialog]; });
        ok(/três dias/.test(tk[0]) && tk[1].includes(tk[2]), 'fala do Rei muda depois da história e volta ao normal para quem não fez');
        const cp = await page.evaluate(() => { const o = [].concat(...Object.values(gameMaps).map((m) => m.entities || [])).filter((e) => e && e.info), a = o.find((e) => /Aldric, o Rei/.test(e.name)), k = o.find((e) => /^Crânio/.test(e.name)); return a && k ? [Lore.caption(a, a.info), Lore.caption(k, k.info)] : []; });
        ok(/Nós lembramos/.test(cp[0]) && /se fecharam/.test(cp[1]), 'quadro de Aldric e crânio de Kharzul mudam de legenda');

        // outro jogador termina a criatura que você feriu: conta uma vez
        const co = await page.evaluate(async () => {
            const sv = saveDataLogic; saveDataLogic = () => Promise.resolve(); player.quests = { n5_ossos: { s: 'active', p: 0 } }; const t = { id: 'tst9', type: 'enemy', dbKey: 'ember_skeleton', x: player.x, y: player.y, w: 30, h: 44, hp: 9e6, maxHp: 9e6, active: true };
            applyDamage(t, 1, 'combat', 1); const a = Quests.byId('n5_ossos'); await new Promise((r) => setTimeout(r, 700)); const p0 = Quests.progress(a); t.active = false; await new Promise((r) => setTimeout(r, 1300)); const p1 = Quests.progress(a); pendingCombatLogs.length = 0; saveDataLogic = sv; return [p0, p1];
        }); ok(co[0] === 0 && co[1] === 1, 'criatura terminada por outro jogador conta uma vez (' + co + ')');

        // Diário e cena
        await page.evaluate(() => { const l = document.getElementById('lore-scene'); if (l) l.classList.remove('on'); player.quests = { n3_farinha: { s: 'done' }, n3_pedagio: { s: 'active', p: 3 } }; Hub.open('story'); }); await page.waitForTimeout(400);
        const hb = await page.evaluate(() => { const b = [...document.querySelectorAll('.hub-book')]; return [b.length, b.map((x) => x.textContent).join('|')]; }); ok(hb[0] === 6 && /1 de 13/.test(hb[1]), 'Diário mostra os seis livros'); await shot('diario');
        await page.evaluate(() => document.querySelectorAll('.hub-book')[2].scrollIntoView()); await shot('diario-livro3');
        await page.evaluate(() => { try { Hub.close(); } catch (e) { } }); await page.keyboard.press('Escape');
        await page.reload(); await page.waitForTimeout(1500); if (await page.evaluate(() => { try { return !currentUser; } catch (e) { return true; } })) { await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); }); }
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 80; } catch (e) { return false; } }, null, { timeout: 40000 }); await page.waitForTimeout(1500);
        await page.evaluate(() => { player.quests = { n4_aldric: { s: 'active', p: 0 } }; switchMap('cripta_real', 800, 700); Quests.onKill('forgotten_king'); }); await page.waitForTimeout(900);
        const sc = await page.evaluate(() => { const l = document.getElementById('lore-scene'); if (!l) return null; const r = l.getBoundingClientRect(); return { on: l.classList.contains('on'), t: l.textContent, in: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; }); ok(sc && sc.on && sc.in && /qual era o meu nome/.test(sc.t), 'cena da queda de Aldric aparece na tela'); await shot('cena');
        await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(300); await shot('cena-celular');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + (e && e.stack || e)); } finally { await browser.close(); srv.kill(); }
    console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
