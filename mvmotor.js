'use strict';
/* Dragonmoor — MISSÕES VIVAS: as regras. O dia de cada NPC vira pensamentos, os pensamentos viram humor, e o motivo mais forte vira pedido.
   • vida(k): o que aconteceu com o NPC neste turno (1 h real), o que ele sente e por quê. De onde vem, nesta ordem: o que o Admin forçou, fato de verdade da vila viva (o.morador), o diário dele.
     O diário é sorteio com semente (NPC + turno): não ocupa memória, não gasta nada parado e é o mesmo para todos. Bichos, lugares, amigos e faltas são os do mapa de verdade.
   • Coisa de cidade inteira (ataque, caravana, falta) só entra se aconteceu mesmo: vila viva, fato() das outras frentes, abates dos jogadores, ou quando os produtores da cidade falharam.
   • oferta(k, jogador): no máximo 2 jeitos de ajudar, que cabem no nível dele. Fixos no turno: pedir de novo dá o mesmo.
   • O jogador muda o NPC: conversa, presente e missão feita mexem no humor (de todos ou só com ele), e o laço fica guardado.
   Não conhece rede nem mochila: quem cobra e paga é mvsrv.js. Tabelas em mvdata.js, falas em mvfatos.js e mvvoz.js. */
const D = require('./mvdata.js'), F = require('./mvfatos.js'), VZ = require('./mvvoz.js'), P = require('./mvpt.js'), PF = require('./public/mvperfil.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hash = PF.hash, h01 = (s) => { let x = hash(s); x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return ((x ^ (x >>> 15)) >>> 0) / 4294967296; };
const T = D.TURNO, DAY24 = 86400000, IDS = 6000;
/* fatos que têm cara própria, qualquer que seja o jeito da pessoa */
const CARA = { ferida: 'ferido', doente: 'doente', fome: 'faminto', medo: 'assustado', cansaco: 'cansado', noite: 'cansado', sono: 'cansado', galeria: 'assustado', roubo: 'irritado', encomenda: 'apressado', correria: 'apressado', grave: 'preocupado', perdido: 'preocupado', sumiu: 'preocupado', saudade: 'triste', duvida: 'triste', sozinho: 'triste', briga: 'triste', parceiro: 'triste', contas: 'preocupado', bicho: 'preocupado', lobos: 'preocupado', suspeito: 'preocupado' };
const novo = (seed) => ({ v: 1, seed: (seed >>> 0) || 1, ids: [], rel: {}, fam: {}, at: {}, led: {}, res: {}, marca: {}, abate: {}, rule: {}, off: {}, forca: {}, fatos: [], log: [], rn: 0 });

module.exports = function createMotor(W, S, o) {   // W: mvmundo.js · S: estado · o: { now, morador(c), cidade(mapa), chuva(mapa), nivel(user), sk(user, perícia), guilda(user) -> [id, membros], novato(user) }
    const ids = new Map(S.ids.map((k, i) => [k, i])), idx = (k) => { if (ids.has(k)) return ids.get(k); if (S.ids.length >= IDS) return -1; S.ids.push(k); ids.set(k, S.ids.length - 1); return S.ids.length - 1; };
    const now = () => o.now(), rule = (k) => (own(S.rule, k) ? S.rule[k] : D.REGRAS[k][0]), turno = (k, t) => Math.floor((t + hash('t' + k) % T) / T), fimTurno = (k, t) => (turno(k, t) + 1) * T - hash('t' + k) % T, R = (s) => h01(S.seed + '|' + s), pick = (l, s) => l[Math.floor(R(s) * l.length)];
    const IT = {}, item = (n) => IT[n] || (IT[n] = P.item(o.label ? o.label(n) : n, D.ITENS[n])), mobs = new Map(), mob = (sp) => { let m = mobs.get(sp); if (!m) mobs.set(sp, m = P.mob(o.mobName(sp) || sp)); return m; };
    let memo = new Map(), memoV = -1, ver = 1; const bump = () => { ver++; memo.clear(); }, cache = (key, fn) => { const v = W.get(); if (memoV !== v) { memo.clear(); memoV = v; } if (memo.has(key)) return memo.get(key); if (memo.size > 6000) memo.clear(); const r = fn(); memo.set(key, r); return r; };

    /* ---------- o que os jogadores fizeram no mundo ---------- abate[mapa] = [dia do jogo, quantos hoje, quantos ontem] */
    const dia = (t) => Math.floor(t / D.DAY); function abater(map) { const d = dia(now()), a = S.abate[map] || (S.abate[map] = [d, 0, 0]); if (a[0] !== d) { a[2] = d - a[0] === 1 ? a[1] : 0; a[1] = 0; a[0] = d; } a[1]++; }
    const limpo = (map, t) => { const a = S.abate[map], d = dia(t); return !!a && (d === a[0] ? a[1] + a[2] : d - a[0] === 1 ? a[1] : 0) >= 25; };
    /* ---------- fatos trazidos pelas outras frentes ---------- { cidade, tipo: ataque|defesa|caravana|perdida|fome|material, sp, item, quem, horas } */
    function fato(f) { if (!isObj(f) || !own(F.CIDADE, f.tipo) || typeof f.cidade !== 'string') return false; const t = now(); S.fatos = S.fatos.filter((x) => x.ate > t && !(x.cidade === f.cidade && x.tipo === f.tipo)); S.fatos.push({ cidade: f.cidade, tipo: f.tipo, sp: typeof f.sp === 'string' ? f.sp : '', item: typeof f.item === 'string' ? f.item : '', t, ate: t + clamp(Number(f.horas) || 1, 0.1, 24) * 3600000 }); if (S.fatos.length > 60) S.fatos.shift(); bump(); return true; }

    /* ============================ O DIA ============================ */
    const wild = (map) => W.near(map, 2).filter(([m]) => Object.keys(W.get().mobs[m] || {}).length >= 2 && W.at(m).length < 5 && W.res(m).home.length > 3), cityMates = (c) => cache('cm|' + W.city(c.map), () => { const city = W.city(c.map), out = []; for (const [m] of W.near(city, 1)) if (W.city(m) === city) for (const x of W.at(m)) if (!x.pf.fora && !x.vv && !(x.ord > 5)) out.push(x); return out; });
    function amigo(c, pref, s) { const am = !pref && o.amigo && W.npc(o.amigo(c)); if (am && am.k !== c.k && !am.pf.fora) return am; const L = cityMates(c).filter((x) => x.k !== c.k && x.dbKey !== c.dbKey), A = pref ? pref.split('|').reduce((r, q) => (r.length ? r : L.filter((x) => x.pf.of === q)), []) : []; return A.length ? pick(A, s) : L.length ? pick(L, s) : null; }
    function longe(c, s) { const from = W.city(c.map), L = cache('lg|' + from, () => { const out = [], seen = new Set([from]); for (const [m, d] of W.near(from, 7)) { if (d < 1 || W.city(m) !== m || seen.has(m) || W.people(m) < 5 || /^castelo/.test(m)) continue; seen.add(m); out.push([m, d]); if (out.length >= 3) break; } return out; }); if (!L.length) return null; const [m, d] = pick(L, s + 'c'), G = W.at(m).filter((x) => !x.pf.fora && !x.vv && x.ord < 2); const A = G.filter((x) => x.pf.of === c.pf.of), B = A.length ? A : G.filter((x) => x.pf.of !== 'guarda' && x.pf.of !== 'crianca'); return G.length ? { c: pick(B.length ? B : G, s + 'n'), d } : null; }
    /* bicho do fato: o mesmo para todos, puxado para os mais fracos da região */
    function fera(c, classes, s) { const L = W.prey(c.map, 200, classes).sort((a, b) => a.lv - b.lv || (a.sp < b.sp ? -1 : 1)); if (!L.length) return null; return L[Math.floor(Math.pow(R(s), 1.5) * L.length)]; }
    /* o fato do turno, sem olhar para a cidade: { ev, of: do ofício?, e: linha da tabela, x: { sp, map, a: amigo } } */
    function fatoDe(c, tn) {
        return cache('ft|' + c.k + '|' + tn, () => {
            const s = c.k + '|' + tn, fc = S.forca[c.k]; let ev = '', src = ''; const E1 = F.OFICIO[c.pf.of] || F.OFICIO.morador, ok = (e, id) => { if (o.medido && o.medido(c, E1 !== F.GERAL && own(E1, id) && E1[id] === e ? 'of' : 'ge', id)) return false; const q = e[4]; if (!q.sp) return true; const b = fera(c, q.sp, s + id); return !!b && !(e[0] < 0 && limpo(b.map, now())); };
            if (fc && (own(E1, fc.ev) || own(F.GERAL, fc.ev))) { ev = fc.ev; src = own(E1, ev) ? 'of' : 'ge'; }
            else {
                if (R(s + 'mov') >= rule('movimento') * (c.ord > 3 ? 0.25 : 1)) return null; const ge = R(s + 'ge') < 0.27, A = Object.entries(ge ? F.GERAL : E1), n0 = Math.floor(R(c.k + '|' + (tn - 1) + 'ev') * A.length), n = Math.floor(R(s + 'ev') * A.length);
                for (let i = 0; i < A.length; i++) { const j = (n + i + (n === n0 && A.length > 1 ? 1 : 0)) % A.length; if (ok(A[j][1], A[j][0])) { ev = A[j][0]; src = ge ? 'ge' : 'of'; break; } } if (!ev) return null;
            }
            return veste(c, ev, src, s);
        });
    }
    function veste(c, ev, src, s, x0) { const e = (src === 'of' ? F.OFICIO[c.pf.of] : F.GERAL)[ev]; if (!e) return null; const q = e[4], x = Object.assign({}, x0), a = x.a ? W.npc(x.a) : amigo(c, q.com, s + 'am'); if (a) x.a = a.k; if (q.sp && !x.sp) { const b = fera(c, q.sp, s + ev); if (b) { x.sp = b.sp; x.map = b.map; } } if (!x.map) { const w = wild(c.map).filter((m) => m[1] > 0 || W.at(m[0]).length < 5); if (w.length) x.map = w[Math.floor(R(s + 'mp') * Math.min(2, w.length))][0]; } return { ev, src, e, x, s, dono: c.k }; }

    /* a cidade agora: só o que é verdade */
    const RUIM = { cacador: ['nada', 'ferida', 'arco'], pescador: ['vazia', 'rasgou'], lavrador: ['praga', 'seca', 'ovos'], pastor: ['sumiu', 'lobos'], cozinha: ['farinha', 'queimou', 'ratos'] }, FALTA = { cacador: 'Raw Meat', pescador: 'Raw Fish', lavrador: 'Potato', pastor: 'Wool', cozinha: 'Bread' };
    function cidade(city, t) {
        const q = Math.floor(t / 120000); return cache('cd|' + city + '|' + q, () => {
            const real = o.cidade ? o.cidade(city) : null, out = [], have = new Set(), add = (tipo, x) => { if (!have.has(tipo)) { have.add(tipo); out.push(Object.assign({ tipo }, x)); } }; for (const f of real || []) if (own(F.CIDADE, f.tipo)) add(f.tipo, f); for (const f of S.fatos) if (f.cidade === city && f.ate > t) add(f.tipo, f);
            const prod = real ? [] : (W.at(city) || []).filter((c) => own(RUIM, c.pf.of) && !c.vv && !c.pf.fora); let bad = [], n = 0; for (const c of prod) { n++; const f = fatoDe(c, turno(c.k, t)); if (f && RUIM[c.pf.of].includes(f.ev) && !resolvido(c.k, turno(c.k, t))) bad.push(c); } if (n >= 2 && bad.length >= 2 && bad.length / n >= 0.6) add('fome', { item: FALTA[bad[0].pf.of] });
            for (const [m, d] of W.near(city, 2)) if (d && limpo(m, t)) { add('limpa', { map: m }); break; } if (o.chuva && o.chuva(city)) add('chuva', {}); return out;
        });
    }
    const resolvido = (k, tn) => { const r = S.res[k]; return !!r && r.t === tn && r.by.length >= rule('vagas'); };
    const quando = (t0, t) => { const h = (t - t0) / 3600000; return !Number.isFinite(h) || h < 0.4 ? 'agora há pouco' : h < 3 ? 'há pouco tempo' : h < 14 ? 'hoje' : 'ontem'; };

    /* a vida do NPC agora. u: jogador (o laço dele também pesa) */
    function vida(c, t, u) {
        const key = 'vd|' + c.k + '|' + Math.floor(t / 60000), base = cache(key, () => {
            const tn = turno(c.k, t), s = c.k + '|' + tn, th = [], je = PF.JEITO[c.pf.je], res = resolvido(c.k, tn); let f = null, cara = '', real = 0;
            const m = S.forca[c.k] || !o.morador ? null : o.morador(c); if (m) { if (!m.ev && !m.cara) f = fatoDe(c, tn); if (m.ev) { const src = own(F.OFICIO[c.pf.of] || {}, m.ev) ? 'of' : own(F.GERAL, m.ev) ? 'ge' : ''; if (src) { f = veste(c, m.ev, src, c.k + '|' + (m.t || tn), m.x); real = 1; } } for (const p of m.th || []) th.push([p[0], p[1]]); cara = m.cara || ''; } else f = fatoDe(c, tn); const s0 = m ? m.s : 0;
            if (f) { if (res) th.push(['O problema se resolveu, com ajuda', 11]); else { th.unshift([P.fill(f.e[1], {}, c.pf.g), f.e[0]]); cara = cara || (real ? '' : CARA[f.ev]) || ''; } } const main = res ? null : f;
            /* um segundo pensamento, menor */ if (!m && R(s + 'g2') < 0.3) { const L = ['sono', 'fome', 'presente', 'cisco'], g = pick(L, s + 'g3'); if (!f || f.ev !== g) th.push([P.fill(F.GERAL[g][1], {}, c.pf.g), Math.round(F.GERAL[g][0] * 0.5)]); }
            const city = W.city(c.map), cid = cidade(city, t); let cmain = null, extra = 0; for (const x of cid) { const e = F.CIDADE[x.tipo], w = e[3].find((q) => q.split(':')[0] === c.pf.of); if (!w) continue; const v = /\+$/.test(w) ? -e[0] : e[0]; th.push([e[1], v]); extra += v * 0.5; if (e[4].length && !cmain && (x.item === undefined || !x.item || own(D.ITENS, x.item))) cmain = { ev: x.tipo, src: 'ci', e: [e[0], e[1], e[2], e[4], {}], x: { sp: x.sp, map: x.map, item: x.item, t: x.t }, s, dono: c.k }; }
            const mk = S.marca[c.k]; if (mk && t - mk[0] < 3 * T) { const v = Math.round(mk[1] * (1 - (t - mk[0]) / (3 * T))); if (v) { th.push([mk[2], v]); extra += v; } }
            const fatoX = cmain && (!main || (Math.abs(cmain.e[0]) >= Math.abs(main.e[0]) * 0.75 && R(s + 'ci') < 0.6)) ? cmain : main, soma = m ? s0 + (res ? 11 : f ? f.e[0] * (real ? 0.55 : je.mexe) : 0) + extra : th.reduce((a, x) => a + x[1], 0) * je.mexe;
            return { k: c.k, tn, th, fato: fatoX, segundo: fatoX === cmain ? main : cmain, soma, cara, est: m ? m.est : '', city, cid, ur: fatoX && fatoX.e[4].ur ? 1 : 0 };
        });
        const r = u ? laco(u, c.k) : null, th = base.th.slice(); let soma = base.soma; if (r) { if (r[0] >= 25) { th.push(['Gosta de você', r[0] >= 60 ? 6 : 4]); soma += r[0] >= 60 ? 6 : 4; } else if (r[0] <= -10) { th.push(['Você faltou com a palavra', -7]); soma -= 7; } if (r[5] === base.tn && r[6]) { th.push([r[6] > 0 ? 'A conversa com você ajudou' : 'A conversa com você irritou', r[6]]); soma += r[6]; } if (r[7] === base.tn) { th.push(['Você deu um presente', 8]); soma += 8; } }
        return Object.assign({}, base, { th: th.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 5), soma, humor: humor(c, soma, base) });
    }
    const NIVEL = { radiante: 3, contente: 2, tranquilo: 1, cansado: 1 }, nivelDe = (s) => (s >= 13 ? 3 : s >= 5 ? 2 : s > -5 ? 1 : 0);   // sem nada por cima, vale o humor que o mundo vivo deu
    function humor(c, s, b) {
        const j = c.pf.je, k = b.cara, q = b.est; if (q && !k && nivelDe(s) === (NIVEL[q] || 0)) return b.ur && q === 'tranquilo' ? 'apressado' : q; if (k && !(D.HUMOR[k][2] < 0 && s >= 5 && !['ferido', 'doente'].includes(k))) return k; if (s >= 13) return 'radiante'; if (s >= 5) return 'contente'; if (s > -5) return b.ur ? 'apressado' : 'tranquilo'; if (b.ur && s > -14) return j === 'nervoso' ? 'preocupado' : 'apressado';
        if (j === 'rabugento' || j === 'orgulhoso') return 'irritado'; if (j === 'doce' || j === 'timido') return s < -9 ? 'triste' : 'preocupado'; if (j === 'nervoso') return s < -17 ? 'assustado' : 'preocupado'; if (j === 'desconfiado') return s < -12 ? 'irritado' : 'preocupado'; if (j === 'brincalhao') return s < -13 ? 'triste' : 'cansado'; return s < -13 ? 'triste' : 'preocupado';
    }
    const tom = (v) => (D.HUMOR[v.humor][2] < 0 ? 0 : D.HUMOR[v.humor][2] > 0 ? 2 : 1);

    /* ============================ LAÇO, FAMA E LIMITES ============================ */
    /* rel[jogador][nº do NPC] = [amizade, última vez, último tipo, quantas, marco, turno da conversa, efeito, turno do presente] */
    const laco = (u, k) => { const i = ids.has(k) ? ids.get(k) : -1, r = own(S.rel, u) ? S.rel[u] : null; return r && i >= 0 && r[i] ? r[i] : null; };
    function lacoW(u, k) { const i = idx(k), m = own(S.rel, u) ? S.rel[u] : (S.rel[u] = {}); if (!m[i]) { const K = Object.keys(m); if (K.length >= 60) { let lo = K[0]; for (const q of K) if (Math.abs(m[q][0]) * 1e9 + m[q][1] / 1e6 < Math.abs(m[lo][0]) * 1e9 + m[lo][1] / 1e6) lo = q; delete m[lo]; } m[i] = [0, 0, -1, 0, 0, -1, 0, -1]; } return m[i]; }
    const amizade = (u, k, q) => { const r = lacoW(u, k); r[0] = clamp(r[0] + q, -50, 100); r[1] = now(); return r; };
    const nome = (u) => (own(S.fam, u) ? S.fam[u] : {}), fama = (u, city, q) => { const f = own(S.fam, u) ? S.fam[u] : (S.fam[u] = {}); f[city] = clamp((f[city] || 0) + q, 0, 1e6); return f[city]; };
    const live = (u, t) => { const l = own(S.led, u) ? S.led[u] : null; if (!l) return []; const r = l.filter((e) => t - e[0] < DAY24); if (r.length !== l.length) { if (r.length) S.led[u] = r; else delete S.led[u]; } return r; };
    function cota(u, t) {   // quantas missões e moedas ainda cabem hoje: conta, guilda (membros de agora e o que foi feito em nome dela) e mundo
        const mine = live(u, t), [g, mem] = o.guilda(u), half = o.novato(u) ? 0.5 : 1; let gn = 0, gc = 0, wn = 0; for (const x of Object.keys(S.led)) { const m = g && mem.includes(x); for (const e of live(x, t)) { wn++; if (m || (g && e[2] === g)) { gn++; gc += e[1]; } } }
        const c = mine.reduce((a, e) => a + e[1], 0); return { n: Math.max(0, Math.min(Math.ceil(rule('porDia') * half) - mine.length, g ? rule('porDiaG') - gn : 1e9, rule('porDiaM') - wn)), moedas: Math.max(0, Math.min(Math.round(rule('teto') * half) - c, g ? rule('tetoG') - gc : 1e9)), feitas: mine.length, max: Math.ceil(rule('porDia') * half) };
    }

    /* ============================ O PEDIDO ============================ */
    const ref = (k) => { const c = k && W.npc(k); return c ? c.r : null; }, danger = (m) => { const q = W.get().mobs[m] || {}; let s = 0, n = 0; for (const sp of Object.keys(q)) { s += W.level(sp) * q[sp]; n += q[sp]; } return n ? s / n : 0; };
    const spread = (L, n, s, min) => { const out = [], A = L.slice(); for (let i = 0; A.length && out.length < n && i < 80; i++) { const p = A.splice(Math.floor(R(s + 'p' + i) * A.length), 1)[0]; if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) >= min)) out.push(p); } return out; };
    function pontos(onde, c, f, n, s, L) {   // lugares para procurar ou vigiar
        if (onde === 'cidade') { const m = W.city(c.map), P2 = spread(W.res(m).deco, n, s, n > 1 ? 320 : 0); return P2.length === n ? { map: m, l: P2 } : null; }
        const w = wild(c.map).map((x) => x[0]), A = [f && f.x && f.x.map, ...w].filter((m) => m && W.res(m) && danger(m) <= L * 1.2 + 5); for (const m of A) { const r = W.res(m); let l = onde === 'rocha' ? [].concat(...Object.values(r.rock)) : onde === 'agua' ? r.tree.filter((p) => r.fish.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 260)) : r.home.concat(r.tree); if (l.length < n) l = r.home.concat(r.tree); const M = W.size(m), G = l.filter((p) => p[0] > 70 && p[1] > 90 && p[0] < M[0] - 70 && p[1] < M[1] - 60), P2 = spread(G, n, s, n > 1 ? 380 : 0); if (P2.length === n) return { map: m, l: P2 }; } return null;
    }
    /* tpl + fato -> missão pronta, ou null se não cabe neste jogador ou neste lugar */
    function montar(c, f, tpl, L, sk, s, conf) {
        const m = { k: c.k, v: tpl.v, ev: f.ev, src: f.src, cf: conf ? 1 : 0 }, x = f.x || {}, V = { cidade: W.nome(W.city(c.map)), obj: f.e[4].ob || '', quando: quando(x.t, now()) }; let coins = 0, alvo = 0, dif = 1, d = 0; const a = tpl.v === 'socorro' || tpl.d === 'amigo' || /\{amigo/.test(tpl.p.join() + tpl.t) ? (x.a && W.npc(x.a)) || amigo(c, null, s + 'a2') : x.a && W.npc(x.a); if (a) V.amigo = a.r; if (/\{amigo/.test(tpl.p.join() + tpl.t) && (!a || (f.src === 'of' && /^(sacerdote|curandeiro|ferreiro)$/.test(f.e[4].com || '') && a.pf.of !== f.e[4].com))) return null;   // reza se pede ao padre, conserto ao ferreiro
        if (tpl.v === 'matar') {
            const cls = tpl.c.filter((q) => q[0] !== '*'); let b = null, sp0 = x.sp; if (sp0) { const l = W.level(sp0), cc = D.classeDe(sp0, o.mobName(sp0)); const hit = W.prey(c.map, L, null).find((q) => q.sp === sp0); if (hit && (cls.includes(cc) || tpl.c[0] === '*ataque')) b = hit; else if (l > L * 1.1 + 3 && f.src !== 'ci') return null; } if (!b) { const A = W.prey(c.map, L, cls); if (!A.length) return null; const top = A.slice().sort((p, q) => q.lv - p.lv || (p.sp < q.sp ? -1 : 1)).slice(0, 5); b = pick(top, s + 'sp'); }
            const k = b.lv > L * 0.9 ? 0.7 : b.lv < L * 0.4 ? 1.35 : 1; m.sp = b.sp; m.map = b.map; m.n = Math.max(2, Math.round(tpl.n * k)); coins = m.n * (5 + 0.42 * b.lv) + 10; dif = clamp(Math.ceil(b.lv / Math.max(3, L) * 3.4), 1, 5); alvo = 240 + m.n * 32 + b.d * 80; V.bicho = mob(b.sp); V.lugar = W.nome(b.map); V.n = m.n;
        } else if (tpl.v === 'trazer' || tpl.v === 'socorro') {
            const L2 = tpl.it[0] === '*falta' ? (x.item ? [x.item] : []) : tpl.it, A = L2.filter((n) => W.can(c.map, n, L, sk)); if (!A.length) return null; const n = tpl.n <= 2 && L2.length > 3 ? pick(A, s + 'it') : pick(A.slice(0, 5), s + 'it'), t = D.ITENS[n]; m.item = n; m.n = Math.max(1, t[3] >= 28 ? Math.ceil(tpl.n / 2) : t[3] <= 5 ? Math.round(tpl.n * 1.4) : tpl.n); if (L > 35 && t[3] < 14 && m.n > 2) m.n = Math.round(m.n * 1.5);
            coins = m.n * t[3] + 10; dif = clamp(Math.ceil((t[5] || 1) / Math.max(8, L) * 3 + m.n / 8), 1, 4); alvo = 360 + m.n * 45; V.item = item(n); V.n = m.n; if (tpl.v === 'socorro') { if (!a) return null; m.to = a.k; coins += 8; }
        } else if (tpl.v === 'levar' || tpl.v === 'recado') {
            if (tpl.d === 'longe') { const g = longe(c, s + 'lg'); if (!g) return null; let hard = 0; const go = path(W.city(c.map), g.c.map); for (const q of go) hard = Math.max(hard, danger(q)); if (hard > L * 1.35 + 5) return null; m.to = g.c.k; d = g.d; V.longe = Object.assign({}, g.c.r, { no: W.nome(g.c.map).no }); V.longeO = 0; coins = 16 + d * 20 + hard * 1.1; dif = clamp(Math.ceil(hard / Math.max(4, L) * 3), 1, 4); alvo = 120 + d * 130; m.far = 1; }
            else { if (!a) return null; m.to = a.k; coins = 16 + Math.min(24, L * 0.5); alvo = 110 + Math.max(0, W.far(c.map, a.map)) * 60; } if (tpl.obj) m.obj = tpl.obj;
        } else { const cid = tpl.onde === 'cidade', p = pontos(tpl.onde, c, f, tpl.v === 'ronda' ? 3 : 1, s + tpl.t, L); if (!p) return null; const g = cid ? 0 : danger(p.map); m.map = p.map; m.pts = p.l; m.ob = f.e[4].ob || 'uma caixinha de lata'; V.obj = m.ob; V.lugar = W.nome(p.map); coins = 20 + g * 1.25 + (cid ? Math.min(12, L * 0.25) : 6); dif = cid ? 1 : clamp(Math.ceil(g / Math.max(4, L) * 3), 1, 4); alvo = (tpl.v === 'ronda' ? 210 : 130) + W.far(c.map, p.map) * 80; }
        if (!V.lugar) V.lugar = W.nome(x.map || W.city(c.map)); if (x.sp && !V.bicho) V.bicho = mob(x.sp); if (x.item && !V.item) V.item = item(x.item);
        m.coins = Math.max(5, Math.round(coins * rule('moedas') * (conf ? 1.15 : 1) / 5) * 5); if (m.item && W.loja(m.item)) m.coins = Math.min(m.coins, Math.floor(W.loja(m.item) * m.n * 0.8));   // com o prêmio de rapidez (1,2) ainda fica abaixo do preço da loja: comprar para entregar nunca dá lucro
        if (!rule('moedas')) m.coins = 0; m.dif = dif; m.alvo = Math.round(alvo) * 1000; const g = c.pf.g, i = Math.floor(R(s + tpl.t) * tpl.p.length); m.t = P.fill(tpl.t, V, g); m.p = P.fill(tpl.p[i], V, g); m.f = P.fill(pick(tpl.f, s + 'f'), V, g); if (/\{[a-z]+[.}]/i.test(m.t + m.p + m.f)) return null;
        m.V = V; return m;
    }
    function path(a, b) { const prev = new Map([[a, null]]), Q = [a], A = W.get().adj; while (Q.length) { const m = Q.shift(); if (m === b) break; for (const t of A[m] || []) if (!prev.has(t)) { prev.set(t, m); Q.push(t); } } const out = []; for (let m = b; m && prev.has(m); m = prev.get(m)) out.push(m); return out; }

    /* o que este NPC oferece a este jogador agora: { v: vida, l: [missões], porque: '' | 'limite' | 'espera' | 'nada' | 'magoa' } */
    function oferta(c, u, t) {
        const v = vida(c, t, u); if (c.pf.fora || S.off[c.k]) return { v, l: [], porque: 'nada' }; const r = laco(u, c.k), A = ativas(u); if (A.some((m) => m.k === c.k)) return { v, l: [], porque: 'ja' };
        const rs = S.res[c.k]; if (rs && rs.t === v.tn && rs.by.includes(u)) return { v, l: [], porque: 'espera' }; if (r && r[8] === v.tn) return { v, l: [], porque: 'magoa' }; if (A.length >= rule('ativas')) return { v, l: [], porque: 'cheio' }; if (cota(u, t).n < 1) return { v, l: [], porque: 'limite' };
        const L = o.nivel(u), sk = (k) => o.sk(u, k), band = Math.floor(L / 3), s = c.k + '|' + v.tn, conv = r && r[5] === v.tn ? r[6] : 0, l = [], seen = new Set(), last = r ? D.VERBOS[r[2]] : '', add = (f, L2, conf) => { const Q = L2.map((q, i) => [q, R(s + '|' + band + q.t) + (q.v === last ? 0.6 : 0) + (seen.has(q.v) ? 2 : 0)]).sort((p, q) => p[1] - q[1]); for (const [q] of Q) { if (l.length >= 2) return; if (seen.has(q.v) && l.length) continue; const m = montar(c, f, q, L, sk, s + '|' + band, conf); if (m) { l.push(m); seen.add(q.v); if (conf) return; } } };
        if (v.fato) add(v.fato, v.fato.e[3]); const bom = tom(v) === 2 || (tom(v) === 1 && !v.fato); if (conv > 0 && l.length > 1) { l.length = 1; seen.clear(); seen.add(l[0].v); }
        const base = v.fato || { ev: 'laco', src: 'cf', e: [0, '', [''], [], {}], x: { map: (wild(c.map)[0] || [''])[0] }, s }; if (conv > 0 || (r && r[0] >= 30 && !r[9] && R(s + 'cf') < 0.4)) add(Object.assign({}, base, { ev: base.ev, src: 'cf', e: [0, '', [''], [], { ob: 'a caixinha de lata' }], x: { map: base.x.map } }), F.CONFIDENCIA[bom && !(conv > 0) ? 'boa' : 'ruim'], 1); if (conv < 0) l.length = Math.min(1, l.length);
        if (!l.length && v.segundo) add(v.segundo, v.segundo.e[3]); return { v, l, porque: l.length ? '' : v.fato && v.fato.e[0] < 0 && v.fato.e[3].length ? 'forte' : 'nada' };
    }
    /* ---------- a fala ---------- abertura (jeito e humor) + laço + o que houve */
    function fala(c, u, of, t) {
        const v = of.v, r = laco(u, c.k), g = c.pf.g, s = c.k + v.tn + u, j = c.pf.je, V = { jog: u, ult: r && r[2] >= 0 ? VZ.ULT[D.VERBOS[r[2]]] : '', quando: '' }, out = [], say = (l, k) => out.push(P.fill(pick(l, s + k), V, g)), L = r ? r[0] : 0, known = V.ult ? (l) => l : (l) => l.filter((x) => !/\{ult\}/.test(x));
        if (of.porque === 'ja') { say(VZ.JA, 'ja'); return out.join(' '); } if (L <= -10) say(known(VZ.LACO.magoa), 'lc'); else if (L >= 60) say(known(VZ.LACO.irmao), 'lc'); else if (L >= 20) say(known(VZ.LACO.amigo), 'lc'); else if (r && r[3] > 0 && V.ult && R(s + 'v') < 0.6) say(VZ.LACO.volta, 'lc'); else say(VZ.ABRE[j][tom(v)], 'ab');
        if (of.porque === 'limite') { say(VZ.LIMITE, 'lm'); return out.join(' '); } if (of.porque === 'espera') { say(VZ.ESPERA, 'es'); return out.join(' '); } if (of.porque === 'magoa') { out.push('Hoje eu prefiro resolver sem você. Volte outra hora.'); return out.join(' '); }
        if (v.fato) { const f = v.fato, x = f.x || {}, a = ref(x.a), Q = { amigo: a, bicho: x.sp ? mob(x.sp) : null, lugar: W.nome(x.map || W.city(c.map)), cidade: W.nome(W.city(c.map)), item: x.item ? item(x.item) : null, jog: u, quando: quando(x.t, t) }, m0 = of.l[0]; if (m0 && m0.V && m0.src !== 'cf') { if (m0.V.lugar) Q.lugar = m0.V.lugar; if (m0.V.bicho) Q.bicho = m0.V.bicho; if (m0.V.amigo) Q.amigo = m0.V.amigo; } const l = f.e[2].map((q) => P.fill(q, Q, g)).filter((q) => !/\{[a-z]+[.}]/i.test(q)); if (l.length) out.push(pick(l, s + 'ft')); }
        if (!of.l.length) { if (of.porque === 'cheio') { out.push('Mas você já está com trabalho demais nas mãos. Termine alguma coisa e volte.'); return out.join(' '); } if (of.porque === 'forte') { say(VZ.FORTE, 'fo'); return out.join(' '); } if (!v.fato || tom(v) !== 0) say(VZ.NADA[tom(v) === 0 ? 'ruim' : tom(v) === 2 ? 'bom' : 'comum'], 'nd'); const q = aponta(c, u, t); if (q) out.push(q); } return out.join(' ');
    }
    /* quem está bem aponta quem precisa: a cidade se conhece */
    function aponta(c, u, t) { const A = cityMates(c).filter((x) => x.k !== c.k); let best = null; for (let i = 0; i < Math.min(8, A.length); i++) { const x = A[Math.floor(R(c.k + turno(c.k, t) + 'q' + i) * A.length)], v = vida(x, t); if (v.fato && v.fato.e[0] < 0 && (!best || v.fato.e[0] < best.v)) best = { x, v: v.fato.e[0], m: v.fato.e[1] }; } if (!best) return ''; const m = P.fill(best.m, {}, best.x.pf.g); return P.fill(pick(VZ.APONTA, c.k + 'ap' + turno(c.k, t)), { npc: best.x.r, motivo: m.charAt(0).toLowerCase() + m.slice(1) }, c.pf.g).replace(/: ([a-zà-ÿ])/g, ': $1'); }

    /* ============================ ACEITAR, ANDAR, FECHAR ============================ */
    const ativas = (u) => (own(S.at, u) ? S.at[u] : []); const slim = (m) => { const r = Object.assign({}, m); delete r.V; return r; };
    function aceitar(c, u, i, t) { const of = oferta(c, u, t), m = of.l[i]; if (!m) return null; const a = slim(m); a.id = ++S.rn; a.t0 = t; a.fim = t + rule('validade') * 3600000; a.q = m.v === 'ronda' ? 0 : 0; a.tn = of.v.tn; if (m.v === 'ronda') a.ok = [0, 0, 0]; (own(S.at, u) ? S.at[u] : (S.at[u] = [])).push(a); lacoW(u, c.k)[1] = t; return a; }
    const achar = (u, id) => ativas(u).find((m) => m.id === id) || null, tirar = (u, m) => { S.at[u] = ativas(u).filter((x) => x !== m); if (!S.at[u].length) delete S.at[u]; };
    function desistir(u, id, t) { const m = achar(u, id); if (!m) return null; tirar(u, m); const r = amizade(u, m.k, t - m.t0 < 60000 ? -1 : -6), c = W.npc(m.k); if (c) r[8] = turno(m.k, t); return { m, fala: c ? P.fill(pick(VZ.DESISTE[r[0] < -5 ? 'ruim' : 'bom'], m.k + m.id), {}, c.pf.g) : '' }; }
    /* passou da validade: a pessoa esperou à toa */
    function vencidas(u, t) { const out = []; for (const m of ativas(u).slice()) if (t > m.fim || !W.npc(m.k)) { tirar(u, m); if (W.npc(m.k)) { amizade(u, m.k, -8); out.push(m); } } return out; }
    function matou(u, sp, map) { let ch = 0; for (const m of ativas(u)) if (m.v === 'matar' && m.sp === sp && m.q < m.n) { m.q++; ch = 1; } return ch; }
    function ponto(u, id, p) {   // chegou num lugar marcado
        const m = achar(u, id); if (!m || !m.pts || !p || p.map !== m.map) return null; const i = m.pts.findIndex((q, j) => !(m.ok && m.ok[j]) && Math.hypot(q[0] - p.x, q[1] - p.y) < 110); if (i < 0 || m.q >= m.pts.length) return null; if (m.ok) m.ok[i] = 1; m.q++; return m;
    }
    /* onde ela se fecha agora: { em: chave do NPC, pronta, ida: 1 se ainda falta chegar ao destinatário } */
    function estado(m) { if (m.v === 'matar') return { em: m.k, pronta: m.q >= m.n }; if (m.v === 'trazer') return { em: m.k, item: m.item }; if (m.v === 'socorro') return { em: m.to, item: m.item }; if (m.v === 'levar' || m.v === 'recado') return m.far || !m.q ? { em: m.to, pronta: true, ida: m.far ? 0 : 1 } : { em: m.k, pronta: true }; return { em: m.k, pronta: m.q >= m.pts.length }; }
    const nota = (m, t) => { const d = t - m.t0; return d <= m.alvo ? 3 : d <= Math.max(m.alvo * 4, 1800000) ? 2 : 1; };
    /* fechou: quanto recebe e o que muda. Só chamar depois de conferir e cobrar */
    function fechar(u, m, t) {
        const c = W.npc(m.k), n = nota(m, t), q = cota(u, t), coins = Math.min(q.moedas, Math.round(m.coins * (n === 3 ? 1.2 : n === 1 ? 0.8 : 1))), g = o.guilda(u)[0]; (own(S.led, u) ? S.led[u] : (S.led[u] = [])).push([t, coins, g || '']); tirar(u, m);
        const r = amizade(u, m.k, [0, 4, 6, 8][n] + (m.cf ? 3 : 0) + (m.dif > 3 ? 1 : 0)); r[2] = D.VERBOS.indexOf(m.v); r[3]++; if (m.cf) r[9] = 1; const city = W.city(c.map), fm = 1 + n + m.dif, total = fama(u, city, fm);
        const tn = turno(m.k, t), R0 = S.res[m.k]; if (!R0 || R0.t !== tn) S.res[m.k] = { t: tn, by: [u] }; else if (!R0.by.includes(u)) R0.by.push(u); S.marca[m.k] = [t, 9 + n, u + ' ajudou']; if (m.to && W.npc(m.to)) S.marca[m.to] = [t, 6, 'Lembraram ' + (W.npc(m.to).pf.g === 'f' ? 'dela' : 'dele')];
        let marco = null; for (const x of [25, 60, 100]) if (r[0] >= x && r[4] < x) { r[4] = x; const q2 = D.DADIVA[c.pf.of]; marco = { n: x, item: q2[0], q: Math.max(1, Math.round(q2[1] * (x === 25 ? 1 : x === 60 ? 1.6 : 2.5))), fala: VZ.MARCO[x] }; }
        const s = m.k + m.id; S.log.push([t, u, c.nome, m.t, n, coins, city]); if (S.log.length > 60) S.log.shift(); bump(); const fonte = m.item ? D.ITENS[m.item][4].split(':')[0] : m.v; return { n, coins, amizade: r[0], fama: fm, nomeCidade: total, city, marco, xp: D.XP[fonte] || 'combat', fala: P.fill(pick(VZ.PAGA[n], s) + ' ' + m.f, {}, c.pf.g), feita: { user: u, npc: m.k, nome: c.nome, cidade: city, tipo: m.v, dificuldade: m.dif, tempo: t - m.t0, prazo: m.alvo, nota: n, fama: fm } };
    }
    /* ---------- conversar e presentear ---------- uma vez por turno com cada pessoa */
    function conversar(c, u, como, t) {
        const v = vida(c, t, u), r = lacoW(u, c.k), C = own(VZ.CONVERSA, como) && VZ.CONVERSA[como]; if (!C || r[5] === v.tn) return null; r[5] = v.tn; const j = PF.JEITO[c.pf.je], s = c.k + v.tn + como, ruim = tom(v) === 0; let ef = 0, l = VZ.MEIO; if (j.bom === como) { ef = ruim ? 12 : 3; l = C.bem; amizade(u, c.k, ruim ? 3 : 1); if (ruim) r[2] = D.VERBOS.indexOf('conversa'); } else if (j.ruim === como && ruim) { ef = -7; l = C.mal; amizade(u, c.k, -1); } else ef = ruim ? 4 : 2;
        r[6] = ef; return { ef, fala: P.fill(pick(l, s), { jog: u }, c.pf.g) };
    }
    function presente(c, u, n, t) { const r = lacoW(u, c.k), tn = turno(c.k, t); if (r[7] === tn || !c.pf.go.includes(n) || !own(D.ITENS, n)) return null; const d = live2(u, t); if (d >= 5) return { cheio: 1 }; r[7] = tn; amizade(u, c.k, 4); S.marca[c.k] = [t, 6, 'Ganhou um presente de ' + u]; bump(); return { fala: P.fill(pick(VZ.PRESENTE, c.k + tn), { item: item(n), jog: u }, c.pf.g) }; }
    const gifts = new Map(), live2 = (u, t) => { const l = (gifts.get(u) || []).filter((x) => t - x < DAY24); l.push(t); gifts.set(u, l); return l.length - 1; };

    /* limpeza: contas apagadas, marcas velhas, NPC que saiu do mapa */
    function limpar(t, exists) { for (const k of Object.keys(S.res)) if (S.res[k].t < turno(k, t)) delete S.res[k]; for (const k of Object.keys(S.marca)) if (t - S.marca[k][0] > 3 * T) delete S.marca[k]; for (const k of Object.keys(S.abate)) if (dia(t) - S.abate[k][0] > 2) delete S.abate[k]; for (const g of ['rel', 'fam', 'at', 'led']) for (const u of Object.keys(S[g])) if (!exists(u)) delete S[g][u]; S.fatos = S.fatos.filter((f) => f.ate > t); }
    return { S, vida, oferta, fala, montar, aceitar, desistir, vencidas, matou, abater, ponto, estado, fechar, conversar, presente, cidade, fato, fatoDe, turno, fimTurno, laco, cota, ativas, achar, nome, rule, tom, limpar, bump, ver: () => ver, item, mob, nota, limpo, pontos, longe, cityMates };
};
module.exports.novo = novo;
