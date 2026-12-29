'use strict';
/* Vila viva: roda a economia acelerada e mostra os números. node tools/sim_vivo.js [dias do jogo] [semente] [cenário] [mundo.json] [catálogo.json]
   Cenários: vazio (ninguém joga) · gente (12 jogadores comuns) · guilda (20 contas tentando quebrar os preços) · cacada (jogadores esvaziam a floresta) */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), D = require(R + '/vivodata.js'), SIM = require(R + '/vivosim.js'), createWorld = require(R + '/vivoworld.js');
const W0 = process.env.VIVO_WORLD || '/tmp/w0.json', C0 = process.env.VIVO_CAT || '/tmp/cat0.json';
function load() { const w = JSON.parse(fs.readFileSync(W0)), c = JSON.parse(fs.readFileSync(C0)); return createWorld({ world: () => w, ver: () => 1, items: () => c.itemDB }); }
function run(o) {
    const world = o.world || load(), t0 = Math.ceil(1.79e12 / D.DAY) * D.DAY, S = SIM.create(world, o.seed || 7, t0), V = SIM.make(world, S), F = [...Object.keys(D.DISH)]; if (o.rule) Object.assign(S.rule, o.rule);
    const ser = [], act = {}; let ev = 0, zero = 0, max = { idx: 0 }, min = { idx: 9 }, ped = 0, prof = 0, broke = 0; const acc = {};
    let r = (o.seed || 7) * 7919; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, STEP = D.DAY / 12;
    for (let k = 0; k < o.days * 12; k++) {
        const now = t0 + (k + 1) * STEP; ev += V.advance(now); if (o.player) o.player(V, now, k, rnd, acc);
        for (const n of Object.values(S.npc)) act[n.act.k] = (act[n.act.k] || 0) + 1;
        if (k % 12 === 11) {
            const d = (k + 1) / 12, bad = V.audit(); if (Object.keys(bad).length) { broke++; if (broke < 3) console.log('CONTA NÃO FECHA no dia', d, bad); }
            const meals = V.fome(); if (meals < 1) zero++; for (const i of Object.keys(S.idx)) { max.idx = Math.max(max.idx, S.idx[i]); min.idx = Math.min(min.idx, S.idx[i]); }
            ser.push({ d, coins: V.totals().Coins, tes: S.tes, meals, pratos: F.reduce((a, i) => a + S.prato[i], 0), vit: S.shop.forja.vit.length, enc: S.enc.length, fome: Math.min(...Object.values(S.npc).map((n) => n.fome)), carne: avg(['Raw Venison', 'Raw Pork', 'Raw Rabbit', 'Raw Meat'].map((i) => S.idx[i])), aco: avg(['Iron Sword', 'Iron Shield', 'Longbow'].map((i) => S.idx[i])), eco: full(S), sk: S.npc.ferreiro.sk, ferro: S.shop.forja.raw['Iron Ore'] || 0 });
        }
    }
    return { S, V, ser, act, ev, zero, broke, max: max.idx, min: min.idx, acc };
}
const avg = (l) => l.reduce((a, b) => a + b, 0) / l.length, full = (S) => { let a = 0, K = 0; for (const r of ['floresta', 'trilha_elfica']) for (const s of Object.keys(S.eco[r])) { a += S.eco[r][s]; K += D.ECO[r].sp[s][0]; } return a / K; };
/* ---------- jogadores de mentira ---------- cada passo = 100 s reais */
const RAWS = Object.keys(D.RAW), FOODS = Object.keys(D.DISH);
const W = (g, mem) => ({ g, mem: mem || [], novo: 0 });
function comum(V, now, k, rnd, acc) {   // 12 pessoas que jogam umas 3 h por dia: almoçam na taverna, compram uma peça de vez em quando, caçam e fazem encomenda
    acc.gasto = acc.gasto || 0; acc.ganho = acc.ganho || 0; const S = V.S;
    for (let i = 0; i < 12; i++) { const on = ((k * 100 / 3600 + i * 2) % 24) < 3; if (!on) continue; const u = 'jog' + i, w = W('', []);
        if (rnd() < 0.1) { const f = FOODS[Math.floor(rnd() * FOODS.length)], q = V.quote('prato', f, 2, u, w, now); if (q.ok) { V.buy('prato', f, q, u, w, now); acc.gasto += q.cost; } }
        if (rnd() < 0.02 && S.shop.forja.vit.length) { const v = S.shop.forja.vit[Math.floor(rnd() * S.shop.forja.vit.length)], q = V.quote('peca', v.id, 1, u, w, now); if (q.ok) { V.buy('peca', v.id, q, u, w, now); acc.gasto += q.cost; } }
        if (rnd() < 0.25) V.killed('floresta', ['deer_base', 'boar_base', 'rabbit_base', 'wolf_base'][Math.floor(rnd() * 4)]);
        if (rnd() < 0.06 && S.enc.length) { const e = S.enc[Math.floor(rnd() * S.enc.length)], q = V.orderQuote(e.id, 3, u, w, now); if (q.ok) { V.deliver(q, u, w, now); acc.ganho += q.pay; } } }
}
/* guildas: 20 contas por guilda, o dia inteiro, revezando sem dormir. Compram TUDO que o limite deixa (para encarecer) e entregam TODA encomenda (para lucrar) */
function guildas(n, tam, fase) {
    const G = Array.from({ length: n }, (_, g) => Array.from({ length: tam }, (_, i) => 'g' + g + 'm' + i));
    return (V, now, k, rnd, acc) => { const S = V.S; acc.gasto = acc.gasto || 0; acc.ganho = acc.ganho || 0; acc.pecas = acc.pecas || 0; acc.pratos = acc.pratos || 0; const hora = k * 100 / 3600; if (fase && !fase(hora)) return;
        G.forEach((M, g) => { const w = n && tam > 1 ? W('G' + g, M) : W('', []); for (const u of M) {
            for (const v of S.shop.forja.vit.slice()) { const q = V.quote('peca', v.id, 1, u, w, now); if (q.ok) { V.buy('peca', v.id, q, u, w, now); acc.gasto += q.cost; acc.pecas++; } else if (q.lim) break; }
            for (const f of FOODS) { let q = V.quote('prato', f, 100, u, w, now); if (q.max) q = V.quote('prato', f, q.max, u, w, now); if (q.ok) { V.buy('prato', f, q, u, w, now); acc.gasto += q.cost; acc.pratos += q.qty; } else if (q.lim) break; }
            for (const e of S.enc.slice()) { let q = V.orderQuote(e.id, 10000, u, w, now); if (q.max) q = V.orderQuote(e.id, q.max, u, w, now); if (q.ok) { V.deliver(q, u, w, now); acc.ganho += q.pay; } } } }); };
}
function cacada(porHora) { return (V, now, k, rnd) => { let q = porHora * 100 / 3600; while (q > 0) { if (rnd() < q) V.killed('floresta', ['deer_base', 'boar_base', 'rabbit_base', 'wolf_base'][Math.floor(rnd() * 4)]); q--; } }; }
module.exports = { run, load, avg, comum, guildas, cacada };
if (require.main === module) {
    const days = +process.argv[2] || 216, seed = +process.argv[3] || 7, t = process.hrtime.bigint(), q = run({ days, seed }), ms = Number(process.hrtime.bigint() - t) / 1e6, S = q.S;
    console.log(days + ' dias do jogo (' + (days / 72).toFixed(1) + ' dias reais), ' + q.ev + ' eventos em ' + ms.toFixed(0) + ' ms; conta aberta em ' + q.broke + ' dias; sem comida em ' + q.zero + ' dias; preços de ' + q.min.toFixed(2) + ' a ' + q.max.toFixed(2));
    const st = Math.max(1, Math.floor(days / 24)); console.log('dia  moedas cofre refeic pratos vitrine encom fomeMin carne aço bichos prática ferro'); q.ser.filter((x) => x.d % st === 0).forEach((x) => console.log([x.d, x.coins, x.tes, x.meals.toFixed(0), x.pratos, x.vit, x.enc, x.fome, x.carne.toFixed(2), x.aco.toFixed(2), (x.eco * 100).toFixed(0) + '%', x.sk.toFixed(1), x.ferro].join('\t')));
    const T = Object.values(q.act).reduce((a, b) => a + b, 0); console.log('o que fazem:', Object.entries(q.act).sort((a, b) => b[1] - a[1]).map((x) => x[0] + ' ' + (x[1] / T * 100).toFixed(0) + '%').join(', '));
    console.log('moradores:', Object.entries(S.npc).map(([k, n]) => k + ' ' + n.c + 'm hp' + n.hp + ' sk' + n.sk.toFixed(0) + ' tool' + n.tool + ' bag' + Object.values(n.bag).reduce((a, b) => a + b, 0)).join(' | ')); console.log('estoque:', JSON.stringify(S.shop.forja.raw), JSON.stringify(S.shop.taverna.raw), JSON.stringify(S.prato), S.shop.forja.vit.map((v) => v.i + '+' + v.up).join(','), 'lojas', S.shop.forja.c, S.shop.taverna.c);
    console.log('entradas:', JSON.stringify(S.flow.in.Coins), 'saídas:', JSON.stringify(S.flow.out.Coins)); console.log('últimos avisos:\n' + S.log.slice(-14).map((l) => ' ' + l.x).join('\n')); console.log('tamanho do estado:', JSON.stringify(S).length, 'bytes');
}
