'use strict';
/* Teste da transição de biomas (public/biomes.js). Uso: node tests/biomes.js   (precisa do playwright, como o smoke.js)
   Compara o mundo de antes (a cópia que o servidor guardou) com o de depois do login do admin. Sai com código 1 se algo falhar. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function compare(old) {   // roda no navegador. Chefe de mundo e invasores (o.wb) aparecem sozinhos durante o jogo e não contam; as pedras das bordas saem depois (mapedge.js, tests/borders.js)
    const out = [], now = gameMaps, NAT = ['tree', 'decor'], SKIP = ['ground_item', 'fishing_spot', 'farm_plot', 'rift_gate', 'rift_next', 'portal', 'fire', 'paint', 'enemy', 'npc', 'house_door'];
    let links = 0, changed = 0;
    const flood = (m) => {   // onde dá para chegar a pé a partir da primeira saída
        const W = m.width, H = m.height, C = 10, cols = W / C | 0, rows = H / C | 0, g = new Uint8Array(cols * rows), seen = new Uint8Array(cols * rows);
        m.entities.forEach((o) => { if (!o.active || SKIP.includes(o.type)) return; const h = getHitbox(o); if (!h) return; for (let y = Math.max(0, Math.floor((h.y - 11) / C)); y <= Math.min(rows - 1, Math.floor((h.y + h.h + 11) / C)); y++) for (let x = Math.max(0, Math.floor((h.x - 11) / C)); x <= Math.min(cols - 1, Math.floor((h.x + h.w + 11) / C)); x++) g[y * cols + x] = 1; });
        const at = (e, k) => (e.d === 'w' ? [15, k] : e.d === 'e' ? [W - 15, k] : e.d === 'n' ? [k, 15] : [k, H - 15]), e0 = m.edges[0], s = at(e0, (e0.a + e0.b) / 2), q = [(s[1] / C | 0) * cols + (s[0] / C | 0)]; seen[q[0]] = 1;
        while (q.length) { const i = q.pop(), x = i % cols, y = i / cols | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => { const a = x + d[0], b = y + d[1]; if (a < 0 || b < 0 || a >= cols || b >= rows) return; const j = b * cols + a; if (!g[j] && !seen[j]) { seen[j] = 1; q.push(j); } }); }
        const reach = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0 / C | 0); y <= Math.min(rows - 1, y1 / C | 0); y++) for (let x = Math.max(0, x0 / C | 0); x <= Math.min(cols - 1, x1 / C | 0); x++) if (seen[y * cols + x]) return true; return false; };
        return { e: (e) => [e.a + 14, (e.a + e.b) / 2, e.b - 14].map((k) => { const p = at(e, k); return reach(p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5); }), o: (o) => reach(o.x - 12, o.y - 4, o.x + (o.w || 30) + 12, o.y + (o.h || 30) + 22) };
    };
    Object.keys(now).forEach((id) => {
        const m = now[id], w = old[id]; if (!w) { if (!m.gb1) out.push('mapa novo: ' + id); return; }   // gb1: salas das guildas (guildbase.js), criadas no login
        if (!m.c10) { if (JSON.stringify(m.entities.filter((o) => !o.wb).map((o) => o.id)) !== JSON.stringify(w.entities.map((o) => o.id))) out.push(id + ' mudou sem marca'); return; }
        const z = Biomes.zones(m), W = m.width, H = m.height; links += z.length;
        z.forEach((q) => { const p = q.d === 'w' ? [0, q.c] : q.d === 'e' ? [W, q.c] : q.d === 'n' ? [q.c, 0] : [q.c, H], f = Biomes.weights(m, p[0], p[1]).find((r) => r[0] === q); if (!f || f[1] < 0.35 || f[1] > 0.51) out.push(id + ' > ' + q.to + ': peso na fronteira ' + (f && f[1].toFixed(2))); if (!Biomes.zones(now[q.to]).some((r) => r.to === id)) out.push(id + ' > ' + q.to + ': só um lado muda'); });
        const by = new Map(w.entities.map((o) => [String(o.id), o])), ids = m.entities.map((o) => String(o.id)); if (new Set(ids).size !== ids.length && new Set(w.entities.map((o) => String(o.id))).size === w.entities.length) out.push(id + ': ids repetidos');
        m.entities.forEach((o) => { const a = by.get(String(o.id)); if (!a) { if (!/^c1[02]_/.test(o.id) && o.type !== 'ground_item' && !o.wb && !o.vv) out.push(id + ': surgiu ' + (o.kind || o.type)); return; } if (o.type !== a.type || o.kind !== a.kind || o.tk !== a.tk || (o.type === 'decor' && o.tone !== a.tone)) { changed++; if (m.c12 === 2 && a.kind === 'boulder') return; if (!NAT.includes(a.type) || !NAT.includes(o.type) || (a.type === 'decor' && !/^(palm|cactus|icespire|deadtree|boulder|flowers|bush|mushrooms|bones|stump|reeds)$/.test(a.kind))) out.push(id + ': trocou ' + (a.kind || a.type) + ' por ' + (o.kind || o.type)); } });
        const has = new Set(ids); w.entities.forEach((o) => { if (!has.has(String(o.id)) && o.type !== 'paint' && !(m.c12 === 2 && o.kind === 'boulder')) out.push(id + ': sumiu ' + (o.name || o.type)); });
        if (!m.edges || !m.edges.length) return; const A = flood(w), B = flood(m);
        m.edges.forEach((e) => { const a = A.e(e), b = B.e(e); a.forEach((v, i) => { if (v && !b[i]) out.push(id + ': saída para ' + e.to + ' ficou bloqueada'); }); });
        m.entities.forEach((o) => { if (['npc', 'portal', 'farm_plot', 'house_door', 'bank', 'furnace', 'anvil', 'enemy', 'house', 'fishing_spot'].includes(o.type) || /^rock/.test(o.type)) { const a = by.get(String(o.id)); if (a && a.x === o.x && a.y === o.y && A.o(a) && !B.o(o)) out.push(id + ': ' + (o.name || o.type) + ' ficou sem acesso'); } });
    });
    return { out, links, changed };
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-biomas-')), port = 3900 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const enter = async () => {
        const page = await browser.newPage(); await page.route(/\/(mapfix|newmobs|guildward|mapseam)\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));   /* os retoques, os bichos novos, o bairro das guildas e a emenda dos mapas têm teste próprio (maps.js, mobs.js, guildward.js, emendas.js); aqui só a vegetação pode mudar */ page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/biomas/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); return page;
    };
    const settled = (page) => page.waitForFunction(() => !window._worldHold, null, { timeout: 40000 }), server = (page) => page.evaluate(async () => (await api('/map')).worldData);
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        let page = await enter(); await page.waitForFunction(() => Object.values(gameMaps).filter((m) => m.c10).length > 20, null, { timeout: 60000 }); await settled(page);
        const list = await page.evaluate(async () => (await api('/admin/worldbackups')).list), bak = list.filter((f) => f.biomes); ok(bak.length === 1, 'cópia do mundo guardada antes da troca (' + bak.length + ')');
        const old = JSON.parse(fs.readFileSync(path.join(dir, 'backups', bak[0].file), 'utf8')).worldData;
        const r = await page.evaluate(compare, old); r.out.slice(0, 40).forEach((x) => console.log('         ' + x)); ok(r.links > 100 && r.changed > 300, r.links + ' pontas de passagem, ' + r.changed + ' plantas e pedras trocadas'); ok(!r.out.length, 'mapas sem problemas (' + r.out.length + ')');
        const w1 = await server(page); ok(Object.values(w1).filter((m) => m.c10).length > 55, 'mundo gravado no servidor');
        const again = await page.evaluate(() => { const a = JSON.stringify(gameMaps), n = Biomes.apply(gameMaps).length; return n === 0 && a === JSON.stringify(gameMaps); }); ok(again, 'rodar de novo não muda nada');
        // quente ao lado de gelo: passa por um bioma do meio; e o Dev manda depois
        const dev = await page.evaluate(() => {
            const mk = (id, color, x, ed) => ({ id, name: id, color, width: 1600, height: 1000, gridX: x, gridY: 50, ed, entities: Array.from({ length: 60 }, (_, i) => ({ id: i + 1, type: 'tree', x: 60 + (i % 12) * 125, y: 60 + (i / 12 | 0) * 170, w: 76, h: 96, hp: 3, maxHp: 3, active: true })) });
            const a = { t_sol: mk('t_sol', '#dbc58c', 0, 1), t_frio: mk('t_frio', '#e3ecf3', 1, 1) }, z = JSON.stringify(a); Biomes.apply(a); if (JSON.stringify(a.t_sol.entities) === JSON.stringify(JSON.parse(z).t_sol.entities)) return 'a primeira vez não trocou nada';
            const kinds = new Set(a.t_sol.entities.map((o) => o.tk || o.kind)); a.t_sol.ed = 1; a.t_novo = mk('t_novo', '#2c6430', -1, 1); const s = JSON.stringify([a.t_sol.entities, a.t_novo.entities]); Biomes.apply(a);
            if (JSON.stringify([a.t_sol.entities, a.t_novo.entities]) !== s) return 'mexeu em mapa editado depois'; if (!a.t_novo.c10) return 'mapa novo sem marca';
            const c = JSON.parse(z); c.t_sol.c9 = 2; Biomes.apply(c); if (JSON.stringify(c.t_sol.entities) !== JSON.stringify(JSON.parse(z).t_sol.entities)) return 'mexeu em cidade editada depois de refeita';
            Object.assign(gameMaps, a); delete gameMaps.t_novo; const q = Biomes.zones(gameMaps.t_sol)[0], mid = q && q.mid; delete gameMaps.t_sol; delete gameMaps.t_frio; return mid === 'estepe' ? 'ok' : 'sem bioma do meio: ' + [...kinds].join();
        }); ok(dev === 'ok', 'deserto ao lado de gelo passa por estepe, e o que o Dev edita depois fica' + (dev === 'ok' ? '' : ': ' + dev));
        const draw = await page.evaluate(async () => { let t = 0; const e = []; for (const id of ['pedralta', 'passo_gelado', 'ruinas_solares']) { currentMap = id; const m = gameMaps[id], c = document.createElement('canvas'); c.width = 1024; c.height = 768; c.getContext('2d').translate(1024 - m.width, 0); const a = performance.now(); Art.drawGround(c.getContext('2d'), m, 1, { x: m.width - 1024, y: 0, w: 1024, h: 768 }); t = Math.max(t, performance.now() - a); for (let k = 0; k < 200 && Art.groundMissing(); k++) { await new Promise((r) => setTimeout(r, 40)); currentMap = id; Art.drawGround(c.getContext('2d'), m, 1, { x: m.width - 1024, y: 0, w: 1024, h: 768 }); } const g = c.getContext('2d'), W = c.width, b = m.edges.find((q) => q.d === 'e'); const d = g.getImageData(W - 60, 0, 58, 768).data; let near = 0, n = 0; const q = gameMaps[b.to].color, p = [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16)); for (let i = 0; i < d.length; i += 4) { n++; if (Math.hypot(d[i] - p[0], d[i + 1] - p[1], d[i + 2] - p[2]) < 48) near++; } e.push(id + ' ' + Math.round(100 * near / n) + '%'); } currentMap = 'lumbridge'; return { t: Math.round(t), e }; });
        console.log('         chão do vizinho na beirada: ' + draw.e.join(', ') + '; pior montagem da tela: ' + draw.t + ' ms'); ok(draw.e.every((x) => parseInt(x.split(' ')[1]) >= 12), 'o chão do vizinho aparece na beirada');
        // volta do mundo inteiro: fica como era e o próximo login não refaz
        const b = await page.evaluate(async (f) => { const q = await api('/admin/worldbackups', { file: f, what: 'tudo' }); return q.ok ? 'ok' : q.error; }, bak[0].file); ok(b === 'ok', 'cópia volta' + (b === 'ok' ? '' : ': ' + b)); await page.close();
        page = await enter(); await page.waitForTimeout(8000); await settled(page); const w2 = await server(page), same = Object.keys(old).filter((k) => JSON.stringify((w2[k] || {}).entities) !== JSON.stringify(old[k].entities)); ok(w2.pedralta.c10x === 1 && !w2.pedralta.c10 && !same.includes('pedralta') && !same.includes('passo_gelado'), 'depois de voltar, o login não refaz a transição');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    process.exit(failed ? 1 : 0);
})();
