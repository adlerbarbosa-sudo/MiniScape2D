'use strict';
/* Dragonmoor — quem está online, mensagens entre dois jogadores e bloqueio (par de public/online.js; as ações chegam por social.js).
   Quem conta: só gente conectada agora. O Admin fica fora do número e da lista, para a presença dele não aparecer para ninguém.
   O que os outros veem de cada um: nome, VIP, nível total, guilda, se já está num grupo e se está no mesmo mapa que você. O lugar de quem está em outro mapa nunca sai daqui.
   Mensagens: só entre pessoas conectadas, guardadas na memória por até 12 h (live.json atravessa o reinício do servidor, resumesrv.js).
   Bloqueio: db.blocks[quem] = [nomes]. Para o bloqueado, quem bloqueou parece desconectado: some da lista dele, e mensagem e convite recebem a mesma resposta de quem saiu do jogo. */
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), nul = () => Object.create(null);
const KEEP_MS = 12 * 3600000, LINES = 40, MSG_MAX = 200, MAX_BLOCK = 100, MAX_CONV = 3000, MAX_LIST = 300;
const NO_REPLY = 3, NEW_MAX = 6, NEW_MS = 10 * 60000;                       // sem resposta: 3 mensagens; puxar conversa com gente nova: 6 pessoas a cada 10 min
const INV_GAP = 30000, INV_NO = 2 * 60000, INV_MAX = 8, INV_WIN = 60000;    // convite repetido: 30 s; recusado: 2 min; no total: 8 por minuto
const GONE = 'Jogador indisponível.';
const clean = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, MSG_MAX) : '');

/* bloqueios lidos do banco: só contas que existem */
function cleanBlocks(d, users) {
    const out = nul(); if (!d || typeof d !== 'object') return out;
    for (const u of Object.keys(d)) { if (!hasOwn(users, u) || !Array.isArray(d[u])) continue; const l = [...new Set(d[u].filter((n) => typeof n === 'string' && n !== u && hasOwn(users, n)))].slice(0, MAX_BLOCK); if (l.length) out[u] = l; }
    return out;
}

module.exports = function createPeople(ctx) {
    const { getDB, activePlayers, online, markDirty, check, slog, guildName, inParty } = ctx, now = ctx.now || (() => Date.now());
    const conv = new Map(), mine = new Map();   // conv: chave -> { a, b, l: [{ f, x, t }], rd: { nome: última lida } }; mine: jogador -> Set de chaves
    const fresh = nul(), inv = nul(), invN = nul(), ver = nul(); let clock = now();
    const isAdmin = (u) => { const d = getDB(); return hasOwn(d.users, u) && d.users[u].role === 'admin'; };
    const blocks = () => { const d = getDB(); return d.blocks || (d.blocks = nul()); }, listOf = (u) => (hasOwn(blocks(), u) ? blocks()[u] : []), blocked = (by, who) => listOf(by).includes(who);
    const err = (m) => ({ error: m }), keyOf = (a, b) => (a < b ? a + '\n' + b : b + '\n' + a);
    const here = (u) => online(u) && !isAdmin(u);

    /* ---------- número e lista ---------- */
    let num = { t: 0, n: 0 }, base = { t: 0, l: [] }; const lvl = new WeakMap();   // o nível total só é somado de novo quando o personagem salvo muda
    function count() { const t = now(); if (t - num.t >= 5000 || t < num.t) { let n = 0; for (const u of Object.keys(activePlayers)) if (here(u)) n++; num = { t, n }; } return num.n; }
    function total(u) {
        const pd = getDB().users[u].playerData; if (!pd || typeof pd !== 'object') return 0; if (lvl.has(pd)) return lvl.get(pd); let n = 0; const sk = pd.stats && pd.stats.skills;
        if (sk && typeof sk === 'object') for (const k of Object.keys(sk)) { const v = sk[k] && sk[k].level; if (Number.isFinite(v) && v > 0) n += Math.min(999, Math.floor(v)); } lvl.set(pd, n); return n;
    }
    function rows() {
        const t = now(); if (t - base.t < 2000 && t >= base.t) return base.l;
        base = { t, l: Object.keys(activePlayers).filter((u) => hasOwn(getDB().users, u) && here(u)).map((u) => { const o = { u, lv: total(u) }, r = getDB().users[u].role, g = guildName(u); if (r !== 'player') o.v = r; if (g) o.g = g; if (inParty(u)) o.p = 1; return o; }) }; return base.l;
    }
    function list(u) {
        const me = activePlayers[u], out = [], all = rows();
        for (const r of all) { if (r.u === u || blocked(r.u, u) || blocked(u, r.u)) continue; const a = activePlayers[r.u]; out.push(me && a && a.map === me.map ? Object.assign({ h: 1 }, r) : r); }
        out.sort((a, b) => (b.h || 0) - (a.h || 0) || a.u.localeCompare(b.u)); return { ok: true, n: out.length, list: out.slice(0, MAX_LIST), off: listOf(u).slice() };
    }

    /* ---------- mensagens ---------- */
    const of = (a, b) => conv.get(keyOf(a, b)), other = (c, u) => (c.a === u ? c.b : c.a), bump = (u) => { ver[u] = ++clock; };
    const link = (u, k) => { let s = mine.get(u); if (!s) mine.set(u, s = new Set()); s.add(k); };
    function drop(k) { const c = conv.get(k); if (!c) return; conv.delete(k); for (const u of [c.a, c.b]) { const s = mine.get(u); if (s) { s.delete(k); if (!s.size) mine.delete(u); } bump(u); } }
    function sweep() {
        const t = now(); for (const [k, c] of conv) if (t - c.l[c.l.length - 1].t > KEEP_MS || !hasOwn(getDB().users, c.a) || !hasOwn(getDB().users, c.b)) drop(k);
        if (conv.size > MAX_CONV) for (const [k] of [...conv].sort((x, y) => x[1].l[x[1].l.length - 1].t - y[1].l[y[1].l.length - 1].t).slice(0, conv.size - MAX_CONV)) drop(k);
        for (const u of Object.keys(fresh)) if (!(fresh[u] = fresh[u].filter((q) => t - q < NEW_MS)).length) delete fresh[u];
        for (const k of Object.keys(inv)) if (inv[k] < t) delete inv[k]; for (const u of Object.keys(invN)) if (t - invN[u].t > INV_WIN) delete invN[u];
    }
    if (!ctx.manual) setInterval(() => { try { sweep(); } catch (e) { console.error('[online]', e); } }, 60000).unref();
    const unread = (c, u) => { const from = c.rd[u] || 0; let n = 0; for (let i = c.l.length - 1; i >= 0 && c.l[i].t > from; i--) if (c.l[i].f !== u) n++; return n; };
    /* pode falar com esta pessoa agora? O Admin só recebe de quem ele mesmo chamou */
    const talked = (c, who) => !!c && c.l.some((m) => m.f === who), reach = (u, to) => online(to) && !blocked(to, u) && (!isAdmin(to) || isAdmin(u) || talked(of(u, to), to));
    function send(u, to, raw) {
        const msg = clean(raw); if (!msg) return err('Escreva uma mensagem.'); if (blocked(u, to)) return err('Você bloqueou ' + to + '. Desbloqueie para conversar.'); if (!reach(u, to)) return err(GONE);
        const k = keyOf(u, to), t = now(); let c = conv.get(k);
        if (!talked(c, to) && !isAdmin(u)) {
            if (c && c.l.length >= NO_REPLY) return err('Espere ' + to + ' responder antes de mandar mais.');
            if (!c && (fresh[u] || []).filter((q) => t - q < NEW_MS).length >= NEW_MAX) { slog('DM-LIMIT', u, '-', 'muitas conversas novas'); return err('Você já chamou muita gente. Aguarde alguns minutos.'); }
        }
        const why = check('dm:' + u, msg, t); if (why) return err(why);   // o mesmo limite do chat, contado à parte
        if (!c) { (fresh[u] || (fresh[u] = [])).push(t); conv.set(k, c = { a: u, b: to, l: [], rd: nul() }); link(u, k); link(to, k); }
        const at = Math.max(t, c.l.length ? c.l[c.l.length - 1].t + 1 : 0); c.l.push({ f: u, x: msg, t: at }); if (c.l.length > LINES) c.l.splice(0, c.l.length - LINES); c.rd[u] = at; bump(u); bump(to); return get(u, to);
    }
    function get(u, to) {
        const c = of(u, to); if (c && unread(c, u)) { c.rd[u] = c.l[c.l.length - 1].t; bump(u); }
        const o = { ok: true, u: to, l: c ? c.l.map((m) => ({ me: m.f === u ? 1 : 0, x: m.x, t: m.t })) : [], b: blocked(u, to) ? 1 : 0 }; if (isAdmin(to)) o.adm = 1; else o.on = online(to) && !blocked(to, u) ? 1 : 0; return o;
    }
    function threads(u) {
        const out = []; for (const k of mine.get(u) || []) { const c = conv.get(k), to = other(c, u), m = c.l[c.l.length - 1], o = { u: to, x: m.x, t: m.t, me: m.f === u ? 1 : 0, n: unread(c, u) }; if (blocked(u, to)) continue; if (isAdmin(to)) o.adm = 1; else o.on = online(to) && !blocked(to, u) ? 1 : 0; out.push(o); }
        return { ok: true, list: out.sort((a, b) => b.t - a.t).slice(0, 60) };
    }
    /* vai junto na resposta de cada sync: muda só quando chega, sai ou é lida alguma mensagem */
    function view(u) {
        const s = mine.get(u); if (!s) return null; let n = 0, last = null; for (const k of s) { const c = conv.get(k), from = other(c, u); if (blocked(u, from)) continue; const q = unread(c, u); if (!q) continue; n += q; const m = c.l.filter((x) => x.f !== u).pop(); if (!last || m.t > last.t) last = { f: from, x: m.x.slice(0, 90), t: m.t }; }
        const o = { v: ver[u] || 0, n }; if (last) o.last = last; return o;
    }

    /* ---------- bloquear ---------- */
    function block(u, to, on) {
        const B = blocks(), l = listOf(u); if (on === l.includes(to)) return { ok: true };
        if (on) { if (isAdmin(to)) return err('Não dá para bloquear a equipe do jogo.'); if (l.length >= MAX_BLOCK) return err('Sua lista de bloqueados está cheia.'); B[u] = l.concat(to); if (ctx.onBlock) ctx.onBlock(u, to); const c = of(u, to); if (c) c.rd[u] = c.l[c.l.length - 1].t; }
        else { B[u] = l.filter((n) => n !== to); if (!B[u].length) delete B[u]; }
        bump(u); markDirty(); return { ok: true };
    }

    /* ---------- convites: motivo para não deixar convidar agora ('' = pode) ---------- */
    const ik = (kind, u, to) => kind + '\n' + u + '\n' + to;
    function inviteBlock(kind, u, to) {
        const t = now(); if (blocked(u, to)) return 'Você bloqueou ' + to + '. Desbloqueie para convidar.'; if (blocked(to, u)) return GONE;
        if ((inv[ik(kind, u, to)] || 0) > t) return 'Espere um pouco para convidar ' + to + ' de novo.';
        const r = invN[u]; return r && t - r.t < INV_WIN && r.n >= INV_MAX ? 'Muitos convites seguidos. Aguarde um pouco.' : '';
    }
    function invited(kind, u, to) { const t = now(); inv[ik(kind, u, to)] = t + INV_GAP; const r = invN[u]; if (!r || t - r.t >= INV_WIN) invN[u] = { t, n: 1 }; else r.n++; }
    const declined = (kind, from, u) => { inv[ik(kind, from, u)] = now() + INV_NO; };

    function act(u, b, to) {
        switch (b.a) {
            case 'online_list': return list(u);
            case 'dm_list': return threads(u);
            case 'dm_get': return to && to !== u && (of(u, to) || !isAdmin(to) || isAdmin(u)) ? get(u, to) : err(GONE);
            case 'dm_send': return to && to !== u ? send(u, to, b.msg) : err(GONE);
            case 'block': case 'unblock': return to && to !== u ? block(u, to, b.a === 'block') : err('Jogador não encontrado.');
            default: return null;
        }
    }
    const dump = () => [...conv.values()].map((c) => ({ a: c.a, b: c.b, l: c.l, rd: c.rd }));
    function load(d) {
        if (!Array.isArray(d)) return; const U = getDB().users;
        for (const c of d.slice(0, MAX_CONV)) {
            if (!c || typeof c.a !== 'string' || typeof c.b !== 'string' || c.a === c.b || !hasOwn(U, c.a) || !hasOwn(U, c.b) || !Array.isArray(c.l) || conv.has(keyOf(c.a, c.b))) continue;
            const l = c.l.filter((m) => m && (m.f === c.a || m.f === c.b) && Number.isFinite(m.t) && clean(m.x)).slice(-LINES).map((m) => ({ f: m.f, x: clean(m.x), t: m.t })); if (!l.length) continue;
            const rd = nul(); for (const n of [c.a, c.b]) if (c.rd && hasOwn(c.rd, n) && Number.isFinite(c.rd[n])) rd[n] = c.rd[n]; const k = keyOf(c.a, c.b); conv.set(k, { a: c.a, b: c.b, l, rd }); link(c.a, k); link(c.b, k); bump(c.a); bump(c.b);
        }
    }
    return { act, count, view, blocked, inviteBlock, invited, declined, dump, load, sweep };
};
module.exports.cleanBlocks = cleanBlocks;
