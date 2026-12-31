'use strict';
/* MiniScape 2D — base da guilda no SERVIDOR (autoridade).
   • Base: uma porta (house_door com gb e gk = chave da guilda) que o Admin põe em qualquer construção. O interior é um mapa só do cliente ('base_guilda');
     aqui cada guilda tem a sua sala, 'guilda_<chave>'. Só entra quem é da guilda (e o Admin), e só enquanto a porta existir.
   • Estandarte: conferido por public/guildflag.js. Só vai para os outros jogadores quando a guilda tem base.
   • Arca e doação: o cliente tira o item da mochila e GRAVA o pendente (playerData.mkt.gild, com nonce) antes de pedir. Aqui vale o que está no save, uma vez só (done).
     Quem retira recebe pelo correio do mercado, que já entrega uma vez só.
   • Missões: sorteadas por guilda e por dia, contadas pelas mortes que o servidor decide, pagas pelo correio uma vez por pessoa.
   • Onde: guilda com base doa e pega missão na base (3 por dia para cada membro); guilda sem base, com o Mestre, na Casa dos Aventureiros (1 por dia).
     A conta do dia é da pessoa: ganhar ou perder a base, ou trocar de guilda, muda o limite e não a conta. Baú, treino e capa são só de quem tem base.
   • Treino: é da guilda e só dela. O XP de cada membro em cada treino fica em g.tr, nunca no save do jogador; treinar aqui não mexe nas perícias, e treinar em casa não mexe aqui.
     O líder abre e fecha cada treino e escolhe o foco, que rende o dobro (g.tc). Cada nível que alguém sobe rende XP para a guilda.
   Tudo da guilda fica em db.guilds[id]; o que é da conta ou do pedido fica em db.gbase. */
const GF = require('./public/guildflag.js');
const E = require('./public/engage.js');
const MIMIC = require('./mimicnames');
const RELIC_NAMES = require('./public/royalitems').NAMES;
const HORDA = require('./public/horda').NAMES;   // peças da invasão: também são pessoais
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), nul = () => Object.create(null);
const KEY_RE = /^[a-z0-9]{6}$/, NONCE_RE = /^[\w\-]{6,40}$/, ITEM_RE = /^[\p{L}\p{N}_.'’()+%!:\- ]{1,40}$/u, DAY_RE = /^\d{4}-\d{2}-\d{2}$/, BAD = new Set(['__proto__', 'constructor', 'prototype']);
const INNER = 'base_guilda', HALL = 'aventureiros', SLOTS = 120, LOG = 80, DESC = 140, COINS_PER_XP = 10, PER_DAY = 3, PER_DAY_HALL = 1, MAXQ = 2147483647, MAIL_SOFT = 200;
/* posto da missão: nível dos monstros, quantidade, moedas e XP da guilda no nível em que o posto abre */
const RANKS = [
    { r: 'F', lv: [1, 9], n: 10, coins: 100, xp: 15 }, { r: 'E', lv: [6, 17], n: 12, coins: 160, xp: 25 }, { r: 'D', lv: [14, 27], n: 14, coins: 240, xp: 40 }, { r: 'C', lv: [24, 38], n: 15, coins: 340, xp: 60 },
    { r: 'B', lv: [34, 52], n: 16, coins: 460, xp: 85, items: [['Greater Health Potion', 1]] }, { r: 'A', lv: [44, 80], n: 18, coins: 620, xp: 120, items: [['Greater Health Potion', 2]] }, { r: 'S', boss: 1, n: 2, coins: 900, xp: 180, items: [['Greater Health Potion', 3], ['Isca Dourada', 1]] }];
const TOP = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6];   // posto mais alto por nível da guilda (índice = nível)
/* treino da guilda: chave = móvel. Nível n pede 100 x n de XP para o próximo; subir para o nível n rende 5 x n de XP à guilda */
const TRAIN = { dummy: 'Espada', punchbag: 'Luta', archery: 'Arco', library: 'Estudo', hottub: 'Descanso' }, TR = { xp: 10, secs: 8, max: 50 }, trAt = (n) => 50 * n * (n - 1), trLvl = (x) => { let n = 1; while (n < TR.max && x >= trAt(n + 1)) n++; return n; };
const trView = (x) => { const lv = trLvl(x); return { lv, xp: x, at: x - trAt(lv), need: lv >= TR.max ? 0 : 100 * lv }; };
const pay = (rank, lvl) => Math.round(RANKS[rank].coins * (1 + 0.05 * (lvl - 1)) / 5) * 5;   // +5% por nível da guilda
const int = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
const cleanDesc = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DESC) : '');

/* ---------- estado vindo do disco ---------- */
function cleanGuild(g, out) {   // campos da base dentro da guilda; out já tem nome, líder, membros e XP
    if (KEY_RE.test(g.k)) out.k = g.k; const d = cleanDesc(g.desc); if (d) out.desc = d; const b = GF.clean(g.b); if (b) out.b = b;
    if (Array.isArray(g.chest)) { const seen = new Set(); out.chest = g.chest.filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && /^[\w\-]{1,40}$/.test(e.id) && !seen.has(e.id) && seen.add(e.id) && typeof e.item === 'string' && e.item.length <= 60 && int(e.qty, 0, MAXQ, 0) >= 1).slice(0, SLOTS * 2).map((e) => ({ id: e.id, item: e.item, qty: int(e.qty, 1, MAXQ, 1), by: String(e.by || '').slice(0, 20), t: int(e.t, 0, 4e12, 0) })); }
    if (Array.isArray(g.log)) out.log = g.log.filter((e) => e && typeof e === 'object' && /^(in|out|don|mis)$/.test(e.a)).slice(-LOG).map((e) => ({ t: int(e.t, 0, 4e12, 0), u: String(e.u || '').slice(0, 20), a: e.a, n: String(e.n || '').slice(0, 60), q: int(e.q, 0, MAXQ, 0) }));
    for (const f of ['don', 'mis', 'gxp']) { const o = nul(); if (g[f] && typeof g[f] === 'object') for (const u of Object.keys(g[f]).slice(0, 200)) if (!BAD.has(u) && u.length <= 20 && Number.isFinite(g[f][u]) && g[f][u] > 0) o[u] = Math.min(4e12, g[f][u]); out[f] = o; }
    if (g.q && DAY_RE.test(g.q.d) && Array.isArray(g.q.l)) out.q = { d: g.q.d, l: g.q.l.slice(0, 8).map(cleanMission).filter(Boolean) };
    const tr = nul(); if (g.tr && typeof g.tr === 'object') for (const u of Object.keys(g.tr).slice(0, 200)) { const e = g.tr[u]; if (BAD.has(u) || u.length > 20 || !e || typeof e !== 'object') continue; const o = nul(); for (const k of Object.keys(TRAIN)) if (Number.isFinite(e[k]) && e[k] > 0) o[k] = int(e[k], 0, 1e9, 0); if (Object.keys(o).length) tr[u] = o; } out.tr = tr;
    if (g.tc && typeof g.tc === 'object') out.tc = cleanTC(g.tc);
    const p = nul(); if (g.p && typeof g.p === 'object') for (const u of Object.keys(g.p).slice(0, 60)) { const e = g.p[u]; if (BAD.has(u) || !e || !DAY_RE.test(e.d)) continue; const a = nul(), c = nul(); for (const [src, dst, mx] of [[e.a, a, 1000], [e.c, c, 1]]) if (src && typeof src === 'object') for (const k of Object.keys(src).slice(0, 8)) if (/^m\d$/.test(k)) dst[k] = int(src[k], 0, mx, 0); p[u] = { d: e.d, a, c }; } out.p = p;
    return out;
}
function cleanTC(c) { const off = nul(); if (c.off && typeof c.off === 'object') for (const k of Object.keys(TRAIN)) if (hasOwn(c.off, k) && c.off[k]) off[k] = 1; return { off, f: typeof c.f === 'string' && hasOwn(TRAIN, c.f) ? c.f : '' }; }
function cleanMission(q) { if (!q || !/^m\d$/.test(q.id) || !(q.r >= 0 && q.r < RANKS.length)) return null; const o = { id: q.id, r: q.r | 0, need: int(q.need, 1, 1000, 1), coins: int(q.coins, 0, 100000, 0), xp: int(q.xp, 0, 10000, 0) }; if (typeof q.sp === 'string' && /^[\w\-]{1,40}$/.test(q.sp)) { o.sp = q.sp; o.nm = String(q.nm || q.sp).slice(0, 40); } else o.boss = 1; return o; }
function cleanDB(d) {
    const out = { done: nul(), ask: nul(), day: nul() }; if (!d || typeof d !== 'object') return out;
    if (d.done && typeof d.done === 'object') for (const k of Object.keys(d.done).slice(-4000)) if (k.length <= 120 && !BAD.has(k)) out.done[k] = d.done[k] === 2 ? 2 : 1;
    if (d.ask && typeof d.ask === 'object') for (const k of Object.keys(d.ask).slice(0, 500)) if (KEY_RE.test(k) && d.ask[k]) out.ask[k] = { u: String(d.ask[k].u || '').slice(0, 20), t: int(d.ask[k].t, 0, 4e12, 0) };
    if (d.day && typeof d.day === 'object') for (const u of Object.keys(d.day).slice(0, 20000)) if (!BAD.has(u) && d.day[u] && DAY_RE.test(d.day[u].d)) out.day[u] = { d: d.day[u].d, n: int(d.day[u].n, 0, 100, 0) };
    return out;
}

function createGuildBase(ctx) {
    const { getDB, extras, sec, markDirty, touch, activePlayers, isAdmin } = ctx, now = () => (ctx.now ? ctx.now() : Date.now());
    const err = (e, code) => (code ? { error: e, code } : { error: e }), G = () => getDB().guilds, S = () => { const db = getDB(); return db.gbase || (db.gbase = cleanDB(null)); };
    const lvlOf = (g) => Math.min(11, Math.floor(Math.sqrt((g.xp || 0) / 3000)) + 1), rnd = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0');
    let keys = null, keysN = -1;
    /* chave curta de cada guilda: não muda nunca, então a porta continua valendo */
    function keyOf(g) { if (KEY_RE.test(g.k)) return g.k; const used = new Set(Object.values(G()).map((x) => x.k)); let k; do k = rnd(); while (used.has(k)); g.k = k; keys = null; markDirty(); return k; }
    function byKey(k) { const all = G(), n = Object.keys(all).length; if (!keys || keysN !== n) { keys = nul(); keysN = n; for (const id of Object.keys(all)) keys[keyOf(all[id])] = id; } const id = keys[k]; if (id && all[id] && all[id].k === k) return all[id]; if (id) keys = null; return null; }
    const mine = (user) => { const id = ctx.guildOf(user); return id ? G()[id] || null : null; };
    /* portas do mundo: chave -> onde está; hall = existe Casa dos Aventureiros */
    let door = { w: null, m: nul(), hall: false };
    function doors() {
        const w = getDB().worldData; if (door.w === w) return door; const m = nul(); let hall = false;
        if (w) for (const mk of Object.keys(w)) for (const o of (w[mk] && w[mk].entities) || []) if (o && o.type === 'house_door' && o.active !== false) { if (o.gb && typeof o.gk === 'string' && KEY_RE.test(o.gk) && !m[o.gk]) m[o.gk] = mk; if (o.adv) hall = true; }
        return (door = { w, m, hall: hall && !!(w && hasOwn(w, HALL)) });
    }
    const hasBase = (g) => !!(g && g.k && doors().m[g.k]);
    const roomOf = (map) => (typeof map === 'string' && /^guilda_[a-z0-9]{6}$/.test(map) ? map.slice(7) : null);
    /* quem pode estar na sala: membro (ou Admin), com a porta ainda no mundo */
    function allowed(user, map) { try { const k = roomOf(map), g = k && byKey(k); if (!g || !doors().m[k]) return false; return isAdmin(user) || g.members.includes(user); } catch (e) { return false; } }
    const inside = (user, g) => { const a = activePlayers[user]; return !!(a && g.k && a.map === 'guilda_' + g.k && now() - a.lastSeen < 15000); };
    /* onde a guilda doa e pega missão: na base ou, sem base, na Casa dos Aventureiros. Nunca nas duas */
    const inHall = (user) => { const a = activePlayers[user]; return !!(a && a.map === HALL && now() - a.lastSeen < 15000); }, served = (user, g) => (hasBase(g) ? inside(user, g) : inHall(user)), perDay = (g) => (hasBase(g) ? PER_DAY : PER_DAY_HALL);
    const where = (g, what) => (hasBase(g) ? 'Entre na base da sua guilda para ' : 'Fale com o Mestre, na Casa dos Aventureiros, para ') + what + '.';
    /* o que todos veem: só das guildas com base. ver muda quando qualquer desenho, nome ou base muda */
    let pub = { s: '', v: '0' };
    function flags() { const L = []; for (const k of Object.keys(doors().m)) { const g = byKey(k); if (g) L.push({ k, name: g.name, b: g.b || GF.NEUTRAL }); } return L; }
    let pubAt = 0; function ver() { const n = Date.now(); if (n - pubAt > 1000) { pubAt = n; const s = JSON.stringify(flags()); if (s !== pub.s) pub = { s, v: E.hash(s).toString(36) }; } return pub.v; }
    /* capa: chave da guilda de quem é membro de uma guilda com base e quer usar */
    const cape = (user, on) => { const g = on ? mine(user) : null; return g && hasBase(g) ? g.k : undefined; };
    const note = (g, u, a, n, q) => { (g.log || (g.log = [])).push({ t: now(), u, a, n, q }); if (g.log.length > LOG) g.log.splice(0, g.log.length - LOG); };
    const add = (g, f, u, n) => { const o = g[f] || (g[f] = nul()); o[u] = Math.round(((o[u] || 0) + n) * 100) / 100; };

    /* ---------- pendente gravado no save ---------- */
    const savedPD = (user) => { const db = getDB(), u = hasOwn(db.users, user) ? db.users[user] : null; return u && u.playerData && typeof u.playerData === 'object' ? u.playerData : null; };
    const pending = (user) => { const pd = savedPD(user), p = pd && pd.mkt && pd.mkt.gild; return p && typeof p === 'object' ? p : null; };
    function mark(k, v) {
        const d = S().done; d[k] = v; const ks = Object.keys(d); if (ks.length <= 4000) return; const keep = new Set(), db = getDB();
        for (const u of Object.keys(db.users)) { const p = pending(u); if (p) keep.add('p:' + u + ':' + p.nonce); } for (const o of ks.slice(0, ks.length - 3000)) if (!keep.has(o)) delete d[o];
    }
    /* o pendente aceito sai do save na mesma hora: não conta mais como item da pessoa */
    function drain(user) { const db = getDB(), u = db.users[user], pd = Object.assign({}, u.playerData); pd.mkt = null; u.playerData = pd; touch(user); }
    /* save que ainda traz um pendente já aceito (a resposta se perdeu no caminho): o pendente é ignorado */
    function guard(user, pd) { const p = pd && pd.mkt && typeof pd.mkt === 'object' && pd.mkt.gild; if (p && typeof p === 'object' && S().done['p:' + user + ':' + p.nonce] === 1) { delete pd.mkt.gild; if (!pd.mkt.create && !pd.mkt.buy) pd.mkt = null; return true; } return false; }

    const REFUSE = { chest: 'O baú da guilda está cheio.', no: 'Esse item não pode ir para o baú da guilda.', out: 'Entre na base da sua guilda para mexer no baú.', none: 'Você não está em uma guilda.' };
    function put(user, b, donate) {
        const qty = Math.floor(Number(b.qty)), item = donate ? 'Coins' : b.item, n = b.nonce; if (typeof n !== 'string' || !NONCE_RE.test(n) || typeof item !== 'string' || !(qty >= 1 && qty <= MAXQ)) return err('Não foi possível concluir. Tente de novo.');
        const dk = 'p:' + user + ':' + n, was = S().done[dk]; if (was === 1) return { ok: true, dup: 1 };
        const p = pending(user); if (!p || p.nonce !== n || p.item !== item || p.qty !== qty || p.k !== (donate ? 'don' : 'in')) return was === 2 ? err('Esse pedido foi recusado. Nada foi tirado de você.') : err('Guardando o seu progresso. Tente de novo em instantes.', 'PENDING');
        if (was === 2) return err('Esse pedido foi recusado. Nada foi tirado de você.');
        const no = (m) => { mark(dk, 2); markDirty(); return err(m); }, g = mine(user); if (!g) return no(REFUSE.none); keyOf(g);   // recusado vale para sempre: o cliente devolve o item sem risco de ele entrar depois
        if (donate ? !served(user, g) : !hasBase(g) || !inside(user, g)) return no(donate ? where(g, 'doar') : REFUSE.out);
        if (donate) { add(g, 'don', user, qty); g.xp = Math.min(2e9, Math.round(((g.xp || 0) + qty / COINS_PER_XP) * 100) / 100); note(g, user, 'don', 'Coins', qty); }
        else {
            if (!ITEM_RE.test(item) || MIMIC.NAMES.has(item) || RELIC_NAMES.has(item) || HORDA.has(item) || item === 'Untradable' || !sec.knownItem(item)) return no(REFUSE.no);
            const c = g.chest || (g.chest = []), st = sec.stackable(item) !== false, e = st && c.find((x) => x.item === item && x.qty + qty <= MAXQ);
            if (e) { e.qty += qty; e.by = user; e.t = now(); } else { const need = st ? 1 : qty; if (need > 200 || c.length + need > SLOTS) return no(REFUSE.chest); for (let i = 0; i < need; i++) c.push({ id: 'c' + now().toString(36) + rnd(), item, qty: st ? qty : 1, by: user, t: now() }); }
            note(g, user, 'in', item, qty);
        }
        mark(dk, 1); drain(user); markDirty(); return { ok: true, save: 1 };
    }
    function take(user, b) {
        const g = mine(user); if (!g) return err(REFUSE.none); if (!hasBase(g) || !inside(user, g)) return err(REFUSE.out);
        const qty = Math.floor(Number(b.qty)); if (typeof b.nonce !== 'string' || !NONCE_RE.test(b.nonce) || typeof b.id !== 'string' || !(qty >= 1)) return err('Não foi possível concluir. Tente de novo.');
        const dk = 't:' + user + ':' + b.nonce; if (S().done[dk]) return { ok: true, dup: 1 };
        const c = g.chest || [], i = c.findIndex((x) => x.id === b.id); if (i < 0) return err('Esse item já saiu do baú.'); const e = c[i]; if (qty > e.qty) return err('Só restam ' + e.qty + ' no baú.');
        if (extras.mailOf(user).length >= MAIL_SOFT) return err('Seu correio está cheio. Libere espaço na mochila antes de retirar.');
        mark(dk, 1); if (qty >= e.qty) c.splice(i, 1); else e.qty -= qty; note(g, user, 'out', e.item, qty); extras.pushMail(user, e.item, qty, 'Baú da guilda ' + g.name); markDirty(); return { ok: true, save: 1, item: e.item, qty };
    }

    /* ---------- missões ---------- */
    const today = () => E.dayKey(now());
    function board(g) {
        const d = today(); if (g.q && g.q.d === d) return g.q; const sp = ctx.species(), lvl = lvlOf(g), top = TOP[lvl], R = E.rng(E.hash('gm|' + keyOf(g) + '|' + d)), used = new Set(), l = [];
        [top, top, top - 1, top - 1, top - 2, 0].forEach((rk, i) => {
            rk = Math.max(0, rk); if (RANKS[rk].boss && !sp.bosses.length) rk--; let Q = RANKS[rk], o = { id: 'm' + i, r: rk, need: Q.n, coins: pay(rk, lvl), xp: Q.xp };
            if (Q.boss) { o.boss = 1; if (used.has('boss')) { o.need = Q.n + 1; o.coins = Math.round(o.coins * 1.4 / 5) * 5; } used.add('boss'); }
            else { let c = sp.list.filter((m) => m.lv >= Q.lv[0] && m.lv <= Q.lv[1] && !used.has(m.k)); if (!c.length) c = sp.list.filter((m) => !used.has(m.k)).sort((a, b) => Math.abs(a.lv - Q.lv[0]) - Math.abs(b.lv - Q.lv[0])).slice(0, 3); if (!c.length) return; const m = c[Math.floor(R() * c.length)]; used.add(m.k); o.sp = m.k; o.nm = m.name; o.lv = m.lv; }
            l.push(o);
        });
        g.q = { d, l }; markDirty(); return g.q;
    }
    function prog(g, user) { const d = today(), P = g.p || (g.p = nul()); let e = P[user]; if (!e || e.d !== d) { e = P[user] = { d, a: nul(), c: nul() }; for (const u of Object.keys(P)) if (P[u].d !== d) delete P[u]; markDirty(); } return e; }
    const dayN = (user) => { const s = S().day, e = s[user]; return e && e.d === today() ? e.n : 0; };
    function missions(user, g) { const q = board(g), p = prog(g, user); return { list: q.l.map((m) => ({ id: m.id, rank: RANKS[m.r].r, sp: m.sp, nm: m.nm, boss: m.boss, need: m.need, coins: m.coins, xp: m.xp, items: RANKS[m.r].items || [], on: hasOwn(p.a, m.id) ? 1 : 0, p: p.a[m.id] || 0, done: p.c[m.id] ? 1 : 0 })), left: Math.max(0, perDay(g) - dayN(user)), per: perDay(g), max: PER_DAY, lvl: lvlOf(g), top: RANKS[TOP[lvlOf(g)]].r }; }
    function onKill(user, sp) {
        const g = mine(user), e = g && g.p && g.p[user]; if (!e || e.d !== today() || !g.q || g.q.d !== e.d) return; let ch = false;
        for (const m of g.q.l) if (hasOwn(e.a, m.id) && !e.c[m.id] && e.a[m.id] < m.need && (m.sp ? m.sp === sp : ctx.isBoss(sp))) { e.a[m.id]++; ch = true; } if (ch) markDirty();
    }
    /* aceitas hoje e ainda não entregues, para o menu de missões fora da base (public/missoes.js). s muda a cada progresso: o sync só manda quando o cliente ainda não tem */
    function active(user) {
        const none = { s: '', l: [] }, g = mine(user), e = g && g.p && g.p[user]; if (!e || !g.q || e.d !== today() || g.q.d !== e.d || dayN(user) >= perDay(g)) return none; const h = hasBase(g) ? 0 : 1;   // h: entrega ao Mestre, na Casa dos Aventureiros
        const l = g.q.l.filter((m) => hasOwn(e.a, m.id) && !e.c[m.id]).map((m) => ({ id: m.id, rank: RANKS[m.r].r, sp: m.sp, nm: m.nm, boss: m.boss, need: m.need, p: e.a[m.id] })); return l.length ? { s: g.k + e.d + (h ? 'h' : '') + l.map((m) => m.id + ':' + m.p).join(), k: g.k, h, l } : none;
    }
    function accept(user, g, id) { const m = board(g).l.find((x) => x.id === id), p = prog(g, user); if (!m) return err('Essa missão não está mais no quadro.'); if (p.c[id]) return err('Você já fez essa missão hoje.'); if (hasOwn(p.a, id)) return { ok: true }; if (dayN(user) + Object.keys(p.a).filter((k) => !p.c[k]).length >= perDay(g)) return err(perDay(g) === 1 ? (dayN(user) ? 'Você já entregou a missão de hoje. Amanhã tem outra.' : 'É 1 missão por dia. Entregue ou largue a sua para pegar outra.') : 'São ' + perDay(g) + ' missões por dia. Entregue ou largue uma para pegar outra.'); p.a[id] = 0; markDirty(); return { ok: true }; }
    function claim(user, g, id) {
        const m = board(g).l.find((x) => x.id === id), p = prog(g, user); if (!m || !hasOwn(p.a, id)) return err('Você não pegou essa missão.'); if (p.c[id]) return err('Essa recompensa já foi entregue.'); if (p.a[id] < m.need) return err('Ainda falta: ' + p.a[id] + ' de ' + m.need + '.');
        if (dayN(user) >= perDay(g)) return err(hasBase(g) ? 'Você já recebeu ' + PER_DAY + ' missões hoje.' : 'Sem base, é 1 missão por dia, e você já entregou a de hoje.'); if (extras.mailOf(user).length >= MAIL_SOFT) return err('Seu correio está cheio. Libere espaço na mochila e volte.');
        p.c[id] = 1; S().day[user] = { d: today(), n: dayN(user) + 1 }; add(g, 'mis', user, 1); add(g, 'gxp', user, m.xp); g.xp = Math.min(2e9, (g.xp || 0) + m.xp); note(g, user, 'mis', RANKS[m.r].r, m.coins);
        const why = 'Missão da guilda ' + g.name; extras.pushMail(user, 'Coins', m.coins, why); for (const it of RANKS[m.r].items || []) extras.pushMail(user, it[0], it[1], why); markDirty(); return { ok: true, save: 1, coins: m.coins, xp: m.xp };
    }

    /* ---------- treino da guilda ---------- */
    const lastTr = nul(), tcOf = (g) => g.tc || (g.tc = cleanTC({}));
    function training(user, g) {
        const c = tcOf(g), mine = (g.tr && g.tr[user]) || {}, all = nul(); for (const k of Object.keys(TRAIN)) { all[k] = 0; for (const u of g.members) all[k] += (g.tr && g.tr[u] && g.tr[u][k]) || 0; }
        const out = { secs: TR.secs, per: TR.xp, lead: g.leader === user, off: Object.assign({}, c.off), f: c.f, list: Object.keys(TRAIN).map((k) => Object.assign({ k, n: TRAIN[k], all: all[k] }, trView(mine[k] || 0))) };
        out.who = g.members.map((u) => ({ u, l: Object.keys(TRAIN).map((k) => trLvl((g.tr && g.tr[u] && g.tr[u][k]) || 0)), now: inside(u, g) && activePlayers[u].tr ? activePlayers[u].tr.k : '' })); return out;
    }
    /* uma sessão terminada: quem está mesmo treinando, na sala, e no ritmo certo (o relógio é o do servidor) */
    function train(user, g, k) {
        if (!hasOwn(TRAIN, k)) return err('Não foi possível concluir. Tente de novo.'); const c = tcOf(g), a = activePlayers[user], n = now(); if (c.off[k]) return err('O líder fechou este treino por enquanto.', 'OFF');
        if (!a || !a.tr || a.tr.k !== k || n - (lastTr[user] || 0) < TR.secs * 1000 - 1200) return err('Continue treinando.', 'WAIT'); lastTr[user] = n;
        const T = g.tr || (g.tr = nul()), e = T[user] || (T[user] = nul()), b = trLvl(e[k] || 0), x = TR.xp * (c.f === k ? 2 : 1); e[k] = Math.min(trAt(TR.max), (e[k] || 0) + x); const v = trView(e[k]); let gx = 0;
        if (v.lv > b) { gx = 5 * v.lv; g.xp = Math.min(2e9, (g.xp || 0) + gx); add(g, 'gxp', user, gx); } markDirty(); return Object.assign({ ok: true, k, n: TRAIN[k], x, up: v.lv > b ? 1 : 0, gx }, v);
    }

    /* ---------- quadro de honra ---------- */
    function hall(g) { const top = (f) => g.members.map((u) => ({ u, v: Math.floor((g[f] && g[f][u]) || 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v || (a.u < b.u ? -1 : 1)).slice(0, 5); return { don: top('don'), mis: top('mis'), gxp: top('gxp') }; }
    function info(user, g) { const l = lvlOf(g), at = (n) => 3000 * n * n; return { k: keyOf(g), name: g.name, desc: g.desc || '', b: g.b || null, leader: g.leader, lead: g.leader === user, lvl: l, xp: Math.floor(g.xp || 0), base: at(l - 1), next: l >= 11 ? 0 : at(l), bonus: l - 1, hasBase: hasBase(g), asked: !!S().ask[g.k], rate: COINS_PER_XP, members: g.members.slice(), hall: hall(g) }; }

    function act(user, role, b) {
        if (!b || typeof b.a !== 'string') return err('Não foi possível concluir. Tente de novo.'); const g = mine(user);
        switch (b.a) {
            case 'flags': { const list = flags(); pubAt = 0; return { ok: true, v: ver(), list }; }
            case 'info': return g ? { ok: true, g: info(user, g) } : { ok: true, g: null, hall: doors().hall };
            case 'create': {
                const why = ctx.create(user, b.name); if (why.error) return why; const n = mine(user); keyOf(n); const d = cleanDesc(b.desc), f = GF.clean(b.b); if (d) n.desc = d; if (f) n.b = f; if (b.base === 1) S().ask[n.k] = { u: user, t: now() }; markDirty(); return { ok: true, save: 1, g: info(user, n) };
            }
            case 'edit': { if (!g) return err(REFUSE.none); if (g.leader !== user) return err('Só o líder muda o estandarte e a descrição.'); keyOf(g); if (b.desc !== undefined) g.desc = cleanDesc(b.desc); if (b.b !== undefined) { const f = GF.clean(b.b); if (!f) return err('Não foi possível ler o desenho. Tente de novo.'); g.b = f; } pubAt = 0; markDirty(); return { ok: true, g: info(user, g) }; }
            case 'ask': { if (!g) return err(REFUSE.none); if (g.leader !== user) return err('Só o líder pede a base.'); if (hasBase(g)) return err('A sua guilda já tem uma base.'); S().ask[keyOf(g)] = { u: user, t: now() }; markDirty(); return { ok: true, g: info(user, g) }; }
            case 'enter': { const k = String(b.k || ''), t = KEY_RE.test(k) ? byKey(k) : null; if (!t || !doors().m[k]) return err('Esta base ainda não tem guilda.'); if (!allowed(user, 'guilda_' + k)) return err('Só entra quem é da guilda ' + t.name + '.'); return { ok: true, k, name: t.name, b: t.b || GF.NEUTRAL, lvl: lvlOf(t), member: t.members.includes(user) }; }
            case 'chest': { if (!g) return err(REFUSE.none); if (!hasBase(g) || !inside(user, g)) return err(REFUSE.out); return { ok: true, slots: SLOTS, list: g.chest || [], log: (g.log || []).slice(-40).reverse() }; }
            case 'put': return put(user, b, false); case 'don': return put(user, b, true); case 'take': return take(user, b);
            case 'missions': case 'accept': case 'drop': case 'claim': {
                if (!g) return err(REFUSE.none); if (!served(user, g)) return err(hasBase(g) ? 'Fale com a recepcionista, dentro da base da sua guilda.' : where(g, 'ver as missões')); keyOf(g);
                const r = b.a === 'accept' ? accept(user, g, b.id) : b.a === 'claim' ? claim(user, g, b.id) : b.a === 'drop' ? (delete prog(g, user).a[prog(g, user).c[b.id] ? '-' : b.id], markDirty(), { ok: true }) : { ok: true }; return Object.assign(r, { m: missions(user, g) });
            }
            case 'trinfo': case 'train': case 'trset': {
                if (!g) return err('Só os membros da guilda treinam aqui.'); if (!hasBase(g) || (b.a !== 'trinfo' && !inside(user, g))) return err('Entre na base da sua guilda para treinar.'); if (b.a === 'train') return train(user, g, String(b.k));
                if (b.a === 'trset') { if (g.leader !== user) return err('Só o líder controla os treinos.'); g.tc = cleanTC({ off: b.off, f: b.f }); if (g.tc.off[g.tc.f]) g.tc.f = ''; markDirty(); }
                return { ok: true, t: training(user, g) };
            }
            /* ---- Admin ---- */
            case 'all': if (role !== 'admin') return err('Apenas administradores.'); return { ok: true, list: Object.values(G()).map((x) => ({ k: keyOf(x), name: x.name, desc: x.desc || '', leader: x.leader, n: x.members.length, lvl: lvlOf(x), b: x.b || null, at: doors().m[x.k] || '', ask: S().ask[x.k] || null })).sort((p, q) => !!q.ask - !!p.ask || p.name.localeCompare(q.name)) };
            case 'askdone': if (role !== 'admin') return err('Apenas administradores.'); delete S().ask[String(b.k)]; markDirty(); return { ok: true };
            case 'wipe': { if (role !== 'admin') return err('Apenas administradores.'); const t = KEY_RE.test(b.k) && byKey(b.k); if (!t) return err('Guilda não encontrada.'); delete t.b; delete t.desc; pubAt = 0; sec.slog('GUILD-WIPE', user, '-', 'estandarte e descrição apagados: ' + t.name, true); markDirty(); return { ok: true }; }
            default: return err('Não foi possível concluir. Tente de novo.');
        }
    }
    /* porta colocada: o pedido daquela guilda está atendido */
    function settle() { const a = S().ask; for (const k of Object.keys(a)) if (doors().m[k] || !byKey(k)) { delete a[k]; markDirty(); } }
    setInterval(() => { try { settle(); } catch (e) { console.error('[guilda]', e); } }, 5000).unref();
    /* o que impede alguém de sair: o último membro levaria o baú junto */
    const leaveBlock = (user) => { const g = mine(user); return g && g.members.length === 1 && g.chest && g.chest.length ? 'Você é o último membro: esvazie o baú da guilda antes de sair, senão os itens se perdem.' : ''; };
    const left = (g, user) => { if (g.p) delete g.p[user]; };
    /* criar guilda: depois que a Casa dos Aventureiros existe no mundo, é lá dentro */
    const createBlock = (user) => (doors().hall && !(activePlayers[user] && activePlayers[user].map === HALL) ? 'Para criar uma guilda, vá à Casa dos Aventureiros.' : '');
    const gained = (g, user, x) => add(g, 'gxp', user, x);
    return { act, allowed, roomOf, ver, cape, guard, onKill, leaveBlock, left, createBlock, gained, active, rebind: () => { keys = null; door = { w: null, m: nul(), hall: false }; pubAt = 0; }, _t: { board, byKey, doors } };
}
module.exports = createGuildBase; Object.assign(createGuildBase, { cleanGuild, cleanDB, RANKS, TOP, pay, COINS_PER_XP, PER_DAY, PER_DAY_HALL, SLOTS, INNER, HALL, TRAIN, TR, trLvl, trAt });
