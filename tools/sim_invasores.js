'use strict';
/* Quanto custa vencer os dez invasores, por nível. Uso: node tools/sim_invasores.js
   Jogador típico do nível do monstro (arma, armadura e vida das tabelas de balance.js, sem habilidade nem crítico, 1 poção a cada 40% de vida perdida só se tiver), 7 s andando entre um invasor e outro,
   45 s para voltar quando cai. Compara a força de hoje com a proposta de horda.js (FORCE). */
const B = require('../public/balance.js'), H = require('../public/horda.js');
const SWING = 0.8333, HIT = 70 / 60, WALK = 7, BACK = 45;
function run(def, n, hpX, dmgX, pots) {
    const L = def.level, max = B.maxHpForLevel(L), atk = B.playerDmgRange(L, B.typRating(L)), red = B.dmgReduction(B.typDefR(L), L), pc = B.mobHitChance(L, L), ps = Array.from({ length: n }, () => ({ hp: max, pot: pots, out: 0 })); let t = 0, falls = 0;
    for (let k = 0; k < 10; k++) {
        t += WALK; for (const p of ps) p.hp = Math.min(max, p.hp + Math.floor(WALK / 5) * B.hpRegenTick(max)); let hp = Math.round(def.hp * hpX), dt = 0.1, ns = 0, nh = HIT, nr = 5, s = 0;
        while (hp > 0 && t < 3600) { t += dt; s += dt; const up = ps.filter((p) => p.out <= t);
            if (s >= ns) { ns = s + SWING; for (const p of up) hp -= atk.lo + Math.floor(Math.random() * (atk.hi - atk.lo + 1)); } if (s >= nr) { nr += 5; for (const p of up) p.hp = Math.min(max, p.hp + B.hpRegenTick(max)); }
            if (s >= nh && up.length) { nh = s + HIT; const p = up[0]; if (Math.random() < pc) p.hp -= Math.max(1, Math.round(B.mobDamage(def) * dmgX * (1 - red))); if (p.hp < max * 0.4 && p.pot > 0) { p.pot--; p.hp = Math.min(max, p.hp + max * 0.3); } if (p.hp <= 0) { falls++; p.hp = max; p.out = t + BACK; } } }
    }
    return { t, falls };
}
function med(def, n, a, b, pots, R) { const r = Array.from({ length: R || 40 }, () => run(def, n, a, b, pots)), ts = r.map((x) => x.t).sort((x, y) => x - y); return { min: ts[ts.length >> 1] / 60, falls: r.reduce((s, x) => s + x.falls, 0) / r.length, win: r.filter((x) => x.t <= 900).length / r.length }; }
module.exports = { run, med };
if (require.main === module) {
    const T = process.argv[2] ? process.argv[2].split(',').map((x) => x.split('/').map(Number)) : null, sp = [['trash', 2], ['light', 4], ['common', 10], ['common', 20], ['common', 36], ['elite', 36], ['elite', 44], ['common', 58], ['elite', 58], ['common', 70]];
    for (const [tier, L] of sp) { const m = B.mobTable(L, tier), def = { level: L, hp: m.hp, dmin: m.dmin, dmax: m.dmax }; const f = (n, a, b) => { const r = med(def, n, a, b, 0); return r.min.toFixed(1) + 'min ' + r.falls.toFixed(1) + 'q ' + Math.round(r.win * 100) + '%'; };
        const list = T || [[1, 1], (() => { const q = H.force(def); return [q.hp, q.dmg]; })()]; for (const [a, b] of list) console.log(tier.padEnd(6), 'nv', String(L).padStart(2), 'x' + a + '/x' + b, '| sozinho', f(1, a, b), '| dois', f(2, a, b), '| três', f(3, a, b)); }
}
