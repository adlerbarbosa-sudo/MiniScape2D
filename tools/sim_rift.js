/* Quanto da Fenda um jogador aguenta. Uso: node tools/sim_rift.js
   Jogador típico do nível (arma e armadura da tabela de balance.js), 1,3x de dano por habilidades e crítico, enfrentando 1,5 criatura por vez em média,
   levando um terço dos golpes no chão. Mostra em que nível da Fenda ele cai começando no portal mais fundo liberado. */
const B = require('../public/balance.js'), R = require('../public/riftdata.js');
function run(L, from, o) {
    o = Object.assign({ skill: 1.3, crowd: 1.5, food: 0, gear: 1, more: 1 }, o); const hpMax = B.maxHpForLevel(L) + 30, avg = B.avgOf(B.playerDmgRange(L, B.typRating(L) * o.gear)) * o.skill, def = B.typDefR(L) * o.gear; let hp = hpMax, food = o.food, secs = 0, f = from;
    const log = [];
    for (; f < from + 400; f++) {
        const boss = R.isBoss(f), list = boss ? ['chefe'] : Array.from({ length: R.count(f, o.more) }, (_, i) => (i === 0 && f % 10 > 4 ? 'elite' : i % 3 === 2 ? 'fraco' : 'comum'));
        const red = B.dmgReduction(def, f), hit = B.mobHitChance(f, L); let dmg = 0, t = 0;
        for (const k of list) { const m = R.mob(f, k), tt = Math.ceil(m.hp / avg) * 0.8333; t += tt + (boss ? 0 : 1.5); dmg += tt / 1.1667 * (boss ? 1 : o.crowd) * hit * (m.dmin + m.dmax) / 2 * (1 - red); }
        const hz = R.hazard(f, 0.2) * (1 - red); dmg += (boss ? t / 4.5 : f > 5 ? t / 18 : 0) * hz / 3;
        dmg -= Math.floor(t / 5) * B.hpRegenTick(hpMax); secs += t; log.push(Math.round(dmg / hpMax * 100));
        hp -= Math.max(0, dmg); while (hp <= 0 && food > 0) { hp += B.healOf(o.heal || 12); food--; } if (hp <= 0) break; hp = Math.min(hpMax, hp + hpMax * (boss ? 0.6 : 0.3));
    }
    return { cai: f, min: (secs / 60).toFixed(1), log };
}
if (require.main === module) for (const L of [1, 5, 10, 20, 35, 50, 70, 85, 99]) {
    const s = R.startMax(0, L), a = run(L, s), b = run(L, s, { food: 15, heal: 6 + L * 0.35 }), c = run(L, s, { gear: 1.35, skill: 1.7, food: 25, heal: 6 + L * 0.35 });
    console.log('combate', String(L).padStart(2), '| começa', String(s).padStart(2), '| sem comida cai no', a.cai, '(' + a.min + ' min) | 15 comidas:', b.cai, '(' + b.min + ' min) | muito bem equipado, 25 comidas:', c.cai, '(' + c.min + ' min)', '| dano por andar %', a.log.slice(-12).join(' '));
}
module.exports = run;
