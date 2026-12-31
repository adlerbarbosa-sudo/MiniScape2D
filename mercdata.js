'use strict';
/* Dragonmoor — MERCENÁRIOS: tabelas (quem são, o que cada tipo faz, preço e limites). Regras em mercsrv.js, tela em public/merc.js.
   Só números e nomes: para mudar o equilíbrio, mexa aqui (ou em Dev > Mercenários, que muda as RULES sem publicar versão). */

/* ============================ TIPOS ============================
   vida, dano: vezes o de um jogador típico do mesmo nível · ritmo: ms entre golpes · longe: de que distância luta
   alvo: peso na escolha de quem o monstro ataca (o jogador vale 1) · cura: parte da vida máxima devolvida ao contratante a cada ritmoC */
const CLASSES = {
    espadachim: { n: 'Espadachim', d: 'Bate forte de perto.', vida: 1.7, dano: 0.42, ritmo: 1300, longe: 34, alvo: 0.7, preco: 1 },
    escudeiro: { n: 'Escudeiro', d: 'Chama o monstro para ele e aguenta o tranco.', vida: 3.4, dano: 0.22, ritmo: 1500, longe: 32, alvo: 2.6, preco: 1.1 },
    arqueiro: { n: 'Arqueiro', d: 'Dano alto de longe, mas cai fácil.', vida: 1.1, dano: 0.5, ritmo: 1500, longe: 165, alvo: 0.15, preco: 1.1 },
    curandeiro: { n: 'Curandeiro', d: 'Cura você e os companheiros durante a luta.', vida: 1.2, dano: 0.12, ritmo: 1900, longe: 130, alvo: 0.12, cura: 0.045, ritmoC: 3200, preco: 1.25 }
};
/* postos: nível de quem começa, até onde a prática leva, nível de combate que o jogador precisa ter, e diária (moedas por 20 min) */
const RANKS = [
    { n: 'Recruta', lv: 14, teto: 26, pede: 1, base: 35 },
    { n: 'Veterano', lv: 38, teto: 52, pede: 25, base: 110 },
    { n: 'Elite', lv: 66, teto: 80, pede: 50, base: 320 }
];
/* roupa por tipo e posto: peças do catálogo do jogo, só para o desenho */
const GEAR = {
    espadachim: [['Iron Sword', null, 'Leather Body', null], ['Steel Sword', null, 'Steel Body', 'Steel Helmet'], ['Mithril Sword', null, 'Mithril Body', 'Mithril Helmet']],
    escudeiro: [['Iron Sword', 'Wooden Shield', 'Iron Body', 'Iron Helmet'], ['Steel Sword', 'Steel Shield', 'Steel Body', 'Steel Helmet'], ['Mithril Sword', 'Dragonscale Shield', 'Mithril Body', 'Mithril Helmet']],
    arqueiro: [['Shortbow', null, 'Leather Body', 'Leather Hood'], ['Longbow', null, 'Studded Body', 'Studded Hood'], ['Elven Bow', null, 'Ranger Body', 'Ranger Hood']],
    curandeiro: [['Staff', null, 'Apprentice Robe', null], ['Water Staff', null, 'Adept Robe', null], ['Mystic Staff', null, 'Mystic Robe', null]]
};

/* ============================ OS DA CASA ============================
   [id, nome, sexo, tipo, posto, raça, corte, cabelo, pele, barba, frase]. Têm vida própria: moeda, prática, amizade com quem os contrata, ferimento e folga.
   Quando os da casa estão ocupados, a guilda manda recrutas (nomes em RECRUTAS): ninguém consegue "comprar" todos e deixar os outros sem ajuda. */
const NAMED = [
    ['bruna', 'Bruna Pedraforte', 'f', 'escudeiro', 1, 'human', 4, '#7a3a1a', '#e0ac7a', 0, 'Fica atrás de mim e bate. O resto eu seguro.'],
    ['caetano', 'Caetano Meia-Lua', 'm', 'espadachim', 1, 'human', 1, '#2a1a12', '#8d5a3a', 1, 'Eu cobro caro porque volto vivo.'],
    ['ligia', 'Lígia Olho-Fino', 'f', 'arqueiro', 1, 'elf', 7, '#d8b05a', '#f1d6b8', 0, 'Se eu errar, foi o vento.'],
    ['teodoro', 'Irmão Teodoro', 'm', 'curandeiro', 1, 'human', 0, '#8a8a92', '#e0ac7a', 1, 'Não garanto milagre. Garanto curativo.'],
    ['grommel', 'Grommel Barba-Curta', 'm', 'escudeiro', 2, 'dwarf', 2, '#a8432a', '#e0ac7a', 1, 'Dragão? De novo? Está bem, mas eu escolho a cerveja.'],
    ['isaura', 'Isaura da Lâmina', 'f', 'espadachim', 2, 'human', 5, '#1c1c24', '#c98f63', 0, 'Aponte. Eu vou.'],
    ['vento', 'Vento-Baixo', 'm', 'arqueiro', 2, 'elf', 3, '#c9c9d2', '#d9b48a', 0, 'Silêncio agora. Ele ainda não viu a gente.'],
    ['serafina', 'Serafina Orvalho', 'f', 'curandeiro', 2, 'elf', 7, '#6a4aa8', '#f1d6b8', 0, 'Respira fundo. Já passa.'],
    ['joca', 'Joca Três-Dedos', 'm', 'espadachim', 0, 'human', 3, '#5a3a1e', '#e0ac7a', 0, 'Perdi dois, mas os outros três são bons.'],
    ['marli', 'Marli do Escudo', 'f', 'escudeiro', 0, 'human', 1, '#c8483a', '#f1c27d', 0, 'Esse escudo era a porta da minha casa.'],
    ['piu', 'Piu da Funda', 'm', 'arqueiro', 0, 'human', 6, '#3a2a1a', '#a86a42', 0, 'Troquei a funda por um arco. Quase igual.'],
    ['donana', 'Dona Ana das Ervas', 'f', 'curandeiro', 0, 'human', 4, '#d8d8d8', '#c98f63', 0, 'Mastiga isso e não reclama.'],
    ['rurik', 'Rurik Neve-Velha', 'm', 'espadachim', 2, 'human', 2, '#e8e4d8', '#f1d6b8', 1, 'No Norte isso aqui seria um dia calmo.'],
    ['zuleica', 'Zuleica das Areias', 'f', 'espadachim', 1, 'human', 5, '#1a1410', '#8d5a3a', 0, 'Já guardei caravana pior que essa.'],
    ['ombro', 'Tonho Ombro-de-Boi', 'm', 'escudeiro', 1, 'human', 0, '#4a2a1a', '#a86a42', 1, 'Pode vir. Pode vir mais um.'],
    ['nadir', 'Nadir Pena-Longa', 'f', 'arqueiro', 1, 'human', 1, '#6a2a1a', '#e0ac7a', 0, 'Conto as flechas e as moedas, sempre.']
];
const RECRUTAS = [['Abel', 'm'], ['Berta', 'f'], ['Ciro', 'm'], ['Dora', 'f'], ['Elias', 'm'], ['Flora', 'f'], ['Gil', 'm'], ['Hilda', 'f'], ['Ivo', 'm'], ['Janaína', 'f'], ['Leco', 'm'], ['Mira', 'f'], ['Nico', 'm'], ['Olga', 'f'], ['Pedrinho', 'm'], ['Quitéria', 'f'], ['Raul', 'm'], ['Sônia', 'f'], ['Tito', 'm'], ['Vera', 'f']];
const HAIR = ['#2a1a12', '#5a3a1e', '#a8432a', '#d8b05a', '#1c1c24', '#8a8a92'], SKIN = ['#f1d6b8', '#e0ac7a', '#c98f63', '#a86a42', '#8d5a3a'], FALA = ['É o meu primeiro contrato. O segundo, se contar o de ontem.', 'Aprendo rápido!', 'A guilda disse que era fácil.', 'Trouxe até lanche.'];

/* ============================ REGRAS QUE O ADMIN PODE MUDAR ============================ [padrão, mínimo, máximo, texto] */
const RULES = {
    preco: [1, 0.1, 10, 'Preço dos contratos (vezes a tabela)'], minutos: [20, 5, 60, 'Minutos de um contrato de chefe ou de caça ao item'], minLivre: [10, 2, 60, 'Minutos da ajuda livre'], livre: [2, 0.5, 10, 'Preço da ajuda livre (vezes a tabela)'], caca: [1, 0.2, 10, 'Preço da caça ao item (vezes a conta da raridade)'], porDia: [8, 1, 100, 'Contratos por conta em 24 h'], juntos: [40, 0, 200, 'Mercenários trabalhando ao mesmo tempo, no jogo todo'],
    parte: [0.5, 0, 0.8, 'Maior parte da vida do monstro que mercenários podem tirar'], chefe: [0.7, 0.1, 1, 'Dessa parte, quanto vale em chefes'], forca: [1, 0.1, 5, 'Dano dos mercenários (vezes a tabela)'], agir: [8, 2, 60, 'Segundos que eles seguem batendo sem você bater']
};
const SHARE = [0, 0.25, 0.4, 0.45, 0.5];          // parte da vida que 1, 2, 3 ou 4 mercenários podem tirar, no máximo. O resto, e o golpe final, é do jogador
const PREMIO = 0.3;                               // chefe: do preço, 30% é prêmio, e só fica com eles se o chefe cair
const DUPLA = 2, ESCOLTA = 4;                      // caça ao item e ajuda livre: até 2. Chefe ou carga na estrada: até 4
const ESTENDE = { min: 10, vezes: 3 };             // estender: mais 10 min pelo preço por minuto do próprio contrato, até 3 vezes
/* caça ao item: quanto mais raro, mais caro. 1 em 10 custa 2 vezes a tabela, 1 em 100 custa 3, 1 em 1.000 custa 4. Quem cai quase sempre não precisa de contrato */
const RARO = { max: 0.5, piso: 1.5, teto: 6 }, raridade = (p) => Math.min(RARO.teto, Math.max(RARO.piso, 1 + Math.log10(1 / Math.max(1e-6, p))));
const NUNCA = /^(Pet|Sela) |^Coins$/;              // montaria e pet nunca entram na caça ao item
const QUEDA = 30000, FERIDO = 20 * 60000;          // no chão: 30 s. Caiu duas vezes: vai embora e fica 20 min se tratando
const LARGA = 2 * 3600000;                         // jogador fora do jogo por 2 h: o contrato acaba e o que não foi usado volta pelo correio
const FOLGA = 1500;                                // moedas guardadas a partir das quais um mercenário da casa tira folga depois do serviço
/* mapas e monstros em que mercenário não entra: o que é de todo mundo (Colosso, invasão, portão da vila), instâncias, dentro de casa e o castelo */
const FORA = /^(casa|guilda|fenda|castelo|loja_|base_|aventureiros|taverna)/;
module.exports = { CLASSES, RANKS, GEAR, NAMED, RECRUTAS, HAIR, SKIN, FALA, RULES, SHARE, PREMIO, DUPLA, ESCOLTA, ESTENDE, RARO, raridade, NUNCA, QUEDA, FERIDO, LARGA, FOLGA, FORA };
