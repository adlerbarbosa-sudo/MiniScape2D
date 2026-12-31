/* Dragonmoor — QUEDA DO EQUIPAMENTO NA LISTA DE CADA MONSTRO: fonte única (navegador: window.Quedas; servidor: require('./public/quedas.js')).
   A ideia do jogo: equipamento se faz (Ofícios, ou o material levado ao ferreiro). Cair pronto é sorte. Material, moeda e poção não passam por aqui e caem como sempre.

   Como se chega ao "1 em N" de um chefe, pelo nível que a peça pede para equipar:
     tem receita ou loja:   1 a 19 = 60 · 20 a 39 = 100 · 40 a 59 = 150 · 60 a 74 = 250 · 75 ou mais = 400
     peça de chefe:         1 a 29 = 50 · 30 a 49 = 80 · 50 a 64 = 120 · 65 a 74 = 160 · 75 ou mais = 200   (só cai desse chefe; também se faz, mas com o troféu dele: receitas.js)
   Quem demora mais para cair no chão solta mais: chefe de reide x 2/3, chefe x 1, elite x 2,5, monstro comum x 5. Assim dá quase o mesmo tempo de caça em qualquer um deles.
   tools/sim_quedas.js mostra o tempo de cada peça, caindo e fabricando; tests/quedas.js confere a tabela com a conta de cima.

   A lista do monstro (lootStr) mora no banco do servidor e o admin muda em Dev. Os catálogos e os pacotes continuam escritos com a chance antiga, e quem corrige é apply():
   troca só o que ainda está igual à chance antiga (o que o admin mudou à mão fica) e carimba o monstro (`qv`), então o que ele mudar depois também fica. Pode rodar quantas vezes quiser.
   A peça ao acaso, que qualquer monstro do nível solta, é outra conta: CHANCE em itemlevel.js. */
(function (root, factory) {
    const m = factory(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Quedas = m;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const VERSION = 1;
    /* monstro: { peça: [chance antiga, 1 em N de agora] } */
    const T = {
        /* têm receita */
        crocodilo: { 'Leather Body': [0.05, 300] },
        goblin_chief: { 'Steel Sword': [0.12, 100] },
        ent_elder: { 'Steel Shield': [0.15, 100] },
        capitao_sal_negro: { 'Steel Sword': [0.2, 100], 'Steel Body': [0.12, 100], 'Gold Ring': [0.15, 60] },
        lobisomem: { 'Wolf Hood': [0.08, 250] },
        dark_knight: { 'Steel Sword': [0.08, 250] },
        mummy_king: { 'Steel Body': [0.12, 100] },
        ixara: { 'Elven Bow': [0.12, 150], 'Amulet of Haste': [0.1, 100] },
        zahrak: { 'Ring of Fury': [0.12, 100] },
        frost_giant: { 'Mithril Sword': [0.15, 150], 'Mithril Shield': [0.12, 150] },
        durmak: { 'Mithril Pickaxe': [0.15, 150], 'Steel Helmet': [0.3, 100] },
        mad_mage: { 'Mithril Body': [0.12, 150], 'Mithril Sword': [0.1, 150] },
        warlord: { 'Mithril Sword': [0.2, 150], 'Mithril Body': [0.15, 150] },
        halvora: { 'Mystic Staff': [0.15, 250], 'Mystic Robe': [0.12, 150] },
        vesperina: { 'Arcane Robe': [0.12, 250], 'Archmage Staff': [0.1, 400], 'Amulet of Time': [0.08, 150] },
        black_dragon: { 'Mithril Body': [0.3, 100], 'Mithril Shield': [0.3, 100], 'Mithril Sword': [0.3, 100] },
        /* peças de chefe: só caem deles (e o Rei Esquecido tem dos dois tipos) */
        forgotten_king: { 'Bone Blade': [0.35, 120], 'Mithril Body': [0.2, 150], 'Mithril Shield': [0.2, 150] },
        lich_boss: { 'Lich Crown': [0.35, 200], 'Bone Blade': [0.25, 120] },
        cavaleiro_raio: { 'Bone Blade': [0.02, 300] },
        capitao_salteadores: { 'Lâmina das Colinas': [0.3, 50] },
        rainha_esporos: { 'Capuz de Esporos': [0.3, 50] },
        serpente_lago: { 'Arco do Lago': [0.3, 80], 'Escudo de Escamas': [0.3, 50] },
        guardiao_solar: { 'Elmo Solar': [0.3, 80], 'Peitoral Solar': [0.25, 80], 'Cajado Solar': [0.2, 120] },
        rei_troll: { 'Martelo do Trovão': [0.3, 120], 'Anel do Trovão': [0.25, 80] },
        cristal_ancestral: { 'Coroa de Cristal': [0.3, 120], 'Amuleto de Cristal': [0.25, 120] },
        capitao_afogado: { 'Colete do Capitão': [0.3, 120] },
        senhor_tempestade: { 'Lâmina da Tempestade': [0.3, 120], 'Escudo da Tempestade': [0.25, 120] },
        hidra_brejo: { 'Amuleto Abissal': [0.2, 160] },
        ent_mortalha: { 'Escudo do Abismo': [0.25, 160] },
        rainha_banshee: { 'Cajado das Cinzas': [0.15, 160] },
        lorde_kharzul: { 'Elmo de Obsidiana': [0.3, 160], 'Peitoral de Obsidiana': [0.25, 160], 'Lâmina de Obsidiana': [0.25, 160] },
        dragao_cinzas: { 'Machado do Abismo': [0.2, 160], 'Anel de Cinzas': [0.3, 120] },
        rei_lich_vaelor: { 'Coroa do Rei Lich': [0.25, 200], 'Machado do Abismo': [0.2, 160], 'Arco Sombrio': [0.2, 160] }
    };
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), num = (n) => String(+(1 / n).toPrecision(4));
    /* a conta do cabeçalho: lvl = nível para equipar, so = peça de chefe, tier = de quem cai */
    const step = (v, t) => t.find((x) => v < x[0])[1], BASE = { faz: [[20, 60], [40, 100], [60, 150], [75, 250], [1e9, 400]], so: [[30, 50], [50, 80], [65, 120], [75, 160], [1e9, 200]] }, TIER = { raid: 2 / 3, boss: 1, elite: 2.5 };
    const rate = (lvl, so, tier) => Math.round(step(lvl, so ? BASE.so : BASE.faz) * (TIER[tier] || 5));
    /* põe as chances de agora na lista de cada monstro. Devolve { n: chances trocadas, kept: [o que o admin tinha mudado e ficou] } */
    function apply(npcDB) {
        const out = { n: 0, kept: [] }; if (!npcDB || typeof npcDB !== 'object') return out;
        for (const k of Object.keys(T)) {
            const d = own(npcDB, k) ? npcDB[k] : null; if (!d || typeof d !== 'object' || d.qv >= VERSION || typeof d.lootStr !== 'string') continue;
            d.lootStr = d.lootStr.split('|').map((p) => {
                const q = p.split(','), n = q[0].trim(), r = own(T[k], n) ? T[k][n] : null; if (!r || q.length < 3) return p;
                if (Math.abs(parseFloat(q[1]) - r[0]) > 1e-9) { if (q[1].trim() !== num(r[1])) out.kept.push(k + ': ' + n + ' ' + q[1].trim()); return p; }
                out.n++; q[1] = num(r[1]); return q.join(',');
            }).join('|'); d.qv = VERSION;
        } return out;
    }
    return { VERSION, T, rate, apply };
});
