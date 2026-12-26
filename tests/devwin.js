'use strict';
/* Teste das janelas soltas do painel Dev (public/devwin.js) e da grade de mapas. Uso: node tests/devwin.js   (precisa do playwright, como o smoke.js; SHOTS=pasta grava fotos) */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-dev-')), port = 4000 + Math.floor(Math.random() * 900), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const open = async (opt) => { const page = await (await browser.newContext(opt)).newPage(); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/Draw Error|\[MiniScape\]/.test(m.text())) errs.push(m.text().slice(0, 200)); }); await page.goto(base + '/'); await page.waitForTimeout(400); return page; };
    const ready = (page) => page.waitForFunction(() => { try { return !!currentUser && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold && !!document.getElementById('hf-btn'); } catch (e) { return false; } }, null, { timeout: 40000 });
    try {
        for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const A = await open({ viewport: { width: 1600, height: 900 } }), shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await A.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        await A.fill('#auth-user', 'Admin'); await A.fill('#auth-pass', PW); await A.keyboard.press('Enter'); await ready(A); await A.waitForTimeout(1200);
        await A.evaluate(() => { switchMap('vila_real', 1200, 1000); ensurePlayerFree(); Env.setDebugFrac(0.5); }); await A.waitForTimeout(400);
        const win = (id) => '.dev-win[data-part="' + id + '"]', rect = (q) => A.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }, q);
        const vis = (q) => A.evaluate((q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, q), at = () => A.evaluate(() => [player.x, player.y, player.destX, player.destY].map(Math.round).join()), sub = (n) => A.click('.dev-sub-btn:text-is("' + n + '")');
        const drag = async (x, y, X, Y) => { await A.mouse.move(x, y); await A.mouse.down(); await A.mouse.move((x + X) / 2, (y + Y) / 2, { steps: 3 }); await A.mouse.move(X, Y, { steps: 3 }); await A.mouse.up(); };
        const font = () => A.evaluate(() => { const S = [...document.querySelectorAll('#map-grid-ui span')], z = (e) => { let k = 1; for (; e; e = e.parentElement) k *= +getComputedStyle(e).zoom || 1; return k; }, k = z(S[0]); return { min: Math.min(...S.map((s) => parseFloat(s.style.fontSize))) * k, med: S.map((s) => parseFloat(s.style.fontSize)).sort((a, b) => a - b)[S.length >> 1] * k, cut: S.filter((s) => s.scrollWidth > s.clientWidth + 1 || s.offsetHeight > s.parentNode.clientHeight).map((s) => s.textContent) }; });
        const inside = (r, w = 1600, h = 900) => r[0] >= 0 && r[1] >= 0 && r[2] <= w && r[3] <= h;

        await A.click('#btn-dev'); await sub('Mundos'); await A.waitForTimeout(300); let f = await font();
        ok(f.min >= 12 && f.med >= 14 && !f.cut.length, 'grade no painel: letra de ' + f.min.toFixed(1) + ' a mais px, nenhum nome cortado ' + f.cut); await shot('1-painel');
        ok(await A.evaluate(() => { const g = document.getElementById('map-grid-ui'), a = g.querySelector('.active-tile').getBoundingClientRect(), b = g.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom; }), 'grade abre no mapa em que o personagem está');

        ok(await A.evaluate(() => !document.querySelector('#dev-map-manager a') && typeof installCatalogWorld === 'undefined') && (await fetch(base + '/catalogo.html')).status === 404, 'Mundos não troca mapas prontos e o catálogo antigo não existe mais');
        const px = await A.evaluate(async () => { const r = await api('/admin/events', { k: 'pixel', on: false }), k = window.EventToggles; window.EventToggles = Object.assign({}, k, { pixel: false }); const on = PX.on(); window.EventToggles = k; return [r.ok, on, /pixel art/i.test(document.getElementById('ev-list').textContent)]; }); ok(!px[0] && px[1] && !px[2], 'o pixel art é permanente: sem chave, e um pedido ou aviso antigo não desliga ' + px);

        /* soltar: o que foi digitado vai junto; o painel mostra o aviso; as outras partes seguem no lugar */
        await A.fill('#cur-map-name', 'Nome pela metade'); await A.click('#dw-gridbar button'); await A.waitForTimeout(200); ok(await vis(win('map-grid-ui') + ' .map-tile') && await A.inputValue('#cur-map-name') === 'Nome pela metade', 'a grade sai sozinha e o resto de Mundos fica igual');
        const f2 = await font(); ok(f2.med > f.med && !f2.cut.length, 'na janela a letra é maior: ' + f.med.toFixed(1) + ' > ' + f2.med.toFixed(1) + ' ' + f2.cut); await shot('2-solta');
        await A.click('#tab-dev > .dw-bar button'); ok(await A.inputValue('#cur-map-name') === 'Nome pela metade' && await vis('#tab-dev .dw-ph.active') && !(await vis('#tab-dev > .dw-bar')), 'soltar Mundos leva o texto e deixa o aviso no lugar');
        await sub('Importar'); await A.fill('#dev-import-code', '{"meio":'); await A.click('#tab-dev > .dw-bar button'); await sub('Itens'); await A.fill('#di-desc', 'texto'); await sub('Importar');
        ok(await A.inputValue('#dev-import-code') === '{"meio":' && await A.evaluate(() => DevWin.out().length) === 3, 'voltar à aba de uma parte solta não apaga o que está nela');
        await A.click(win('dev-import') + ' [data-dw=x]'); await sub('Colocar'); await sub('Importar'); ok(await A.inputValue('#dev-import-code') === '{"meio":' && await A.evaluate(() => { const e = document.getElementById('dev-import'); return e.parentNode.id === 'tab-dev' && !document.querySelector('#tab-dev > .dw-ph[class*=active]') && e.previousElementSibling.id === 'dev-players'; }), 'fechar devolve ao mesmo lugar, com o texto');
        await A.click(win('dev-map-manager') + ' [data-dw=x]');

        /* arrastar e mudar o tamanho, sem mexer no personagem e sem sair da tela */
        const G = win('map-grid-ui'), p0 = await at(); let r = await rect(G); await drag(r[0] + 200, r[1] + 18, r[0] + 260, r[1] + 58); let r2 = await rect(G); ok(r2[0] === r[0] + 60 && r2[1] === r[1] + 40, 'arrasta pelo título ' + r + ' > ' + r2);
        await drag(r2[2] - 6, r2[3] - 6, r2[2] + 114, r2[3] + 44); r = await rect(G); ok(r[2] === r2[2] + 120 && r[3] === r2[3] + 50, 'o canto muda o tamanho ' + r); const f3 = await font(); ok(f3.med > f2.med && !f3.cut.length, 'a letra cresce com a janela: ' + f2.med.toFixed(1) + ' > ' + f3.med.toFixed(1));
        await drag(r[0] + 2, r[1] + 200, r[0] - 40, r[1] + 200); r2 = await rect(G); ok(r2[0] === r[0] - 42 && r2[2] === r[2], 'a borda esquerda também ' + r + ' > ' + r2);
        for (const [X, Y] of [[-500, -500], [3000, 2000], [800, 1800], [5, 5]]) { r = await rect(G); await drag(r[0] + 200, r[1] + 18, X, Y); r = await rect(G); if (!inside(r)) break; } ok(inside(r), 'jogada para fora, fica inteira na tela ' + r);
        await A.setViewportSize({ width: 1000, height: 620 }); await A.waitForTimeout(150); r2 = await rect(G); ok(inside(r2, 1000, 620), 'navegador menor: continua inteira ' + r2); await A.setViewportSize({ width: 1600, height: 900 }); await A.waitForTimeout(150); ok(String(await rect(G)) === String(r), 'navegador grande de novo: volta ao tamanho escolhido ' + await rect(G));
        const g0 = await A.evaluate(() => { const g = document.getElementById('map-grid-ui'); return g.scrollLeft; }); await drag(r[0] + 400, r[1] + 300, r[0] + 250, r[1] + 300); ok(await A.evaluate(() => document.getElementById('map-grid-ui').scrollLeft) > g0 && !(await A.evaluate(() => UIWin.isOpen())), 'arrastar a grade passeia pelo mundo');

        /* teclado: o que se digita na janela é da janela */
        await sub('Itens'); await A.click('#tab-dev > .dw-bar button'); await A.click('#di-desc'); await A.fill('#di-desc', ''); const tab0 = await A.evaluate(() => document.querySelector('.active-tab').id);
        await A.keyboard.type('wasd ihcrkjmbotu 12qefgz'); await A.keyboard.press('ArrowLeft'); await A.waitForTimeout(400);
        ok(await A.inputValue('#di-desc') === 'wasd ihcrkjmbotu 12qefgz' && await at() === p0 && await A.evaluate((t) => !UIWin.isOpen() && !HudFull.on() && !Stats.isRunToggled() && !document.body.classList.contains('sk-open') && document.querySelector('.active-tab').id === t, tab0), 'digitar não anda, não abre menu nem usa atalho ' + p0);
        await A.keyboard.press('Escape'); ok(await A.evaluate(() => document.activeElement === document.body && DevWin.out().includes('dev-items')), 'Esc só larga o campo'); await A.click(win('dev-items') + ' [data-dw=more]'); ok(await A.evaluate(() => document.activeElement === document.body), 'botão da janela não segura o teclado');
        ok(await at() === p0, 'cliques, arrastos e teclas não mexeram o personagem');

        /* menu recolhido: as janelas continuam abertas e valendo */
        await A.click('#hf-btn'); await A.waitForTimeout(800); ok(await A.evaluate(() => HudFull.on()) && await vis(G) && await vis(win('dev-items')) && !(await A.evaluate(() => { const b = document.getElementById('ui-panel').getBoundingClientRect(); return b.left < innerWidth; })), 'com o menu recolhido as janelas ficam'); await shot('3-recolhido');
        await A.evaluate(() => DevWin.front('map-grid-ui')); await A.evaluate(() => { [...document.querySelectorAll('.map-tile')].find((d) => /vila_real_x|\(lumbridge\)/.test(d.title)).scrollIntoView({ block: 'center', inline: 'center' }); }); await A.waitForTimeout(150); await A.click('.map-tile[title$="(lumbridge)"]'); await A.click('#custom-modal-box button:text-is("Viajar para cá")'); await A.waitForTimeout(400);
        ok(await A.evaluate(() => currentMap === 'lumbridge' && document.querySelector('#map-grid-ui .active-tile').title.endsWith('(lumbridge)')) && await vis(G), 'teleportar pela janela funciona e a grade marca o mapa novo');
        await A.evaluate(() => DevWin.float('dev-map')); await A.click(win('dev-map') + ' button:text-is("Tamanho e terreno deste mapa")'); ok(await vis(win('dev-map-manager') + ' #cur-map-w'), 'botão de uma janela que abre outra parte: ela também sai em janela');
        await A.evaluate(() => DevWin.front('dev-map')); await A.click(win('dev-map') + ' #btn-build-mode'); ok(await A.evaluate(() => isDevBuildMode), 'Modo Construção liga pela janela'); await A.evaluate(() => { player.destX = player.x; toggleDevBuild(); });

        /* fechar tudo e guardar */
        for (const id of await A.evaluate(() => DevWin.out())) await A.evaluate((id) => DevWin.dock(id), id); await A.click('#hf-btn'); await A.waitForTimeout(800); await A.click('#btn-dev'); await sub('Mundos'); await A.waitForTimeout(200);
        ok(await vis('#tab-dev #map-grid-ui .map-tile') && await vis('#dw-gridbar') && !(await vis('.dev-win')) && !(await A.evaluate(() => document.querySelector('.dw-ph'))) && await A.evaluate(() => { const g = document.getElementById('map-grid-ui'); return g.previousElementSibling.id === 'dw-gridbar' && g.parentNode.id === 'dev-map-manager'; }), 'tudo fechado: o painel volta a ser o de antes'); await shot('4-de-volta');
        await A.click('#dw-gridbar button'); const r5 = await rect(G); ok(String(r5) === String(r), 'soltar de novo abre onde estava ' + r5); const mem = await A.evaluate(() => JSON.parse(localStorage.getItem('ms_devwin'))['map-grid-ui']); ok(mem && Math.round(mem.x) === r[0], 'posição e tamanho guardados no aparelho');

        /* quem não é admin não solta nada */
        const B = await open({ viewport: { width: 1400, height: 800 } }); await B.evaluate(async () => { const r = await api('/register', { username: 'Jogadora', password: 'Senha-Forte-987' }); if (r.error) throw new Error(r.error); }); await B.fill('#auth-user', 'Jogadora'); await B.fill('#auth-pass', 'Senha-Forte-987'); await B.keyboard.press('Enter'); await ready(B); await B.waitForTimeout(1500);
        const P = await B.evaluate(async (base) => {
            const wins = () => document.querySelectorAll('.dev-win').length, seen = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).length, ids = ['map-grid-ui', ...[...document.querySelectorAll('.dev-sub-content')].map((e) => e.id)];
            const o = { role: userRole, user: currentUser, dev: !!document.getElementById('btn-dev'), bars: seen('.dw-bar,#tab-dev,.map-tile'), parts: ids.length, opened: ids.filter((id) => DevWin.float(id) !== null).length + wins() };
            document.querySelectorAll('.dw-bar button').forEach((b) => b.click()); o.clicked = wins(); document.querySelectorAll('#hf-btn').forEach((b) => b.click()); await new Promise((r) => setTimeout(r, 700)); o.full = seen('.dw-bar,.dev-win'); document.getElementById('hf-btn').click();
            const call = async (m, u, b) => (await fetch(base + '/api' + u, { method: m, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken }, body: b ? JSON.stringify(b) : undefined })).status;
            o.own = await call('GET', '/map'); o.st = {}; for (const [m, u, b] of [['GET', '/users'], ['GET', '/admin/search?q=a'], ['GET', '/admin/inv?user=Admin'], ['POST', '/admin/inv', { user: 'Admin' }], ['POST', '/admin/give', { user: 'Jogadora', item: 'Coins', qty: 999 }], ['GET', '/admin/gifts'], ['POST', '/admin/itemmeta', {}], ['GET', '/admin/rent'], ['POST', '/admin/rent', {}], ['GET', '/admin/worldbackups'], ['POST', '/admin/worldbackups', {}], ['GET', '/admin/events'], ['POST', '/admin/events', { id: 'fenda', on: true }], ['POST', '/admin/pets', {}], ['GET', '/admin/specialquest'], ['POST', '/admin/specialquest', {}], ['GET', '/admin/royal'], ['POST', '/admin/vip', { user: 'Jogadora' }]]) o.st[m + ' ' + u] = await call(m, u, b);
            userRole = 'admin'; o.cheat = DevWin.float('dev-map-manager') !== null; gameMaps.vila_real.name = 'Invadida'; o.save = await call('POST', '/save', { worldData: gameMaps }); return o;
        }, base);
        ok(P.role === 'player' && P.user === 'Jogadora' && !P.dev && P.bars === 0, 'jogador comum: sem aba Dev, sem botão de soltar e sem grade à vista'); ok(P.parts >= 7 && P.opened === 0 && P.clicked === 0 && P.full === 0, 'nem chamando pelo navegador alguma das ' + P.parts + ' partes abre, com o menu aberto ou recolhido');
        const bad = Object.entries(P.st).filter(([, v]) => v !== 403); ok(P.own === 200 && !bad.length, 'o servidor recusa as ' + Object.keys(P.st).length + ' ações de administrador dele ' + JSON.stringify(bad));
        const live = await A.evaluate(async (base) => JSON.stringify(await (await fetch(base + '/api/map', { headers: { Authorization: 'Bearer ' + authToken } })).json()), base); ok(live.includes('"Vila Real"') && !live.includes('Invadida'), 'fingir ser admin na própria tela não muda o mundo no servidor (respondeu ' + P.save + ')');
        ok(!errs.length, 'sem erros na página ' + errs.slice(0, 3).join(' | '));
    } catch (e) { ok(false, 'erro no teste: ' + (e.stack || e)); }
    await browser.close(); srv.kill('SIGKILL'); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
