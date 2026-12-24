'use strict';
/* MiniScape 2D — VIP com prazo e promoção de lançamento (só servidor; os avisos ficam em public/vippromo.js).
   Promoção: conta criada depois que isto entrou no ar e que termina as 8 primeiras missões (STEPS em public/ui.js) até END ganha VIP Full por DAYS dias, uma vez.
   O servidor confere pelo save já validado: XP nas perícias que as missões ensinam. Quem já tem outro cargo não muda.
   Registro (db.vip[conta]): born = quando a conta nasceu; got = quando ganhou; until = até quando vale (só enquanto o VIP com prazo está ativo). */
const DAY = 24 * 3600000, DAYS = 30, END = Date.parse('2027-02-01T03:00:00Z');   // fim de 31/01/2027 em São Paulo
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const NEED = [['woodcutting'], ['mining'], ['smithing'], ['crafting'], ['combat', 'ranged', 'magic'], ['cooking']];   // andar e ter o machado já estão dentro de cortar uma árvore

function cleanDB(d, users) {
    const out = Object.create(null); if (!isObj(d)) return out;
    for (const u of Object.keys(d)) {
        const r = d[u]; if (!isObj(r) || !hasOwn(users, u)) continue; const o = {};
        for (const k of ['born', 'got', 'until']) if (Number.isSafeInteger(r[k]) && r[k] > 0) o[k] = r[k];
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
    /* o que o jogador precisa saber: { until } com VIP de prazo ativo, { promo } se ainda pode ganhar, null se nada */
    function info(u) { const r = rec(u); return r && r.until ? { until: r.until } : open(u) ? { promo: END, days: DAYS } : null; }
    /* chamado depois de cada save aceito. true = acabou de ganhar */
    function check(u, pd) {
        if (!open(u) || !finished(pd)) return false; const r = rec(u), now = Date.now();
        r.got = now; r.until = now + DAYS * DAY; getDB().users[u].role = 'vip_full'; sec.slog('VIP-PROMO', u, '-', 'VIP Full até ' + new Date(r.until).toISOString(), true); persist(); return true;
    }
    /* o Admin escolheu o cargo na mão: vale o que ele escolheu, sem prazo */
    function manual(u) { const r = rec(u); if (r) delete r.until; }
    function tick() {
        const db = getDB(), now = Date.now(); let n = 0;
        for (const u of Object.keys(db.vip)) { const r = db.vip[u]; if (!r.until || r.until > now) continue; delete r.until; n++; if (hasOwn(db.users, u) && db.users[u].role === 'vip_full') { db.users[u].role = 'player'; sec.slog('VIP-FIM', u, '-', 'prazo do VIP Full terminou', true); } }
        if (n) persist();
    }
    return { born, info, check, manual, tick };
};
Object.assign(module.exports, { cleanDB, finished, END, DAYS });
