'use strict';
/* Teste das cidades (public/towns.js). Uso: node tests/cities.js   (precisa do playwright, como o smoke.js)
   Confere, em cada cidade remodelada: tudo que o jogador usa é alcançável a pé, moradores presentes, rotas de passeio livres,
   o que foi posto à mão não fica por cima da cidade nova (passagens, moradores e portas ficam), rodar de novo não muda nada e o admin grava o resultado no servidor. Sai com código 1 se algo falhar. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function inPage() {   // roda no navegador
    const out = []; const world = () => { const w = buildDefaultWorld(); try { Content.placeInWorld(w); } catch (e) { out.push('mundo: ' + e.message); } return w; };
    const names = (m) => m.entities.filter((o) => o.type === 'npc').map((o) => o.name);
    const w = world(), before = {}; Object.keys(Towns.H).forEach((k) => { if (w[k]) before[k] = { npcs: names(w[k]), types: w[k].entities.reduce((a, o) => { a[o.type] = (a[o.type] || 0) + 1; return a; }, {}), portals: w[k].entities.filter((o) => o.type === 'portal').length }; });
    // coisas do Dev no meio das ruas e casas novas, e uma porta de casa de jogador
    const D = Date.now() * 100, dev = [
        { id: D + 1, type: 'house', style: 'cottage', name: 'Casa do Dev', x: 900, y: 560, w: 182, h: 168, active: true }, { id: D + 2, type: 'decor', kind: 'statue', name: 'Estátua do Dev', x: 400, y: 660, w: 52, h: 96, active: true },
        { id: D + 3, type: 'npc', dbKey: 'guide_npc', name: 'NPC do Dev', x: 380, y: 520, w: 30, h: 44, active: true }, { id: D + 4, type: 'paint', name: 'Chão', color: '#7f8c8d', x: 100, y: 100, w: 40, h: 40, active: true }];
    w.lumbridge.entities.push(...dev.map((o) => Object.assign({}, o)));
    const h0 = w.lumbridge.entities.find((o) => o.type === 'house' && o.style === 'cottage'); w.lumbridge.entities.push({ id: D + 5, type: 'house_door', name: 'Casa', owner: 'Teste1', x: Math.round(h0.x + 91 - 22), y: h0.y + h0.h - 44, w: 44, h: 44, active: true });
    w.lumbridge.entities.push({ id: D + 6, type: 'portal', name: 'Passagem do Dev', x: 300, y: 900, w: 64, h: 64, destMap: 'floresta', destX: 300, destY: 300, active: true });
    const raw = JSON.stringify(w), plots = w.lumbridge.entities.filter((o) => o.type === 'farm_plot').map((o) => o.id).sort();
    const warn = [], done = Towns.apply(w, warn).map((d) => d.id); warn.forEach((x) => out.push('aviso: ' + x));
    const L = w.lumbridge.entities; [3, 5, 6].forEach((i) => { if (!L.some((o) => o.id === D + i)) out.push('sumiu morador, porta ou passagem do Dev: ' + i); }); [1, 2, 4].forEach((i) => { if (L.some((o) => o.id === D + i)) out.push('peça antiga ficou por cima da cidade nova: ' + i); });
    // cidade que já estava na versão 1 (misturada com peças antigas, editada ou não): refeita do mapa original; depois disso, o que o admin edita fica
    const w1 = JSON.parse(raw), mix = JSON.parse(JSON.stringify(w.lumbridge)); mix.c9 = 1; mix.ed = 1; mix.entities.push(Object.assign({}, dev[1])); w1.lumbridge = mix; const noBase = JSON.stringify(mix); Towns.apply({ lumbridge: w1.lumbridge }, []); if (JSON.stringify(w1.lumbridge) !== noBase) out.push('sem a cópia original a cidade não podia mudar');
    const one = { lumbridge: mix }; Towns.apply(one, [], { lumbridge: JSON.parse(raw).lumbridge }); const R = one.lumbridge; if (R.c9 !== Towns.VER || R.ed || R.width !== w.lumbridge.width || R.entities.some((o) => o.id === D + 2) || !R.entities.some((o) => o.id === D + 5) || !R.entities.some((o) => o.id === D + 6)) out.push('cidade misturada não foi refeita direito');
    R.ed = 1; R.entities.push({ id: D + 9, type: 'decor', kind: 'statue', x: 500, y: 500, w: 52, h: 96, active: true }); const mine = JSON.stringify(R); Towns.apply(one, [], { lumbridge: JSON.parse(raw).lumbridge }); if (JSON.stringify(one.lumbridge) !== mine) out.push('mexeu no que o admin editou depois');
    // chafariz no meio da praça, dos dois lados
    ['lumbridge', 'sol_poente', 'corvalia', 'silvaluz'].forEach((id) => { const E = w[id].entities, f = E.find((o) => o.kind === 'fountain'), c = f && f.x + f.w / 2, y = f && f.y + f.h * 0.7, p = f && E.some((o) => o.type === 'paint' && o.w > 400 && o.h > 180 && Math.abs(o.x + o.w / 2 - c) < 12 && Math.abs(o.y + o.h / 2 - y) < o.h * 0.2); if (!p) out.push(id + ': chafariz fora do meio da praça'); });
    if (JSON.stringify(L.filter((o) => o.type === 'farm_plot').map((o) => o.id).sort()) !== JSON.stringify(plots)) out.push('canteiros de Aldeburgo trocaram de id');
    const door = L.find((o) => o.id === D + 5); if (!L.some((h) => h.type === 'house' && door.x + 22 > h.x && door.x + 22 < h.x + h.w && Math.abs(door.y + 44 - h.y - h.h) < 6)) out.push('porta de casa ficou sem casa');
    const again = JSON.stringify(w); if (Towns.apply(w, []).length || JSON.stringify(w) !== again) out.push('rodar de novo mudou o mundo');
    const SKIP = ['ground_item', 'fishing_spot', 'farm_plot', 'rift_gate', 'rift_next', 'portal', 'fire', 'paint', 'enemy', 'npc', 'house_door'];
    done.forEach((id) => {
        const m = w[id], W = m.width, H = m.height, C = 10, cols = W / C | 0, rows = H / C | 0, g = new Uint8Array(cols * rows); const boxes = [];
        m.entities.forEach((o) => { if (!o.active || SKIP.includes(o.type)) return; const h = getHitbox(o); if (!h) return; boxes.push([h, o]); for (let y = Math.max(0, Math.floor((h.y - 11) / C)); y <= Math.min(rows - 1, Math.floor((h.y + h.h + 11) / C)); y++) for (let x = Math.max(0, Math.floor((h.x - 11) / C)); x <= Math.min(cols - 1, Math.floor((h.x + h.w + 11) / C)); x++) g[y * cols + x] = 1; });
        const e0 = m.edges[0], c0 = (e0.a + e0.b) / 2, st = e0.d === 'w' ? [15, c0] : e0.d === 'e' ? [W - 15, c0] : e0.d === 'n' ? [c0, 15] : [c0, H - 15];
        const seen = new Uint8Array(cols * rows), q = [(st[1] / C | 0) * cols + (st[0] / C | 0)]; if (g[q[0]]) out.push(id + ': entrada bloqueada'); seen[q[0]] = 1;
        while (q.length) { const i = q.pop(), x = i % cols, y = i / cols | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => { const a = x + d[0], b = y + d[1]; if (a < 0 || b < 0 || a >= cols || b >= rows) return; const j = b * cols + a; if (!g[j] && !seen[j]) { seen[j] = 1; q.push(j); } }); }
        const reach = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0 / C | 0); y <= Math.min(rows - 1, y1 / C | 0); y++) for (let x = Math.max(0, x0 / C | 0); x <= Math.min(cols - 1, x1 / C | 0); x++) if (seen[y * cols + x]) return true; return false; };
        m.edges.forEach((e) => { const c = (e.a + e.b) / 2; for (const k of [e.a + 24, c, e.b - 24]) { const p = e.d === 'w' ? [15, k] : e.d === 'e' ? [W - 15, k] : e.d === 'n' ? [k, 15] : [k, H - 15]; if (!reach(p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5)) out.push(id + ': passagem para ' + e.to + ' bloqueada em ' + Math.round(k)); } });
        if (m.spawn && !reach(m.spawn.x - 5, m.spawn.y - 5, m.spawn.x + 5, m.spawn.y + 5)) out.push(id + ': ponto de chegada bloqueado');
        m.entities.forEach((o) => {
            const nm = id + ': ' + (o.name || o.type);
            if (['npc', 'portal', 'farm_plot', 'house_door', 'rift_gate', 'enemy'].includes(o.type) && !reach(o.x - 10, o.y, o.x + o.w + 10, o.y + o.h + 20)) out.push(nm + ' (' + o.type + ') fora de alcance em ' + o.x + ',' + o.y);
            if (['bank', 'furnace', 'anvil', 'cauldron', 'enchant_table'].includes(o.type) && !reach(o.x, o.y + o.h, o.x + o.w, o.y + o.h + 25)) out.push(nm + ' sem acesso pela frente');
            if (o.type === 'house' && !['castle', 'watchtower'].includes(o.style) && !reach(o.x + o.w * 0.2, o.y + o.h, o.x + o.w * 0.8, o.y + o.h + 40)) out.push(nm + ' sem acesso pela frente em ' + o.x + ',' + o.y);
            if (o.type === 'npc') { const f = [o.x + o.w / 2, o.y + o.h]; const hit = boxes.find(([h]) => f[0] > h.x - 4 && f[0] < h.x + h.w + 4 && f[1] - 6 > h.y - 4 && f[1] - 6 < h.y + h.h + 4); if (hit) out.push(nm + ' dentro de ' + (hit[1].name || hit[1].type)); }
            if (o.walk) { const p = o.walk.split(';').map((s) => s.split(',').map(Number)); p.concat([p[0]]).forEach((b, i, L2) => { if (!i) return; const a = L2[i - 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8) || 1; let bad = null; for (let k = 0; k <= n && !bad; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; const h = boxes.find(([q2]) => x > q2.x - 6 && x < q2.x + q2.w + 6 && y - 4 > q2.y - 4 && y - 4 < q2.y + q2.h + 4); if (h) bad = [Math.round(x), Math.round(y), h[1].kind || h[1].style || h[1].type]; } if (bad) out.push(nm + ': rota bate em ' + bad.join(' ')); }); }
            if (o.type === 'npc' && !npcDB[o.dbKey] && !/marlene|estivador/.test(o.dbKey)) out.push(nm + ' sem cadastro: ' + o.dbKey);
        });
        const now = names(m), miss = before[id].npcs.filter((n) => !now.includes(n)); if (miss.length) out.push(id + ': moradores que sumiram: ' + miss.join(', '));
        if (new Set(now).size !== now.length) out.push(id + ': morador repetido');
        const t = m.entities.reduce((a, o) => { a[o.type] = (a[o.type] || 0) + 1; return a; }, {}); ['bank', 'portal', 'fishing_spot', 'farm_plot', 'furnace', 'anvil', 'cauldron', 'enchant_table', 'enemy'].forEach((k) => { if (Math.min(before[id].types[k] || 0, k === 'bank' ? 1 : 99) > (t[k] || 0)) out.push(id + ': ' + k + ' de ' + before[id].types[k] + ' para ' + (t[k] || 0)); });
        const ids = m.entities.map((o) => String(o.id)); if (new Set(ids).size !== ids.length) out.push(id + ': ids repetidos');
        // boca de cada píer: nada sólido na frente (60 px livres), senão quem está em cima não consegue voltar para a cidade a pé
        ({ porto_mares: [[300, 1240, 90, 100], [845, 1240, 110, 100]] }[id] || []).forEach(([x, y, w2, h2]) => boxes.forEach(([h, o]) => { const l = Math.max(x, h.x), r2 = Math.min(x + w2, h.x + h.w); if (h.y < y + h2 && h.y + h.h > y && r2 > l && Math.max(l - x, x + w2 - r2) < 60) out.push(id + ': ' + (o.name || o.kind) + ' fecha a boca do píer em ' + x); }));
        // casas não podem se sobrepor
        const hs = m.entities.filter((o) => o.type === 'house').map((o) => [getHitbox(o), o]); hs.forEach((a, i) => hs.slice(i + 1).forEach((b) => { if (a[0].x < b[0].x + b[0].w - 2 && a[0].x + a[0].w - 2 > b[0].x && a[0].y < b[0].y + b[0].h && a[0].y + a[0].h > b[0].y) out.push(id + ': ' + a[1].name + ' em cima de ' + b[1].name); }));
    });
    return { done, out };
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-cidades-')), port = 3700 + Math.floor(Math.random() * 90);
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch();
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + port + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));  page.on('console', (m) => { if (/cidades|packauto/.test(m.text())) console.log('         ' + m.text().slice(0, 300)); });
        await page.goto('http://127.0.0.1:' + port + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW);
        await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 });
        const r = await page.evaluate(inPage); r.out.forEach((x) => console.log('         ' + x));
        ok(r.done.length >= 12, 'cidades remodeladas: ' + r.done.length); ok(!r.out.length, 'cidades sem problemas (' + r.out.length + ')');
        let saved = []; for (let i = 0; i < 25 && saved.length < 13; i++) { await page.waitForTimeout(1000); saved = await page.evaluate(async () => { const m = await api('/map'); const w = (m && m.worldData) || {}; return Object.keys(w).filter((k) => w[k].c9); }); }
        ok(saved.length === 13, 'mundo gravado no servidor com as cidades novas (' + saved.length + ' de 13)' + (saved.length === 13 ? '' : ' faltou: ' + await page.evaluate((sv) => Object.keys(Towns.H).filter((k) => !sv.includes(k)).map((k) => k + ' local=' + (gameMaps[k] ? 'c9:' + gameMaps[k].c9 : 'não existe')).join(', '), saved)));
        const pier = await page.evaluate(() => { const L = gameMaps.porto_aurora.entities.filter((o) => o.type === 'paint'), at = (o) => o.x <= 200 && o.x + o.w >= 480 && o.y <= 715 && o.y + o.h >= 716; const p = L.findIndex((o) => o.color === '#7a5a3a' && at(o)), w = L.map((o) => o.color === '#3498db' && at({ x: o.x, y: o.y, w: Math.max(o.w, 480), h: o.h })).lastIndexOf(true); return p > w; });
        ok(pier, 'píer de madeira de Porto Aurora por cima da água');
        const moved = await page.evaluate(async () => { currentMap = 'lumbridge'; player.x = 1000; player.y = 1300; player.destX = 1000; player.destY = 1300; const pos = () => gameMaps.lumbridge.entities.filter((o) => o.walk || o.vv).map((o) => o.id + ':' + o.x + ',' + o.y).join(' '); const a = pos(); for (let i = 0; i < 60; i++) { await new Promise((r2) => setTimeout(r2, 500)); if (a && pos() !== a) return true; } return false; });
        // o laço do jogo engole erros de desenho; aqui cada casa e enfeite das cidades é desenhado direto, em dois momentos da animação
        const bad = await page.evaluate(async () => {
            const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d'), out = new Set(), seen = new Set();
            for (const id of Object.keys(Towns.H)) for (const o of (gameMaps[id] ? gameMaps[id].entities : [])) {
                if (o.type !== 'house' && o.type !== 'decor') continue; const k = [o.style || o.kind, o.v, o.sign].join('/'); if (seen.has(k)) continue; seen.add(k);
                for (const t of [1.3, 7.9]) { try { g.setTransform(1, 0, 0, 1, 60 - o.x, 60 - o.y); if (o.type === 'house') Art.drawBuilding(g, o, t); else Art.drawDecor(g, o, t); } catch (e) { out.add(k + ': ' + e.message); } }
                if (seen.size % 6 === 0) await new Promise((r2) => requestAnimationFrame(r2));
            }
            return { n: seen.size, out: [...out] };
        });
        ok(bad.n > 30 && !bad.out.length, 'casas e enfeites desenham sem erro (' + bad.n + ' tipos)' + (bad.out.length ? ': ' + bad.out.slice(0, 5).join(' | ') : ''));
        ok(moved, 'moradores passeiam'); ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
        // cópia do mundo antigo e volta: só as cidades, sem remodelar de novo no próximo login
        const back = await page.evaluate(async () => {
            const l = await api('/admin/worldbackups'), f = (l.list || []).find((x) => x.cities); if (!f) return 'sem cópia'; const a = (await api('/map')).worldData, r = await api('/admin/worldbackups', { file: f.file, what: 'cidades' }); if (!r.ok) return r.error;
            const b = (await api('/map')).worldData, bad = await api('/admin/worldbackups', { file: '../database.json', what: 'tudo' });
            return a.vila_real.width > 2000 && b.vila_real.width === 1800 && b.vila_real.c9x === 1 && !Towns.needs('vila_real', b.vila_real) && Object.keys(a).length === Object.keys(b).length && b.casa.entities.find((o) => o.destMap === 'lumbridge').destY === 800 && !bad.ok ? 'ok' : 'mapas: ' + b.vila_real.width + ' ' + b.vila_real.c9x;
        });
        ok(back === 'ok', 'cópia do mundo antigo e volta das cidades' + (back === 'ok' ? '' : ': ' + back));
        // mundo inteiro: volta para a cópia antiga, depois para o mundo com as cidades novas, depois para a antiga de novo; e o login seguinte não remodela
        const full = await page.evaluate(async () => {
            const list = async () => (await api('/admin/worldbackups')).list, world = async () => (await api('/map')).worldData, old = (await list()).find((x) => x.cities).file;
            const newer = (await list()).filter((x) => !x.cities)[0].file;   // guardada pela própria volta das cidades: tem as cidades novas
            let r = await api('/admin/worldbackups', { file: newer, what: 'tudo' }); if (!r.ok) return r.error; let w = await world(); if (!(w.vila_real.width > 2000 && w.vila_real.c9 > 0 && !w.vila_real.c9x)) return 'não voltou para as cidades novas';
            const n = r.maps; if (Object.keys(w).length !== n) return 'mapas ' + Object.keys(w).length + ' de ' + n;
            await api('/admin/worldbackups', { file: old, what: 'cidades' }); r = await api('/admin/worldbackups', { file: old, what: 'tudo' }); if (!r.ok) return r.error; w = await world();
            const need = Object.keys(Towns.H).filter((id) => w[id] && Towns.needs(id, w[id])); return w.vila_real.width === 1800 && Object.keys(w).length === r.maps && !need.length ? 'ok' : 'largura ' + w.vila_real.width + ', seriam remodeladas: ' + need.join(',');
        });
        ok(full === 'ok', 'volta do mundo inteiro, ida e volta' + (full === 'ok' ? '' : ': ' + full));
        const again = await browser.newPage(); await again.goto('http://127.0.0.1:' + port + '/'); await again.fill('#auth-user', 'Admin'); await again.fill('#auth-pass', PW); await again.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await again.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); await again.waitForTimeout(9000);
        const w2 = await again.evaluate(async () => { const w = (await api('/map')).worldData; return [w.vila_real.width, w.lumbridge.width]; }); ok(w2[0] === 1800 && w2[1] === 2000, 'depois de voltar, o login do admin não remodela de novo (' + w2.join(', ') + ')');
    } catch (e) { ok(false, 'exceção: ' + e.message); } finally { await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    process.exit(failed ? 1 : 0);
})();
