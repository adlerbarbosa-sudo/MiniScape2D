'use strict';
/* Revisão dos mapas e acesso ao castelo. Uso: node tests/maps.js   (precisa do playwright, como o smoke.js)
   Um jogador COMUM (não o admin) clica no portão do castelo, na sala do tesouro e em todas as outras passagens e tem de entrar; todo mapa é
   alcançável; a porta do castelo volta quando a cidade é refeita junto com a troca do interior; os retoques (public/mapfix.js) rodam uma vez só. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function doors() {   // roda no navegador do admin, em cópias do mundo
    const out = [], door = (w) => w.vila_real.entities.filter((o) => o.id === 'k_castelo_real_a').length, copy = () => JSON.parse(JSON.stringify({ vila_real: gameMaps.vila_real, castelo_real: gameMaps.castelo_real, castelo_tesouro: gameMaps.castelo_tesouro, castelo_porao: gameMaps.castelo_porao }));
    const lose = (w) => { w.vila_real.entities = w.vila_real.entities.filter((o) => o.id !== 'k_castelo_real_a'); delete w.vila_real.kd; w.castelo_real.entities.find((o) => o.id === 'k_castelo_real_b').destX = 5; };
    const right = (w) => { const h = Castles.castleOf(w.vila_real), e = w.castelo_real.entities.find((o) => o.id === 'k_castelo_real_b'); return door(w) === 1 && Math.abs(e.destX - h.x - 227.5) < 3 && e.destY > h.y + h.h; };
    [1, 2, Castles.VER].forEach((v) => { const w = copy(); lose(w); w.castelo_real.k1 = v; if (v < Castles.VER) { delete w.vila_real.k1; delete w.castelo_tesouro; delete w.castelo_porao; } Castles.apply(w); if (!right(w)) out.push('interior versão ' + v + ', cidade sem porta: a porta não voltou'); if (Castles.apply(w)) out.push('versão ' + v + ': repete'); });
    const w = copy(); w.vila_real.entities = w.vila_real.entities.filter((o) => o.id !== 'k_castelo_real_a'); if (Castles.apply(w) || door(w)) out.push('porta apagada no editor voltou');
    return out;
}
function fixes() {
    const out = [], w = JSON.parse(JSON.stringify(gameMaps)); if (MapFix.pending(w).length) out.push('sobrou mapa sem retoque: ' + MapFix.pending(w)); const s = JSON.stringify(w); if (MapFix.apply(w).length || JSON.stringify(w) !== s) out.push('rodar de novo mudou o mundo');
    const m = gameMaps.costa_ossos; m.entities.forEach((o) => { if (/^(boulder|deadtree)$/.test(o.kind) && Art.isWater(m, o.x + o.w / 2, o.y + o.h * 0.8)) out.push('pedra ou árvore no mar em ' + o.x + ',' + o.y); });
    const p = gameMaps.porto_mares, S = (p.edges || []).find((e) => e.d === 's'), r = p.entities.find((o) => o.id === 'pk_road_som_porto_mares_r'); if (p.c9 >= 3) { for (let y = 1480; y < p.height - 10; y += 10) if (Art.isWater(p, (S.a + S.b) / 2, y)) { out.push('ponte cortada em ' + y); break; } } else if (!r || r.color !== '#7a5a3a') out.push('píer de Porto de Marés'); else for (let y = 1330; y < p.height - 10; y += 10) if (Art.isWater(p, r.x + r.w / 2, y)) { out.push('píer cortado em ' + y); break; }
    const ed = { mina: JSON.parse(JSON.stringify(gameMaps.mina)) }; delete ed.mina.c11; ed.mina.ed = 1; ed.mina.entities.find((o) => o.id === 'pk_road_sol_mina_colinas_r').x = 1500; const e0 = JSON.stringify(ed.mina.entities); MapFix.apply(ed); if (JSON.stringify(ed.mina.entities) !== e0) out.push('mexeu em mapa editado no Dev');
    return out;
}
function portals() {   // jogador comum: clica em cada passagem a partir do chão em volta dela
    const out = [], favor = new Set(['castelo_tesouro>castelo_porao', 'castelo_porao>castelo_tesouro']); let n = 0;
    for (const id of Object.keys(gameMaps)) for (const o of gameMaps[id].entities) {
        if (!o || o.type !== 'portal' || !o.active || id === 'casa' || favor.has(id + '>' + o.destMap)) continue; n++;
        switchMap(id, o.x + o.w / 2, gameMaps[id].inner ? o.y - 60 : o.y + o.h + 90);   /* num interior a saída fica rente à parede: chega-se nela por cima */ setPendingAction(o); for (let i = 0; i < 300 && currentMap === id; i++) { player.stats.hp = player.stats.maxHp; update(); }
        if (currentMap !== o.destMap) out.push(id + ': clicar em "' + o.name + '" não leva a ' + o.destMap);
    }
    const seen = new Set(['lumbridge']), q = ['lumbridge']; while (q.length) { const m = gameMaps[q.pop()]; (m.edges || []).map((e) => e.to).concat(m.entities.filter((o) => o && o.type === 'portal' && o.active).map((o) => o.destMap)).forEach((t) => { if (gameMaps[t] && !seen.has(t)) { seen.add(t); q.push(t); } }); }
    Object.keys(gameMaps).forEach((id) => { if (id !== 'casa' && !gameMaps[id].gb1 && !seen.has(id)) out.push('mapa sem caminho: ' + id); });
    return { n, maps: seen.size, out };
}

function people() {   // clicar em cada morador, banco, fornalha e bigorna chega até ele e aciona (o Rei no trono e a fornalha dentro da ferraria não acionavam)
    const out = [], keep = window.tryInteract; let n = 0, hit = null; window.tryInteract = (o) => { hit = o; };
    for (const id of Object.keys(gameMaps)) for (const o of gameMaps[id].entities) {
        if (!o || !o.active || !['npc', 'bank', 'furnace', 'anvil', 'cauldron', 'enchant_table'].includes(o.type) || id === 'casa' || id === 'castelo_porao') continue; n++; hit = null;
        for (const [dx, dy] of [[0, 70], [0, 150], [110, 40], [-110, 40], [0, -70]]) { if (hit) break; if (currentMap !== id) switchMap(id, 100, 100); player.x = o.x + o.w / 2 + dx; player.y = o.y + o.h + dy; ensurePlayerFree(); setPendingAction(o); for (let i = 0; i < 200 && !hit && currentMap === id; i++) { player.stats.hp = player.stats.maxHp; update(); } }
        if (hit !== o) out.push(id + ': ' + o.name + ' em ' + o.x + ',' + o.y);
    }
    window.tryInteract = keep; return { n, out };
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mapas-')), port = 3600 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const enter = async (user, pass) => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/retoques|castelos\]/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto(url + '/'); await page.fill('#auth-user', user); await page.fill('#auth-pass', pass); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); return page;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const adm = await enter('Admin', PW); await adm.waitForFunction(() => !window._worldHold && gameMaps.porto_mares && gameMaps.porto_mares.c11, null, { timeout: 60000 });
        const d = await adm.evaluate(doors); ok(!d.length, 'porta do castelo sobrevive às trocas de versão' + (d.length ? ': ' + d.join(' | ') : ''));
        const f = await adm.evaluate(fixes); ok(!f.length, 'retoques dos mapas' + (f.length ? ': ' + f.join(' | ') : '')); await adm.close();
        const reg = await fetch(url + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'Visitante', password: 'Aventura-9182' }) }); ok(reg.ok, 'conta de jogador comum criada');
        const p = await enter('Visitante', 'Aventura-9182'); await p.waitForTimeout(1500);
        // clique de verdade, com o mouse, no portão
        await p.evaluate(() => { const a = gameMaps.vila_real.entities.find((o) => o.id === 'k_castelo_real_a'); switchMap('vila_real', a.x + a.w / 2, a.y + a.h + 170); }); await p.waitForTimeout(700);
        const at = await p.evaluate(() => { const a = gameMaps.vila_real.entities.find((o) => o.id === 'k_castelo_real_a'), r = canvas.getBoundingClientRect(), c = getCameraOffset(), k = r.width / (canvas._lw || canvas.width); return [r.left + (a.x + a.w / 2 + c.x) * k, r.top + (a.y + a.h * 0.6 + c.y) * k, userRole]; });
        await p.mouse.click(at[0], at[1]); let inn = true; try { await p.waitForFunction(() => currentMap === 'castelo_real', null, { timeout: 12000 }); } catch (e) { inn = false; } ok(inn && at[2] !== 'admin', 'jogador comum clica no portão e entra no castelo');
        const r = await p.evaluate(portals); ok(r.n > 30 && r.maps > 75 && !r.out.length, r.n + ' passagens abrem com um clique, ' + r.maps + ' mapas ligados' + (r.out.length ? ': ' + r.out.join(' | ') : ''));
        const t = await p.evaluate(people); ok(t.n > 300 && !t.out.length, t.n + ' moradores e bancadas respondem ao clique' + (t.out.length ? ': ' + t.out.slice(0, 8).join(' | ') : ''));
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    process.exit(failed ? 1 : 0);
})();
