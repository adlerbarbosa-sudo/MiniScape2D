'use strict';
/* Bordas naturais (public/mapedge.js e a parte BEIRADA de public/biomes.js). Uso: node tests/borders.js   (precisa do playwright, como o smoke.js) */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function compare(old) {   // roda no navegador
    const out = [], count = { maps: 0, before: 0, after: 0 };
    const flood = (m) => {
        const W = m.width, H = m.height, G = 8, nx = Math.ceil(W / G), ny = Math.ceil(H / G), b = new Uint8Array(nx * ny), R = 9;
        m.entities.forEach((o) => { if (!o || o.active === false || ['npc', 'enemy', 'ground_item', 'paint', 'portal'].includes(o.type)) return; const h = getHitbox(o); if (!h) return; for (let y = Math.max(0, Math.floor((h.y - R) / G)); y <= Math.min(ny - 1, Math.floor((h.y + h.h + R) / G)); y++) for (let x = Math.max(0, Math.floor((h.x - R) / G)); x <= Math.min(nx - 1, Math.floor((h.x + h.w + R) / G)); x++) b[y * nx + x] = 1; });
        const at = (e, k) => { const c = e.a + (e.b - e.a) * k; return e.d === 'w' ? [30, c] : e.d === 'e' ? [W - 30, c] : e.d === 'n' ? [c, 30] : [c, H - 30]; }, i = (x, y) => Math.floor(y / G) * nx + Math.floor(x / G);
        const q = [], seen = new Uint8Array(nx * ny); for (const e of m.edges) { for (const k of [0.5, 0.3, 0.7]) { const p = at(e, k), n = i(p[0], p[1]); if (!b[n]) { seen[n] = 1; q.push(n); break; } } if (q.length) break; }
        while (q.length) { const n = q.pop(), x = n % nx; [x > 0 ? n - 1 : -1, x < nx - 1 ? n + 1 : -1, n - nx, n + nx].forEach((k) => { if (k >= 0 && k < b.length && !b[k] && !seen[k]) { seen[k] = 1; q.push(k); } }); }
        const near = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y += G) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x += G) if (seen[i(x, y)]) return true; return false; };
        return { edge: (e) => [0.3, 0.5, 0.7].some((k) => { const p = at(e, k); return near(p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6); }), obj: (o) => near(o.x - 14, o.y - 6, o.x + (o.w || 30) + 14, o.y + (o.h || 30) + 24) };
    };
    Object.keys(gameMaps).forEach((id) => {
        const m = gameMaps[id], w = old[id]; if (!m.edges || !m.edges.length || !w) return; if (!m.c12) { out.push(id + ' sem marca'); return; }
        const left = MapEdge.rows(m).length; if (left) out.push(id + ': sobraram ' + left + ' pedras em fila'); if (m.c12 !== 2) return;
        count.maps++; count.before += w.entities.length; count.after += m.entities.length;
        const now = new Map(m.entities.map((o) => [String(o.id), o])), was = new Set(w.entities.map((o) => String(o.id))); if (now.size !== m.entities.length) out.push(id + ': ids repetidos');
        w.entities.forEach((o) => { if (o.kind !== 'boulder' && !o.wb && !['ground_item', 'enemy'].includes(o.type) && !now.has(String(o.id))) out.push(id + ': sumiu ' + (o.name || o.type)); });
        m.entities.forEach((o) => { if (!was.has(String(o.id)) && !/^(c12|nm1)_/.test(o.id) && !o.wb && o.type !== 'ground_item') out.push(id + ': surgiu ' + (o.name || o.type)); });
        const B = flood(m), A = flood(w); m.edges.forEach((e) => { if (!B.edge(e)) out.push(id + ': saída para ' + e.to + ' bloqueada'); });
        m.entities.forEach((o) => { if (o.active !== false && (['npc', 'portal', 'bank', 'furnace', 'anvil', 'fishing_spot', 'tree'].includes(o.type) || /^rock/.test(o.type)) && !/^c12_/.test(o.id) && A.obj(o) && !B.obj(o)) out.push(id + ': ' + (o.name || o.type) + ' ficou sem acesso'); });
    });
    return { out, count };
}
function rules() {
    const out = [], W = 1600, H = 900, stone = (i, x, y) => ({ id: i, type: 'decor', kind: 'boulder', name: 'Rochedo', tone: 'sand', x, y, w: 62, h: 49, active: true }), edges = [{ id: 'q', d: 'w', a: 400, b: 480, to: 'deserto', td: 'e', ta: 1, tb: 2 }];
    const mk = (ed) => { const E = []; for (let i = 0; i < 30; i++) E.push(stone(i + 1, i * 52, 0)); for (let i = 0; i < 5; i++) E.push(stone(100 + i, 300 + i * 52, 500)); for (let i = 0; i < 14; i++) E.push(stone(200 + i, 300 + i * 52, 700)); return { id: 't', color: '#dbc58c', width: W, height: H, edges, ed, entities: E }; };
    const w = { t: mk(1), semsaida: Object.assign(mk(), { edges: [] }), voltou: Object.assign(mk(), { c12: 1 }) }; const s = JSON.stringify([w.semsaida, w.voltou]); MapEdge.apply(w);
    const has = (a, b) => w.t.entities.filter((o) => o.id >= a && o.id < b && o.kind === 'boulder').length;
    if (has(1, 31)) out.push('fileira da borda ficou'); if (has(100, 105) !== 5) out.push('pedras soltas do Dev mudaram'); if (has(200, 214) !== 14) out.push('muro do Dev no meio do mapa editado sumiu'); if (JSON.stringify([w.semsaida, w.voltou]) !== s) out.push('mexeu em mapa sem saída ou que voltou de cópia');
    const g = JSON.stringify(gameMaps); if (MapEdge.apply(gameMaps).length || JSON.stringify(gameMaps) !== g) out.push('rodar de novo mudou o mundo'); return out;
}
function paint() {   // o relevo existe, some nas passagens e emenda entre os blocos
    const out = [], pat = (g) => { g.fillStyle = '#808080'; return '#808080'; };
    ['deserto', 'vale_gelado', 'vulcao', 'savana_dourada'].forEach((id) => {
        const m = Object.assign({}, gameMaps[id], { nobio: 1 }), draw = (x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = m.color; g.fillRect(0, 0, w, h); g.translate(-x, -y); Biomes.ground(g, m, x, y, w, h, pat); return g; };
        const big = draw(0, 0, 300, 700).getImageData(0, 0, 300, 700).data, part = draw(0, 512, 300, 188).getImageData(0, 0, 300, 188).data; let bad = 0; for (let i = 0; i < part.length; i++) if (Math.abs(part[i] - big[512 * 300 * 4 + i]) > 6) bad++; if (bad / part.length > 0.002) out.push(id + ': emenda dos blocos aparece (' + bad + ')');
        const diff = (x0, y0, x1, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * 300 + x) * 4; if (Math.abs(big[i] - big[(400 * 300 + 299) * 4]) + Math.abs(big[i + 1] - big[(400 * 300 + 299) * 4 + 1]) > 6) n++; } return n / ((x1 - x0) * (y1 - y0)); };
        if (diff(0, 100, 30, 500) < 0.15) out.push(id + ': beirada sem relevo'); if (diff(180, 200, 300, 600) > 0.01) out.push(id + ': relevo invade o meio do mapa');
    });
    return out;
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-bordas-')), port = 3500 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const enter = async () => {
        const page = await browser.newPage(); await page.route(/\/mapseam\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));   /* a emenda dos mapas tem teste próprio (emendas.js) */ page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/\[bordas\]|\[biomas\]/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); return page;
    };
    const show = (r, name) => ok(!r.length, name + (r.length ? ' (' + r.length + '): ' + r.slice(0, 12).join(' | ') : ''));
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        let page = await enter(); await page.waitForFunction(() => !window._worldHold && gameMaps.deserto && gameMaps.deserto.c12, null, { timeout: 60000 });
        const bak = (await page.evaluate(async () => (await api('/admin/worldbackups')).list)).filter((f) => f.rims); ok(bak.length === 1, 'cópia do mundo guardada antes da troca');
        const old = JSON.parse(fs.readFileSync(path.join(dir, 'backups', bak[0].file), 'utf8')).worldData;
        const r = await page.evaluate(compare, old); show(r.out, 'nada bloqueado e nada além das pedras saiu'); ok(r.count.maps >= 20 /* as cidades com planta já nascem sem esse excesso */ && r.count.after < r.count.before * 0.75, r.count.maps + ' mapas, de ' + r.count.before + ' para ' + r.count.after + ' peças');
        const w = await page.evaluate(async () => (await api('/map')).worldData); ok(Object.values(w).filter((m) => m.c12 === 2).length === r.count.maps, 'mundo gravado no servidor');
        show(await page.evaluate(rules), 'o que o Dev colocou fica, e rodar de novo não muda nada'); show(await page.evaluate(paint), 'relevo pintado na beirada, sem emenda');
        const b = await page.evaluate(async (f) => { const q = await api('/admin/worldbackups', { file: f, what: 'tudo' }); return q.ok ? 'ok' : q.error; }, bak[0].file); await page.close();
        page = await enter(); await page.waitForTimeout(8000); await page.waitForFunction(() => !window._worldHold, null, { timeout: 40000 }); const w2 = await page.evaluate(async () => (await api('/map')).worldData), n = (m) => m.entities.filter((o) => o.kind === 'boulder').length;
        ok(b === 'ok' && w2.deserto.c12 === 1 && n(w2.deserto) === n(old.deserto), 'a cópia volta com as pedras e o próximo login não refaz');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    process.exit(failed ? 1 : 0);
})();
