'use strict';
/* Dragonmoor — MISSÕES VIVAS: a ponte com o mundo vivo (vivosrv.js, vivomundo.js). É o único arquivo daqui que conhece o motor das cidades.
   Lê: quem mora em cada cidade, onde está agora, o que fez no dia, por que está assim e o que falta. Só leitura, e de pouco em pouco (LE), porque muita tela pede ao mesmo tempo.
   Escreve só pelas funções do contrato (lembra, anima, recebe, addFama): quem cumpre uma missão muda o dia da pessoa, o estoque e a fama da cidade de verdade.
   Mundo vivo desligado: tudo volta vazio e as missões seguem com o dia sorteado (mvmotor.js). */
const PF = require('./public/mvperfil.js'), D = require('./mvdata.js'), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), LE = 2500, DIA = 1200000;
/* ofício do motor → ofício daqui e, quando o nome é outro, como se diz */
const OF = { cacador: 'cacador', lenhador: 'lenhador', minerador: 'minerador', lavrador: 'lavrador', pescador: 'pescador', pastor: 'pastor', coletor: 'curandeiro', aprendiz: 'ferreiro', ferreiro: 'ferreiro', guarda: 'guarda', mercenario: 'guarda', caravaneiro: 'mercador', mercador: 'mercador', taverneiro: 'taverneiro', padre: 'sacerdote', mago: 'sabio', guia: 'guia', nobre: 'nobre', curandeiro: 'curandeiro', artesao: 'artesao', crianca: 'crianca', povo: 'morador' };
const TIT = { coletor: ['Coletor de ervas', 'Coletora de ervas'], aprendiz: ['Aprendiz do ferreiro', 'Aprendiz do ferreiro'], mercenario: ['Mercenário', 'Mercenária'], caravaneiro: ['Caravaneiro', 'Caravaneira'] };
/* o que o motor já mede não se sorteia: só vale quando aconteceu */
const MEDE = { cacador: ['nada', 'boa', 'ferida', 'arco', 'sumiram'], pescador: ['vazia', 'cheia', 'rasgou'], lenhador: ['machado', 'lenha', 'boa', 'medo'], minerador: ['veio', 'galeria', 'picareta', 'cansaco'], ferreiro: ['ferro', 'carvao', 'prima', 'encomenda'], lavrador: ['colheita', 'seca'], taverneiro: ['panela', 'cheia'], guarda: ['noite', 'calma', 'parceiro', 'fio'], mercador: ['atraso', 'venda', 'roubo'], curandeiro: ['ervas'], _: ['fome', 'doente', 'briga'] };
/* humor de -100 a 100 → a régua daqui (radiante 13, contente 5, em paz acima de -5) */
const regua = (h) => (h > 55 ? 13 + (h - 55) / 9 : h > 18 ? 5 + (h - 18) * 0.21 : h > -16 ? -4.9 + (h + 16) * 0.29 : -5 + (h + 16) / 5);

module.exports = function createPonte(o) {   // o: { vivo(), now, bicho(map, sp): dá para o jogador caçar ali? }
    const now = o.now, latch = new Map(); let E = null, at = -1e9, ver = 0, ids = [];
    const M = () => { const v = o.vivo && o.vivo(); try { return v && v._ && v._.M && v._.load() ? v._.M : null; } catch (e) { return null; } };
    /* a foto: por referência da pessoa, por peça do mapa e por código do fio; e quem está em cada mapa */
    function ler() {
        const t = now(); if (E !== undefined && t - at < LE && t >= at) return E; at = t; const m = M(), on = m && o.vivo().cidades && m.C.size ? m : null; if (!on) { if (E) { ver++; ids = []; } return (E = null); }
        const L = [...on.C.values()]; if (!E || L.length !== ids.length || L.some((c, i) => ids[i] !== c.D)) {
            ids = L.map((c) => c.D); ver++; E = { P: new Map(), peca: new Map(), fio: new Map(), em: new Map(), M: on };
            for (const c of L) for (const id of Object.keys(c.D.NPCS)) { const q = c.D.NPCS[id], S = c.D.SIG, r = S && id.startsWith(S + '_') ? id.slice(S.length + 1) : id, p = { ref: c.id + '/' + r, r, cid: c.id, id, q, w: q.w, e: q.e || null, of: '', job: '' }; E.P.set(p.ref, p); E.fio.set(q.w, p); if (q.e) E.peca.set(q.e[0] + '|' + q.e[1], p); }
        }
        E.em.clear(); for (const p of E.P.values()) { const c = on.C.get(p.cid), n = c && c.V.S.npc[p.id]; p.c = c; p.n = n || null; if (!n) continue; if (p.job !== n.job) { const novo = p.job; p.job = n.job; p.of = OF[n.job] || 'morador'; if (novo && p.cast) veste(p.cast, p); } p.m = n.act && !n.emp ? n.act.m : ''; if (p.m) { const l = E.em.get(p.m); if (l) l.push(p); else E.em.set(p.m, [p]); } }
        return E;
    }
    /* a pessoa por trás de um NPC daqui */
    const de = (c) => { if (!ler()) return null; const p = c.ref ? E.P.get(c.ref) : E.peca.get(c.map + '|' + c.id); if (p) p.cast = c; return p && p.n ? p : null; };
    function veste(c, p) { const f = PF.perfil(c.dbKey, { name: p.q.n, vida: { of: p.of, g: PF.sexo(p.q.n), je: jeito(p) } }, c.k), t = TIT[p.job]; if (t) f.titulo = t[f.g === 'f' ? 1 : 0]; if (c.ref) c.pf = f; }
    /* o jeito daqui sai do jeito que o motor deu à pessoa: a medida que mais foge do meio */
    function jeito(p) { const j = p.q.j; if (!j) return undefined; const [e, v] = Object.entries(j).map(([k, x]) => [k, x - 50]).filter(([k, x]) => k !== 'coragem' || x < 0).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0], brava = j.coragem >= 50; return { calma: v > 0 ? 'sabio' : brava ? 'rabugento' : 'nervoso', simpatia: v > 0 ? 'brincalhao' : brava ? 'desconfiado' : 'timido', generosidade: v > 0 ? 'doce' : 'desconfiado', esforco: v < 0 ? 'brincalhao' : brava ? 'orgulhoso' : 'nervoso', coragem: 'timido' }[e]; }
    /* quem já morava no mapa e tem nome próprio (Mercadora Elda) usa o ofício e o jeito dela, não os do Mercador comum */
    const quem = (map, id) => { const p = ler() && E.peca.get(map + '|' + id); return p && p.n ? { of: p.of, je: jeito(p) } : null; };
    /* moradores novos: não têm peça no mapa salvo */
    const extra = () => { if (!ler()) return []; const L = []; for (const p of E.P.values()) if (!p.e && p.n) L.push({ map: p.cid, id: 'vv_' + p.w, dbKey: 'vv_' + p.r, name: p.q.n, vv: p.w, ref: p.ref, vida: { of: p.of, g: PF.sexo(p.q.n), je: jeito(p) }, titulo: TIT[p.job] }); return L; };
    /* a peça que a tela tem desta pessoa agora: a do mapa, se está em casa; senão a figura que anda */
    const tela = (c) => { const p = de(c); return p && (!p.e || p.m !== p.e[0]) ? 'vv_' + p.w : c.id; };
    const pos = (c) => { const p = de(c); if (!p) return c.vv ? null : { map: c.map, x: c.x, y: c.y }; if (!p.m) return null; const q = p.c.V.place(p.n); return { map: q.m, x: q.x, y: q.y }; };
    /* quem é a peça que o jogador tocou → a chave { ref } ou { map, id } */
    const fio = (w) => (ler() && E.fio.get(w)) || null;
    /* quem está neste mapa: { fora: [refs de quem mora em outro], some: (c) => saiu daqui } */
    const visita = (map) => (ler() ? (E.em.get(map) || []).filter((p) => (p.e ? p.e[0] : p.cid) !== map) : []), saiu = (c) => { const p = de(c); return !!p && p.m !== c.map; };

    /* ============================ O DIA DE VERDADE ============================ */
    const MOD = (p) => PF.hash(p.ref) % 2, REAL = (v, k) => v && v.length && v.find((p) => k.test(p[2]));
    function dia(c) {
        const p = de(c); if (!p) return null; const { n, c: cid, q } = p, V = cid.V, S = V.S, job = n.job, of = c.pf.of, t = S.t, meu = OF[job] === of, pq = (n.pq || []).filter((x) => t - x[0] < DIA * 1.3).sort((a, b) => b[0] - a[0]), tem = (re) => REAL(pq, re), falta = (k) => own(cid.D.RAW, k) && V.ratio(k) < 0.35, est = V.M.estado(p.id), h = n.h0 && n.h0[0] >= S.day - 1 ? n.h0 : null, x = {}; let ev = '', cara = '', foi = null; const e = (k, m) => { if (!ev) { ev = k; foi = m || null; } };
        const mal = n.hp < 60 && (foi = tem(/feriu|^caiu/)); if (n.act && n.act.k === 'caido') return { ev: '', th: [['Está no chão, precisa de socorro', -20]], cara: 'ferido', t: 'c', s: -18 };
        const sp = (k, m) => { if (k && m && o.bicho(m, k)) { x.sp = k; x.map = m; } };
        if (mal) { cara = 'ferido'; const f = foi; if (meu && job === 'cacador') { sp((h && h[6]) || n.presa, n.reg); e('ferida', f); } else if (meu && (job === 'guarda' || job === 'mercenario')) e('noite', f); else if (meu && job === 'lenhador') e('medo', f); else if (meu && job === 'minerador') e('galeria', f); else e('doente', f); }
        else if (n.fome < 15 || (n.fome < 50 && (foi = pq.find((z) => t - z[0] < DIA * 0.5 && /passou fome|nada para comer/.test(z[2]))))) { cara = 'faminto'; e('fome', foi); }
        else if (meu && n.kit && !(n.tool > 0) && { cacador: 1, lenhador: 1, minerador: 1, guarda: 1, mercenario: 1, pescador: 1 }[job]) e({ cacador: 'arco', lenhador: 'machado', minerador: 'picareta', pescador: 'rasgou' }[job] || 'fio', tem(/ferramenta/));
        if (!ev && meu) {
            const nada = tem(/mãos vazias/), pouco = tem(/rendeu pouco/), bom = tem(/^o trabalho rendeu$/), pior = nada && (!bom || nada[0] > bom[0]) ? nada : null;
            if (job === 'cacador') { const fe = tem(/^se feriu ca/); if (fe) { sp((h && h[6]) || n.presa, n.reg); e('ferida', fe); } else if (pior) { sp(n.presa, n.reg); e('nada', pior); } else if (tem(/não há caça/) || (pouco && !bom)) e('sumiram', tem(/não há caça/) || pouco); else if (bom) { sp((h && h[5]) || n.presa, n.reg); e('boa', bom); } }
            else if (job === 'pescador') { if (pior) e('vazia', pior); else if (bom) e('cheia', bom); } else if (job === 'lavrador') { if (bom && !(falta('Wheat') || falta('Potato'))) e('colheita', bom); else if (pior || pouco) e('seca', pior || pouco); }
            else if (job === 'lenhador') { if (falta('Logs')) e('lenha', pior || pouco); else if (bom) e('boa', bom); } else if (job === 'minerador') { if (bom) e('veio', bom); else if (pior || pouco) e('cansaco', pior || pouco); }
            else if (job === 'coletor' || job === 'curandeiro') { if (falta('Healing Herb')) e('ervas', pior || pouco); } else if (job === 'ferreiro' || job === 'aprendiz') { const v = S.shop.forja.vit.length; if (falta('Iron Ore')) e('ferro'); else if (falta('Coal')) e('carvao'); else if (Object.keys(cid.D.GEAR).length) { if (v >= 5) e('prima'); else if (v < 2) e('encomenda'); } }
            else if (job === 'taverneiro') { let a = 0, b = 0; for (const k of Object.keys(cid.D.DISH)) { a += S.prato[k] || 0; b += cid.D.DISH[k].alvo || 0; } if (b) { if (a < b * 0.35) e('panela'); else if (a > b * 0.95) e('cheia'); } }
            else if (job === 'guarda' || job === 'mercenario') { if (tem(/defendeu o portão/) || tem(/^caiu def/)) e('noite', tem(/defendeu o portão/)); else if (tem(/ se feriu$/)) e('parceiro', tem(/ se feriu$/)); else if (est !== 'irritado' && n.hu > -10 && S.day % 2 === MOD(p)) e('calma'); }
            else if (job === 'caravaneiro' || job === 'mercador') { if (tem(/perdeu carga/)) e('roubo', tem(/perdeu carga/)); else if (tem(/^a viagem a .* rendeu/)) e('venda', tem(/^a viagem a .* rendeu/)); else if (tem(/não vendeu|ninguém comprou/)) e('encalhe', tem(/não vendeu|ninguém comprou/)); }
        }
        const br = !ev && tem(/^discutiu com /); if (br) { const quem = [...E.P.values()].find((z) => z.cid === p.cid && z.q.n === br[2].slice(13)); if (quem) { const k = o.chave(quem); if (k) x.a = k; } e('briga', br); }
        const th = pq.filter((z) => z !== foi && !/ cumpriu "| conversou com /.test(z[2]) && Math.abs(z[1]) >= 5).concat(pq.filter((z) => z !== foi && z[1] > 1 && z[1] < 5).slice(0, 1)).slice(0, 3).map((z) => [z[2][0].toUpperCase() + z[2].slice(1), Math.max(-18, Math.min(16, Math.round(z[1] * 0.7) || (z[1] > 0 ? 1 : -1)))]); if (n.fome > 92 && th.length < 3) th.push(['Comeu bem', 3]); if (est === 'assustado' && !cara) cara = 'assustado';
        /* o acontecido fica por um terço do dia do jogo: não muda no meio da conversa */
        const f = S.day * 3 + Math.floor(V.frac() * 2.99), k = p.ref, L = latch.get(k); if (L && L.f === f && L.of === of && !(cara === 'ferido' && !L.cara)) { return { ev: L.ev, x: L.x, th, cara: /ferido|faminto/.test(L.cara) ? L.cara : cara === 'assustado' ? cara : '', t: L.t, s: regua(n.hu || 0), est }; } const r = { f, of, ev, x, cara, t: 'd' + f }; latch.set(k, r); return { ev, x, th, cara, t: r.t, s: regua(n.hu || 0), est };
    }
    /* uma comida em falta é normal; a cidade só sente quando falta quase metade delas ou a panela inteira */
    /* a cidade agora. null: esta cidade não está no motor */
    function cidade(id) {
        const c = ler() && E.M.C.get(id); if (!c) return null; const V = c.V, S = V.S, R = c.D.RAW, out = [], L = Object.keys(R).concat(Object.keys(c.D.DISH)).filter((k) => own(D.ITENS, k) && V.ratio(k) < 0.35 && (!own(R, k) || (S.falta[k] || 0) >= 1)), cru = Object.keys(R).filter((k) => R[k].shop === 'taverna'), pouco = L.filter((k) => cru.includes(k)), com = pouco.length >= Math.max(2, cru.length * 0.4) || V.fome() < Object.keys(S.npc).length * 0.6 ? pouco[0] || L.find((k) => !own(R, k)) : '', duro = L.filter((k) => own(R, k) && R[k].shop === 'forja'), mat = duro.find((k) => /^(Logs|Iron Ore|Coal)$/.test(k)) || (duro.length >= Object.keys(R).filter((k) => R[k].shop === 'forja').length * 0.4 ? duro[0] : '');
        if (com) out.push({ tipo: 'fome', item: com }); if (mat) out.push({ tipo: 'material', item: mat }); const l = S.log.filter((x) => S.t - x.t < DIA * 1.2), r = l.filter((x) => x.k === 'perigo' && /portão/i.test(x.x)).pop(); if (S.raid) out.push({ tipo: 'ataque', t: S.t, sp: S.raid.sp }); else if (r && S.fimRaid) out.push({ tipo: S.fimRaid.win ? 'defesa' : 'ataque', t: r.t, sp: S.fimRaid.sp || '' });
        const cv = l.filter((x) => x.k === 'caravana' && /^Cheg/.test(x.x)).pop(), pd = l.filter((x) => /ataque na estrada|não chegou|se perdeu/i.test(x.x)).pop(); if (pd) out.push({ tipo: 'perdida', t: pd.t }); else if (cv) out.push({ tipo: 'caravana', t: cv.t }); return out;
    }
    /* o melhor amigo de verdade, se está por perto */
    const amigo = (c) => { const p = de(c), k = p && p.c.V.M.melhor(p.id), q = k && [...E.P.values()].find((z) => z.cid === p.cid && z.id === k); return q && q.n && !q.n.emp && !q.n.vg ? o.chave(q) || '' : ''; };
    const chuva = (id) => { const c = ler() && E.M.C.get(id); return !!(c && c.V.S.wet); };

    /* ============================ O QUE A MISSÃO MUDA LÁ ============================ */
    const lembra = (c, u, tipo, texto, valor) => { const p = de(c), v = p && o.vivo(); if (p && v.lembra) try { v.lembra(p.ref, { quem: u, tipo, texto: String(texto).slice(0, 80), valor }); } catch (e) { console.error('[missões vivas] lembrança', e); } };
    const sarou = (c) => { const p = de(c), l = p && latch.get(p.ref); if (l && (l.cara === 'ferido' || l.cara === 'faminto')) l.cara = ''; };
    function feita(m, g, to, u, nota) {   // g: quem pediu · to: quem recebeu
        lembra(g, u, 'missao', u + ' cumpriu "' + m.t + '"', 4 + nota * 4); sarou(g); if (to && to !== g) { const s = m.v === 'socorro'; lembra(to, u, s ? 'ajudou' : 'missao', s ? u + ' trouxe ajuda' : u + ' trouxe algo de ' + g.nome, s ? 14 : 5); if (s) sarou(to); }
        const p = de(g), v = p && o.vivo(); if (p && m.item && m.v === 'trazer' && v.recebe) try { v.recebe(m.item, m.n, 'missão de ' + g.nome, p.cid); } catch (e) { console.error('[missões vivas] estoque', e); }
    }
    const fama = (u, q, why, cid) => { const v = ler() && E.M.C.has(cid) && o.vivo(); if (v && v.addFama && q > 0) try { v.addFama(u, q, why, cid); } catch (e) { console.error('[missões vivas] fama', e); } };
    return { extra, quem, de, tela, pos, fio, visita, saiu, dia, cidade, chuva, amigo, latch: (c) => (latch.get((de(c) || {}).ref) || {}).ev, lembra, feita, fama, on: () => !!ler(), ver: () => { ler(); return ver; }, medido: (c, src, ev) => !!de(c) && (MEDE[src === 'ge' ? '_' : c.pf.of] || []).includes(ev), solta: () => { E = undefined; at = -1e9; latch.clear(); ids = []; ver++; } };
};
module.exports.OF = OF; module.exports.TIT = TIT; module.exports.MEDE = MEDE;
