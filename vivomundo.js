'use strict';
/* Dragonmoor — MUNDO VIVO: todas as cidades juntas e a mercadoria que anda entre elas. Não conhece rede nem jogador online.
   • Uma cidade = um estado e umas regras (vivosim.js) com as tabelas dela (vivocidades.js).
   • Cidade com jogador anda a cada segundo. As outras andam de uma vez só, a cada 45 s, uma por vez: mesma regra, sem ninguém para desenhar.
   • Comércio: quatro vezes por dia do jogo cada cidade olha o que sobra nela e o que falta nas outras. Valendo a viagem, o caravaneiro carrega, atravessa os mapas a pé, vende, compra o que falta em casa e volta.
     Carga e moeda em viagem ficam em T (viagens). auditoria() soma as cidades e a estrada: o que saiu de uma tem de estar na outra, na estrada ou no registro de perdas.
   • Estrada perigosa: assalto de verdade quando há jogador vendo (vivoluta.js); sem ninguém, sorteio pelo caminho. Escolta diminui o risco.
   viagem = { id, de, para, npc, quem, carga: { item: q }, moedas, paga, saiu, fase: 0 carrega | 1 ida | 2 volta, escolta, prazo } */
const SIM = require('./vivosim.js'), montar = require('./vivocidades.js'), createWorld = require('./vivoworld.js'), MENTE = require('./vivomente.js');
const DAY = SIM.DAY, SONO = 45000, FEIRA = DAY / 4, CARGA = 45, PASSO = 56, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

module.exports = function createMundo(o) {   // o: { world(), npcs(), items(), ver(), only: [cidades] | null, emit(ev, d) }
    const C = new Map(), emit = (ev, d) => { if (o.emit) o.emit(ev, d); }; let T = novoT(), vez = 0;
    function novoT() { return { v: 1, rn: 0, v0: {}, feira: 0, perdas: {}, fora: 0, rng: 7, led: {}, fama: {} }; }
    /* número de mudança: um só para o mundo, e cada cidade sabe qual foi a última dela (mud). Fama e registro de limites moram em T */
    let conta = 1; function liga(c, S) { conta = Math.max(conta, S.seq || 1); c.mud = conta; Object.defineProperty(S, 'seq', { get: () => conta, set: (v) => { conta = v > conta ? v : conta + 1; c.mud = conta; }, enumerable: true, configurable: true }); const f = T.fama[c.id] || (T.fama[c.id] = {}); for (const u of Object.keys(S.fama || {})) if (!own(f, u)) f[u] = S.fama[u]; for (const [k, v] of [['fama', f], ['led', T.led]]) Object.defineProperty(S, k, { value: v, enumerable: false, writable: true, configurable: true }); }
    const rnd = () => { let t = (T.rng = (T.rng + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const tabelas = () => { const all = montar(o.world(), o.npcs()), out = {}; for (const k of Object.keys(all)) if (!o.only || o.only.includes(k)) out[k] = all[k]; return out; };
    /* abre (ou reabre) as cidades. saved: { cidade: estado } */
    function abre(saved, t, w) {
        C.clear(); let refez = 0; T = isObj(w) && w.v === 1 && isObj(w.v0) && isObj(w.perdas) ? Object.assign(novoT(), w) : novoT(); if (!isObj(T.led)) T.led = {}; if (!isObj(T.fama)) T.fama = {}; const TB = tabelas(); let i = 0;
        for (const id of Object.keys(TB)) {
            const D = TB[id], lib = SIM.lib(D), W = createWorld({ world: o.world, ver: o.ver, items: o.items, npcs: o.npcs }, D), c = { id, D, W, lib, V: null, last: 0, fase: (i++ / Math.max(1, Object.keys(TB).length)) * SONO }; W.carga = { carrega: (npc) => carrega(c, npc), chega: (npc) => chegada(c, npc), casa: (npc) => casa(c, npc), perde: (npc, f) => assalto(c, npc, f), plano: (npc) => plano(c, npc) };
            let S = saved && own(saved, id) ? lib.clean(saved[id]) : null; if (!S || S.refez) refez = 1; if (S) delete S.refez; if (!S) S = lib.create(W, (t / 1000 + MENTE.hash(id)) >>> 0, t - DAY); c.novo = !(saved && own(saved, id)); liga(c, S); c.V = lib.make(W, S); C.set(id, c);
        }
        for (const k of Object.keys(T.v0)) { const v = T.v0[k]; if (!isObj(v) || !C.has(v.de) || !C.has(v.para) || !isObj(v.carga)) delete T.v0[k]; } for (const c of C.values()) for (const n of Object.keys(c.V.S.npc)) { const q = c.V.S.npc[n]; if (q.vg && !own(T.v0, q.vg)) { delete q.vg; q.plan = []; } } conta++; for (const c of C.values()) c.nasc = conta; if (refez || !T.base) T.base = somas(); return C;
    }
    const cidade = (id) => C.get(id), acha = (npc) => { for (const c of C.values()) { const i = own(c.D.COD, npc) ? c.D.COD[npc] : npc; if (own(c.V.S.npc, i)) { c.achou = i; return c; } } return null; };   // aceita o código do fio ou o id; o id fica em c.achou
    /* ---------- relógio ---------- acordadas: cidades com jogador. Devolve quantos eventos rodou */
    function tick(t, acordadas, max) {
        let n = 0; const L = [...C.values()]; for (const c of L) if (acordadas && acordadas.has(c.id)) { n += c.V.advance(t, 400); c.last = t; }
        const S = L.filter((c) => t - c.last >= SONO + (c.last ? 0 : c.fase)).sort((a, b) => a.last - b.last).slice(0, max || 1); for (const c of S) { n += c.V.advance(t, 250); if (c.V.nextAt() > t || c.V.S.pausa) c.last = t; }   // atrasada: continua no próximo segundo
        if (t - T.feira >= FEIRA / Math.max(1, C.size)) { T.feira = t; const c = L[vez++ % L.length]; if (c && !c.V.S.pausa) feira(c); } return n;
    }
    /* tudo até t, sem fatiar (simulador e testes) */
    function vive(t) { for (const c of C.values()) { c.V.advance(t); c.last = t; } }

    /* ============================ ESTRADA ============================ */
    const porta = (c) => c.W.place('taverna', 0) || { m: c.id, x: 600, y: 600 }, dists = new Map(); let dver;
    function rota(a, b) {   // distância e perigo do caminho a pé entre duas cidades
        const v = o.ver(); if (v !== dver) { dver = v; dists.clear(); } const k = a.id + '>' + b.id; let r = dists.get(k); if (r) return r; const L = a.W.legs(porta(a), porta(b)); let d = 0, ruim = 0; for (const l of L) { d += Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) * 1.3; if (!C.has(l.m) && l.m !== a.id && l.m !== b.id) ruim += perigo(l.m); } r = { s: Math.round(d / PASSO), mapas: L.map((l) => l.m), perigo: ruim, ok: L.length > 1 || a.id === b.id }; dists.set(k, r); return r;
    }
    const perigos = new Map(); function perigo(m) { if (perigos.has(m)) return perigos.get(m); const M = o.world()[m], N = o.npcs(); let x = 0; for (const e of (M && M.entities) || []) if (e && e.type === 'enemy' && N[e.dbKey] && N[e.dbKey].behavior === 'aggressive') x++; x = Math.min(1, x / 14); perigos.set(m, x); return x; }
    /* o que vale levar de a para b agora */
    const vindo = (b, k) => Object.values(T.v0).reduce((s, v) => s + (v.para === b.id && v.fase < 2 && v.carga[k] ? v.carga[k] : 0) + (v.de === b.id && v.fase === 2 && v.carga[k] ? v.carga[k] : 0), 0);
    const nasBolsas = (b, k) => (b.D.PRODUZ.includes(k) ? Object.values(b.V.S.npc).reduce((s, n) => s + (n.bag[k] || 0), 0) : 0);   // o que a gente de lá já trouxe e ainda não vendeu
    function negocio(a, b, max, bolso) {
        const A = a.V, B = b.V, L = []; for (const k of Object.keys(a.D.RAW)) { if (!own(b.D.RAW, k)) continue; const sobra = Math.floor(A.stockOf(k) - A.goalOf(k) * (a.D.PRODUZ.includes(k) ? 0.7 : 1.1)), falta = Math.floor(B.goalOf(k) * (b.D.PRODUZ.includes(k) ? 0.7 : 1.1) - B.stockOf(k) - vindo(b, k) - nasBolsas(b, k)); if (sobra < 1 || falta < 1) continue; const r = B.ratio(k), pa = A.price(k), pb = B.price(k), g = pb * (r < 0.35 ? 1.5 : 1) - pa * 0.8; if (r > 0.8 || g <= 0) continue; L.push({ k, q: Math.min(sobra, falta), g, pa, pb, r }); }
        L.sort((x, y) => y.g * y.q - x.g * x.q || (x.k < y.k ? -1 : 1)); const carga = {}; let left = max, valor = 0, ganho = 0, custo = 0, urg = 0; for (const l of L.slice(0, 5)) { let q = Math.min(l.q, left, Math.ceil(max * 0.6)); if (bolso !== undefined) q = Math.min(q, Math.floor((bolso - custo) / l.pa)); if (q < 1) continue; carga[l.k] = q; left -= q; valor += q * l.pb; ganho += q * l.g; custo += q * l.pa; if (l.r < 0.3) urg = 1; if (left < 1) break; }
        return { carga, valor, ganho, custo, urgente: urg, itens: Object.keys(carga) };
    }
    function rotas(id) {
        const L = [], from = id ? [C.get(id)].filter(Boolean) : [...C.values()]; for (const a of from) for (const b of C.values()) { if (a === b) continue; const R = rota(a, b); if (!R.ok) continue; const g = negocio(a, b, CARGA); if (!g.itens.length) continue; const k = g.itens[0]; L.push({ de: a.id, para: b.id, carga: g.carga, valor: g.valor, paga: Math.max(8, Math.round(Math.min(g.valor * 0.3, 40 + R.s * 0.12))), porque: b.D.NAME + ' está sem ' + b.D.RAW[k].n.toLowerCase(), urgente: g.urgente, segundos: R.s, perigo: +R.perigo.toFixed(2), nota: g.ganho * (g.urgente ? 1.6 : 1) / (R.s + 90) }); } return L.sort((x, y) => y.nota - x.nota);
    }
    const nomes = (c, carga) => { const K = Object.keys(carga); return K.slice(0, 2).map((k) => c.D.RAW[k].n.toLowerCase()).join(' e ') + (K.length > 2 ? ' e mais' : ''); };
    /* o caravaneiro da cidade parte, se houver viagem que valha */
    function feira(a) {
        if (T.fora) return; const S = a.V.S; for (const id of Object.keys(a.D.NPCS)) { const n = S.npc[id]; if (n.job !== 'caravaneiro' || a.D.NPCS[id].fica || n.vg || n.hp < 55 || n.emp || !n.act || n.act.k === 'caido' || n.act.k === 'briga') continue; const f = a.V.frac(); if (f < 0.22 || f > 0.7) continue;
            const r = rotas(a.id).find((x) => x.nota > 0.07 || (x.urgente && x.nota > 0.02)); if (!r) return; const v = { id: ++T.rn, de: a.id, para: r.para, npc: id, quem: a.id + '/' + id, carga: r.carga, moedas: 0, saiu: Math.round(S.t), fase: 0, escolta: 0, propria: 1 }; T.v0[v.id] = v; n.vg = v.id; a.V.repensa(id, 'leva ' + nomes(a, r.carga) + ' para ' + C.get(r.para).D.NAME); return; }
    }
    /* os passos da viagem, a partir da fase em que ela está */
    function plano(c, id) {
        const n = c.V.S.npc[id], v = T.v0[n.vg]; if (!v) { delete n.vg; return []; } const b = C.get(v.para), P = porta(b), H = porta(c), r = v.fase < 2 ? 'leva ' + nomes(c, v.carga) + ' para ' + b.D.NAME : 'volta de ' + b.D.NAME + (Object.keys(v.carga).length ? ' com ' + nomes(b, v.carga) : '');
        if (v.fase === 0) return [{ to: 'forja' }, { k: 'dentro', at: 'forja_in', dur: 0.02, i: 'carga', r: 'carrega a carroça' }, { carga: 'carrega' }]; if (v.fase === 1) return [{ vai: { m: P.m, x: P.x + 40, y: P.y + 30 }, k: 'viaja', v: PASSO, r }, { k: 'negocia', dur: 0.03, r: 'negocia em ' + b.D.NAME }, { carga: 'chega' }]; return [{ vai: { m: H.m, x: H.x + 40, y: H.y + 30 }, k: 'viaja', v: PASSO, r }, { k: 'negocia', dur: 0.015, r: 'descarrega a carroça' }, { carga: 'casa' }];
    }
    const tira = (c, k, q, why) => { const S = c.V.S, raw = S.shop[c.D.RAW[k].shop].raw, x = Math.min(q, Math.floor(raw[k] || 0)); if (x < 1) return 0; raw[k] -= x; if (raw[k] <= 0) delete raw[k]; c.V.gone(k, x, why || 'comércio'); return x; }, poe = (c, k, q, why) => { if (q < 1) return; const raw = c.V.S.shop[c.D.RAW[k].shop].raw; raw[k] = (raw[k] || 0) + q; c.V.born(k, q, why || 'comércio'); };
    function carrega(c, id) { const n = c.V.S.npc[id], v = T.v0[n.vg]; if (!v || v.fase) return; for (const k of Object.keys(v.carga)) { const q = tira(c, k, v.carga[k]); if (q) v.carga[k] = q; else delete v.carga[k]; } if (!Object.keys(v.carga).length) { delete T.v0[v.id]; delete n.vg; return; } v.fase = 1; n.fome = Math.max(n.fome, 85); c.V.say(c.V.who(id) + ' partiu para ' + C.get(v.para).D.NAME + ' com ' + nomes(c, v.carga) + '.', 'caravana'); emit('caravana', { id: v.id, de: v.de, para: v.para, estado: 'saiu' }); c.V.S.seq++; }
    /* a cidade compra a carga: a loja paga o preço do dia; o que ela não pode pagar o cofre cobre, e o que sobrar volta */
    function vende(b, v) { const S = b.V.S; let tot = 0; for (const k of Object.keys(v.carga)) { if (!own(b.D.RAW, k)) continue; const sh = S.shop[b.D.RAW[k].shop], p = b.V.price(k), livre = Math.max(0, Math.floor(sh.c - b.D.MONEY.float[b.D.RAW[k].shop] * 0.3)), fundo = livre + Math.max(0, S.tes - 150), q = Math.min(v.carga[k], Math.floor(fundo / p)); if (q < 1) continue; const c0 = Math.min(livre, q * p); sh.c -= c0; S.tes -= q * p - c0; b.V.gone('Coins', q * p, 'comércio'); tot += q * p; poe(b, k, q); v.carga[k] -= q; if (v.carga[k] < 1) delete v.carga[k]; S.falta[k] = 0; } return tot; }
    function chegada(c, id) {
        const n = c.V.S.npc[id], v = T.v0[n.vg]; if (!v || v.fase !== 1) return; const b = C.get(v.para); if (rnd() < rota(c, b).perigo * 0.05 * (v.escolta ? 0.3 : 1)) assalto(c, id, 0.3 + rnd() * 0.3); const txt = nomes(c, v.carga) || 'pouca coisa', ganhou = vende(b, v); v.moedas += ganhou; b.V.say('Chegou uma caravana de ' + c.D.NAME + ' com ' + txt + '.', 'caravana'); b.V.S.seq++; emit('caravana', { id: v.id, de: v.de, para: v.para, estado: 'chegou' });
        const g = negocio(b, c, CARGA - Object.values(v.carga).reduce((x, y) => x + y, 0), Math.floor(v.moedas * 0.9)); for (const k of g.itens) { const p = b.V.price(k), q = tira(b, k, g.carga[k]); if (!q) continue; v.moedas -= q * p; b.V.S.shop[b.D.RAW[k].shop].c += q * p; b.V.born('Coins', q * p, 'comércio'); v.carga[k] = (v.carga[k] || 0) + q; } v.fase = 2;
    }
    function casa(c, id) { const n = c.V.S.npc[id], v = T.v0[n.vg]; if (!v || v.fase !== 2) return; const S = c.V.S, txt = Object.keys(v.carga).length ? ' com ' + nomes(c, v.carga) : ''; for (const k of Object.keys(v.carga)) if (own(c.D.RAW, k)) poe(c, k, v.carga[k]); else T.perdas[k] = (T.perdas[k] || 0) + v.carga[k]; const m = Math.floor(v.moedas), seu = Math.min(m, Math.floor(m * 0.12) + 4), x = Math.floor((m - seu) / 2); c.V.born('Coins', m, 'comércio'); n.c += seu; S.shop.forja.c += x; S.shop.taverna.c += m - seu - x; delete T.v0[v.id]; delete n.vg; n.fome = Math.max(n.fome, 60); c.V.say(c.V.who(id) + ' voltou de ' + C.get(v.para).D.NAME + txt + '.', 'caravana'); c.V.feel(id, m > 20 ? 10 : 2, 'a viagem a ' + C.get(v.para).D.NAME + ' rendeu'); emit('caravana', { id: v.id, de: v.de, para: v.para, estado: 'voltou' }); }
    /* perdeu parte da carga na estrada */
    function assalto(c, id, f) { const n = c.V.S.npc[id], v = T.v0[n.vg]; if (!v || !v.fase) return 0; let q = 0; for (const k of Object.keys(v.carga)) { const x = Math.ceil(v.carga[k] * f); v.carga[k] -= x; if (v.carga[k] < 1) delete v.carga[k]; T.perdas[k] = (T.perdas[k] || 0) + x; q += x; } if (q) { c.V.say(c.V.who(id) + ' sofreu um ataque na estrada e perdeu parte da carga.', 'perigo'); c.V.feel(id, -12, 'perdeu carga na estrada', 'raiva'); emit('caravana', { id: v.id, de: v.de, para: v.para, estado: 'atacada', perdeu: q }); } return q; }

    /* ============================ PARA A FRENTE DAS CARAVANAS ============================ */
    function embarca(p) {
        if (!isObj(p) || !C.has(p.de) || !C.has(p.para) || p.de === p.para || !isObj(p.carga)) return { ok: 0, erro: 'Viagem inválida.' }; const a = C.get(p.de), b = C.get(p.para), R = rota(a, b); if (!R.ok) return { ok: 0, erro: 'Não há caminho até lá.' }; const quem = String(p.quem || ''); if (quem.startsWith('conta:') && Object.values(T.v0).filter((v) => v.quem === quem).length >= 1) return { ok: 0, erro: 'Já existe uma carga com você.' };
        const g = negocio(a, b, CARGA), carga = {}; for (const k of Object.keys(p.carga)) { const q = Math.min(Math.floor(p.carga[k]), g.carga[k] || 0); if (q > 0) { const x = tira(a, k, q); if (x) carga[k] = x; } } if (!Object.keys(carga).length) return { ok: 0, erro: 'Essa carga não vale mais a viagem.' };
        const valor = Object.keys(carga).reduce((s, k) => s + carga[k] * b.V.price(k), 0), paga = Math.min(Math.max(8, Math.round(Math.min(valor * 0.3, 40 + R.s * 0.12))), Math.max(0, Math.floor(b.V.S.tes - 60))), v = { id: ++T.rn, de: a.id, para: b.id, quem, carga, moedas: 0, paga, saiu: Math.round(a.V.S.t), fase: 1, escolta: p.escolta ? 1 : 0, prazo: Math.round(a.V.S.t + (R.s * 3 + 600) * 1000) }; T.v0[v.id] = v;
        b.V.S.tes -= paga; b.V.gone('Coins', paga, 'frete separado'); a.V.say((quem.startsWith('conta:') ? quem.slice(6) : 'Uma caravana') + ' partiu para ' + b.D.NAME + ' com ' + nomes(a, carga) + '.', 'caravana'); return { ok: 1, id: v.id, carga: Object.assign({}, carga), paga, prazo: v.prazo, segundos: R.s };
    }
    function chega(id, x) {
        const v = T.v0[id]; if (!v || v.propria) return { ok: 0, erro: 'Viagem desconhecida.' }; const a = C.get(v.de), b = C.get(v.para), P = isObj(x) && isObj(x.perdeu) ? x.perdeu : {}; let tot = 0, foi = 0; for (const k of Object.keys(v.carga)) { tot += v.carga[k]; const q = clamp(Math.floor(P[k] || 0), 0, v.carga[k]); if (q) { v.carga[k] -= q; T.perdas[k] = (T.perdas[k] || 0) + q; } if (v.carga[k] < 1) delete v.carga[k]; else foi += v.carga[k]; }
        const entregue = Object.assign({}, v.carga), m = vende(b, v); if (m) { a.V.S.tes += m; a.V.born('Coins', m, 'comércio'); } for (const k of Object.keys(v.carga)) T.perdas[k] = (T.perdas[k] || 0) + v.carga[k]; const paga = Math.floor(v.paga * (tot ? foi / tot : 0)); if (v.paga > paga) { b.V.S.tes += v.paga - paga; b.V.born('Coins', v.paga - paga, 'frete separado'); } delete T.v0[id]; b.V.say('Chegou carga de ' + a.D.NAME + (v.quem.startsWith('conta:') ? ', trazida por ' + v.quem.slice(6) : '') + '.', 'caravana'); emit('caravana', { id, de: v.de, para: v.para, estado: 'chegou' }); return { ok: 1, entregue, paga };
    }
    function perde(id, why) { const v = T.v0[id]; if (!v || v.propria) return { ok: 0 }; for (const k of Object.keys(v.carga)) T.perdas[k] = (T.perdas[k] || 0) + v.carga[k]; const b = C.get(v.para); b.V.S.tes += v.paga; b.V.born('Coins', v.paga, 'frete separado'); b.V.say('Uma caravana para ' + b.D.NAME + ' não chegou' + (why ? ': ' + String(why).slice(0, 60) : '') + '.', 'perigo'); delete T.v0[id]; emit('caravana', { id, de: v.de, para: v.para, estado: 'perdida' }); return { ok: 1 }; }
    const viagens = () => Object.values(T.v0).map((v) => ({ id: v.id, de: v.de, para: v.para, carga: Object.assign({}, v.carga), quem: v.quem, escolta: v.escolta || 0, saiu: v.saiu, fase: ['carrega', 'ida', 'volta'][v.fase], chegaEm: Math.round(v.saiu + rota(C.get(v.de), C.get(v.para)).s * (v.fase === 2 ? 2 : 1) * 1000), propria: v.propria || 0 }));

    /* ============================ CONTAS ============================ cada cidade fecha a dela; e o que saiu para o comércio está em outra cidade, na estrada ou perdido */
    function somas() {   // saiu de umas - entrou em outras - está na estrada - perdeu-se. Só muda quando uma cidade recomeça a conta (T.base guarda o ponto de partida)
        const sum = {}, add = (k, x) => { if (x) sum[k] = (sum[k] || 0) + x; }; for (const c of C.values()) { const f = c.V.S.flow; for (const k of Object.keys(f.out)) add(k, f.out[k]['comércio'] || 0); for (const k of Object.keys(f.in)) add(k, -(f.in[k]['comércio'] || 0)); } for (const v of Object.values(T.v0)) { if (v.fase) for (const k of Object.keys(v.carga)) add(k, -v.carga[k]); add('Coins', -v.moedas); } for (const k of Object.keys(T.perdas)) add(k, -T.perdas[k]); return sum;
    }
    function auditoria() {
        const bad = {}; for (const c of C.values()) { const a = c.V.audit(); if (Object.keys(a).length) bad[c.id] = a; } const x = somas(), B = T.base || {}, e = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(B)])) { const d = Math.round(((x[k] || 0) - (B[k] || 0)) * 1000) / 1000; if (d) e[k] = d; } if (Object.keys(e).length) bad.estrada = e; return bad;
    }
    return { C, abre, cidade, acha, tabelas, nomes, tick, vive, feira, rota, rotas, negocio, embarca, chega, perde, viagens, auditoria, caravanas: (x) => { T.fora = x === 'fora' ? 1 : 0; }, get T() { return T; }, SONO };
};
