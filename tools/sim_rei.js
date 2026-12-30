'use strict';
/* Missões do Rei: quantos vencem a luta final. node tools/sim_rei.js [quantas lutas por caso]
   A luta sai de reisim.luta (a mesma função do servidor) e as contas de dano são as do jogo (balance.js). O jogador é de mentira: ataca, usa habilidades, desvia, toma cura e erra conforme a MÃO dele (0 = perdido, 1 = perfeito).
   A mão de cada um é sorteada em volta de 0,5; a árvore de habilidades nunca está perfeita. É uma estimativa: gente de verdade se confere no painel Dev > Missões do Rei. */
const R = require('../reisim.js'), D = require('../reidata.js'), BAL = require('../public/balance.js'), SN = require('../public/skillnodes.js');
let seed = 1; const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / 0.707; };
/* habilidades com a árvore cheia: [vezes o golpe, recarga] e o que rendem num alvo só */
const KIT = { combat: [[3.2, 5], [2, 9], [2.6, 28]], ranged: [[4.2, 6], [2.4, 6], [3.2, 10]], magic: [[3.6, 4], [2.4, 5], [2.8, 11], [4.4, 40]] }, FURIA = { combat: 1.2, ranged: 1.22, magic: 1 };
/* L: nível; eq: fração do equipamento típico do nível (0,6 = mal equipado, 1,25 = o melhor); est: estilo */
function pessoa(L, eq, est, o) { o = o || {}; const lv = { combat: 1, ranged: 1, magic: 1 }; lv[est] = L; const f = { cl: L, est, hp: BAL.maxHpForLevel(L) * (est === 'combat' ? 1.06 : 1), def: BAL.defRating(L, BAL.typArmor(L) * eq * (est === 'combat' ? 1.08 : est === 'magic' ? 0.75 : 0.9), 0), dr: 0, dps: R.dpsOf(L, BAL.typRating(L) * eq, est) }; return { L, est, rat: BAL.typRating(L) * eq, f }; }
/* p: pessoa como o Rei a mediu; uso: como ela luta de verdade { rat, def, hp } (padrão: igual) */
function lutar(p, grau, tipo, mao, uso, dureza) {
    const S = R.luta(p.f, grau, tipo, dureza), u = Object.assign({ rat: p.rat, def: p.f.def, hp: p.f.hp }, uso), rg = BAL.playerDmgRange(p.L, u.rat), pts = SN.pointsFor(p.L) / 49, arv = 0.72 + 0.28 * mao, kit = KIT[p.est].filter((k, i) => i === 0 ? pts >= 0.08 : pts >= [0, 0.2, 0.45, 0.8][i]).map((k) => ({ m: k[0] * (0.7 + 0.3 * pts) * arv, cd: k[1], t: rnd() * 2 })), fu = 1 + (FURIA[p.est] - 1) * (pts > 0.3 ? 1 : 0);
    const longe = p.est !== 'combat', up = (longe ? 0.62 : 0.66) + 0.3 * mao, ev = longe ? 0.3 + 0.4 * mao : 0.06 + 0.1 * mao, dod = 0.3 + 0.58 * mao, pc = BAL.mobHitChance(S.ml, p.L), keep = 1 - BAL.dmgReduction(u.def, S.ml);
    const M = S.mobs.map((m) => ({ hp: m.hp, d: m.d, aj: m.aj, on: !m.aj, t: 1 + rnd() })), mx = u.hp; let hp = mx, t = 0, ns = 0.5, nb = 3, nr = 5, cur = S.curas, atu = 0, dealt = 0; const dt = 0.1, chefe = M[0], base = rg;
    while (t < S.ms / 1000) {
        t += dt; const vivos = M.filter((m) => m.on && m.hp > 0); if (!vivos.length) return { win: true, t, hp: hp / mx, S, dps: dealt / t };
        if (atu > 0) atu -= dt; else {
            if (t >= ns) { ns = t + R.SWING; if (rnd() < up) { const d = BAL.rollDmg(base, rnd) * fu; vivos[0].hp -= d; dealt += d; } }
            for (const k of kit) if (t >= k.t) { k.t = t + k.cd * (1.12 + (1 - mao) * 1.1 * rnd()); if (rnd() < 0.7 + 0.28 * mao) { const d = BAL.rollDmg(base, rnd) * 0.83 * k.m * fu; vivos[0].hp -= d; dealt += d; } }
        }
        if (chefe.hp <= S.mobs[0].hp * 0.6) M.forEach((m) => { if (m.aj && !m.on) { m.on = true; m.t = t + 1; } });
        for (const m of vivos) if (m.hp > 0 && t >= m.t) { m.t = t + 70 / 60; if (rnd() < pc * (1 - ev)) hp -= S.dano * 1.2 * m.d * (0.75 + rnd() * 0.5) * keep; }
        if (t >= nb && chefe) { nb = t + S.gap / 1000 * (0.9 + rnd() * 0.2); if (rnd() > dod) hp -= S.big * keep; else atu = longe ? 0.15 : 0.35; }
        if (t >= nr) { nr += 5; hp = Math.min(mx, hp + BAL.hpRegenTick(mx)); } if (hp > 0 && hp < mx * (0.35 + 0.15 * mao) && cur > 0 && rnd() < 0.12 + 0.3 * mao) { cur--; hp = Math.min(mx, hp + S.cura); }
        if (hp <= 0) return { win: false, t, k: 'caiu', dps: dealt / t };
    }
    return { win: false, t, k: 'tempo', dps: dealt / t };
}
const mao = () => R.clamp(0.5 + gauss() * 0.19, 0.02, 0.98);
/* uma missão: até `n` tentativas da mesma pessoa. Devolve vitória, e o motivo da última derrota */
function missao(p, grau, tipo, n, uso, m, dur) { m = m === undefined ? mao() : m; let r; for (let i = 0; i < (n || 3); i++) { r = lutar(p, grau, tipo, m, uso, dur); if (r.win) { const cam = 1.7 - 0.9 * m + gauss() * 0.25; return Object.assign(r, { i, nota: R.nota({ t: r.t * 1000, par: r.S.par, ms: r.S.ms, quedas: i, cam, camPar: 1, vida: r.hp }).n }); } } return r; }
function taxa(p, grau, N, o) { o = o || {}; let w = 0, w1 = 0, q = 0, tp = 0, fv = 0, ts = 0; const T = ['duelo', 'trio', 'matilha']; for (let i = 0; i < N; i++) { const r = missao(p, grau, o.tipo || T[i % 3], o.n || 3, o.uso, o.mao, o.dureza); if (r.win) { w++; if (!r.i) w1++; if (r.nota >= D.RULES.nota[0]) fv++; ts += r.t * 1000 / r.S.par; } else if (r.k === 'caiu') q++; else tp++; } return { w: w / N, w1: w1 / N, q: q / N, tp: tp / N, fv: fv / N, ts: ts / Math.max(1, w) }; }
module.exports = { pessoa, lutar, missao, taxa, mao, rnd };
if (require.main === module) {
    const N = +process.argv[2] || 600, pc = (v) => String(Math.round(v * 100)).padStart(3) + '%', EST = [['combat', 'guerreiro'], ['ranged', 'arqueiro'], ['magic', 'mago']], F = [[15, 0.6, 'fraco (nv 15, mal equipado)'], [15, 1, 'novo (nv 15)'], [40, 1, 'médio (nv 40)'], [40, 1.3, 'médio (nv 40, bem equipado)'], [70, 1, 'forte (nv 70)'], [99, 1.3, 'fortíssimo (nv 99, o melhor)']];
    for (const g of [0, 4, 8]) { console.log('\n== grau ' + g + ' (já venceu ' + g + '): missões vencidas em 3 tentativas (na 1ª) ' + JSON.stringify(R.luta(pessoa(40, 1, 'combat').f, g, 'duelo')).slice(0, 170)); for (const [L, eq, n] of F) console.log(n.padEnd(32) + EST.map(([e, nm]) => { const r = taxa(pessoa(L, eq, e), g, N); return nm + ' ' + pc(r.w) + ' (' + pc(r.w1) + ') q' + pc(r.q) + ' t' + pc(r.tp) + ' F' + pc(r.fv) + ' ' + r.ts.toFixed(2); }).join('  ')); }
    console.log('\n== por tipo, nv 40, grau 2'); for (const tp of Object.keys(D.TIPO)) console.log(tp.padEnd(10) + EST.map(([e, nm]) => nm + ' ' + pc(taxa(pessoa(40, 1, e), 2, N, { tipo: tp }).w)).join('  '));
    console.log('\n== por mão, nv 40 arqueiro/guerreiro, grau 0 / 4 / 8'); for (const m of [0.2, 0.35, 0.5, 0.65, 0.8]) console.log(m, [0, 4, 8].map((g) => EST.map(([e]) => pc(taxa(pessoa(40, 1, e), g, N, { mao: m }).w)).join('/')).join('   '));
}
