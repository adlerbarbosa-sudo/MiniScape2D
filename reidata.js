'use strict';
/* Dragonmoor — MISSÕES DO REI: tabelas (fama, patentes, graus, causas, palavras do Rei e regras do Admin).
   Só números e nomes. As contas ficam em reisim.js; a ligação com o jogo, em reisrv.js; a tela, em public/rei.js e public/reiadm.js.
   Não é o evento do Admin (royalfavor.js): aquele continua igual. Aqui a missão nasce sozinha e é de uma pessoa só. O prêmio certo são moedas, fama e patente; o Favor do Rei é bônus de quem faz MUITO bem (nota). */

/* ============================ REGRAS QUE O ADMIN PODE MUDAR ============================ [padrão, mínimo, máximo, texto] */
const RULES = {
    nota: [90, 50, 101, 'Nota que rende um Favor do Rei (101 = nunca)'], trava: [14, 0, 365, 'Dias entre um Favor e outro para a mesma pessoa'], fama: [60, 10, 1000, 'Fama para o Rei mandar uma carta'], teto: [40, 5, 1000, 'Fama que uma pessoa ganha por dia, no máximo'],
    descanso: [20, 0, 720, 'Horas de descanso entre uma missão e a próxima carta'], prazo: [48, 1, 720, 'Horas para cumprir a missão'], tentativas: [3, 1, 20, 'Tentativas na luta final'],
    dureza: [1, 0.5, 2, 'Dureza da luta (1 = a da simulação)'], comboio: [89, 0, 100, 'Nota máxima de quem levou mercenários para a luta final'], nivel: [12, 1, 99, 'Nível de combate mínimo para ser notado'], moedas: [1, 0, 10, 'Moedas do prêmio (vezes a tabela)']
};
/* ============================ FAMA ============================ [nome, pontos por feito, máximo por dia, como se ganha]
   Nada aqui se compra: encomenda aceita item comprado, por isso vale pouco e sozinha não basta (TIPOS: quantos feitos diferentes o Rei exige) */
const FAMA = {
    socorro: ['Socorro', 5, 15, 'Levantar um morador que caiu'], portao: ['Portões', 10, 20, 'Defender um portão da vila'], regiao: ['Região tomada', 1, 14, 'Caçar onde os monstros tomaram conta (1 a cada 5)'],
    chefe: ['Chefe solto', 8, 16, 'Derrubar um chefe que ninguém vence há dias'], invasao: ['Invasão', 10, 20, 'Ajudar a vencer uma invasão'], encomenda: ['Encomendas', 1, 8, 'Entregar uma encomenda do quadro'],
    missao: ['Pedidos dos moradores', 4, 12, 'Cumprir a missão de um morador'], caravana: ['Caravanas', 8, 16, 'Levar uma caravana inteira até o destino'], rei: ['Missão do Rei', 10, 20, 'Vencer uma missão do Rei']
};
const TIPOS = 2;
/* patentes por vitórias */
const PATENTE = [[0, 'Sem patente'], [1, 'Enviado do Rei'], [3, 'Cavaleiro da Coroa'], [6, 'Campeão do Reino'], [10, 'Lâmina do Rei']];

/* ============================ A LUTA ============================
   Tudo é medido em relação a QUEM recebe: vida do alvo = segundos do melhor golpe que a pessoa já mostrou; dano = parte da vida dela, com a melhor armadura que ela já teve.
   grau = sobe a cada vitória (reisim.sobe), nunca desce. Cada par é [no grau 0, no grau 8]:
   s = segundos de luta para um jogador no ritmo certo · folga = o tempo que há, em vezes de s · gap = ms entre golpes marcados no chão
   fh = parte da vida por golpe comum · fb = parte da vida por golpe marcado que pega. Quem luta de perto leva quase todo golpe comum, quem luta de longe quase nenhum: por isso os números são outros */
const GRAUS = 8, ALEM = 0.02, TOPO = 40;   // depois do grau 8 só o dano cresce, 2% por grau, até o 40
const LUTA = { s: [52, 64], folga: [1.8, 1.6], gap: [4200, 3600], perto: { fh: [0.028, 0.028], fb: [0.188, 0.19] }, longe: { fh: [0.042, 0.043], fb: [0.2, 0.206] }, curas: 3, cura: 0.3 };
/* nota da missão, 0 a 100. Tudo é medido contra o ritmo esperado DESTA pessoa, então forte e fraco têm a mesma chance de nota alta */
const NOTA = { luta: 45, quedas: 25, caminho: 20, vida: 10, porQueda: 15 };
const TIPO = { duelo: { n: 1, hp: 1, dano: 1, t: 'Duelo' }, trio: { n: 3, hp: 1.12, dano: 0.78, t: 'Três contra um' }, matilha: { n: 1, hp: 0.82, dano: 0.635, aj: 2, ajhp: 0.13, t: 'Chefe e bando' } };
/* golpes marcados no chão: quem luta de perto e quem luta de longe recebem os que mais atrapalham o seu jeito */
const GOLPES = { perto: ['volta', 'esmaga', 'chuva', 'linha'], longe: ['salva', 'anel', 'linha', 'chuva'] };

/* ============================ O MUNDO ============================ quanto tempo sem caça até uma região ficar tomada, e quantas mortes a acalmam */
const MUNDO = { encheDias: 5, porBicho: 6, tomada: 0.45, chefeDias: 5, sinalDias: 2, faixa: 22 };   // porBicho: matar 6 vezes a quantidade de bichos do mapa zera a pressão · faixa: níveis abaixo do jogador em que a caça ainda conta para a fama

module.exports = { MUNDO, RULES, FAMA, TIPOS, PATENTE, GRAUS, ALEM, TOPO, LUTA, NOTA, TIPO, GOLPES };
