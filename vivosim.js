'use strict';
/* Dragonmoor — VILA VIVA: as regras (tabelas em vivodata.js; ligação com o jogo em vivosrv.js).
   Não conhece jogador online, mapa salvo nem rede: recebe a hora e responde o que cada morador faz. Por isso roda igual no servidor, no teste e no simulador (tools/sim_vivo.js).
   • Por evento: cada morador tem UMA atividade com começo e fim (act). O servidor só trabalha quando uma acaba; ninguém é movido por quadro.
   • Conta fechada: moeda e mercadoria só nascem ou somem pelos registros de flow (caça, colheita, Reino, compra do jogador...). audit() refaz a soma; sobra ou falta é defeito.
   • Nada aqui usa Math.random: o sorteio (rng) faz parte do estado, então o mesmo começo dá sempre a mesma vila.
   • Luta: com jogador olhando ela é golpe a golpe (vivoluta.js, que chama hold, wound, win, fall e release); sem ninguém, sai no resumo do turno (work). As duas gastam a mesma saúde e a mesma cota de caça.
     Morador nunca morre: cai, alguém acode, vai mancando para a igreja, e perde metade da carga se ninguém ajudar.
   act = { k: atividade, m: mapa, a: [x, y] de onde, b: [x, y] até onde, t0, t1, i: detalhe } ; plan = passos seguintes */
const D0 = require('./vivodata.js'), MENTE = require('./vivomente.js'), DAY = D0.DAY;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), nul = () => Object.create(null);
const int = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? clamp(v, a, b) : d; }, isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const WORKS = new Set(['caca', 'corta', 'minera', 'planta', 'colhe', 'pesca', 'pastoreia', 'junta']), LAZER = new Set(['descansa', 'passeia', 'conversa', 'brinca', 'cuida']), FORA = new Set(['descansa', 'passeia', 'conversa', 'brinca', 'cuida', 'come', 'quadro', 'planta', 'colhe', 'pastoreia', 'junta', 'anda', 'olha']);
const MOVE = new Set(['anda', 'corre', 'manca', 'viaja']), TURNO = 0.3;   // um turno cheio = 0,3 do dia. O turno é feito em pedaços: entre um e outro a pessoa pensa de novo (turno())
const SHOPS = ['forja', 'taverna'], SPEED = 62, HOUR24 = 86400000, LOG = 40;
const frac = (t) => ((t % DAY) / DAY + 0.35) % 1;   // hora do dia, igual a env.js: 0 = meia-noite, 0,5 = meio-dia
const dayNo = (t) => Math.floor(t / DAY + 0.35);
const at = (t, f) => { const d = frac(t); return t + (f > d ? f - d : 1 + f - d) * DAY; };   // próximo instante em que a hora do dia é f
const gearRecipe = (rec) => String(rec || '').split('|').map((p) => p.split(',')).map((p) => [p[0].trim(), parseInt(p[1])]).filter((p) => p[0] && p[1] > 0);

/* cada cidade tem as suas tabelas (vivocidades.js): lib(tabelas) devolve as regras que valem para ela. As de Aldeburgo são as de vivodata.js */
const memo = new Map();
function lib(D) {
if (memo.has(D)) return memo.get(D); const FOODS = Object.keys(D.DISH), RAWS = Object.keys(D.RAW), GEARS = Object.keys(D.GEAR), HUNT = D.HUNT, GATE = D.GATE, SMITH = D.SMITH, COOK = D.COOK;
/* ficha de quem acabou de chegar */
function novo(id) { const c = D.NPCS[id], kit = !c.fixo && !c.fica && own(D.TOOL, c.job) ? D.TOOL[c.job] : ''; return { job: c.job, c: c.job === 'crianca' ? 0 : 60, bag: {}, fome: 80, hp: 100, sk: c.job === 'ferreiro' ? 15 : 5, tool: kit ? D.KIT[kit].usos : 0, kit, act: null, plan: [], s: 1, hu: 5 }; }
/* world: { place(nome, n) -> { m, x, y } | null, legs(a, b) -> [{ m, a: [x, y], b: [x, y] }] , recipe(peça) -> [[material, n]] } */
function create(world, seed, now) {
    const S = { v: 1, t: now, seq: 1, on: 1, pausa: 0, rng: (seed >>> 0) || 1, day: dayNo(now), npc: {}, shop: {}, tes: 900, obra: 0, eco: {}, idx: {}, enc: [], raid: null, rn: 0, log: [], rule: {}, led: {}, fama: {}, flow: { in: {}, out: {} }, campo: [], falta: {}, hist: [] };
    for (const id of Object.keys(D.NPCS)) S.npc[id] = novo(id);
    for (const s of SHOPS) S.shop[s] = { c: D.MONEY.float[s], raw: {}, vit: [], sold: 0 };
    for (const k of RAWS) { S.shop[D.RAW[k].shop].raw[k] = Math.round(D.RAW[k].alvo * 0.7); S.idx[k] = 1; }
    S.prato = {}; for (const k of FOODS) { S.prato[k] = Math.round(D.DISH[k].alvo * 0.7); S.idx[k] = 1; } for (const k of GEARS) S.idx[k] = 1;
    for (const r of Object.keys(D.ECO)) { S.eco[r] = {}; for (const sp of Object.keys(D.ECO[r].sp)) S.eco[r][sp] = Math.round(D.ECO[r].sp[sp][0] * 0.8); }
    for (let i = 0; i < D.FIELDS; i++) { const K = Object.keys(D.CROPS); S.campo.push({ c: K[i % K.length], d: S.day - i }); }
    S.base = totals(S); return S;
}

/* soma de moedas e de cada mercadoria que está na vila agora */
function totals(S) {
    const g = { Coins: S.tes }, add = (k, n) => { if (n) g[k] = (g[k] || 0) + n; };
    for (const n of Object.values(S.npc)) { g.Coins += n.c; for (const k of Object.keys(n.bag)) add(k, n.bag[k]); }
    for (const s of SHOPS) { g.Coins += S.shop[s].c; for (const k of Object.keys(S.shop[s].raw)) add(k, S.shop[s].raw[k]); for (const v of S.shop[s].vit) add(v.i, 1); }
    for (const k of Object.keys(S.prato)) add(k, S.prato[k]); for (const e of S.enc) g.Coins += e.cofre; return g;
}
/* a conta fecha? devolve o que sobra ou falta em relação ao começo + entradas - saídas ({} = certo) */
function audit(S) {
    const g = totals(S), bad = {}, all = new Set([...Object.keys(g), ...Object.keys(S.base), ...Object.keys(S.flow.in), ...Object.keys(S.flow.out)]);
    const sum = (o) => (o ? Object.values(o).reduce((a, b) => a + b, 0) : 0);
    for (const k of all) { const d = (g[k] || 0) - (S.base[k] || 0) - sum(S.flow.in[k]) + sum(S.flow.out[k]); if (Math.abs(d) > 1e-6) bad[k] = d; } return bad;
}

function make(world, S) {
    const flow = (dir, k, n, why) => { if (!(n > 0)) return; const o = S.flow[dir]; (o[k] || (o[k] = {}))[why] = (o[k][why] || 0) + n; }, born = (k, n, why) => flow('in', k, n, why), gone = (k, n, why) => flow('out', k, n, why);
    const rnd = () => { let t = (S.rng = (S.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (l) => l[Math.floor(rnd() * l.length)], rule = (k) => (own(S.rule, k) ? S.rule[k] : D.RULES[k][0]), who = (id) => D.NPCS[id].n;
    const say = (txt, k) => { S.log.push({ t: S.t, x: txt, k: k || '' }); if (S.log.length > LOG) S.log.splice(0, S.log.length - LOG); };
    const put = (o, k, n) => { if (n) o[k] = (o[k] || 0) + n; if (o[k] <= 0) delete o[k]; }, has = (o, k) => (own(o, k) ? o[k] : 0);
    const ids = Object.keys(D.NPCS), J = {}; for (const id of ids) J[id] = D.NPCS[id].j || (D.NPCS[id].j = MENTE.jeito(D.NPCS[id].n, D.NPCS[id].job)); const M = MENTE.make(S, J, rnd), feel = M.feel;
    const rawOf = (k) => S.shop[D.RAW[k].shop].raw;

    /* ---------- preços ---------- */
    const stockOf = (k) => (own(D.RAW, k) ? has(rawOf(k), k) : own(D.DISH, k) ? S.prato[k] : S.shop.forja.vit.filter((v) => v.i === k).length), goalOf = (k) => (own(D.RAW, k) ? D.RAW[k].alvo : own(D.DISH, k) ? D.DISH[k].alvo : D.GEAR[k].max);
    /* carne chega e já vai para a panela: a fartura de uma comida crua conta também o que está pronto dela */
    const dishOf = {}; for (const f of FOODS) dishOf[D.DISH[f].of[0][0]] = f; const ratio = (k) => (own(dishOf, k) ? (stockOf(k) + S.prato[dishOf[k]] * D.DISH[dishOf[k]].of[0][1]) / (goalOf(k) + D.DISH[dishOf[k]].alvo * D.DISH[dishOf[k]].of[0][1]) : stockOf(k) / goalOf(k));
    const baseOf = (k) => (D.RAW[k] || D.DISH[k] || D.GEAR[k]).base, price = (k) => Math.max(1, Math.round(baseOf(k) * S.idx[k]));
    /* para onde o preço quer ir: 1 no alvo, sobe até o máximo com a prateleira vazia, desce até o mínimo com o dobro do alvo. Peça da vitrine nunca fica abaixo de 0,9 da base (não concorre com o que o jogador faz) */
    function want(k) { const r = ratio(k), hi = rule('max'), lo = own(D.GEAR, k) ? Math.max(0.9, rule('min')) : rule('min'); return r < 1 ? 1 + (hi - 1) * (1 - r) : own(D.GEAR, k) ? 1 - (1 - lo) : 1 - (1 - lo) * clamp(r - 1, 0, 1); }
    const walkPrices = () => { const st = rule('passo'); for (const k of Object.keys(S.idx)) S.idx[k] = clamp(S.idx[k] + clamp(want(k) - S.idx[k], -st, st), rule('min'), rule('max')); };
    const fome = () => { let m = 0; for (const k of FOODS) m += S.prato[k]; for (const k of RAWS) if (D.RAW[k].shop === 'taverna') m += has(rawOf(k), k) / (k === 'Wheat' ? 3 : 1); return m; };   // refeições que a vila tem, prontas ou por fazer

    /* ---------- caminho e atividade ---------- */
    const spot = (name, n) => world.place(name, n) || world.place('praca', 0) || { m: D.VILLAGE, x: 600, y: 600 };
    const pos = (n) => (n.act ? { m: n.act.m, x: n.act.b[0], y: n.act.b[1] } : spot('casa', 0));
    function start(id, k, m, a, b, dur, i) { const n = S.npc[id]; n.act = { k, m, a, b, t0: S.t, t1: S.t + Math.max(1000, Math.round(dur)) }; if (i) n.act.i = i; n.s = ++S.seq; }
    const casa = (id) => spot('casa', ids.indexOf(id)), wet = () => !!world.rain && world.rain(S.t) > 0.4;
    /* interrompe o que a pessoa faz para dar outros passos (correr da chuva, esconder, acudir). back: depois ela volta e termina o que fazia */
    function cut(id, steps, back) {
        const n = S.npc[id], a = n.act, p = now_pos(n), rest = !back ? [] : MOVE.has(a.k) ? [{ vai: { m: a.m, x: a.b[0], y: a.b[1] }, k: a.k, v: a.k === 'manca' ? 34 : 0, r: n.pr }] : [{ vai: { m: a.m, x: a.b[0], y: a.b[1] }, r: n.pr }, { k: a.k, ate: a.t1, i: a.i }];
        n.plan = steps.concat(rest, n.plan); n.act = { k: 'passa', m: p.m, a: [p.x, p.y], b: [p.x, p.y], t0: S.t, t1: S.t }; n.s = ++S.seq;
    }
    const stay = (id, k, dur, i) => { const p = pos(S.npc[id]); start(id, k, p.m, [p.x, p.y], [p.x, p.y], dur, i); };
    /* viagem: um passo por mapa. O tempo sai da distância; o navegador estica o passo para chegar junto */
    function travel(id, name, n) { const to = spot(name, n), L = world.legs(pos(S.npc[id]), to); return L.map((l) => ({ go: l })); }
    const near = (p, q) => p.m === q.m && Math.hypot(p.x - q.x, p.y - q.y) < 24;

    /* ---------- o que cada um quer ---------- */
    const comfy = (n) => n.c >= D.MONEY.comfort && n.fome > 15;
    const glut = (k) => ratio(k) >= 1.3, urge = (k) => S.idx[k] * clamp(1.6 - ratio(k), 0.15, 1.6);   // quanto vale trazer mais disto
    const lootOf = (sp) => D.PREY[sp].loot.reduce((a, l) => a + l[1] * (1 + l[2]) / 2 * D.RAW[l[0]].base * urge(l[0]), 0);
    const full = (r, sp) => S.eco[r][sp] / D.ECO[r].sp[sp][0];
    function huntPlan(id) {   // onde e o quê: o que rende mais agora. Região longe perde pontos, bicho raro também; bicho perigoso pesa conforme a coragem, e lugar onde a pessoa já se feriu ou se deu bem conta
        const medo = id ? 1.5 - J[id].coragem / 70 : 0.8; let best = null; for (const r of Object.keys(HUNT)) for (const sp of Object.keys(D.ECO[r].sp)) { const f = full(r, sp); if (f < 0.12) continue; const v = lootOf(sp) * D.PREY[sp].ace * clamp(f * 1.6, 0, 1) * HUNT[r] * (1 - D.PREY[sp].risco * medo) * (id ? clamp(1 + M.sente(id, r + ':' + sp) / 25, 0.15, 1.5) : 1) * (0.9 + rnd() * 0.2); if (!best || v > best.v) best = { v, r, sp }; } return best;
    }
    /* o que cada ofício traz */
    const goods = {}; for (const job of Object.keys(D.FAZ)) goods[job] = job === 'cacador' ? [...new Set(Object.keys(HUNT).flatMap((r) => Object.keys(D.ECO[r].sp)).flatMap((sp) => D.PREY[sp].loot.map((l) => l[0])))].filter((k) => own(D.RAW, k)) : job === 'lavrador' ? Object.keys(D.CROPS) : Object.keys(D.FAZ[job].g);
    const jobOf = (n) => (n.bico ? n.bico.j : n.job), nomeOf = (k) => (D.RAW[k] || D.DISH[k] || D.GEAR[k]).n;
    const load = (n) => Object.values(n.bag).reduce((a, b) => a + b, 0);
    const needed = (job) => goods[job].some((k) => ratio(k) < 0.6), pior = (job) => goods[job].slice().sort((a, b) => ratio(a) - ratio(b))[0];

    /* o ofício que mais faz falta na vila agora e ainda não tem gente bastante ajudando ('' = nenhum) */
    function falta(not) { let b = '', bv = 0; for (const job of D.SWAP) { if (job === not || !own(D.FAZ, job) || !goods[job].length) continue; const g = goods[job], v = g.reduce((a, k) => a + Math.min(4, S.falta[k] || 0) + (ratio(k) < 0.35 ? 1 : 0), 0) / Math.sqrt(g.length), h = ids.filter((i) => S.npc[i].bico && S.npc[i].bico.j === job).length; if (v - h * 2 > bv && v >= 1.5) { bv = v - h * 2; b = job; } } return b; }
    const shops = (id, P) => { const job = jobOf(S.npc[id]), sp = [...new Set(goods[job].map((k) => D.RAW[k].shop))]; if (job === 'lavrador' || job === 'pastor') for (const s of SHOPS) if (!sp.includes(s)) sp.push(s); for (const s of sp) P.push({ to: s }, { k: 'dentro', at: s + '_in', dur: 0.025, i: 'vende' }); };
    const dormir = (id, P) => P.push({ to: 'casa', n: ids.indexOf(id) }, { k: 'dorme', until: 0.245 + rnd() * 0.03, r: 'já é noite' });
    /* a noite: janta e depois faz o que o humor e o jeito pedem. Quem tem amigo senta na mesa dele */
    function eve(id, P) {
        const n = S.npc[id], j = J[id], home = ids.indexOf(id), am = M.melhor(id), mesa = am && rnd() < 0.7 ? ids.indexOf(am) : home; P.push({ to: 'mesa', n: mesa }, { k: 'come', dur: 0.05, r: 'terminou o dia' });
        const mal = (n.hu || 0) < -30, x = rnd() * 100; if (mal && x < 30 + j.calma * 0.4) P.push({ to: 'igreja', n: home }, { k: 'reza', until: 0.785 }); else if (mal && j.simpatia < 45) { /* fica na dele: vai para casa cedo */ } else if (x < 12 + j.generosidade * 0.2) P.push({ to: 'igreja', n: home }, { k: 'reza', until: 0.785 }); else if (x < 30 + j.simpatia * 0.7) P.push({ k: 'conversa', until: 0.77 + j.simpatia / 1100 + rnd() * 0.03, i: Math.floor(rnd() * 4) }); else P.push({ to: 'praca', n: home }, { k: 'passeia', until: 0.76 + rnd() * 0.05 });
        dormir(id, P);
    }
    /* o dia do morador, decidido de manhã. Quem trabalha recebe um turno, e o turno repensa a cada pedaço */
    function morning(id) {
        const n = S.npc[id], c = D.NPCS[id], j = J[id], P = [], home = ids.indexOf(id), f = frac(S.t), today = dayNo(S.t); if (n.day !== today) { n.day = today; delete n.hj; delete n.dq; delete n.parou; delete n.fim; if (n.bico && n.bico.ate <= today) { say(who(id) + ' voltou ao seu ofício: ' + D.JOBS[n.job].toLowerCase() + '.', 'gente'); delete n.bico; } }
        if (n.vg && world.carga) { if (n.hp < 40) { n.hp = Math.min(100, n.hp + 35); n.pr = 'se recupera na beira da estrada'; return [{ k: 'descansa', dur: 0.05 }]; } const q = world.carga.plano(id); if (q.length) return q; }
        if (c.fica) return servico(id); if (n.job === 'guarda') return watch(id); if (n.job === 'mercenario' && f >= 0.225 && f <= 0.62 && n.hp >= 50) return espada(id);
        if (f < 0.225) { dormir(id, P); return P; } if (f > 0.62) { eve(id, P); return P; }
        const job = jobOf(n), prod = own(D.FAZ, job);
        if (n.fez === today) { if (prod && load(n)) shops(id, P); P.push({ to: 'praca', n: home }, { k: 'descansa', until: 0.6 }); eve(id, P); return P; }   // o turno de hoje acabou cedo (fuga ou ferimento)
        if (n.hp < 50) { n.pr = 'ainda se cura dos ferimentos'; P.push({ to: 'igreja' }, { k: 'cura', dur: 0.2 }, { to: 'praca', n: home }, { k: 'descansa', until: 0.62 }); eve(id, P); return P; }
        if (n.fome < 35) P.push({ to: 'mesa', n: home }, { k: 'come', dur: 0.04 });
        if (job === 'aprendiz') { n.pr = 'aprende o ofício na forja'; P.push({ to: 'forja' }, { k: 'dentro', at: 'forja_in', dur: 0.1, i: 'ajuda' }, { to: 'quadro' }, { k: 'quadro', dur: 0.03 }, { to: 'taverna' }, { k: 'dentro', at: 'taverna_in', dur: 0.03, i: 'busca' }, { to: 'forja' }, { k: 'dentro', at: 'forja_in', until: 0.62, i: 'ajuda' }); eve(id, P); return P; }
        if (!prod) return P.concat(livre(id));
        /* satisfeito: tem moeda, comida e a vila não precisa. Quem é persistente trabalha assim mesmo mais vezes */
        const cheio = !needed(job) && load(n) > D.YIELD[job] * 2, farto = !needed(job) && goods[job].every(glut);   // cheio: ninguém comprou o que já trouxe
        if (farto && !n.bico && D.SWAP.includes(n.job) && !cheio) { const b = falta(n.job); if (b && rnd() < 0.35 + j.generosidade / 160) { n.bico = { j: b, ate: today + 3 }; n.pr = 'falta ' + nomeOf(pior(b)).toLowerCase() + ' na vila'; say(who(id) + ' largou o ofício por uns dias para ajudar: falta ' + nomeOf(pior(b)).toLowerCase() + '.', 'gente'); feel(id, 6, 'está ajudando a vila'); return morning(id); } }
        const colegas = ids.filter((i) => !D.NPCS[i].fica && jobOf(S.npc[i]) === job), vaga = colegas.length < 2 || colegas.filter((i) => S.npc[i].fo === today).length < Math.ceil(colegas.length / 3);   // folga em rodízio: no máximo um terço do ofício por dia, para a roça e a mina nunca ficarem vazias
        if (vaga && (cheio || (comfy(n) && !needed(job) && (farto || rnd() < 0.78 - j.esforco / 180)))) { n.pr = cheio ? 'ninguém comprou o que trouxe' : 'tem o bastante e a vila também'; feel(id, cheio ? -8 : 6, cheio ? 'a carga não vendeu' : 'tirou o dia para descansar'); n.fo = today; if (load(n)) shops(id, P); return P.concat(livre(id)); }
        P.push({ turno: 1, until: 0.565 + j.esforco / 1400 + (needed(job) ? 0.05 : 0) }, { fecha: 1 }); eve(id, P); return P;
    }
    /* o próximo pedaço do turno. Volta os passos dele, ou null quando o trabalho de hoje acabou. É aqui que a pessoa muda de ideia no meio do dia */
    function turno(id, s) {
        const n = S.npc[id], j = J[id], job = jobOf(n), F = D.FAZ[job], f = frac(S.t), home = ids.indexOf(id), today = dayNo(S.t); if (!F || n.day !== today || f >= s.until - 0.015 || f < 0.2) return null;
        if (n.hp < 45) { n.pr = 'se feriu e precisa de cuidado'; n.fez = today; return null; }
        if (n.fome < 26 && fome() > 2 && n.parou !== 1) { n.parou = 1; n.pr = 'parou para comer'; return [{ to: 'mesa', n: home }, { k: 'come', dur: 0.03 }]; }
        if (load(n) > D.YIELD[job] * 2.1) { n.pr = 'não cabe mais nada na bolsa'; return null; }
        if (!n.bico && n.kit && !(n.tool > 0) && n.semf !== today) { n.semf = today; if (n.c >= D.KIT[D.TOOL[n.job]].preco) { n.pr = 'a ferramenta quebrou'; return [{ to: 'forja' }, { k: 'dentro', at: 'forja_in', dur: 0.03, i: 'ferramenta' }]; } }
        if (!needed(job) && goods[job].every((k) => ratio(k) > 1.9)) { n.pr = 'já tem ' + nomeOf(goods[job][0]).toLowerCase() + ' de sobra na vila'; return null; }
        if (!n.fim && (j.esforco < 34 || (n.hu || 0) < -45) && f > 0.4 && rnd() < 0.5) { n.fim = 1; n.pr = (n.hu || 0) < -45 ? 'está sem ânimo hoje' : 'parou um pouco para descansar'; return [{ k: 'descansa', dur: 0.025 }]; }
        const dur = Math.min(0.085 + rnd() * 0.04, s.until - f), k = n.hj ? Object.keys(n.hj).length : 0, go = (at, act, i, q) => [{ to: at, n: home * 3 + today + (q === undefined ? Math.floor(f * 12) : q) }, { k: act, dur, i }];
        if (job === 'cacador') {
            if ((n.dq || 0) >= D.YIELD.cacador * 1.15) return null; const h = huntPlan(id); if (!h) { n.pr = 'não há mais caça por perto'; feel(id, -10, 'não há caça na região'); return null; }
            const longe = HUNT[h.r] < 1; if (n.presa && n.presa !== h.sp && rnd() < 0.35) say(who(id) + ' trocou ' + D.PREY[n.presa].n + ' por ' + D.PREY[h.sp].n + '.', 'caca'); if (n.reg && h.r !== n.reg && rnd() < 0.5) say(who(id) + (longe ? ' foi caçar mais longe, em ' + D.ECO[h.r].n + ': perto da vila a caça anda fraca.' : ' voltou a caçar perto da vila.'), 'caca'); n.presa = h.sp; n.reg = h.r;
            n.pr = 'foi atrás de ' + D.PREY[h.sp].n + ': falta ' + nomeOf(D.PREY[h.sp].loot[0][0]).toLowerCase(); if (ratio(D.PREY[h.sp].loot[0][0]) > 0.9) n.pr = 'foi atrás de ' + D.PREY[h.sp].n + ', o que mais rende hoje'; return go('mata:' + h.r + ':' + h.sp, 'caca', { r: h.r, sp: h.sp });
        }
        if (job === 'lavrador') { const pronto = S.campo.some((c) => today - c.d >= D.CROPS[c.c].dias); if (f > 0.44 && n.past !== today && D.ECO.pasto) { n.past = today; return [{ to: 'celeiro' }, { k: 'pasto', dur: 0.04 }]; } n.pr = pronto ? 'a lavoura está no ponto' : 'cuida da lavoura'; return go('lavoura', pronto && f > 0.4 ? 'colhe' : 'planta', undefined, home + Math.floor(f * 12)); }
        const w = pior(job); n.pr = n.bico ? 'falta ' + nomeOf(w).toLowerCase() + ' na vila' : ratio(w) < 0.6 ? 'a vila está sem ' + nomeOf(w).toLowerCase() : 'é o seu ofício'; return go(F.at, F.k);
    }
    /* fim do turno: vende, e a pessoa julga o próprio dia */
    function fecha(id) {
        const n = S.npc[id], job = jobOf(n), H = n.hj || {}, P = []; let v = 0, q = 0, big = ''; for (const k of Object.keys(H)) { v += H[k] * baseOf(k); q += H[k]; if (!big || H[k] * baseOf(k) > H[big] * baseOf(big)) big = k; }
        if (!n.hj) return P; const meta = D.META[job] || 60, r = v / meta; ficha(n, [job, q, Math.max(1, Math.round(meta / Math.max(1, big ? baseOf(big) : baseOf((goods[job] || [])[0] || RAWS[0])))), big, job === 'cacador' ? n.presa || '' : '']); if (!q) { n.dz = ['ruim', 'voltou de mãos vazias']; feel(id, -16, 'voltou de mãos vazias', 'raiva'); } else { n.dz = [r > 0.85 ? 'bom' : r < 0.4 ? 'ruim' : 'normal', 'trouxe ' + q + (q > 1 ? ' cargas, quase tudo ' : ' carga de ') + nomeOf(big).toLowerCase()]; if (r > 0.85) feel(id, 9, 'o trabalho rendeu'); else if (r < 0.4) feel(id, -9, 'o trabalho rendeu pouco', 'cansa'); }
        if (job === 'cacador' && n.reg && n.presa) { if (r > 0.9) M.lembra(id, 'bom', 'boa caça em ' + D.ECO[n.reg].n, n.reg + ':' + n.presa, 6); else if (!q) M.lembra(id, 'vazio', 'nada em ' + D.ECO[n.reg].n, n.reg + ':' + n.presa, -8); }
        if (load(n)) shops(id, P); return P;
    }
    /* o resumo do dia, para quem conta a história dele: [dia, ofício, trouxe, esperado, item, bicho, quem feriu] */
    function ficha(n, l) { const d = dayNo(S.t), f = n.h0 && n.h0[0] === d ? n.h0 : null; if (!f && n.h0) n.h1 = n.h0; n.h0 = [d, ...l, (f && f[6]) || '']; }
    /* quem não tem turno hoje: ajuda onde falta gente ou vive a cidade. Cada passo tem um motivo */
    function livre(id) {
        const n = S.npc[id], j = J[id], home = ids.indexOf(id), P = [], cr = n.job === 'crianca';
        if (n.job === 'povo' && !n.bico) { const b = falta(''); if (b && rnd() < 0.3 + j.esforco / 200 + j.generosidade / 300) { n.bico = { j: b, ate: dayNo(S.t) + 2 }; n.pr = 'falta ' + nomeOf(pior(b)).toLowerCase() + ' na cidade'; say(who(id) + ' foi ajudar: falta ' + nomeOf(pior(b)).toLowerCase() + '.', 'gente'); P.push({ turno: 1, until: 0.55 }, { fecha: 1 }); eve(id, P); return P; } }
        const am = M.melhor(id), O = [[cr ? 0 : 12 + j.esforco / 4, () => [{ to: 'casa', n: home }, { k: 'cuida', dur: 0.045, r: 'cuida da casa' }]], [cr ? 4 : 14, () => { const s = rnd() < 0.5 ? 'forja' : 'taverna'; return [{ to: s }, { k: 'dentro', at: s + '_in', dur: 0.02, i: 'compra', r: 'foi às compras' }]; }], [6 + (100 - j.esforco) / 8, () => [{ to: 'praca', n: home + Math.floor(rnd() * 5) }, { k: 'descansa', dur: 0.04, r: 'descansa na praça' }]], [6 + j.simpatia / 4, () => [{ to: 'praca', n: am ? ids.indexOf(am) : home + 1 }, { k: 'conversa', dur: 0.045, i: 0, r: am ? 'foi conversar com ' + who(am) : 'puxa conversa na praça' }]], [am ? j.simpatia / 5 : 0, () => [{ to: 'casa', n: ids.indexOf(am) }, { k: 'conversa', dur: 0.035, i: 1, r: 'foi visitar ' + who(am) }]], [cr ? 1 : 3 + j.calma / 12, () => [{ to: 'igreja', n: home }, { k: 'reza', dur: 0.03, r: 'foi à igreja' }]], [8, () => [{ to: 'quadro', n: home }, { k: 'olha', dur: 0.012, r: 'lê o quadro de avisos' }]], [cr ? 60 : 0, () => [{ to: 'praca', n: home + Math.floor(rnd() * 7) }, { k: 'brinca', dur: 0.05, r: 'brinca com quem aparece' }]], [n.job === 'povo' || cr ? 0 : 10, () => [{ to: rnd() < 0.5 ? 'lavoura' : 'portao', n: home }, { k: 'passeia', dur: 0.03, r: 'deu uma volta' }]]];
        let f = frac(S.t), last = -1; while (f < 0.6 && P.length < 16) { const T = O.reduce((a, o, i) => a + (i === last ? 0 : o[0]), 0); let x = rnd() * T, i = 0; for (; i < O.length - 1; i++) { if (i === last) continue; x -= O[i][0]; if (x < 0) break; } if (i === last) i = 0; last = i; P.push(...O[i][1]()); f += 0.07; }
        eve(id, P); return P;
    }
    /* quem tem loja, missão ou aviso para dar: passa o dia no seu posto, e nunca entra em casa nem sai da cidade. Dá para achar a qualquer hora */
    function servico(id) {
        const n = S.npc[id], j = J[id], P = [], f = frac(S.t), i = ids.indexOf(id), post = 'p:' + id, w = D.POSTO[n.job] || 'atende', L = ids.filter((q) => D.NPCS[q].fica), al = 0.4 + 0.17 * (L.indexOf(id) / Math.max(1, L.length)); if (n.hp < 50) { P.push({ to: 'igreja' }, { k: 'descansa', dur: 0.12, r: 'se cura na porta da igreja' }); return P; }
        if (f < 0.225 || f > 0.8) { n.pr = 'ficou de plantão'; P.push({ to: post }, { k: 'vela', until: 0.24 + rnd() * 0.03 }); return P; }
        if (D.NPCS[id].da) { n.pr = D.POR[n.job] || 'atende quem chega'; P.push({ to: post }); if (f < 0.46) P.push({ k: w, until: 0.47 + rnd() * 0.04 }); if (f < 0.55) P.push({ k: 'come', dur: 0.03, r: 'almoça no posto' }); P.push({ k: w, until: 0.78 }, { k: 'vela', until: 0.245 }); return P; }   // tem missão: não sai do lugar
        n.pr = D.POR[n.job] || 'atende quem chega'; if (f < al - 0.01) P.push({ to: post }, { k: w, until: al }); if (f < al + 0.04) P.push({ to: 'mesa', n: i }, { k: 'come', dur: 0.035, r: 'foi almoçar' }); const ev = 0.62 + (al - 0.4) * 0.65; if (f < ev) P.push({ to: post }, { k: w, until: ev });
        if (rnd() * 100 < 30 + j.simpatia * 0.6) P.push({ to: 'mesa', n: i }, { k: 'come', dur: 0.03 }, { k: 'conversa', until: 0.76 + rnd() * 0.03, i: 2, r: 'conversa depois do expediente' }); else P.push({ to: 'praca', n: i }, { k: 'passeia', until: 0.74 + rnd() * 0.03, r: 'estica as pernas' }); P.push({ to: post }, { k: 'vela', until: 0.245 }); return P;
    }
    /* quem está junto se conhece melhor, ou se estranha */
    function social(id, a) {
        const n = S.npc[id], p = pos(n), L = ids.filter((i) => { const q = S.npc[i].act; return i !== id && q && q.m === p.m && (LAZER.has(q.k) || q.k === 'come') && Math.hypot(q.b[0] - p.x, q.b[1] - p.y) < 150; }); if (!L.length) { if (a.k === 'conversa' && J[id].simpatia > 60) feel(id, -3, 'não achou com quem conversar'); return; }
        const o = pick(L), x = J[id], y = J[o], v = M.laco(id, o); if (rnd() * 100 < (100 - x.calma) * 0.07 + ((n.hu || 0) < -35 ? 7 : 0) - (v > 30 ? 4 : 0)) { M.rel(id, o, -14); M.rel(o, id, -14); feel(id, -7, 'discutiu com ' + who(o), 'raiva'); feel(o, -7, 'discutiu com ' + who(id), 'raiva'); if (v > -20) say(who(id) + ' e ' + who(o) + ' discutiram.', 'gente'); return; }
        const g = 1 + Math.round((x.simpatia + y.simpatia) / 45), was = v; M.rel(o, id, g); if (M.rel(id, o, g) >= 45 && was < 45) say(who(id) + ' e ' + who(o) + ' agora são inseparáveis.', 'gente'); feel(id, 3, 'boa conversa com ' + who(o)); feel(o, 2, 'boa conversa com ' + who(id));
        /* quem tem de sobra e é generoso ajuda quem passa aperto */
        const q = S.npc[o]; if (x.generosidade > 58 && n.c > 90 && q.c < 8 && q.fome < 45) { n.c -= 12; q.c += 12; M.rel(o, id, 18); feel(o, 12, who(id) + ' ajudou na hora do aperto'); feel(id, 5, 'ajudou ' + who(o)); say(who(id) + ' deu umas moedas para ' + who(o) + ' comer.', 'gente'); }
    }
    /* guarda: ronda e portão, e duas saídas, comer e dormir. Só sai quem acha metade da guarda no posto: portão nunca fica todo vazio */
    const SAIU = new Set(['come', 'dorme', 'cura', 'dentro']);
    function watch(id) {
        const n = S.npc[id], P = [], i = ids.indexOf(id), post = D.NPCS[id].posto, G = ids.filter((q) => q !== id && S.npc[q].job === 'guarda' && !D.NPCS[q].fica); n.day = dayNo(S.t); n.pr = 'vigia o portão ' + (D.GATE[post] || '');
        if (n.hp < 60) { P.push({ to: 'igreja' }, { k: 'cura', dur: 0.3 }); return P; }
        const fora = G.filter((q) => { const a = S.npc[q].act, p = S.npc[q].plan[0]; return !a || SAIU.has(a.k) || (a.k === 'anda' && p && SAIU.has(p.k)); }).length, vaga = fora < Math.max(1, Math.floor((G.length + 1) / 2)), sono = !(S.t - (n.sn || 0) < 0.55 * DAY), fome = n.fome < 60;
        if (vaga && (!(n.tool > 0) || (n.kit === 'lanca' && skS() >= D.KIT.espada.sk && S.tes > 700 && rnd() < 0.3))) P.push({ to: 'forja' }, { k: 'dentro', at: 'forja_in', dur: 0.02, i: 'arma' });
        if ((vaga && fome) || n.fome < 22) P.push({ to: 'mesa', n: i }, { k: 'come', dur: 0.03 }); else if (vaga && sono) { n.sn = S.t + 0.2 * DAY; P.push({ to: 'casa', n: i }, { k: 'dorme', dur: 0.2 }); }
        P.push({ to: post }, { k: 'guarda', dur: 0.07 + rnd() * 0.05 }, { to: post, n: 1 + (i % 2) }, { k: 'ronda', dur: 0.03 }); return P;
    }

    /* espada de aluguel, enquanto não tem contrato: lê o quadro atrás de serviço, treina, reforça a guarda (o cofre paga) e conta história na taverna */
    function espada(id) {
        const n = S.npc[id], j = J[id], P = [], i = ids.indexOf(id), G = Object.keys(GATE); let f = frac(S.t); if (!(n.tool > 0) && n.c >= D.KIT.lanca.preco) P.push({ to: 'forja' }, { k: 'dentro', at: 'forja_in', dur: 0.02, i: 'ferramenta' }); if (n.fome < 60) P.push({ to: 'mesa', n: i }, { k: 'come', dur: 0.03 });
        P.push({ to: 'quadro', n: i }, { k: 'olha', dur: 0.015, r: 'procura serviço no quadro' }); let v = Math.floor(rnd() * 3); for (; f < 0.56; f += 0.09, v++) { const q = v % 3; if (q === 0) P.push({ to: 'praca', n: i }, { k: 'treina', dur: 0.05 + j.esforco / 3500, r: 'treina enquanto não aparece contrato' }); else if (q === 1 && G.length && (n.c < 220 || j.esforco > 55)) { const g = G[(i + S.day) % G.length]; P.push({ to: g, n: 1 }, { k: 'ronda', dur: 0.03 }, { to: g }, { k: 'guarda', dur: 0.045, r: 'reforça a guarda por umas moedas' }); } else P.push({ to: 'mesa', n: i }, { k: j.simpatia > 40 ? 'conversa' : 'descansa', dur: 0.05, i: 3, r: 'espera contrato na taverna' }); }
        eve(id, P); return P;
    }

    const skS = () => (SMITH && S.npc[SMITH] ? S.npc[SMITH].sk : 5);   // cidade sem ferreiro: a oficina só faz o básico
    /* ---------- negócios ---------- */
    function sell(id, s) {   // o morador vende o que trouxe; a loja compra até o dobro do alvo e enquanto tiver moeda
        const n = S.npc[id], sh = S.shop[s]; let got = 0, left = 0;
        for (const k of Object.keys(n.bag)) { if (!own(D.RAW, k) || D.RAW[k].shop !== s) continue; const p = price(k), q = Math.min(n.bag[k], Math.max(0, goalOf(k) * 2 - has(sh.raw, k)), Math.floor(sh.c / p)); if (q > 0) { put(n.bag, k, -q); put(sh.raw, k, q); sh.c -= q * p; n.c += q * p; got += q * p; } left += has(n.bag, k); }
        const tax = Math.floor(got * rule_tax()); n.c -= tax; S.tes += tax; return got;
    }
    const rule_tax = () => D.MONEY.imposto;
    function eat(id) {   // come o prato mais em conta para a fome que tem; sem moeda, o cofre da vila paga (sopa); sem comida, fica com fome
        const n = S.npc[id], sh = S.shop.taverna, L = FOODS.filter((k) => S.prato[k] > 0); if (n.fome > 85) return ''; if (!L.length) return '';
        const cost = (k) => Math.max(1, Math.round(price(k) * D.PAY)); L.sort((a, b) => D.DISH[b].fome / cost(b) * Math.min(2, S.prato[b] / 3) - D.DISH[a].fome / cost(a) * Math.min(2, S.prato[a] / 3)); let k = L[0]; if (n.c > 150 && id !== 'x') { const M = L.filter((f) => S.prato[f] > 2).sort((a, b) => D.DISH[b].fome - D.DISH[a].fome).slice(0, 4); if (M.length) k = pick(M); }   // com moeda sobrando, escolhe entre os melhores pratos
        const c = cost(k), guard = n.job === 'guarda'; if (guard || n.c < c) { if (S.tes < c) return ''; S.tes -= c; } else n.c -= c; sh.c += c; S.prato[k]--; gone(k, 1, 'comeu'); n.fome = Math.min(100, n.fome + D.DISH[k].fome); return k;
    }
    const canMake = (raw, of) => of.every((m) => has(raw, m[0]) >= m[1]), spend = (raw, of, why) => of.forEach((m) => { put(raw, m[0], -m[1]); gone(m[0], m[1], why); });
    function cook() {   // o taverneiro completa o cardápio
        const raw = S.shop.taverna.raw; for (const k of FOODS) { const d = D.DISH[k]; let lim = 12; while (S.prato[k] < d.alvo * 1.5 && lim-- > 0 && canMake(raw, d.of)) { spend(raw, d.of, 'cozinha'); S.prato[k]++; born(k, 1, 'cozinha'); } }
        const cut = FOODS.filter((k) => !S.prato[k]), old = S.menu || 0; S.menu = cut.length; if (cut.length > old) say('A taverna tirou ' + cut.length + (cut.length === 1 ? ' prato' : ' pratos') + ' do cardápio por falta de comida.', 'falta');
    }
    /* de quais minérios sai a peça: a receita do jogo, com cada barra trocada pelo que ela gasta */
    const mats = {}; function matsOf(i) { if (mats[i]) return mats[i]; const o = {}; for (const [m, q] of world.recipe(i)) for (const [r, c] of own(D.SMELT, m) ? D.SMELT[m] : [[m, 1]]) o[r] = (o[r] || 0) + c * q; return (mats[i] = Object.entries(o)); }
    function forge() {   // o ferreiro: até 3 peças por dia, a que falta e vale mais. Guarda material para as ferramentas dos moradores
        const n = S.npc[SMITH], sh = S.shop.forja, keep = (of) => of.every((m) => has(sh.raw, m[0]) - m[1] >= (m[0] === 'Iron Ore' ? 6 : m[0] === 'Logs' ? 6 : 0)); let made = 0;
        for (let q = 0; q < 3; q++) {
            const L = GEARS.filter((k) => D.GEAR[k].sk <= n.sk && stockOf(k) < D.GEAR[k].max && matsOf(k).every((m) => own(D.RAW, m[0])) && canMake(sh.raw, matsOf(k)) && keep(matsOf(k))); if (!L.length) break;
            const k = L.sort((a, b) => S.idx[b] * D.GEAR[b].base * (1 - stockOf(b) / D.GEAR[b].max) - S.idx[a] * D.GEAR[a].base * (1 - stockOf(a) / D.GEAR[a].max))[Math.floor(rnd() * Math.min(3, L.length))];
            spend(sh.raw, matsOf(k), 'forja'); const up = rnd() < 0.55 ? 0 : Math.min(5, Math.floor(rnd() * (1 + n.sk / 12))); sh.vit.push({ i: k, up, by: SMITH, t: S.t, id: ++S.rn }); born(k, 1, 'forja'); made++; learn(n, 0.25);
        }
        if (made) n.s = ++S.seq; return made;
    }
    const learn = (n, x) => { const o = Math.floor(n.sk); n.sk = Math.min(60, n.sk + x * (1 - n.sk / 65)); if (n.job === 'ferreiro' && Math.floor(n.sk) > o) for (const k of GEARS) if (D.GEAR[k].sk === Math.floor(n.sk)) say(who(SMITH) + ' aprendeu a fazer ' + D.GEAR[k].n + '.', 'pratica'); };
    function buyKit(id, arma) {   // ferramenta nova: o morador paga; a arma da guarda sai do cofre. Sem moeda ou sem ferro, usa a velha e rende menos
        const n = S.npc[id], sh = S.shop.forja; let kit = n.kit && D.TOOL[n.job]; if (!kit) return false; if (arma && skS() >= D.KIT.espada.sk && canMake(sh.raw, D.KIT.espada.of) && S.tes > D.KIT.espada.preco + 200) kit = 'espada';
        const K = D.KIT[kit]; if (!canMake(sh.raw, K.of)) return false; if (arma ? S.tes < K.preco : n.c < K.preco) return false; if (arma) S.tes -= K.preco; else n.c -= K.preco; sh.c += K.preco; spend(sh.raw, K.of, 'ferramenta'); n.tool = K.usos; n.kit = kit; if (SMITH) learn(S.npc[SMITH], 0.1); return true;
    }

    /* caçador e guarda com moedas de sobra compram uma peça da vitrine para si (70% do preço): voltam menos feridos. Dura uns 15 dias. A última peça de cada tipo fica para os jogadores */
    function treat(id) {
        const n = S.npc[id], sh = S.shop.forja; if (n.job !== 'cacador' && n.job !== 'guarda' && n.job !== 'mercenario') return; if (n.eq && S.day - n.eq.d < 15) return; delete n.eq;
        const L = sh.vit.filter((v) => stockOf(v.i) > 1 && n.c > gearPrice(v) * 0.7 + 60).sort((a, b) => gearPrice(b) - gearPrice(a)); if (!L.length) return; const v = L[0], c = Math.round(gearPrice(v) * 0.7);
        n.c -= c; sh.c += c; sh.vit.splice(sh.vit.indexOf(v), 1); gone(v.i, 1, 'morador comprou'); n.eq = { i: v.i, d: S.day }; say(who(id) + ' juntou moedas e comprou ' + D.GEAR[v.i].n + '.', 'pratica'); n.s = ++S.seq;
    }

    /* ---------- luta e queda ---------- */
    const loot = (id, sp) => { const n = S.npc[id], L = []; for (const l of D.PREY[sp].loot) if (rnd() < l[1]) { const c = 1 + Math.floor(rnd() * l[2]); put(n.bag, l[0], c); born(l[0], c, 'caça'); L.push([l[0], c]); } return L; };
    const lose = (id) => { const n = S.npc[id]; let q = 0; if (n.vg && world.carga) world.carga.perde(id, 0.5); for (const k of Object.keys(n.bag)) { const x = Math.ceil(n.bag[k] / 2); put(n.bag, k, -x); gone(k, x, 'perdeu na luta'); q += x; } if (q) say(who(id) + ' perdeu metade da carga na luta.', 'caca'); };
    const pedaco = (a) => clamp((a.t1 - a.t0) / DAY / TURNO, 0, 1), cota = (n) => { const a = n.vez || n.act; return Math.max(1, Math.round(D.YIELD.cacador * (a && a.k === 'caca' ? pedaco(a) : 1) * (n.fome < 30 ? 0.6 : 1) * (n.tool > 0 ? 1 : 0.45))); }, church = (v, k) => [{ vai: spot('igreja'), v, k }, { k: 'cura', dur: 0.22 }];
    /* segura a pessoa no lugar enquanto a luta corre; release solta */
    function hold(id, x, y) { const n = S.npc[id], a = n.act; n.vez = a; n.act = { k: 'briga', m: a.m, a: [x, y], b: [x, y], t0: S.t, t1: S.t + 90000 }; n.s = ++S.seq; }
    function release(id, p, how) {   // how: volta (retoma o que fazia) · corre (foge, e o turno do dia acaba ali)
        const n = S.npc[id], a = n.vez; if (!n.act || n.act.k !== 'briga') return; delete n.vez; n.act = { k: 'passa', m: n.act.m, a: [p.x, p.y], b: [p.x, p.y], t0: S.t, t1: S.t }; n.s = ++S.seq; if (!a) { n.plan = []; return; }
        const turno = WORKS.has(a.k), cansou = a.k === 'caca' && (n.hp < 45 || (n.feito || 0) >= cota(Object.assign({}, n, { vez: a }))); if (how === 'volta' && !cansou) { if (turno && a.k !== 'caca') work(id, a, clamp((S.t - a.t0) / Math.max(1, a.t1 - a.t0), 0, 1)); const move = MOVE.has(a.k); n.plan.unshift(...(move ? [{ vai: { m: a.m, x: a.b[0], y: a.b[1] }, k: a.k }] : [{ vai: { m: a.m, x: a.b[0], y: a.b[1] } }, { k: a.k, ate: Math.max(a.t1, S.t + 2000), i: a.i }])); return; }
        if (turno) { work(id, a, clamp((S.t - a.t0) / Math.max(1, a.t1 - a.t0), 0, 1)); if (how !== 'volta' || n.hp < 45) n.fez = dayNo(S.t); } if (how === 'volta' && n.hp >= 45) return;   // caçou o que dava neste pedaço: pensa de novo no que fazer
        if (how === 'corre') { feel(id, -14, 'levou um susto', 'medo'); if (a.k === 'caca' && a.i) M.lembra(id, 'susto', 'fugiu de ' + D.PREY[a.i.sp].n + ' em ' + D.ECO[a.i.r].n, a.i.r + ':' + a.i.sp, -14); }
        n.plan = n.vg ? [] : n.hp < 60 ? church(how === 'corre' ? 120 : 50, how === 'corre' ? 'corre' : 'manca') : n.job === 'guarda' ? [] : [{ vai: casa(id), v: 120, k: 'corre' }, { k: 'descansa', dur: 0.02 }];
    }
    const wound = (id, x) => { const n = S.npc[id]; n.hp = Math.max(0, n.hp - x); return n.hp; };
    function win(id, map, sp) { const n = S.npc[id], a = n.vez, r = S.eco[map]; killed(map, sp); learn(n, 0.05); if (!a || a.k !== 'caca') return []; n.feito = (n.feito || 0) + 1; n.dq = (n.dq || 0) + 1; if (own(D.PREY, sp) && D.PREY[sp].risco > 0.25) feel(id, 3, 'venceu ' + D.PREY[sp].n); return r && own(r, sp) && own(D.PREY, sp) ? loot(id, sp) : []; }
    const missed = (id) => { const n = S.npc[id]; if (n.vez && n.vez.k === 'caca') { n.feito = (n.feito || 0) + 1; n.dq = (n.dq || 0) + 1; } };
    /* caiu: fica no chão 40 s. Quem estiver perto larga tudo e acode; jogador também pode levantar a pessoa (help) */
    function fall(id, p, why) {
        const n = S.npc[id], a = n.vez; delete n.vez; if (a && WORKS.has(a.k)) { work(id, a, clamp((S.t - a.t0) / Math.max(1, a.t1 - a.t0), 0, 1) * 0.8); n.fez = dayNo(S.t); } n.hp = 4; n.queda = 1; feel(id, -22, 'caiu ' + why, 'medo'); if (a && a.k === 'caca' && a.i) M.lembra(id, 'queda', 'caiu em ' + D.ECO[a.i.r].n + ' por causa de ' + D.PREY[a.i.sp].n, a.i.r + ':' + a.i.sp, -26); n.luta = 0; n.plan = []; delete n.ajuda; start(id, 'caido', p.m, [p.x, p.y], [p.x, p.y], 40000); { const d = dayNo(S.t), q = (a && a.i && a.i.sp) || (S.raid && S.raid.ga.includes(id) && S.raid.sp) || (String(why).match(/contra (.+)$/) || [])[1] || ''; if (!n.h0 || n.h0[0] !== d) ficha(n, [n.job, 0, 0, '', '']); n.h0[6] = q; n.cd = S.day; if (world.avisa) world.avisa('caiu', { npc: id, nome: who(id), mapa: p.m, x: Math.round(p.x), y: Math.round(p.y), por: q }); } say(who(id) + ' caiu ' + why + '.', 'perigo');
        const c = ids.filter((i) => { const q = S.npc[i]; return i !== id && q.act && q.act.m === p.m && !q.luta && q.hp >= 50 && (FORA.has(q.act.k) || q.act.k === 'guarda' || q.act.k === 'ronda' || q.act.k === 'treina' || q.act.k === 'corta' || q.act.k === 'caca'); }).sort((x, y) => dist(x, p) * (1 - M.laco(x, id) / 220) * (1.4 - J[x].coragem / 125) - dist(y, p) * (1 - M.laco(y, id) / 220) * (1.4 - J[y].coragem / 125))[0]; for (const o of ids) if (M.laco(o, id) > 40 && dist(o, p) < 2600) feel(o, -9, who(id) + ' se feriu', 'pena'); if (c && dist(c, p) < 1300) cut(c, [{ vai: { m: p.m, x: p.x + 28, y: p.y + 4 }, v: 140, k: 'corre', r: 'foi socorrer ' + who(id) }, { k: 'acode', dur: 5000 / DAY, i: id }], true);
    }
    function help(id, by, npc) { const n = S.npc[id]; if (!n || !n.act || n.act.k !== 'caido' || n.ajuda) return false; n.ajuda = by; n.hp = 30; n.act.t1 = Math.min(n.act.t1, S.t + 1200); S.seq++; if (npc) { M.rel(id, npc, 26); M.rel(npc, id, 8); feel(npc, 8, 'ajudou ' + who(id)); } else M.gosta(id, by, 25); M.lembra(id, 'ajuda', by + ' me levantou do chão', npc || 'conta:' + by, 20); feel(id, 14, by + ' ajudou'); say(by + ' ajudou ' + who(id) + ' a se levantar.', 'perigo'); return true; }

    /* ---------- trabalho ---------- */
    function work(id, a, part) {   // part: quanto deste pedaço deu para fazer antes de fugir
        const n = S.npc[id], job = jobOf(n), F = D.FAZ[job], x = pedaco(a) * (part === undefined ? 1 : part), sk = n.bico ? 5 : n.sk, hu = 1 + clamp((n.hu || 0) / 900, -0.08, 0.08), f = (n.fome < 30 ? 0.6 : 1) * (n.bico ? 0.7 : n.tool > 0 ? 1 : 0.45) * hu * (0.85 + sk / 200 + rnd() * 0.2), q = (D.YIELD[job] || 0) * x, got = {}, H = n.hj || (n.hj = {});
        const take = (k, c, why) => { c = Math.floor(c) + (rnd() < c % 1 ? 1 : 0); if (c > 0 && own(D.RAW, k)) { put(n.bag, k, c); born(k, c, why); got[k] = (got[k] || 0) + c; H[k] = (H[k] || 0) + c; } };
        if (a.k === 'caca') {
            const h = a.i, P = D.PREY[h.sp], E = S.eco[h.r], vivo = n.feito || 0, N = Math.round(q * f + rnd() - 0.5); let c = 0; for (let i = vivo; i < N; i++) { if (E[h.sp] <= 2 || n.hp < 45) break; n.dq = (n.dq || 0) + 1; if (rnd() < P.risco * (n.eq ? 0.55 : 1)) n.hp -= 9 + Math.floor(rnd() * 16); if (rnd() < P.ace * clamp(full(h.r, h.sp) * 1.8, 0.1, 1)) { E[h.sp]--; c++; for (const l of loot(id, h.sp)) H[l[0]] = (H[l[0]] || 0) + l[1]; } }   // o que já caçou à vista dos jogadores (feito) conta
            n.feito = 0; if (n.hp < 45) { say(who(id) + ' voltou com ferimentos: ' + P.n + ' não se entrega fácil.', 'caca'); feel(id, -12, 'se feriu caçando ' + P.n, 'cansa'); M.lembra(id, 'ferida', P.n + ' me feriu em ' + D.ECO[h.r].n, h.r + ':' + h.sp, -16); if (n.hp < 14 || rnd() < 0.2) { n.hp = Math.max(8, n.hp); n.queda = 1; lose(id); } } else if (!c && !vivo && N > 1 && rnd() < 0.4) say(who(id) + ' ainda não achou ' + P.n + ' hoje.', 'caca');
        }
        else if (a.k === 'pasto') { const E = S.eco.pasto; if (E && E.cow_base > 14 && (urge('Raw Beef') > 0.9 || urge('Cowhide') > 0.9)) { E.cow_base--; for (const l of D.PREY.cow_base.loot) take(l[0], 1 + Math.floor(rnd() * l[2]), 'pasto'); } return got; }
        else if (a.k === 'planta') return got; else if (a.k === 'colhe') { for (const c of S.campo) if (dayNo(S.t) - c.d >= D.CROPS[c.c].dias) { take(c.c, D.CROPS[c.c].rende * f, 'lavoura'); const C = Object.keys(D.CROPS); c.c = C.sort((x, y) => urge(y) * D.RAW[y].base * D.CROPS[y].rende - urge(x) * D.RAW[x].base * D.CROPS[x].rende)[0]; c.d = dayNo(S.t); } }
        else if (F && F.g) { const K = Object.keys(F.g), W = K.map((k) => F.g[k] * urge(k) * (K.length > 1 ? D.RAW[k].base : 1)), T = W.reduce((x, y) => x + y, 0) || 1; K.forEach((k, i) => take(k, q * f * W[i] / T, F.k)); }
        if ((a.k === 'corta' || a.k === 'minera') && part === undefined && rnd() < 0.07 * x) { n.hp = Math.max(12, n.hp - 12 - Math.floor(rnd() * 26)); feel(id, -10, 'topou com um bicho no trabalho', 'medo'); say(who(id) + (a.k === 'corta' ? ' topou com um lobo na mata' : ' topou com um monstro na mina') + ' e voltou com ferimentos.', 'caca'); }
        if (!n.bico) { n.tool = Math.max(0, Math.round((n.tool - x) * 100) / 100); learn(n, 0.12 * x); } n.got = got; return got;
    }
    /* o que acontece quando a atividade acaba */
    function finish(id, a) {
        const n = S.npc[id];
        if (WORKS.has(a.k) || a.k === 'pasto') { work(id, a); if (n.hp < 45 && n.job !== 'guarda') { n.fez = dayNo(S.t); n.plan = church(n.hp < 25 ? 34 : 50, 'manca'); } }
        else if (a.k === 'come') { const k = eat(id); if (!k && n.fome < 40) feel(id, -12, 'não havia nada para comer', 'raiva'); else if (k && n.fome > 80 && rnd() < 0.3) feel(id, 3, 'comeu ' + nomeOf(k).toLowerCase()); social(id, a); } else if (a.k === 'cura') { n.hp = Math.min(100, n.hp + 60); } else if (a.k === 'dorme') n.hp = Math.min(100, n.hp + 12); else if (a.k === 'reza') { if ((n.hu || 0) < 0) feel(id, 8, 'a missa trouxe calma'); } else if (LAZER.has(a.k) && a.k !== 'conversa') { if (a.k === 'cuida' || a.k === 'brinca') feel(id, 2, a.k === 'cuida' ? 'arrumou a casa' : 'brincou na praça'); else social(id, a); }
        else if (a.k === 'conversa') { social(id, a); if (n.c > 40) { const c = Math.min(6, Math.floor(n.c / 20)); n.c -= c; S.shop.taverna.c += c; } } else if (a.k === 'dentro') { if (a.i === 'vende') { sell(id, a.s); if (a.s === 'forja') treat(id); } else if (a.i === 'ferramenta') buyKit(id); else if (a.i === 'arma') buyKit(id, 1); else if (a.i === 'compra' && n.c > 25) { const c = Math.min(8, 1 + Math.floor(n.c / 30)); n.c -= c; S.shop[a.s].c += c; } else if (a.i === 'ajuda' && S.shop.forja.c > 60) { S.shop.forja.c -= 14; n.c += 14; } }
        else if (a.k === 'briga') release(id, { x: a.b[0], y: a.b[1] }, 'volta'); else if (a.k === 'acode') help(a.i, who(id), id);
        else if (a.k === 'caido') { if (!n.ajuda) lose(id); delete n.ajuda; n.hp = Math.max(n.hp, 14); n.plan = n.vg ? [] : church(34, 'manca'); }
        else if (a.k === 'servico') { delete n.emp; const p = spot('praca', ids.indexOf(id)); n.act = { k: 'passa', m: p.m, a: [p.x, p.y], b: [p.x, p.y], t0: S.t, t1: S.t }; } else if (a.k === 'quadro') board(); else if (a.k === 'treina') learn(n, 0.12); else if (a.k === 'guarda') { n.hp = Math.min(100, n.hp + 4); n.tool = Math.max(0, Math.round((n.tool - 0.2) * 10) / 10); if (S.tes > 150) { S.tes -= 3; n.c += 3; } }
    }
    /* próximo passo. Os fixos (ferreiro e taverneiro) trabalham na loja o dia todo: a vitrine nunca fecha para o jogador */
    function next(id) {
        const n = S.npc[id], c = D.NPCS[id];
        if (c.fixo) { const p = spot(c.fixo + '_in'), f = frac(S.t), day = f > 0.23 && f < 0.85; n.pr = id === SMITH ? 'cuida da forja' : 'cuida da cozinha'; if (day) { if (id === SMITH) forge(); else cook(); if (n.fome < 75) eat(id); } start(id, day ? (id === SMITH ? 'forja' : 'cozinha') : 'descansa', p.m, [p.x, p.y], [p.x, p.y], day ? DAY * 0.2 : at(S.t, 0.235) - S.t); return; }
        if (!n.plan.length) n.plan = morning(id);
        const s = n.plan.shift(); if (s.r) n.pr = s.r; if (s.turno) { const q = turno(id, s); if (q) n.plan = q.concat([s], n.plan); return next(id); } if (s.fecha) { const q = fecha(id); n.plan = frac(S.t) < 0.54 && n.fez !== dayNo(S.t) ? q.concat({ livre: 1 }) : q.concat(n.plan); return next(id); } if (s.carga) { if (world.carga) world.carga[s.carga](id); return next(id); } if (s.livre) { n.plan = livre(id); return next(id); }   // acabou cedo: tem a tarde livre
        if (s.go) { const l = s.go, d = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]); start(id, s.k || 'anda', l.m, l.a, l.b, d * 1.3 / (s.v || SPEED) * 1000); return; }
        if (s.vai) { const q = s.vai; if (near(pos(n), q)) return next(id); n.plan = world.legs(pos(n), q).map((l) => ({ go: l, k: s.k, v: s.v || (s.k === 'corre' ? 130 : 0) })).concat(n.plan); return next(id); }
        if (s.k === 'esconde' && !S.raid) return next(id);
        if (s.to) { const q = spot(s.to, s.n); if (near(pos(n), q)) return next(id); n.plan = travel(id, s.to, s.n).concat(n.plan); if (!n.plan.length || (!n.plan[0].go && n.plan[0].to === s.to)) { stay(id, 'passeia', 2000); return; } return next(id); }
        if (s.ate && s.ate <= S.t) return next(id); let dur = s.ate ? Math.max(1000, s.ate - S.t) : s.dur ? s.dur * DAY : Math.max(4000, at(S.t, s.until) - S.t); if (s.until && dur > DAY * 0.8) dur = 4000;   // já passou da hora: não espera o dia seguinte
        if (S.wet && !c.fica && LAZER.has(s.k) && pos(n).m === D.VILLAGE) { n.plan.unshift({ vai: spot('taverna'), v: 120, k: 'corre', r: 'fugiu da chuva' }, { k: 'dentro', at: 'taverna_in', dur: dur / DAY, i: 'abrigo' }); return next(id); }   // chovendo: ninguém fica na praça
        if (S.wet && s.k === 'come' && pos(n).m === D.VILLAGE) dur = Math.min(dur, 7000);   // mesa na rua, chovendo: engole e sai
        if (s.k === 'dentro') { const q = world.place(s.at); const shop = s.at.replace('_in', ''); if (q) start(id, 'dentro', q.m, [q.x, q.y], [q.x, q.y], dur, s.i); else stay(id, 'dentro', dur, s.i); n.act.s = shop; const back = spot(shop); n.act.back = [back.m, back.x, back.y]; return; }
        stay(id, s.k, dur, s.i);
    }

    /* ---------- encomendas ---------- o cofre separa o pagamento antes: encomenda aberta está sempre paga */
    function board(max) {
        S.enc = S.enc.filter((e) => { if (e.q > 0 && S.t < e.fim && ratio(e.i) < 1) return true; S.tes += e.cofre; if (e.q > 0 && ratio(e.i) < 1) say('Uma encomenda venceu sem ninguém completar.', 'enc'); return false; });
        const L = RAWS.filter((k) => ratio(k) < 0.4 && !S.enc.some((e) => e.i === k)).sort((a, b) => ratio(a) - ratio(b));
        for (const k of L) { if (S.enc.length >= (max || 4)) break; const b = D.RAW[k].base, pay = Math.max(1, Math.floor(b * clamp(S.idx[k] * 1.1, 1, D.ORDER_MAX))), q = Math.min(Math.ceil((goalOf(k) * 1.2 - stockOf(k)) / 5) * 5, Math.floor((S.tes - 150) / pay)); if (q < 5) continue; S.tes -= q * pay; S.enc.push({ id: ++S.rn, i: k, q, tot: q, pay, cofre: q * pay, t: S.t, fim: S.t + 9 * DAY, by: {}, g: {} }); say('Encomenda no quadro: ' + q + ' de ' + D.RAW[k].n + ', a ' + pay + ' moedas cada.', 'enc'); }
    }

    /* ---------- uma vez por dia, de madrugada ---------- */
    function daily() {
        for (const r of Object.keys(S.eco)) for (const sp of Object.keys(S.eco[r])) { const [K, g] = D.ECO[r].sp[sp], p = S.eco[r][sp]; S.eco[r][sp] = Math.min(K, p + Math.max(p < K ? 0.25 : 0, g * p * (1 - p / K))); }
        for (const n of Object.values(S.npc)) { n.fome = Math.max(0, n.fome - 55); if (n.fome < 1) n.hp = Math.max(25, n.hp - 8); else if (n.fome > 30) n.hp = Math.min(100, n.hp + 6); for (const k of Object.keys(n.bag)) { const x = n.bag[k] - 24; if (x > 0) { put(n.bag, k, -x); gone(k, x, 'estragou'); } } if (n.c > D.MONEY.comfort * 2) { const t = Math.floor((n.c - D.MONEY.comfort * 2) * 0.12); n.c -= t; S.tes += t; } }
        for (const [id, s] of [[SMITH, 'forja'], [COOK, 'taverna']]) { if (!id) continue; const w = Math.min(18, Math.floor(S.shop[s].c * 0.1)); S.shop[s].c -= w; S.npc[id].c += w; S.npc[id].fome = Math.min(100, S.npc[id].fome + 10); }
        for (const s of SHOPS) { const sh = S.shop[s], x = sh.c - D.MONEY.float[s] * 1.5; if (x > 0) { const t = Math.floor(x * 0.15); sh.c -= t; S.tes += t; } if (sh.c < D.MONEY.float[s] * 0.4) { const t = Math.min(60, Math.max(0, S.tes - 200)); sh.c += t; S.tes -= t; } }
        const [lo, hi] = D.MONEY.tesouro; if (S.tes < lo) { S.tes += D.MONEY.ajuda; born('Coins', D.MONEY.ajuda, 'ajuda do Reino'); }
        if (world.carga) { const T = totals(S).Coins, x = Math.round(Math.min(D.MONEY.total * 0.025, D.MONEY.total * 0.95 - T)); if (x > 0) { const F = D.MONEY.float, o = [[S.tes / lo, (q) => { S.tes += q; }], ...SHOPS.map((s) => [S.shop[s].c / (F[s] * 0.6), (q) => { S.shop[s].c += q; }])].sort((a, b) => a[0] - b[0])[0]; o[1](x); born('Coins', x, 'ajuda do Reino'); } }   // comércio levou moeda demais embora: o Reino repõe devagar, onde a falta é maior
        if (S.tes > hi) { const t = Math.floor((S.tes - hi) * 0.2); if (t > 0) { S.tes -= t; S.obra += t; gone('Coins', t, 'tributo ao Reino'); } }
        for (const id of ids) { M.daily(id); if (S.npc[id].fome < 15) feel(id, -8, 'passou fome', 'raiva'); } usa(); walkPrices(); for (const k of [...RAWS, ...FOODS]) S.falta[k] = ratio(k) < 0.35 ? (S.falta[k] || 0) + 1 : 0;
        if (S.day % 4 === 0 && !world.carga) cart(0); else if (fome() < ids.length * 0.8) cart(1);
        board(); if (!S.raid && rnd() < rule('perigo')) S.risk = S.t + rnd() * DAY * 0.8; const h = { d: S.day, tes: Math.round(S.tes), c: Math.round(totals(S).Coins), f: Math.round(fome()), v: S.shop.forja.vit.length, e: S.enc.length }; S.hist.push(h); if (S.hist.length > 72) S.hist.shift();
    }
    /* o que a cidade gasta por dia (lenha no fogo, roupa, remédio): sai do estoque, e o cofre paga a metade do preço */
    function usa() { const U = D.USO; for (const k of Object.keys(U)) { if (!own(D.RAW, k)) continue; const x = U[k] * ids.length, q = Math.min(has(rawOf(k), k), Math.floor(x) + (rnd() < x % 1 ? 1 : 0)); if (q < 1) continue; const p = Math.min(Math.max(0, S.tes - 60), Math.round(q * price(k) * 0.5)); put(rawOf(k), k, -q); gone(k, q, 'uso da cidade'); S.tes -= p; S.shop[D.RAW[k].shop].c += p; } for (const id of ids) if (D.NPCS[id].fica && S.tes > 120) { const w = Math.min(D.MONEY.soldo, Math.max(0, 90 - S.npc[id].c)); S.tes -= w; S.npc[id].c += w; } }
    /* caravana de fora: leva o que sobra e traz o que falta. ajuda = socorro (o Reino paga o que o cofre não puder) */
    /* a carroça entra pelo portão de manhã, para perto da taverna, negocia, e vai embora */
    function cart(sos, now) { if (S.cv) { if (sos) S.cv.sos = 1; return; } const a = spot(D.ROAD), b = spot('taverna'), d = Math.max(4000, Math.hypot(a.x - b.x, a.y - b.y) * 1.3 / 44 * 1000), t0 = now ? S.t : at(S.t, sos ? 0.24 : 0.3); S.cv = { t0, t1: t0 + d, t2: t0 + d + 75000, t3: t0 + 2 * d + 75000, a: [a.x, a.y], b: [b.x + 60, b.y + 40], sos: sos ? 1 : 0, ok: now ? 1 : 0 }; S.seq++; }
    function caravan(ajuda, rica) {   // rica: já há moeda bastante na vila, então a caravana não compra a sobra
        let sold = 0, buy = 0;
        if (!ajuda && !rica) for (const k of RAWS) { const sh = S.shop[D.RAW[k].shop], x = Math.floor(has(sh.raw, k) - goalOf(k) * 1.5); if (x > 0) { const p = Math.max(1, Math.floor(D.RAW[k].base * 0.5)); put(sh.raw, k, -x); gone(k, x, 'caravana'); sh.c += x * p; born('Coins', x * p, 'caravana'); sold += x; } }
        for (const k of RAWS) { const sh = S.shop[D.RAW[k].shop], food = sh === S.shop.taverna; if (ajuda && !food) continue; const miss = Math.floor((ajuda ? goalOf(k) : goalOf(k) * 0.4) - stockOf(k)); if (miss < 1) continue; const p = Math.ceil(D.RAW[k].base * 1.6); let q = Math.min(miss, Math.floor(sh.c * 0.5 / p)); if (ajuda) { q = miss; const c = q * p, a = Math.min(Math.max(0, S.tes - 200), c); S.tes -= a; gone('Coins', a, 'caravana'); } else { sh.c -= q * p; gone('Coins', q * p, 'caravana'); } if (q > 0) { put(sh.raw, k, q); born(k, q, 'caravana'); buy += q; } }
        if (ajuda) say('Faltou comida: uma caravana de socorro chegou à vila.', 'caravana'); else if (sold || buy) say('A caravana passou: levou ' + sold + ' e deixou ' + buy + ' mercadorias.', 'caravana'); S.car = S.t; return { sold, buy };
    }

    /* ---------- ataque aos portões ----------
       raid = { id, g: portão, sp, m, x, y, mob: [vida], t0, prox: próxima rodada, by: { conta: golpes } }. Uma rodada a cada 2,5 s. Jogador também bate (hit) */
    function raidStart(g, now) {
        const T = D.THREAT[g]; if (!T) return; const p = spot(g), forte = rnd() < 0.22, n = 1 + Math.floor(rnd() * T[3]) + (forte ? 2 : 0); S.raid = { id: ++S.rn, g, sp: T[0], m: p.m, x: p.x, y: p.y, mx: Math.round(T[1] * (forte ? 1.8 : 1.2)), dano: T[2] * (forte ? 1.7 : 1.3), mob: null, t0: S.t, prox: S.t + 9000, by: {}, ga: [] }; S.raid.mob = Array(n).fill(S.raid.mx); S.risk = 0; say((forte ? 'Um bando de ' + n + ' monstros cerca' : n > 1 ? n + ' monstros rondam' : 'Um monstro ronda') + ' o portão ' + GATE[g] + '!', 'perigo');
        const L = ids.filter((i) => S.npc[i].job === 'guarda' && !D.NPCS[i].fica && S.npc[i].hp >= 50).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 2 + (n > 2 ? 1 : 0) + (n > 3 ? 1 : 0)); if (n > 1) L.push(...ids.filter((i) => { const q = S.npc[i]; return q.job === 'mercenario' && !q.emp && !q.vg && q.hp >= 60 && J[i].coragem > 35 && q.act && q.act.m === p.m && ['treina', 'ronda', 'guarda', 'olha', 'conversa', 'descansa', 'passeia'].includes(q.act.k); }).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 1));   // bando: uma espada de aluguel corre para lá também
        for (const id of L) { const q = S.npc[id], from = now_pos(q); S.raid.ga.push(id); q.plan = []; const L2 = world.legs(from, { m: p.m, x: p.x, y: p.y }), l = L2[L2.length - 1]; if (l) start(id, 'corre', l.m, l.a, l.b, Math.min(9000, Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) / 150 * 1000)); q.luta = 1; } S.seq++; S.raid.s = S.seq;
        for (const id of ids) { const q = S.npc[id], a = q.act; if (q.job === 'guarda' || q.luta || q.job === 'mercenario' || D.NPCS[id].fica || !a || a.m !== D.VILLAGE || !FORA.has(a.k)) continue; feel(id, -7, 'monstros no portão', 'medo'); cut(id, [{ vai: casa(id), v: 130, k: 'corre', r: 'se escondeu dos monstros' }, { k: 'esconde', dur: 0.5 }], true); }   // quem não luta corre para dentro de casa
    }
    const now_pos = (n) => { const a = n.act; if (!a) return pos(n); const f = clamp((S.t - a.t0) / Math.max(1, a.t1 - a.t0), 0, 1); return { m: a.m, x: a.a[0] + (a.b[0] - a.a[0]) * f, y: a.a[1] + (a.b[1] - a.a[1]) * f }; }, dist = (id, p) => { const q = now_pos(S.npc[id]); return (q.m === p.m ? 0 : 5000) + Math.hypot(q.x - p.x, q.y - p.y); };
    const power = (n) => (n.tool > 0 ? D.KIT[n.kit].at : 4) * (n.fome < 30 ? 0.6 : 1) * (0.9 + n.sk / 100);
    const ev = [], tell = (id, i, d, h) => { ev.push([id, i, d, h]); if (ev.length > 40) ev.shift(); };   // golpes do portão, só para a tela (não faz parte do estado)
    function raidStep() {
        const R = S.raid, T = D.THREAT[R.g]; R.prox += 2500; const up = R.ga.filter((id) => S.npc[id].hp > 0), alive = () => R.mob.map((h, i) => i).filter((i) => R.mob[i] > 0);
        for (const id of up) { const q = S.npc[id], A = alive(); if (!A.length) break; if (q.act.k !== 'luta') { q.act.t1 = S.t; start(id, 'luta', R.m, [R.x, R.y], [R.x + (R.ga.indexOf(id) - 0.5) * 34, R.y + 10], DAY, R.id); } const i = A[Math.floor(rnd() * A.length)]; if (rnd() < 0.8) { const x = power(q) * (0.7 + rnd() * 0.6); R.mob[i] = Math.max(0, R.mob[i] - x); if (R.mob[i] < 1) R.mob[i] = 0; tell(id, i, x / R.mx, 0); } else tell(id, i, -1, 0); }
        for (const i of alive()) { const V = R.ga.filter((id) => S.npc[id].hp > 0); if (!V.length) break; const g = pick(V), v = S.npc[g]; if (rnd() < 0.6) { const x = (R.dano || T[2]) * (v.eq ? 0.7 : 1) * (0.6 + rnd() * 0.8); v.hp = Math.max(0, v.hp - x); tell(g, i, 0, Math.max(1, Math.round(x))); } else tell(g, i, 0, -1); if (v.hp < 1) v.hp = 0; }
        for (const id of R.ga) { const q = S.npc[id]; if (q.hp <= 0 && q.act.k === 'luta') { const b = q.act.b; fall(id, { m: R.m, x: b[0], y: b[1] }, 'defendendo o portão ' + GATE[R.g]); R.ga = R.ga.filter((x) => x !== id); } }
        R.s = ++S.seq; if (!alive().length) return raidEnd(true); if (!R.ga.length && S.t - R.t0 > 60000) return raidEnd(false);
    }
    function raidEnd(win) {
        const R = S.raid; S.raid = null; S.seq++; const helped = Object.keys(R.by);
        for (const id of R.ga) { const q = S.npc[id]; q.luta = 0; q.plan = []; learn(q, 0.4); q.act.t1 = S.t; } for (const id of R.ga) if (win) { feel(id, 10, 'defendeu o portão'); if (S.npc[id].job === 'mercenario') { const c = Math.min(15, Math.max(0, S.tes - 60)); S.tes -= c; S.npc[id].c += c; } } for (const id of ids) { if (S.npc[id].luta) S.npc[id].luta = 0; if (S.npc[id].act.k === 'esconde') S.npc[id].act.t1 = Math.min(S.npc[id].act.t1, S.t + 3000 + rnd() * 6000); }
        if (win) say(helped.length ? 'Portão ' + GATE[R.g] + ' defendido, com a ajuda de ' + helped.slice(0, 3).join(', ') + '.' : 'Os guardas defenderam o portão ' + GATE[R.g] + '.', 'perigo');
        else { let q = 0; for (const k of FOODS) { const x = Math.min(S.prato[k], 2); S.prato[k] -= x; gone(k, x, 'saque'); q += x; } say('Os guardas caíram e os monstros levaram ' + q + ' pratos da taverna.', 'perigo'); }
        S.fimRaid = { by: helped.filter((u) => R.by[u] >= 0.1), win, id: R.id, mob: R.mob.length };
    }

    /* ---------- chuva ---------- a mesma da tela (vivoworld.rain): quem está à toa na rua corre para a taverna */
    function rain() { const w = wet(); if (w === !!S.wet) return; S.wet = w ? 1 : 0; S.seq++; if (!w) return; for (const id of ids) { const a = S.npc[id].act; if (a && !D.NPCS[id].fica && a.m === D.VILLAGE && LAZER.has(a.k)) cut(id, [{ vai: spot('taverna'), v: 120, k: 'corre', r: 'fugiu da chuva' }, { k: 'dentro', at: 'taverna_in', ate: a.t1, i: 'abrigo' }], false); else if (a && a.m === D.VILLAGE && a.k === 'come') a.t1 = Math.min(a.t1, S.t + 1500); } }
    /* o que se comenta na mesa: só coisa que aconteceu de verdade na vila */
    function gossip() {
        const c = {}, L = S.log.slice().reverse().filter((l) => S.t - l.t < DAY * 1.5 && l.k && (c[l.k] = (c[l.k] || 0) + 1) <= (l.k === 'perigo' ? 2 : 1)).slice(0, 5).map((l) => l.x), f = Object.keys(S.falta).filter((k) => S.falta[k] > 0); if (f.length) L.push('Está faltando ' + (D.RAW[f[0]] || D.DISH[f[0]]).n.toLowerCase() + ' na vila.');
        let hi = '', lo = ''; for (const k of [...FOODS, ...GEARS]) { if (S.idx[k] > 1.25 && (!hi || S.idx[k] > S.idx[hi])) hi = k; if (S.idx[k] < 0.85 && (!lo || S.idx[k] < S.idx[lo])) lo = k; } const nm = (k) => (D.DISH[k] || D.GEAR[k]).n; if (hi) L.push(nm(hi) + ' está custando ' + price(hi) + ' moedas. Que caro!'); if (lo) L.push(nm(lo) + ' está barato hoje.'); if (S.wet) L.push('Que chuva! Ainda bem que aqui é seco.'); return L.slice(0, 7);
    }

    /* ---------- relógio ---------- */
    function nextAt() { let t = (S.day + 1 - 0.35) * DAY; for (const id of ids) { const a = S.npc[id].act; if (!a) return S.t; if (a.t1 < t) t = a.t1; } if (S.raid && S.raid.prox < t) t = S.raid.prox; if (S.risk && S.risk < t) t = S.risk; if (world.rain && (S.wq || 0) < t) t = S.wq || S.t; if (S.cv) { const c = S.cv.ok ? S.cv.t3 : S.cv.t1; if (c < t) t = c; } return t; }
    function advance(now, max) {   // roda até now. max: quantos eventos no máximo nesta chamada
        let c = 0; if (S.pausa || !S.on) { const d = now - S.t; if (d > 0) shift(d); return 0; }
        while (c < (max || 1e9)) {
            const t = nextAt(); if (t > now) break; S.t = Math.max(S.t, t); c++;
            if (dayNo(S.t) > S.day) { S.day = dayNo(S.t); daily(); continue; }
            if (world.rain && (S.wq || 0) <= S.t) { S.wq = S.t + 20000; rain(); continue; } if (S.cv && (S.cv.ok ? S.cv.t3 : S.cv.t1) <= S.t) { if (S.cv.ok) S.cv = null; else { S.cv.ok = 1; caravan(!!S.cv.sos, totals(S).Coins > D.MONEY.total); } S.seq++; continue; }
            if (S.risk && S.risk <= S.t) { S.risk = 0; if (!S.raid) raidStart(pick(Object.keys(D.THREAT))); continue; } if (S.raid && S.raid.prox <= S.t) { raidStep(); continue; }
            for (const id of ids) { const n = S.npc[id]; if (n.act && n.act.t1 > S.t) continue; const a = n.act; if (a) { finish(id, a); if (a.back) { n.act = { k: 'dentro', m: a.back[0], a: [a.back[1], a.back[2]], b: [a.back[1], a.back[2]], t0: S.t, t1: S.t }; } } if (n.luta && S.raid) { start(id, 'luta', S.raid.m, [S.raid.x, S.raid.y], [S.raid.x + (S.raid.ga.indexOf(id) - 0.5) * 34, S.raid.y + 10], DAY, S.raid.id); continue; } next(id); break; }
        }
        if (now > S.t && nextAt() > now) S.t = now; return c;   // parou no limite: o resto fica para a próxima chamada, sem pular o tempo
    }
    /* servidor fora do ar por muito tempo (ou vila pausada): o mundo da vila continua de onde parou */
    function shift(d) { S.t += d; S.day = dayNo(S.t); for (const id of ids) { const a = S.npc[id].act; if (a) { a.t0 += d; a.t1 += d; } } if (S.raid) { S.raid.t0 += d; S.raid.prox += d; } if (S.risk) S.risk += d; if (S.wq) S.wq += d; if (S.cv) for (const k of ['t0', 't1', 't2', 't3']) S.cv[k] += d; for (const id of ids) { const n = S.npc[id]; for (const p of n.plan) if (p.ate) p.ate += d; if (n.vez) { n.vez.t0 += d; n.vez.t1 += d; } } for (const e of S.enc) { e.t += d; e.fim += d; } for (const c of S.campo) c.d = S.day - Math.min(2, Math.max(0, S.day - c.d)); for (const id of ids) S.npc[id].s = ++S.seq; }

    /* ---------- limites por conta e por guilda (24 h reais) ----------
       led = { conta: { g: guilda na hora, r: [[tipo, chave, n, t]] } }. A guilda soma o que os membros de agora compraram e o que foi comprado em nome dela */
    const live = (u, t) => { const l = S.led[u]; if (!l) return []; l.r = l.r.filter((e) => t - e[3] < HOUR24); if (!l.r.length) { delete S.led[u]; return []; } return l.r; };
    function used(kind, user, guild, members, t, key, here) { const f = (e) => e[0] === kind && (!key || e[1] === key) && (!here || !e[5] || e[5] === D.VILLAGE); let u = 0, g = 0; for (const e of live(user, t)) if (f(e)) u += e[2]; if (guild) for (const o of Object.keys(S.led)) { const mem = members.includes(o); for (const e of live(o, t)) if (f(e) && (mem || e[4] === guild)) g += e[2]; } return [u, g]; }
    const note = (user, kind, key, n, t, guild) => { (S.led[user] || (S.led[user] = { r: [] })).r.push([kind, key, n, t, guild || '', D.VILLAGE]); };
    const LIMV = { peca: 'pecasV', prato: 'pratosV', ganho: 'ganhoV' }, day = (kind, t) => { let c = 0; for (const o of Object.keys(S.led)) for (const e of live(o, t)) if (e[0] === kind) c += e[2]; return c; };   // contas soltas combinadas também param aqui
    /* o limite vale em cada cidade; somando o mundo todo, 2,5 vezes isso (o registro led é um só para todas as cidades) */
    const room = (kind, user, w, t, a, b, k) => { const [u, g] = used(kind, user, w.g, w.mem, t, k, 1), m = world.carga ? 2.5 : 1, [u2, g2] = used(kind, user, w.g, w.mem, t, k); return Math.max(0, Math.floor(Math.min(a - u, w.g ? b - g : 1e9, a * m - u2, w.g ? b * m - g2 : 1e9, rule(LIMV[kind]) * m - day(kind, t)))); };
    const left = (kind, user, w, t) => { const half = w.novo ? 0.5 : 1; return kind === 'peca' ? room('peca', user, w, t, Math.max(1, Math.floor((rule('pecas') + tier(user)) * half)), rule('pecasG')) : kind === 'prato' ? room('prato', user, w, t, Math.max(1, Math.floor((rule('pratos') + tier(user) * 5) * half)), rule('pratosG')) : room('ganho', user, w, t, rule('ganho') * half, rule('ganhoG')); };
    const tier = (user) => { const f = has(S.fama, user); return f >= 600 ? 3 : f >= 200 ? 2 : f >= 50 ? 1 : 0; };

    /* ---------- o jogador compra ---------- quote não muda nada; buy só é chamado depois de o servidor cobrar */
    const gearPrice = (v) => Math.round(price(v.i) + (v.up ? world.upCost(v.i, v.up) : 0));
    function quote(kind, key, qty, user, w, now) {
        if (kind === 'peca') { const v = S.shop.forja.vit.find((x) => x.id === key); if (!v) return { e: 'Essa peça já foi vendida.' }; const n = left('peca', user, w, now); if (n < 1) return { e: 'O ferreiro já vendeu tudo o que podia por hoje. Volte amanhã.', lim: 1 }; return { ok: 1, v, qty: 1, cost: gearPrice(v) }; }
        if (!own(D.DISH, key) || !(Number.isInteger(qty) && qty >= 1 && qty <= 100)) return { e: 'Pedido inválido.' }; const spare = Math.max(0, FOODS.reduce((a, k) => a + S.prato[k], 0) - D.RESERVE); if (S.prato[key] < 1) return { e: 'Esse prato acabou.' }; if (spare < 1) return { e: 'A comida que sobrou é dos moradores. Ajude com uma encomenda.' };
        const q = Math.min(qty, S.prato[key], spare, left('prato', user, w, now)); if (q < 1) return { e: 'O taverneiro já vendeu tudo o que podia por hoje. Volte amanhã.', lim: 1 }; if (q < qty) return { e: 'Agora dá para levar até ' + q + '.', max: q }; return { ok: 1, qty: q, cost: q * price(key) };
    }
    function buy(kind, key, q, user, w, now) { const s = kind === 'peca' ? 'forja' : 'taverna', sh = S.shop[s]; sh.c += q.cost; born('Coins', q.cost, 'jogador comprou'); if (kind === 'peca') { sh.vit.splice(sh.vit.indexOf(q.v), 1); gone(q.v.i, 1, 'jogador comprou'); } else { S.prato[key] -= q.qty; gone(key, q.qty, 'jogador comprou'); } note(user, kind, kind === 'peca' ? q.v.i : key, q.qty, now, w.g); sh.sold += q.cost; S.seq++; }
    /* o jogador entrega uma encomenda */
    function orderQuote(id, qty, user, w, now) {
        const e = S.enc.find((x) => x.id === id); if (!e || e.q < 1) return { e: 'Essa encomenda já foi completada.' }; if (!(Number.isInteger(qty) && qty >= 1 && qty <= 10000)) return { e: 'Quantidade inválida.' };
        const a = Math.max(1, Math.floor(e.tot * D.SHARE)) - has(e.by, user), b = w.g ? Math.max(1, Math.floor(e.tot * D.SHARE_G)) - has(e.g, w.g) : 1e9, c = Math.floor(left('ganho', user, w, now) / e.pay), q = Math.min(qty, e.q, Math.max(0, a), Math.max(0, b), c);
        if (q < 1) return { e: a < 1 ? 'Você já entregou a sua parte desta encomenda. Deixe um pouco para os outros.' : b < 1 ? 'A sua guilda já entregou a parte dela nesta encomenda.' : 'A vila já pagou o máximo de encomendas de hoje.', lim: 1 }; if (q < qty) return { e: 'Agora dá para entregar até ' + q + '.', max: q }; return { ok: 1, enc: e, qty: q, pay: q * e.pay };
    }
    function deliver(q, user, w, now) { const e = q.enc; e.q -= q.qty; e.cofre -= q.pay; gone('Coins', q.pay, 'encomenda paga ao jogador'); put(e.by, user, q.qty); if (w.g) put(e.g, w.g, q.qty); put(rawOf(e.i), e.i, q.qty); born(e.i, q.qty, 'jogador entregou'); note(user, 'ganho', e.i, q.pay, now, w.g); S.fama[user] = Math.min(1e6, has(S.fama, user) + Math.max(1, Math.round(q.qty * D.RAW[e.i].base / 5))); if (e.q < 1) { S.tes += e.cofre; S.enc = S.enc.filter((x) => x !== e); say('Encomenda completa: ' + e.tot + ' de ' + D.RAW[e.i].n + '. Obrigado, ' + Object.keys(e.by).slice(0, 3).join(', ') + '!', 'enc'); } S.seq++; }
    /* o jogador bate num invasor do portão (dano na escala da vida de verdade do bicho) */
    function hit(i, part, user) { const R = S.raid; if (!R || !(R.mob[i] > 0)) return false; R.mob[i] = Math.max(0, R.mob[i] - part * R.mx); if (R.mob[i] < 0.5) R.mob[i] = 0; R.by[user] = (R.by[user] || 0) + part; R.s = ++S.seq; if (!R.mob.some((h) => h > 0)) raidEnd(true); return true; }
    function killed(region, sp) { const r = S.eco[region]; if (r && own(r, sp)) r[sp] = Math.max(2, r[sp] - 1); }   // bicho caçado por jogador

    /* ---------- Admin ---------- */
    function admin(b) {
        const n = own(S.npc, b.npc) ? S.npc[b.npc] : null, q = int(b.q, -100000, 100000, 0);
        if (b.op === 'pausa') { S.pausa = b.v ? 1 : 0; say(S.pausa ? 'O Admin parou o tempo na vila.' : 'O tempo voltou a correr na vila.'); return 'pausa ' + S.pausa; }
        if (b.op === 'moedas' && q) { const o = n || (SHOPS.includes(b.npc) ? S.shop[b.npc] : null), d = Math.max(-(o ? o.c : S.tes), q); if (o) o.c += d; else S.tes += d; if (d > 0) born('Coins', d, 'Admin'); else gone('Coins', -d, 'Admin'); return 'moedas ' + d + ' em ' + (b.npc || 'cofre'); }
        if (b.op === 'item' && q && (own(D.RAW, b.i) || own(D.DISH, b.i))) { const o = own(D.DISH, b.i) ? S.prato : n ? n.bag : rawOf(b.i), d = Math.max(-has(o, b.i), q); o[b.i] = has(o, b.i) + d; if (!o[b.i] && o !== S.prato) delete o[b.i]; if (d > 0) born(b.i, d, 'Admin'); else gone(b.i, -d, 'Admin'); return b.i + ' ' + d; }
        if (b.op === 'peca' && own(D.GEAR, b.i)) { const sh = S.shop.forja; if (q > 0) { if (sh.vit.length >= 40) return ''; sh.vit.push({ i: b.i, up: 0, by: SMITH, t: S.t, id: ++S.rn }); born(b.i, 1, 'Admin'); } else { const i = sh.vit.findIndex((v) => v.i === b.i); if (i < 0) return ''; sh.vit.splice(i, 1); gone(b.i, 1, 'Admin'); } return b.i + (q > 0 ? ' +1' : ' -1'); }
        if (b.op === 'oficio' && n && D.SWAP.includes(n.job) && D.SWAP.includes(b.v)) { n.job = b.v; n.kit = D.TOOL[b.v]; n.tool = D.KIT[n.kit].usos; n.plan = []; n.sk = Math.min(n.sk, 5); say(who(b.npc) + ' agora é ' + D.JOBS[b.v].toLowerCase() + '.'); n.s = ++S.seq; return b.npc + ' -> ' + b.v; }
        if (b.op === 'cura' && n) { n.hp = 100; n.fome = 100; n.s = ++S.seq; return 'curou ' + b.npc; }
        if (b.op === 'saude' && n) { n.hp = clamp(int(b.v, 1, 100, 100), 1, 100); S.seq++; return 'saúde de ' + b.npc + ' = ' + n.hp; }
        if (b.op === 'caravana') { const r = caravan(true); cart(1, 1); return 'caravana ' + r.buy; }
        if (b.op === 'quadro') { board(8); S.seq++; return 'refez o quadro (' + S.enc.length + ' encomendas)'; }
        if (b.op === 'ataque' && !S.raid) { raidStart(own(D.THREAT, b.v) ? b.v : pick(Object.keys(D.THREAT))); return S.raid ? 'ataque ' + S.raid.g : 'ninguém no portão'; }
        if (b.op === 'bicho' && S.eco[b.r] && own(S.eco[b.r], b.i)) { S.eco[b.r][b.i] = clamp(S.eco[b.r][b.i] + q, 2, D.ECO[b.r].sp[b.i][0]); return b.i + ' em ' + b.r; }
        if (b.op === 'regra' && own(D.RULES, b.i) && Number.isFinite(Number(b.v))) { const R = D.RULES[b.i]; S.rule[b.i] = clamp(Number(b.v), R[1], R[2]); return b.i + ' = ' + S.rule[b.i]; }
        return '';
    }
        /* larga o que fazia e decide de novo (viagem marcada, chamado da cidade). Quem está ferido, lutando ou caído não */
    function repensa(id, why) { const n = S.npc[id], a = n.act; if (!a || ['briga', 'caido', 'luta', 'cura'].includes(a.k)) return false; if (WORKS.has(a.k)) work(id, a, clamp((S.t - a.t0) / Math.max(1, a.t1 - a.t0), 0, 1)); cut(id, [], false); n.plan = []; if (why) n.pr = why; return true; }
    /* sai da rua a serviço de outra frente (escolta, missão) até a hora marcada */
    function empresta(id, ate, why) { const n = S.npc[id]; repensa(id, why); const p = pos(n); n.plan = []; n.pr = why; n.act = { k: 'servico', m: '-', a: [p.x, p.y], b: [p.x, p.y], t0: S.t, t1: ate }; n.s = ++S.seq; }
    return { S, D, ev, M, J, empresta, born, gone, say, repensa, ficha, feel, jobOf, goods, hold, release, wound, win, missed, fall, help, cota, gossip, cart, who, advance, nextAt, price, want, ratio, stockOf, goalOf, gearPrice, quote, buy, orderQuote, deliver, hit, killed, admin, rule, tier, used, left, live, full, fome, board, caravan, raidStart, shift, power, audit: () => audit(S), totals: () => totals(S), frac: () => frac(S.t), place: now_pos };
}

/* estado lido do disco: o que estiver torto volta ao padrão, e a conta (base) recomeça dali */
function clean(d) {
    if (!isObj(d) || d.v !== 1 || !isObj(d.npc) || !isObj(d.shop) || !Number.isFinite(d.t)) return null;
    let mudou = 0; for (const id of Object.keys(D.NPCS)) if (!isObj(d.npc[id])) { d.npc[id] = novo(id); mudou = 1; }   // gente nova no mapa entra na cidade
    for (const id of Object.keys(D.NPCS)) { const n = d.npc[id]; if (!isObj(n) || !own(D.JOBS, n.job) || !Number.isFinite(n.c) || !isObj(n.bag)) return null; for (const k of Object.keys(n.bag)) if (!own(D.RAW, k) || !(n.bag[k] > 0)) delete n.bag[k]; if (!Array.isArray(n.plan)) n.plan = []; if (!isObj(n.act) || !Array.isArray(n.act.a) || !Array.isArray(n.act.b) || !Number.isFinite(n.act.t1)) { n.act = null; n.plan = []; } else if (n.act.k === 'briga' && !isObj(n.vez)) { n.act = null; n.plan = []; } MENTE.clean(n); for (const k of ['h0', 'h1']) if (n[k] && !(Array.isArray(n[k]) && n[k].length === 7 && Number.isFinite(n[k][0]))) delete n[k]; for (const p of n.plan) if (!isObj(p)) { n.plan = []; break; } if (n.bico && !(isObj(n.bico) && own(D.FAZ, n.bico.j))) delete n.bico; }
    for (const k of Object.keys(d.npc)) if (!own(D.NPCS, k)) { delete d.npc[k]; mudou = 1; } for (const s of SHOPS) { const sh = d.shop[s]; if (!isObj(sh) || !Number.isFinite(sh.c) || !isObj(sh.raw) || !Array.isArray(sh.vit)) return null; for (const k of Object.keys(sh.raw)) if (!own(D.RAW, k)) delete sh.raw[k]; sh.vit = sh.vit.filter((v) => isObj(v) && own(D.GEAR, v.i) && Number.isInteger(v.id)); }
    /* ataque no portão com a cidade redesenhada no meio: quem defendia pode não existir mais, e o portão pode ter mudado de lugar. O ataque acaba ali, sem vencedor */
    if (d.raid && (mudou || !isObj(d.raid) || !own(D.THREAT, d.raid.g) || !Array.isArray(d.raid.mob) || !Array.isArray(d.raid.ga) || !d.raid.ga.every((k) => own(D.NPCS, k)))) d.raid = null;
    if (!d.raid) for (const n of Object.values(d.npc)) { if (n.luta) n.luta = 0; if (n.act && n.act.k === 'luta') { n.act = null; n.plan = []; } }
    if (!isObj(d.prato) || !isObj(d.idx) || !isObj(d.eco) || !Array.isArray(d.enc) || !Array.isArray(d.campo) || !Number.isFinite(d.tes)) return null;
    for (const k of FOODS) if (!Number.isInteger(d.prato[k]) || d.prato[k] < 0) d.prato[k] = 0; for (const k of [...RAWS, ...FOODS, ...GEARS]) if (!Number.isFinite(d.idx[k])) d.idx[k] = 1; for (const k of Object.keys(d.idx)) if (!own(D.RAW, k) && !own(D.DISH, k) && !own(D.GEAR, k)) delete d.idx[k];
    /* bicho ou mata que não está mais em volta (mudou de mapa numa obra): sai da conta, e quem caçava lá escolhe de novo */
    for (const r of Object.keys(d.eco)) if (!own(D.ECO, r)) delete d.eco[r]; else if (isObj(d.eco[r])) for (const sp of Object.keys(d.eco[r])) if (!own(D.ECO[r].sp, sp)) delete d.eco[r][sp];
    for (const n of Object.values(d.npc)) { if (n.presa && !own(D.PREY, n.presa)) delete n.presa; if (n.reg && !own(D.ECO, n.reg)) delete n.reg;
        const foi = (h) => isObj(h) && 'sp' in h && (!own(D.PREY, h.sp) || ('r' in h && !(own(D.ECO, h.r) && own(D.ECO[h.r].sp, h.sp)))); if ((n.vez && foi(n.vez.i)) || (n.act && foi(n.act.i)) || n.plan.some((q) => foi(q.i))) { n.act = null; n.plan = []; delete n.vez; } }
    for (const r of Object.keys(D.ECO)) { if (!isObj(d.eco[r])) d.eco[r] = {}; for (const sp of Object.keys(D.ECO[r].sp)) if (!Number.isFinite(d.eco[r][sp])) d.eco[r][sp] = D.ECO[r].sp[sp][0] * 0.6; }
    for (const c of d.campo) if (!isObj(c) || !own(D.CROPS, c.c) || !Number.isFinite(c.d)) { c.c = Object.keys(D.CROPS)[0]; c.d = dayNo(d.t); }
    if (d.cv && !(isObj(d.cv) && ['t0', 't1', 't2', 't3'].every((k) => Number.isFinite(d.cv[k])))) d.cv = null;
    for (const k of ['rule', 'led', 'fama', 'falta']) if (!isObj(d[k])) d[k] = {}; if (!isObj(d.flow) || !isObj(d.flow.in) || !isObj(d.flow.out) || !isObj(d.base) || mudou) { d.refez = 1; d.flow = { in: {}, out: {} }; d.base = totals(d); } if (!Array.isArray(d.log)) d.log = []; if (!Array.isArray(d.hist)) d.hist = []; return d;
}
const L = { create, make, clean, audit, totals, D }; memo.set(D, L); return L;
}
module.exports = Object.assign({ lib, frac, dayNo, gearRecipe, SHOPS, SPEED, DAY }, lib(D0));
