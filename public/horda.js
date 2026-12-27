/* MiniScape 2D — PRÊMIO DA INVASÃO: números, itens exclusivos e contas (cliente E servidor; nada aqui toca em DOM nem em estado do jogo).
   Quem decide tudo é o servidor (invasaosrv.js); o navegador só mostra (invasao.js). Desenhos: hordaart.js.
   • Vencer: os dez invasores caem antes do fim dos 15 minutos. Cada um cai uma vez só.
   • Todo mundo que ajudou ganha um baú: moedas e poções sempre, um estilhaço às vezes e, muito raro, um item inteiro.
   • Estilhaços ficam no servidor, não na mochila: não ocupam espaço, não se vendem, não se trocam e não se duplicam.
   Para deixar o prêmio mais fácil ou mais difícil, mexa só em RULES. tools/sim_invasao.js conta quanto isso põe no jogo por mês. */
(function (root, factory) {
    const node = typeof module === 'object' && module.exports, m = factory(() => (node ? require('./balance.js') : root.Balance)); if (node) module.exports = m; else root.Horda = m;
})(typeof self !== 'undefined' ? self : this, function (bal) {
    'use strict';
    const RULES = {
        SHARD: 0.15,     // chance de 1 estilhaço por baú
        WHOLE: 0.001,    // chance de um item exclusivo inteiro por baú
        NEED: 20,        // estilhaços para montar um item
        PER_DAY: 4,      // baús por jogador por dia (dia de Brasília)
        HELP: 0.1        // ajudou = tirou pelo menos esta parte da vida de UM invasor
    };
    /* invasor é mais forte que o bicho comum da mesma espécie: [vida, dano]. Espécie que já aguenta muito mais que o normal do nível dela (cavaleiros, golens) sobe menos,
       senão a invasão não caberia nos 15 minutos. Contas: tools/sim_invasores.js */
    const FORCE = { normal: [1.5, 1.2], dura: [1.2, 1.1] };
    const SHARD = 'Estilhaço da Horda';
    /* as cinco peças. `ref` = nível a que os números foram pensados: se um dia os itens tiverem nível próprio, é daqui que ele parte.
       home: móvel da casa (World2.FURN), nunca vira item de mochila. */
    const PIECES = {
        capa: { item: 'Capa da Horda', ref: 50, d: 'Costurada com os estandartes de dez invasões. Vai por cima de uma cota de couro e ocupa o lugar da armadura.' },
        elmo: { item: 'Elmo da Horda', ref: 50, d: 'Ferro escuro e presas. Quem usa enxerga a horda chegar primeiro.' },
        machado: { item: 'Machado da Horda', ref: 50, d: 'Lâmina dupla, pesada, com brasa presa no ferro. Corpo a corpo.' },
        anel: { item: 'Anel da Horda', ref: 50, d: 'Um dente de invasor preso em ferro. Aquece quando há luta por perto.' },
        estandarte: { item: 'Estandarte da Horda', ref: 0, home: 'horda_banner', d: 'O pano que a horda deixou cair. Fica de pé na sua casa.' }
    };
    const eq = (id, o) => Object.assign({ name: PIECES[id].item, type: 'equipment', stackable: false, horda: id, untradeable: true, sell: 0, desc: PIECES[id].d }, o);
    const ITEMS = {}; [
        eq('capa', { icon: '🦺', slot: 'body', defBonus: 14, dr: 2, moveSpd: 6, col: '#5b4a42', weight: 3, req: { skill: 'defence', lvl: 50 } }),
        eq('elmo', { icon: '🪖', slot: 'head', defBonus: 6, crit: 4, dr: 1, col: '#5f5a68', weight: 2, req: { skill: 'defence', lvl: 50 } }),
        eq('machado', { icon: '🪓', slot: 'weapon', bonusDmg: 18, crit: 4, critDmg: 15, col: '#7b7686', weight: 5, req: { skill: 'combat', lvl: 50 } }),
        eq('anel', { icon: '💍', slot: 'ring', crit: 4, lifesteal: 2, col: '#5f5a68', gem: '#ff8a2a', weight: 0.1, req: { skill: 'cmb', lvl: 50 } })
    ].forEach((x) => { ITEMS[x.name] = x; });
    const IDS = Object.keys(PIECES), NAMES = new Set(Object.keys(ITEMS));
    function force(def) { const B = bal(), L = B.mobLevelOf(def), f = def && def.hp >= B.mobTable(L, 'common').hp * 1.5 ? FORCE.dura : FORCE.normal; return { hp: f[0], dmg: f[1], maxHp: Math.max(1, Math.min(2000000, Math.round((def && def.hp || 0) * f[0]))) }; }
    /* o que vem sempre no baú, pelo nível dos invasores do mapa */
    function loot(lv) {
        lv = Math.max(1, Math.min(99, Math.floor(Number(lv)) || 1)); const t = lv < 20 ? 0 : lv < 40 ? 1 : lv < 60 ? 2 : 3;
        return { coins: 100 + 10 * lv, items: [[['Health Potion', 2], ['Mana Potion', 1]], [['Health Potion', 3], ['Mana Potion', 2]], [['Greater Health Potion', 1], ['Mana Potion', 2]], [['Greater Health Potion', 2], ['Mana Potion', 3]]][t] };
    }
    return { RULES, SHARD, PIECES, IDS, ITEMS, NAMES, FORCE, force, loot, is: (n) => NAMES.has(typeof n === 'string' ? n : n && n.name) };
});
