'use strict';
/* MiniScape 2D — FAVORES DO REI (evento que só o admin habilita).
   O admin cria um desafio (sorteado por nível e dificuldade, tudo editável): uma sequência de provas extremamente difíceis, com prazo e número de favores.
   Quem termina todas ganha 1 FAVOR DO REI, que se gasta de um destes jeitos:
   - 'take':  levar UMA relíquia da sala do tesouro (public/royalitems.js), entregue pelo correio;
   - 'vault': acesso permanente ao porão do castelo (mapa castelo_porao).
   Provas (tudo contado AQUI, a partir do que o servidor já decide):
   - hunt:    derrotar N de uma espécie. Com `mins`, a prova tem relógio: o jogador aperta "começar" e, se o tempo acabar, recomeça do zero.
   - deliver: entregar N de um item que está na mochila (mesma conferência das missões especiais: sq.have / sq.addTake).
   - tour:    passar por uma lista de mapas, na ordem, com relógio.
   `alive: true` = cair reinicia a prova (quem avisa a queda é o navegador, como o resto da vida do jogador).
   Tudo fica em db.royal, fora do save do personagem: { events:{id}, prog:{id:{user}}, users:{user:{favors, vault, taken[]}} }. */
const { RELICS, NAMES, CASTLE_RE, VAULT_MAP } = require('./public/royalitems');
const BAL = require('./public/balance');
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ID_RE = /^f[a-z0-9]{4,14}$/, KEY_RE = /^[A-Za-z0-9_\-]{1,40}$/, ITEM_RE = /^[\p{L}\p{N}_.'’()+%!:\- ]{1,40}$/u;
const KINDS = ['hunt', 'deliver', 'tour'], MAX_EVENTS = 30, MAX_TRIALS = 8, DAY = 86400000;
const txt = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
const int = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };

function cleanTrial(t) {
    if (!t || typeof t !== 'object' || !KINDS.includes(t.k)) return null;
    const o = { k: t.k, title: txt(t.title, 40) || 'Prova' };
    if (t.k === 'hunt') { if (typeof t.species !== 'string' || !KEY_RE.test(t.species)) return null; o.species = t.species; o.n = int(t.n, 1, 5000, 0); if (!o.n) return null; if (txt(t.where, 90)) o.where = txt(t.where, 90); }
    else if (t.k === 'deliver') { if (typeof t.item !== 'string' || !ITEM_RE.test(t.item)) return null; o.item = t.item; o.n = int(t.n, 1, 100000, 0); if (!o.n) return null; }
    else { o.maps = (Array.isArray(t.maps) ? t.maps : []).filter((m) => typeof m === 'string' && KEY_RE.test(m) && !/^casa/.test(m)).slice(0, 12); if (o.maps.length < 2) return null; }
    const mins = int(t.mins, 0, 600, 0); if (t.k !== 'deliver' && mins) o.mins = mins; if (t.k === 'tour' && !o.mins) o.mins = 20;
    if (t.k !== 'deliver' && t.alive === true) o.alive = true;
    return o;
}
function cleanEvent(e, id) {
    if (!e || typeof e !== 'object' || typeof id !== 'string' || !ID_RE.test(id)) return null;
    const name = txt(e.name, 40), trials = (Array.isArray(e.trials) ? e.trials : []).slice(0, MAX_TRIALS).map(cleanTrial); if (name.length < 2 || !trials.length || trials.includes(null)) return null;
    return { id, name, desc: txt(e.desc, 200), tier: int(e.tier, 1, 3, 2), lvl: int(e.lvl, 1, 99, 1), slots: int(e.slots, 1, 1000, 1), end: int(e.end, 0, 8e15, 0), active: e.active === true, t: int(e.t, 0, 8e15, Date.now()), trials };
}
const dict = () => Object.create(null);
function cleanDB(d) {
    const out = { events: dict(), prog: dict(), users: dict() }; if (!d || typeof d !== 'object') return out;
    const each = (o, f) => { if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o)) f(k, o[k]); };
    each(d.events, (id, e) => { const c = cleanEvent(e, id); if (c) out.events[id] = c; });
    each(d.prog, (id, us) => { if (!out.events[id]) return; const n = out.events[id].trials.length, P = out.prog[id] = dict(); each(us, (u, p) => { if (p && typeof p === 'object') P[u] = { i: int(p.i, 0, n, 0), p: int(p.p, 0, 1e6, 0), at: int(p.at, 0, 8e15, 0), tries: int(p.tries, 0, 1e6, 0), won: int(p.won, 0, 8e15, 0) }; }); });
    each(d.users, (u, s) => { if (s && typeof s === 'object') out.users[u] = { favors: int(s.favors, 0, 99, 0), vault: s.vault === true, taken: [...new Set((Array.isArray(s.taken) ? s.taken : []).filter((r) => typeof r === 'string' && hasOwn(RELICS, r)))] }; });
    return out;
}

module.exports = function createRoyal(ctx) {
    const { getDB, extras, sec, sq, markDirty, activePlayers, herald, giftLog, isAdmin } = ctx;
    const D = () => { const db = getDB(); return db.royal || (db.royal = cleanDB(null)); };
    const own = (user) => { const U = D().users; return U[user] || (U[user] = { favors: 0, vault: false, taken: [] }); };
    const peek = (user) => D().users[user] || { favors: 0, vault: false, taken: [] };
    const fail = (error, code) => ({ ok: false, error, code });

    /* assinatura do que cada um vê: vai no sync, e o cliente só pede o estado de novo quando ela muda */
    const boot = Date.now().toString(36); let gv = 0; const uv = new Map();
    const bump = (user) => { if (user) uv.set(user, (uv.get(user) || 0) + 1); else gv++; markDirty(); };
    const sig = (user) => boot + '.' + gv + '.' + (uv.get(user) || 0);

    const hasVault = (user) => peek(user).vault === true || !!(isAdmin && isAdmin(user));
    const canEnter = (user, map) => map !== VAULT_MAP || hasVault(user);
    const inCastle = (user) => { const a = activePlayers[user]; return !!(a && CASTLE_RE.test(a.map)); };
    const npcName = (k) => { const n = getDB().npcDB; return (n && hasOwn(n, k) && n[k] && n[k].name) || k; };
    const mapName = (k) => { const w = getDB().worldData; return (w && hasOwn(w, k) && w[k] && w[k].name) || k; };
    function level(user) { const db = getDB(), pd = hasOwn(db.users, user) && db.users[user].playerData; return BAL.combatLevel(pd && pd.stats && pd.stats.skills); }

    /* ---------- andamento ---------- */
    const progOf = (id, user) => { const P = D().prog[id]; return P && P[user] ? P[user] : null; };
    const need = (t) => (t.k === 'tour' ? t.maps.length : t.n);
    const winners = (id) => { const P = D().prog[id] || {}; return Object.keys(P).filter((u) => P[u].won).sort((a, b) => P[a].won - P[b].won); };
    const left = (e) => Math.max(0, e.slots - winners(e.id).length);
    const openEv = (e) => e.active && (!e.end || Date.now() < e.end) && left(e) > 0;
    function reset(p, user) { p.at = 0; p.p = 0; p.tries++; bump(user); }
    function pause(ms) { if (!(ms > 0)) return; for (const id in D().prog) for (const u in D().prog[id]) { const p = D().prog[id][u]; if (p && p.at) p.at += ms; } markDirty(); }   // o tempo com o servidor parado não conta na prova
    function expire(e, p, user) { const t = e.trials[p.i]; if (t && t.mins && p.at && Date.now() > p.at + t.mins * 60000) reset(p, user); }
    function advance(e, p, user) {   // prova cumprida: vai para a próxima ou ganha o favor
        const t = e.trials[p.i]; if (!t || p.p < need(t)) return;
        p.i++; p.p = 0; p.at = 0;
        if (p.i >= e.trials.length && !p.won) {
            p.won = Date.now(); own(user).favors = Math.min(99, own(user).favors + 1);
            giftLog({ t: new Date().toISOString(), kind: 'royal-win', to: user, event: e.id, name: e.name }); sec.slog('ROYAL-WIN', user, '-', e.id + ' ' + e.name, true);
            const l = left(e); herald(user + ' venceu "' + e.name + '" e conquistou um Favor do Rei!' + (l ? ' Ainda resta' + (l > 1 ? 'm ' + l + ' favores.' : ' 1 favor.') : ' O desafio terminou.'));
            if (!l) e.active = false; bump(); if (ctx.persist) ctx.persist();
        }
        bump(user);
    }
    function award(user, why) {   // favor dado fora dos desafios do Admin: missão do Rei com nota alta (reisrv.js)
        own(user).favors = Math.min(99, own(user).favors + 1); giftLog({ t: new Date().toISOString(), kind: 'royal-rei', to: user, name: why }); sec.slog('ROYAL-REI', user, '-', why, true); herald(user + ' cumpriu uma missão do Rei com louvor e recebeu um Favor!'); bump(user); return own(user).favors;
    }
    function running(user, fn) {   // provas em andamento deste jogador (chamado a cada sync: sai logo quando não há evento)
        const E = D().events; for (const id in E) { const e = E[id]; if (!e.active) continue; const p = progOf(id, user); if (!p || p.won || !openEv(e)) continue; expire(e, p, user); const t = e.trials[p.i]; if (t && (!t.mins || p.at)) fn(e, p, t); }
    }
    function onKill(user, species) { if (species) running(user, (e, p, t) => { if (t.k !== 'hunt' || t.species !== species) return; p.p++; bump(user); advance(e, p, user); }); }
    function hunting(user, species) { let y = false; if (species) running(user, (e, p, t) => { if (t.k === 'hunt' && t.species === species) y = true; }); return y; }   // está numa prova desta espécie agora? (mercenário não ajuda: mercsrv.js)
    function onVisit(user, map) { running(user, (e, p, t) => { if (t.k !== 'tour' || t.maps[p.p] !== map) return; p.p++; bump(user); advance(e, p, user); }); }

    /* ---------- o que o jogador vê ---------- */
    function view(e, user) {
        const p = progOf(e.id, user); if (p) expire(e, p, user);
        const P = D().prog[e.id] || {};
        return { id: e.id, name: e.name, desc: e.desc, tier: e.tier, lvl: e.lvl, slots: e.slots, left: left(e), end: e.end, open: openEv(e), trials: e.trials, winners: winners(e.id).slice(0, 10), rivals: Object.keys(P).length,
            me: p ? { i: p.i, p: p.p, at: p.at, tries: p.tries, won: p.won } : null };
    }
    function state(user) {
        const u = peek(user), E = D().events, ev = [];
        for (const id in E) if (openEv(E[id]) || (progOf(id, user) && Date.now() - (progOf(id, user).won || E[id].end || E[id].t) < 3 * DAY)) ev.push(view(E[id], user));
        ev.sort((a, b) => b.open - a.open || a.end - b.end);
        return { ok: true, now: Date.now(), sig: sig(user), favors: u.favors, vault: hasVault(user), taken: u.taken, level: level(user), events: ev };
    }

    function act(user, b, ip) {
        b = b && typeof b === 'object' ? b : {}; const done = (x) => Object.assign(state(user), x || {});
        if (b.a === 'take') {
            const id = typeof b.relic === 'string' && hasOwn(RELICS, b.relic) ? b.relic : null, u = peek(user); if (!id) return fail('Essa peça não pode ser levada.');
            if (u.favors < 1) return fail('Só quem tem um Favor do Rei pode levar uma relíquia.', 'FAVOR');
            if (u.taken.includes(id)) return fail('Você já levou essa relíquia.', 'TAKEN');
            if (!inCastle(user)) return fail('Vá até a sala do tesouro para escolher a relíquia.', 'PLACE');
            const m = extras.giveMail(user, RELICS[id].item, 1, 'Favor do Rei'); if (!m) return fail('Seu correio está cheio. Esvazie-o e tente de novo.', 'MAIL');
            const o = own(user); o.favors--; o.taken.push(id); giftLog({ t: new Date().toISOString(), kind: 'royal-relic', to: user, item: RELICS[id].item, qty: 1, id: m, ip }); sec.slog('ROYAL-RELIC', user, ip, RELICS[id].item, true);
            herald(user + ' usou um Favor do Rei e levou do tesouro: ' + RELICS[id].item + '.'); bump(user); return done({ got: RELICS[id].item });
        }
        if (b.a === 'vault') {
            const u = peek(user); if (u.vault) return fail('O porão já está aberto para você.', 'TAKEN'); if (u.favors < 1) return fail('Só quem tem um Favor do Rei pode pedir isso.', 'FAVOR'); if (!inCastle(user)) return fail('Peça ao Rei, no salão do trono.', 'PLACE');
            const o = own(user); o.favors--; o.vault = true; giftLog({ t: new Date().toISOString(), kind: 'royal-vault', to: user, ip }); sec.slog('ROYAL-VAULT', user, ip, 'acesso ao porão', true); bump(user); return done({ vaultNow: true });
        }
        const e = typeof b.id === 'string' && ID_RE.test(b.id) ? D().events[b.id] : null; if (!e || !openEv(e)) return fail('Esse desafio já terminou.', 'CLOSED');
        let p = progOf(e.id, user);
        if (b.a === 'join') {
            if (p) return done(); if (!inCastle(user)) return fail('Aceite o desafio diante do Rei, no salão do trono.', 'PLACE');
            if (level(user) < e.lvl && !(isAdmin && isAdmin(user))) return fail('O Rei só aceita quem tem nível de combate ' + e.lvl + ' ou mais.', 'LEVEL');
            (D().prog[e.id] || (D().prog[e.id] = dict()))[user] = { i: 0, p: 0, at: 0, tries: 0, won: 0 }; bump(user); return done();
        }
        if (!p || p.won) return fail('Aceite o desafio primeiro.', 'JOIN'); expire(e, p, user); const t = e.trials[p.i];
        if (b.a === 'start') { if (!t.mins) return done(); if (!p.at) { p.at = Date.now(); p.p = 0; bump(user); } return done(); }
        if (b.a === 'fall') { if (t.alive && (p.at || (!t.mins && p.p))) { reset(p, user); return done({ fell: true }); } return done(); }
        if (b.a === 'giveup') { if (t.mins && p.at) reset(p, user); return done(); }
        if (b.a === 'deliver') {
            if (t.k !== 'deliver') return fail('Esta prova não pede entrega.'); if (!inCastle(user)) return fail('Entregue ao Rei, no salão do trono.', 'PLACE');
            if (sq.pendingTake(user)) return fail('Guardando o seu progresso. Tente de novo em instantes.', 'PENDING');
            const h = sq.have(user, t.item); if (h < t.n) return fail('Faltam ' + (t.n - h) + '× ' + t.item + ' na sua mochila.', 'PROG');
            sq.addTake(user, t.item, t.n, h - t.n); p.p = t.n; sec.slog('ROYAL-DELIVER', user, ip, t.n + 'x ' + t.item, true); advance(e, p, user); return done({ take: { item: t.item, qty: t.n } });
        }
        return fail('Não foi possível concluir. Tente de novo.');
    }

    /* ============================ SORTEIO DAS PROVAS ============================
       Só usa criaturas que nascem no mundo salvo e mapas ligados entre si; o relógio sai da conta de um jogador típico do nível pedido. */
    let wc = null;
    function world() {
        const w = getDB().worldData; if (wc && wc.w === w && Date.now() - wc.t < 60000) return wc;
        const sp = dict(), adj = dict(), skip = (k) => /^casa|^fenda/.test(k) || CASTLE_RE.test(k);
        for (const k of Object.keys(w || {})) {
            if (skip(k)) continue; const m = w[k], L = adj[k] = adj[k] || new Set();
            for (const o of (m && m.entities) || []) {
                if (!o || o.active === false && o.type !== 'enemy') continue;
                if (o.type === 'enemy' && typeof o.dbKey === 'string') { const s = sp[o.dbKey] || (sp[o.dbKey] = dict()); s[k] = (s[k] || 0) + 1; }
                if (o.type === 'portal' && typeof o.destMap === 'string' && hasOwn(w, o.destMap) && !skip(o.destMap)) L.add(o.destMap);
            }
            for (const e of (m && m.edges) || []) if (e && typeof e.to === 'string' && hasOwn(w, e.to)) L.add(e.to);
        }
        return (wc = { w, t: Date.now(), sp, adj });
    }
    function hops(a, b) { const { adj } = world(), seen = new Set([a]); let q = [a], n = 0; while (q.length) { if (q.includes(b)) return n; const nx = []; for (const x of q) for (const y of adj[x] || []) if (!seen.has(y)) { seen.add(y); nx.push(y); } q = nx; n++; } return -1; }
    const whereOf = (sp) => { const s = world().sp[sp] || {}; return Object.keys(s).sort((a, b) => s[b] - s[a]).slice(0, 2).map(mapName).join(' e ').slice(0, 90); };
    const rnd = (a) => a[Math.floor(Math.random() * a.length)];
    const isBoss = (d) => d.tier === 'boss' || d.tier === 'raid' || d.group === 'chefe';
    function mobs() { const { sp } = world(), n = getDB().npcDB || {}; return Object.keys(sp).filter((k) => hasOwn(n, k) && n[k] && n[k].hp > 0 && BAL.mobLevelOf(n[k]) > 1 && !/^wboss/.test(k)).map((k) => { const c = Math.max(...Object.values(sp[k])); return { k, d: n[k], lvl: BAL.mobLevelOf(n[k]), boss: isBoss(n[k]), c }; }); }
    function pickMob(boss, lo, hi, used) {   // sorteia dentro da faixa; se não houver, pega os mais próximos dela
        const all = mobs().filter((m) => m.boss === boss && m.d.tier !== 'critter'), fresh = all.filter((m) => !used.has(m.k)), P = fresh.length ? fresh : all; if (!P.length) return null;
        let c = P.filter((m) => m.lvl >= lo && m.lvl <= hi); if (!c.length) c = P.slice().sort((a, b) => Math.abs(a.lvl - (lo + hi) / 2) - Math.abs(b.lvl - (lo + hi) / 2)).slice(0, 3);
        const m = rnd(c); used.add(m.k); return m;
    }
    function killMins(m, n, L, slack) {   // minutos para um jogador típico de nível L derrotar n: golpes + caminhada, limitado pelo renascimento
        const avg = BAL.avgOf(BAL.rangeOf(BAL.dmgBase(L, BAL.typRating(L)))), one = Math.max(m.d.hp / avg * 0.85 + 6, (ctx.respawnMs ? ctx.respawnMs(m.boss) : 15000) / 1000 / m.c); return Math.max(2, Math.ceil((n * one * slack + 60) / 60));
    }
    const OFFER = [['Dragon Scale', 8, 15, 25], ['Soul Gem', 2, 3, 5], ['Dark Tome', 10, 18, 30], ['Mithril Bar', 25, 45, 70], ['Colossus Core', 1, 2, 3], ['Magic Logs', 40, 80, 150], ['Ectoplasm', 60, 120, 200], ['Stone Core', 10, 18, 30], ['Greater Health Potion', 25, 40, 60]];
    const MAKE = {
        hunt(T, L, u) { const m = pickMob(false, L - 6, L + 4, u.mob); if (!m) return null; const k = m.d.tier === 'elite' ? 0.6 : 1; return { k: 'hunt', title: 'Prova do Aço', species: m.k, n: Math.round([0, 60, 100, 150][T] * k / 5) * 5 }; },
        deliver(T, L, u) { const c = OFFER.filter((o) => sec.knownItem(o[0]) && !u.item.has(o[0])), o = rnd(c.length ? c : OFFER); u.item.add(o[0]); return { k: 'deliver', title: 'Prova da Oferenda', item: o[0], n: o[T] }; },
        tour(T) {
            const pool = Object.keys(world().adj).filter((k) => hops('lumbridge', k) >= 0), maps = []; let h = 0; const want = [0, 4, 5, 6][T]; if (pool.length < 3) return null;
            for (let g = 0; g < 400 && maps.length < want; g++) { const k = rnd(pool); if (maps.includes(k)) continue; const d = maps.length ? hops(maps[maps.length - 1], k) : 2; if (d < 0 || (maps.length && d < 2 && g < 300)) continue; maps.push(k); h += d; }
            return maps.length < 2 ? null : { k: 'tour', title: 'Prova da Estrada', maps, mins: Math.ceil((60 + h * 22 * [0, 1.5, 1.3, 1.15][T]) / 60), alive: true };
        },
        rush(T, L, u) { const m = pickMob(false, L - 2, L + 8, u.mob); if (!m) return null; const n = Math.round([0, 15, 25, 35][T] * (m.d.tier === 'elite' ? 0.6 : 1)); return { k: 'hunt', title: 'Prova da Fúria', species: m.k, n, mins: killMins(m, n, L, [0, 1.6, 1.35, 1.2][T]), alive: true }; },
        lords(T, L, u) { const m = pickMob(true, L - 8, L + 2, u.mob); return m && { k: 'hunt', title: 'Prova dos Senhores', species: m.k, n: [0, 4, 8, 12][T] }; },
        duel(T, L, u) { const m = pickMob(true, L + 2, L + 16, u.mob); if (!m) return null; const n = [0, 1, 2, 3][T]; return { k: 'hunt', title: 'Prova Final', species: m.k, n, mins: killMins(m, n, L, [0, 1.9, 1.6, 1.4][T]), alive: true }; }
    };
    const PLAN = [[], ['hunt', 'deliver', 'rush', 'duel'], ['hunt', 'deliver', 'tour', 'rush', 'duel'], ['hunt', 'deliver', 'lords', 'tour', 'rush', 'duel']];
    const TITLES = ['O Peso da Coroa', 'O Chamado do Trono', 'A Vontade do Rei', 'Sangue e Juramento', 'Os Trabalhos do Rei', 'A Última Audiência', 'Digno da Coroa', 'O Teste dos Antigos Reis'];
    function finish(t) { t = cleanTrial(t); if (t && t.k === 'hunt') { const w = whereOf(t.species); if (w) t.where = w; else delete t.where; } return t; }
    function draft(tier, lvl) {
        const T = int(tier, 1, 3, 2), L = int(lvl, 1, 99, 50), u = { mob: new Set(), item: new Set() }; const trials = PLAN[T].map((k) => finish(MAKE[k](T, L, u))).filter(Boolean);
        return { name: rnd(TITLES), desc: 'O Rei procura quem seja digno. Vença todas as provas e peça o que quiser do tesouro.', tier: T, lvl: L, slots: 1, days: 7, trials };
    }

    /* ---------- administração ---------- */
    function adminList() {
        const E = D().events, us = D().users;
        return { ok: true, now: Date.now(), kinds: Object.keys(MAKE), mobs: mobs().map((m) => [m.k, npcName(m.k), m.lvl, m.boss ? 1 : 0]).sort((a, b) => a[2] - b[2]), maps: Object.keys(world().adj).map((k) => [k, mapName(k)]).sort((a, b) => a[1].localeCompare(b[1])),
            events: Object.keys(E).map((id) => { const e = E[id], P = D().prog[id] || {}; return Object.assign({}, e, { open: openEv(e), left: left(e), players: Object.keys(P).map((u) => ({ u, i: P[u].i, p: P[u].p, tries: P[u].tries, won: P[u].won })).sort((a, b) => b.won - a.won || b.i - a.i || b.p - a.p).slice(0, 50) }); }).sort((a, b) => b.t - a.t),
            holders: Object.keys(us).filter((u) => us[u].favors || us[u].vault || us[u].taken.length).map((u) => ({ u, favors: us[u].favors, vault: us[u].vault, taken: us[u].taken.length })).slice(0, 200) };
    }
    const proclaim = (e) => herald('O Rei oferece ' + (e.slots > 1 ? e.slots + ' Favores' : 'um Favor') + ' a quem vencer "' + e.name + '". Procure-o no salão do trono de Vila Real!');
    function check(e) {
        for (const t of e.trials) {
            if (t.k === 'hunt' && !world().sp[t.species]) return 'A criatura "' + npcName(t.species) + '" não nasce em nenhum mapa.';
            if (t.k === 'deliver' && !sec.knownItem(t.item)) return 'Item desconhecido: ' + t.item + '.';
            if (t.k === 'deliver' && sec.stackable(t.item) === false && t.n > 50) return '"' + t.item + '" não empilha: peça no máximo 50.';
            if (t.k === 'tour') { const bad = t.maps.find((m) => !world().adj[m]); if (bad) return 'Mapa desconhecido: ' + bad + '.'; }
        }
        return '';
    }
    function adminAct(admin, b, ip) {
        b = b && typeof b === 'object' ? b : {}; const E = D().events, log = (kind, o) => { giftLog(Object.assign({ t: new Date().toISOString(), kind: 'royal-' + kind, admin, ip }, o)); sec.slog('ADMIN-ROYAL', admin, ip, kind + ' ' + JSON.stringify(o).slice(0, 120), true); };
        if (b.a === 'draft') { const d = draft(b.tier, b.lvl); return d.trials.length ? { ok: true, draft: d } : fail('Ainda não há criaturas no mundo salvo para sortear as provas.'); }
        if (b.a === 'reroll') { const T = int(b.tier, 1, 3, 2), L = int(b.lvl, 1, 99, 50), k = hasOwn(MAKE, b.kind) ? b.kind : 'hunt', used = Array.isArray(b.used) ? b.used.filter((x) => typeof x === 'string').slice(0, 40) : []; const t = finish(MAKE[k](T, L, { mob: new Set(used), item: new Set(used) })); return t ? { ok: true, trial: t } : fail('Não consegui sortear essa prova.'); }
        if (b.a === 'grant') { const u = extras.findUser(b.user); if (!u) return fail('Jogador não encontrado.'); const n = int(b.n, -10, 10, 0); if (!n) return fail('Quantidade inválida.'); const o = own(u); o.favors = Math.max(0, Math.min(99, o.favors + n)); bump(u); log('grant', { to: u, n }); return { ok: true, user: u, favors: o.favors }; }
        if (b.a === 'save') {
            const raw = b.event && typeof b.event === 'object' ? b.event : {}, old = typeof raw.id === 'string' && hasOwn(E, raw.id) ? E[raw.id] : null;
            if (!old && Object.keys(E).length >= MAX_EVENTS) return fail('Limite de ' + MAX_EVENTS + ' desafios. Apague um antigo.');
            const id = old ? old.id : 'f' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 5), days = Number(raw.days);
            const end = days > 0 ? Date.now() + Math.min(365, days) * DAY : old && raw.days === undefined ? old.end : 0, joined = old && Object.keys(D().prog[id] || {}).length;
            const e = cleanEvent(Object.assign({}, raw, { t: old ? old.t : Date.now(), end, trials: joined ? old.trials : raw.trials }), id); if (!e) return fail('Dados inválidos: confira o nome e as provas.');
            if (!joined) { e.trials = e.trials.map(finish); const why = check(e); if (why) return fail(why); }
            const was = old && openEv(old); E[id] = e; if (e.active && !openEv(e)) e.active = false; bump(); log('save', { event: id, name: e.name, active: e.active }); if (openEv(e) && !was) proclaim(e); return { ok: true, id, frozen: !!joined };
        }
        const e = typeof b.id === 'string' && hasOwn(E, b.id) ? E[b.id] : null; if (!e) return fail('Desafio não encontrado.');
        if (b.a === 'toggle') {
            const on = b.active === true; if (on && !left(e)) return fail('Todos os favores deste desafio já foram conquistados. Aumente o número de favores.'); if (on && e.end && Date.now() >= e.end) return fail('O prazo acabou. Edite e escolha um novo prazo.');
            const was = openEv(e); e.active = on; bump(); log('toggle', { event: e.id, active: on }); if (on && !was) proclaim(e); return { ok: true };
        }
        if (b.a === 'delete') { delete E[e.id]; delete D().prog[e.id]; bump(); log('delete', { event: e.id, name: e.name }); return { ok: true }; }
        return fail('Ação desconhecida.');
    }
    function tick() { const E = D().events; for (const id in E) { const e = E[id]; if (e.active && e.end && Date.now() >= e.end) { e.active = false; bump(); herald('O prazo de "' + e.name + '" acabou. O Rei encerrou o desafio.'); } } }
    setInterval(tick, 20000).unref();
    return { state, act, award, adminList, adminAct, onKill, hunting, onVisit, sig, hasVault, canEnter, tick, pause, NAMES };
};
module.exports.cleanDB = cleanDB;
