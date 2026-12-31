'use strict';
/* Dragonmoor — CARAVANAS: tabelas (cidades, mercadores, mercadorias, bandidos, preços e limites). Regras em carvsrv.js, tela em public/carv.js. */

/* faz: o que a cidade produz e manda · quer: o que ela precisa receber · mala: o que o mercador dela vende aos jogadores nas outras cidades [item, preço mínimo, quantos traz].
   O preço da mala nunca fica abaixo de 1,7 x o que uma loja paga pelo item (carvsrv.js): não dá para comprar da caravana e revender com lucro. */
const CITIES = {
    lumbridge: { n: 'Aldeburgo', faz: ['Wheat', 'Potato', 'Logs'], quer: ['Iron Bar', 'Salmão Cru', 'Wool'], mala: [['Bread', 26, 12], ['Wheat Seed', 8, 20], ['Potato Seed', 14, 20], ['Cooked Pork', 30, 8]] },
    vila_real: { n: 'Vila Real', faz: ['Steel Bar', 'Bread'], quer: ['Wheat', 'Logs', 'Cooked Fish', 'Healing Herb'], mala: [['Greater Health Potion', 160, 6], ['Steel Arrow', 16, 60], ['Strength Potion', 130, 4], ['Gold Ring', 900, 1]] },
    porto_mares: { n: 'Porto de Marés', faz: ['Cooked Fish', 'Salmão Cru'], quer: ['Oak Logs', 'Wheat', 'Steel Bar'], mala: [['Salmão Cozido', 60, 10], ['Atum Cozido', 80, 8], ['Isca de Camarão', 8, 40], ['Iron Arrow', 8, 60]] },
    oasis: { n: 'Lahur', faz: ['Spider Silk', 'Gold Ore'], quer: ['Cooked Fish', 'Bread', 'Oak Logs'], mala: [['Fire Rune', 16, 60], ['Spider Silk', 40, 8], ['Lambari-do-Oásis Cozido', 40, 8], ['Amulet of Haste', 1800, 1]] },
    pedralta: { n: 'Pedralta', faz: ['Iron Bar', 'Coal'], quer: ['Bread', 'Cooked Pork', 'Wool'], mala: [['Iron Bar', 45, 12], ['Steel Bar', 110, 8], ['Steel Pickaxe', 340, 1], ['Steel Arrow', 16, 60]] },
    vila_farol: { n: 'Vila do Farol', faz: ['Salmão Cru', 'Wool'], quer: ['Potato', 'Iron Bar', 'Healing Herb'], mala: [['Robalo Assado', 45, 10], ['Isca Brilhante', 60, 10], ['Feather Arrow', 12, 60], ['Mana Potion', 70, 6]] },
    aldeia_yara: { n: 'Aldeia de Yara', faz: ['Healing Herb', 'Mana Blossom'], quer: ['Iron Bar', 'Wool', 'Bread'], mala: [['Healing Herb', 34, 15], ['Mana Seed', 46, 10], ['Piranha Cozida', 50, 8], ['Herb Seed', 24, 15]] },
    sol_poente: { n: 'Sol-Poente', faz: ['Gold Ore', 'Cowhide'], quer: ['Cooked Fish', 'Mana Blossom', 'Steel Bar'], mala: [['Earth Rune', 14, 60], ['Boar Tusk', 40, 6], ['Guard Potion', 130, 4], ['Ring of Vigor', 1800, 1]] },
    invernia: { n: 'Invernia', faz: ['Wolf Pelt', 'Mithril Ore'], quer: ['Coal', 'Bread', 'Cooked Pork', 'Healing Herb'], mala: [['Peixe-do-Gelo Cozido', 70, 8], ['Guard Potion', 130, 4], ['Mithril Arrow', 34, 50], ['Water Rune', 12, 60]] },
    corvalia: { n: 'Corvália', faz: ['Ectoplasm', 'Wool'], quer: ['Potato', 'Healing Herb', 'Iron Bar'], mala: [['Mind Rune', 10, 80], ['Mana Potion', 70, 6], ['Ectoplasm', 40, 8], ['Amulet of Warding', 1800, 1]] },
    vila_alta: { n: 'Vila Alta', faz: ['Wool', 'Cooked Pork'], quer: ['Salmão Cru', 'Iron Bar', 'Potato'], mala: [['Truta Assada', 45, 10], ['Air Rune', 10, 80], ['Wool', 20, 10], ['Carrot Seed', 8, 20]] },
    porto_aurora: { n: 'Estaleiro', faz: ['Oak Logs', 'Steel Bar'], quer: ['Coal', 'Cooked Pork', 'Spider Silk'], mala: [['Mithril Arrow', 34, 50], ['Greater Health Potion', 160, 6], ['Peixe-Lanterna Cozido', 60, 8]] },
    silvaluz: { n: 'Silvaluz', faz: ['Mana Blossom', 'Oak Logs'], quer: ['Bread', 'Gold Ore', 'Cooked Fish'], mala: [['Mana Potion', 70, 8], ['Feather Arrow', 12, 80], ['Mana Seed', 46, 10], ['Elven Bow', 3200, 1]] }
};
const NOME = { 'Wheat': 'trigo', 'Potato': 'batata', 'Logs': 'lenha', 'Iron Bar': 'barras de ferro', 'Steel Bar': 'barras de aço', 'Salmão Cru': 'salmão', 'Wool': 'lã', 'Bread': 'pão', 'Cooked Fish': 'peixe defumado', 'Healing Herb': 'erva curativa', 'Oak Logs': 'carvalho', 'Spider Silk': 'seda', 'Gold Ore': 'pepitas de ouro', 'Coal': 'carvão', 'Cooked Pork': 'carne salgada', 'Mana Blossom': 'flor de mana', 'Cowhide': 'couro', 'Wolf Pelt': 'peles', 'Mithril Ore': 'minério de mithril', 'Ectoplasm': 'ectoplasma', 'Iron Ore': 'minério de ferro', 'Copper Ore': 'minério de cobre', 'Tin Ore': 'minério de estanho', 'Raw Mutton': 'carne de ovelha', 'Raw Beef': 'carne de boi', 'Raw Fish': 'peixe fresco', 'Raw Pork': 'carne de porco', 'Raw Venison': 'carne de cervo', 'Raw Rabbit': 'carne de coelho', 'Raw Meat': 'carne', 'Deer Hide': 'couro de cervo', 'Raw Shrimp': 'camarão', 'Sardinha Crua': 'sardinha', 'Tilápia Crua': 'tilápia', 'Bagre-do-Brejo Cru': 'bagre', 'Lambari-do-Oásis Cru': 'lambari', 'Peixe-do-Gelo Cru': 'peixe do gelo' };
/* mercadores: [id, nome, sexo, cidade, corte, cabelo, pele, cor da roupa, fala] */
const MERCHANTS = [
    ['samira', 'Samira das Rotas', 'f', 'oasis', 5, '#1c1410', '#8d5a3a', '#b8452f', 'Do deserto até aqui, e nenhum grão de areia no café. Mentira, tem alguns.'],
    ['anselmo', 'Anselmo Roda-Torta', 'm', 'lumbridge', 0, '#8a8a92', '#e0ac7a', '#5d7a3a', 'A roda range, mas a mercadoria chega.'],
    ['ingrid', 'Ingrid Casaco-Grosso', 'f', 'invernia', 4, '#e8d8a8', '#f1d6b8', '#3a5fa8', 'Peles, peixe do gelo e histórias de lobo. As histórias são de graça.'],
    ['benedito', 'Benedito Maré', 'm', 'porto_mares', 3, '#3a2a1a', '#a86a42', '#1f8f7f', 'Cheiro de peixe é cheiro de dinheiro, freguês.'],
    ['odete', 'Odete Mil-Potes', 'f', 'aldeia_yara', 7, '#2a1a12', '#c98f63', '#7a3fa0', 'Raiz, folha e flor. Se não curar, tempera.'],
    ['valdir', 'Valdir Contas-Certas', 'm', 'vila_real', 1, '#5a3a1e', '#e0ac7a', '#8a6a2a', 'Preço de capital, com recibo e tudo.'],
    ['eulalia', 'Eulália Vela-Preta', 'f', 'corvalia', 1, '#0f0f16', '#f1d6b8', '#4a2a4a', 'De noite o preço é o mesmo. O medo é por sua conta.']
];
/* despachante de cada cidade: cuida das cargas dos jogadores */
const DESP = ['Rita Carimbo', 'Seu Osmar', 'Ivone Selos', 'Durval Balança', 'Cida Barbante', 'Mauro Caixote', 'Neide Rol', 'Jonas Lacre', 'Tereza Conta', 'Abílio Peso', 'Lurdes Guia', 'Hélio Rota', 'Marta Fardo'];
/* quem assalta, pelo nível do lugar */
const BANDS = ['goblin_base', 'ladrao_colina', 'pirata_saqueador', 'saqueador_estepe', 'bandido_deserto', 'guerreiro_corrompido', 'orc_alturas', 'dark_knight', 'cavaleiro_carmesim'];
/* carroças do jogador: quantidade, quanto paga a mais, quantos bandidos a mais atrai */
const TAM = [{ k: 'p', n: 'Carroça pequena', q: 10, f: 1, mais: 0 }, { k: 'm', n: 'Carroça média', q: 20, f: 1.5, mais: 1 }, { k: 'g', n: 'Carroça grande', q: 36, f: 2.1, mais: 2 }];

const RULES = {
    caravanas: [5, 0, 7, 'Caravanas de mercadores na estrada'], perigo: [1, 0, 4, 'Risco de assalto (vezes a tabela)'], parada: [7, 1, 60, 'Minutos que o mercador fica em cada cidade'], passo: [78, 30, 200, 'Velocidade da caravana'],
    paga: [7, 1, 200, 'Moedas por mapa de viagem, numa carga do jogador'], fianca: [0.25, 0, 1, 'Fiança da carroça (parte do pagamento)'], porDia: [6, 1, 100, 'Cargas por conta em 24 h'], ganho: [1500, 0, 1000000, 'Moedas de frete por conta em 24 h'], cofre: [8000, 0, 1000000, 'Moedas que as cidades pagam por cargas em 24 h, somando todo mundo'],
    leva: [0.34, 0.05, 1, 'Parte de cada mercadoria da caravana que uma conta pode comprar'], ajuda: [40, 0, 5000, 'Moedas para quem defende uma caravana']
};
const ALVO = 40, GASTA = 0.09;   // estoque saudável de cada mercadoria de fora, e quanto a cidade gasta por dia do jogo (parte do alvo)
const DAY = 20 * 60000, PARADO = 10 * 60000, FORA_MAX = 2 * 3600000;   // carroça largada longe do dono: 10 min · dono fora do jogo: 2 h
const FORA = 150;   // passos que a caravana anda para lá de cada divisa, antes de contar como no mapa vizinho (o mesmo FORA de public/carroca.js)
const LUTA_MAX = 150000, LOOK = { race: 'human', pants: '#4a3a2a' };
module.exports = { CITIES, NOME, MERCHANTS, DESP, BANDS, TAM, RULES, ALVO, GASTA, DAY, PARADO, FORA_MAX, FORA, LUTA_MAX, LOOK };
