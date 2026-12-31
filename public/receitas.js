/* Dragonmoor — RECEITAS DAS PEÇAS DE CHEFE E OS TROFÉUS QUE ELAS PEDEM: fonte única (navegador: window.Receitas; servidor: require('./public/receitas.js')).
   A ideia do jogo: equipamento se faz. Estas 26 peças só caíam de chefe; agora cada uma também se faz em Ofícios, com o troféu do chefe dela.

   Troféu: material que só um chefe solta, 1 por vitória, sempre. É ele que garante o esforço: o resto da receita vem da região do chefe ou dos ofícios.
   Quantos troféus, pelo nível que a peça pede para equipar:  1 a 29 = 8 · 30 a 49 = 12 · 50 a 64 = 18 · 65 a 74 = 24 · 75 a 84 = 30 · 85 ou mais = 40.
   Dá perto de um sexto das vitórias que a mesma peça leva, em média, para cair pronta (quedas.js). A peça feita sai Comum e no nível inicial; a que cai pode vir com nível e raridade.
   O nível de Artesanato é o de sempre (Econ.craftLvl: 60% do nível para equipar). Desmanchar devolve metade, como em toda receita: fazer e desmanchar perde material.
   tools/sim_quedas.js mostra o tempo de cada peça, caindo e fabricando; tests/receitas.js confere a tabela com a conta de cima.

   Os catálogos e os pacotes não mudam (mexer no pacote faria o mundo ser reaplicado). Quem põe tudo no banco é apply(), que pode rodar quantas vezes quiser:
   cria o troféu que falta, dá receita à peça que ainda não tem e acrescenta o troféu à lista do chefe, e carimba (`rcv` na peça, `tfv` no monstro). O que o admin mudar no Dev, antes ou depois, fica. */
(function (root, factory) {
    const m = factory(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Receitas = m;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const VERSION = 1;
    /* troféu: [chefe, raridade (rarity.js), ícone, descrição]. O desenho fica em pixelicon.js, pelo nome */
    const T = {
        'Dente de Ferro': ['capitao_salteadores', 2, '🦷', 'O dente que deu nome ao Capitão Dente-de-Ferro. Ele tinha mais de um.'],
        'Coração de Esporos': ['rainha_esporos', 2, '🍄', 'O miolo da Rainha dos Esporos. Ainda solta um pó roxo.'],
        'Barbatana do Leviatã': ['serpente_lago', 2, '🐟', 'Barbatana do Leviatã do Lago, dura como madeira e fina como vidro.'],
        'Núcleo Solar': ['guardiao_solar', 3, '☀️', 'O sol pequeno que movia o Guardião Solar. Não esfria.'],
        'Presa de Grumak': ['rei_troll', 3, '🦷', 'Presa do Rei Troll Grumak. Dá choque em quem segura firme.'],
        'Estilhaço Ancestral': ['cristal_ancestral', 3, '💎', 'Lasca do Coração de Cristal. Bate devagar, como se ainda vivesse.'],
        'Medalhão de Vorgan': ['capitao_afogado', 3, '🪙', 'Medalhão do Capitão Vorgan. Por dentro tem água do mar que nunca seca.'],
        'Mão de Ossian': ['lich_boss', 3, '💀', 'Mão do Lich Rei Ossian. De noite, os dedos se mexem.'],
        'Olho da Tempestade': ['senhor_tempestade', 3, '⚡', 'O redemoinho que girava no peito do Lorde da Tempestade.'],
        'Veneno da Hidra': ['hidra_brejo', 4, '🧪', 'Veneno da Hidra do Brejo. O frasco é grosso, e com razão.'],
        'Raiz da Mortalha': ['ent_mortalha', 4, '🌿', 'Raiz do Ent Ancião Mortalha. Cresce um pouco quando ninguém olha.'],
        'Véu de Isolde': ['rainha_banshee', 4, '👻', 'Véu da Rainha Banshee Isolde. Encostado no ouvido, ele chora.'],
        'Selo do Implacável': ['lorde_kharzul', 4, '🖤', 'O selo que Lorde Kharzul punha nas ordens. Nenhuma voltava atrás.'],
        'Coração de Ignaros': ['dragao_cinzas', 4, '🔥', 'Coração do Dragão das Cinzas, preto por fora e aceso por dentro.'],
        'Caveira de Vaelor': ['rei_lich_vaelor', 4, '💀', 'Uma das caveiras que serviam ao Rei Lich Vaelor. As outras ele levou.']
    };
    const R = {
        'Lâmina das Colinas': 'Dente de Ferro,8|Insígnia do Salteador,10|Iron Bar,4',
        'Capuz de Esporos': 'Coração de Esporos,8|Esporo Brilhante,15|Spider Silk,6',
        'Escudo de Escamas': 'Barbatana do Leviatã,8|Escama Cristalina,20|Steel Bar,3',
        'Arco do Lago': 'Barbatana do Leviatã,12|Escama Cristalina,15|Spider Silk,8',
        'Anel do Trovão': 'Presa de Grumak,12|Pena de Trovão,10|Gold Bar,2',
        'Elmo Solar': 'Núcleo Solar,12|Fragmento Solar,15|Gold Bar,3',
        'Peitoral Solar': 'Núcleo Solar,12|Fragmento Solar,25|Gold Bar,6',
        'Martelo do Trovão': 'Presa de Grumak,18|Pena de Trovão,25|Mithril Bar,5',
        'Amuleto de Cristal': 'Estilhaço Ancestral,18|Cristal Bruto,15|Gold Bar,3',
        'Cajado Solar': 'Núcleo Solar,18|Fragmento Solar,30|Stone Core,3',
        'Coroa de Cristal': 'Estilhaço Ancestral,18|Cristal Bruto,25|Mithril Bar,3',
        'Colete do Capitão': 'Medalhão de Vorgan,18|Osso Sombrio,25|Deer Hide,8',
        'Bone Blade': 'Mão de Ossian,18|Bones,40|Soul Gem,3',
        'Lâmina da Tempestade': 'Olho da Tempestade,18|Lasca de Tempestade,25|Mithril Bar,6',
        'Escudo da Tempestade': 'Olho da Tempestade,18|Lasca de Tempestade,30|Mithril Bar,5',
        'Anel de Cinzas': 'Coração de Ignaros,18|Brasa Eterna,15|Gold Bar,3',
        'Amuleto Abissal': 'Veneno da Hidra,24|Presa Abissal,20|Gold Bar,4',
        'Cajado das Cinzas': 'Véu de Isolde,24|Alma Aprisionada,20|Brasa Eterna,10',
        'Elmo de Obsidiana': 'Selo do Implacável,24|Lasca de Obsidiana,25|Mithril Bar,4',
        'Lâmina de Obsidiana': 'Selo do Implacável,24|Lasca de Obsidiana,30|Mithril Bar,5',
        'Arco Sombrio': 'Caveira de Vaelor,24|Osso Sombrio,20|Spider Silk,12',
        'Escudo do Abismo': 'Raiz da Mortalha,24|Essência Sombria,35|Presa Abissal,10',
        'Peitoral de Obsidiana': 'Selo do Implacável,24|Lasca de Obsidiana,45|Mithril Bar,8',
        'Machado do Abismo': 'Coração de Ignaros,24|Essência Sombria,20|Mithril Bar,8',
        'Coroa do Rei Lich': 'Caveira de Vaelor,30|Alma Aprisionada,40|Osso Sombrio,20',
        'Lich Crown': 'Mão de Ossian,40|Ectoplasm,50|Soul Gem,10'
    };
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isO = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
    /* a conta do cabeçalho */
    const quantos = (lvl) => [[30, 8], [50, 12], [65, 18], [75, 24], [85, 30], [1e9, 40]].find((x) => lvl < x[0])[1];
    const parts = (n) => (own(R, n) ? R[n].split('|').map((p) => p.split(',')).map((p) => [p[0], +p[1]]) : []);
    /* do chefe para o troféu dele */
    const DE = {}; Object.keys(T).forEach((n) => { DE[T[n][0]] = n; });
    const item = (n) => ({ name: n, icon: T[n][2], type: 'resource', stackable: true, weight: 0.3, desc: T[n][3], nosell: true });
    /* põe troféus, receitas e quedas no banco. Só dá receita se todo material dela existe (mundo sem um dos pacotes fica como está). Devolve quantas coisas mudou */
    function apply(itemDB, npcDB) {
        let n = 0; if (!isO(itemDB)) return n;
        if (isO(npcDB)) for (const k of Object.keys(DE)) {
            const d = own(npcDB, k) ? npcDB[k] : null, t = DE[k]; if (!isO(d) || typeof d.lootStr !== 'string') continue;
            if (!own(itemDB, t)) { itemDB[t] = item(t); n++; } if (d.tfv >= VERSION) continue; if (!d.lootStr.split('|').some((p) => p.split(',')[0].trim() === t)) d.lootStr = (d.lootStr ? d.lootStr + '|' : '') + t + ',1,1'; d.tfv = VERSION; n++;
        }
        for (const k of Object.keys(R)) {
            const it = own(itemDB, k) ? itemDB[k] : null; if (!isO(it) || it.rcv >= VERSION) continue; if (it.recipe) { it.rcv = VERSION; n++; continue; }
            if (parts(k).every((p) => own(itemDB, p[0]))) { it.recipe = R[k]; it.craftQty = 1; it.rcv = VERSION; n++; }
        } return n;
    }
    return { VERSION, T, R, DE, parts, quantos, apply };
});
