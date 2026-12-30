'use strict';
/* Dragonmoor — MUNDO VIVO: a cabeça de cada morador. Jeito (fixo da pessoa), humor, lembranças e relações. Só regras e números, sem IA e sem rede.
   • jeito: cinco medidas de 0 a 100, tiradas do nome da pessoa e do ofício. Nunca mudam, então nem são salvas. Cada uma muda decisões que dá para ver:
       coragem → que bicho caça e se briga ou foge · esforco → hora extra ou pausa · simpatia → conversa ou volta cedo · generosidade → divide comida e moeda · calma → quanto uma coisa ruim pesa
   • humor: -100 a 100. Fatos empurram (feel) e o tempo traz de volta ao normal da pessoa. Cada empurrão guarda o motivo, para a pessoa saber explicar.
   • lembrança: até 8 por pessoa; a que pesa menos sai primeiro. Lugar onde se feriu, lugar bom, quem ajudou.
   • relação: com até 6 moradores e 6 jogadores.
   Tudo mora no estado da vila (n.hu, n.pq, n.me, n.re, n.jg, n.pr) e usa o sorteio da vila, então o mesmo começo dá sempre a mesma história. */
const DAY = 1200000, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const EIXOS = ['coragem', 'esforco', 'simpatia', 'generosidade', 'calma'];
const VIES = { guarda: [20, 6, 0, 0, 8], mercenario: [22, 4, -4, -6, 2], cacador: [14, 8, -6, 0, 0], minerador: [6, 10, -6, 0, 0], lenhador: [6, 8, 0, 0, 0], mercador: [0, 8, 12, -10, 4], caravaneiro: [12, 8, 8, -4, 4], padre: [0, 0, 10, 22, 16], taverneiro: [0, 6, 16, 6, 4], mago: [4, 6, -8, 0, 10], guia: [4, 0, 16, 6, 6], crianca: [4, -14, 14, 6, -8], curandeiro: [0, 6, 10, 18, 12] };
/* palavras que servem para qualquer pessoa: [alto, baixo] */
const PAL = { coragem: ['valente', 'prudente'], esforco: ['persistente', 'sem pressa'], simpatia: ['gentil', 'de poucas palavras'], generosidade: ['de bom coração', 'cuida bem das moedas'], calma: ['paciente', 'de pavio curto'] };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function jeito(nome, job) { const o = {}, b = VIES[job] || [0, 0, 0, 0, 0]; EIXOS.forEach((e, i) => { const h = hash(nome + '|' + e), a = (h & 0xffff) / 65535, c = (h >>> 16) / 65535; o[e] = Math.round(clamp(8 + (a * 0.65 + c * 0.35) * 84 + b[i], 4, 96)); }); return o; }
const tracos = (j) => EIXOS.map((e) => [e, Math.abs(j[e] - 50)]).sort((a, b) => b[1] - a[1]).slice(0, 2).filter((x) => x[1] > 12).map(([e]) => PAL[e][j[e] > 50 ? 0 : 1]);
/* estado → como se diz */
const DIZ = { radiante: 'de ótimo humor', contente: 'de bom humor', tranquilo: 'em paz', cansado: 'com cansaço', preocupado: 'com preocupação', irritado: 'com raiva', triste: 'triste', assustado: 'com medo' };

function make(S, J, rnd) {   // J[id] = jeito
    const base = (id) => (J[id].calma + J[id].simpatia - 100) / 7;
    /* algo aconteceu: v de -40 a 40. tipo: raiva | medo | pena | cansa | '' */
    function feel(id, v, txt, tipo) {
        const n = S.npc[id]; if (!n || !v) return; const j = J[id], w = v < 0 ? v * (1.35 - j.calma / 140) : v * (0.8 + j.simpatia / 250); n.hu = Math.round(clamp((n.hu || 0) + w, -100, 100));
        if (txt) { const P = n.pq || (n.pq = []), o = P.find((p) => p[2] === txt); if (o) { o[0] = S.t; o[1] = Math.round(w); } else P.push([S.t, Math.round(w), txt, tipo || '']); while (P.length > 4) P.splice(P.reduce((a, p, i) => (Math.abs(p[1]) / (1 + (S.t - p[0]) / DAY) < Math.abs(P[a][1]) / (1 + (S.t - P[a][0]) / DAY) ? i : a), 0), 1); }
    }
    /* de madrugada: o humor volta um pouco ao normal da pessoa e motivo velho some */
    function daily(id) { const n = S.npc[id], b = base(id); n.hu = Math.round(b + ((n.hu || 0) - b) * (0.5 + (100 - J[id].calma) / 500)); if (n.pq) { n.pq = n.pq.filter((p) => S.t - p[0] < DAY * 2.5); if (!n.pq.length) delete n.pq; } if (n.me) { n.me = n.me.filter((m) => S.t - m.t < DAY * (6 + Math.abs(m.v))); if (!n.me.length) delete n.me; } }
    function estado(id) {
        const n = S.npc[id], h = n.hu || 0, last = (tipo, d) => (n.pq || []).some((p) => p[3] === tipo && S.t - p[0] < DAY * d); if (last('medo', 0.12)) return 'assustado'; if (h > 55) return 'radiante'; if (h > 18) return 'contente'; if (h > -16) return n.hp < 40 || last('cansa', 0.25) ? 'cansado' : 'tranquilo';
        const P = (n.pq || []).filter((p) => p[1] < 0).sort((a, b) => a[1] - b[1])[0]; if (P && P[3] === 'pena') return 'triste'; if ((P && P[3] === 'raiva') || J[id].calma < 38) return 'irritado'; return h < -48 ? 'triste' : 'preocupado';
    }
    const motivos = (id) => (S.npc[id].pq || []).slice().sort((a, b) => b[0] - a[0]).map((p) => p[2]).slice(0, 3);
    /* lembrança: { k: tipo, t, x: texto, q: quem ou lugar, v: peso -30..30 } */
    function lembra(id, k, x, q, v) { const n = S.npc[id], M = n.me || (n.me = []), o = M.find((m) => m.k === k && m.q === (q || '')); if (o) { o.t = S.t; o.x = x; o.v = clamp(Math.round(o.v * 0.5 + v), -30, 30); } else M.push({ k, t: S.t, x, q: q || '', v }); while (M.length > 8) M.splice(M.reduce((a, m, i) => (peso(m) < peso(M[a]) ? i : a), 0), 1); }
    const peso = (m) => Math.abs(m.v) / (1 + (S.t - m.t) / (DAY * 4));
    /* quanto a lembrança daquele lugar puxa a pessoa para lá (positivo) ou para longe (negativo) */
    const sente = (id, q) => (S.npc[id].me || []).reduce((a, m) => (m.q === q ? a + m.v / (1 + (S.t - m.t) / (DAY * 3)) : a), 0);
    const few = (o, max) => { const K = Object.keys(o); if (K.length > max) { K.sort((a, b) => Math.abs(o[a]) - Math.abs(o[b])); delete o[K[0]]; } };
    function rel(a, b, v) { const n = S.npc[a], R = n.re || (n.re = {}); R[b] = Math.round(clamp((own(R, b) ? R[b] : 0) + v, -100, 100)); if (!R[b]) delete R[b]; few(R, 6); return own(R, b) ? R[b] : 0; }
    function gosta(id, user, v) { const n = S.npc[id], R = n.jg || (n.jg = {}); R[user] = Math.round(clamp((own(R, user) ? R[user] : 0) + v, -100, 100)); few(R, 6); return own(R, user) ? R[user] : 0; }
    const laco = (a, b) => (S.npc[a].re && own(S.npc[a].re, b) ? S.npc[a].re[b] : 0), melhor = (id) => { const R = S.npc[id].re || {}; let b = '', v = 20; for (const k of Object.keys(R)) if (R[k] > v && S.npc[k]) { v = R[k]; b = k; } return b; };
    return { feel, daily, estado, motivos, lembra, sente, rel, gosta, laco, melhor, J };
}
/* o que veio do disco: tamanho e formato certos, o resto cai fora */
function clean(n) {
    const isO = (v) => !!v && typeof v === 'object' && !Array.isArray(v); n.hu = Number.isFinite(n.hu) ? clamp(n.hu, -100, 100) : 0; n.pq = Array.isArray(n.pq) ? n.pq.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && typeof p[2] === 'string').slice(0, 4) : []; if (!n.pq.length) delete n.pq;
    n.me = Array.isArray(n.me) ? n.me.filter((m) => isO(m) && typeof m.k === 'string' && typeof m.x === 'string' && Number.isFinite(m.t) && Number.isFinite(m.v)).slice(0, 8) : []; if (!n.me.length) delete n.me; for (const k of ['re', 'jg']) { if (!isO(n[k])) { delete n[k]; continue; } for (const q of Object.keys(n[k])) if (!Number.isFinite(n[k][q])) delete n[k][q]; }
}
module.exports = { make, jeito, tracos, clean, DIZ, EIXOS, hash };
