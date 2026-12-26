'use strict';
/* Itens no chão (public/drops.js, takeDrop e backItems em server.js) e nenhuma senha escrita no aparelho.
   Uso: node tests/ground.js [chao] [senha]   (sem nada: as duas). Precisa do playwright, como o smoke.js.
   Regra do chão: a soma do que está nas mochilas e no chão nunca muda, seja qual for o jeito de pegar. */
const { world, players, until, back, sleep, PASS } = require('./resume.js');
let failed = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; return c; };
const coins = (p) => p.evaluate(() => getInvCount('Coins'));
const floor = (p, q) => p.evaluate((q) => gameMaps[currentMap].entities.filter((o) => o.type === 'ground_item' && o.qty === q && o.active !== false).length, q);
const find = (q) => `gameMaps[currentMap].entities.find((o) => o.type === 'ground_item' && o.qty === ${q} && o.active)`;
const sees = (p, q, ms) => until(p, (q) => gameMaps[currentMap].entities.some((o) => o.type === 'ground_item' && o.sh && o.qty === q && o.active), q, ms || 6000);
const drop = (p, q) => p.evaluate((q) => { player.inventory.find((i) => i.name === 'Coins').qty -= q; gameMaps[currentMap].entities.push({ id: newEntId(), type: 'ground_item', item: 'Coins', qty: q, x: player.x + 5, y: player.y + 5, w: 20, h: 20, active: true, np: 1, life: 18000 }); updateUI(); saveDataLogic(); }, q);
const stand = async (p, q) => { await p.evaluate((f) => { const o = eval(f); if (o) { player.x = player.destX = o.x + 10; player.y = player.destY = o.y + 10; } }, find(q)); await sleep(450); };   // o servidor precisa saber que a pessoa chegou perto
const clear = (p, dx) => p.evaluate((dx) => { const m = gameMaps.lumbridge; m.entities = m.entities.filter((o) => o.type !== 'enemy' && o.type !== 'ground_item'); switchMap('lumbridge', m.spawn.x + dx, m.spawn.y); }, dx);
const total = async (a, b, q) => await coins(a) + await coins(b) + (q ? q * await floor(a, q) : 0);
const cut = (p) => p.route('**/api/save', (r) => r.abort()), mend = (p) => p.unroute('**/api/save');

const PARTS = {
    async chao(errs) {
        const W = await world(''), P = await players(W, ['Ana', 'Bia', 'Caio'], errs), { Ana, Bia, Caio } = P;
        try {
            await Promise.all([clear(Ana, 0), clear(Bia, 70)]); await Promise.all([Ana, Bia].map((p) => p.evaluate(() => { addInvItem('Coins', 900); return saveDataNow(true); }))); await until(Ana, () => Object.keys(otherPlayers).includes('Bia')); const T = await total(Ana, Bia);

            // um pega o que o outro largou, por cada jeito de pegar, insistindo
            let b = await coins(Bia); await drop(Ana, 77); ok(await sees(Bia, 77), 'preparo: a outra jogadora vê o item largado'); await stand(Bia, 77); for (let i = 0; i < 4; i++) { await Bia.keyboard.press('Space'); await sleep(350); }
            ok(await coins(Bia) === b + 77 && await total(Ana, Bia) === T, 'Espaço 4 vezes: pega uma vez só'); ok(!await sees(Bia, 77, 900) && !await floor(Ana, 77), 'e o item some do chão para as duas');
            b = await coins(Bia); await drop(Ana, 78); await sees(Bia, 78); await stand(Bia, 78); await Bia.evaluate((f) => { const o = eval(f); for (let i = 0; i < 4; i++) { tryPickupOrInteract(); tryInteract(o); } }, find(78)); await sleep(900); ok(await coins(Bia) === b + 78 && await total(Ana, Bia) === T, 'Espaço e clique juntos, 8 pedidos de uma vez: pega uma vez só');
            await drop(Ana, 41); await sees(Bia, 41); await stand(Bia, 41); await Promise.all([Ana, Bia].map((p) => p.evaluate(() => { tryPickupOrInteract(); }))); await sleep(900); ok(await total(Ana, Bia) === T, 'quem largou e quem achou pegam no mesmo instante: só um leva');

            // celular: o botão AGIR, com o dedo
            const cx = await P.browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), cel = await cx.newPage(); cel.on('pageerror', (e) => errs.push('celular: ' + e.message)); await P.login(cel, 'Caio'); await clear(cel, 60);
            let c = await coins(cel); await drop(Ana, 79); await sees(cel, 79); await stand(cel, 79); const btn = await cel.evaluate(() => { const b = document.getElementById('mobile-action-btn'), r = b.getBoundingClientRect(); return b.offsetWidth ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
            for (let i = 0; i < 4 && btn; i++) { await cel.touchscreen.tap(btn[0], btn[1]); await sleep(350); } ok(!!btn && await coins(cel) === c + 79, 'celular, botão de ação 4 vezes: pega uma vez só' + (btn ? '' : ' (botão não achado)') + ' [' + (await coins(cel) - c) + ']'); await cel.evaluate(() => { player.inventory.find((i) => i.name === 'Coins').qty -= 79; return saveDataNow(true); }); await cx.close(); await Ana.evaluate(() => { addInvItem('Coins', 79); });

            // espólio que alguém pegou antes: nem o pet nem quem matou o monstro pegam de novo
            await Ana.evaluate(() => { gameMaps[currentMap].entities.push({ id: newEntId(), type: 'ground_item', item: 'Coins', qty: 42, x: player.x + 5, y: player.y + 5, w: 20, h: 20, active: true, life: 3000 }); }); ok(await sees(Bia, 42), 'preparo: a outra vê o espólio'); await Ana.evaluate(() => { window.__syn = window._syncTimer; clearInterval(window._syncTimer); }); await sleep(400);
            await stand(Bia, 42); await Bia.keyboard.press('Space'); await sleep(500); const a0 = await coins(Ana); await Ana.evaluate(() => { player.pets = { gato: { lvl: 40, xp: 0 } }; const id = Object.keys(PetData.PETS)[0]; player.pet = { id, lvl: 40, xp: 0, mode: 'all' }; }); await sleep(3000); await Ana.keyboard.press('Space'); await sleep(500);
            ok(await coins(Ana) === a0 && !await floor(Ana, 42), 'espólio já levado por outra pessoa: o pet e o Espaço não pegam de novo [' + (await coins(Ana) - a0) + ', ' + await floor(Ana, 42) + ']'); await Ana.evaluate(() => { player.pet = null; window._syncTimer = setInterval(syncMultiplayer, 100); }); await Bia.evaluate(() => { player.inventory.find((i) => i.name === 'Coins').qty -= 42; }); ok(await total(Ana, Bia) === T, 'a soma continua a mesma [' + (await total(Ana, Bia) - T) + ']');
            await Ana.evaluate(() => { gameMaps[currentMap].entities.push({ id: newEntId(), type: 'ground_item', item: 'Coins', qty: 48, x: player.x + 2, y: player.y + 2, w: 20, h: 20, active: true, life: 3000 }); return new Promise((r) => { const t = setInterval(() => { if (gameMaps[currentMap].entities.some((o) => o.qty === 48 && o.sid)) { clearInterval(t); tryPickupOrInteract(); r(); } }, 1); }); }); await sleep(800); ok(await coins(Ana) === a0 + 48, 'item pego no instante em que está sendo publicado: entra na mochila, não se perde [' + (await coins(Ana) - a0) + ']'); ok(!await sees(Bia, 48, 900), 'e ninguém mais o vê'); await Ana.evaluate(() => { player.inventory.find((i) => i.name === 'Coins').qty -= 48; });

            // mochila cheia: nada some
            await drop(Ana, 43); await sees(Bia, 43); await stand(Bia, 43); const inv = await Bia.evaluate((f) => { const o = eval(f), keep = player.inventory; tryPickupOrInteract(); player.inventory = Array.from({ length: INV_SLOTS }, () => Object.assign({}, itemDB['Bronze Axe'])); window.__keep = keep; return o._taking === true; }, find(43)); await sleep(800); await Bia.evaluate(() => { player.inventory = window.__keep; }); ok(inv && await floor(Bia, 43) === 1 && await total(Bia, Ana, 43) === T, 'a mochila encheu enquanto o servidor confirmava: o item volta para o chão'); await stand(Bia, 43); await Bia.keyboard.press('Space'); await sleep(700); ok(await total(Ana, Bia) === T, 'e pode ser pego depois');

            // o servidor grava a mochila antes de o item aparecer para os outros
            await cut(Ana); await drop(Ana, 44); ok(!await sees(Bia, 44, 2500), 'sem conseguir salvar, o item largado ainda não aparece para os outros'); await mend(Ana); ok(await sees(Bia, 44, 9000), 'salvou: aparece'); const sv = (await W.api('/login', { username: 'Caio', password: PASS })).success; ok(sv, 'preparo: servidor respondendo'); await stand(Bia, 44); await Bia.keyboard.press('Space'); await sleep(600); ok(await total(Ana, Bia) === T, 'a soma continua a mesma [' + (await total(Ana, Bia) - T) + ']');

            // quem largou recarrega a página sem conseguir salvar de novo
            await drop(Ana, 45); await sees(Bia, 45); await cut(Ana); await stand(Bia, 45); await Bia.keyboard.press('Space'); await sleep(700); await Ana.evaluate(() => Resume.leave(0)); await Ana.reload(); await mend(Ana); ok(await back(Ana), 'preparo: voltou sozinha'); await until(Ana, () => !!document.getElementById('volta-nota'), null, 20000); await sleep(800); ok(!await floor(Ana, 45) && await total(Ana, Bia) === T, 'a volta automática não traz de novo o item que outra pessoa já pegou');
            await clear(Ana, 0); await drop(Ana, 46); await Ana.evaluate(() => saveDataNow(true)); await sees(Bia, 46); await Ana.reload(); await back(Ana); await until(Ana, () => !!document.getElementById('volta-nota'), null, 20000); await sleep(1500); ok(await floor(Ana, 46) === 1 && await floor(Bia, 46) === 1, 'e o que ainda está no chão volta uma vez só'); await stand(Ana, 46); await Ana.keyboard.press('Space'); await sleep(700); ok(await total(Ana, Bia) === T && !await floor(Bia, 46), 'quem largou pega de volta: some para a outra');

            // item colocado pelo Dev: uma vez por jogador, também com Espaço
            await Ana.evaluate(() => { const m = gameMaps[currentMap]; m.entities.push({ id: 'teste_wi', type: 'ground_item', item: 'Coins', qty: 47, x: player.x + 5, y: player.y + 5, w: 20, h: 20, active: true, wi: 1, life: 999999, respawn: false }); }); await Ana.keyboard.press('Space'); await sleep(300); ok(await Ana.evaluate(() => { const k = worldItemKey(currentMap, { id: 'teste_wi' }), had = !!player.taken[k]; const o = gameMaps[currentMap].entities.find((e) => e.id === 'teste_wi'); normalizeWorldItems(); return had && !!o && o.active === false; }), 'item fixo do mapa pego com Espaço fica marcado: não volta ao entrar de novo');

            // o servidor decide, mesmo com pedidos feitos fora do jogo
            const tk = async (u) => (await W.api('/login', { username: u, password: PASS })).token, [x, y] = [await tk('Ana'), await tk('Bia')], at = { map: 'lumbridge', x: 500, y: 500 }, take = (t, s, own) => W.api('/drop', { a: 'take', s, own }, t), pub = (t, s) => W.api('/sync', Object.assign({ drops: [{ s, item: 'Coins', qty: 9, x: 505, y: 505, ttl: 60 }] }, at), t);
            await pub(x, 'marca00001'); await W.api('/sync', at, y); const r = await Promise.all([take(x, 'marca00001', 1), take(y, 'marca00001'), take(y, 'marca00001'), take(x, 'marca00001')]); ok(r.filter((q) => q.ok).length === 1, 'servidor: 4 pedidos ao mesmo tempo, um só leva');
            await pub(x, 'marca00001'); ok(!(await take(y, 'marca00001')).ok, 'servidor: marca já entregue não pode ser publicada de novo'); ok(!(await take(y, 'marca00002')).ok && (await take(x, 'marca00002', 1)).ok, 'servidor: marca que não existe não é entregue a outra pessoa'); await pub(x, 'marca00002'); ok(!(await take(y, 'marca00002')).ok && !(await take(x, 'marca00002', 1)).ok, 'servidor: quem pega o próprio item antes de publicar não o publica depois');
        } finally { await P.browser.close(); await W.end(); }
    },

    async senha(errs) {
        const W = await world(''), { chromium } = require('playwright'), br = await chromium.launch(), SECRET = 'Girassol!47x', all = (p) => p.evaluate(() => JSON.stringify([Object.assign({}, localStorage), Object.assign({}, sessionStorage)]));
        const create = async (p, name) => { await p.fill('#auth-user', name); await p.fill('#auth-pass', SECRET); await p.evaluate(() => { register(); }); await p.waitForSelector('#cg-ok', { state: 'visible' }); await p.click('#cg-ok'); };
        try {
            for (const [nm, o] of [['computador', { viewport: { width: 1100, height: 760 } }], ['celular', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
                const p = await (await br.newContext(o)).newPage(), who = 'Nova' + nm.slice(0, 3); p.on('pageerror', (e) => errs.push(nm + ': ' + e.message)); await p.goto(W.base + '/'); await p.route('**/api/**', (r) => r.abort()); await create(p, who);
                ok(await until(p, () => /Sem conexão/.test(document.getElementById('cg-err').textContent), null, 6000), nm + ': sem internet ao criar a conta, o aviso pede para tentar de novo'); ok(await p.evaluate(() => !currentUser && document.getElementById('cg-overlay').classList.contains('on')), nm + ': o painel continua aberto, com as escolhas'); ok(!(await all(p)).includes(SECRET), nm + ': a senha não fica escrita no aparelho');
                await p.unroute('**/api/**'); await p.click('#cg-ok'); ok(await until(p, () => !!currentUser && !isOfflineMode, null, 25000), nm + ': a internet voltou e o mesmo botão cria a conta e entra'); ok((await W.api('/login', { username: who, password: SECRET })).success && !(await all(p)).includes(SECRET), nm + ': a conta existe no servidor, e a senha segue fora do aparelho'); await p.context().close();
            }
            // a resposta se perde no caminho, mas a conta foi criada
            const q = await (await br.newContext()).newPage(); await q.goto(W.base + '/'); await q.route('**/api/register', async (r) => { await r.fetch(); await r.abort(); }); await create(q, 'Perdida'); await until(q, () => /Sem conexão/.test(document.getElementById('cg-err').textContent)); await q.unroute('**/api/register'); await q.click('#cg-ok'); ok(await until(q, () => /entre com a sua senha/.test(document.getElementById('cg-err').textContent)), 'se a conta já tinha sido criada, o aviso manda entrar com a senha'); await q.context().close();

            // aparelho que já tinha senhas guardadas pela versão antiga
            const ctx = await br.newContext(), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(W.base + '/'); const save = JSON.stringify({ playerData: { currentMap: 'lumbridge', x: 400, y: 300, balV: 99, inventory: [{ name: 'Coins', qty: 1234, stackable: true }] } });
            await p.evaluate(([s, save]) => { localStorage.setItem('miniscape_users', JSON.stringify({ Velho: s, SemNada: s })); localStorage.setItem('miniscape_save_v58_Velho', save); }, [SECRET, save]); await p.reload(); await sleep(500);
            ok(!(await all(p)).includes(SECRET) && await p.evaluate(() => localStorage.getItem('miniscape_users') === null), 'senhas antigas somem do aparelho ao abrir o jogo'); ok(await p.evaluate((s) => localStorage.getItem('miniscape_save_v58_Velho') === s, save), 'o progresso salvo no aparelho não é tocado'); ok(await p.evaluate(() => localStorage.getItem('miniscape_local')) === '["Velho"]', 'fica só o nome de quem tem progresso');
            await p.route('**/api/**', (r) => r.abort()); await p.fill('#auth-user', 'Velho'); await p.fill('#auth-pass', SECRET); await p.evaluate(() => { login(); }); ok(await until(p, () => currentUser === 'Velho' && isOfflineMode && getInvCount('Coins') === 1234, null, 15000), 'sem conexão, ele entra no progresso dele como antes'); await p.evaluate(() => saveDataNow(true)); ok(!(await all(p)).includes(SECRET), 'jogar e salvar sem conexão também não escreve a senha');
            await p.reload(); await p.fill('#auth-user', 'Outro'); await p.fill('#auth-pass', SECRET); await p.evaluate(() => { login(); }); ok(await until(p, () => /Não foi possível conectar/.test(document.getElementById('login-msg').innerText)) && await p.evaluate(() => !currentUser), 'nome sem progresso no aparelho não entra sem conexão');
        } finally { await br.close(); await W.end(); }
    }
};
(async () => {
    const only = process.argv.slice(2).filter((a) => PARTS[a]); for (const p of only.length ? only : Object.keys(PARTS)) { console.log(p + ':'); const errs = []; try { await PARTS[p](errs); } catch (e) { ok(false, 'exceção: ' + e.stack.split('\n').slice(0, 3).join(' ')); } ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 4).join(' | ') : '')); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
