'use strict';
/* Dragonmoor — nível e raridade do item no servidor (contas e tabela em public/itemlevel.js).
   db.ilv[conta][marca] = [nome, nível, dia em que foi vista, raridade 0 a 3]. Nível e raridade só saem daqui: do Ferreiro (/api/forge) ou de um monstro (a queda é sorteada aqui).
   O save do jogador nunca decide: peça sem marca válida é Comum e está no nível inicial (a peça fica com o dono), e o dano é refeito pela tabela.
   db.ilg = { m: 1 (as espadas reforjadas de antes já viraram raras), n: { conta: gemas de raridade } }: a gema fica guardada na conta, não na mochila, então não se troca, não se vende e não se copia.
   POST /api/forge  { a: 'info' } · { a: 'up', w: 'eq'|'inv', i, name, il, rd, to } · { a: 'gem', q } · { a: 'rar', w, i, name, il, rd }
   Tudo é cobrado no estado GRAVADO da conta; o irev sobe junto, então um save com a mochila de antes de pagar é recusado. */
const IL = require('./public/itemlevel.js'), crypto = require('crypto');
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), ID = /^[a-z0-9]{6,14}$/;
const LISTS = ['inventory', 'bank', 'chest'], MAX = 400, KEEP = 30, ENCH = 3, AFF = 11, today = () => Math.floor(Date.now() / 86400000);   // KEEP: dias que a marca de uma peça sumida ainda espera por ela
const okRd = (v) => (v === 1 || v === 2 || v === 3 ? v : 0), rnd = () => crypto.randomInt(1 << 30) / (1 << 30);

function cleanDB(d, users) {
    const out = Object.create(null); if (!isObj(d)) return out;
    for (const u of Object.keys(d)) { if (!hasOwn(users, u) || !isObj(d[u])) continue; const o = Object.create(null); let n = 0; for (const k of Object.keys(d[u])) { const e = d[u][k]; if (!ID.test(k) || !Array.isArray(e) || !IL.has(e[0]) || n >= MAX) continue; o[k] = [e[0], IL.clampLv(e[0], e[1]), Number.isFinite(e[2]) ? e[2] : today(), okRd(e[3])]; n++; } if (n) out[u] = o; }
    return out;
}
function cleanGems(d, users) {
    const out = { m: isObj(d) && d.m === 1 ? 1 : 0, n: Object.create(null) }; if (!isObj(d) || !isObj(d.n)) return out;
    for (const u of Object.keys(d.n)) if (hasOwn(users, u) && Number.isInteger(d.n[u]) && d.n[u] > 0) out.n[u] = Math.min(IL.GEM_MAX, d.n[u]); return out;
}

module.exports = function createItemLevel(o) {   // o: { getDB, sec, invRev, persistNow, markDirty, playerAt }
    const reg = (user, make) => { const db = o.getDB(); if (!db.ilv) db.ilv = Object.create(null); return hasOwn(db.ilv, user) ? db.ilv[user] : make ? (db.ilv[user] = Object.create(null)) : null; };
    const purse = () => { const db = o.getDB(); return db.ilg || (db.ilg = { m: 0, n: Object.create(null) }); };
    const gems = (user) => { const n = purse().n; return hasOwn(n, user) ? n[user] : 0; };
    const setGems = (user, v) => { const n = purse().n; if (v > 0) n[user] = Math.min(IL.GEM_MAX, v); else delete n[user]; };
    const each = (pd, fn) => { for (const l of LISTS) if (Array.isArray(pd[l])) pd[l].forEach((it) => it && fn(it)); if (isObj(pd.equipment)) for (const s of Object.keys(pd.equipment)) if (pd.equipment[s]) fn(pd.equipment[s]); };
    const affix = (it) => (Array.isArray(it.aff) ? it.aff : []).reduce((a, x) => (Array.isArray(x) && x[0] === 'bonusDmg' && Number.isFinite(x[1]) ? a + Math.max(0, x[1]) : a), 0);
    const extra = (it) => 2 * Math.max(0, Math.min(ENCH, it.ench | 0)) + Math.min(AFF, affix(it));   // o que encantamento e reforja podem somar
    const newId = () => crypto.randomBytes(5).toString('hex');
    /* dá (ou atualiza) a marca de uma peça. Também é por aqui que outro sistema entrega uma espada pronta (prêmio de evento, por exemplo) */
    function grant(user, name, lvl, rd, iid) { const r = reg(user, true); iid = iid || newId(); r[iid] = [name, IL.clampLv(name, lvl), today(), okRd(rd)]; return iid; }

    /* confere um save antes de ele ser gravado. Devolve o que corrigiu (o cliente relê o estado do servidor) */
    function check(user, role, pd, prev) {
        const notes = [], r = reg(user) || {}, seen = new Set(), db = o.getDB(), old = {}; let kept = 0;
        if (isObj(prev)) each(prev, (it) => { if (IL.has(it)) old[it.name] = Math.max(old[it.name] || 0, IL.baseOf(it)); });   // peça antiga com outro dano de base: continua com o dela
        each(pd, (it) => {
            if (!IL.has(it)) { for (const k of ['il', 'iid', 'rd']) if (it[k] !== undefined) delete it[k]; return; }
            const e = typeof it.iid === 'string' && hasOwn(r, it.iid) && !seen.has(it.iid) && r[it.iid][0] === it.name ? r[it.iid] : null, lvl = e ? e[1] : IL.row(it).a, rd = e ? okRd(e[3]) : 0;
            if (e) { seen.add(it.iid); kept++; if (e[2] !== today()) e[2] = today(); }
            let fixed = false; const was = [IL.levelOf(it), IL.rdOf(it)].join('/'), a = JSON.stringify([it.il, it.rd, it.iid]);
            if (a !== JSON.stringify([lvl > IL.row(it).a ? lvl : undefined, rd || undefined, e ? it.iid : undefined])) { fixed = true; IL.setPiece(it, lvl, rd, e ? it.iid : undefined); notes.push((e ? 'nivel-item:' : 'nivel-item-sem-marca:') + it.name + ' ' + was + '->' + lvl + '/' + rd); }
            { const def = db.itemDB && hasOwn(db.itemDB, it.name) ? Number(db.itemDB[it.name].bonusDmg) || 0 : 0, low = def > 0 && fixed ? IL.r2(IL.power(def, it.name, lvl, rd) + extra(it)) : 0, top = def > 0 ? IL.r2(IL.power(Math.max(def, old[it.name] || 0), it.name, lvl, rd) + extra(it)) : 0; if (low > it.bonusDmg) it.bonusDmg = low;   // corrigida: nunca fica abaixo da espada normal
                if (role !== 'admin' && top > 0 && it.bonusDmg > top + 0.01) { notes.push('dano-espada:' + it.name + ' ' + it.bonusDmg + '->' + top); it.bonusDmg = top; } }
        });
        const ks = Object.keys(r); if (ks.length > kept) { const t = today(), gone = ks.filter((k) => !seen.has(k)).sort((a, b) => r[a][2] - r[b][2]); gone.forEach((k, i) => { if (t - r[k][2] > KEEP || ks.length - i > MAX) delete r[k]; }); }
        return notes.slice(0, 12);
    }

    /* ---------- morte de monstro: o servidor sorteia a espada, o nível, a raridade e a gema. Devolve as espadas a pôr no chão ---------- */
    function onKill(user, def, L, luck) {
        if (!def || !(L > 0)) return []; const db = o.getDB(); if (rnd() < IL.gemChance(def) * luck && gems(user) < IL.GEM_MAX) { setGems(user, gems(user) + 1); o.markDirty(); o.sec.slog('GEMA', user, '-', 'caiu de ' + def.name); }
        return IL.loot(def, L, luck, rnd).filter((x) => db.itemDB && hasOwn(db.itemDB, x.item));
    }
    /* espada pega do chão: a marca nasce para quem pegou */
    const taken = (user, d, s) => (d.il || d.rd ? { ok: true, il: d.il, rd: d.rd, iid: grant(user, d.item, d.il || 0, d.rd, s) } : { ok: true });

    /* ---------- as espadas reforjadas antes de a raridade existir: o nome que a peça já mostrava vira a raridade dela (Raro, Épico, Lendário). Uma vez só ---------- */
    function migrate() {
        const g = purse(), db = o.getDB(); if (g.m) return 0; g.m = 1; let n = 0;
        for (const u of Object.keys(db.users)) {
            const pd = db.users[u] && db.users[u].playerData; if (!isObj(pd)) continue; let hit = false; each(pd, (it) => { if (IL.has(it) && it.rar >= 2 && !it.rd) hit = true; }); if (!hit) continue;
            const q = JSON.parse(JSON.stringify(pd)); each(q, (it) => { if (!IL.has(it) || !(it.rar >= 2) || it.rd) return; const rd = Math.min(3, (it.rar | 0) - 1), l = IL.levelOf(it); IL.setPiece(it, l, rd, grant(u, it.name, l, rd)); n++; });
            q.irev = o.invRev(db.users[u]) + 1; db.users[u].playerData = q;
        }
        if (n) o.sec.slog('RARIDADE', '-', '-', n + ' espadas reforjadas ganharam a raridade que já mostravam'); o.markDirty(); return n;
    }

    /* ---------- Ferreiro ---------- */
    function nearSmith(user) {
        const p = o.playerAt(user), db = o.getDB(), m = p && db.worldData && hasOwn(db.worldData, p.map) ? db.worldData[p.map] : null; if (!m || !Array.isArray(m.entities)) return false;
        return m.entities.some((e) => { if (!e || e.type !== 'npc' || typeof e.dbKey !== 'string') return false; const d = db.npcDB && hasOwn(db.npcDB, e.dbKey) ? db.npcDB[e.dbKey] : null; return !!d && (d.species === 'smith' || d.name === 'Ferreiro') && Math.hypot(e.x + (e.w || 30) / 2 - p.x, e.y + (e.h || 40) - p.y) < 420; });
    }
    const no = (status, error) => ({ status, error }), qty = (x) => (Number.isInteger(x.qty) && x.qty > 0 ? x.qty : 1);
    function charge(pd, take) {   // tira da mochila; false = falta alguma coisa (nada é tirado)
        const inv = Array.isArray(pd.inventory) ? pd.inventory : []; for (const [n, q] of take) if (inv.reduce((a, x) => a + (x && x.name === n ? qty(x) : 0), 0) < q) return false;
        for (const [n, q] of take) { let left = q; for (let i = inv.length - 1; i >= 0 && left > 0; i--) { const x = inv[i]; if (!x || x.name !== n) continue; const have = qty(x); if (have > left) { x.qty = have - left; left = 0; } else { left -= have; inv.splice(i, 1); } } } return true;
    }
    function commit(user, u, pd, ip, what) { pd.irev = o.invRev(u) + 1; u.playerData = pd; o.sec.slog('FERREIRO', user, ip, what); o.persistNow(); return pd.irev; }
    function piece(pd, b) {   // a espada que o pedido diz, conferida com o que está gravado
        const it = b.w === 'eq' ? isObj(pd.equipment) && pd.equipment.weapon : b.w === 'inv' && Number.isInteger(b.i) && Array.isArray(pd.inventory) ? pd.inventory[b.i] : null;
        return isObj(it) && it.name === b.name && IL.levelOf(it) === b.il && IL.rdOf(it) === (b.rd | 0) ? it : null;
    }
    const markOf = (user, it) => (typeof it.iid === 'string' && ID.test(it.iid) && (reg(user) || {})[it.iid] ? it.iid : undefined);
    function act(user, role, b, ip) {
        const db = o.getDB(), u = db.users[user]; if (!isObj(b) || !u || !isObj(u.playerData)) return no(400, 'Não deu agora. Tente de novo.');
        if (b.a === 'info') return { ok: true, gems: gems(user) };
        if (role !== 'admin' && !nearSmith(user)) return no(400, 'Chegue mais perto do Ferreiro.');
        const pd = JSON.parse(JSON.stringify(u.playerData)); if (pd.escrow || (pd.mkt && (pd.mkt.create || pd.mkt.buy || pd.mkt.gild))) return no(409, 'Termine a troca ou o anúncio antes.');
        if (b.a === 'gem') {
            if (!Number.isInteger(b.q) || b.q < 1 || b.q > 10) return no(400, 'Quantidade inválida.'); if (gems(user) + b.q > IL.GEM_MAX) return no(400, 'Você já tem gemas demais.'); const c = b.q * IL.GEM_PRICE;
            if (!charge(pd, [['Coins', c]])) return no(400, 'Faltam moedas.'); setGems(user, gems(user) + b.q); return { irev: commit(user, u, pd, ip, b.q + ' gema(s) de raridade por ' + c + ' moedas'), ok: true, gems: gems(user) };
        }
        if (!IL.has(b.name) || !Number.isInteger(b.il)) return no(400, 'Esse item não pode ser melhorado.');
        const it = piece(pd, b); if (!it) return no(409, 'A espada mudou de lugar. Tente de novo.'); const t = IL.row(it), rd = IL.rdOf(it);
        if (b.a === 'up') {
            if (!Number.isInteger(b.to) || b.to <= b.il || b.to > t.b) return no(400, 'Essa espada vai até o nível ' + t.b + '.');
            const c = IL.cost(it.name, b.il, b.to), take = c.mats.concat([['Coins', c.coins]]); if (!charge(pd, take)) return no(400, 'Faltam materiais ou moedas.');
            const iid = grant(user, it.name, b.to, rd, markOf(user, it)); IL.setPiece(it, b.to, rd, iid);
            return { irev: commit(user, u, pd, ip, it.name + ' nível ' + b.il + ' -> ' + b.to + ' por ' + take.map((x) => x[1] + ' ' + x[0]).join(', ')), ok: true, il: b.to, rd, iid };
        }
        if (b.a === 'rar') {   // vale o que sair, para cima ou para baixo. Só a raridade muda: nível, encantamento e reforja ficam
            if (rd >= 3) return no(400, 'Essa espada já é Lendária.'); if (gems(user) < 1) return no(400, 'Você não tem Gema de Raridade.');
            const to = IL.spin(IL.ROLL, rnd); setGems(user, gems(user) - 1); let iid; const stamped = to > 0 || b.il > t.a;
            if (stamped) iid = grant(user, it.name, b.il, to, markOf(user, it)); else if (markOf(user, it)) delete reg(user)[it.iid]; IL.setPiece(it, b.il, to, iid);
            return { irev: commit(user, u, pd, ip, it.name + ' roleta: ' + IL.RAR[rd].n + ' -> ' + IL.RAR[to].n), ok: true, rd: to, il: b.il, iid, gems: gems(user) };
        }
        return no(400, 'Pedido inválido.');
    }
    return { check, grant, onKill, taken, act, nearSmith, gems, migrate, addGems: (user, n) => { setGems(user, gems(user) + n); o.markDirty(); } };
};
module.exports.cleanDB = cleanDB; module.exports.cleanGems = cleanGems;
/* nível e raridade de uma espada caída no chão, ao reler do disco */
module.exports.okDrop = (n, v) => { const t = IL.row(n); return t ? { il: Number.isInteger(v.il) && v.il > t.a && v.il <= t.b ? v.il : undefined, rd: okRd(v.rd) || undefined } : {}; };
