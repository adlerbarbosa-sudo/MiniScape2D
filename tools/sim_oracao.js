/* Mede quanto cada oração ajuda, com as fórmulas do jogo (balance.js) e a tabela das orações (oracaodata.js).
   Uso: node tools/sim_oracao.js [lutas]   (padrão 4000 por conta)
   Cada número é "vitórias / vida que sobra em quem vence / segundos de luta". Equipamento comum do nível, sem habilidades. */
const B = require('../public/balance.js'), D = require('../public/oracaodata.js');
function fight(L, ML, tier, p, o) {   // L: nível do jogador · ML e tier: monstro · p: oração (ou null) · o: { n, dr, dmg, pot, dark }
    o = o || {}; p = p || {}; const n = o.n || 4000, M = B.mobTable(ML, tier), R = B.playerDmgRange(L, B.typRating(L)), red = B.dmgReduction(B.typDefR(L), ML), hc = B.mobHitChance(ML, L), edge = B.levelEdge(ML, L), mx = B.maxHpForLevel(L);
    const dr = 1 - Math.min(50, ((p.st || {}).dr || 0) + (o.dr || 0)) / 100, up = 1 + ((p.dmg || 0) + (o.dark ? p.dark || 0 : 0) + (o.dmg || 0)) / 100; let win = 0, left = 0, T = 0;
    for (let i = 0; i < n; i++) {
        let hp = mx, mh = M.hp, t = 0, tp = 0, tm = 0.6, th = 5, tl = 1, ta = 1.5, tb = 4, mi = p.save || 0, inv = 0;
        while (true) {
            t = Math.min(tp, tm, th, tl, ta);
            if (t === tp) { let d = B.rollDmg(R); if (Math.random() < 0.08) d *= 1.5; mh -= Math.round(d * up); tp += 0.8333; }
            else if (t === tm) { tm += 1.1667; if (t > inv && Math.random() < hc) { let d = M.dmin + Math.floor(Math.random() * (M.dmax - M.dmin + 1)); d = Math.max(1, Math.round(Math.round(d * edge) * (1 - red))); d = Math.round(d * dr); if (d >= hp && mi) { hp = Math.round(mx * mi); mi = 0; inv = t + D.SAVE_INV; } else hp -= d; } }
            else if (t === th) { th += 5; hp = Math.min(mx, hp + Math.round(mx * 0.02)); }
            else if (t === tl) { tl += 1; if (p.heal) hp = Math.min(mx, hp + mx * p.heal / 100); if (o.pot && hp < mx * 0.4 && t > tb) { hp = Math.min(mx, hp + mx * o.pot); tb = t + 3; } }
            else { ta += D.SUN_S; if (p.sun) mh -= B.dmgBase(L, B.typRating(L)) * p.sun * up; }
            if (hp <= 0) break; if (mh <= 0) { win++; left += hp / mx; break; }
        }
        T += t;
    }
    return { win: win / n * 100, left: win ? left / win * 100 : 0, t: T / n };
}
module.exports = { fight };
if (require.main === module) {
    const n = +process.argv[2] || 4000, show = (name, L, dl, tier, o) => { const c = [null].concat(D.LIST.filter((p) => p && !p.always && p.id !== 'sopro')); console.log(name.padEnd(30) + c.map((p) => { const r = fight(L, L + dl, tier, p, Object.assign({ n }, o)); return ((p ? p.id : 'nenhuma') + ' ' + r.win.toFixed(0) + '/' + r.left.toFixed(0) + '/' + r.t.toFixed(0) + 's').padEnd(19); }).join('')); };
    for (const L of [10, 25, 40, 60, 75, 90]) { show('Nv ' + L + ' x comum', L, 0, 'common'); show('Nv ' + L + ' x elite', L, 0, 'elite'); show('Nv ' + L + ' x elite morto-vivo', L, 0, 'elite', { dark: 1 }); show('Nv ' + L + ' x elite +5', L, 5, 'elite'); show('Nv ' + L + ' x chefe -10', L, L > 12 ? -10 : -7, 'boss'); show('Nv ' + L + ' x chefe', L, 0, 'boss'); show('Nv ' + L + ' x chefe com poções', L, 0, 'boss', { pot: 0.25 }); }
    console.log('\nJunto com outros bônus (defesa 25% e dano 25% de pet, poção, ninfa e conjunto), Nv 75 x chefe com poções:'); show('', 75, 0, 'boss', { pot: 0.25, dr: 25, dmg: 25 }); show('chefe +5', 75, 5, 'boss', { pot: 0.25, dr: 25, dmg: 25 }); show('chefe +10', 75, 10, 'boss', { pot: 0.25, dr: 25, dmg: 25 });
}
