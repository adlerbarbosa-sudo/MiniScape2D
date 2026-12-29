'use strict';
/* Mapas emendados (public/mapseam.js): os dois lados de cada divisa combinam, como um mapa só. Uso: node tests/emendas.js   (precisa do playwright, como o smoke.js)
   Acusa rio, lago ou mar que para na linha do mapa, praia que fecha o mar rente à borda, fileira de árvore ou pedra dos dois lados, muro em dobro e chão que muda em linha reta. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

/* roda no navegador: confere um mundo inteiro. Devolve { links, ends, bad: { 'a > b': [motivos] } }: cada divisa conta uma vez, e cada lado sem vizinho também */
function seams(maps) {
    const real = gameMaps; gameMaps = maps; Art._wgReset(); const bad = {}, note = (k, t) => { (bad[k] = bad[k] || []).push(t); }, OPP = { n: 's', s: 'n', e: 'w', w: 'e' }; let links = 0, ends = 0;
    try {
        const at = (m, d, a, f) => (d === 'w' ? [f, a] : d === 'e' ? [m.width - f, a] : d === 'n' ? [a, f] : [a, m.height - f]), wet = (m, d, a, f) => Art.isWater(m, ...at(m, d, a, f)), len = (m, d) => (d === 'w' || d === 'e' ? m.height : m.width);
        const runs = (n, f) => { const r = []; let s = -1; for (let i = 0; i <= n; i += 10) { const on = i < n && f(i); if (on && s < 0) s = i; else if (!on && s >= 0) { r.push([s, i]); s = -1; } } return r; };
        /* peças em linha reta perto da borda: [começo, fim, quantas] */
        const TALL = new Set(['boulder', 'deadtree', 'cactus', 'palm', 'icespire', 'gravestone']), lines = (m, d) => {
            const hz = d === 'w' || d === 'e', L = m.entities.filter((o) => o && (o.type === 'tree' || (o.type === 'decor' && TALL.has(o.kind)))).map((o) => { const x = o.x + (o.w || 30) / 2, y = o.y + (o.h || 30); return { a: hz ? y : x, f: d === 'w' ? x : d === 'e' ? m.width - x : d === 'n' ? y : m.height - y, u: 0 }; }).filter((p) => p.f < 150).sort((p, q) => p.a - q.a), r = [];
            L.forEach((p) => { if (p.u) return; p.u = 1; let e = p, n = 1; for (const q of L) if (!q.u && q.a >= e.a && q.a - e.a <= 170 && Math.abs(q.f - p.f) <= 11) { q.u = 1; e = q; n++; } if (n >= 7 && e.a - p.a > 420) r.push([p.a, e.a, n]); }); return r;
        };
        const closed = (m, d) => runs(len(m, d), (a) => wet(m, d, a, 62) && !wet(m, d, a, 5)).filter((r) => r[1] - r[0] >= 160).length;
        const ids = Object.keys(maps).filter((id) => { const m = maps[id]; if (!m.id) m.id = id; return Array.isArray(m.edges) && m.edges.length && (m.env !== 'home' && m.env !== 'castle'); });
        ids.forEach((id) => {
            const m = maps[id], S = MapSeam.sides(m, maps); for (const d of ['n', 's', 'w', 'e']) {
                const mine = S.filter((s) => s.d === d), rows = lines(m, d), k0 = id + ' ' + d; if (!mine.length) { ends++; if (closed(m, d)) note(k0, 'água fechada rente à borda'); if (rows.length) note(k0, 'fileira de ' + rows[0][2]); continue; }
                mine.forEach((s) => {
                    const o = s.off, q = s.q, A = id < q.id, k = A ? id + ' > ' + q.id : q.id + ' > ' + id, od = OPP[d]; if (A) links++;
                    if (rows.length) note(k, id + ': fileira de ' + rows[0][2]); if (closed(m, d)) note(k, id + ': água fechada rente à borda'); if (!A) return;
                    const deck = (w, x, y) => w.entities.some((e) => e && e.type === 'paint' && /^#(7a5a3a|5c4028|5c4033|7f8c8d)$/.test(e.color) && x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h);   // ponte, cais e convés por cima da água
                    const cut = runs(s.b - s.a, (i) => { const a = s.a + i; if (!wet(m, d, a, 6)) return false; for (let t = -40; t <= 40; t += 10) if (wet(q, od, a - o + t, 6)) return false; return !deck(q, ...at(q, od, a - o, 6)); }).concat(runs(s.b - s.a, (i) => { const a = s.a + i; if (!wet(q, od, a - o, 6)) return false; for (let t = -40; t <= 40; t += 10) if (wet(m, d, a + t, 6)) return false; return !deck(m, ...at(m, d, a, 6)); }));
                    if (cut.length) note(k, 'água cortada na divisa em ' + cut.map((r) => s.a + r[0] + '-' + (s.a + r[1])).join(', '));
                    if (MapSeam.wallsOn(m, d, s.a, s.b).length >= 3 && MapSeam.wallsOn(q, od, s.a - o, s.b - o).length >= 3) note(k, 'muro em dobro');
                    const plain = (w, x, y) => !w.entities.some((e) => e && e.type === 'paint' && x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h); let n = 0, off = 0, zone = 0; const same = (a, b) => { const v = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), p = v(a), r = v(b); return Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) < 26; };
                    for (let a = s.a + 20; a < s.b - 20; a += 20) { const p = at(m, d, a, 1), r = at(q, od, a - o, 1); if (!plain(m, ...p) || !plain(q, ...r)) { if (m.entities.concat(q.entities).some((e) => e && e.type === 'paint' && Math.min(e.w, e.h) >= 200 && e.color !== '#3498db' && !/^#(5c4033|7f8c8d|cdb57a|b8a78a|7a5a3a|5c4028)$/.test(e.color) && ((m.entities.includes(e) && p[0] >= e.x && p[0] <= e.x + e.w && p[1] >= e.y && p[1] <= e.y + e.h) || (q.entities.includes(e) && r[0] >= e.x && r[0] <= e.x + e.w && r[1] >= e.y && r[1] <= e.y + e.h)))) zone++; continue; } n++; if (!same(Biomes.colorAt(m, ...p), Biomes.colorAt(q, ...r))) off++; }
                    if (n > 8 && off / n > 0.12) note(k, 'chão muda em linha reta (' + Math.round(off / n * 100) + '%)'); if (zone > 10) note(k, 'mancha de chão cortada em linha reta');
                });
            }
        });
    } finally { gameMaps = real; Art._wgReset(); } return { links, ends, bad };
}
function same(old) {   // ninguém preso, nada importante sumiu
    const out = [];
    const flood = (m) => {
        const W = m.width, H = m.height, G = 8, nx = Math.ceil(W / G), ny = Math.ceil(H / G), b = new Uint8Array(nx * ny), R = 9;
        m.entities.forEach((o) => { if (!o || o.active === false || ['npc', 'enemy', 'ground_item', 'paint', 'portal'].includes(o.type)) return; const h = getHitbox(o); if (!h) return; for (let y = Math.max(0, Math.floor((h.y - R) / G)); y <= Math.min(ny - 1, Math.floor((h.y + h.h + R) / G)); y++) for (let x = Math.max(0, Math.floor((h.x - R) / G)); x <= Math.min(nx - 1, Math.floor((h.x + h.w + R) / G)); x++) b[y * nx + x] = 1; });
        const at = (e, k) => { const c = e.a + (e.b - e.a) * k; return e.d === 'w' ? [30, c] : e.d === 'e' ? [W - 30, c] : e.d === 'n' ? [c, 30] : [c, H - 30]; }, i = (x, y) => Math.floor(y / G) * nx + Math.floor(x / G);
        const q = [], seen = new Uint8Array(nx * ny); for (const e of m.edges) { for (const k of [0.5, 0.3, 0.7]) { const p = at(e, k), n = i(p[0], p[1]); if (!b[n]) { seen[n] = 1; q.push(n); break; } } if (q.length) break; }
        while (q.length) { const n = q.pop(), x = n % nx; [x > 0 ? n - 1 : -1, x < nx - 1 ? n + 1 : -1, n - nx, n + nx].forEach((k) => { if (k >= 0 && k < b.length && !b[k] && !seen[k]) { seen[k] = 1; q.push(k); } }); }
        const near = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y += G) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x += G) if (seen[i(x, y)]) return true; return false; };
        return { edge: (e) => [0.3, 0.5, 0.7].some((k) => { const p = at(e, k); return near(p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6); }), obj: (o) => near(o.x - 14, o.y - 6, o.x + (o.w || 30) + 14, o.y + (o.h || 30) + 24) };
    };
    const KEEP = ['npc', 'house', 'portal', 'house_door', 'bank', 'furnace', 'anvil', 'fishing_spot', 'cauldron', 'enchant_table', 'chest', 'rift_gate'];   // moradores da vila viva andam o dia todo e não são do mapa salvo
    Object.values(gameMaps).forEach((m) => { if (m && m.entities) m.entities = m.entities.filter((o) => !o || !o.vv); });
    Object.keys(gameMaps).forEach((id) => {
        const m = gameMaps[id], w = old[id]; if (!w || !m.edges || !m.edges.length) return; if (m.c13 !== MapSeam.VER) { out.push(id + ' sem marca'); return; } const now = new Map(m.entities.filter((o) => o).map((o) => [String(o.id), o])); if (new Set(m.entities.map((o) => String(o.id))).size !== m.entities.length && new Set(w.entities.map((o) => String(o.id))).size === w.entities.length) out.push(id + ': ids repetidos');
        w.entities.forEach((o) => { if (!o) return; const n = now.get(String(o.id)); if (KEEP.includes(o.type) || /^rock/.test(o.type) || (o.type === 'decor' && ['altar', 'shrine', 'chest', 'cart', 'crates'].includes(o.kind))) { if (!n) out.push(id + ': sumiu ' + (o.name || o.type)); else if (KEEP.includes(o.type) && o.type !== 'fishing_spot' && (o.type !== 'npc') && (n.x !== o.x || n.y !== o.y)) out.push(id + ': mudou de lugar ' + (o.name || o.type)); } });
        m.entities.forEach((o) => { if (o && !w.entities.some((q) => q && String(q.id) === String(o.id)) && !(o.type === 'paint' && /^c13_/.test(o.id)) && !o.wb && o.type !== 'ground_item' && o.type !== 'enemy') out.push(id + ': surgiu ' + (o.name || o.type)); });
        const mobs = (q) => { const c = {}; q.entities.forEach((o) => { if (o && o.type === 'enemy' && !o.wb) c[o.dbKey] = (c[o.dbKey] || 0) + 1; }); return c; }, a0 = mobs(w), b0 = mobs(m); Object.keys(a0).forEach((k) => { if ((b0[k] || 0) < a0[k]) out.push(id + ': sumiu bicho ' + k); });   // pelo tipo: o servidor troca o número de alguns
        const B = flood(m), A = flood(w); m.edges.forEach((e) => { if (!B.edge(e)) out.push(id + ': saída para ' + e.to + ' bloqueada'); const hz = e.d === 'w' || e.d === 'e'; for (const k of [0.1, 0.5, 0.9]) { const c = e.a + (e.b - e.a) * k, f = Edges.ARRIVE, x = e.d === 'w' ? f : e.d === 'e' ? m.width - f : c, y = e.d === 'n' ? f : e.d === 's' ? m.height - f : c; if (m.entities.some((o) => { if (!o || o.active === false || ['npc', 'enemy', 'ground_item', 'paint', 'portal'].includes(o.type)) return false; const h = getHitbox(o); return h && x + 9 > h.x && x - 9 < h.x + h.w && y + 9 > h.y && y - 9 < h.y + h.h; }) && !w.entities.some((o) => { if (!o || o.active === false || ['npc', 'enemy', 'ground_item', 'paint', 'portal'].includes(o.type)) return false; const h = getHitbox(o); return h && x + 9 > h.x && x - 9 < h.x + h.w && y + 9 > h.y && y - 9 < h.y + h.h; })) out.push(id + ': chegada de ' + e.to + ' em cima de alguma coisa'); if (Art.isWater(m, x, y) && !Art.isWater(w, x, y)) out.push(id + ': chegada de ' + e.to + ' na água'); } });
        m.entities.forEach((o) => { if (o && o.active !== false && (['npc', 'portal', 'bank', 'furnace', 'anvil', 'fishing_spot', 'house_door', 'tree', 'enemy'].includes(o.type) || /^rock/.test(o.type)) && !B.obj(o)) { const q = w.entities.find((k) => k && String(k.id) === String(o.id)); if (!q || A.obj(q)) out.push(id + ': ' + (o.name || o.type) + ' ficou sem acesso (' + Math.round(o.x) + ', ' + Math.round(o.y) + ')'); } });
        m.entities.forEach((o) => { if (!o || !(o.type === 'npc' || (o.type === 'enemy' && mobMedium(o) === 'land'))) return; const x = o.x + (o.w || 30) / 2, y = o.y + (o.h || 30) - 3, q = w.entities.find((k) => k && String(k.id) === String(o.id)); if (Art.isWater(m, x, y) && !(q && Art.isWater(w, q.x + (q.w || 30) / 2, q.y + (q.h || 30) - 3))) out.push(id + ': ' + (o.name || o.type) + ' dentro da água'); });
        if (m.spawn && Art.isWater(m, m.spawn.x, m.spawn.y) && !Art.isWater(w, m.spawn.x, m.spawn.y)) out.push(id + ': lugar de nascer na água');
    }); return out;
}
function rules(old) {   // o que é do Dev não muda, construção no caminho segura a água, e rodar de novo não faz nada
    const out = [], w = JSON.parse(JSON.stringify(old)), dev = (m, o) => { const n = Object.assign({ id: 1.7e12 + m.entities.length, name: 'Do Dev', active: true }, o); m.entities.push(n); return n; }, D = [];
    for (let i = 0; i < 12; i++) D.push(['campos', dev(w.campos, { type: 'tree', x: 20, y: 60 + i * 90, w: 76, h: 96 })]); D.push(['campos', dev(w.campos, { type: 'decor', kind: 'cart', x: 700, y: 900, w: 86, h: 60 })]); D.push(['estrada_costa', dev(w.estrada_costa, { type: 'house', style: 'cottage', x: 250, y: 380, w: 182, h: 168 })]); w.campos.ed = 1; const s = JSON.stringify(D), sea = w.estrada_costa.entities.filter((o) => o.type === 'paint').length;
    const real = gameMaps; gameMaps = w; try { MapSeam.apply(w); } finally { gameMaps = real; } if (JSON.stringify(D) !== s) out.push('peça do Dev mudou'); D.forEach((q) => { if (!w[q[0]].entities.includes(q[1])) out.push('peça do Dev sumiu'); }); if (w.estrada_costa.entities.filter((o) => o.type === 'paint').length !== sea) out.push('água passou por cima da casa do Dev'); if (!w.campos.entities.some((o) => /^c13_campos_rio/.test(o.id))) out.push('mapa editado ficou sem o rio');
    const g = JSON.stringify(gameMaps); if (MapSeam.apply(gameMaps).length || JSON.stringify(gameMaps) !== g) out.push('rodar de novo mudou o mundo'); return out;
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-emendas-')), port = 3700 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [], show = (r, name) => ok(!r.length, name + (r.length ? ' (' + r.length + '): ' + r.slice(0, 14).join(' | ') : ''));
    const enter = async () => {
        const page = await browser.newPage(); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (!/construção no caminho/.test(m.text()) && /\[emendas\]|\[cenário\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.click('.login-box button[type=submit]');
        await page.waitForFunction(() => { try { return !window._worldHold && gameMaps.lumbridge && gameMaps.lumbridge.c13 && gameMaps.bairro_guildas; } catch (e) { return false; } }, null, { timeout: 60000 }); return page;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        let page = await enter(); const bak = (await page.evaluate(async () => (await api('/admin/worldbackups')).list)).filter((f) => f.seams); ok(bak.length === 1, 'cópia do mundo guardada antes de emendar');
        const old = JSON.parse(fs.readFileSync(path.join(dir, 'backups', bak[0].file), 'utf8')).worldData; await page.evaluate(() => { if (MapSeam.pending(gameMaps).length) MapSeam.apply(gameMaps); });
        const a = await page.evaluate(seams, old), b = await page.evaluate('(' + seams + ')(gameMaps)'), L = (r, link) => Object.keys(r.bad).filter((k) => />/.test(k) === link), all = (r, link) => L(r, link).map((k) => k + ': ' + r.bad[k].join('; '));
        console.log('  antes: ' + L(a, true).length + ' de ' + a.links + ' divisas e ' + L(a, false).length + ' de ' + a.ends + ' beiradas sem vizinho com problema'); if (process.argv[2]) console.log(all(a, true).concat(all(a, false)).join('\n'));
        ok(L(a, true).length > 25, 'o teste acusa o mundo de antes'); show(all(b, true), 'as ' + b.links + ' divisas combinam dos dois lados'); show(all(b, false), 'as ' + b.ends + ' beiradas sem vizinho também');
        show(await page.evaluate(same, old), 'ninguém preso e nada importante mudou de lugar'); show(await page.evaluate(rules, old), 'o que é do Dev fica, e rodar de novo não muda nada');
        const w = await page.evaluate(async () => (await api('/map')).worldData); ok(Object.values(w).filter((m) => m.c13).length >= 60, 'mundo gravado no servidor');
        const r = await page.evaluate(async (f) => { const q = await api('/admin/worldbackups', { file: f, what: 'tudo' }); return q.ok ? 'ok' : q.error; }, bak[0].file); await page.close(); page = await enter(); await page.waitForTimeout(2500); const w2 = await page.evaluate(async () => (await api('/map')).worldData), n = (m) => m.entities.filter((o) => o.type === 'tree').length;
        ok(r === 'ok' && n(w2.campos) === n(old.campos) && !w2.campos.entities.some((o) => /^c13_/.test(o.id)), 'a cópia volta como era e o próximo login não refaz'); show([...new Set(errs)], 'sem erros na página');
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
