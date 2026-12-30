'use strict';
/* Dragonmoor — MISSÕES DO REI: as palavras. Tudo sai de quem recebe (o que fez, onde é conhecido, como luta, como foi a última missão) e do que está acontecendo no mundo.
   Nenhum texto supõe se o jogador é homem ou mulher. A mesma semente dá sempre o mesmo texto, então nada disto precisa ser guardado. */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/* ---------- português ---------- */
const MASC = new Set(['fantasma', 'cultista', 'pirata']), FEM = new Set(['serpente', 'serpe', 'árvore']);
const parts = (n) => { const m = String(n).match(/^(.*?)((?:\s(?:de|da|do|das|dos|sob)\s|-de-|-d'|,\s).*)?$/); return [m[1], m[2] || '']; };
const fem = (n) => { const w = String(n).split(/[\s\-,]/)[0].toLowerCase(); return FEM.has(w) || (/a$/.test(w) && !MASC.has(w)); };
const pl1 = (w) => (/ão$/.test(w) ? w.slice(0, -2) + 'ões' : /al$|ol$|ul$/.test(w) ? w.slice(0, -1) + 'is' : /el$/.test(w) ? w.slice(0, -2) + 'éis' : /il$/.test(w) ? w.slice(0, -1) + 's' : /m$/.test(w) ? w.slice(0, -1) + 'ns' : /[rz]$/.test(w) ? w + 'es' : /s$/.test(w) ? w : w + 's');
const plural = (n) => { const [a, b] = parts(n); return a.split(/(\s|-)/).map((w) => (/^[\s-]?$/.test(w) ? w : pl1(w))).join('') + b; };
const muitos = (q, n) => q + ' ' + (q === 1 ? n : plural(n)), um = (n) => (fem(n) ? 'uma ' : 'um ') + n;
const LUGAR = { f: ['floresta', 'mina', 'estrada', 'trilha', 'masmorra', 'praia', 'catacumba', 'fortaleza', 'baía', 'gruta', 'selva', 'encosta', 'savana', 'rota', 'estepe', 'tundra', 'geleira', 'caverna', 'charneca', 'clareira', 'montanha', 'cidadela', 'costa', 'cratera', 'cripta', 'vila', 'aldeia', 'casa', 'torre'], fp: ['ruínas', 'falésias', 'dunas', 'colinas', 'catacumbas'], mp: ['campos', 'picos', 'salões'], m: ['vale', 'covil', 'bosque', 'pântano', 'deserto', 'passo', 'cemitério', 'vulcão', 'ninho', 'mangue', 'templo', 'cânion', 'lago', 'solar', 'planalto', 'navio', 'oásis', 'porto', 'estaleiro', 'castelo', 'bairro'] };
const SEM = /^(vila (real|alta)|porto de)/i;   // cidades que se dizem sem artigo
const gen = (n) => { const w = String(n).split(' ')[0].toLowerCase(); if (SEM.test(n)) return ''; for (const g of Object.keys(LUGAR)) if (LUGAR[g].includes(w)) return g; return ''; };
const ART = { f: 'a', fp: 'as', m: 'o', mp: 'os', '': '' }, o = (n) => (ART[gen(n)] ? ART[gen(n)] + ' ' : '') + n, em = (n) => (ART[gen(n)] ? 'n' + ART[gen(n)] : 'em') + ' ' + n, de = (n) => (ART[gen(n)] ? 'd' + ART[gen(n)] : 'de') + ' ' + n, a = (n) => ({ f: 'à', fp: 'às', m: 'ao', mp: 'aos', '': 'a' }[gen(n)]) + ' ' + n, por = (n) => ({ f: 'pela', fp: 'pelas', m: 'pelo', mp: 'pelos', '': 'por' }[gen(n)]) + ' ' + n;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- nomes dos alvos ---------- por parentesco do bicho */
const NOMES = {
    wolf: ['Rasga-Luar', 'Fome Velha', 'Cicatriz', 'Dente-de-Inverno', 'Uivo Sem Fim', 'Manto Cinza'], spider: ['Mil-Fios', 'Mãe das Teias', 'Olho-de-Vidro', 'Costura-Ossos', 'Sussurro'], bat: ['Asa-de-Fuligem', 'Grito Seco', 'Sombra Alta', 'Bico-de-Ferro', 'Corta-Vento'], snake: ['Laço Negro', 'Presa-Funda', 'Anel de Escamas', 'Língua-de-Cinza', 'Corrente Viva'],
    boar: ['Quebra-Cercas', 'Casco-de-Pedra', 'Marfim Torto', 'Aríete', 'Lombo-de-Ferro'], slime: ['Poço Sem Fundo', 'Devora-Botas', 'Lodo-Mãe', 'O Que Escorre', 'Fome Mole'], goblin: ['Três-Dedos', 'Rouba-Sinos', 'Risada Ruim', 'Faca-Cega', 'Dono da Ponte'], orc: ['Punho Vermelho', 'Quebra-Escudos', 'Mão-de-Machado', 'Sem-Perdão', 'Garganta-de-Ferro'],
    skeleton: ['Juramento Partido', 'Lança Enterrada', 'Osso-Rei', 'O Que Não Descansou', 'Elmo Vazio'], ghost: ['Vela Apagada', 'Choro Antigo', 'O Sem-Nome', 'Eco do Poço', 'Véu Frio'], darkmage: ['Livro Queimado', 'Voz de Baixo', 'Olho Aberto', 'Mestre das Cinzas', 'Tinta Negra'], golem: ['Peso do Mundo', 'Racha-Muros', 'Passo-Tardo', 'Coração de Laje', 'Montanha Torta'], troll: ['Come-Pontes', 'Clava Funda', 'Barriga-de-Pedra', 'Sete Fomes', 'Mão Pesada'], whelp: ['Faísca Ruim', 'Brasa Nova', 'Asa Curta', 'Herdeiro do Fogo'], dragon: ['Céu em Chamas', 'Coroa de Fogo', 'Última Sombra'], _: ['O Que Vigia', 'Sombra do Vale', 'Pesadelo Antigo']
};
const nomeAlvo = (def, r) => { const L = own(NOMES, def && def.species) ? NOMES[def.species] : NOMES._; return L[Math.floor(r() * L.length)]; };

/* ---------- o que o Rei lembra de você ---------- feito: [t, tipo, cidade, detalhe] */
const FEITO = {   // c: nome da cidade, d: detalhe (nome de quem, da região ou do chefe)
    socorro: (c, d) => ['Contaram-me que você parou para levantar ' + (d || 'alguém que tinha caído') + ' ' + em(c) + '.', cap(em(c)) + ', ' + (d || 'um morador') + ' diz que está de pé por sua causa.'], portao: (c) => ['Os guardas ' + de(c) + ' falam de quem segurou o portão ao lado deles. Falam de você.', 'Soube que o portão ' + de(c) + ' não caiu, e que você estava lá.'], regiao: (c, d) => ['Os viajantes voltaram a passar ' + por(d || c) + ', e dizem o seu nome.', 'Ninguém pediu, e mesmo assim você foi limpar ' + (d ? o(d) : 'os arredores ' + de(c)) + '.'],
    chefe: (c, d) => ['Chegou até aqui a notícia: ' + (d || 'um dos senhores das feras') + ' caiu pela sua mão.', cap(d || 'uma fera antiga') + ' assustava ' + o(c) + ' havia dias. Você resolveu.'], invasao: (c) => ['Quando a horda veio ' + a(c) + ', você ficou. Isso se nota, mesmo de um trono.'], encomenda: (c) => ['O quadro de encomendas ' + de(c) + ' tem o seu nome mais de uma vez.'],
    missao: (c, d) => [(d || 'Um morador') + ', ' + de(c) + ', me escreveu só para falar de você.'], caravana: (c) => ['Os mercadores que chegam ' + a(c) + ' perguntam por você antes de sair com a carroça.'], rei: () => ['Você já cumpriu a minha palavra uma vez.']
};
/* ---------- a causa ---------- c: { reg, cid, alvo, sp, quem, item } */
const CAUSA = {
    infestacao: { t: (c) => 'As feras ' + de(c.reg), s: (c) => ['Faz dias que ninguém caça ' + em(c.reg) + ', e os bichos perderam o medo. Quem manda lá é ' + c.quem + '.', cap(o(c.reg)) + ' já não é nossa: ' + plural(c.sp) + ' andam em bando atrás de ' + c.quem + '.'], n: (c) => cap(em(c.reg)) + ', os monstros tomaram conta: faz tempo que ninguém caça lá.' },
    chefe: { t: (c) => 'O nome que ninguém diz', s: (c) => [c.alvo + ' voltou a mandar ' + em(c.reg) + ', e há dias ninguém tem coragem de ir até lá.', 'Mandei três homens ' + a(c.reg) + '. Voltou um, e só repete um nome: ' + c.alvo + '.'], n: (c) => 'Há dias ninguém derruba ' + c.alvo + ', ' + em(c.reg) + '.' },
    fome: { t: (c) => 'A mesa vazia ' + de(c.cid), s: (c) => ['Falta caça ' + em(c.reg) + ', e a mesa ' + de(c.cid) + ' está ficando vazia. Os caçadores acham os restos: antes deles passa ' + c.quem + '.'], n: (c) => 'Falta caça ' + em(c.reg) + ', e a mesa ' + de(c.cid) + ' já sente.' },
    portao: { t: (c) => 'O portão ' + de(c.cid), s: (c) => ['O portão ' + de(c.cid) + ' cedeu. Quem levou os bichos até lá está ' + em(c.reg) + ': ' + c.quem + '.', cap(o(c.cid)) + ' perdeu a última luta no portão. Eles vão voltar, a menos que alguém derrube ' + c.quem + '.'], n: (c) => 'O portão ' + de(c.cid) + ' cedeu no último ataque.' },
    vinganca: { t: (c) => 'Por ' + (c.nome || 'quem não voltou'), s: (c) => [(c.nome || 'Uma pessoa ' + de(c.cid)) + ' saiu para trabalhar e voltou nos braços dos outros. Quem fez isso está ' + em(c.reg) + ': ' + c.quem + '.'], n: (c) => (c.nome || 'Uma pessoa') + ', ' + de(c.cid) + ', voltou com ferimentos ' + de(c.reg) + '.' },
    estrada: { t: (c) => 'A caravana que não chegou', s: (c) => ['Uma caravana saiu para levar comida ' + a(c.cid) + ' e não chegou. Acharam uma roda ' + em(c.reg) + ', e os rastros de ' + c.quem + '.'], n: (c) => 'Uma caravana ' + de(c.cid) + ' se perdeu ' + em(c.reg) + '.' },
    invasao: { t: (c) => 'O que sobrou da horda', s: (c) => ['A horda que passou ' + por(c.reg) + ' não perdeu, só foi embora. Quem a chamou ficou: ' + c.quem + '.'], n: (c) => 'A horda que atacou ' + o(c.reg) + ' não foi vencida.' }
};
const ESTILO = { combat: ['Você luta de perto, e ele sabe: quando o chão se marcar, saia de baixo antes de pensar em bater.', 'Dizem que você não recua. Desta vez, recue na hora certa.'], ranged: ['Você gosta de distância. Ele não vai deixar: não fique no mesmo lugar por dois tiros seguidos.', 'Arco nenhum salva quem para de andar.'], magic: ['A sua magia pede calma, e ele não dá calma a ninguém. Conjure andando.', 'Guarde mana para o fim. É no fim que ele piora.'] };
const ULTIMA = { bem: ['Da última vez você fez parecer fácil. Por isso esta não é.', 'Venceu bem demais a anterior. Procurei algo à sua altura.'], aperto: ['Da última vez foi por pouco. Quero ver o que você aprendeu.'], perdeu: ['A anterior não terminou como eu queria. A coroa não esquece, mas também não guarda rancor.'] };
const FIM = ['Vá sem alarde e volte com a notícia.', 'Não é um favor que peço a qualquer um.', 'O reino não vai saber que pedi. Eu vou.'];
const TIPO = { duelo: 'Ele luta sem ajuda, e não precisa de nenhuma.', trio: 'São três, e lutam como um só.', matilha: 'Quando estiver perdendo, vai chamar o bando.' };
const pick = (l, r) => l[Math.floor(r() * l.length)];

/* carta inteira. c vem de reimissao.contexto */
function carta(c, r) {
    const L = [], f = c.feito; if (f && own(FEITO, f[1])) L.push(pick(FEITO[f[1]](f[2], f[3]), r)); else L.push('O seu nome anda na boca do povo ' + de(c.cid) + '.');
    L.push(pick(CAUSA[c.causa].s(c), r)); if (c.tipo !== 'duelo') L.push(TIPO[c.tipo]); if (c.ultima) L.push(pick(ULTIMA[c.ultima], r)); L.push(pick(ESTILO[c.est] || ESTILO.combat, r)); L.push(pick(FIM, r)); return L;
}
const titulo = (c) => cap(CAUSA[c.causa].t(c));
const ato = (x, c) => (x.k === 'caca' ? 'Derrote ' + muitos(x.n, c.nomeSp(x.sp)) + ' ' + em(c.reg) : x.k === 'pistas' ? 'Procure ' + x.n + ' rastros ' + em(c.reg) : x.k === 'luta' ? 'Desafie ' + c.quem : 'Volte ao Rei, no salão do trono');
/* a audiência: o Rei comenta COMO a pessoa fez */
function audiencia(n, favor, por, merc) {
    const L = []; L.push(n >= 90 ? 'Rápido, limpo e sem queda. Em toda a corte não há três que fariam o mesmo.' : n >= 75 ? 'Bem feito. Já vi capitães voltarem com menos.' : n >= 50 ? 'Está feito, e o reino dorme melhor. Você também sangrou, eu sei.' : 'Foi mais longe e mais feio do que eu queria. Mas você voltou, e ele não.');
    L.push(favor ? 'Peça o que quiser: tem um Favor meu.' : merc ? 'Os seus mercenários lutaram bem. O favor eu guardo para quem vai sozinho.' : por === 'trava' ? 'Um favor meu não sai duas vezes seguidas. Mas eu vi o que você fez.' : n >= 80 ? 'Faltou pouco para eu lhe dever um favor.' : 'Fique com o ouro da coroa, e com a minha palavra.'); return L;
}
/* o mestre de armas, depois de uma derrota: uma dica pelo motivo */
const DICA = { caiu: ['Ele marca o chão antes de bater. Pare de atacar e saia da marca.', 'Você tem três goles de cura por luta. Guarde um para o fim.'], tempo: ['O tempo acabou. Use as habilidades assim que voltarem.', 'Você passou mais tempo correndo do que batendo. Volte a bater logo depois da marca.'], fugiu: ['Quem sai de perto do estandarte perde a luta. Fique na clareira.'], sumiu: ['A luta parou no meio e ele foi embora. Volte quando tiver tempo.'] };
module.exports = { plural, muitos, um, fem, o, em, de, a, por, cap, nomeAlvo, CAUSA, carta, titulo, ato, audiencia, DICA, pick };
