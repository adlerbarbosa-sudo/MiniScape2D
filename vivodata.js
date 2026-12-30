'use strict';
/* Dragonmoor — VILA VIVA: tabelas (quem são os moradores, o que cada um produz, preços, limites e lugares).
   Só números e nomes; as regras ficam em vivosim.js e a ligação com o jogo em vivosrv.js.
   DIA = um dia do jogo (20 minutos reais, o mesmo relógio de public/env.js). Tudo aqui é contado em dias do jogo, menos os limites por conta, que valem por 24 horas reais. */
const DAY = 20 * 60 * 1000;

/* ============================ MERCADORIAS ============================
   base = preço de referência (moedas por unidade). Nas matérias-primas é quanto a LOJA paga ao morador; nos pratos e peças é quanto o JOGADOR paga.
   alvo = estoque saudável: abaixo dele o preço sobe, acima dele desce. Matéria-prima nunca é vendida ao jogador (é o que impede comprar barato aqui e devolver como encomenda). */
const RAW = {
    'Raw Venison': { shop: 'taverna', base: 8, alvo: 8, n: 'Carne de cervo' }, 'Raw Pork': { shop: 'taverna', base: 6, alvo: 8, n: 'Carne de porco' }, 'Raw Rabbit': { shop: 'taverna', base: 5, alvo: 10, n: 'Carne de coelho' }, 'Raw Meat': { shop: 'taverna', base: 5, alvo: 8, n: 'Carne crua' }, 'Raw Beef': { shop: 'taverna', base: 6, alvo: 4, n: 'Carne de vaca' },
    'Wheat': { shop: 'taverna', base: 2, alvo: 24, n: 'Trigo' }, 'Potato': { shop: 'taverna', base: 4, alvo: 10, n: 'Batata' },
    'Logs': { shop: 'forja', base: 3, alvo: 40, n: 'Lenha' }, 'Copper Ore': { shop: 'forja', base: 4, alvo: 12, n: 'Minério de cobre' }, 'Tin Ore': { shop: 'forja', base: 4, alvo: 12, n: 'Minério de estanho' }, 'Iron Ore': { shop: 'forja', base: 7, alvo: 36, n: 'Minério de ferro' }, 'Coal': { shop: 'forja', base: 7, alvo: 30, n: 'Carvão' },
    'Cowhide': { shop: 'forja', base: 6, alvo: 10, n: 'Couro de vaca' }, 'Deer Hide': { shop: 'forja', base: 8, alvo: 8, n: 'Couro de cervo' }, 'Wolf Pelt': { shop: 'forja', base: 9, alvo: 10, n: 'Pele de lobo' }
};
/* prato: receita, preço ao jogador, alvo no cardápio e quanto mata a fome */
const DISH = {
    'Cooked Meat': { n: 'Carne assada', of: [['Raw Meat', 1]], base: 15, alvo: 8, fome: 60 }, 'Cooked Rabbit': { n: 'Coelho assado', of: [['Raw Rabbit', 1]], base: 16, alvo: 8, fome: 60 }, 'Cooked Pork': { n: 'Porco assado', of: [['Raw Pork', 1]], base: 20, alvo: 8, fome: 75 }, 'Cooked Beef': { n: 'Bife assado', of: [['Raw Beef', 1]], base: 20, alvo: 4, fome: 75 }, 'Cooked Venison': { n: 'Cervo assado', of: [['Raw Venison', 1]], base: 24, alvo: 8, fome: 85 },
    'Bread': { n: 'Pão', of: [['Wheat', 3]], base: 10, alvo: 8, fome: 45 }, 'Baked Potato': { n: 'Batata assada', of: [['Potato', 1]], base: 12, alvo: 6, fome: 50 }
};
/* peça da vitrine: base = o preço que a loja já cobrava; nas que ela não vendia, o preço estimado de econ.js (gearPrice). sk = prática que o ferreiro precisa ter. max = quantas cabem */
const GEAR = {
    'Iron Sword': { n: 'Espada de Ferro', base: 320, sk: 0, max: 2 }, 'Iron Shield': { n: 'Escudo de Ferro', base: 280, sk: 0, max: 2 }, 'Iron Helmet': { n: 'Elmo de Ferro', base: 240, sk: 0, max: 2 }, 'Iron Body': { n: 'Armadura de Ferro', base: 520, sk: 5, max: 1 }, 'Longbow': { n: 'Arco Longo', base: 200, sk: 0, max: 2 }, 'Studded Hood': { n: 'Capuz Cravejado', base: 140, sk: 0, max: 2 }, 'Studded Body': { n: 'Armadura Cravejada', base: 520, sk: 8, max: 1 },
    'Wolf Hood': { n: 'Capuz de Lobo', base: 384, sk: 12, max: 1 }, 'Wolf Hide Body': { n: 'Armadura de Pele de Lobo', base: 875, sk: 18, max: 1 }, 'Steel Helmet': { n: 'Elmo de Aço', base: 384, sk: 20, max: 1 }, 'Steel Sword': { n: 'Espada de Aço', base: 511, sk: 20, max: 1 }, 'Steel Shield': { n: 'Escudo de Aço', base: 458, sk: 22, max: 1 }, 'Steel Body': { n: 'Armadura de Aço', base: 875, sk: 26, max: 1 }
};
const SMELT = { 'Bronze Bar': [['Copper Ore', 1], ['Tin Ore', 1]], 'Iron Bar': [['Iron Ore', 1]], 'Steel Bar': [['Iron Ore', 1], ['Coal', 2]] };
/* uso interno: ferramentas dos moradores e armas da guarda. Não vão para a vitrine. usos = turnos que duram */
const KIT = {
    machado: { n: 'Machado', of: [['Iron Ore', 2], ['Logs', 1]], preco: 34, usos: 7 }, picareta: { n: 'Picareta', of: [['Iron Ore', 2], ['Logs', 1]], preco: 34, usos: 7 }, arco: { n: 'Arco e flechas', of: [['Logs', 4], ['Iron Ore', 1]], preco: 34, usos: 6 }, enxada: { n: 'Enxada', of: [['Iron Ore', 1], ['Logs', 2]], preco: 24, usos: 9 },
    lanca: { n: 'Lança de ferro', of: [['Iron Ore', 3], ['Logs', 2]], preco: 60, usos: 14, at: 9 }, espada: { n: 'Espada de aço', of: [['Iron Ore', 2], ['Coal', 4]], preco: 90, usos: 18, at: 13, sk: 20 }
};
/* o que nunca acaba, no preço de hoje: começar o jogo não depende da vila */
const BASICS = { forja: ['Bronze Pickaxe', 'Bronze Axe', 'Bronze Sword', 'Bronze Shield', 'Bronze Body', 'Bronze Helmet', 'Wooden Shield', 'Leather Body', 'Leather Hood', 'Bronze Arrow', 'Iron Arrow', 'Coal'], taverna: ['Cooked Fish', 'Health Potion'] };

/* ============================ BICHOS ============================
   Por região: cabem K, nascem r por dia (crescem mais quando a região está pela metade). Sempre sobra um casal: nenhuma espécie some.
   loot = o que rende, em média. risco = chance de o caçador voltar ferido em cada encontro */
const ECO = {
    floresta: { n: 'Floresta Sombria', sp: { deer_base: [60, 0.14], boar_base: [60, 0.16], rabbit_base: [110, 0.26], wolf_base: [50, 0.13] } },
    trilha_elfica: { n: 'Trilha Élfica', sp: { deer_base: [60, 0.14], boar_base: [50, 0.16], wolf_base: [50, 0.13] } },
    pasto: { n: 'Pasto da vila', sp: { cow_base: [36, 0.18] } }
};
const PREY = {
    deer_base: { n: 'cervo', loot: [['Raw Venison', 1, 2], ['Deer Hide', 0.6, 1]], ace: 0.55, risco: 0.04 }, boar_base: { n: 'javali', loot: [['Raw Pork', 1, 2]], ace: 0.6, risco: 0.3 },
    rabbit_base: { n: 'coelho', loot: [['Raw Rabbit', 1, 1]], ace: 0.8, risco: 0 }, wolf_base: { n: 'lobo', loot: [['Wolf Pelt', 0.6, 1], ['Raw Meat', 0.8, 2]], ace: 0.6, risco: 0.42 }, cow_base: { n: 'vaca', loot: [['Raw Beef', 1, 3], ['Cowhide', 1, 2]], ace: 1, risco: 0 }
};

/* ============================ MORADORES ============================ look: espécie, roupa (c1) e pele (c2), como em npcDB */
const NPCS = {
    iara: { n: 'Caçadora Iara', job: 'cacador', look: ['fisher', '#5d7a3a', '#c98f63'] }, tobias: { n: 'Caçador Tobias', job: 'cacador', look: ['fisher', '#7a5a34', '#e0ac7a'] },
    rui: { n: 'Lenhador Rui', job: 'lenhador', look: ['farmer', '#a8452f', '#e0ac7a'] }, bras: { n: 'Minerador Brás', job: 'minerador', look: ['smith', '#6a7078', '#c98f63'] },
    benta: { n: 'Lavradora Benta', job: 'lavrador', look: ['farmer', '#c79a3a', '#8d5a3a'] }, nilo: { n: 'Aprendiz Nilo', job: 'aprendiz', look: ['smith', '#b8793a', '#f1c27d'] },
    ferreiro: { n: 'Ferreiro', job: 'ferreiro', fixo: 'forja' }, taverneiro: { n: 'Taverneiro', job: 'taverneiro', fixo: 'taverna' },
    guarda1: { n: 'Guarda Ravi', job: 'guarda', posto: 'portao_o' }, guarda2: { n: 'Guarda Lena', job: 'guarda', posto: 'portao_l' }, guarda3: { n: 'Guarda Caio', job: 'guarda', posto: 'portao_n' }, guarda4: { n: 'Guarda Ayla', job: 'guarda', posto: 'portao_s' }
};
/* nome do ofício, para qualquer pessoa */
const JOBS = { pescador: 'Pesca', pastor: 'Pastoreio', coletor: 'Colheita de ervas', povo: 'Gente da cidade', crianca: 'Criança', mercador: 'Comércio', caravaneiro: 'Caravanas', padre: 'Igreja', mago: 'Magia', guia: 'Guia', nobre: 'Governo', curandeiro: 'Cura', artesao: 'Artesanato', mercenario: 'Mercenário', cacador: 'Caçador', lenhador: 'Lenhador', minerador: 'Minerador', lavrador: 'Lavrador', aprendiz: 'Aprendiz do ferreiro', ferreiro: 'Ferreiro', taverneiro: 'Taverneiro', guarda: 'Guarda' };
const TOOL = { cacador: 'arco', lenhador: 'machado', minerador: 'picareta', lavrador: 'enxada', guarda: 'lanca', mercenario: 'lanca' }, SWAP = ['cacador', 'lenhador', 'minerador', 'lavrador'];   // SWAP: profissões que o Admin pode trocar entre si
/* rendimento de um turno: quantas unidades (ou, na caça, quantos encontros) */
const YIELD = { cacador: 7, lenhador: 15, minerador: 16, lavrador: 12, pescador: 11, pastor: 14, coletor: 11 }, META = { cacador: 60, lenhador: 42, minerador: 75, lavrador: 36, pescador: 60, pastor: 55, coletor: 50 },   // META: quanto vale, em moedas, um dia bom
     ORES = ['Iron Ore', 'Coal', 'Copper Ore', 'Tin Ore'], CROPS = { Wheat: { dias: 2, rende: 16 }, Potato: { dias: 2, rende: 9 } }, FIELDS = 3;

/* como cada ofício trabalha: at = lugar, k = atividade, g = o que traz (peso de cada coisa) */
const FAZ = { cacador: { k: 'caca' }, lenhador: { at: 'arvores', k: 'corta', g: { Logs: 1 } }, minerador: { at: 'minas', k: 'minera', g: { 'Iron Ore': 1, Coal: 1, 'Copper Ore': 1, 'Tin Ore': 1 } }, lavrador: { at: 'lavoura', k: 'colhe' } };
/* quem fica no posto: o que faz lá e como explica */
const POSTO = { mago: 'estuda', padre: 'atende', guarda: 'guarda', pescador: 'pesca' }, POR = { mercador: 'cuida das vendas', padre: 'recebe quem precisa', mago: 'estuda magias antigas', guia: 'orienta quem chega', guarda: 'cuida da segurança', lavrador: 'vende o que a terra dá', pescador: 'pesca e vende equipamento', ferreiro: 'cuida da forja', taverneiro: 'cuida da cozinha', nobre: 'cuida dos assuntos da cidade', curandeiro: 'prepara remédios' };
/* o que cada morador faz a cidade gastar por dia */
const USO = {};
/* ============================ PERIGO ============================ o que ronda cada portão: [espécie, vida, dano, quantos] */
const THREAT = { portao_o: ['wolf_base', 40, 7, 2], portao_n: ['goblin_base', 34, 6, 3], portao_l: ['skeleton_base', 46, 8, 2], portao_s: ['goblin_base', 34, 6, 2] };

/* ============================ REGRAS QUE O ADMIN PODE MUDAR ============================ [padrão, mínimo, máximo, texto] */
const RULES = {
    min: [0.75, 0.5, 1, 'Preço mínimo (vezes a base)'], max: [1.75, 1, 3, 'Preço máximo (vezes a base)'], passo: [0.02, 0.005, 0.1, 'Quanto o preço anda por dia do jogo'],
    pecas: [3, 1, 50, 'Peças por conta em 24 h'], pecasG: [8, 1, 200, 'Peças por guilda em 24 h'], pratos: [15, 1, 500, 'Pratos por conta em 24 h'], pratosG: [40, 1, 2000, 'Pratos por guilda em 24 h'],
    pecasV: [40, 1, 2000, 'Peças que a vila vende por dia, somando todo mundo'], pratosV: [250, 1, 20000, 'Pratos que a vila vende por dia, somando todo mundo'], ganhoV: [4000, 0, 2000000, 'Moedas de encomenda por dia, somando todo mundo'],
    ganho: [400, 0, 100000, 'Moedas de encomenda por conta em 24 h'], ganhoG: [1200, 0, 500000, 'Moedas de encomenda por guilda em 24 h'], perigo: [0.3, 0, 1, 'Chance de ataque aos portões por noite'],
    compra: [1, 0, 1, 'Ferreiro com vitrine compra dos jogadores: 1 sim, 0 não (vale em todas as cidades)']
};
const SHARE = 0.3, SHARE_G = 0.6;   // de uma encomenda, uma conta entrega no máximo 30% e uma guilda 60%
const PAY = 0.6;                     // morador paga 60% do preço do prato
const RESERVE = 8;                   // pratos que ficam para os moradores: o jogador não compra os últimos
const ORDER_MAX = 1.25;              // encomenda paga até 1,25 x a base da matéria-prima
const HOLD = 3 * 86400000;           // o que sai da vitrine não vai ao mercado nem à troca por 3 dias reais
const MONEY = { comfort: 90, float: { forja: 900, taverna: 500 }, tesouro: [400, 2500], ajuda: 40, soldo: 8, imposto: 0.1, total: 5000 };   // ajuda: o que o Reino manda por dia quando o cofre está baixo

/* ============================ LUGARES ============================
   Cada lugar é uma busca no mapa salvo, na ordem: vale a primeira que achar. Cidade redesenhada: os moradores se mudam sozinhos.
   { m: mapa, t: tipo, style | kind | to (regex do destino), n: qual deles } · { edge: mapa vizinho } · { in: regex do mapa interno, ... } */
const HOME = ['cottage', 'cabin', 'stone_house', 'townhouse'], V = 'lumbridge';
const PLACES = {
    forja: [{ m: V, t: 'portal', to: /^loja_ferreiro/ }, { m: V, t: 'house', style: ['smithy_shop', 'smithy'] }], forja_in: [{ in: /^loja_ferreiro$/, t: 'decor', kind: ['shop_counter'], dy: 46 }],
    taverna: [{ m: V, t: 'portal', to: /^taverna/ }, { m: V, t: 'house', style: ['tavern'] }], taverna_in: [{ in: /^taverna/, t: 'decor', kind: ['bar', 'shop_counter'], dy: 46 }],
    mesa: [{ in: /^taverna/, t: 'decor', kind: ['tavtable', 'stool', 'dining_table', 'bench'], many: 1 }, { m: V, t: 'decor', kind: ['tavtable'], many: 1 }, { m: V, t: 'decor', kind: ['bench'], many: 1 }],
    praca: [{ m: V, t: 'decor', kind: ['bench', 'fountain', 'well'], many: 1 }], quadro: [{ m: V, t: 'decor', kind: ['noticeboard'] }, { m: V, t: 'decor', kind: ['fountain', 'well'] }],
    lavoura: [{ m: V, t: 'decor', kind: ['scarecrow'], many: 1 }, { m: V, t: 'house', style: ['barn'] }], celeiro: [{ m: V, t: 'house', style: ['barn', 'windmill'] }], igreja: [{ m: V, t: 'house', style: ['church'] }],
    casa: [{ m: V, t: 'house', style: HOME, many: 1 }], portao: [{ m: V, edge: 'mina', gate: 1 }],
    portao_o: [{ m: V, edge: 'floresta', gate: 1 }], portao_l: [{ m: V, edge: 'mina', gate: 1 }], portao_n: [{ m: V, edge: 'covil', gate: 1 }], portao_s: [{ m: V, edge: 'rio', gate: 1 }],
    'mata:floresta': [{ m: 'floresta', t: 'enemy', kind: ['deer_base', 'boar_base', 'rabbit_base', 'wolf_base'], many: 1 }], 'mata:trilha_elfica': [{ m: 'trilha_elfica', t: 'enemy', kind: ['deer_base', 'boar_base', 'wolf_base'], many: 1 }],
    arvores: [{ m: 'floresta', t: 'tree', many: 1 }, { m: V, t: 'tree', many: 1 }], minas: [{ m: 'mina', t: ['rock_iron', 'rock_coal', 'rock_copper', 'rock_tin'], many: 1 }]
};
/* onde os caçadores vão (quanto vale a ida: 1 = perto), nome dos portões, quem cuida da forja e da taverna, por onde chega a caravana */
const HUNT = { floresta: 1, trilha_elfica: 0.75 }, GATE = { portao_o: 'oeste', portao_l: 'leste', portao_n: 'norte', portao_s: 'sul' }, SMITH = 'ferreiro', COOK = 'taverneiro', ROAD = 'portao_l';
module.exports = { CHUVA: [0, 0.75, 0.28], FAZ, META, POSTO, POR, USO, HUNT, GATE, SMITH, COOK, ROAD, NAME: 'Aldeburgo', DAY, RAW, DISH, GEAR, SMELT, KIT, BASICS, ECO, PREY, NPCS, JOBS, TOOL, SWAP, YIELD, ORES, CROPS, FIELDS, THREAT, RULES, SHARE, SHARE_G, PAY, RESERVE, ORDER_MAX, HOLD, MONEY, PLACES, VILLAGE: V };
