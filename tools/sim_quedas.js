'use strict';
/* Quanto tempo cada peça leva para cair e para ser feita, antes e agora (public/quedas.js).
   Uso: node tools/sim_quedas.js caminho/database.json [json]     (um banco em que o admin já entrou uma vez, para ter o catálogo todo)
   Conta de um jogador sozinho, do nível do monstro, com arma típica e batendo metade do tempo (a mesma folga de sim_balance.js), mais a espera pelo chefe voltar. É ordem de grandeza, não promessa.
   Peça de chefe (public/receitas.js): vence o chefe até juntar os troféus, desconta o que ele soltou no caminho e busca o resto.
   Fabricar: soma os materiais pelo caminho mais rápido (monstro, rocha, árvore, fornalha), para quem já tem os níveis de ofício. */
const fs = require('fs'), B = require('../public/balance.js'), E = require('../public/econ.js'), IL = require('../public/itemlevel.js'), Q = require('../public/quedas.js'), RC = require('../public/receitas.js');
const d = JSON.parse(fs.readFileSync(process.argv[2])); RC.apply(d.itemDB, d.npcDB); const N = d.npcDB, I = d.itemDB, HIT = 0.8333, USE = 0.5, WAIT = 15, WALK = 4, cnt = {};
for (const m of Object.values(d.worldData)) for (const e of m.entities || []) if (e && e.type === 'enemy') cnt[e.dbKey] = (cnt[e.dbKey] || 0) + 1;
/* segundos por morte, para quem tem o nível L */
const kill = (k, L) => { const n = N[k], hit = B.avgOf(B.playerDmgRange(L, B.typRating(L))), t = Math.max(1, Math.ceil(n.hp / hit)) * HIT / USE + WALK; return Math.max(t, (t + WAIT) / Math.max(1, cnt[k] || 0)); };
const loot = (k) => (N[k].lootStr || '').split('|').map((p) => p.split(',')).filter((q) => q.length >= 3).map((q) => [q[0].trim(), Math.min(1, +q[1]), (1 + +q[2]) / 2]);
const src = {}; for (const k of Object.keys(N)) if (N[k].hp > 0 && cnt[k]) for (const [n, p, q] of loot(k)) (src[n] = src[n] || []).push([k, p * q]);
/* segundos por unidade de material, para um jogador de nível L em combate */
const memo = {};
function mat(n, L, deep) {
    const key = n + '|' + L; if (key in memo) return memo[key]; if ((deep = deep || 0) > 5) return Infinity; let t = Infinity;
    for (const [k, u] of src[n] || []) if (B.mobLevelOf(N[k]) <= L + 5) t = Math.min(t, kill(k, L) / u);
    const rk = { 'Copper Ore': 'rock_copper', 'Tin Ore': 'rock_tin', 'Iron Ore': 'rock_iron', Coal: 'rock_coal', 'Mithril Ore': 'rock_mithril' }[n]; if (rk) { const r = E.ROCKS[rk], s = Math.max(r.lvl, 30); t = Math.min(t, E.gatherFrames(E.GATHER_BASE * r.t, s, 0.8) / 60 / E.successChance(s, r.lvl) + WALK); }
    if (n === 'Logs') t = Math.min(t, E.gatherFrames(E.GATHER_BASE, 20, 1) / 60 / 0.8 + WALK);
    if (E.SMELT_IN[n]) t = Math.min(t, E.SMELT_IN[n].reduce((a, m) => a + m[1] * mat(m[0], L, deep + 1), 2));
    if (/ Rune$/.test(n)) t = Math.min(t, 1.5);   // comprada: 12 a 16 moedas
    return (memo[key] = t);
}
const craft = (n) => {
    const r = I[n] && I[n].recipe; if (!r) return null; let L = Math.max(10, (E.reqOf(I[n], I) || { lvl: 1 }).lvl), t = 5; const need = r.split('|').map((p) => p.split(',')).map((m) => [m[0].trim(), +m[1] || 1]), tf = need.find((m) => m[0] in RC.T);
    if (tf) { const k = RC.T[tf[0]][0]; L = Math.max(L, B.mobLevelOf(N[k])); t += tf[1] * kill(k, L); for (const [m, p, q] of loot(k)) { const x = need.find((y) => y[0] === m); if (x) x[1] = Math.max(0, x[1] - p * q * tf[1]); } }
    return need.reduce((a, m) => a + (m[1] ? m[1] * mat(m[0], L) : 0), t) / (I[n].craftQty || 1);
};
const rows = []; for (const k of Object.keys(Q.T)) for (const n of Object.keys(Q.T[k])) { const [old, x] = Q.T[k][n], s = N[k] ? kill(k, B.mobLevelOf(N[k])) : NaN; rows.push({ k, mob: N[k] && N[k].name, mlv: N[k] && B.mobLevelOf(N[k]), tier: N[k] && N[k].tier, item: n, lvl: (E.reqOf(I[n], I) || { lvl: 1 }).lvl, old: Math.round(1 / old), now: x, hOld: s / old / 3600, hNow: s * x / 3600, craft: craft(n), recipe: I[n].recipe || '' }); }
if (process.argv[3] === 'json') console.log(JSON.stringify(rows)); else {
    const h = (v) => (v == null || !isFinite(v) ? '-' : v < 1 ? Math.round(v * 60) + ' min' : v.toFixed(1) + ' h');
    for (const r of rows.sort((a, b) => a.lvl - b.lvl)) console.log(r.item.padEnd(24), String(r.lvl).padStart(3), (r.mob + ' (' + r.mlv + ')').padEnd(38), ('1 em ' + r.old).padStart(8), '->', ('1 em ' + r.now).padEnd(9), 'caindo:', h(r.hOld).padStart(7), '->', h(r.hNow).padEnd(8), 'fazendo:', h(r.craft == null ? null : r.craft / 3600));
    console.log('\npeça ao acaso (qualquer monstro do nível), uma a cada: ' + [['chefe', 'boss'], ['elite', 'elite'], ['common', 'common']].map(([c, t]) => { const L = 45, m = B.mobTable(L, t), s = m.hp / B.avgOf(B.playerDmgRange(L, B.typRating(L))) * HIT / USE + WALK + (c === 'chefe' ? WAIT : 0); return c + ' ' + h(s / IL.CHANCE[c] / 3600); }).join(' · '));
    const miss = Object.keys(IL.T).filter((n) => I[n] && I[n].recipe).map((n) => [n, craft(n)]); console.log('receitas de equipamento: ' + miss.length + '; sem material que se consiga: ' + (miss.filter((x) => !isFinite(x[1])).map((x) => x[0]).join(', ') || 'nenhuma') + '; a mais demorada: ' + miss.filter((x) => isFinite(x[1])).sort((a, b) => b[1] - a[1]).slice(0, 6).map((x) => x[0] + ' ' + h(x[1] / 3600)).join(', '));
}
