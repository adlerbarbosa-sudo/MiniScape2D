/* MiniScape 2D — RELÍQUIAS DO TESOURO REAL (UMD: o navegador junta ao catálogo e mostra nas vitrines; o servidor confere e entrega).
   Cada peça da sala do tesouro é um decor com `relic: '<id>'`. A chave aqui é esse id; `item` é o nome do item que o jogador leva ao gastar um favor do Rei.
   São pessoais: não vão a mercado, troca, chão nem desmanche, e cada jogador só pode ter uma de cada (security.js reverte a que aparecer sem ter vindo pelo correio). */
(function (root) {
    'use strict';
    const RELICS = {}, ITEMS = {};
    function rel(id, item, short, lore, it) {
        RELICS[id] = { id, item, short, lore };
        ITEMS[item] = Object.assign({ name: item, type: 'equipment', stackable: false, weight: 2, relic: id, untradeable: true, sell: 0, desc: short }, it);
    }
    const R = (skill, lvl) => ({ skill, lvl });
    rel('presa_kharzul', 'Presa de Kharzul', 'Espada talhada na presa do Dragão Negro. Ela ainda tem fome.', 'Sir Aldren arrancou esta presa da boca de Kharzul no dia em que o dragão caiu. A fera se levantou. Aldren, não.',
        { icon: '🗡️', slot: 'weapon', bonusDmg: 24, crit: 8, critDmg: 30, lifesteal: 3, col: '#e8dcb8', req: R('combat', 60) });
    rel('asa_kharzul', 'Manto da Asa de Kharzul', 'Couro da asa do Dragão Negro. Leve como fumaça, duro como escama.', 'Três costureiras quebraram todas as agulhas do reino para costurar este manto com a asa que o dragão perdeu na batalha.',
        { icon: '🦺', slot: 'body', defBonus: 21, dr: 5, moveSpd: 8, robe: true, col: '#5a2438', weight: 3, req: R('defence', 60) });
    rel('coroa_aldric', 'Coroa Rachada de Aldric', 'A coroa do Rei Esquecido. A sorte e o tempo ainda obedecem a ela.', 'Foi achada no lodo da cripta, partida ao meio e sem as seis pedras. Quem a coloca jura ouvir alguém contar os dias.',
        { icon: '👑', slot: 'head', defBonus: 9, luck: 15, cdr: 8, hat: 'crown', col: '#d8a634', weight: 1.4, req: R('defence', 55) });
    rel('machado_hrimgar', 'Machado de Hrimgar', 'Machado de gelo eterno. Nunca derreteu, nem na forja.', 'Hrimgar partiu uma montanha com ele. Foram precisos doze guerreiros de Pedralta só para trazê-lo até aqui.',
        { icon: '🪓', slot: 'weapon', bonusDmg: 26, critDmg: 40, dr: 3, col: '#8fd4f0', weight: 6, req: R('combat', 65) });
    rel('cetro_sahrkal', 'Cetro de Sahr-Kal', 'Cetro do faraó. O sol do deserto dorme na ponta.', 'Os escribas de Sahr contam que o faraó levantava dunas com um gesto. O gesto se perdeu. O cetro, não.',
        { icon: '🦯', slot: 'weapon', tool: 'magic', bonusDmg: 19, crit: 8, critDmg: 25, save: 15, gem: '#ffc93a', col: '#ffc93a', weight: 1.6, req: R('magic', 60) });
    rel('arco_silvaluz', 'Arco de Silvaluz', 'Arco élfico de madeira viva. Na primavera ele dá flores.', 'Presente da rainha dos elfos ao Rei Aldemar. A corda é um fio de luar, e nenhum arqueiro do castelo conseguiu puxá-la.',
        { icon: '🏹', slot: 'weapon', tool: 'ranged', bonusDmg: 17, atkSpd: 10, crit: 10, critDmg: 25, col: '#8fd8a0', weight: 1, req: R('ranged', 60) });
    rel('escudo_baldur', 'Escudo de Baldur', 'O escudo do general que segurou a ponte sozinho.', 'Tem cento e doze marcas de golpe. Baldur fazia questão de contar uma por uma nos jantares.',
        { icon: '🛡️', slot: 'shield', defBonus: 15, dr: 6, col: '#c83a4a', weight: 5, req: R('defence', 60) });
    rel('grimorio_zarthul', 'Grimório de Zarthul', 'Livro do Mago Louco. Leva-se na mão do escudo. Morde.', 'Fica acorrentado à vitrine desde que comeu o dedo de um bibliotecário. Toda magia de guerra do reino saiu daqui.',
        { icon: '📕', slot: 'shield', defBonus: 3, spellDmg: 8, crit: 6, book: true, col: '#8a3fc0', weight: 1.5, req: R('magic', 60) });
    rel('tomo_eclipse', 'Tomo do Eclipse', 'Livro da Ordem do Eclipse. Leva-se na mão do escudo.', 'As páginas são pretas e as letras só aparecem no escuro. Kage o trouxe de uma missão e nunca contou qual.',
        { icon: '📓', slot: 'shield', defBonus: 3, spellDmg: 6, lifesteal: 4, cdr: 6, book: true, col: '#d8602a', weight: 1.5, req: R('magic', 60) });
    rel('codice_estrelas', 'Códice das Estrelas', 'Livro dos astrônomos antigos. Leva-se na mão do escudo.', 'O mapa do céu muda de página sozinho a cada noite. Quem sabe lê-lo gasta metade da força para o mesmo feitiço.',
        { icon: '📘', slot: 'shield', defBonus: 3, spellDmg: 5, save: 20, cdr: 10, book: true, col: '#3a7ad8', weight: 1.5, req: R('magic', 60) });
    rel('olho_serpente', 'Olho da Serpente', 'Amuleto com o olho da serpente do templo. Ele acompanha você.', 'A sacerdotisa Yara avisou para nunca deixá-lo no escuro. Por isso a vela desta vitrine jamais se apaga.',
        { icon: '📿', slot: 'amulet', crit: 8, critDmg: 25, atkSpd: 6, gem: '#4ae08a', weight: 0.3, req: R('cmb', 55) });
    rel('anel_fundador', 'Anel do Fundador', 'O anel de Aldemar I, o primeiro rei.', 'Era de ferro. Dizem que virou ouro no dia em que a primeira torre ficou de pé.',
        { icon: '💍', slot: 'ring', luck: 12, dr: 4, cdr: 5, gem: '#e0384a', weight: 0.1, req: R('cmb', 55) });

    const NAMES = new Set(Object.keys(ITEMS));
    const API = { RELICS, ITEMS, NAMES, VAULT_MAP: 'castelo_porao', CASTLE_RE: /^castelo_/, TIERS: ['', 'Muito difícil', 'Brutal', 'Lendário'] };
    if (typeof module === 'object' && module.exports) module.exports = API; else root.ROYAL = API;
})(typeof self !== 'undefined' ? self : this);
