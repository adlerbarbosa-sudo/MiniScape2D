'use strict';
/* MiniScape 2D — aluguel das casas de jogadores (só servidor; a tela fica em public/houserent.js).
   O Admin libera a casa por um tempo e renova quando recebe o pagamento (nada é cobrado aqui). Quando o tempo acaba a casa fecha com tudo guardado;
   passados GRACE_MS sem renovar, os móveis e o estoque são apagados e a porta fica sem dono (a plaquinha some junto).
   O baú da casa (playerData.chest) não faz parte da casa: nunca é apagado, e com a casa fechada o dono retira os itens em qualquer banco (public/bank.js).
   Casa sem registro em db.rent não tem prazo: nunca fecha e nunca é apagada.
   Registro (db.rent[conta]): until = fim do tempo pago; seen = quando o servidor notou que venceu; gone = quando a casa foi apagada; rv = quantas vezes já foi apagada. */
const fs = require('fs'), path = require('path');
const HOUR = 3600000, DAY = 24 * HOUR, GRACE_MS = 15 * DAY, MAX_MS = 3 * 365 * DAY;
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const LOG = 'casas-removidas.log';

function cleanDB(d, users) {
    const out = Object.create(null); if (!isObj(d)) return out;
    for (const u of Object.keys(d)) {
        const r = d[u]; if (!isObj(r) || !hasOwn(users, u)) continue; const o = {};
        for (const k of ['until', 'seen', 'gone', 'rv']) if (Number.isSafeInteger(r[k]) && r[k] > 0) o[k] = r[k];
        if (o.until || o.gone || o.rv) out[u] = o;
    }
    return out;
}

module.exports = function createRent(ctx) {
    const { getDB, dataDir, sec, findUser, setWorld, touch, persist, isAdmin } = ctx;
    const rec = (u) => { const R = getDB().rent; return R && hasOwn(R, u) ? R[u] : null; };
    const endOf = (r, now) => Math.min(r.seen || now, now) + GRACE_MS;   // os 15 dias contam de quando o servidor viu vencer: servidor desligado ou cópia antiga restaurada não come o prazo de ninguém
    /* '' = sem aluguel, 'on' = em dia, 'late' = vencida (fechada), 'gone' = apagada */
    function state(u, now) { const r = rec(u); if (!r) return ''; if (r.until) return r.until > (now || Date.now()) ? 'on' : 'late'; return r.gone ? 'gone' : ''; }
    const shut = (u) => { const s = state(u); return s === 'late' || s === 'gone'; };
    /* por que a porta não abre (null = abre) */
    function whyShut(owner, user) {
        const s = state(owner); if (s !== 'late' && s !== 'gone') return null; if (owner !== user) return 'A casa de ' + owner + ' está fechada.';
        if (s === 'gone') return 'Sua casa foi encerrada por falta de pagamento. Fale com o Admin para alugar outra.';
        return 'O aluguel venceu e sua casa está fechada. Fale com o Admin para renovar até ' + new Date(endOf(rec(owner), Date.now())).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + ', senão você perde a casa e os móveis. Os itens do baú da casa você retira em qualquer banco.';
    }
    /* resumo que vai no sync do próprio jogador: estado|data (fim do tempo pago ou dia em que a casa some)|rv */
    function sig(u) { const r = rec(u); if (!r) return ''; const now = Date.now(), s = state(u, now); return s + '|' + (s === 'on' ? r.until : s === 'late' ? endOf(r, now) : 0) + '|' + (r.rv || 0); }

    /* ---------- portas (house_door.owner no mundo salvo) ---------- */
    function eachDoor(world, fn) { for (const mk of Object.keys(world || {})) { const m = world[mk]; if (m && Array.isArray(m.entities)) for (const o of m.entities) if (o && o.type === 'house_door' && typeof o.owner === 'string' && o.owner.trim()) fn(o, mk, m); } }
    /* tira o dono das portas de quem teve a casa apagada (também de um mundo antigo que o Admin tinha aberto). Devolve os nomes. */
    function strip(world) {
        const gone = new Set(), R = getDB().rent || {}; for (const u of Object.keys(R)) if (state(u) === 'gone') gone.add(u.toLowerCase());
        const out = []; if (gone.size) eachDoor(world, (o) => { if (!gone.has(o.owner.trim().toLowerCase())) return; out.push(o.owner.trim()); o.owner = ''; o.name = 'Casa'; }); return out;
    }
    function stripSaved() { const w = getDB().worldData; if (w && strip(w).length) setWorld(w); }

    /* ---------- fim do prazo ---------- */
    function archive(row) {   // uma linha fora do banco, para o Admin poder consultar o que havia; se não der para gravar, a casa NÃO é apagada
        try { const f = path.join(dataDir, LOG); fs.mkdirSync(dataDir, { recursive: true }); try { if (fs.statSync(f).size > 2 * 1024 * 1024) sec.rotate(f, 5); } catch (e) { } fs.appendFileSync(f, JSON.stringify(row) + '\n'); return true; }
        catch (e) { console.error('[aluguel] não consegui guardar o registro da casa, nada foi apagado:', e.message); return false; }
    }
    function remove(u, now) {
        const db = getDB(), r = rec(u), acc = db.users[u], pd = acc && isObj(acc.playerData) ? acc.playerData : null, h = pd && isObj(pd.house) ? pd.house : {};
        const doors = []; eachDoor(db.worldData, (o, mk) => { if (o.owner.trim().toLowerCase() === u.toLowerCase()) doors.push(mk + ':' + o.id); });
        if (!archive({ t: new Date(now).toISOString(), user: u, until: new Date(r.until).toISOString(), items: h.items || [], stock: h.stock || {}, guests: h.guests || [], doors })) return false;
        const rv = (r.rv || 0) + 1; db.rent[u] = { gone: now, rv };
        if (pd) { const nh = { items: [], guests: [], rv }; if (h.exit) nh.exit = h.exit; if (h.at) nh.at = h.at; acc.playerData = Object.assign({}, pd, { house: nh }); touch(u); }   // exit: para sair no lugar certo se estava dentro
        sec.slog('RENT-END', u, '-', 'casa apagada por falta de pagamento: ' + (h.items || []).length + ' móvel(is), porta(s) ' + (doors.join(', ') || 'nenhuma'), true); return true;
    }
    function tick() {
        const db = getDB(), now = Date.now(); let ch = false, cut = false;
        for (const u of Object.keys(db.rent || {})) {
            const r = db.rent[u]; if (!r.until) continue;
            if (r.until > now) { if (r.seen) { delete r.seen; ch = true; } continue; }
            if (!r.seen || r.seen > now) { r.seen = now; ch = true; continue; }
            if (now >= r.seen + GRACE_MS && remove(u, now)) cut = true;
        }
        stripSaved(); if (cut) persist(); else if (ch) ctx.markDirty();
    }
    /* save do jogador: uma cópia da casa de antes de ela ser apagada (aba aberta) não volta */
    function guard(u, pd, prev) {
        const r = rec(u), rv = (r && r.rv) || 0, h = isObj(pd.house) ? pd.house : null; if (((h && h.rv) || 0) === rv) return false;
        const old = prev && isObj(prev.house) ? JSON.parse(JSON.stringify(prev.house)) : { items: [], guests: [] }; if (rv) old.rv = rv; else delete old.rv; pd.house = old; return true;
    }

    /* ---------- painel do Admin ---------- */
    function row(u, doors) {
        const db = getDB(), now = Date.now(), r = rec(u) || {}, s = state(u, now), pd = db.users[u].playerData, h = pd && isObj(pd.house) ? pd.house : {}, st = isObj(h.stock) ? h.stock : {};
        return { u, s, until: r.until || 0, end: s === 'late' ? endOf(r, now) : 0, gone: s === 'gone' ? r.gone : 0, doors: doors || [], items: Array.isArray(h.items) ? h.items.length : 0, stock: Object.keys(st).reduce((n, k) => n + (st[k] | 0), 0) };
    }
    function doorMap() { const D = new Map(), W = getDB().worldData; eachDoor(W, (o, mk, m) => { const u = findUser(o.owner); if (u) D.set(u, (D.get(u) || []).concat([m.name || mk])); }); return D; }
    function adminList() {
        const D = doorMap(), names = new Set([...D.keys(), ...Object.keys(getDB().rent || {}).filter((u) => state(u))]), rank = { late: 0, on: 1, '': 2, gone: 3 };
        return { ok: true, now: Date.now(), grace: GRACE_MS, rows: [...names].map((u) => row(u, D.get(u))).sort((a, b) => rank[a.s] - rank[b.s] || (a.end || a.until) - (b.end || b.until) || a.u.localeCompare(b.u)) };
    }
    function adminAct(admin, b, ip) {
        b = isObj(b) ? b : {}; const db = getDB(), u = findUser(b.user), now = Date.now(); if (!u) return { ok: false, error: 'Não existe jogador com esse nome.' };
        const one = (x) => Object.assign({ ok: true, now, row: row(u, doorMap().get(u)) }, x);
        if (b.a === 'get') return one();
        const old = rec(u) || {}, keep = old.rv ? { rv: old.rv } : {}, was = state(u, now);
        if (b.a === 'free') { if (old.rv) db.rent[u] = keep; else delete db.rent[u]; sec.slog('RENT-FREE', admin, ip, u + ' sem prazo', true); return one({ was }); }
        if (b.a !== 'add' && b.a !== 'set') return { ok: false, error: 'Ação desconhecida.' };
        const ms = Math.round(Number(b.ms)); if (!(ms >= HOUR && ms <= MAX_MS)) return { ok: false, error: 'O tempo precisa ficar entre 1 hora e 3 anos.' };
        /* add soma ao que ainda falta; vencida ou nova conta a partir de agora. set troca o prazo. O fim fica sempre no futuro, então nada é apagado antes de GRACE_MS depois da última ação do Admin. */
        const until = (b.a === 'add' && old.until > now ? old.until : now) + ms; if (until - now > MAX_MS) return { ok: false, error: 'O prazo total não pode passar de 3 anos.' };
        db.rent[u] = Object.assign(keep, { until }); sec.slog('RENT-SET', admin, ip, u + ' até ' + new Date(until).toISOString() + ' (' + b.a + ')', true); return one({ was });
    }
    /* VIP Rei: a casa vem junto pelo mesmo tempo. Quem já tem casa sem prazo continua sem prazo. Devolve o recado para o Admin */
    function include(u, ms, admin, ip) {
        const doors = doorMap().get(u); if (!state(u) && doors) return 'A casa já é sem prazo e continua assim.';
        const r = adminAct(admin, { a: 'add', user: u, ms }, ip); return !r.ok ? 'A casa não entrou: ' + r.error : doors ? 'O aluguel da casa ganhou o mesmo tempo.' : 'A casa foi liberada pelo mesmo tempo. Falta definir a porta dela em Dev > Casas.';
    }
    /* depois de restaurar um backup: quem aparece vencido ganha os 15 dias de novo (o backup não sabe das renovações mais novas) */
    function rebind() { const R = getDB().rent || {}; for (const u of Object.keys(R)) delete R[u].seen; }
    return { state, shut, whyShut, sig, strip, tick, guard, adminList, adminAct, include, rebind, blocks: (user, owner) => !!owner && !isAdmin(user) && shut(owner) };
};
module.exports.cleanDB = cleanDB; module.exports.GRACE_MS = GRACE_MS; module.exports.LOG = LOG;
