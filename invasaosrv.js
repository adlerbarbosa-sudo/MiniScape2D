'use strict';
/* MiniScape 2D — PRÊMIO DA INVASÃO no SERVIDOR (autoridade). Números e itens: public/horda.js. Tela: public/invasao.js.
   Tudo fica em db.engage.inv, gravado junto com o correio e as contas:
   - pick: mapa e espécie sorteados para a hora (não mudam se o mundo for editado ou o servidor reiniciar no meio);
   - cur: a invasão da hora: { h, map, sp, lv, hp, dead: [números dos caídos], part: { conta: dano aceito }, won: instante, full: [quem já tinha os baús do dia] };
   - users: { conta: { d, n: baús do dia, f: estilhaços, got: peças, ch: baús fechados, last: último baú aberto } }.
   Regras de segurança: o dano vem do que o servidor aceitou no combate; cada invasor cai uma vez; o conteúdo do baú é sorteado e gravado na vitória, antes de o jogador ver
   (reabrir, recarregar ou cair a conexão não sorteia de novo); abrir e montar apagam e entregam no mesmo passo; repetir o pedido devolve a mesma resposta sem entregar outra vez. */
const E = require('./public/engage.js'), H = require('./public/horda.js'), crypto = require('crypto');
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), nul = () => Object.create(null);
const BAD = new Set(['__proto__', 'constructor', 'prototype']), KEY_RE = /^[A-Za-z0-9_\-]{1,40}$/, CH_RE = /^[a-z0-9]{6,24}$/, DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const int = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }, isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const MAX_CHESTS = 60, R = H.RULES;

const okUser = (u) => typeof u === 'string' && u.length <= 40 && !BAD.has(u);
function cleanChest(c) {
    if (!isObj(c) || typeof c.id !== 'string' || !CH_RE.test(c.id)) return null;
    return { id: c.id, h: int(c.h, 0, 1e9, 0), m: typeof c.m === 'string' && KEY_RE.test(c.m) ? c.m : '', lv: int(c.lv, 1, 99, 1), f: c.f === 1 ? 1 : 0, w: H.IDS.includes(c.w) ? c.w : '' };
}
function cleanPick(p) { return isObj(p) && KEY_RE.test(p.map) && KEY_RE.test(p.sp) ? { h: int(p.h, 0, 1e9, 0), map: p.map, sp: p.sp } : null; }
function clean(d) {
    const out = { pick: null, cur: null, users: nul() }; if (!isObj(d)) return out;
    out.pick = cleanPick(d.pick);
    const c = cleanPick(d.cur); if (c) {
        const part = nul(); if (isObj(d.cur.part)) for (const u of Object.keys(d.cur.part).slice(0, 2000)) if (okUser(u)) { const v = int(d.cur.part[u], 0, 1e9, 0); if (v) part[u] = v; }
        out.cur = Object.assign(c, { lv: int(d.cur.lv, 1, 99, 1), hp: int(d.cur.hp, 1, 2e6, 1), dead: [...new Set((Array.isArray(d.cur.dead) ? d.cur.dead : []).filter((x) => Number.isInteger(x) && x >= 0 && x < E.INV_N))], part, won: int(d.cur.won, 0, 8e15, 0), full: (Array.isArray(d.cur.full) ? d.cur.full : []).filter(okUser).slice(0, 2000) });
    }
    if (isObj(d.users)) for (const u of Object.keys(d.users)) {
        const s = d.users[u]; if (!okUser(u) || !isObj(s)) continue;
        out.users[u] = { d: typeof s.d === 'string' && DAY_RE.test(s.d) ? s.d : '', n: int(s.n, 0, 1000, 0), f: int(s.f, 0, 1e6, 0), got: [...new Set((Array.isArray(s.got) ? s.got : []).filter((x) => H.IDS.includes(x)))], ch: (Array.isArray(s.ch) ? s.ch : []).map(cleanChest).filter(Boolean).slice(0, MAX_CHESTS), last: cleanChest(s.last) };
    }
    return out;
}

module.exports = function createInvasion(ctx) {   // { getDB, root(): db.engage, now, deliver(user, reward, why), levelOf(sp), slog, markDirty, persist, say }
    const { getDB, now, markDirty } = ctx, roll = ctx.rand || (() => crypto.randomInt(0, 1e9) / 1e9);
    const D = () => { const g = ctx.root(); if (!isObj(g.inv) || Object.getPrototypeOf(g.inv.users || {}) !== null) g.inv = clean(g.inv); return g.inv; };
    const blank = () => ({ d: '', n: 0, f: 0, got: [], ch: [], last: null }), peek = (u) => (hasOwn(D().users, u) ? D().users[u] : blank()), own = (u) => { const U = D().users; return hasOwn(U, u) ? U[u] : (U[u] = blank()); };
    const fail = (error, code) => ({ ok: false, error, code }), npc = (sp) => { const n = getDB().npcDB; return n && hasOwn(n, sp) ? n[sp] : null; };

    /* ---------- que mapa e que espécie, por hora UTC ---------- */
    function draw(hour) {
        const db = getDB(), cand = [];
        if (db.worldData) for (const mk of Object.keys(db.worldData).sort()) {
            if (/^casa/.test(mk)) continue; const m = db.worldData[mk]; if (!m || !Array.isArray(m.entities)) continue; const cnt = {};
            for (const o of m.entities) if (o && o.type === 'enemy' && typeof o.dbKey === 'string') { const d = npc(o.dbKey); if (d && d.hp > 0 && d.maxHit > 0 && d.group !== 'chefe' && d.group !== 'recurso' && o.dbKey !== 'wboss_golem') cnt[o.dbKey] = (cnt[o.dbKey] || 0) + 1; }
            const ks = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || (a < b ? -1 : 1)); if (ks.length && Object.values(cnt).reduce((a, b) => a + b, 0) >= 4) cand.push({ map: mk, sp: ks[0] });
        }
        return cand.length ? cand[E.hash('inv|' + hour) % cand.length] : null;
    }
    const good = (p) => { const w = getDB().worldData; return !!(p && w && hasOwn(w, p.map) && npc(p.sp) && npc(p.sp).hp > 0); };
    function pickFor(hour) {
        const g = D(); if (g.cur && g.cur.h === hour && good(g.cur)) return g.cur; if (g.pick && g.pick.h === hour && good(g.pick)) return g.pick;
        const c = draw(hour); if (!c) return null; g.pick = { h: hour, map: c.map, sp: c.sp }; markDirty(); return g.pick;
    }
    function cur() {   // a invasão que está acontecendo agora (ou null)
        const slot = E.invasionSlot(now()); if (!slot.active) return null; const g = D(); if (g.cur && g.cur.h === slot.hour && good(g.cur)) return g.cur;
        const p = pickFor(slot.hour); if (!p) return null;
        g.cur = { h: slot.hour, map: p.map, sp: p.sp, lv: Math.max(1, Math.min(99, ctx.levelOf(p.sp))), hp: H.force(npc(p.sp)).maxHp, dead: [], part: nul(), won: 0, full: [] }; markDirty(); return g.cur;
    }
    function info() {
        const t = now(), slot = E.invasionSlot(t); if (!slot.active && slot.nextIn > 120000) return null; const p = slot.active ? cur() : pickFor(slot.hour + 1); if (!p) return null;
        const from = slot.active ? slot.from : slot.from + E.HR, d = npc(p.sp); return { active: slot.active, from, until: from + E.INV_MIN * 60000, map: p.map, sp: p.sp, name: d.name || p.sp, hp: slot.active ? p.hp : H.force(d).maxHp, dmg: H.force(d).dmg, ids: E.invIds(p.h), n: E.INV_N, mapName: (getDB().worldData[p.map] || {}).name || p.map };
    }
    /* índice do invasor (0..9) ou -1 se este id não é da invasão de agora neste mapa */
    function idx(map, id) { const n = Number(id); if (!(n >= 9000000)) return -1; const c = cur(); return c && c.map === map ? E.invIds(c.h).indexOf(n) : -1; }
    const isId = (id) => Number(id) >= 9000000 && Number(id) < 9000000 + 4000 * 20;
    function mob(map, id) { if (idx(map, id) < 0) return null; const c = cur(), d = npc(c.sp); return { sp: c.sp, hp: d.hp > 0 ? c.hp : 0 }; }   // a vida é a da invasão, fixada quando ela começou
    const fallen = (map, id) => { const i = idx(map, id); return i >= 0 && cur().dead.includes(i); };

    /* ---------- combate (chamado com o dano que o servidor aceitou) ---------- */
    function onHit(user, map, id, dmg) { const i = idx(map, id); if (i < 0) return; const c = cur(); if (c.won || c.dead.includes(i)) return; dmg = Math.floor(dmg); if (!(dmg > 0)) return; c.part[user] = Math.min(1e9, (c.part[user] || 0) + dmg); markDirty(); }
    function onKill(user, map, id) { const i = idx(map, id); if (i < 0) return; const c = cur(); if (c.won || c.dead.includes(i)) return; c.dead.push(i); markDirty(); if (c.dead.length >= E.INV_N) win(c); }
    const helped = (c, u) => hasOwn(c.part, u) && c.part[u] >= Math.max(1, c.hp * R.HELP);
    function win(c) {
        c.won = now(); const day = E.dayKey(c.won); let n = 0;
        for (const u of Object.keys(c.part)) {
            if (!helped(c, u) || !hasOwn(getDB().users, u)) continue; const s = own(u); if (s.d !== day) { s.d = day; s.n = 0; }
            if (s.n >= R.PER_DAY || s.ch.length >= MAX_CHESTS) { c.full.push(u); continue; }
            const left = H.IDS.filter((k) => !s.got.includes(k) && !s.ch.some((x) => x.w === k)), w = roll() < R.WHOLE && left.length ? left[Math.min(left.length - 1, Math.floor(roll() * left.length))] : '';
            s.n++; n++; s.ch.push({ id: 'i' + c.h.toString(36) + crypto.randomBytes(5).toString('hex'), h: c.h, m: c.map, lv: c.lv, f: roll() < R.SHARD ? 1 : 0, w });
        }
        ctx.slog('INV-WIN', '-', '-', c.map + ' ' + c.sp + ': ' + n + ' baú(s), ' + c.full.length + ' já no limite do dia', true); markDirty(); if (ctx.persist) ctx.persist();
    }

    /* ---------- o jogador ---------- */
    const mapName = (k) => { const w = getDB().worldData; return (w && hasOwn(w, k) && w[k].name) || k; };
    function state(user) {
        const t = now(), s = peek(user), c = cur();
        return { frags: s.f, need: R.NEED, got: s.got.slice(), today: s.d === E.dayKey(t) ? s.n : 0, cap: R.PER_DAY, dayLeft: E.msToNextDay(t), chests: s.ch.map((x) => ({ id: x.id, map: mapName(x.m), lv: x.lv })), helped: !!(c && helped(c, user)), mine: c && hasOwn(c.part, user) ? c.part[user] : 0, goal: c ? Math.ceil(c.hp * R.HELP) : 0, down: c ? c.dead.length : 0, won: !!(c && c.won) };
    }
    /* resumo que vai no sync: caídos . venceu . eu ajudei . cheguei ao limite do dia . baús fechados. Vazio = nada a mostrar */
    function sig(user) { const c = cur(), s = peek(user); return c || s.ch.length ? [c ? c.h : 0, c ? c.dead.length : 0, c && c.won ? 1 : 0, c && helped(c, user) ? 1 : 0, c && c.full.includes(user) ? 1 : 0, s.ch.length].join('.') : ''; }
    const shown = (c, x) => { const l = H.loot(c.lv); return Object.assign({ ok: true, id: c.id, map: mapName(c.m), coins: l.coins, items: l.items, shard: c.f, whole: c.w }, x); };
    function open(user, b, ip) {
        const s = peek(user); if (typeof b.id === 'string' && s.last && s.last.id === b.id) return shown(s.last, { dup: 1, state: state(user) });
        const c = typeof b.id === 'string' ? s.ch.find((x) => x.id === b.id) : null; if (!c) return fail('Esse baú já foi aberto.', 'DONE');
        const l = H.loot(c.lv), give = { coins: l.coins, items: l.items.slice() }, piece = c.w && !s.got.includes(c.w) ? H.PIECES[c.w] : null; if (piece && !piece.home) give.items.unshift([piece.item, 1]);
        const given = ctx.deliver(user, give, 'Baú da invasão'); if (!given) return fail('Seu correio está cheio. Esvazie-o e abra o baú depois: ele fica guardado.', 'MAIL');
        s.ch.splice(s.ch.indexOf(c), 1); s.last = c; if (c.f) s.f++; if (piece) s.got.push(c.w); else if (c.w) c.w = '';
        markDirty(); ctx.slog('INV-OPEN', user, ip, c.id + ' -> ' + given.map((x) => x[1] + 'x ' + x[0]).join(', ') + (c.f ? ' + estilhaço (' + s.f + ')' : '') + (piece ? ' + ' + piece.item : ''), true);
        if (piece && ctx.say) ctx.say(user + ' encontrou no baú da invasão: ' + piece.item + '!');
        return shown(c, { state: state(user) });
    }
    function craft(user, b, ip) {
        const id = typeof b.id === 'string' && hasOwn(H.PIECES, b.id) ? b.id : ''; if (!id) return fail('Escolha uma das peças da horda.'); const s = peek(user), p = H.PIECES[id];
        if (s.got.includes(id)) return fail('Você já tem esta peça.', 'GOT'); if (s.f < R.NEED) return fail('Faltam ' + (R.NEED - s.f) + ' estilhaços para montar.', 'PROG');
        if (!p.home && !(ctx.deliver(user, { coins: 0, items: [[p.item, 1]] }, 'Peça montada com estilhaços') || []).length) return fail('Seu correio está cheio. Esvazie-o e tente de novo.', 'MAIL');
        s.f -= R.NEED; s.got.push(id); markDirty(); ctx.slog('INV-CRAFT', user, ip, p.item + ' (restam ' + s.f + ')', true); return { ok: true, id, item: p.item, state: state(user) };
    }
    return { info, mob, fallen, isId, onHit, onKill, state, sig, open, craft, _cur: cur, _user: own };
};
module.exports.clean = clean;
module.exports.ownsBanner = (db, user) => { const i = db && db.engage && db.engage.inv, s = i && i.users && hasOwn(i.users, user) ? i.users[user] : null; return !!(s && s.got.includes('estandarte')); };
