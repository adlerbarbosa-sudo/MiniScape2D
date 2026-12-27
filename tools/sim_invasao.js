'use strict';
/* Quantos estilhaços e peças da horda entram no jogo por mês. Uso: node tools/sim_invasao.js [repetições]
   Usa o próprio invasaosrv.js, com relógio de mentira: 30 dias, 24 invasões por dia. "teto" = todo mundo ganha os 4 baús todo dia; "costume" = cada um ajuda, em média, em 1,5 invasão vencida por dia.
   Quem junta 20 estilhaços monta na hora uma peça que ainda não tem. */
const E = require('../public/engage.js'), H = require('../public/horda.js'), create = require('../invasaosrv.js'), HR = 3600000, REP = Math.max(1, Number(process.argv[2]) || 12);
function month(players, perDay, days) {
    const ents = []; for (let i = 0; i < 6; i++) ents.push({ type: 'enemy', dbKey: 'g' }); const db = { users: {}, npcDB: { g: { name: 'g', hp: 100, maxHit: 1 } }, worldData: { m: { name: 'm', entities: ents } }, engage: {} }, U = []; for (let i = 0; i < players; i++) { U.push('p' + i); db.users['p' + i] = {}; }
    let t = Date.UTC(2027, 0, 1, 3, 0, 5), chests = 0, shards = 0, whole = 0, made = 0, coins = 0; const lv = [4, 10, 20, 30, 45, 60];
    const V = create({ getDB: () => db, root: () => db.engage, now: () => t, rand: Math.random, deliver: (u, r) => { coins += r.coins; return r.items.length ? r.items : [['Coins', 0]]; }, levelOf: () => lv[Math.floor(t / HR) % lv.length], slog() { }, markDirty() { } });
    for (let h = 0; h < days * 24; h++, t += HR) {
        const ids = E.invIds(Math.floor(t / HR)); let any = 0; for (const u of U) if (Math.random() < perDay / 24) { V.onHit(u, 'm', ids[0], 50); any = 1; } if (!any) continue; for (const id of ids) V.onKill(U[0], 'm', id);
        for (const u of U) for (const c of V.state(u).chests) { const r = V.open(u, { id: c.id }); chests++; shards += r.shard; if (r.whole) whole++; const s = V.state(u); if (s.frags >= s.need) { const k = H.IDS.filter((x) => !s.got.includes(x)); if (k.length && V.craft(u, { id: k[0] }).ok) made++; } }
    }
    return { chests, shards, whole, made, coins, full: U.filter((u) => V.state(u).got.length === 5).length };
}
const avg = (n, f) => { const a = {}; for (let i = 0; i < n; i++) { const r = f(); for (const k in r) a[k] = (a[k] || 0) + r[k] / n; } return a; }, f1 = (x) => (x < 20 ? x.toFixed(1) : String(Math.round(x))).padStart(7);
if (require.main === module) for (const [name, per] of [['teto', 24], ['costume', 1.5]]) for (const [days, what] of [[30, '1º mês'], [180, 'média de 6 meses']]) for (const n of [10, 50, 200]) {
    const r = avg(days > 30 ? Math.max(1, Math.round(REP / 6)) : REP, () => month(n, per, days)), m = days / 30; console.log(name.padEnd(8), what.padEnd(17), String(n).padStart(4) + ' jogadores: baús', f1(r.chests / m), '| estilhaços', f1(r.shards / m), '| peças montadas', f1(r.made / m), '| peças inteiras', f1(r.whole / m), '| por jogador', ((r.made + r.whole) / m / n).toFixed(2), '| moedas por jogador', Math.round(r.coins / m / n));
}
module.exports = { month };
