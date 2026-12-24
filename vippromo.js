'use strict';
/* MiniScape 2D — VIP com prazo, Pacote Fundador, trajes e promoção de lançamento (só servidor; as telas ficam em public/vippromo.js).
   O Admin recebe por fora e libera em Dev > Contas (adminAct); nada é cobrado aqui. O Pacote Fundador é vendido até db.toggles.fundador.
   Promoção: conta criada depois que isto entrou no ar e que termina as 8 primeiras missões (STEPS em public/ui.js) até END ganha VIP Lord por DAYS dias, uma vez.
   O servidor confere pelo save já validado: XP nas perícias que as missões ensinam. Quem já tem outro cargo não muda.
   Registro (db.vip[conta]): born = quando a conta nasceu; got = quando ganhou; until = até quando vale (só enquanto o VIP com prazo está ativo);
   back/backUntil = VIP menor que a pessoa já tinha e volta quando este acabar (sem backUntil = sem prazo); founder = quando virou Fundador (para sempre); wear = traje em uso. */
const BAL = require('./public/balance.js');
const DAY = 24 * 3600000, MAX_DAYS = 3 * 365, HELLO_MS = 30 * 60000, SALE_GRACE = 3 * DAY, DAYS = 30, END = Date.parse('2027-02-01T03:00:00Z');   // fim de 31/01/2027 em São Paulo
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const NEED = [['woodcutting'], ['mining'], ['smithing'], ['crafting'], ['combat', 'ranged', 'magic'], ['cooking']];   // andar e ter o machado já estão dentro de cortar uma árvore

function cleanDB(d, users) {
    const out = Object.create(null); if (!isObj(d)) return out;
    for (const u of Object.keys(d)) {
        const r = d[u]; if (!isObj(r) || !hasOwn(users, u)) continue; const o = {};
        for (const k of ['born', 'got', 'until', 'backUntil', 'founder']) if (Number.isSafeInteger(r[k]) && r[k] > 0) o[k] = r[k];
        if (o.until && typeof r.back === 'string' && hasOwn(BAL.VIP, r.back)) o.back = r.back; else delete o.backUntil;
        if (typeof r.wear === 'string' && hasOwn(BAL.OUTFITS, r.wear)) o.wear = r.wear;
        if (Object.keys(o).length) out[u] = o;
    }
    return out;
}
function finished(pd) {
    const sk = pd && pd.stats && pd.stats.skills; if (!isObj(sk)) return false;
    return NEED.every((any) => any.some((k) => hasOwn(sk, k) && isObj(sk[k]) && (sk[k].xp > 0 || sk[k].level > 1)));
}

module.exports = function createVip(ctx) {
    const { getDB, sec, persist } = ctx;
    const rec = (u) => { const V = getDB().vip; return hasOwn(V, u) ? V[u] : null; };
    const open = (u) => { const r = rec(u); return !!r && !!r.born && !r.got && Date.now() < END && getDB().users[u].role === 'player'; };
    /* conta nova; um registro velho com o mesmo nome não vale para ela */
    function born(u) { getDB().vip[u] = { born: Date.now() }; }
    const need = (u) => rec(u) || (getDB().vip[u] = {}), roleOf = (u) => (hasOwn(getDB().users, u) ? getDB().users[u].role : 'player'), day = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const wearing = (u) => { const r = rec(u); return r && r.wear && BAL.canWear(r.wear, roleOf(u), r.founder) ? r.wear : ''; };
    /* o que o jogador precisa saber: { until } com VIP de prazo ativo, { promo } se ainda pode ganhar, { founder, wear } se tem; null se nada */
    function info(u) {
        const r = rec(u); if (!r) return null; const o = r.until ? { until: r.until } : open(u) ? { promo: END, days: DAYS } : {}, w = wearing(u);
        if (r.founder) o.founder = 1; if (w) o.wear = w; return Object.keys(o).length ? o : null;
    }
    /* carimba traje (of) e brasão (bd) na aparência que os outros jogadores veem: o cliente não escolhe */
    function look(u, l) { if (!l) return l; const w = wearing(u), b = BAL.perks(roleOf(u)).badge; if (w) l.of = w; else delete l.of; if (b) l.bd = b; else delete l.bd; return l; }
    const title = (u, t) => (t === BAL.FOUNDER_TITLE && !(rec(u) || {}).founder && roleOf(u) !== 'admin' ? '' : t);
    function wear(u, k) {
        if (k && !BAL.canWear(k, roleOf(u), (rec(u) || {}).founder)) return { ok: false, error: 'Você ainda não tem esse traje.' };
        const r = rec(u); if (k) need(u).wear = k; else if (r) delete r.wear; ctx.markDirty(); return { ok: true, vip: info(u) };
    }
    /* o reino é avisado quando um VIP Rei entra (no máximo uma vez a cada 30 minutos por conta) */
    const told = new Map();
    function hello(u) { const now = Date.now(); if (roleOf(u) !== 'vip_rei' || now - (told.get(u) || 0) < HELLO_MS) return false; if (told.size > 2000) told.clear(); told.set(u, now); ctx.say('Abram os portões! ' + u + ', VIP Rei, entrou no reino.', BAL.VIP.vip_rei.color); return true; }

    /* chamado depois de cada save aceito. true = acabou de ganhar */
    function check(u, pd) {
        if (!open(u) || !finished(pd)) return false; const r = rec(u), now = Date.now();
        r.got = now; r.until = now + DAYS * DAY; getDB().users[u].role = 'vip_full'; sec.slog('VIP-PROMO', u, '-', 'VIP Lord até ' + new Date(r.until).toISOString(), true); persist(); return true;
    }
    /* o Admin escolheu o cargo na mão: vale o que ele escolheu, sem prazo */
    function manual(u) { const r = rec(u); if (r) { delete r.until; delete r.back; delete r.backUntil; } }
    /* VIP vendido por dias. O mesmo nível soma ao que falta; um nível maior começa agora, e o menor volta depois se ainda tiver prazo */
    function give(u, role, days) {
        const db = getDB(), now = Date.now(), cur = roleOf(u), rank = (x) => BAL.perks(x).rank, had = rec(u) || {};
        if (cur === 'admin') return { ok: false, error: u + ' é Admin e já tem tudo do VIP Rei.' };
        if (rank(cur) > rank(role) || (cur === role && !had.until)) return { ok: false, error: u + ' já é VIP ' + BAL.VIP[cur].name + (had.until ? ' até ' + day(had.until) : ' sem prazo') + '.' };
        if (cur === role) { const t = Math.max(had.until, now) + days * DAY; if (t - now > MAX_DAYS * DAY) return { ok: false, error: 'O prazo total não pode passar de 3 anos.' }; had.until = t; return { ok: true }; }
        const r = need(u); if (rank(cur) && !(r.back && !r.backUntil)) { r.back = cur; if (r.until) r.backUntil = r.until; else delete r.backUntil; }
        r.until = now + days * DAY; db.users[u].role = role; return { ok: true };
    }
    const row = (u) => { const r = rec(u) || {}; return { u, role: roleOf(u), until: r.until || 0, back: r.back || '', backUntil: r.backUntil || 0, founder: r.founder ? 1 : 0 }; };
    /* a: 'add' { role, days } | 'founder' (traje e título para sempre + 30 dias de Rei) | 'unfounder'. O VIP Rei traz a casa: ctx.house soma o mesmo tempo ao aluguel e devolve um recado */
    function adminAct(admin, b, ip) {
        b = isObj(b) ? b : {}; const u = ctx.findUser(b.user); if (!u) return { ok: false, error: 'Não existe jogador com esse nome.' }; const r0 = rec(u) || {};
        if (b.a === 'unfounder') { if (!r0.founder) return { ok: false, error: u + ' não é Fundador.' }; delete r0.founder; sec.slog('VIP-FOUNDER', admin, ip, u + ' deixou de ser Fundador', true); persist(); return { ok: true, row: row(u), note: '' }; }
        const pack = b.a === 'founder', role = pack ? 'vip_rei' : b.role, days = pack ? DAYS : b.days; let note = '';
        if (!pack && b.a !== 'add') return { ok: false, error: 'Ação desconhecida.' };
        if (typeof role !== 'string' || !hasOwn(BAL.VIP, role)) return { ok: false, error: 'Escolha um VIP.' }; if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) return { ok: false, error: 'Os dias precisam ficar entre 1 e ' + MAX_DAYS + '.' };
        if (pack && r0.founder) return { ok: false, error: u + ' já é Fundador.' };
        const end = (getDB().toggles || {}).fundador; if (pack && end && Date.now() > end + SALE_GRACE) return { ok: false, error: 'A venda do Pacote Fundador acabou em ' + day(end) + '.' };   // 3 dias de folga para quem pagou no último dia
        const g = give(u, role, days); if (!g.ok && !pack) return g;
        if (pack) { const r = need(u); r.founder = Date.now(); r.wear = 'founder'; }
        note = !g.ok ? 'Os 30 dias de VIP Rei não entraram: ' + g.error : role === 'vip_rei' ? ctx.house(u, days, admin, ip) : '';
        sec.slog(pack ? 'VIP-FOUNDER' : 'VIP-ADD', admin, ip, u + ' ' + role + ' +' + days + ' dias', true); persist(); return { ok: true, row: row(u), note };
    }
    function tick() {
        const db = getDB(), now = Date.now(); let n = 0;
        for (const u of Object.keys(db.vip)) {
            const r = db.vip[u]; if (!r.until || r.until > now) continue; const was = roleOf(u), t = r.backUntil || 0, back = r.back && (!t || t > now) ? r.back : ''; delete r.until; delete r.back; delete r.backUntil; n++;
            if (!hasOwn(BAL.VIP, was)) continue; db.users[u].role = back || 'player'; if (back && t) r.until = t;
            sec.slog('VIP-FIM', u, '-', 'prazo do VIP ' + BAL.VIP[was].name + ' terminou' + (back ? '; volta ao VIP ' + BAL.VIP[back].name : ''), true);
        }
        if (n) persist();
    }
    return { born, info, check, manual, tick, look, title, wear, hello, row, adminAct };
};
Object.assign(module.exports, { cleanDB, finished, END, DAYS });
