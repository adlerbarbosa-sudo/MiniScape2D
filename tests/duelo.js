'use strict';
/* Lutas de NPC (public/duelo.js): posição e gesto, sem navegador. Uso: node tests/duelo.js   (a tela é conferida em tests/lutas.js, que precisa do playwright) */
let T = 1000, failed = 0, sd = 7; Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; }; global.window = global; global.performance = { now: () => T }; global.player = { x: -999, y: -999 };
require('../public/duelo.js'); const BAL = require('../public/balance.js'), D = global.Duelo;
/* um ringue: monstros e NPCs andando a 60 quadros, como no jogo */
function ringue(foes, gente, seg, vira) {
    const st = { anda: 0, bicho: 0, min: 9, chega: 0, junto: 0 }; for (const u of gente) { u.vai = (x, y, v) => { const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy), s = Math.min(d, v / 60); if (d > 0.01) { u.x += dx / d * s; u.y += dy / d * s; u.mv = (u.mv || 0) + s; } }; }
    for (let f = 0; f < seg * 60; f++) {
        T += 1000 / 60; for (const u of gente) { const e = foes[u.alvo || 0]; u.pronto = D.anda(u, e, { longe: u.longe || 0, recua: u.recua, vai: u.vai }); if (u.pronto && T > (u.nx || 0)) { u.nx = T + 1900; u.sh = T; } }
        for (const o of foes) { const u = gente[o.alvo || 0], m = D.mira(o, u.x, u.y, u.id); o.perto = m.perto; if (m.go) { const cx = o.x + o.w / 2, cy = o.y + o.h / 2, dx = m.sx - cx, dy = m.sy - cy, d = Math.hypot(dx, dy) || 1, s = Math.min(o.v || 1.2, d); o.x += dx / d * s; o.y += dy / d * s; if (f > 300) st.bicho += s; } }
        if (vira) vira(f, foes, gente); if (f === 300) for (const u of gente) u.mv = 0;
        if (f > 300) { for (const u of gente) if (!u.longe) { const e = foes[u.alvo || 0]; st.min = Math.min(st.min, D.vao(e.x + e.w / 2, e.y + e.h, u.x, u.y) / (e.w * 0.36)); } for (let i = 0; i < foes.length; i++) for (let k = i + 1; k < foes.length; k++) { const a = foes[i], b = foes[k], d = Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, (a.y + a.h - b.y - b.h) / 0.62); if (d < (a.w + b.w) * 0.3) st.junto++; } }
    }
    st.pe = Math.max(...gente.map((u) => u.mv || 0)); return st;
}
const bicho = (w, h, x, y, k) => Object.assign({ id: 'b' + Math.random(), w, h, x: (x || 0) - w / 2, y: (y || 0) - h }, k), npc = (id, x, y, k) => Object.assign({ id, x, y }, k);
console.log('um contra um, de goblin a dragão');
for (const [n, w, h] of [['goblin', 30, 34], ['lobo', 44, 30], ['troll', 58, 70], ['gigante', 98, 112], ['dragão', 150, 120]]) for (const [px, py] of [[160, 10], [0, -170], [30, 150]]) { const f = [bicho(w, h)], s = ringue(f, [npc('a', px, py)], 25); ok(s.bicho < 1 && s.pe < 2 && s.min > 1.05 && f[0].perto, n + ': chegam, param e trocam golpes sem empurrar (monstro andou ' + s.bicho.toFixed(1) + ', NPC ' + s.pe.toFixed(1) + ')'); }
{ const s = ringue([bicho(150, 120)], [npc('a', 150, 60), npc('b', 160, 40, { recua: 1 }), npc('c', 40, 180, { longe: 140 }), npc('d', 90, 200, { longe: 120 })], 40); ok(s.bicho < 1 && s.min > 1.05, 'dragão contra quatro: ele não sai do lugar'); ok(s.pe > 30 && s.pe < 700, 'o espadachim recua um passo e volta (' + Math.round(s.pe) + ' em 35 s)'); }
{ const s = ringue([bicho(30, 34, -150, 0), bicho(30, 34, -160, 20), bicho(30, 34, -140, -20), bicho(30, 34, -170, 5)], [npc('a', 0, 0)], 25); ok(s.junto === 0 && s.bicho < 60, 'quatro bandidos cercam em vez de empilhar'); }
{ const G = [npc('g0', -88, 0), npc('g1', 0, 0), npc('g2', 88, 0)], F = [0, 1, 2, 1, 0].map((alvo, i) => bicho(30, 34, -40 + i * 18, -150 - i * 12, { alvo })), s = ringue(F, G.map((u, i) => Object.assign(u, { alvo: i })), 25); ok(s.junto === 0 && s.bicho < 60, 'cinco goblins contra a linha de três guardas: cada um acha o seu lugar (empilhados ' + s.junto + ', andaram ' + Math.round(s.bicho) + ')'); }
{ let n = 0; const u = npc('arq', 60, 10, { longe: 140 }), f = [bicho(44, 30, 0, 0, { v: 1.4 })]; let q = 0; ringue(f, [u], 30, () => { const m = u.du.st === 1; if (!m && q) n++; q = m; }); ok(n >= 3 && n <= 14, 'arqueiro com o lobo em cima: abre distância e para para atirar (' + n + ' vezes em 30 s)'); }
{ const u = npc('a', 90, 0), f = [bicho(58, 70)]; const s = ringue(f, [u], 20, (k, F) => { if (k === 500) F[0].x += 260; }); ok(D.vao(f[0].x + 29, f[0].y + 70, u.x, u.y) < D.toque(f[0]) + 34, 'o monstro mudou de lugar: o NPC vai atrás e planta de novo'); }
{ let mal = 0; for (const [a, b] of [[0, 0], [0, -20], [30, -14], [-40, 4], [3, 9]]) { const f = bicho(150, 120, 0, 0, { hp: 9 }); let p = [a, b], n = 0, z; while ((z = D.empurra(f, p[0], p[1])) && n++ < 200) p = z; if (n > 120 || D.vao(0, 0, p[0], p[1]) < 54) mal++; } ok(!mal, 'quem ficou dentro do corpo do dragão sai para a beirada, e só até ali'); ok(!D.empurra(bicho(150, 120, 0, 0, { hp: 0 }), 0, 0) && !D.empurra(bicho(150, 120, 0, 0, { hp: 9 }), 0, 0, () => false), 'bicho caído não empurra, e ninguém é empurrado para dentro de parede ou água'); }
console.log('gesto e ritmo'); ok(D.gesto(T - 10, T) === 15 && D.gesto(T - 420, T) === 1 && D.gesto(T - 440, T) === 0, 'o golpe do NPC dura ' + D.GOLPE + ' ms (eram 260)');
{ const big = { maxHit: 60, w: 150 }, peq = { maxHit: 10, w: 30 }; ok(BAL.mobCad(big) === 105 && BAL.mobCad(peq) === 70 && BAL.mobCad({ w: 150 }) === 70, 'bicho pesado bate a cada 1,75 s; os outros seguem em 1,17 s'); }
console.log(failed ? '\n' + failed + ' FALHA(S)' : '\nTudo certo nas lutas.'); process.exit(failed ? 1 : 0);
