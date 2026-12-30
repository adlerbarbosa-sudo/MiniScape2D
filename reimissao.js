'use strict';
/* Dragonmoor — MISSÕES DO REI: como uma missão nasce do mundo.
   retrato(mundo, bichos): o que o mapa salvo tem (regiões, quem mora nelas, ligações, a cidade mais perto). candidatas(): tudo o que está errado no mundo agora, com um peso. sorteia(): escolhe para ESTA pessoa e monta os passos.
   Dois jogadores no mesmo minuto recebem coisas diferentes porque o peso depende de quem é: nível, o que já fez, onde é conhecido, o que já enfrentou e quantos já estão naquela região. Nada aqui conhece rede. */
const D = require('./reidata.js'), S = require('./reisim.js'), X = require('./reitexto.js'), BAL = require('./public/balance.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), clamp = S.clamp, DAY = 86400000;
const FORA = /^(casa|fenda|loja_|castelo_|base_guilda|aventureiros|bairro_|taverna)/, BICHO = (d) => !!d && d.hp > 0 && d.group !== 'recurso' && d.tier !== 'critter', isBoss = (d) => !!d && (d.group === 'chefe' && (d.tier === 'boss' || d.tier === 'raid'));   // chefe de verdade tem um só no mapa: esse já tem nome

function retrato(w, npc) {
    const reg = {}, adj = {}, cid = [], nome = (k) => (own(w, k) && w[k].name) || k; npc = npc || {};
    for (const k of Object.keys(w || {})) {
        const m = w[k]; if (!m || !Array.isArray(m.entities) || FORA.test(k)) continue; const A = adj[k] = new Set(), sp = {}, casas = []; if (m.c9 || k === 'lumbridge') cid.push(k);
        for (const o of m.entities) { if (!o) continue; if (o.type === 'enemy' && own(npc, o.dbKey) && BICHO(npc[o.dbKey])) { sp[o.dbKey] = (sp[o.dbKey] || 0) + 1; casas.push([Math.round((o.homeX === undefined ? o.x : o.homeX) + (o.w || 30) / 2), Math.round((o.homeY === undefined ? o.y : o.homeY) + (o.h || 30)), o.dbKey]); } if (o.type === 'portal' && own(w, o.destMap) && !FORA.test(o.destMap)) A.add(o.destMap); }
        for (const e of m.edges || []) if (e && own(w, e.to) && !FORA.test(e.to)) A.add(e.to);
        if (cid.includes(k) || casas.length < 5) continue; let n = 0, l = 0; for (const s of Object.keys(sp)) if (npc[s].behavior !== 'skittish') { n += sp[s]; l += sp[s] * BAL.mobLevelOf(npc[s]); }
        reg[k] = { nome: nome(k), w: m.width || 800, h: m.height || 600, sp, casas, n: casas.length, lv: n ? l / n : 1, boss: Object.keys(sp).filter((s) => isBoss(npc[s]) && sp[s] === 1 && BAL.mobLevelOf(npc[s]) > l / Math.max(1, n) + 3) };
    }
    const lv = (s) => (own(npc, s) ? BAL.mobLevelOf(npc[s]) : 1), R = { reg, adj, cid, nome, lv, def: (s) => (own(npc, s) ? npc[s] : null) };
    for (const k of Object.keys(adj)) R.adj[k] = [...adj[k]]; for (const k of Object.keys(reg)) { const d = passos(R, k); reg[k].cid = cid.filter((c) => own(d, c)).sort((a, b) => d[a] - d[b])[0] || cid[0] || 'lumbridge'; } return R;
}
/* distância em mapas a partir de um lugar. teto: não atravessa região de nível maior que isso (o Rei não manda ninguém passar pelo vulcão para chegar ao bosque) */
function passos(R, from, teto) { const d = { [from]: 0 }; let q = [from]; while (q.length) { const nx = []; for (const x of q) for (const y of R.adj[x] || []) if (!own(d, y)) { d[y] = d[x] + 1; if (!teto || !own(R.reg, y) || R.reg[y].lv <= teto) nx.push(y); } q = nx; } return d; }
const cidadeDe = (R, map) => (R.cid.includes(map) ? map : own(R.reg, map) ? R.reg[map].cid : '');

/* tudo o que está errado agora: { causa, reg, cid, sev 0..1, sp, nome }. z: { p(mapa) pressão, b(espécie) instante da última morte, sinais, vivo } */
function candidatas(R, z, t) {
    const L = [], C = (x) => { if (own(R.reg, x.reg)) L.push(Object.assign({ cid: R.reg[x.reg].cid }, x)); };
    for (const k of Object.keys(R.reg)) { const p = z.p(k); if (p >= 0.25) C({ causa: 'infestacao', reg: k, sev: p }); for (const s of R.reg[k].boss) { const d = (t - z.b(s)) / DAY; if (d >= 1) C({ causa: 'chefe', reg: k, sp: s, sev: clamp(d / D.MUNDO.chefeDias, 0, 1) * 0.62 }); } }
    const v = z.vivo; if (v && v.on) for (const b of v.bichos || []) if (b.nivel < 0.4 && own(R.reg, b.mapa)) C({ causa: 'fome', reg: b.mapa, sev: 1 - b.nivel, item: b.nome });
    for (const s of z.sinais || []) { if (t - s.t > D.MUNDO.sinalDias * DAY) continue; const c = s.cid && R.cid.includes(s.cid) ? s.cid : cidadeDe(R, s.reg) || 'lumbridge', regs = own(R.reg, s.reg) ? [s.reg] : Object.keys(R.reg).filter((k) => (R.adj[c] || []).includes(k)); for (const k of regs) C({ causa: s.causa, reg: k, cid: c, nome: s.nome, sev: clamp((s.peso || 1) * (1.15 - 0.4 * (t - s.t) / (D.MUNDO.sinalDias * DAY)), 0, 1.2) }); }
    return L;
}
/* o que puxa cada pessoa: quem defendeu portão é chamado para portão, quem socorreu gente é chamado para vingar gente */
const GOSTO = { infestacao: ['regiao'], chefe: ['chefe', 'rei'], fome: ['encomenda', 'socorro', 'missao'], portao: ['portao', 'invasao'], vinganca: ['socorro', 'missao'], estrada: ['caravana', 'regiao'], invasao: ['invasao', 'portao'] };
/* o: { user, t, f (força), grau, base (cidade), feitos, hist, lotado, z, seed } */
function sorteia(R, o) {
    const r = S.rng(o.seed), cl = o.f.cl, perto = passos(R, own(R.adj, o.base) ? o.base : 'lumbridge', cl + 14), H = (o.hist || []).slice(-5), F = o.feitos || []; let best = null;
    for (const c of candidatas(R, o.z, o.t)) {
        const h = perto[c.reg]; if (h === undefined) continue; const lv = c.sp ? R.lv(c.sp) : R.reg[c.reg].lv, d = lv - cl; if (c.causa === 'chefe' && d > 25) continue;
        let p = c.sev * Math.max(0.05, Math.exp(-Math.pow(d / (d > 0 ? 11 : 20), 2))) / (1 + Math.max(0, h - 3) * 0.1);
        if (F.some((f) => f[2] === c.cid)) p *= 1.3; if (F.some((f) => GOSTO[c.causa].includes(f[1]))) p *= 1.35; for (const x of H) { if (x.reg === c.reg) p *= 0.25; if (x.causa === c.causa) p *= 0.6; } p /= 1 + 2 * ((o.lotado || {})[c.reg] || 0); p *= 0.6 + 0.8 * r();
        if (!best || p > best.p) best = { p, c, h };
    }
    return best ? monta(R, o, best.c, best.h, r) : null;
}
/* os lugares: pontos onde algum bicho mora (então dá para pisar), longe da borda e uns dos outros */
function pontos(R, reg, n, r, longe, so) { const Q = R.reg[reg], P = Q.casas.filter((c) => c[0] > 160 && c[1] > 160 && c[0] < Q.w - 160 && c[1] < Q.h - 160 && (!so || so(c))), A = P.length >= n ? P : Q.casas, out = []; let g = 0; while (out.length < n && g++ < 80) { let b = null, bd = -1; for (let i = 0; i < 6; i++) { const q = A[Math.floor(r() * A.length)], d = Math.min(1e4, ...(longe || []).concat(out).map((k) => Math.hypot(k[0] - q[0], k[1] - q[1]))); if (d > bd) { bd = d; b = q; } } out.push([b[0], b[1]]); } return out; }
function monta(R, o, c, h, r) {
    const Q = R.reg[c.reg], cl = o.f.cl, g = o.grau, H = (o.hist || []).slice(-4), bravos = Object.keys(Q.sp).filter((s) => !Q.boss.includes(s) && R.def(s).behavior !== 'skittish'), P = bravos.length ? bravos : Object.keys(Q.sp);
    const nota = (s) => -Math.abs(R.lv(s) - cl) - (H.some((x) => x.sp === s) ? 14 : 0) + r() * 8 + (R.def(s).behavior === 'aggressive' ? 6 : 0), sp = c.sp || P.slice().map((s) => [nota(s), s]).sort((a, b) => b[0] - a[0])[0][1], boss = Q.boss.includes(sp), def = R.def(sp);
    const T = boss ? ['duelo', 'matilha'] : ['duelo', 'trio', 'matilha'], us = (k) => H.filter((x) => x.tipo === k).length, tipo = T.map((k) => [us(k) + r(), k]).sort((a, b) => a[0] - b[0])[0][1];
    const all = D.GOLPES[o.f.est === 'combat' ? 'perto' : 'longe'].slice(), golpes = []; while (all.length && golpes.length < (g >= 4 ? 4 : 3)) golpes.push(all.splice(Math.floor(r() * all.length), 1)[0]);
    const chefes = R.reg[c.reg].casas.filter((q) => R.reg[c.reg].boss.includes(q[2])), luta = pontos(R, c.reg, 1, r, null, (q) => !chefes.some((b) => Math.hypot(b[0] - q[0], b[1] - q[1]) < 520))[0], atos = [], dois = g >= 2 || r() < 0.35, quer = r() < 0.55 ? ['caca', 'pistas'] : ['pistas', 'caca']; let par = 60 + h * 25;
    for (const k of dois ? quer : [r() < 0.6 ? 'caca' : 'pistas']) {
        if (k === 'caca') { const caca = P.filter((s) => s !== sp || P.length < 2), s = (caca.length ? caca : P).map((x) => [-Math.abs(R.lv(x) - cl) + r() * 6 + Math.min(12, Q.sp[x] * 1.6), x]).sort((a, b) => b[0] - a[0])[0][1], each = Math.max(R.def(s).hp / Math.max(1, o.f.dps) + 6, 15 / Q.sp[s]), n = clamp(Math.round((280 + 25 * g) * (dois ? 0.7 : 1) / each), 5, 60); atos.push({ k, sp: s, n, p: 0 }); par += n * each; }
        else { const n = g >= 4 ? 4 : 3; atos.push({ k, n, p: 0, xy: pontos(R, c.reg, n, r, [luta]) }); par += n * 22; }
    }
    atos.push({ k: 'luta', xy: [luta] }, { k: 'rei' });
    return { id: S.hash(o.seed).toString(36), t: o.t, causa: c.causa, reg: c.reg, cid: c.cid, sp, asp: boss ? P.slice().sort((a, b) => Math.abs(R.lv(a) - cl) - Math.abs(R.lv(b) - cl))[0] || sp : sp, alvo: boss ? '' : X.nomeAlvo(def, r), nome: c.nome || '', tipo, golpes, est: o.f.est, atos, i: 0, q: 0, cam: 0, par: Math.round(par), g: +g.toFixed(2), s: Math.floor(r() * 1e9) };
}
/* o que reitexto precisa saber */
function contexto(R, m, j) {
    const def = R.def(m.sp) || { name: m.sp }, nomeSp = (s) => (R.def(s) || {}).name || s, H = (j && j.h) || [], u = H[H.length - 1], feito = ((j && j.fe) || []).slice().sort((a, b) => (D.FAMA[b[1]] || [0, 0])[1] - (D.FAMA[a[1]] || [0, 0])[1])[0];
    return { causa: m.causa, reg: R.nome(m.reg), cid: R.nome(m.cid), sp: nomeSp(m.sp), nomeSp, alvo: m.alvo || def.name + (/,/.test(def.name) ? ',' : ''), quem: m.alvo ? m.alvo + ', ' + X.um(nomeSp(m.sp)) : def.name, nome: m.nome, tipo: m.tipo, est: m.est, feito: feito && [feito[0], feito[1], R.nome(feito[2]), feito[3]], ultima: u ? (!u.ok ? 'perdeu' : u.nota >= 80 ? 'bem' : 'aperto') : '' };
}
module.exports = { retrato, passos, candidatas, sorteia, contexto, cidadeDe, pontos };
