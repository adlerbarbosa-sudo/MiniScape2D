'use strict';
/* Teste de fumaça do MiniScape 2D: sobe o servidor numa pasta de dados temporária e confere o básico de ponta a ponta.
   Uso: node tests/smoke.js            (precisa do pacote "playwright" e do Chromium: npm i --no-save playwright && npx playwright install chromium)
   Só uma parte: node tests/smoke.js json | sqlite
   Roda duas vezes: com database.json e com STORAGE=sqlite (Node 22.5+). Sai com código 1 se algo falhar. */
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
const ADMIN_PW = 'Smoke-Teste-Forte-123';
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHOU ') + msg); if (!cond) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer(port, dir, extra) {
    const env = Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: ADMIN_PW, REG_PER_IP_HOUR: '0' }, extra || {});
    const p = spawn(process.execPath, ['server.js'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.log = () => out;
    return p;
}
async function waitUp(port) { for (let i = 0; i < 60; i++) { try { const r = await fetch('http://127.0.0.1:' + port + '/healthz'); if (r.ok) return true; } catch (e) { } await sleep(250); } return false; }
const stop = (p) => new Promise((res) => { if (p.exitCode !== null) return res(); p.once('exit', res); p.kill('SIGTERM'); setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { } }, 8000); });

async function api(port, p, body, token) {
    const H = 'http://127.0.0.1:' + port;
    const r = await fetch(H + p, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'content-type': 'application/json', Origin: H }, token ? { Authorization: 'Bearer ' + token } : {}), body: body ? JSON.stringify(body) : undefined });
    let j = {}; try { j = await r.json(); } catch (e) { } j._status = r.status; return j;
}

function unreachable(maps) {   // mapas que não dá para alcançar a partir de Lumbridge (portais e passagens pela borda)
    const edges = {}; for (const k of Object.keys(maps)) edges[k] = ((maps[k] && maps[k].entities) || []).filter((o) => o && o.destMap).map((o) => o.destMap).concat(((maps[k] && Array.isArray(maps[k].edges)) ? maps[k].edges : []).map((e) => e && e.to).filter(Boolean));
    const seen = new Set(['lumbridge']), st = ['lumbridge']; while (st.length) { for (const t of edges[st.pop()] || []) if (!seen.has(t)) { seen.add(t); st.push(t); } }
    return Object.keys(maps).filter((k) => !seen.has(k) && !/^casa/.test(k) && !maps[k].gb1);
}
async function browserLogin(page, port, user, pw) {
    await page.goto('http://127.0.0.1:' + port + '/');
    await page.fill('#auth-user', user); await page.fill('#auth-pass', pw);
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
    await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 });
}

async function run(label, extraEnv) {
    console.log('\n== ' + label);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-smoke-')), port = 3900 + Math.floor(Math.random() * 90);
    let srv = startServer(port, dir, extraEnv);
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    try {
        ok(await waitUp(port), 'servidor subiu');
        const reg = await api(port, '/api/register', { username: 'Teste1', password: 'Abacate!9x' }); ok(reg.success === true, 'registro de conta');

        // admin entra primeiro: grava o mundo padrão no servidor
        const ctxA = await browser.newContext(); const pa = await ctxA.newPage(); const errs = []; pa.on('pageerror', (e) => errs.push(e.message));
        await browserLogin(pa, port, 'Admin', ADMIN_PW);
        // o 1º login do admin monta os mapas novos e as passagens entre eles aos poucos e grava o mundo: espera ficar completo no servidor
        let wm = null; for (let i = 0; i < 40; i++) {
            await pa.waitForTimeout(1000);
            wm = await pa.evaluate(async () => { try { worldDirty = true; await saveDataNow(); const m = await api('/map'); return m && m.worldData ? m.worldData : null; } catch (e) { return null; } });
            if (wm && Object.keys(wm).length >= 80 && !unreachable(wm).length) break;
        }
        ok(wm && Object.keys(wm).length >= 80, 'admin gravou o mundo no servidor (' + (wm ? Object.keys(wm).length : 0) + ' mapas)');
        await pa.close(); const pa2 = await ctxA.newPage(); pa2.on('pageerror', (e) => errs.push(e.message)); await browserLogin(pa2, port, 'Admin', ADMIN_PW); const paRef = pa2;

        // editor de mapa: o que a visão fantasma mostra é o que entra no mapa, e desfazer devolve o mapa
        const ed = await pa2.evaluate(async () => {
            const bad = [], save = saveDataLogic; saveDataLogic = () => Promise.resolve(); buildDevEntityList(); toggleDevBuild(); const r = canvas.getBoundingClientRect(), x = Math.round(r.left + r.width * 0.4), y = Math.round(r.top + r.height * 0.6), ents = () => gameMaps[currentMap].entities;
            canvas.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y }));
            for (const el of document.querySelectorAll('.dev-ent-item')) {
                const v = el.getAttribute('onclick').split("'")[1]; if (/^(i_|portal|house_door|guild_door|paint_|rift_gate)/.test(v)) continue;   // a fenda fica com o evento, não no mapa (tests/rift.js)
                el.click(); const g = MapEdit.ghosts()[0], n = ents().length; if (!g) { bad.push(v + ': sem prévia'); continue; }
                const want = JSON.stringify([g.id, g.type, g.x, g.y, g.w, g.h, g.tk, g.kind, g.style, g.dbKey]); MapEdit.click(getCoords({ clientX: x, clientY: y }), false); if (MapLine.is(v)) { if (ents().length !== n) bad.push(v + ': colocou no primeiro clique'); MapEdit.click(getCoords({ clientX: x, clientY: y }), false); } /* cerca e muro: começo e fim */ const par = v === 'b_advhall' ? 1 : 0, o = ents()[ents().length - 1 - par];   // a Casa dos Aventureiros entra com a porta dela
                if (ents().length !== n + 1 + par || JSON.stringify([o.id, o.type, o.x, o.y, o.w, o.h, o.tk, o.kind, o.style, o.dbKey]) !== want) bad.push(v + ': diferente da prévia'); MapEdit.undo(); if (ents().length !== n) bad.push(v + ': desfazer');
            }
            const before = JSON.stringify(ents().filter((o) => o.type === 'paint')); for (const v of ['paint_grass', 'paint_water', 'paint_dirt', 'paint_stone']) { [...document.querySelectorAll('.dev-ent-item')].find((e) => e.getAttribute('onclick').includes("'" + v + "'")).click(); MapEdit.click({ x: 980, y: 800 }, false); document.dispatchEvent(new MouseEvent('mouseup')); }
            for (let i = 0; i < 4; i++) MapEdit.undo(); if (JSON.stringify(ents().filter((o) => o.type === 'paint')) !== before) bad.push('chão: desfazer não devolveu o mapa');
            toggleDevBuild(); saveDataLogic = save; return bad;
        });
        ok(ed.length === 0, 'editor de mapa: prévia igual ao que é colocado' + (ed.length ? ' -> ' + ed.slice(0, 5).join('; ') : ''));
        // chão montado em segundo plano (groundwork.js): ligado, chega à tela e sai igual ao montado na hora
        const gw = await pa2.evaluate(async () => {
            if (!GroundWork.on) return 'desligado'; const m = gameMaps[currentMap], V = { x: 512, y: 512, w: 512, h: 512 }, c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.translate(-512, -512);
            for (let i = 0; i < 200; i++) { Art.drawGround(g, m, 0, V); if (!Art.groundMissing()) break; await new Promise((r) => setTimeout(r, 40)); } if (Art.groundMissing()) return 'não chegou';
            const b = document.createElement('canvas'); b.width = b.height = 512; const q = b.getContext('2d', { willReadFrequently: true }); q.drawImage(Art.buildTile(m, 1, 1), 0, 0); const x = g.getImageData(0, 0, 512, 512).data, y = q.getImageData(0, 0, 512, 512).data; let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 40) n++;
            return n / (x.length / 4) < 0.02 ? 'ok' : 'diferente em ' + n + ' pontos';
        }); ok(gw === 'ok', 'chão em segundo plano igual ao montado na hora' + (gw === 'ok' ? '' : ': ' + gw));
        // o que o próprio jogo criou também se move, edita, copia e apaga; mapa editado fica fora dos ajustes automáticos
        const ex = await pa2.evaluate(() => {
            const bad = [], m = gameMaps[currentMap], E = () => m.entities, h = E().find((o) => o && o.type === 'house' && o.x > 60 && o.y > 60), f = E().find((o) => o && o.type === 'paint' && o.w > 80 && !String(o.id).startsWith('pkv_')), ed0 = m.ed, save = saveDataLogic; saveDataLogic = () => Promise.resolve(true);
            try {
                const at = (id) => E().find((o) => o.id === id), x = h.x, n = E().length; MapEdit.setMode('sel');
                MapEdit.setSel([h]); MapEdit.change(h, { x: x + 12, name: 'Teste' }); if (at(h.id).x !== x + 12 || at(h.id).name !== 'Teste') bad.push('editar'); MapEdit.undo(); if (at(h.id).x !== x || at(h.id).name === 'Teste') bad.push('desfazer edição');
                MapEdit.setSel([at(h.id)]); MapEdit.removeSel(); if (at(h.id) || E().length !== n - 1) bad.push('apagar'); MapEdit.undo(); if (!at(h.id) || E().length !== n) bad.push('desfazer apagar');
                MapEdit.setSel([f]); MapEdit.removeSel(); if (at(f.id)) bad.push('apagar chão'); MapEdit.undo(); if (!at(f.id)) bad.push('desfazer chão');
                MapEdit.setSel([at(h.id)]); MapEdit.copySel(); MapEdit.click({ x: 600, y: 600 }, false); const c = E()[E().length - 1]; if (E().length !== n + 1 || c.style !== h.style || c.id === h.id) bad.push('copiar'); MapEdit.undo(); if (E().length !== n) bad.push('desfazer cópia');
                if (m.ed !== 1) bad.push('mapa sem a marca de editado'); if (window.Towns && Towns.needs('lumbridge', { entities: [], ed: 1, c9: 2 })) bad.push('cidade refaria um mapa editado');
            } finally { saveDataLogic = save; if (!ed0) delete m.ed; MapEdit.setMode('put'); }
            return bad;
        });
        ok(ex.length === 0, 'editor de mapa: move, edita, copia e apaga peças do próprio jogo' + (ex.length ? ' -> ' + ex.join('; ') : ''));
        // com o Modo Construção ligado, fechar uma janela clicando fora não coloca peça no mapa
        const bm = await pa2.evaluate(() => {
            const was = isDevBuildMode, save = saveDataLogic; saveDataLogic = () => Promise.resolve(true); if (!was) toggleDevBuild();
            try {
                const n = gameMaps[currentMap].entities.length, ov = document.getElementById('custom-modal-overlay'), r = document.getElementById('gameCanvas').getBoundingClientRect(); Hub.open('daily');
                ov.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + r.height * 0.6 }));
                return { open: UIWin.isOpen(), added: gameMaps[currentMap].entities.length - n };
            } finally { if (!was) toggleDevBuild(); saveDataLogic = save; }
        });
        ok(!bm.open && bm.added === 0, 'editor: clicar fora da janela só fecha ' + JSON.stringify(bm));

        // jogador: entra, anda, troca de mapa, salva, sai e entra de novo
        const ctx = await browser.newContext(); const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message));
        await browserLogin(page, port, 'Teste1', 'Abacate!9x'); ok(true, 'login do jogador no navegador');
        const st = await page.evaluate(() => ({ maps: Object.keys(gameMaps).length, items: Object.keys(itemDB).length }));
        ok(st.maps >= 80 && st.items > 100, 'mundo carregado (' + st.maps + ' mapas, ' + st.items + ' itens)');
        await page.evaluate(() => { player.x = 700; player.y = 500; player.destX = 700; player.destY = 500; });   // ponto livre: em (640, 420) havia um objeto e o jogo empurrava o jogador no meio do save
        await page.waitForTimeout(1500);
        const saved = await page.evaluate(async () => { const ok = await saveDataNow(); return { ok, x: player.x, y: player.y }; }); ok(saved.ok === true, 'save confirmado pelo servidor');
        const me = await page.evaluate(async () => { const r = await api('/me'); return r && r.playerData ? { x: r.playerData.x, y: r.playerData.y } : null; });
        ok(me && Math.abs(me.x - saved.x) < 1 && Math.abs(me.y - saved.y) < 1, 'posição salva no servidor');
        const draw = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 10; i++) draw(); return (performance.now() - t) / 10; });
        ok(draw < 50, 'desenho de um quadro em ' + draw.toFixed(1) + ' ms');

        // pontes: a pé não se cai pela lateral (tecla e clique); em pet/montaria voadora passa por cima da água
        const br = await page.evaluate(() => {
            const m = gameMaps.rio, back = { map: currentMap, x: player.x, y: player.y }, fly = Pets.flying, out = {}; let mid = null;
            const ents = m.entities; m.entities = ents.filter((o) => o && o.type !== 'enemy' && o.type !== 'npc');   // sem bichos no caminho: o teste é só da ponte
            for (let y = 100; y < m.height - 100 && !mid; y += 10) { const xs = []; for (let x = 30; x < m.width - 30; x += 10) if (Art.isDeck(m, x, y) && Art.isDeck(m, x, y + 60)) xs.push(x); if (xs.length > 6) mid = { x: xs[xs.length >> 1], y: y + 60 }; }
            if (!mid) { m.entities = ents; return { bridge: false }; }
            const put = () => { currentMap = 'rio'; player.x = player.destX = mid.x; player.y = player.destY = mid.y; player.pendingAutoAction = null; }, wet = () => Art.isWater(m, player.x, player.y);
            try {
                Pets.flying = () => false;
                put(); keys.a = true; for (let i = 0; i < 200; i++) update(); keys.a = false; out.key = wet();
                put(); player.destX = mid.x - 300; for (let i = 0; i < 200; i++) update(); out.click = wet();
                put(); player.destY = m.height - 200; for (let i = 0; i < 600; i++) update(); out.exit = Math.abs(player.y - (m.height - 200)) < 40;
                Pets.flying = () => true; put(); keys.a = true; for (let i = 0; i < 200 && !wet(); i++) update(); keys.a = false; out.fly = wet();
            } finally { keys.a = false; Pets.flying = fly; m.entities = ents; currentMap = back.map; player.x = player.destX = back.x; player.y = player.destY = back.y; }
            return Object.assign(out, { bridge: true });
        });
        ok(br.bridge && !br.key && !br.click && br.exit, 'ponte: a pé não cai na água e sai pela ponta ' + JSON.stringify(br)); ok(br.fly === true, 'ponte: voando passa por cima da água');

        // janelas: tamanho fixo entre abas, cabem na tela, clique fora fecha e manda andar; rodapé da árvore não pisca
        const old = page.viewportSize(), rect = () => page.evaluate(() => { const r = document.getElementById('custom-modal-box').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); });
        for (const [w, h] of [[1100, 640], [2560, 1300]]) {
            await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300);
            const rs = []; for (const t of ['daily', 'special', 'ach', 'map', 'emote']) { await page.evaluate((x) => Hub.open(x), t); rs.push(await rect()); }
            ok(new Set(rs.map(String)).size === 1 && rs[0][0] >= 0 && rs[0][1] >= 0 && rs[0][2] <= w && rs[0][3] <= h, 'janela do Diário fixa e inteira na tela em ' + w + 'x' + h + ' ' + rs[0]);
            await page.evaluate(() => { currentMap = 'lumbridge'; player.x = player.destX = 700; player.y = player.destY = 500; });
            await page.mouse.click(rs[0][0] - 25, Math.round(h * 0.6));
            const cl = await page.evaluate(() => ({ open: UIWin.isOpen(), walk: player.destX !== 700 || player.destY !== 500 })); ok(!cl.open && cl.walk, 'clicar fora fecha a janela e anda ' + JSON.stringify(cl));
            await page.evaluate(() => SkillTree.open()); await page.waitForTimeout(400);
            const tr = await page.evaluate(() => new Promise((res) => {
                let n = 0; const mo = new MutationObserver((m) => { n += m.length; }); mo.observe(document.getElementById('sk-ft'), { childList: true, subtree: true });
                const v = document.getElementById('sk-view').getBoundingClientRect(), out = [...document.querySelectorAll('#sk-world .sk-n')].filter((e) => { const r = e.getBoundingClientRect(); return r.top < v.top - 1 || r.bottom > v.bottom + 1 || r.left < v.left - 1 || r.right > v.right + 1; }).length;
                setTimeout(() => { mo.disconnect(); res({ out, n }); }, 2000);
            }));
            ok(tr.out === 0 && tr.n === 0, 'árvore inteira visível e rodapé parado ' + JSON.stringify(tr)); await page.keyboard.press('Escape');
        }
        await page.setViewportSize(old);

        // multiplayer: os dois no mesmo mapa se enxergam
        for (const p of [paRef, page]) await p.evaluate(() => { currentMap = 'lumbridge'; player.x = 700; player.y = 500; player.destX = 700; player.destY = 500; });
        await page.waitForTimeout(2500);
        const sees = await page.evaluate(() => Object.keys(otherPlayers)); ok(sees.includes('Admin'), 'jogador vê o admin no mapa');
        const hosts = [await paRef.evaluate(() => isMapHost), await page.evaluate(() => isMapHost)]; ok(hosts.filter(Boolean).length === 1, 'exatamente um host no mapa');

        // conteúdo: missões e portais
        const c = await page.evaluate(() => {
            const out = []; const npcs = new Set(), mobs = new Set(), edges = {};
            for (const k of Object.keys(gameMaps)) { edges[k] = (Array.isArray(gameMaps[k].edges) ? gameMaps[k].edges : []).map((e) => e && e.to).filter(Boolean); for (const o of (gameMaps[k].entities || [])) { if (!o) continue; if (o.dbKey) (o.type === 'enemy' ? mobs : npcs).add(o.dbKey); if (o.destMap) { if (!gameMaps[o.destMap] && !/^casa/.test(o.destMap)) out.push('portal ' + k + ' -> ' + o.destMap); else edges[k].push(o.destMap); } } }
            const ids = new Set((window.Story ? Story.QUESTS : []).map((q) => q.id));
            for (const q of (window.Story ? Story.QUESTS : [])) {
                if (!npcs.has(q.giver)) out.push(q.id + ': NPC ' + q.giver);
                if (q.obj.type === 'kill' && !mobs.has(q.obj.mob)) out.push(q.id + ': monstro ' + q.obj.mob);
                if (q.obj.type === 'talk' && !npcs.has(q.obj.npc)) out.push(q.id + ': NPC ' + q.obj.npc);
                if (q.obj.type === 'have' && !itemDB[q.obj.item]) out.push(q.id + ': item ' + q.obj.item);
                if (typeof q.req === 'string' && !ids.has(q.req)) out.push(q.id + ': requisito ' + q.req);
                ((q.reward && q.reward.items) || []).forEach(([n]) => { if (!itemDB[n]) out.push(q.id + ': recompensa ' + n); });
            }
            const seen = new Set(['lumbridge']), st = ['lumbridge']; while (st.length) { for (const t of edges[st.pop()] || []) if (!seen.has(t)) { seen.add(t); st.push(t); } }
            Object.keys(gameMaps).forEach((k) => { if (!seen.has(k) && !/^casa/.test(k) && !gameMaps[k].gb1) out.push('mapa inalcançável: ' + k); });
            return { n: ids.size, out };
        });
        ok(c.n >= 80 && !c.out.length, 'conteúdo: ' + c.n + ' missões da história, ' + (c.out.length ? c.out.slice(0, 8).join('; ') : 'sem referência quebrada'));

        // sessão única: um novo login derruba o anterior
        const l2 = await api(port, '/api/login', { username: 'Teste1', password: 'Abacate!9x' }); ok(!!l2.token, 'segundo login');
        await page.waitForTimeout(1500);
        const dead = await page.evaluate(() => { try { return !!_sessionDead; } catch (e) { return null; } }); ok(dead === true, 'sessão antiga derrubada');

        // mundo em cache: com a etiqueta certa o login não traz o mundo
        const l3 = await api(port, '/api/login', { username: 'Teste1', password: 'Abacate!9x', wtag: l2.wtag }); ok(l3.cached === true && !l3.worldData, 'login com mundo em cache');

        ok(!errs.length, 'sem erros de JavaScript na página' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
        await ctx.close(); await ctxA.close();

        // reinício: contas e sessão continuam
        await stop(srv); srv = startServer(port, dir, extraEnv); ok(await waitUp(port), 'servidor voltou depois de reiniciar');
        const s2 = await api(port, '/api/sync', { x: 100, y: 100, map: 'lumbridge' }, l3.token); ok(s2._status === 200, 'sessão válida depois de reiniciar');
        const s1 = await api(port, '/api/sync', { x: 100, y: 100, map: 'lumbridge' }, l2.token); ok(s1._status === 401 && s1.code === 'session_replaced', 'sessão derrubada continua derrubada');
    } catch (e) { ok(false, 'erro: ' + (e && e.stack || e)); console.log(srv.log().slice(-2000)); }
    finally { await browser.close(); await stop(srv); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
}

function unitTests() {
    console.log('\n== missões especiais (entrega)');
    const createSQ = require(path.join(ROOT, 'specialquests'));
    const db = { users: { Ana: { playerData: { inventory: [{ name: 'Logs', qty: 12 }], bank: [{ name: 'Logs', qty: 50 }] } } }, specialQuests: {}, specialClaims: {}, specialProg: {} };
    const sq = createSQ({ getDB: () => db, extras: { giveMail: () => 'm1' }, sec: { slog() { }, knownItem: () => true }, markDirty() { }, giftLog() { } });
    db.specialQuests.qabcde = { id: 'qabcde', name: 'Lenha', type: 'deliver', item: 'Logs', n: 10, active: true, max: 0, reward: { item: 'Coins', qty: 5 } };
    ok(sq.claim('Ana', { id: 'qabcde' }).ok === true, 'resgate com 12 na mochila');
    const pd = { inventory: [{ name: 'Logs', qty: 12 }] }; ok(sq.checkTake('Ana', pd) === 10 && pd.inventory[0].qty === 2, 'servidor tira os 10 se o cliente não tirou');
    db.specialClaims = {}; db.users.Ana.playerData.inventory = [{ name: 'Logs', qty: 12 }]; sq.claim('Ana', { id: 'qabcde' });
    const pd2 = { inventory: [{ name: 'Logs', qty: 2 }] }; ok(sq.checkTake('Ana', pd2) === 0 && pd2.inventory[0].qty === 2, 'cliente honesto não perde nada a mais');
    db.specialClaims = {}; db.users.Ana.playerData.inventory = []; ok(!sq.claim('Ana', { id: 'qabcde' }).ok, 'itens só no banco não valem');
}

(async () => {
    const only = process.argv[2];   // 'json' ou 'sqlite' roda só uma das partes
    unitTests();
    if (only !== 'sqlite') await run('banco JSON');
    const [maj, min] = process.versions.node.split('.').map(Number);
    if (only === 'json') { /* só JSON */ } else if (maj > 22 || (maj === 22 && min >= 5)) await run('banco SQLite', { STORAGE: 'sqlite' }); else console.log('\n(SQLite pulado: precisa de Node 22.5+)');
    console.log(failed ? '\n' + failed + ' verificação(ões) falharam' : '\nTudo certo');
    process.exit(failed ? 1 : 0);
})();
