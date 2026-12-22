'use strict';
/* Teste do interior dos castelos (public/castles.js). Uso: node tests/castle.js   (precisa do playwright, como o smoke.js)
   Confere: todo cômodo e morador alcançável a pé, porta de entrada e saída, missões válidas, nível exigido pelo rei, rodar de novo não muda nada,
   o que o Dev apaga não volta, a porta acompanha o castelo, desenho sem erro e mundo gravado no servidor. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function inPage() {   // roda no navegador
    const out = [], w = buildDefaultWorld(); Content.placeInWorld(w); Towns.apply(w, []); Castles.apply(w);
    const SKIP = ['ground_item', 'portal', 'paint', 'enemy', 'npc'], C = 10;
    Object.keys(Castles.CASTLES).forEach((t) => {
        const id = Castles.CASTLES[t].id, m = w[id], T = w[t]; if (!m) { out.push('sem interior: ' + id); return; }
        const reachIn = (map, sx, sy) => {   // inunda a partir de (sx, sy) com a folga do corpo do jogador
            const cols = map.width / C | 0, rows = map.height / C | 0, g = new Uint8Array(cols * rows), seen = new Uint8Array(cols * rows);
            map.entities.forEach((o) => { if (!o.active || SKIP.includes(o.type)) return; const h = getHitbox(o); if (!h) return; for (let y = Math.max(0, Math.floor((h.y - 11) / C)); y <= Math.min(rows - 1, Math.floor((h.y + h.h + 11) / C)); y++) for (let x = Math.max(0, Math.floor((h.x - 11) / C)); x <= Math.min(cols - 1, Math.floor((h.x + h.w + 11) / C)); x++) g[y * cols + x] = 1; });
            const q = [(sy / C | 0) * cols + (sx / C | 0)]; if (g[q[0]]) out.push(map.id + ': chegada bloqueada em ' + sx + ',' + sy); seen[q[0]] = 1;
            while (q.length) { const i = q.pop(), x = i % cols, y = i / cols | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => { const a = x + d[0], b = y + d[1]; if (a < 0 || b < 0 || a >= cols || b >= rows) return; const k = b * cols + a; if (!seen[k] && !g[k]) { seen[k] = 1; q.push(k); } }); }
            return (x0, y0, x1, y1) => { for (let y = y0 / C | 0; y <= (y1 / C | 0); y++) for (let x = x0 / C | 0; x <= (x1 / C | 0); x++) if (seen[y * cols + x]) return true; return false; };
        };
        const door = T.entities.find((o) => o.id === 'k_' + id + '_a'), exit = m.entities.find((o) => o.id === 'k_' + id + '_b');
        if (!door || !exit) { out.push('faltou porta: ' + id); return; }
        const inside = reachIn(m, door.destX, door.destY), outside = reachIn(T, exit.destX, exit.destY);
        if (!inside(exit.x, exit.y, exit.x + exit.w, exit.y + exit.h)) out.push('saída fora de alcance'); if (!outside(T.spawn.x - 5, T.spawn.y - 5, T.spawn.x + 5, T.spawn.y + 5)) out.push('quem sai do castelo fica preso'); if (!outside(door.x, door.y + door.h, door.x + door.w, door.y + door.h + 45)) out.push('portão sem acesso');
        const cast = Castles.castleOf(T); if (Math.abs(door.x + door.w / 2 - (cast.x + 227.5)) > 2 || Math.abs(door.y + door.h - 8 - cast.y - cast.h) > 2) out.push('porta fora do portão');
        const names = m.entities.filter((o) => o.type === 'npc'); names.forEach((o) => { const f = [o.x + o.w / 2, o.y + o.h]; if (!inside(f[0] - 12, f[1] - 6, f[0] + 12, f[1] + (o.sit ? 45 : 24))) out.push(o.name + ' fora de alcance em ' + f); });
        ['npc_rei', 'npc_princesa', 'npc_capitao', 'npc_conselheiro', 'npc_cozinheira', 'npc_principe', 'npc_sombra'].forEach((k) => { if (!names.some((o) => o.dbKey === k)) out.push('faltou ' + k); }); if (names.filter((o) => o.dbKey === 'guarda_real').length < 40) out.push('poucos guardas');
        names.filter((o) => o.walk).forEach((o) => { const p = o.walk.split(';').map((s) => s.split(',').map(Number)); p.concat([p[0]]).forEach((b, i, a) => { if (!i) return; const q = a[i - 1], n = Math.ceil(Math.hypot(b[0] - q[0], b[1] - q[1]) / 10); for (let k = 0; k <= n; k++) { const x = q[0] + (b[0] - q[0]) * k / n, y = q[1] + (b[1] - q[1]) * k / n; if (!inside(x, y, x, y)) { out.push(o.name + ' atravessa algo em ' + x + ',' + y); return; } } }); });
        m.entities.forEach((o) => { if (o.type === 'decor' && !CATALOG.DECOR[o.kind]) out.push('peça desconhecida ' + o.kind); if (o.x < 0 || o.y < 0 || o.x + o.w > m.width || o.y + o.h > m.height) out.push('fora do mapa: ' + o.name); });
        // móveis não se atravessam
        const S = m.entities.filter((o) => o.type === 'decor' && !/^castle_(wall|top|arch|door|sidedoor)$/.test(o.kind)).map((o) => [getHitbox(o), o]).filter((a) => a[0]); S.forEach((a, i) => S.slice(i + 1).forEach((b) => { const p = a[0], q = b[0]; if (p.x < q.x + q.w - 2 && p.x + p.w - 2 > q.x && p.y < q.y + q.h - 2 && p.y + p.h - 2 > q.y) out.push(a[1].name + ' em cima de ' + b[1].name + ' em ' + a[1].x + ',' + a[1].y); }));
        // toda peça sólida do cômodo fica fora do caminho de cada porta (60 px livres dos dois lados)
        m.entities.filter((o) => o.kind === 'castle_door').forEach((q) => { const cx = q.x + q.w / 2; [q.y - 20, q.y + q.h + 25].forEach((y) => { if (!inside(cx - 15, y - 5, cx + 15, y + 5)) out.push('porta tampada em ' + cx + ',' + y); }); });
        // rei no trono: a base dele fica no assento e é desenhado na frente
        const rei = names.find((o) => o.dbKey === 'npc_rei'), tr = m.entities.find((o) => o.kind === 'throne'); if (!rei.sit || Math.abs(rei.x + rei.w / 2 - tr.x - tr.w / 2) > 2 || depthY(rei) <= depthY(tr)) out.push('o rei não está sentado no trono');
        // o que é de pendurar está mesmo numa parede
        const walls = m.entities.filter((o) => o.kind === 'castle_wall'); m.entities.forEach((o) => { if (o.type === 'decor' && CATALOG.DECOR[o.kind].wall && !walls.some((q) => o.x >= q.x && o.x + o.w <= q.x + q.w && o.y >= q.y && o.y + o.h <= q.y + q.h)) out.push(o.name + ' fora da parede em ' + o.x + ',' + o.y); });
        const all = {}; Object.keys(w).forEach((k) => (w[k].entities || []).forEach((o) => { if (o && o.id !== undefined) (all[o.id] = all[o.id] || new Set()).add(k); })); m.entities.concat([door]).forEach((o) => { if (all[o.id].size > 1) out.push('id repetido em outro mapa: ' + o.id); }); if (new Set(m.entities.map((o) => String(o.id))).size !== m.entities.length) out.push('ids repetidos');
        const again = JSON.stringify(w); if (Castles.apply(w) || JSON.stringify(w) !== again) out.push('rodar de novo mudou o mundo');
        m.entities = m.entities.filter((o) => o.kind !== 'throne'); T.entities = T.entities.filter((o) => o !== door); if (Castles.apply(w) || m.entities.some((o) => o.kind === 'throne') || T.entities.some((o) => o.id === door.id)) out.push('o que o Dev apagou voltou'); T.entities.push(door);
        const b0 = [door.x, door.y, exit.destX, exit.destY]; cast.x += 200; cast.y -= 40; Castles.apply(w); if (door.x !== b0[0] + 200 || door.y !== b0[1] - 40 || exit.destX !== b0[2] + 200 || exit.destY !== b0[3] - 40) out.push('a porta não acompanhou o castelo');
        delete T.k1; T.entities = T.entities.filter((o) => o !== door); exit.destX = 5; Castles.apply(w); const nd = T.entities.find((o) => o.id === door.id); if (!nd || Math.abs(exit.destX - nd.x - nd.w / 2) > 2) out.push('cidade restaurada: porta ou saída não voltou ao lugar');
        // castelo da versão anterior: é trocado uma vez, o que o Dev pôs continua e a porta leva ao salão novo
        const o1 = { id, name: m.name, width: 1680, height: 1440, k1: 1, ed: 1, entities: [{ id: 2600001, type: 'decor', kind: 'throne', x: 1, y: 1, w: 80, h: 120, active: true }, { id: 9e14, type: 'decor', kind: 'statue', name: 'Estátua do Dev', x: 600, y: 600, w: 60, h: 90, active: true }, Object.assign({}, exit)] }; w[id] = o1; T.k1 = 1; nd.destX = 840; nd.destY = 1260; Castles.apply(w); const v2 = w[id];
        if (v2.width !== m.width || v2.k1 !== Castles.VER || !v2.entities.some((o) => o.id === 9e14) || v2.entities.filter((o) => o.kind === 'throne').length !== 1 || v2.entities.filter((o) => o.id === exit.id).length !== 1 || nd.destX !== v2.spawn.x || v2.entities.find((o) => o.id === exit.id).destX !== exit.destX) out.push('troca do castelo antigo falhou'); if (Castles.apply(w)) out.push('troca do castelo antigo se repete');
        const near = {}; Object.keys(w).forEach((k) => (w[k].entities || []).forEach((o) => { if (o && o.dbKey) near[o.dbKey] = 1; }));
        Castles.QUESTS.forEach((q) => { if (!near[q.giver]) out.push(q.id + ': quem dá não existe'); if (q.obj.mob && (!npcDB[q.obj.mob] || !near[q.obj.mob])) out.push(q.id + ': criatura ausente ' + q.obj.mob); if (q.obj.npc && !near[q.obj.npc]) out.push(q.id + ': destinatário ausente'); [q.obj.item].concat((q.reward.items || []).map((i) => i[0])).forEach((i) => { if (i && !itemDB[i]) out.push(q.id + ': item ausente ' + i); }); Object.keys(q.reward.xp || {}).forEach((k) => { if (!player.stats.skills[k]) out.push(q.id + ': perícia ausente ' + k); }); });
    });
    return out;
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-castelo-')), port = 3800 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 }), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/castelo|\[art\]|\[edges\]|terreno|Silenced/.test(m.text())) errs.push(m.text().slice(0, 300)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 });
        const out = await page.evaluate(inPage); out.forEach((x) => console.log('         ' + x)); ok(!out.length, 'castelo sem problemas (' + out.length + ')');
        let sv = null; for (let i = 0; i < 40 && !sv; i++) { await page.waitForTimeout(1000); sv = await page.evaluate(async () => { const w = ((await api('/map')) || {}).worldData || {}, m = w.castelo_real; return m && w.vila_real.k1 && w.vila_real.entities.some((o) => o.id === 'k_castelo_real_a') ? m.entities.length : null; }); }
        ok(sv > 500, 'interior e porta gravados no servidor (' + sv + ' peças)');
        // entra pela porta e sai por ela, do jeito que o jogador faz
        const trip = await page.evaluate(() => { const a = gameMaps.vila_real.entities.find((o) => o.id === 'k_castelo_real_a'); switchMap('vila_real', a.x + a.w / 2, a.y + a.h + 20); tryInteract(a); const inn = currentMap, at = [player.x, player.y]; const b = gameMaps.castelo_real.entities.find((o) => o.id === 'k_castelo_real_b'); player.x = b.x + 60; player.y = b.y + 60; tryInteract(b); return { inn, at, out: currentMap, x: player.x, y: player.y, a: [a.x + a.w / 2, a.y + a.h] }; });
        ok(trip.inn === 'castelo_real' && trip.out === 'vila_real' && Math.abs(trip.x - trip.a[0]) < 30 && trip.y > trip.a[1], 'entra e sai pela porta ' + JSON.stringify(trip));
        // o rei só chama quando o nível chega
        const rei = await page.evaluate(() => { const k = player.stats.skills, keep = JSON.stringify(k), q = Castles.QUESTS.find((x) => x.id === 'k_rei1'), r = []; Object.keys(k).forEach((s) => { k[s].level = 1; }); r.push(Quests.available(q), Quests.markerFor('npc_rei')); Object.keys(k).forEach((s) => { k[s].level = 30; }); r.push(Quests.available(q), Quests.markerFor('npc_rei')); player.stats.skills = JSON.parse(keep); return r; });
        ok(rei[0] === false && rei[1] === null && rei[2] === true && rei[3] === '!', 'o rei dá missão só a partir do nível pedido ' + JSON.stringify(rei));
        const bad = await page.evaluate(async () => {   // cada peça e porta desenhada direto, sem o laço do jogo que engole erros
            const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d'), bad = [], oe = console.error; console.error = (...a) => { bad.push(a.map((x) => (x && x.message) || x).join(' ')); };
            for (const k of CastleArt.NEW) for (const v of [0, 1, 2, 3]) { const d = CATALOG.DECOR[k]; g.clearRect(0, 0, 400, 400); Art.drawDecor(g, { type: 'decor', kind: k, id: 7, v, x: 40, y: 40, w: d.w, h: d.h }, 1.3); await new Promise((r) => setTimeout(r)); if (!g.getImageData(0, 0, 400, 400).data.some((x) => x)) { Art.drawDecor(g, { type: 'decor', kind: k, id: 7, v, x: 40, y: 40, w: d.w, h: d.h }, 1.3); if (!g.getImageData(0, 0, 400, 400).data.some((x) => x)) bad.push('vazio: ' + k); } }
            console.error = oe; const pal = [...document.querySelectorAll('.dev-ent-item')].map((e) => e.getAttribute('onclick')).join(); CastleArt.NEW.forEach((k) => { if (pal.indexOf("'d_" + k + "'") < 0) bad.push('fora do editor: ' + k); }); Object.values(CastleArt.FLOORS).forEach((f) => { if (pal.indexOf(f.v) < 0) bad.push('piso fora do editor: ' + f.v); }); Object.keys(Castles.NPCS).forEach((k) => { if (pal.indexOf("'e_" + k + "'") < 0) bad.push('morador fora do editor: ' + k); }); return bad;
        });
        ok(!bad.length, 'peças desenham sem erro e estão no editor' + (bad.length ? ': ' + bad.slice(0, 6).join(' | ') : ''));
        // pintar e desfazer um piso interno
        const floor = await page.evaluate(() => { const sv2 = saveDataLogic; saveDataLogic = () => Promise.resolve(true); switchMap('castelo_real', 1680, 1100); toggleDevBuild(); const sig = () => JSON.stringify(gameMaps.castelo_real.entities.filter((o) => o.type === 'paint')), a = sig(), v = 'paint_rug_blue', el = [...document.querySelectorAll('.dev-ent-item')].find((e) => e.getAttribute('onclick').includes(v)); el.click(); const r = canvas.getBoundingClientRect(); MapEdit.click(getCoords({ clientX: r.left + r.width * 0.4, clientY: r.top + r.height * 0.5 }), false); window.dispatchEvent(new MouseEvent('mouseup')); document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); const b = sig(); MapEdit.undo(); const c = sig(); toggleDevBuild(); saveDataLogic = sv2; return [a !== b, a === c]; });
        ok(floor[0] && floor[1], 'piso interno pinta e desfaz no editor ' + JSON.stringify(floor));
        const ms = await page.evaluate(async () => { switchMap('castelo_real', 1680, 900); await new Promise((r) => setTimeout(r, 2500)); const t = performance.now(); for (let i = 0; i < 20; i++) draw(); return (performance.now() - t) / 20; }); ok(ms < 25, 'salão do trono desenha em ' + ms.toFixed(1) + ' ms por quadro');
        const porta = await page.evaluate(async () => { const m = gameMaps.castelo_real, q = m.entities.find((o) => o.kind === 'castle_door'), f = CATALOG.DECOR.castle_door.frame, w = async () => { for (let i = 0; i < 12; i++) { f(q); await new Promise((r) => setTimeout(r, 60)); } return f(q); }; const longe = await w(); switchMap('castelo_real', q.x + q.w / 2, q.y + q.h + 20); const perto = await w(); return [longe, perto, JSON.stringify(q).includes('tone')]; }); ok(porta[0] === 'q0' && porta[1] === 'q6' && !porta[2], 'porta abre para quem chega perto ' + JSON.stringify(porta));
        if (SHOTS) {
            fs.mkdirSync(SHOTS, { recursive: true }); const spots = { trono: [1680, 440], sombra: [1770, 215], tapete: [1680, 1050], galeria: [1000, 1700], corredor: [700, 860], princesa: [818, 450], brinquedos: [250, 440], rei: [2542, 440], banho: [3110, 470], conselho: [472, 1440], biblioteca: [918, 1420], principe: [2437, 1420], hospedes: [2883, 1420], entrada: [1680, 2560], banquete: [808, 2440], cozinha: [240, 2380], quartel: [2462, 2560], arsenal: [3030, 2330] };
            for (const k of Object.keys(spots)) { if (process.env.ONLY && !process.env.ONLY.split(',').includes(k)) continue; await page.evaluate((p) => switchMap('castelo_real', p[0], p[1]), spots[k]); await page.waitForTimeout(2000); await page.screenshot({ path: path.join(SHOTS, k + '.png') }); }
            await page.evaluate(() => { const a = gameMaps.vila_real.entities.find((o) => o.id === 'k_castelo_real_a'); switchMap('vila_real', a.x + 48, a.y + a.h + 60); }); await page.waitForTimeout(2500); await page.screenshot({ path: path.join(SHOTS, 'portao.png') });
            await page.evaluate(() => { switchMap('castelo_real', 1680, 320); tryInteract(gameMaps.castelo_real.entities.find((o) => o.dbKey === 'npc_rei')); }); await page.waitForTimeout(1500); await page.screenshot({ path: path.join(SHOTS, 'missao.png') });
        }
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    process.exit(failed ? 1 : 0);
})();
