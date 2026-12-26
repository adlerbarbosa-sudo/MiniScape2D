'use strict';
/* Mercado, correio e troca entre jogadores com a internet falhando (public/hub.js, public/net.js, extras.js).
   Uso: node tests/market.js [conta] [anuncio] [publicar] [devolver] [compra] [comprar] [venda] [troca] [trocar] [atualizar] [banco] [acerto]   (sem nada: todas; cada uma tem o seu servidor, dá para rodar lado a lado). Precisa do playwright, como o smoke.js.
   Regra: somando mochilas, bancos, chão, anúncios e correio, nada some e nada aparece, em qualquer ponto em que a conexão caia. */
const { world, players, until, back, sleep, PASS } = require('./resume.js');
let failed = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; return c; };
const ITEM = 'Iron Ore', AXE = 'Bronze Axe';

/* a rede de uma página: pedido -> 'corta' (nem chega ao servidor), 'perde' (chega, a resposta não volta) ou um número (a resposta demora isso, em ms). how(corpo) pode escolher por pedido */
async function net(p, rules) {
    await p.unroute('**/api/**'); if (!rules) return;
    await p.route('**/api/**', async (r) => {
        try {
            const path = new URL(r.request().url()).pathname.replace(/^\/api/, ''); let how = rules[path]; if (typeof how === 'function') how = how(r.request().postDataJSON() || {});
            if (how === 'corta') { await sleep(1400); return await r.abort(); } if (how === undefined) return await r.continue();
            const a = await r.fetch(); if (how === 'perde') return await r.abort(); await sleep(how); await r.fulfill({ response: a });
        } catch (e) { try { await r.abort(); } catch (x) { } }
    });
}
/* página de jogador com os relógios do jogo mais curtos (conferência de 20 s vira 0,9 s; espera de resposta de 8 s vira 2,5 s), para passar pelos mesmos pontos sem demorar */
async function enter(W, P, user) {
    const p = await (await P.browser.newContext({ viewport: { width: 1000, height: 680 } })).newPage(); p.user = user; p.errs = []; p.on('pageerror', (e) => p.errs.push(user + ': ' + e.message)); await p.context().routeWebSocket('**/ws', (w) => w.close());   // tudo por /api, para a rede de teste valer também na troca
   
    const swap = async (url, from, to) => p.route(url, async (r) => { if (r.request().resourceType() !== 'document' && !/\.js/.test(url)) return r.fallback(); const a = await r.fetch(), t = await a.text(); if (!t.includes(from)) throw new Error('teste: não achei ' + from); await r.fulfill({ response: a, body: t.replace(from, to) }); });
    await swap('**/hub.js*', 'n - lastPoll < 20000', 'n - lastPoll < 900'); await swap(W.base + '/', 'ac.abort(), 8000', 'ac.abort(), 2500'); await P.login(p, user, PASS);
    await p.evaluate(() => { const m = gameMaps.lumbridge; m.entities = m.entities.filter((o) => o.type !== 'enemy' && o.type !== 'ground_item'); switchMap('lumbridge', m.spawn.x, m.spawn.y); }); return p;
}
const give = (p, l) => p.evaluate(async (l) => { player.inventory = []; player.bank = []; for (const k of Object.keys(gameMaps)) if (gameMaps[k].entities) gameMaps[k].entities = gameMaps[k].entities.filter((o) => !(o && o.type === 'ground_item' && o.np)); for (const [n, q] of l) addInvItem(n, q); updateUI(); for (let i = 0; i < 8; i++) { if (await saveDataNow(false, { wait: true })) return true; await new Promise((r) => setTimeout(r, 900)); } return false; }, l);
/* tudo o que existe de um item: nas páginas (mochila, banco, chão, e o que está saindo para o mercado), nos anúncios e no correio ainda não entregue */
async function sum(pages, item) {
    let n = 0; for (const p of pages) n += await p.evaluate(async (it) => {
        const q = (l) => (l || []).reduce((a, o) => a + (o && o.name === it ? o.qty || 1 : 0), 0); let t = q(player.inventory) + q(player.bank);
        for (const k of Object.keys(gameMaps)) for (const o of gameMaps[k].entities || []) if (o && o.type === 'ground_item' && o.active !== false && !o.sh && !o.wi && o.item === it) t += o.qty || 1;
        const m = await api('/market', { a: 'mail' }), b = await api('/market', { a: 'browse' }); for (const e of m.mail) if (e.item === it && !(player.mailDone || []).includes(e.id)) t += e.qty; for (const l of b.mine) if (l.item === it) t += l.qty;
        return t;
    }, item); return n;
}
const calm = (p) => until(p, () => !player.mkt && !player.escrow, null, 20000);   // nada mais pendente
const saved = (p) => p.evaluate(async () => { for (let i = 0; i < 8; i++) { if (await saveDataNow(false, { wait: true })) return true; await new Promise((r) => setTimeout(r, 900)); } return false; });
const market = (p, sub) => p.evaluate(async (s) => { Hub.open('market'); await Hub.loadMarket(); document.querySelector(`[data-sub="${s}"]`).click(); }, sub);
const list = async (p, item, q, price) => { await market(p, 'sell'); await p.click(`[data-sel="${item}"]`); await p.fill('#mk-qty', String(q)); await p.fill('#mk-price', String(price)); await p.click('[data-list]'); };
const mine = (p) => p.evaluate(async () => (await api('/market', { a: 'browse' })).mine);
const tapBuy = async (p) => { await p.evaluate(() => { const b = document.querySelector('[data-buy]'); b.click(); if (b.isConnected && /Confirmar/.test(b.textContent)) b.click(); }); };
const buy = async (p) => { await market(p, 'buy'); await tapBuy(p); };
const count = (p, it) => p.evaluate((it) => getInvCount(it), it);
/* enquanto o jogo espera o servidor, a pessoa continua jogando: guarda no banco, larga no chão e acha coisas */
const play = (p, item, bank, floor) => p.evaluate(([item, bank, floor]) => {
    if (bank) { Bank.open(); Bank.depositQty(player.inventory.find((i) => i.name === item), bank); Bank.close(); }
    if (floor) { removeInvItem(item, floor); gameMaps[currentMap].entities.push({ id: newEntId(), type: 'ground_item', item, qty: floor, x: player.x + 5, y: player.y + 5, w: 20, h: 20, active: true, np: 1, life: 18000 }); }
    addInvItem('Bones', 7); updateUI();
}, [item, bank, floor]);
const POINTS = [['o save não chega', { '/save': 'corta' }], ['a resposta do save se perde', { '/save': 'perde' }], ['a resposta do save demora demais', { '/save': 4000 }]];
const step = (a, how) => ({ '/market': (b) => (b.a === a ? how : undefined) });

const social = (a, how) => ({ '/social': (b) => (b.a === a ? how : undefined) });
const clean = async (p) => { for (const l of await mine(p)) await p.evaluate((id) => api('/market', { a: 'cancel', id }), l.id); await sleep(1500); };
async function game(names, errs, fn) { const W = await world(''), P = await players(W, names, errs), L = await Promise.all(names.map((n) => enter(W, P, n))); try { await fn(W, P, ...L); } finally { L.forEach((p) => errs.push(...p.errs)); await P.browser.close(); await W.end(); } }
const buying = (errs, cases, refused) => game(['Ana', 'Bia'], errs, async (W, P, Ana, Bia) => {
    const stock = async () => { await give(Ana, [[AXE, 1], ['Coins', 100]]); await list(Ana, AXE, 1, 300); await calm(Ana); await sleep(300); };
    for (const [nm, rules] of cases) {
        await Promise.all([give(Bia, [['Coins', 1000]]), stock()]); await net(Bia, rules); await buy(Bia); await play(Bia, 'Coins', 200, 100); await sleep(4600); await net(Bia, null); await calm(Bia); await saved(Bia); await sleep(1800);
        const got = await count(Bia, AXE), c = await sum([Bia], 'Coins'), sold = (await mine(Ana)).length === 0, ax = await sum([Ana, Bia], AXE), sell = await sum([Ana], 'Coins') - 100;
        ok(ax === 1 && got === (sold ? 1 : 0), nm + ': existe um item só, com quem é dono dele [' + ax + ']'); ok(c === (sold ? 700 : 1000) && sell === (sold ? 285 : 0), '  e as moedas fecham: ' + (sold ? 'pagou uma vez, o vendedor recebeu uma vez' : 'não comprou, não pagou') + ' [' + c + ', ' + sell + ']'); await clean(Ana);
    }
    if (!refused) return; await Promise.all([give(Bia, [['Coins', 1000]]), stock()]); await market(Bia, 'buy'); await Ana.evaluate(async () => { for (const l of (await api('/market', { a: 'browse' })).mine) await api('/market', { a: 'cancel', id: l.id }); }); await net(Bia, step('buy', 1800)); await tapBuy(Bia); await sleep(5500); await net(Bia, null); await calm(Bia); await sleep(900); const c = await sum([Bia], 'Coins'); ok(c === 1000, 'compra recusada com a resposta lenta: as moedas voltam uma vez só [' + c + ']');
});
const trading = (errs, cases) => game(['Ana', 'Bia'], errs, async (W, P, Ana, Bia) => {
    const say = (p, a, x) => p.evaluate(([a, x]) => Net.socialCall(a, x), [a, x]);
    for (const [nm, rules] of cases) {
        await Promise.all([give(Ana, [[ITEM, 1000]]), give(Bia, [['Coins', 1000]])]); await Ana.evaluate(() => { player.x = player.destX = gameMaps.lumbridge.spawn.x; player.y = player.destY = gameMaps.lumbridge.spawn.y; }); await until(Ana, () => Object.keys(otherPlayers).includes('Bia'));
        await say(Ana, 'trade_request', { to: 'Bia' }); await until(Bia, () => Net.state().trade); await say(Bia, 'trade_accept'); await say(Ana, 'trade_offer', { items: [[ITEM, 300]] }); await say(Bia, 'trade_offer', { items: [['Coins', 500]] }); await sleep(300); await net(Ana, rules); await say(Ana, 'trade_ok', { v: true }); await say(Bia, 'trade_ok', { v: true });
        await until(Ana, () => !!player.escrow, null, 4000); await play(Ana, ITEM, 0, 100); await sleep(4600); await net(Ana, null); const end = await Promise.all([Ana, Bia].map((p) => until(p, () => !player.escrow && !Net.state().trade, null, 32000))); await Promise.all([saved(Ana), saved(Bia)]); await sleep(500);
        const i = [await sum([Ana], ITEM), await sum([Bia], ITEM)], c = [await sum([Ana], 'Coins'), await sum([Bia], 'Coins')], done = i[1] === 300 && c[0] === 500, none = i[1] === 0 && c[0] === 0; ok(end[0] && end[1] && i[0] + i[1] === 1000 && c[0] + c[1] === 1000 && (done || none), 'troca, ' + nm + ': ' + (done ? 'terminou' : 'foi desfeita') + ', e a conta fecha [' + i + ' / ' + c + ']');
    }
});

const PARTS = {
    /* só o servidor, com o relógio na mão */
    async conta() {
        const T0 = Date.now(), real = Date.now, si = global.setInterval; let t = T0; const every = []; global.setInterval = (f) => { every.push(f); return { unref() { } }; }; Date.now = () => t;
        try {
            const pd = (mkt) => ({ playerData: { mkt, inventory: [], mailDone: [] }, role: 'player' }), db = { users: { Ana: pd(null), Bia: pd(null) }, market: null };
            const X = require('../extras.js')({ db, markDirty() { }, activePlayers: {} }), c = { item: ITEM, qty: 5, price: 50, nonce: 'abcdef1' }; db.users.Ana.playerData.mkt = { create: c }; const mail = () => (db.market.mail.Ana || []).reduce((a, e) => a + (e.item === ITEM ? e.qty : 0), 0), up = () => Object.values(db.market.listings).length;
            ok(X.market('Ana', Object.assign({ a: 'create' }, c)).ok && up() === 1, 'preparo: anúncio no ar'); t += 4 * 86400000; every.forEach((f) => { try { f(); } catch (e) { } }); ok(up() === 0 && mail() === 5, 'o anúncio vence e volta pelo correio');
            const r = X.market('Ana', Object.assign({ a: 'create' }, c)); ok(up() === 0 && mail() === 5 && r.ok, 'o mesmo pedido, repetido depois de vencer, não anuncia de novo');
            // muitas compras depois, o pedido que ficou guardado continua valendo uma vez só
            const c2 = Object.assign({}, c, { nonce: 'abcdef2' }); db.users.Ana.playerData.mkt = { create: c2 }; X.market('Ana', Object.assign({ a: 'create' }, c2)); X.market('Ana', { a: 'cancel', id: 'Ana:abcdef2' }); const m0 = mail();
            for (let i = 0; i < 4200; i++) { const id = 'Loja:n' + (100000 + i); db.market.listings[id] = { id, seller: 'Loja', item: 'Logs', qty: 1, price: 1, t }; const n = 'x' + (100000 + i); db.users.Bia.playerData.mkt = { buy: { id, price: 1, nonce: n } }; X.market('Bia', { a: 'buy', id, nonce: n, cost: 1 }); db.market.mail = Object.assign(Object.create(null), { Ana: db.market.mail.Ana }); }
            ok(Object.keys(db.market.done).length < 4200, 'preparo: a lista de pedidos antigos foi encurtada'); X.market('Ana', Object.assign({ a: 'create' }, c2)); ok(up() === 0 && mail() === m0, 'e o pedido antigo que ainda está no save não vale de novo');
        } finally { Date.now = real; global.setInterval = si; }
    },
    /* anunciar: a conexão cai enquanto o jogo guarda o progresso */
    async anuncio(errs) {
        await game(['Ana'], errs, async (W, P, Ana) => { for (const [nm, rules] of POINTS) {
            await give(Ana, [[ITEM, 1000], ['Coins', 100]]); await net(Ana, rules); await list(Ana, ITEM, 300, 50); await play(Ana, ITEM, 200, 100); await sleep(4600); await net(Ana, null); await calm(Ana); await saved(Ana); await sleep(1200);
            const s = await sum([Ana], ITEM); ok(s === 1000, 'anunciar, ' + nm + ': nada some e nada aparece [' + s + ' de 1000]'); ok(await sum([Ana], 'Bones') === 7, '  e o que ela achou enquanto esperava continua com ela'); await clean(Ana); const b = await sum([Ana], ITEM); ok(b === 1000, '  retirar o anúncio também não muda a conta [' + b + ']');
        } });
    },
    /* publicar o anúncio: a conexão cai nessa hora, ou a pessoa fecha o jogo */
    async publicar(errs) {
        await game(['Ana'], errs, async (W, P, Ana) => {
            for (const [nm, how] of [['o pedido não chega', 'corta'], ['a resposta se perde', 'perde'], ['a resposta demora demais', 4000]]) {
                await give(Ana, [[ITEM, 1000], ['Coins', 100]]); await net(Ana, step('create', how)); await list(Ana, ITEM, 300, 50); await play(Ana, ITEM, 200, 100); await sleep(3300); await net(Ana, null); ok(await calm(Ana), 'publicar, ' + nm + ': termina quando a conexão volta'); await sleep(900);
                const l = await mine(Ana), s = await sum([Ana], ITEM); ok(l.length === 1 && s === 1000, '  um anúncio só, conta certa [' + l.length + ', ' + s + ']'); await net(Ana, step('cancel', 'perde')); await Ana.evaluate((id) => api('/market', { a: 'cancel', id }).catch(() => 0), l[0].id); await net(Ana, null); await sleep(2000); const b = await sum([Ana], ITEM); ok(b === 1000, '  retirar com a resposta perdida: a conta fecha [' + b + ']');
            }
            await give(Ana, [[ITEM, 1000], ['Coins', 100]]); await net(Ana, step('create', 'perde')); await list(Ana, ITEM, 300, 50); await sleep(700); await Ana.context().close(); const A2 = await enter(W, P, 'Ana'); await calm(A2); await sleep(1500); const l = await mine(A2), s = await sum([A2], ITEM); ok(l.length === 1 && s === 1000, 'fechar o jogo com o anúncio pela metade e voltar: um anúncio só, conta certa [' + l.length + ', ' + s + ']'); errs.push(...A2.errs);
        });
    },
    /* devolver: item único, mochila que encheu, recusa do servidor com resposta lenta */
    async devolver(errs) {
        await game(['Ana'], errs, async (W, P, Ana) => {
            const rare = (l) => Ana.evaluate((l) => player[l].filter((i) => i.name === 'Bronze Axe' && i.rar === 3).length, l);
            await give(Ana, [[AXE, 1], ['Coins', 100]]); await Ana.evaluate(() => { player.inventory.find((i) => i.name === 'Bronze Axe').rar = 3; }); await net(Ana, { '/save': 'corta' }); await list(Ana, AXE, 1, 50); await sleep(3200); ok(await calm(Ana) && await rare('inventory') === 1, 'item único: volta para a mochila com a raridade dele');
            await list(Ana, AXE, 1, 50); await Ana.evaluate(() => { while (player.inventory.length < INV_SLOTS) player.inventory.push(Object.assign({}, itemDB['Tinderbox'])); }); await sleep(3200); await net(Ana, null); await calm(Ana); ok(await rare('bank') === 1 && await sum([Ana], AXE) === 1 && await Ana.evaluate(() => player.inventory.length === INV_SLOTS), 'a mochila encheu enquanto esperava: o item vai para o banco, sem se perder');
            await give(Ana, [[ITEM, 1000], ['Coins', 100]]); for (let i = 0; i < 8; i++) { await Ana.evaluate((i) => { removeInvItem('Iron Ore', 1); player.mkt = { create: { item: 'Iron Ore', qty: 1, price: 9, nonce: 'cheio' + i + 'x' } }; }, i); await calm(Ana); await sleep(300); }
            const s0 = await sum([Ana], ITEM); ok((await mine(Ana)).length === 8 && s0 === 1000, 'preparo: 8 anúncios, o limite [' + s0 + ']'); await net(Ana, step('create', 1800)); await list(Ana, ITEM, 100, 50); await sleep(5500); await net(Ana, null); await calm(Ana); await sleep(900); const s1 = await sum([Ana], ITEM); ok(s1 === 1000 && (await mine(Ana)).length === 8, 'anúncio recusado com a resposta lenta: o item volta uma vez só [' + s1 + ']');
        });
    },
    async compra(errs) { await buying(errs, POINTS.map((x) => ['pagar, ' + x[0], x[1]])); },
    async comprar(errs) { await buying(errs, [['comprar, o pedido não chega', step('buy', 'corta')], ['comprar, a resposta se perde', step('buy', 'perde')], ['comprar, a resposta demora demais', step('buy', 4000)]], true); },
    /* receber o dinheiro da venda pelo correio, e voltar ao jogo depois */
    async venda(errs) {
        await game(['Ana', 'Bia'], errs, async (W, P, Ana, Bia) => { for (const [nm, rules] of [['o save não chega', { '/save': 'corta' }], ['a resposta do save se perde', { '/save': 'perde' }], ['a confirmação não chega', step('ack', 'corta')], ['a resposta da confirmação se perde', step('ack', 'perde')], ['a lista do correio se perde', step('mail', 'perde')]]) {
            await give(Bia, [['Coins', 1000]]); await give(Ana, [[AXE, 1], ['Coins', 100]]); await list(Ana, AXE, 1, 300); await calm(Ana); await sleep(300); await net(Ana, rules); await buy(Bia); await calm(Bia); await sleep(3600); await Ana.context().close(); Ana = await enter(W, P, 'Ana'); await sleep(2200);
            const a = await sum([Ana], 'Coins'), m = await Ana.evaluate(async () => (await api('/market', { a: 'mail' })).mail.length); ok(a === 385 && m === 0, 'receber a venda, ' + nm + ', e fechar o jogo: recebe uma vez só [' + (a - 100) + ']'); errs.push(...Ana.errs);
        } });
    },
    /* troca entre dois jogadores */
    async troca(errs) { await trading(errs, [['o save não chega', { '/save': 'corta' }], ['a resposta do save se perde', { '/save': 'perde' }], ['a resposta do save demora demais', { '/save': 4000 }], ['a resposta do "pronto" se perde', social('trade_ready', 'perde')]]); },
    async trocar(errs) { await trading(errs, [['o "pronto" não chega', social('trade_ready', 'corta')], ['a confirmação não chega', social('trade_ack', 'corta')], ['a resposta da confirmação se perde', social('trade_ack', 'perde')]]); },
    /* o servidor é atualizado com um anúncio e uma compra pela metade */
    async atualizar(errs) {
        await game(['Ana', 'Bia'], errs, async (W, P, Ana, Bia) => {
            const part = async (n) => { await market(Bia, 'buy'); await Bia.evaluate(() => document.querySelector('[data-buy]').click()); await Bia.waitForSelector('#qty-in, #custom-modal-box input[type=text], #custom-modal-box input[type=number]'); await Bia.evaluate((n) => { const i = document.querySelector('#custom-modal-box input'); i.value = String(n); i.dispatchEvent(new Event('input')); const b = [...document.querySelectorAll('#custom-modal-box button')].find((b) => /^Comprar/.test(b.textContent)); b.click(); if (/Confirmar/.test(b.textContent)) b.click(); }, n); };
            await Promise.all([give(Ana, [[ITEM, 1000]]), give(Bia, [['Coins', 1000]])]); await list(Ana, ITEM, 10, 100); await calm(Ana); await sleep(300); await part(4); await sleep(300); await calm(Bia); await sleep(1500); ok(await count(Bia, ITEM) === 4 && await sum([Bia], 'Coins') === 960 && await sum([Ana, Bia], ITEM) === 1000 && await sum([Ana], 'Coins') === 38, 'comprar 4 de 10: recebe 4, paga 40, o vendedor recebe 38 e sobram 6 no anúncio');
            await net(Ana, step('create', 'corta')); await list(Ana, ITEM, 300, 50); await net(Bia, step('buy', 'perde')); await part(1); await sleep(700); await W.update(); await net(Ana, null); await net(Bia, null); await Promise.all([back(Ana), back(Bia)]); ok(await calm(Ana) && await calm(Bia), 'o jogo atualiza com um anúncio e uma compra pela metade: os dois terminam sozinhos'); await sleep(2500);
            const l = await mine(Ana), i = await sum([Ana, Bia], ITEM), c = [await sum([Ana], 'Coins'), await sum([Bia], 'Coins')]; ok(l.length === 2 && i === 1000 && await count(Bia, ITEM) === 5 && c[0] === 48 && c[1] === 950, '  uma vez só cada um, e a conta fecha [' + l.length + ', ' + i + ', ' + c + ']');
        });
    },
    /* banco e loja sem conexão, e a página fecha antes de salvar */
    async banco(errs) {
        await game(['Ana'], errs, async (W, P, Ana) => {
            for (const how of ['corta', 'perde']) {
                await give(Ana, [[ITEM, 1000], ['Coins', 500]]); await net(Ana, { '/save': how }); await Ana.evaluate(() => { const it = (l) => player[l].find((i) => i.name === 'Iron Ore'); Bank.open(); Bank.depositQty(it('inventory'), 700); Bank.withdrawQty(it('bank'), 200); Bank.close(); Qty.buyShop('Bronze Axe', 20, 3); });
                ok(await sum([Ana], ITEM) === 1000 && await sum([Ana], 'Coins') === 440 && await count(Ana, AXE) === 3, 'banco e loja, ' + (how === 'corta' ? 'o save não chega' : 'a resposta do save se perde') + ': a conta fecha'); await sleep(3200); await Ana.context().close(); Ana = await enter(W, P, 'Ana'); const i = await sum([Ana], ITEM), c = await sum([Ana], 'Coins'), x = await count(Ana, AXE); ok(i === 1000 && c + x * 20 === 500, '  e continua fechando depois de sair e voltar [' + [i, c, x] + ']'); errs.push(...Ana.errs);
            }
        });
    },
    /* o servidor corrigiu um save e a pessoa mexeu na mochila antes de a mochila corrigida chegar */
    async acerto(errs) {
        await game(['Ana'], errs, async (W, P, Ana) => {
            await give(Ana, [[ITEM, 1000], ['Coins', 100]]); await net(Ana, { '/me': 1500 }); const asked = Ana.waitForRequest('**/api/me', { timeout: 15000 }).then(() => true, () => false);
            await Ana.evaluate(() => { addInvItem('Logs', 300000); return saveDataNow(false, { wait: true }); }); ok(await asked, 'preparo: o servidor corrigiu a mochila e o jogo pediu a certa'); await list(Ana, ITEM, 300, 50); await play(Ana, ITEM, 200, 100); await sleep(3000); await net(Ana, null); await calm(Ana); await sleep(1000);
            const s = await sum([Ana], ITEM); ok(s === 1000 && await sum([Ana], 'Bones') === 7, 'anunciar, guardar e largar nesse meio tempo: a conta fecha [' + s + ']'); ok(await until(Ana, () => getInvCount('Logs') < 300000, null, 25000), 'e a correção do servidor chega depois'); await sleep(500); const z = await sum([Ana], ITEM); ok(z === 1000, '  sem mexer no resto [' + z + ']');
        });
    }
};
(async () => {
    const only = process.argv.slice(2).filter((a) => PARTS[a]); for (const p of only.length ? only : Object.keys(PARTS)) { console.log(p + ':'); const errs = []; try { await PARTS[p](errs); } catch (e) { ok(false, 'exceção: ' + e.stack.split('\n').slice(0, 3).join(' ')); } ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 4).join(' | ') : '')); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
