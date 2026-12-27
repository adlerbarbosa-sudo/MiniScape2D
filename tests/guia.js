'use strict';
/* Teste do guia até um mapa (public/guia.js). Uso: node tests/guia.js [regras|andar|telas|invasao]   (precisa do playwright, como o smoke.js). SHOTS=pasta grava fotos.
   regras: em todo mapa há trilha de toda chegada a toda saída, sem atravessar parede, casa nem água, e sem cair da ponte; nenhum lugar escondido vira destino; o caminho não é refeito a cada quadro.
   andar: quem segue as setas chega, nas duas câmeras, pela borda e pela porta; sair da trilha, morrer, teleportar e entrar em casa refazem dali; parar para. A seta da missão espera.
   telas: botão no mapa-múndi com mouse e com dedo. invasao: botão no aviso, e o guia acaba quando ela acaba. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PASS = 'Abacate!9x', SHOTS = process.env.SHOTS, only = process.argv[2]; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; return c; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), HR = 3600000;

/* na página */
function rules() {
    const _ = Guia._, out = { trails: 0, none: [], wet: [], wall: [], far: [], falls: 0, slow: 0, exits: 0 }, was = currentMap, maps = Object.keys(gameMaps).filter((k) => gameMaps[k] && gameMaps[k].entities && !/^casa/.test(k)), arr = {};
    for (const k of maps) for (const e of _.exits(k)) (arr[e.to] = arr[e.to] || []).push([e.ax, e.ay, k]);
    for (const k of maps) {
        currentMap = k; const m = gameMaps[k], S = _.solids(m);
        for (const ex of _.exits(k)) {
            out.exits++; const t = performance.now(), F = _.field(m, S, _.seeds(m, S, ex, 1.2)); out.slow = Math.max(out.slow, performance.now() - t);
            for (const a of arr[k] || []) {
                const L = { map: k, m, S, F, ex }, id = k + ': ' + a[2] + ' > ' + ex.to; if (!_.trace(L, a[0], a[1])) { out.none.push(id); continue; } out.trails++;
                L.P.forEach((q, i) => { if (Art.isWater(m, q[0], q[1] + 4)) out.wet.push(id); if (i && i < L.P.length - 1 && S.g[Math.floor(q[1] / 16) * S.C + Math.floor(q[0] / 16)]) out.wall.push(id); if (i && Art.leavesDeck(m, L.P[i - 1][0], L.P[i - 1][1], q[0], q[1])) out.falls++; });
                const e = L.P[L.P.length - 1]; if (Math.hypot(e[0] - ex.x, e[1] - ex.y) > 100) out.far.push(id);
            }
        }
    }
    currentMap = was; for (const k of ['wet', 'wall', 'far', 'none']) out[k] = [...new Set(out[k])];
    const at = (k, to) => { currentMap = k; const r = Guia.plan(to); currentMap = was; return r; }, W = maps.filter((k) => !Inner.is(k));
    out.lost = W.filter((k) => k !== 'lumbridge' && !(at('lumbridge', k) || {}).n && !(at('lumbridge', k) || {}).lock); out.back = W.filter((k) => k !== 'lumbridge' && !(at(k, 'lumbridge') || {}).n);
    out.serra = (at('lumbridge', 'trilha_serra') || {}).maps; out.lock = !!(at('lumbridge', 'castelo_porao') || {}).lock; out.guild = (at('bairro_guildas', 'trilha_serra') || {}).maps;
    out.inner = ['loja_ferreiro', 'base_guilda', 'aventureiros', 'casa', 'nao_existe', '__proto__'].filter((k) => Guia.plan(k) || Guia.start(k) || Guia.button(k)); return out;
}
/* segue as setas como quem clica no chão um pouco à frente; na porta, aperta Espaço */
function follow() {
    clearInterval(window._fw); window._fw = setInterval(() => {
        const L = Guia._.leg(); player.stats.hp = player.stats.maxHp; gameMaps[currentMap].entities.forEach((o) => { if (o && o.type === 'enemy' && Math.hypot(o.x - player.x, o.y - player.y) < 260) o.active = false; });   // sem bicho em volta: o Espaço atacaria ele em vez de abrir a porta
        if (!L || L.map !== currentMap || performance.now() - L.t < 200) return; let i = L.i; while (i < L.P.length - 1 && L.s[L.i] - L.s[i] < 80) i++; const p = L.P[i];
        if (i === L.P.length - 1 && L.ex.o && Math.hypot(p[0] - player.x, p[1] - player.y) < 12) { if (!window._sp) { window._sp = 1; setTimeout(() => { window._sp = 0; }, 900); document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } return; }
        player.destX = i === L.P.length - 1 && L.ex.e ? L.ex.x : p[0]; player.destY = i === L.P.length - 1 && L.ex.e ? p[1] : p[1];
    }, 90);
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-guia-')), port = 5700 + Math.floor(Math.random() * 280), base = 'http://127.0.0.1:' + port, clock = path.join(dir, 'relogio'), file = path.join(dir, 'database.json'); let srv = null;
    const up = async () => { srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', MS_TEST_CLOCK_FILE: clock, STORAGE: '' }), stdio: 'ignore' }); for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await sleep(150); } }, down = () => new Promise((r) => { srv.once('exit', r); srv.kill('SIGTERM'); });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const open = async (u, w, o) => { const p = await (await browser.newContext(Object.assign({ viewport: { width: 1200, height: 720 } }, o))).newPage(); p.on('pageerror', (e) => errs.push(u + ': ' + e.message)); p.on('console', (m) => { if (/\[guia\]|Draw Error/.test(m.text())) errs.push(m.text().slice(0, 200)); }); await p.goto(base + '/'); await p.fill('#auth-user', u); await p.fill('#auth-pass', w); await p.evaluate(() => document.querySelector('.login-box button[type=submit]').click()); await p.waitForFunction(() => { try { return !!currentUser && gameLoopStarted && !!gameMaps.trilha_serra; } catch (e) { return false; } }, null, { timeout: 40000 }); await sleep(1500); return p; };
    const until = (p, fn, a, ms) => p.waitForFunction(fn, a, { timeout: ms || 12000 }).then(() => true, () => false), shot = (p, n) => (SHOTS ? p.screenshot({ path: path.join(SHOTS, n + '.png') }) : null), run = (k) => !only || only === k;
    const text = (p) => p.evaluate(() => { const e = document.getElementById('guia-hud'); return e && e.style.display !== 'none' ? e.innerText.replace(/\s+/g, ' ') : ''; });
    try {
        const h0 = Math.floor(Date.now() / HR) + 3; fs.writeFileSync(clock, String(h0 * HR - 30 * 60000)); await up(); const A = await open('Admin', PW); await until(A, () => !window._worldHold && !!gameMaps.bairro_guildas, null, 40000); await sleep(1500); await A.context().close();
        for (const u of ['Ana', 'Bia', 'Caio', 'Davi']) await fetch(base + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: PASS }) });
        const jobs = [];

        if (run('regras')) jobs.push((async () => {
            const p = await open('Ana', PASS), r = await p.evaluate(rules); console.log('regras: ' + r.trails + ' trilhas, ' + r.exits + ' saídas');
            ok(r.trails > 200 && !r.none.length, 'de toda chegada há trilha até toda saída' + (r.none.length ? ': ' + r.none.slice(0, 5) : '')); ok(!r.wall.length, 'nenhuma atravessa parede, casa ou árvore' + (r.wall.length ? ': ' + r.wall.slice(0, 5) : '')); ok(!r.wet.length && !r.falls, 'nem água, nem cai da ponte' + (r.wet.length ? ': ' + r.wet.slice(0, 5) : ''));
            ok(!r.far.length, 'e termina na saída' + (r.far.length ? ': ' + r.far.slice(0, 5) : '')); ok(!r.lost.length && !r.back.length, 'da vila se vai e volta de qualquer lugar do mapa-múndi' + (r.lost.length + r.back.length ? ': ' + r.lost + ' / ' + r.back : '')); ok((r.serra || []).join() === 'mina,trilha_serra', 'para a Trilha da Serra é pela Mina');
            ok((r.guild || [])[0] === 'vila_real', 'do Bairro das Guildas sai pela Vila Real'); ok(r.lock, 'porão do castelo: avisa que está fechado'); ok(!r.inner.length, 'loja, casa, base e mapa inventado não viram destino' + (r.inner.length ? ': ' + r.inner : '')); ok(r.slow < 400, 'preparar um mapa leva ' + r.slow.toFixed(0) + ' ms, uma vez');
            /* nada pesado por quadro */
            const q = await p.evaluate(async () => { switchMap('lumbridge', 1000, 960); await new Promise((f) => setTimeout(f, 2500)); const G0 = getHitbox; let n = 0; const time = () => { const v = []; for (let i = 0; i < 40; i++) { const t = performance.now(); draw(); v.push(performance.now() - t); } v.sort((a, b) => a - b); return v[20]; }; const a = time(); Guia.start('trilha_serra'); await new Promise((f) => setTimeout(f, 700)); const L = Guia._.leg(), F = L.F; const b = time(); player.x += 40; player.destX = player.x; await new Promise((f) => setTimeout(f, 700)); const same = Guia._.leg() === L && L.F === F; Guia.stop(); void G0; void n; return { a, b, same }; });
            ok(q.same, 'andar não refaz o caminho'); ok(q.b < q.a + 2.5, 'e desenhar a trilha não pesa (' + q.a.toFixed(1) + ' > ' + q.b.toFixed(1) + ' ms)'); await p.context().close();
        })());

        const walk = async (u, cam) => {
            const p = await open(u, PASS); await p.evaluate(([c]) => { Tilt.set(c); Env.setDebugFrac(0.5); switchMap('lumbridge', 2300, 960); }, [cam]); await sleep(1500);
            ok(await p.evaluate(() => Guia.start('trilha_serra')), cam + ': o guia liga'); await sleep(900); await shot(p, 'andar-' + cam); ok(/Trilha da Serra/.test(await text(p)) && /Mina de Pedra/.test(await text(p)), cam + ': a placa diz para onde ir (' + await text(p) + ')');
            if (cam === 'flat') {   // um clique de verdade numa seta leva para a frente
                const at = await p.evaluate(() => { const L = Guia._.leg(), a = L.A.filter((q) => q.s < L.left - 90).pop(), r = canvas.getBoundingClientRect(), o = getCameraOffset(), k = r.width / (canvas._lw || canvas.width); return { x: r.left + (a.x + o.x) * k, y: r.top + (a.y + o.y) * k, l: L.left }; }); await p.mouse.click(at.x, at.y); ok(await until(p, (l) => Guia._.leg() && Guia._.leg().left < l - 60, at.l, 5000), 'clicar numa seta anda na trilha');
                await p.evaluate(() => { player.x = player.destX = 1000; player.y = player.destY = 1300; }); ok(await until(p, () => { const L = Guia._.leg(); return L && Math.hypot(L.P[0][0] - player.x, L.P[0][1] - player.y) < 60; }, null, 4000), 'saiu da trilha: as setas partem de onde a pessoa está');
                await p.evaluate(() => { switchMap('lumbridge', 2300, 960); });
            }
            await p.evaluate(follow); ok(await until(p, () => currentMap === 'mina', null, 25000), cam + ': as setas levam à Mina'); ok(await until(p, () => currentMap === 'trilha_serra', null, 40000), cam + ': e da Mina à Trilha da Serra'); ok(await until(p, () => !Guia.on(), null, 2000) && !(await text(p)), cam + ': chegou, o guia acaba sozinho'); await p.evaluate(() => clearInterval(window._fw)); return p;
        };
        if (run('andar')) jobs.push((async () => { console.log('andar'); const [p, q] = await Promise.all([walk('Bia', 'flat'), walk('Caio', 'tilt')]);
            /* porta */
            await p.evaluate(() => { const o = gameMaps.silvaluz.entities.find((e) => e.destMap === 'torre_mago'); switchMap('silvaluz', o.x + 200, o.y + 260); }); await sleep(1200); ok(await p.evaluate(() => Guia.start('torre_mago')), 'guia até uma masmorra'); await sleep(600); await shot(p, 'porta'); ok(/Entre em/.test(await text(p)), 'a placa manda entrar'); await p.evaluate(follow); ok(await until(p, () => currentMap === 'torre_mago' && !Guia.on(), null, 25000), 'as setas param na porta e o Espaço entra');
            /* de dentro da masmorra, e um caminho longe */
            ok(await p.evaluate(() => Guia.start('cripta_abissal')), 'de dentro da masmorra dá para pedir um lugar longe'); ok(await until(p, () => currentMap === 'silvaluz', null, 40000), 'e a trilha sai dela'); await p.evaluate(() => clearInterval(window._fw)); ok(/faltam \d+ mapas/.test(await text(p)), 'a placa conta quantos mapas faltam (' + await text(p) + ')');
            /* outro jeito de trocar de mapa */
            await p.evaluate(() => respawnAtVillage()); ok(await until(p, () => currentMap === 'lumbridge' && Guia.on() && Guia._.leg() && Guia._.leg().map === 'lumbridge', null, 4000), 'morreu e voltou à vila: refaz de lá'); await p.evaluate(() => switchMap('loja_ferreiro', 450, 500)); ok(await until(p, () => Guia._.leg() && Guia._.leg().map === 'loja_ferreiro' && /Saia para Vila/.test(document.getElementById('guia-hud').innerText), null, 4000), 'dentro da loja, mostra a saída');
            await p.evaluate(() => { gameMaps.fenda = { id: 'fenda', name: 'Fenda', width: 800, height: 600, entities: [], rift: null }; const d = window.Fendas; window._fd = d; currentMap = 'loja_ferreiro'; const m = { id: 'sem_saida', name: 'Sem saída', width: 800, height: 600, entities: [], edges: [] }; gameMaps.sem_saida = m; delete gameMaps.fenda; switchMap('sem_saida', 400, 300); }); ok(await until(p, () => Guia.on() && !Guia._.leg() && /Saia daqui/.test(document.getElementById('guia-hud').innerText), null, 4000), 'lugar sem saída a pé: o guia espera'); ok(!(await p.evaluate(() => { const b = Guia.to(), r = Guia.start('mina'); return r || Guia.to() !== b; })), 'pedir outro lugar dali não apaga o que já valia');
            await p.evaluate(() => { switchMap('covil', 900, 900); delete gameMaps.sem_saida; }); ok(await until(p, () => Guia._.leg() && Guia._.leg().map === 'covil', null, 4000), 'e continua ao sair'); await p.click('#guia-hud button'); ok(!(await p.evaluate(() => Guia.on())) && !(await text(p)), 'o botão Parar desliga'); ok(!(await p.evaluate(() => { switchMap('mina', 900, 900); return Guia.start('mina'); })), 'já está lá: não liga');
            /* saída que existe mas não dá para alcançar */
            const w = await p.evaluate(async () => {
                switchMap('lumbridge', 1000, 960); const m = gameMaps.lumbridge, n = m.entities.length, W = m.width, wall = (id, x, y, w, h) => m.entities.push({ id, type: 'house_wall', name: 'x', x, y, w, h, active: true }), out = {}, txt = () => document.getElementById('action-text').textContent;
                const e = m.edges.find((q) => q.to === 'mina'), c = m.edges.find((q) => q.to === 'covil'); wall('t1', W - 140, e.a - 80, 30, e.b - e.a + 160); wall('t2', W - 140, e.a - 80, 140, 30); wall('t3', W - 140, e.b + 50, 140, 30);
                out.other = Guia.start('mina') && Guia._.leg().r.maps[0] !== 'mina'; Guia.stop(); wall('t4', c.a - 80, 110, c.b - c.a + 160, 30); wall('t5', c.a - 80, 0, 30, 140); wall('t6', c.b + 50, 0, 30, 140); out.none = Guia.start('covil'); out.t = txt(); out.on = Guia.on(); m.entities.length = n; out.again = Guia.start('covil'); Guia.stop(); return out;
            }); ok(w.other, 'saída murada: acha outro caminho'); ok(!w.none && !w.on && /Não achei caminho/.test(w.t), 'sem outro caminho: avisa (' + w.t + ')'); ok(w.again, 'aberta de novo, volta a valer');
            /* a seta da missão */
            const m = await q.evaluate(async () => { const Q0 = Quests.QUESTS.find((x) => x.obj.type === 'kill' && !Object.keys(gameMaps.trilha_serra.entities.filter((o) => o.dbKey === x.obj.mob)).length); player.quests = player.quests || {}; const st = {}; st[Q0.id] = { s: 'active', p: 0 }; const os = Quests.summary; Quests.summary = () => [{ id: Q0.id, title: Q0.title, text: '', cur: 0, need: 1 }]; switchMap('trilha_serra', 350, 800); await new Promise((r) => setTimeout(r, 300)); const a = QuestNav.hint(); Guia.start('pedralta'); const b = QuestNav.hint(); Guia.stop(); const c = QuestNav.hint(); Quests.summary = os; return { a, b, c }; }); ok(m.a && !m.b && m.c === m.a, 'com o guia ligado o "siga para" da missão some, e volta depois (' + m.a + ')');
            await p.context().close(); await q.context().close(); })());

        if (run('telas')) jobs.push((async () => { console.log('telas'); await sleep(3000);
            for (const [u, o, tap] of [['Davi', null, false], ['Davi', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, true]]) {
                const p = await open(u, PASS, o || {}), n = tap ? 'celular' : 'pc'; await p.evaluate(() => { switchMap('lumbridge', 1000, 960); Hub.open('map'); }); await sleep(900); const hit = async (s) => { const l = p.locator(s); await l.scrollIntoViewIfNeeded(); return tap ? l.tap() : l.click(); };
                ok(!(await p.locator('#wm-info [data-gu]').count()), n + ': onde a pessoa já está não tem botão'); await hit('.wm-tile[data-map="trilha_serra"]'); await sleep(200); await shot(p, 'mapa-' + n); const b = await p.locator('#wm-info [data-gu]').boundingBox(); ok(b && b.height >= 28, n + ': escolher o lugar mostra o botão Guia');
                await p.evaluate(() => { document.querySelector('#wm-info').scrollTop = 0; }); await hit('#wm-info [data-gu]'); await sleep(500); ok(await p.evaluate(() => Guia.on() && Guia.to() === 'trilha_serra' && document.getElementById('custom-modal-overlay').style.display === 'none'), n + ': o botão liga o guia e fecha o mapa'); await sleep(600); await shot(p, 'guia-' + n);
                const c = await p.locator('#guia-hud').boundingBox(), vw = await p.evaluate(() => innerWidth); ok(c && c.x >= 0 && c.x + c.width <= vw, n + ': a placa cabe na tela'); await p.evaluate(() => Hub.open('map')); await sleep(700); ok(await p.locator('.wm-lines line.on').count() === 2 && await p.locator('.wm-tile.to').count() === 1, n + ': o mapa-múndi mostra o caminho'); await p.evaluate(() => { const t = document.querySelector('.wm-tile[data-map="trilha_serra"]'); t.click(); }); await hit('#wm-info [data-gu]'); await sleep(200); ok(!(await p.evaluate(() => Guia.on())), n + ': e Parar guia desliga ali mesmo');
                await p.evaluate(() => { document.querySelector('.wm-tile[data-map="castelo_porao"]').click(); }); ok(await p.locator('#wm-info .gu-b[disabled]').count() === 1, n + ': o porão aparece fechado'); await p.context().close();
            } })());
        const done = await Promise.allSettled(jobs); done.forEach((d) => { if (d.status === 'rejected') { failed++; console.log('  FALHOU ' + d.reason.stack.slice(0, 500)); } });

        if (run('invasao')) {
            console.log('invasão'); await down(); const d = JSON.parse(fs.readFileSync(file, 'utf8')); d.engage = d.engage || {}; d.engage.inv = { pick: { h: h0, map: 'trilha_serra', sp: 'goblin_base' }, cur: null, users: {} }; fs.writeFileSync(file, JSON.stringify(d)); fs.writeFileSync(clock, String(h0 * HR + 20000)); await up();
            const [p, q] = await Promise.all([open('Ana', PASS), open('Bia', PASS, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })]); await Promise.all([p, q].map((x) => x.evaluate(() => { switchMap('lumbridge', 1000, 960); Invasao.refresh(); }))); const btn = '#inv-hud button';
            ok(await until(p, () => { const b = document.querySelector('#inv-hud button'); return b && b.offsetHeight > 0; }, null, 30000), 'o aviso da invasão tem o botão Guia'); await sleep(500); await shot(p, 'invasao-pc'); await p.click(btn); await sleep(1300); ok(await p.evaluate(() => Guia.kind() === 'inv' && Guia.to() === 'trilha_serra' && !document.querySelector('#inv-hud button').offsetHeight), 'ele leva ao mapa da invasão'); await shot(p, 'invasao-guia-pc');
            ok(await until(q, () => { const b = document.querySelector('#inv-hud button'); return b && b.offsetHeight > 0; }, null, 30000), 'no celular também'); const bb = await q.locator(btn).boundingBox(), hb = await q.locator('#inv-hud').boundingBox(); ok(bb && bb.x + bb.width <= hb.x + hb.width + 1 && bb.height >= 20, 'e o botão cabe inteiro no aviso'); await q.tap(btn); await sleep(1200); ok(await q.evaluate(() => Guia.kind() === 'inv'), 'com o dedo liga'); await shot(q, 'invasao-guia-celular');
            await q.evaluate(() => Hub.open('map')); await sleep(700); ok(await q.locator('.wm-tile.inv[data-map="trilha_serra"]').count() === 1, 'o mapa-múndi marca onde ela está'); await shot(q, 'invasao-mapa-celular'); await q.evaluate(() => closeModal());
            await q.evaluate(() => switchMap('trilha_serra', 350, 1450)); ok(await until(q, () => !Guia.on() && document.querySelector('#inv-hud button').style.display === 'none', null, 5000), 'chegou: o guia acaba e o botão some');
            fs.writeFileSync(clock, String(h0 * HR + 16 * 60000)); await p.evaluate(() => Invasao.refresh()); ok(await until(p, () => !Guia.on(), null, 30000), 'a invasão acabou: o guia também'); await sleep(300); ok(!(await text(p)), 'e a placa some');
        }
        ok(!errs.length, 'nenhum erro' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    } catch (e) { failed++; console.log('  FALHOU ' + e.stack); } finally { await browser.close(); if (srv) srv.kill('SIGKILL'); await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    console.log(failed ? failed + ' falha(s)' : 'Tudo certo'); process.exit(failed ? 1 : 0);
})();
