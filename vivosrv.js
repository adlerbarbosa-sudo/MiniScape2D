'use strict';
/* Dragonmoor — VILA VIVA no servidor: relógio, cobrança do jogador, monstros do portão, o que cada navegador recebe e o painel do Admin.
   Regras em vivosim.js, tabelas em vivodata.js, lugares em vivoworld.js. Tela: public/vivo.js e public/vivoadm.js.
   • Guardado em db.vivo = { on, d } (d = o estado em texto): fora do mundo salvo, trocado no máximo 1 vez por minuto e junto de toda compra ou entrega.
   • Compra e entrega: tudo é conferido e cobrado na mochila GRAVADA da conta, e o irev sobe junto (o mesmo caminho do Ferreiro, itemlevelsrv.js). Pedido repetido, aba antiga ou queda no meio não duplica nem some.
   • Ninguém recebe posição: vai o plano (de onde, até onde, quando) e só quando muda. Preço e estoque só quando a loja ou o quadro abre.
   POST /api/vivo { a: 'loja', s } · { a: 'quadro' } · { a: 'npc', i } · { a: 'peca', id, cost } · { a: 'prato', i, q, cost } · { a: 'entrega', id, q, pay } */
const D = require('./vivodata.js'), SIM = require('./vivosim.js'), createWorld = require('./vivoworld.js'), IL = require('./public/itemlevel.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const RAID = 9600000, SAVE_MS = 60000, CATCH = 6 * D.DAY, INV = 100, NEAR = 460;   // CATCH: depois de uma parada, a vila vive no máximo 6 dias do jogo (2 h) de uma vez

function cleanDB(d) { return isObj(d) && typeof d.d === 'string' && d.d.length < 400000 ? { on: d.on === false ? false : true, d: d.d, hold: isObj(d.hold) ? d.hold : {} } : { on: !(isObj(d) && d.on === false), d: '', hold: {} }; }

module.exports = function createVivo(o) {   // o: { getDB, sec, invRev, persistNow, markDirty, playerAt, guild(user) -> [id, membros], isNew(user), itemlv, mobs(): serverMobs, noteDeath, now }
    const now = o.now || Date.now, db = () => o.getDB(), W = createWorld({ world: () => db().worldData, ver: () => db().mapVersion, items: () => db().itemDB });
    let V = null, dirtyAt = 0, spent = { n: 0, ms: 0, max: 0 };
    const cfg = () => db().vivo || (db().vivo = cleanDB(null)), ready = () => { const w = db().worldData; return !!(w && w[D.VILLAGE] && Array.isArray(w[D.VILLAGE].entities) && db().itemDB); };
    /* o estado entra na memória na primeira vez que o mundo existe */
    function load() {
        if (V || !ready() || !cfg().on) return V; let S = null; const t = now(); try { S = cfg().d ? SIM.clean(JSON.parse(cfg().d)) : null; } catch (e) { S = null; }
        if (S) { V = SIM.make(W, S); const gap = t - S.t; if (gap > CATCH) V.shift(gap - CATCH); else if (gap < 0) V.shift(gap); for (const n of Object.values(S.npc)) n.s = ++S.seq; } else V = SIM.make(W, SIM.create(W, (t / 1000) >>> 0, t - D.DAY));   // vila nova: já começa com um dia vivido
        return V;
    }
    function store(force) { if (!V) return; const t = now(); if (!force && t - dirtyAt < SAVE_MS) return; dirtyAt = t; db().vivo = { on: cfg().on, d: JSON.stringify(V.S), hold: cfg().hold }; if (!force) o.markDirty(); }
    /* cidade redesenhada (ou mexida no Dev): quem ia para um lugar que mudou refaz o plano do dia na hora */
    let sigV, sig = ''; const KEY = ['forja', 'taverna', 'taverna_in', 'mesa', 'praca', 'quadro', 'igreja', 'casa', 'lavoura', 'portao_o', 'portao_l', 'portao_n', 'portao_s'];
    function moved() {
        if (sigV === db().mapVersion) return; sigV = db().mapVersion; const s = JSON.stringify(KEY.map((k) => W.spots(k))), was = sig; sig = s; if (!was || was === s || V.S.raid) return;
        for (const n of Object.values(V.S.npc)) { n.plan = []; if (n.act) n.act.t1 = Math.min(n.act.t1, now()); } V.S.seq++;
    }
    function tick() {
        if (!cfg().on || !load()) return; moved(); const a = process.hrtime.bigint(), S = V.S, was = S.raid, t = now(); V.advance(t, 400); const ms = Number(process.hrtime.bigint() - a) / 1e6; spent.n++; spent.ms += ms; if (ms > spent.max) spent.max = ms;
        if (was || S.raid) mirror(); live(t); store(false);
    }

    /* ---------- monstros do portão: a vida que os jogadores veem é a mesma que os guardas gastam ---------- */
    const rid = (R, i) => RAID + (R.id % 4000) * 10 + i, idx = (map, id) => { const R = V && V.S.raid, n = Number(id); if (!R || R.m !== map || !(n >= RAID && n < RAID + 40000)) return -1; const i = n - rid(R, 0); return i >= 0 && i < R.mob.length ? i : -1; };
    const hpOf = (sp) => { const d = db().npcDB && own(db().npcDB, sp) ? db().npcDB[sp] : null; return d && d.hp > 0 ? d.hp : 0; };
    const isId = (id) => Number(id) >= RAID && Number(id) < RAID + 40000, mob = (map, id) => (idx(map, id) < 0 ? null : { sp: V.S.raid.sp, hp: hpOf(V.S.raid.sp) }), fallen = (map, id) => { const i = idx(map, id); return isId(id) && (i < 0 || !(V.S.raid.mob[i] > 0)); };
    function mirror() {
        const M = o.mobs(), S = V.S, R = S.raid; for (const m of Object.keys(M)) for (const id of Object.keys(M[m])) if (isId(id)) { const i = idx(m, id), sm = M[m][id]; if (i < 0) { if (sm.isDead && now() - sm.deadTime > 8000) delete M[m][id]; else if (!sm.isDead) { sm.isDead = true; sm.hp = 0; sm.deadTime = now(); sm.aggro = null; } } }
        if (!R || !M[R.m]) return; const hp = hpOf(R.sp); R.mob.forEach((h, i) => { const id = rid(R, i), sm = M[R.m][id], v = Math.ceil(h / R.mx * hp); if (!sm) { if (h < R.mx) M[R.m][id] = { hp: v, maxHp: hp, aggro: null, isDead: !(h > 0), deadTime: now() }; return; } if (h <= 0 && !sm.isDead) { sm.isDead = true; sm.hp = 0; sm.deadTime = now(); sm.aggro = null; } else if (h > 0 && v < sm.hp) sm.hp = v; });
    }
    function onHit(user, map, id, dmg) { const i = idx(map, id); if (i < 0) return; const hp = hpOf(V.S.raid.sp); if (hp) V.hit(i, dmg / hp, user); }
    function onKill(user, sp, map) { if (V && cfg().on && sp) V.killed(map, sp); }
    const wild = (map) => own(D.ECO, map) && !!V && cfg().on;
    /* região com pouco bicho: quem morre demora mais a voltar (de 1x a 8x) */
    function slow(map, sp) { if (!V || !cfg().on || !sp || !own(D.ECO, map) || !own(D.ECO[map].sp, sp)) return 1; return 1 + 7 * Math.pow(1 - Math.min(1, V.full(map, sp)), 1.5); }

    /* ---------- com gente olhando, a caça e a guarda são de verdade ----------
       Bicho que um jogador já feriu é do jogador: o caçador larga.
   al = { morador: { m, id, f } }: o bicho do mapa que ele persegue agora. O caçador abate um a cada 20 s mais ou menos; o guarda parte para cima do monstro que chegar perto do posto.
       As posições vêm do que o servidor já tem (mobPos); sem jogador no mapa, nada disto roda */
    let al = {}, lastShot = {}; const boot = now();
    function live(t) {
        if (t - boot < 45000) return;   // servidor acabou de voltar: quem estava lutando retoma o bicho dele primeiro
        const S = V.S, P = o.players(), seen = new Set(); for (const u of Object.keys(P)) seen.add(P[u].map); let ch = false; const drop = (id) => { if (al[id]) { delete al[id]; ch = true; } };
        for (const id of Object.keys(S.npc)) {
            const n = S.npc[id], a = n.act, hunt = a && a.k === 'caca', post = a && (a.k === 'guarda' || a.k === 'ronda') && n.hp > 30; if (!(hunt || post) || !seen.has(a.m) || S.pausa) { drop(id); continue; } const mp = o.mobPos()[a.m]; if (!mp) { drop(id); continue; }
            const M = o.mobs()[a.m] || (o.mobs()[a.m] = Object.create(null)), alive = (k) => mp[k] && !(M[k] && (M[k].isDead || (hunt && (M[k].aggro || M[k].hp < M[k].maxHp)))), taken = new Set(Object.values(al).map((x) => x.id)); let q = al[id];
            if (q && (!alive(q.id) || q.m !== a.m || Math.hypot(mp[q.id].x - a.b[0], mp[q.id].y - a.b[1]) > (hunt ? 620 : 330))) { drop(id); q = null; if (hunt) lastShot[id] = t; }
            if (!q) {
                if (hunt && t - (lastShot[id] || 0) < 15000) continue; let bd = hunt ? 480 : 230, best = null; for (const k of Object.keys(mp)) { const d = Math.hypot(mp[k].x - a.b[0], mp[k].y - a.b[1]); if (d < bd && alive(k) && !taken.has(k) && (hunt ? o.species(a.m, k) === a.i.sp : foe(o.species(a.m, k)))) { bd = d; best = k; } }
                if (best) { al[id] = { m: a.m, id: best, f: t + (hunt ? 5500 : 1500) }; ch = true; } continue;
            }
            if (t < q.f) continue; const sm = M[q.id] || (M[q.id] = { hp: 0, maxHp: o.maxHp(a.m, q.id), aggro: null, isDead: false, deadTime: 0 }); if (!sm.hp) sm.hp = sm.maxHp; if (!(sm.maxHp > 0)) { drop(id); continue; }
            sm.hp -= hunt ? sm.maxHp : sm.maxHp * V.power(n) * 0.012; if (!hunt && Math.random() < 0.35) n.hp = Math.max(25, n.hp - (n.eq ? 1 : 2));
            if (sm.hp <= 0) { sm.hp = 0; sm.isDead = true; sm.deadTime = t; sm.aggro = null; o.noteDeath(a.m, q.id, t); V.killed(a.m, o.species(a.m, q.id)); lastShot[id] = t; drop(id); }
        }
        if (ch) S.seq++;
    }
    const foe = (sp) => { const d = sp && db().npcDB && own(db().npcDB, sp) ? db().npcDB[sp] : null; return !!d && d.behavior === 'aggressive' && d.maxHit > 0 && d.group !== 'chefe'; };

    /* ---------- o que vai no sync ---------- since: o último número que o navegador tem. Nada mudou: nada vai */
    const MAPS = new Set([D.VILLAGE, 'loja_ferreiro', 'floresta', 'trilha_elfica', 'mina']), pack = (a) => { const l = [a.k, a.m, Math.round(a.a[0]), Math.round(a.a[1]), Math.round(a.b[0]), Math.round(a.b[1]), Math.round(a.t0), Math.round(a.t1)]; if (a.i !== undefined) l.push(isObj(a.i) ? a.i.sp : a.i); return l; };
    const onMap = (map) => MAPS.has(map) || /^taverna/.test(map);
    function view(map, since) {
        if (!cfg().on || !V) return since ? { s: 0 } : undefined; if (!onMap(map)) return undefined; const S = V.S; if (since === S.seq) return undefined; const all = !(since > 0) || since > S.seq, out = { s: S.seq, n: {} }; let c = 0;
        for (const id of Object.keys(S.npc)) { const n = S.npc[id]; if (n.act && (all || n.s > since)) { out.n[id] = pack(n.act); c++; } }
        if (all) out.w = Object.keys(D.NPCS).map((id) => [id, D.NPCS[id].n, S.npc[id].job, D.NPCS[id].look || 0]); if (!c) delete out.n;
        const R = S.raid; out.r = R ? { id: rid(R, 0), sp: R.sp, m: R.m, x: Math.round(R.x), y: Math.round(R.y), g: R.g, n: R.mob.length, hp: hpOf(R.sp) } : 0; for (const id of Object.keys(al)) if (al[id].m === map) (out.al || (out.al = {}))[id] = al[id].id; if (S.pausa) out.p = 1; return out;
    }

    /* ---------- o jogador ---------- */
    const who = (user) => { const g = o.guild(user) || ['', []]; return { g: g[0] || '', mem: g[1] || [], novo: o.isNew(user) }; }, no = (status, error, x) => Object.assign({ status, error }, x);
    function near(user, places) { const p = o.playerAt(user); if (!p) return false; return places.some((n) => W.spots(n).some((q) => q.m === p.map && Math.hypot(q.x - p.x, q.y - p.y) < NEAR)) || (places.includes('forja') && p.map === 'loja_ferreiro') || (places.includes('taverna') && /^taverna/.test(p.map)); }
    const trend = (i) => { const w = V.want(i), c = V.S.idx[i]; return w > c + 0.03 ? 1 : w < c - 0.03 ? -1 : 0; };
    function shop(s, user) {
        const S = V.S, w = who(user), t = now();
        if (s === 'forja') return { ok: true, s, base: D.BASICS.forja, by: D.NPCS.ferreiro.n, sk: Math.floor(S.npc.ferreiro.sk), left: V.left('peca', user, w, t), vit: S.shop.forja.vit.map((v) => ({ id: v.id, i: v.i, up: v.up, cost: V.gearPrice(v), base: D.GEAR[v.i].base, tr: trend(v.i) })), next: Object.keys(D.GEAR).filter((k) => !V.stockOf(k)).map((k) => ({ i: k, sk: D.GEAR[k].sk > S.npc.ferreiro.sk ? D.GEAR[k].sk : 0 })) };
        const spare = Math.max(0, Object.keys(D.DISH).reduce((a, k) => a + S.prato[k], 0) - D.RESERVE);
        return { ok: true, s: 'taverna', base: D.BASICS.taverna, left: V.left('prato', user, w, t), spare, pratos: Object.keys(D.DISH).map((k) => ({ i: k, q: Math.min(S.prato[k], spare), cost: V.price(k), base: D.DISH[k].base, tr: trend(k) })) };
    }
    const FAMA = ['Visitante', 'Amigo da Vila', 'Benfeitor da Vila', 'Herói da Vila'];
    function board(user) {
        const S = V.S, w = who(user), t = now(); return { ok: true, fama: own(S.fama, user) ? S.fama[user] : 0, tit: FAMA[V.tier(user)], prox: [50, 200, 600][V.tier(user)] || 0, enc: S.enc.map((e) => { const q = V.orderQuote(e.id, 10000, user, w, t); return { id: e.id, i: e.i, n: D.RAW[e.i].n, q: e.q, tot: e.tot, pay: e.pay, fim: Math.round(e.fim), max: q.ok ? q.qty : q.max || 0, why: q.ok || q.max ? '' : q.e }; }),
            falta: Object.keys(D.RAW).filter((k) => V.ratio(k) < 0.35).map((k) => D.RAW[k].n), eco: Object.keys(D.ECO).filter((r) => r !== 'pasto').map((r) => ({ n: D.ECO[r].n, sp: Object.keys(D.ECO[r].sp).map((k) => [D.PREY[k].n, Math.round(V.full(r, k) * 100)]) })), log: S.log.slice(-12).reverse().map((l) => [Math.round(l.t), l.x, l.k]), guerra: S.raid ? S.raid.g : '' };
    }
    const HUMOR = { '-1': 'com fome', 0: 'tranquilo', 1: 'com pressa: a vila está precisando', 2: 'satisfeito, tirou o dia para descansar' };
    function person(i) { if (!own(D.NPCS, i)) return no(400, 'Morador desconhecido.'); const n = V.S.npc[i], c = D.NPCS[i]; return { ok: true, i, n: c.n, job: D.JOBS[n.job], k: n.act.k, det: isObj(n.act.i) ? D.PREY[n.act.i.sp].n : n.act.i, bag: Object.keys(n.bag).map((k) => [k, n.bag[k]]), hp: Math.round(n.hp), fome: Math.round(n.fome), sk: Math.floor(n.sk), tool: n.kit ? [D.KIT[n.kit].n, n.tool > 0 ? 1 : 0] : null, eq: n.eq ? D.GEAR[n.eq.i].n : '', humor: HUMOR[n.humor] || '' }; }

    const qty = (x) => (Number.isInteger(x.qty) && x.qty > 0 ? x.qty : 1);
    function charge(pd, name, q) { const inv = Array.isArray(pd.inventory) ? pd.inventory : [], ok = (x) => x && x.name === name && !x.ench && !x.enchanted; if (inv.reduce((a, x) => a + (ok(x) ? qty(x) : 0), 0) < q) return false; for (let i = inv.length - 1; i >= 0 && q > 0; i--) { const x = inv[i]; if (!ok(x)) continue; const h = qty(x); if (h > q) { x.qty = h - q; q = 0; } else { q -= h; inv.splice(i, 1); } } return true; }
    function give(pd, name, q, set) {
        const b = own(db().itemDB, name) ? db().itemDB[name] : null; if (!b) return false; const inv = Array.isArray(pd.inventory) ? pd.inventory : (pd.inventory = []);
        if (b.stackable) { const s = inv.find((x) => x && x.name === name && x.stackable && !x.ench && qty(x) + q <= 2147483647); if (s) { s.qty = qty(s) + q; return true; } if (inv.length >= INV) return false; inv.push(Object.assign({}, b, { qty: q })); return true; }
        if (inv.length + q > INV) return false; for (let i = 0; i < q; i++) { const it = Object.assign({}, b); if (set) set(it); inv.push(it); } return true;
    }
    const commit = (user, u, pd, ip, what) => { pd.irev = o.invRev(u) + 1; u.playerData = pd; o.sec.slog('VILA', user, ip, what); store(true); o.persistNow(); return pd.irev; };
    function act(user, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.'); if (!cfg().on || !load()) return no(400, 'A vila está parada agora.', { off: 1 }); const t = now(); V.advance(t, 400);
        if (b.a === 'npc') return person(b.i); if (b.a === 'loja') return near(user, [b.s === 'forja' ? 'forja' : 'taverna']) ? shop(b.s === 'forja' ? 'forja' : 'taverna', user) : no(400, 'Chegue mais perto.'); if (b.a === 'quadro') return board(user);
        const u = db().users[user]; if (!u || !isObj(u.playerData)) return no(400, 'Não deu agora. Tente de novo.'); if (V.S.pausa) return no(400, 'O tempo está parado na vila. Volte daqui a pouco.');
        const pd = JSON.parse(JSON.stringify(u.playerData)); if (pd.escrow || (pd.mkt && (pd.mkt.create || pd.mkt.buy || pd.mkt.gild))) return no(409, 'Termine a troca ou o anúncio antes.'); const w = who(user);
        if (b.a === 'peca' || b.a === 'prato') {
            const gear = b.a === 'peca'; if (!near(user, [gear ? 'forja' : 'taverna'])) return no(400, 'Chegue mais perto da loja.'); const q = V.quote(b.a, gear ? b.id : b.i, gear ? 1 : b.q, user, w, t); if (!q.ok) return no(400, q.e, { max: q.max }); if (b.cost !== q.cost) return no(409, 'O preço mudou. Confira e tente de novo.', { re: 1 });
            const name = gear ? q.v.i : b.i; if (!charge(pd, 'Coins', q.cost)) return no(400, 'Faltam moedas.'); let iid, il; const ok = give(pd, name, q.qty, gear ? (it) => { it.mk = D.NPCS.ferreiro.n; if (q.v.up) { il = Math.min(IL.row(name).b, IL.row(name).a + q.v.up); iid = o.itemlv().grant(user, name, il, 0); IL.setPiece(it, il, 0, iid); } } : null); if (!ok) return no(400, 'Mochila cheia: libere espaço.');
            V.buy(b.a, gear ? 0 : b.i, q, user, w, t); if (gear) { const h = cfg().hold, m = own(h, user) ? h[user] : (h[user] = {}), e = own(m, name) && m[name][1] > t ? m[name] : (m[name] = [0, 0]); e[0]++; e[1] = t + D.HOLD; }
            return { ok: true, irev: commit(user, u, pd, ip, 'comprou ' + q.qty + ' ' + name + ' por ' + q.cost), i: name, q: q.qty, cost: q.cost, il, iid, mk: gear ? D.NPCS.ferreiro.n : undefined, shop: shop(gear ? 'forja' : 'taverna', user) };
        }
        if (b.a === 'entrega') {
            if (!near(user, ['quadro'])) return no(400, 'Chegue mais perto do quadro.'); const q = V.orderQuote(b.id, b.q, user, w, t); if (!q.ok) return no(400, q.e, { max: q.max }); if (b.pay !== q.pay) return no(409, 'A encomenda mudou. Confira e tente de novo.', { re: 1 });
            if (!charge(pd, q.enc.i, q.qty)) return no(400, 'Você não tem tudo isso na mochila.'); if (!give(pd, 'Coins', q.pay)) return no(400, 'Mochila cheia: libere espaço.'); const i = q.enc.i; V.deliver(q, user, w, t);
            return { ok: true, irev: commit(user, u, pd, ip, 'entregou ' + q.qty + ' ' + i + ' por ' + q.pay), i, q: q.qty, pay: q.pay, quadro: board(user) };
        }
        return no(400, 'Pedido inválido.');
    }
    /* peça comprada da vila não vai ao mercado nem à troca por 3 dias. have: quantas a pessoa tem depois de tirar as que quer passar adiante */
    function held(user, item, q) { const h = cfg().hold, m = own(h, user) ? h[user] : null, e = m && own(m, item) ? m[item] : null; if (!e) return ''; if (e[1] <= now()) { delete m[item]; if (!Object.keys(m).length) delete h[user]; return ''; } const u = db().users[user], pd = u && u.playerData; let n = 0; const add = (x) => { if (x && x.name === item) n += qty(x); }; if (pd) { for (const l of ['inventory', 'bank', 'chest']) if (Array.isArray(pd[l])) pd[l].forEach(add); if (isObj(pd.equipment)) Object.values(pd.equipment).forEach(add); } return n - q >= e[0] ? '' : 'Peça comprada na vila só pode ser passada adiante depois de 3 dias.'; }

    /* ---------- Admin ---------- */
    function adminView() {
        if (!cfg().on) return { ok: true, on: false }; if (!load()) return { ok: true, on: true, wait: 1 }; const S = V.S;
        return { ok: true, on: true, pausa: S.pausa, dia: S.day - (S.hist.length ? S.hist[0].d : S.day), tes: Math.round(S.tes), obra: S.obra, lojas: Object.keys(S.shop).map((s) => ({ s, c: S.shop[s].c, vend: S.shop[s].sold })), npc: Object.keys(S.npc).map((i) => { const n = S.npc[i], p = person(i); return { i, n: p.n, jobk: n.job, job: p.job, k: p.k, det: p.det, c: n.c, hp: p.hp, fome: p.fome, sk: p.sk, bag: p.bag, tool: p.tool, humor: p.humor, eq: p.eq, troca: D.SWAP.includes(n.job) ? 1 : 0 }; }),
            raw: Object.keys(D.RAW).map((k) => ({ i: k, n: D.RAW[k].n, q: V.stockOf(k), a: D.RAW[k].alvo, p: V.price(k), x: +S.idx[k].toFixed(2), s: D.RAW[k].shop })), pratos: Object.keys(D.DISH).map((k) => ({ i: k, n: D.DISH[k].n, q: S.prato[k], a: D.DISH[k].alvo, p: V.price(k), x: +S.idx[k].toFixed(2) })), pecas: Object.keys(D.GEAR).map((k) => ({ i: k, n: D.GEAR[k].n, q: V.stockOf(k), a: D.GEAR[k].max, p: V.price(k), x: +S.idx[k].toFixed(2), sk: D.GEAR[k].sk })),
            eco: Object.keys(D.ECO).map((r) => ({ r, n: D.ECO[r].n, sp: Object.keys(D.ECO[r].sp).map((k) => ({ i: k, n: D.PREY[k].n, q: Math.round(S.eco[r][k]), k: D.ECO[r].sp[k][0] })) })), enc: S.enc.map((e) => ({ n: D.RAW[e.i].n, q: e.q, tot: e.tot, pay: e.pay })), regras: Object.keys(D.RULES).map((k) => ({ i: k, v: V.rule(k), a: D.RULES[k][1], b: D.RULES[k][2], t: D.RULES[k][3] })), oficios: D.SWAP.map((k) => [k, D.JOBS[k]]), log: S.log.slice(-25).reverse().map((l) => [Math.round(l.t), l.x]), hist: S.hist.slice(-72), conta: V.audit(), peso: { ms: +(spent.ms / Math.max(1, spent.n)).toFixed(3), max: +spent.max.toFixed(2), kb: +(JSON.stringify(S).length / 1024).toFixed(1) } };
    }
    function adminAct(user, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.');
        if (b.op === 'liga') { if (!b.v) store(true); db().vivo = Object.assign({}, cfg(), { on: !!b.v }); if (!b.v) V = null; o.sec.slog('ADMIN-VILA', user, ip, b.v ? 'ligou' : 'desligou', true); o.persistNow(); return adminView(); }
        if (b.op === 'zera') { V = null; db().vivo = { on: true, d: '', hold: cfg().hold }; load(); store(true); o.sec.slog('ADMIN-VILA', user, ip, 'recomeçou a vila', true); o.persistNow(); return adminView(); }
        if (!cfg().on || !load()) return no(400, 'A vila está desligada.'); V.advance(now(), 400); const r = V.admin(b); if (!r) return no(400, 'Não deu para fazer isso.'); o.sec.slog('ADMIN-VILA', user, ip, r, true); if (V.S.raid) mirror(); store(true); o.persistNow(); return adminView();
    }
    return { tick, view, act, adminView, adminAct, mob, isId, fallen, onHit, onKill, slow, wild, held, store: () => store(true), rebind: () => { V = null; }, cleanDB, _: { V: () => load(), W, spent } };
};
module.exports.cleanDB = cleanDB;
