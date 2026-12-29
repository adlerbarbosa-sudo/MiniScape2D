'use strict';
/* Dragonmoor — MISSÕES DO REI: as contas (tabelas em reidata.js; ligação com o jogo em reisrv.js).
   Não conhece rede nem jogador online: recebe a conta gravada e um retrato do mundo, e devolve força, missão e luta. O simulador (tools/sim_rei.js) usa estas mesmas funções. */
const D = require('./reidata.js'), BAL = require('./public/balance.js'), IL = require('./public/itemlevel.js'), EC = require('./public/econ.js'), SN = require('./public/skillnodes.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const rng = (seed) => { let s = hash(seed); return () => { let t = (s = (s + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ============================ FORÇA ============================
   O melhor que a pessoa TEM, vestido ou guardado (mochila, banco, baú, corpo), do que o nível dela deixa usar. Tirar a armadura não muda nada.
   { cl: nível de combate, est: estilo, dps: dano por segundo esperado, hp: vida máxima, def: nota de defesa, dr: redução } */
const SWING = 50 / 60, PTS = [0, 7, 19, 34, 49], HAB = { combat: [1, 1.03, 1.27, 1.42, 1.5], ranged: [1, 1.1, 1.42, 1.62, 1.72], magic: [1, 1.09, 1.27, 1.38, 1.5] };   // HAB: quanto as habilidades multiplicam o dano por segundo com PTS pontos na árvore (medido em tools/sim_rei.js)
const hab = (st, p) => { let i = 1; while (i < PTS.length - 1 && p > PTS[i]) i++; const a = PTS[i - 1], b = PTS[i], H = HAB[st]; return H[i - 1] + (H[i] - H[i - 1]) * clamp((p - a) / (b - a), 0, 1); };
const STYLE = (it) => (it.tool === 'ranged' ? 'ranged' : it.tool === 'magic' ? 'magic' : it.tool ? '' : 'combat');
function dpsOf(L, poder, st, x) { x = x || {}; const crit = clamp(num(x.crit), 0, 75) / 100, cd = 0.5 + clamp(num(x.critDmg), 0, 200) / 100, as = 1 + clamp(num(x.atkSpd), 0, 50) / 100; return BAL.avgOf(BAL.playerDmgRange(L, poder)) / SWING * as * (1 + crit * cd) * hab(st, SN.pointsFor(L)); }
function forca(pd, itemDB) {
    const sk = (isObj(pd) && isObj(pd.stats) && pd.stats.skills) || {}, lv = (k) => clamp(Math.floor(num(sk[k] && sk[k].level)) || 1, 1, 99), cl = BAL.combatLevel(sk), best = {}, arma = { combat: 0, ranged: 0, magic: 0 }, joia = {}; let ammo = 0;
    const see = (it) => {
        if (!isObj(it) || !it.slot) return; const r = EC.reqOf(it, itemDB || null); if (r && (r.skill === 'cmb' ? cl : lv(r.skill)) < r.lvl) return;
        if (it.slot === 'weapon') { const s = STYLE(it); if (s) arma[s] = Math.max(arma[s], num(it.bonusDmg)); } else if (it.slot === 'ammo') ammo = Math.max(ammo, num(it.bonusDmg));
        const d = num(it.defBonus); if (d > (best[it.slot] || 0)) best[it.slot] = d; for (const k of ['crit', 'critDmg', 'atkSpd', 'dr']) if (num(it[k]) > 0) { const q = joia[k] || (joia[k] = {}); q[it.slot] = Math.max(q[it.slot] || 0, num(it[k])); }
    };
    if (isObj(pd)) { for (const l of ['inventory', 'bank', 'chest']) if (Array.isArray(pd[l])) pd[l].forEach(see); if (isObj(pd.equipment)) Object.values(pd.equipment).forEach(see); }
    const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0), x = { crit: sum(joia.crit), critDmg: sum(joia.critDmg), atkSpd: sum(joia.atkSpd) }; let est = 'combat', dps = 0;
    for (const s of ['combat', 'ranged', 'magic']) { const v = dpsOf(lv(s), arma[s] + (s === 'ranged' ? ammo : s === 'magic' ? (lv(s) >= 10 ? 4 : 2) : 0), s, x); if (v > dps) { dps = v; est = s; } }
    return { cl, est, dps, hp: Math.max(BAL.maxHpForLevel(lv('hp')), Math.min(20000, num(pd && pd.stats && pd.stats.maxHp))), def: BAL.defRating(lv('defence'), sum(best), 0), dr: clamp(sum(joia.dr), 0, 50) / 100 };
}
/* junta o que se mede agora com o melhor já visto. O recorde só cai devagar (metade da diferença a cada 30 dias), para quem mudou de vida não ficar preso, sem que valha a pena esconder a espada */
const HALF = 30 * 86400000;
function recorde(old, now, t) {
    if (!old || !(old.dps > 0)) return Object.assign({ t }, now); const k = Math.pow(0.5, Math.max(0, t - (old.t || t)) / HALF), hi = (a, b) => (a > b ? b + (a - b) * k : b);
    return { cl: Math.max(old.cl, now.cl), est: now.est, dps: hi(old.dps, now.dps), hp: hi(old.hp, now.hp), def: hi(old.def, now.def), dr: hi(old.dr || 0, now.dr || 0), t };
}
/* número único para mostrar: nível típico que faz o mesmo estrago */
const poder = (f) => { let a = 1, b = 99; while (a < b) { const m = (a + b + 1) >> 1; if (dpsOf(m, BAL.typRating(m), 'combat') <= f.dps) a = m; else b = m - 1; } return a; };

/* ============================ A LUTA SOB MEDIDA ============================
   dmin/dmax: golpe comum ANTES da armadura (o navegador desconta a defesa de verdade). big: golpe marcado, também antes da armadura */
const mix = (r, g) => r[0] + (r[1] - r[0]) * clamp(g, 0, D.GRAUS) / D.GRAUS;
function luta(f, grau, tipo, dureza) {
    const L = D.LUTA, mais = 1 + D.ALEM * Math.max(0, grau - D.GRAUS), P = f.est === 'combat' ? L.perto : L.longe, T = D.TIPO[tipo] || D.TIPO.duelo, z = dureza > 0 ? dureza : 1, ml = clamp(Math.round(f.cl), 1, 99), s = mix(L.s, grau), hp = Math.max(20, Math.round(f.dps * s * T.hp * Math.sqrt(z))), keep = (1 - BAL.dmgReduction(f.def, ml)) * (1 - (f.dr || 0));
    const raw = (p) => f.hp * p * z * mais / keep, avg = raw(mix(P.fh, grau)) * T.dano, n = T.n + (T.aj || 0), each = T.n > 1 ? 0.48 : 1;
    const mobs = []; for (let i = 0; i < T.n; i++) mobs.push({ hp: Math.max(10, Math.round(hp / T.n)), d: each }); for (let i = 0; i < (T.aj || 0); i++) mobs.push({ hp: Math.max(8, Math.round(hp * T.ajhp / T.hp)), d: 0.4, aj: 1 });
    return { tipo: own(D.TIPO, tipo) ? tipo : 'duelo', ml, n, mobs, dano: avg / 1.2, big: raw(mix(P.fb, grau)), gap: Math.round(mix(L.gap, grau)), par: Math.round(s * 1000), ms: Math.round(s * mix(L.folga, grau) * Math.sqrt(z)) * 1000, curas: L.curas, cura: Math.round(f.hp * L.cura) };
}

/* nota: luta (tempo contra o par), quedas, caminho (tempo jogado até a luta contra o par da missão) e a vida que sobrou */
function nota(o) { const N = D.NOTA, k = (v, par, max) => clamp((max - v) / (max - par), 0, 1), l = Math.round(N.luta * k(o.t, o.par, o.ms)), q = Math.max(0, N.quedas - N.porQueda * (o.quedas | 0)), c = Math.round(N.caminho * k(o.cam, o.camPar, o.camPar * 3)), v = Math.round(N.vida * clamp(o.vida, 0, 1)); return { n: l + q + c + v, luta: l, quedas: q, caminho: c, vida: v }; }

/* quanto o grau sobe com uma vitória: muito para quem passeou, pouco para quem venceu no aperto. Derrota não muda nada (nem para baixo) */
const sobe = (nota, quedas) => (nota >= 90 ? 1.2 : quedas > 1 ? 0.1 : quedas ? 0.2 : nota >= 75 ? 0.7 : 0.4);

module.exports = { hash, rng, forca, recorde, poder, dpsOf, luta, nota, sobe, mix, SWING, HAB, clamp };
