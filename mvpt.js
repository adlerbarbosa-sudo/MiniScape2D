'use strict';
/* Dragonmoor — MISSÕES VIVAS: o português das falas. Artigo, plural e concordância de bichos, coisas, lugares e NPCs, para "três lobos cinzentos" e "na Floresta Sombria" saírem certos
   também para o que for criado depois no Dev. Usado por mvmotor.js; conferido em tests/mv.js (parte "texto"). */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const NUM = [[], ['um', 'uma'], ['dois', 'duas'], 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove', 'vinte'];
const num = (n, f) => { const v = NUM[n]; return Array.isArray(v) && v.length ? v[f ? 1 : 0] : v && v.length ? v : String(n); };
const LINK = /^(da|do|das|dos|de|d'|sob|a|o|em|com|no|na|contra)$/i, HYP = { 'aranha-tigre': 'aranhas-tigre', 'sapo-boi': 'sapos-boi' }, INV = new Set(['orc', 'troll', 'yeti']);
function plural(w) {   // uma palavra
    const l = w.toLowerCase(); if (own(HYP, l)) return HYP[l]; if (/-/.test(w)) { const p = w.split('-'); return p.map((x, i) => (i && LINK.test(p[i - 1]) || /^d'/.test(x) || LINK.test(x) ? x : i && /^d'|^de$|^do$/.test(p[1]) ? x : plural(x))).join('-'); }
    if (INV.has(l)) return w + 's'; if (/ão$/.test(l)) return w.slice(0, -2) + (/^(capitão)$/.test(l) ? 'ães' : /^(irmão)$/.test(l) ? 'ãos' : 'ões'); if (/[aeiouãáéíóúê]$/.test(l)) return w + 's'; if (/m$/.test(l)) return w.slice(0, -1) + 'ns';
    if (/[rz]$/.test(l)) return w + 'es'; if (/ês$/.test(l)) return w.slice(0, -2) + 'eses'; if (/s$/.test(l)) return w; if (/[aou]l$/.test(l)) return w.slice(0, -1) + 'is'; if (/el$/.test(l)) return w.slice(0, -2) + 'éis'; if (/il$/.test(l)) return w.slice(0, -1) + 's'; return w + 's';
}
const plurals = (s) => { const W = s.split(' '); let stop = false; return W.map((w) => { if (LINK.test(w)) stop = true; return stop ? w : plural(w); }).join(' '); };
/* feminino pela primeira palavra; FEM e MASC são as exceções */
const FEM = new Set('serpente serpe harpia fada gárgula víbora árvore vespa planta águia múmia alma tecelã rainha bruxa feiticeira faroleira'.split(' ')), MASC = new Set('pirata guarda fantasma necromante sentinela vigia jarl skald padre druida contrabandista cultista leviatã'.split(' '));
const isF = (s) => { const w = String(s).toLowerCase().split(/[ -]/)[0]; return FEM.has(w) ? true : MASC.has(w) ? false : /(a|ã|ade|agem)$/.test(w); };
/* bicho: nome do catálogo -> formas. "Lobo Cinzento" -> lobo cinzento / lobos cinzentos */
function mob(name) { const s = name.replace(/\s*\(.*\)$/, ''), own1 = /,/.test(s), low = own1 ? s : s.split(' ').map((w) => w.toLowerCase()).join(' '), f = isF(s); return { s: low, p: own1 ? low : plurals(low), f, um: (f ? 'uma ' : 'um ') + low, o: (f ? 'a ' : 'o ') + low, do: (f ? 'da ' : 'do ') + low, os: (f ? 'as ' : 'os ') + (own1 ? low : plurals(low)), dos: (f ? 'das ' : 'dos ') + (own1 ? low : plurals(low)), n: (q) => (q === 1 ? (f ? 'uma ' : 'um ') + low : num(q, f) + ' ' + plurals(low)) }; }
/* coisa: [singular, plural, feminino] da tabela ITENS; sem tabela, sai do rótulo */
function item(label, t) { const s = t ? t[0] : label.toLowerCase(), p = t ? t[1] : plurals(label.toLowerCase()), f = t ? !!t[2] : isF(label); return { s, p, f, um: (f ? 'uma ' : 'um ') + s, os: (f ? 'as ' : 'os ') + p, dos: (f ? 'das ' : 'dos ') + p, n: (q) => (q === 1 ? (f ? 'uma ' : 'um ') + s : num(q, f) + ' ' + p) }; }
/* lugar: com artigo quando a primeira palavra pede ("na Mina de Pedra", "em Pedralta") */
const LF = new Set('taverna floresta mina casa estrada trilha masmorra praia fortaleza baía gruta selva aldeia encosta savana rota estepe tundra geleira caverna charneca clareira montanha cidadela costa cratera cripta sala loja base vila catacumba'.split(' ')), LM = new Set('vale covil bosque pântano deserto oásis cemitério vulcão ninho mangue templo cânion lago solar planalto estaleiro navio castelo porão bairro passo porto'.split(' ')), LFP = new Set('ruínas falésias dunas colinas catacumbas'.split(' ')), LMP = new Set('campos picos salões'.split(' ')), NOART = new Set(['Vila Real', 'Vila Alta', 'Porto de Marés']);
function place(name) { const w = name.toLowerCase().split(' ')[0], k = NOART.has(name) ? '' : LF.has(w) ? 'a' : LM.has(w) ? 'o' : LFP.has(w) ? 'as' : LMP.has(w) ? 'os' : ''; return { n: name, o: k ? k + ' ' + name : name, no: k ? 'n' + k + ' ' + name : 'em ' + name, do: k ? 'd' + k + ' ' + name : 'de ' + name, ao: k === 'o' || k === 'os' ? 'a' + k + ' ' + name : k ? (k === 'a' ? 'à ' : 'às ') + name : 'a ' + name }; }
/* NPC: "a Ferreira Dalva", "o Taverneiro", "Clara" (nome próprio sozinho vai sem artigo). g: 'f' ou 'm' */
const BARE = /^(Clara|Nina|Dona|Seu|Ingrid|Kage|Sir|Curumim|Bento|Nura|Astrid|Elise)\b/;
function npc(name, g) { const n = name.replace(/, (a|o) .*$/, ''), a = BARE.test(name) ? '' : g === 'f' ? 'a' : 'o'; return { n, g, o: a ? a + ' ' + n : n, do: a ? 'd' + a + ' ' + n : 'de ' + n, ao: a === 'a' ? 'à ' + n : a ? 'ao ' + n : 'a ' + n, no: a ? 'n' + a + ' ' + n : 'em ' + n, por: a === 'a' ? 'pela ' + n : a ? 'pelo ' + n : 'por ' + n, com: 'com ' + (a ? a + ' ' : '') + n, ele: g === 'f' ? 'ela' : 'ele' }; }
/* {chave} no texto; {o/a} concorda com quem fala; {A/B|algo.g}... só as duas formas usadas: "cansad{o/a}" e "{=amigo:sozinho/sozinha}" */
function fill(t, v, g) {
    let s = t.replace(/\{([^{}|/=]*)\/([^{}|/=]*)\}/g, (m, a, b) => (g === 'f' ? b : a)).replace(/\{=(\w+):([^{}/]*)\/([^{}/]*)\}/g, (m, k, a, b) => (v[k] && (v[k].f || v[k].g === 'f') ? b : a));
    s = s.replace(/\{([a-z0-9]+)(?:\.([a-z]+))?\}/gi, (m, k, p) => { const x = own(v, k) ? v[k] : undefined; if (x === undefined || x === null) return m; if (typeof x !== 'object') return String(x); const q = x[p || 'n']; return typeof q === 'function' ? q(v.n || 1) : q === undefined ? m : q; });
    return s.replace(/(^|(?:^|[^.])[.!?]\s+)([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()).replace(/\s+/g, ' ').trim();
}
module.exports = { num, plural, plurals, isF, mob, item, place, npc, fill };
