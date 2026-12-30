'use strict';
/* Dragonmoor — VILA VIVA: a luta que se vê, golpe a golpe, entre moradores e bichos (regras da vila em vivosim.js; tela em public/vivo.js).
   • Só existe em mapa com jogador. Sem ninguém olhando, a mesma caça sai no resumo do turno (vivosim.work), com o mesmo risco.
   • Vale para os dois lados: a caça mansa foge e pode escapar; lobo, javali e monstro revidam; bicho bravo ataca quem passa perto (ambush). O morador perde saúde de verdade, foge quando está mal e pode cair.
   • Quem move o bicho é o navegador que cuida do mapa, como sempre; o servidor decide golpe, saúde e fim da luta. Bicho em que um jogador bate é do jogador: o morador larga, e nunca rouba o golpe final.
   F[morador] = { m, id, sp, st: 0 chegando | 1 lutando | 2 fugindo, x, y: onde ele está, t0, na, ma: hora do próximo golpe dele e do bicho, medo: com quanta saúde ele foge (uns são teimosos), manso } */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), rnd = (a, b) => a + Math.random() * (b - a), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* golpe do morador: [mínimo, máximo, intervalo, alcance] */
const ARMA = { guarda: 1, mercenario: 1 }, ATK = { cacador: [20, 32, 1500, 170], guarda: [20, 32, 1400, 40], mercenario: [22, 34, 1400, 40], lenhador: [12, 20, 1600, 40], minerador: [12, 20, 1600, 40] }, WEAK = [5, 9, 1900, 40], RUN = 150, REST = 15000, MAX = 45000;

module.exports = function createLuta(o) {
    let F = {}, free = {}, heal = [], ev = [], last = 0; const S = () => o.V().S, bump = () => ++S().seq;
    const mob = (m, id) => { const M = o.mobs()[m]; return M && own(M, id) ? M[id] : null; }, at = (m, id) => { const P = o.mobPos()[m], p = P && P[id]; return p ? { x: p.x + 20, y: p.y + 24 } : null; };
    const wake = (m, id) => { const M = o.mobs()[m] || (o.mobs()[m] = Object.create(null)), mx = o.maxHp(m, id); return !(mx > 0) ? null : M[id] || (M[id] = { hp: mx, maxHp: mx, aggro: null, isDead: false, deadTime: 0 }); };
    const foe = (sp) => { const d = o.def(sp); return !!d && d.behavior === 'aggressive' && d.maxHit > 0 && d.group !== 'chefe'; }, tame = (sp) => { const d = o.def(sp); return !d || d.behavior === 'passive' || d.behavior === 'skittish' || !(d.maxHit > 0); };
    const say = (m, e) => { ev.push({ s: bump(), m, e }); if (ev.length > 60) ev.splice(0, 20); };   // e = [morador, bicho, dano no bicho (-1 errou), dano no morador (-1 errou), texto]
    function begin(id, m, k, sp, st, p, t) { const n = S().npc[id]; F[id] = { m, id: k, sp, st, x: p.x, y: p.y, t0: t, na: t + (st ? 700 : 1200), ma: t + 1500, medo: clamp(52 - (o.V().J && o.V().J[id] ? o.V().J[id].coragem : 50) * 0.45 + rnd(-6, 6), 8, 48), manso: tame(sp), caca: n.act.k === 'caca' }; o.V().hold(id, Math.round(p.x), Math.round(p.y)); bump(); }
    function end(id, how, t) {
        const f = F[id]; if (!f) return; delete F[id]; free[id] = t + (how === 'corre' ? 25000 : REST); const sm = mob(f.m, f.id); if (sm && !sm.isDead && !sm.aggro && sm.hp < sm.maxHp && !Object.values(F).some((g) => g.id === f.id && g.m === f.m)) heal.push([f.m, f.id, t + 9000]);
        if (how) o.V().release(id, { x: Math.round(f.x), y: Math.round(f.y) }, how); bump();
    }
    function power(n) { const A = ATK[n.job] || WEAK; return rnd(A[0], A[1]) * (0.9 + n.sk / 120) * (n.tool > 0 || A === WEAK ? 1 : 0.55) * (n.fome < 30 ? 0.7 : 1) * (n.kit === 'espada' ? 1.25 : 1); }
    /* briga ou corre? Guarda e caçador brigam; os outros só com bicho que dá para vencer */
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), brave = (n, sp, j) => { const d = o.def(sp) || {}, hp = d.hp || 100; return n.hp >= 45 && hp < 420 && (ARMA[n.job] || n.job === 'cacador' || ((n.job === 'lenhador' || n.job === 'minerador' || (j && j.coragem > 66 && n.job !== 'crianca')) && hp <= 160 && n.hp >= 60)); };

    function tick(t) {
        const dt = Math.min(2.5, Math.max(0.2, (t - last) / 1000 || 1)); last = t; const V = o.V(); if (!V || V.S.pausa) return; const N = V.S.npc, P = o.players(), seen = new Set(); for (const u of Object.keys(P)) seen.add(P[u].map);
        for (let i = heal.length - 1; i >= 0; i--) { const [m, id, w] = heal[i]; if (t < w) continue; heal.splice(i, 1); const sm = mob(m, id); if (sm && !sm.isDead && !sm.aggro && !Object.values(F).some((g) => g.id === id && g.m === m)) sm.hp = sm.maxHp; }
        for (const id of Object.keys(F)) step(id, t, dt, V, N[id], seen, P); if (!seen.size) return; const busy = new Set(Object.values(F).map((f) => f.m + '|' + f.id));
        for (const id of Object.keys(N)) {
            const n = N[id], a = n.act; if (F[id] || !a || !seen.has(a.m) || t < (free[id] || 0)) continue; const hunt = a.k === 'caca' && n.hp >= 45 && (n.feito || 0) < V.cota(n), post = (a.k === 'guarda' || a.k === 'ronda') && n.hp > 30; if (!hunt && !post) continue;
            const mp = o.mobPos()[a.m]; if (!mp) continue; const me = { x: a.b[0], y: a.b[1] }, fit = (k) => { const sm = mob(a.m, k); return !sm || !(sm.isDead || sm.aggro || sm.hp < sm.maxHp); };
            if (post) { const h = Object.keys(F).find((q) => F[q].m === a.m && F[q].st && !ARMA[N[q].job] && !F[q].manso && far(F[q], me) < 650); if (h) { begin(id, a.m, F[h].id, F[h].sp, 1, me, t); continue; } }   // alguém da vila apanhando: o guarda corre para lá
            let best = null, bd = 1e9; for (const k of Object.keys(mp)) { if (busy.has(a.m + '|' + k) || !fit(k) || (o.livre && !o.livre(a.m, k))) continue; const p = at(a.m, k), d = far(p, me); if (d > (hunt ? 520 : 240)) continue; const sp = o.species(a.m, k), w = hunt ? (sp === a.i.sp ? d : V.S.eco[a.i.r] && own(V.S.eco[a.i.r], sp) && d < 360 ? d + 600 : 1e9) : foe(sp) ? d : 1e9; if (w < bd) { bd = w; best = [k, sp]; } }
            if (best) { if (!wake(a.m, best[0])) continue; busy.add(a.m + '|' + best[0]); begin(id, a.m, best[0], best[1], hunt ? 0 : 1, me, t); }
        }
    }
    function step(id, t, dt, V, n, seen, P) {
        const f = F[id], sm = mob(f.m, f.id), p = at(f.m, f.id); let d = p ? far(f, p) : 0; if (n.act.k !== 'briga') { delete F[id]; bump(); return; }
        if (!seen.has(f.m) || !p || !sm) return end(id, f.st === 2 ? 'corre' : 'volta', t);
        if (sm.isDead) { if (f.caca) V.missed(id); return end(id, 'volta', t); } if (sm.aggro) { if (!f.manso && f.st) say(f.m, [id, f.id, 0, 0, 'Obrigado, ' + sm.aggro + '!']); return end(id, 'volta', t); }
        const A = ATK[n.job] || WEAK, D = o.def(f.sp) || {}, first = !Object.keys(F).some((q) => q !== id && F[q].id === f.id && F[q].m === f.m && (F[q].t0 < f.t0 || (F[q].t0 === f.t0 && q < id)));
        /* o servidor só estima onde a pessoa está na tela. Bicho em luta que parou de andar é porque a alcançou: acerta a conta */
        const quiet = f.lx !== undefined && Math.abs(p.x - f.lx) + Math.abs(p.y - f.ly) < 5; f.lx = p.x; f.ly = p.y; if (!f.manso && f.st === 1 && first && quiet && d >= 90 && d < 330 && t - (f.t1 || f.t0) > 1500) { f.x = p.x + (f.x - p.x) / d * 50; f.y = p.y + (f.y - p.y) / d * 50; d = 50; }
        /* o bicho */
        if (!f.manso && f.st && first && d < 90 && t >= f.ma) {
            f.ma = t + 1700; const hit = Math.random() < 0.55, x = hit ? Math.max(3, Math.min(18, Math.round(D.maxHit * rnd(0.17, 0.4) * (n.eq ? 0.7 : 1) * (ARMA[n.job] ? 0.6 : 1)))) : -1; say(f.m, [id, f.id, 0, x]);
            if (hit) { const hp = V.wound(id, x); if (hp <= 0) { const w = { m: f.m, x: Math.round(f.x), y: Math.round(f.y) }; end(id, '', t); V.fall(id, w, 'lutando contra ' + String(D.name || 'um monstro')); return; } if (f.st !== 2 && hp < (ARMA[n.job] ? 22 : f.medo)) { f.st = 2; f.fim = t + 5000; bump(); say(f.m, [id, f.id, 0, 0, 'Socorro!']); } }
        }
        if (f.st === 2) { if (t >= f.fim) return end(id, 'corre', t); const k = Math.max(1, d); f.x += (f.x - p.x) / k * RUN * 0.8 * dt; f.y += (f.y - p.y) / k * RUN * 0.8 * dt; if (o.size) { const z = o.size(f.m); f.x = clamp(f.x, 60, z[0] - 60); f.y = clamp(f.y, 80, z[1] - 60); } return; }
        if (t - (f.t1 || f.t0) > (f.manso ? (f.t1 ? 9000 : 17000) : MAX) || d > 620 || (f.manso && f.st && d > 430)) { V.missed(id); if (f.caca) say(f.m, [id, f.id, 0, 0, f.manso ? 'Escapou!' : 'Desisto...']); return end(id, 'volta', t); }
        /* o morador */
        if (d > A[3]) { const s = Math.min(RUN * dt, d - A[3] + 10); f.x += (p.x - f.x) / d * s; f.y += (p.y - f.y) / d * s; }
        if (t < f.na || far(f, p) > A[3] + 70) return; f.na = t + A[2] * rnd(0.8, 1.1); const moving = f.manso && f.st === 1, up = !f.st; if (up) { f.st = 1; f.t1 = t; f.ma = t + 1500; bump(); }
        if (Math.random() > (moving ? 0.36 : 0.8)) return say(f.m, [id, f.id, -1, 0]); const x = Math.max(1, Math.round(power(n) * (up && !f.manso ? 1.5 : 1))); sm.hp -= x;
        if (sm.hp > 0) return say(f.m, [id, f.id, x, 0]); const w = ARMA[n.job] ? t + 90000 : t; sm.hp = 0; sm.isDead = true; sm.deadTime = w; sm.aggro = null; o.noteDeath(f.m, f.id, w);   // onde a guarda patrulha, o monstro demora mais a voltar
        const L = V.win(id, f.m, f.sp); say(f.m, [id, f.id, x, 0, L.length ? L.map((l) => '+' + l[1] + ' ' + o.item(l[0])).join(', ') : '']); end(id, 'volta', t);
    }
    /* bicho bravo sentiu um morador: list = [[morador, bicho]] vindo do navegador que move os bichos. Nada disso vale sem conferir */
    function ambush(m, list, t) {
        const V = o.V(); if (!V) return; for (const q of list) {
            if (!Array.isArray(q) || typeof q[0] !== 'string' || !own(V.S.npc, q[0])) continue; const id = q[0], k = String(q[1]), n = V.S.npc[id], a = n.act; if (F[id] || !a || a.m !== m || n.luta || t < (free[id] || 0) || ['dorme', 'dentro', 'cura', 'caido', 'esconde', 'briga', 'reza', 'pasto', 'luta', 'acode'].includes(a.k)) continue;
            const p = at(m, k), sp = o.species(m, k), sm = mob(m, k); if (!p || !foe(sp) || (sm && (sm.isDead || sm.aggro || sm.hp < sm.maxHp)) || Object.values(F).some((f) => f.m === m && f.id === k) || (o.livre && !o.livre(m, k))) continue;
            const w = V.place(n), move = a.k === 'anda' || a.k === 'corre' || a.k === 'manca' || a.k === 'viaja'; if (far(p, w) > (move ? 1100 : 420) || !wake(m, k)) continue; const d = V.S.day; if (n.emb && n.emb[0] === d && n.emb[1] >= 5) continue; n.emb = n.emb && n.emb[0] === d ? [d, n.emb[1] + 1] : [d, 1];   // no máximo 5 sustos por dia
            begin(id, m, k, sp, 1, { x: p.x + (w.x < p.x ? -70 : 70), y: p.y }, t); if (!brave(n, sp, V.J && V.J[id])) { F[id].st = 2; F[id].fim = t + 5500; say(m, [id, k, 0, 0, 'Socorro!']); }
        }
    }
    /* o que vai para a tela: quem luta com quem e os golpes que a pessoa ainda não viu */
    function view(map, since, out, raid, cod) {
        const w = cod || ((i) => i);
        for (const id of Object.keys(F)) if (F[id].m === map) (out.al || (out.al = {}))[w(id)] = [F[id].id, F[id].st, Math.round(S().npc[id].hp)];
        const V = o.V(); while (V.ev.length) { const e = V.ev.shift(); if (V.S.raid) ev.push({ s: bump(), m: V.S.raid.m, r: 1, e: [e[0], String(raid(e[1])), e[2] > 0 ? Math.max(1, Math.round(e[2] * (o.def(V.S.raid.sp) || { hp: 100 }).hp)) : e[2], e[3]] }); }
        if (since >= 0) { const L = ev.filter((q) => q.m === map && q.s > since).slice(-8); if (L.length) out.g = (out.g || []).concat(L.map((q) => [w(q.e[0]), ...q.e.slice(1)])); }
    }
    return { tick, ambush, view, tem: (m, id) => Object.values(F).some((f) => f.m === m && String(f.id) === String(id)), reset: () => { F = {}; free = {}; heal = []; ev = []; }, _: { F: () => F, begin, end, step } };
};
