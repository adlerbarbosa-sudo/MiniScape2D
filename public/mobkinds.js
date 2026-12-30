/* ============================================================
   MiniScape 2D - QUAL DESENHO CADA MONSTRO USA (modo Pixel)
   Muitos monstros nasceram com a "espécie" de outro bicho (a harpia era morcego, a onça e o chacal eram lobo, a gárgula era golem).
   Aqui cada um ganha o desenho que combina com o nome. Nome, vida, golpe, drops e jeito de andar (voa, nada) não mudam: def.species
   continua a mesma no mundo salvo, só o desenho é trocado, e só na hora de desenhar.
   Se o admin escolher outra espécie no Dev, vale a escolha dele: a troca só acontece enquanto a espécie é a original.
   Desenhos: pixelfauna.js (bichos), pixelfolk.js (gente e mortos), pixelmob.js e pixelbeast.js (os de sempre).
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, U = 2; if (!PX || !PX.Mob) return;   // U = unidades do mundo por pixel da arte
    /* 'desenho:variação' -> monstros que o usam, cada um como chave:espécieOriginal */
    const LOOKS = {
        // bichos
        'bird:vulture': 'abutre:bat',
        'bird:eagle': 'aguia_estepe:bat',
        'bird:crow': 'corvo_carniceiro:bat',
        'bird:gull': 'gaivota_feroz:bat',
        'bird:falcon': 'falcao_trovao:bat',
        'harpy': 'harpia_canion:bat harpia_ventos:bat',
        'harpy:ice': 'harpia_gelida:bat',
        'gargoyle': 'gargula:golem',
        'goat': 'bode_montes:boar',
        'frog': 'sapo_gigante:slime',
        'leech': 'sanguessuga_negra:slime',
        'serpent:cobra': 'dune_snake:snake',
        'serpent:queen': 'ixara:snake',
        'serpent:sea': 'serpente_marinha:snake serpente_lago:snake',
        'serpent:hydra': 'hidra_brejo:snake',
        'scorpion': 'escorpiao_gigante:spider escorpiao_operario:spider escorpiao_rubro:spider',
        'scorpion:king': 'zahrak:spider',
        'beetle': 'escaravelho_solar:spider',
        'insect': 'mosquito_gigante:bat',
        'feline:jaguar': 'onca_pintada:wolf',
        'feline:lion': 'leao_dourado:wolf',
        'hound:hyena': 'hiena:wolf',
        'hound:jackal': 'chacal:wolf',
        'lizard:stone': 'lagarto_pedra:snake',
        'lizard:fire': 'salamandra_brasa:snake',
        // espíritos, plantas e coisas vivas
        'treant:leafy': 'ent_elder:golem',
        'treant:dead': 'arvore_sombria:golem',
        'treant:rot': 'ent_apodrecido:golem ent_mortalha:golem',
        'crystal': 'golem_cristal:golem ice_golem:golem cristal_ancestral:golem',
        'automaton': 'automato_bronze:golem',
        'mushroom': 'cogumelo_andante:slime',
        'fairy': 'fada_travessa:ghost',
        'wisp': 'forest_wisp:ghost marsh_wisp:ghost',
        'elemental:ice': 'elemental_gelo:ghost',
        'elemental:fire': 'elemental_brasa:golem',
        // gente, mortos e gigantes (pixelfolk.js)
        'bandit': 'bandido_colinas:orc ladrao_colina:goblin',
        'desertbandit': 'bandido_deserto:orc',
        'pirate': 'pirata_saqueador:orc',
        'smuggler': 'contrabandista:orc',
        'captain': 'capitao_sal_negro:orc',
        'raider': 'saqueador_estepe:orc',
        'chief': 'capitao_salteadores:orc',
        'corrupted': 'guerreiro_corrompido:orc',
        'warlord': 'warlord:orc lorde_kharzul:orc',
        'soldier': 'soldado_obsidiana:orc',
        'servant': 'servo_carmesim:skeleton',
        'zombie': 'zombie:orc',
        'drowned': 'drowned:skeleton',
        'drownedcaptain': 'capitao_afogado:skeleton',
        'mummy': 'mumia_jade:skeleton',
        'pharaoh': 'mummy_king:skeleton',
        'scarecrow': 'espantalho:skeleton',
        'skelknight': 'skeleton_knight:skeleton',
        'cryptguard': 'crypt_knight:skeleton',
        'skelking': 'forgotten_king:skeleton',
        'sailorbones': 'esqueleto_nauf:skeleton',
        'ember': 'ember_skeleton:skeleton',
        'deadwarrior': 'anao_morto:skeleton',
        'dwarfking': 'durmak:golem',
        'specsmith': 'forjador_espectral:ghost',
        'knight_dark': 'dark_knight:skeleton',
        'knight_red': 'cavaleiro_carmesim:skeleton',
        'knight_storm': 'cavaleiro_raio:skeleton',
        'knight_fallen': 'cavaleiro_caido:skeleton',
        'knight_crystal': 'guardiao_cristalino:skeleton',
        'abyssal': 'servo_abismo:skeleton',
        'executioner': 'carrasco_abissal:skeleton',
        'sorceress': 'feiticeira_sanguinea:darkmage',
        'witch': 'bruxa_brejo:darkmage',
        'icequeen': 'halvora:darkmage',
        'eclipsequeen': 'vesperina:darkmage',
        'banshee': 'rainha_banshee:ghost',
        'lichking': 'lich_boss:darkmage rei_lich_vaelor:darkmage',
        'madmage': 'mad_mage:darkmage',
        'serpentpriest': 'sacerdote_serpente:darkmage',
        'sunpriest': 'sacerdote_solar:darkmage',
        'stormlord': 'senhor_tempestade:darkmage',
        'werewolf': 'lobisomem:wolf',
        'yeti': 'yeti:troll',
        'icegiant': 'frost_giant:troll gigante_gelo_menor:troll',
        // dragões (dragonkin.js)
        'dk_ancestral': 'dragon_boss:dragon', 'dk_jovem': 'drake:dragon', 'dk_kharzul': 'black_dragon:dragon', 'dk_ignaros': 'dragao_cinzas:dragon',
        'dk_filhote': 'whelp_base:whelp', 'dk_vulcanico': 'fire_whelp:whelp', 'dk_magma': 'filhote_magma:whelp', 'dk_serpe': 'serpe_gelo:whelp', 'dk_serpea': 'serpe_ancestral:whelp',
        // golens, trolls e ogros (pixelgolem.js)
        'golem': 'golem_base:golem', 'golem:sand': 'sand_golem:golem golem_rubro:golem', 'golem:arcane': 'arcane_golem:golem', 'golem:lava': 'lava_golem:golem', 'golem:basalt': 'golem_basalto:golem',
        'golem:obsidian': 'golem_obsidiana:golem', 'golem:jade': 'guardiao_jade:golem', 'golem:solar': 'guardiao_solar:golem',
        'troll': 'troll_base:troll', 'troll:elder': 'troll_elder:troll', 'troll:king': 'rei_troll:troll', 'ogre': 'ogro_colinas:troll', 'ogre:storm': 'ogro_relampago:troll',
        'orc': 'orc_base:orc', 'orc:alturas': 'orc_alturas:orc', 'orc:trovao': 'orc_trovao:orc',
        // moradores de masmorra (pixelcrypt.js)
        'skeleton': 'skeleton_base:skeleton', 'skeleton:sand': 'sand_skeleton:skeleton',
        'spider': 'spider_base:spider', 'spider:venom': 'venom_spider:spider', 'spider:tiger': 'aranha_tigre:spider', 'spider:mist': 'aranha_nevoa:spider', 'spider:weaver': 'tecela_esporos:spider', 'spider:queen': 'rainha_esporos:spider', 'spider:abyss': 'aranha_abissal:spider',
        'ghost': 'ghost_base:ghost', 'ghost:sand': 'sand_wraith:ghost', 'ghost:frost': 'frost_ghost:ghost', 'ghost:grave': 'grave_ghost:ghost', 'ghost:lake': 'espirito_lago:ghost', 'ghost:spore': 'esporo_fantasma:ghost', 'ghost:royal': 'espectro_real:ghost',
        'bat': 'bat_base:bat morcego_gruta:bat', 'bat:ice': 'ice_bat:bat', 'bat:ash': 'ash_bat:bat morcego_cinzas:bat', 'bat:vampire': 'morcego_vampiro:bat', 'bat:crystal': 'morcego_cristal:bat',
        // bichos novos (newmobs.js)
        'bear': 'urso_pardo:boar', 'hound:fox': 'raposa_vermelha:wolf', 'lizard:croc': 'crocodilo:snake', 'crab': 'caranguejo_gigante:spider',
        'insect:wasp': 'vespa_gigante:bat', 'flytrap': 'planta_carnivora:spider', 'minotaur': 'minotauro:orc'
    };
    const T = Object.create(null);
    Object.keys(LOOKS).forEach((id) => { const [sp, v] = id.split(':'); LOOKS[id].split(' ').forEach((s) => { const [key, was] = s.split(':'); T[key] = { sp, v: v || '', was }; }); });

    /* criatura da Fenda (fendas.js): rf_<chave>_<andar>_<tipo>[_<mutação>] usa o desenho da criatura de origem */
    const baseKey = (key) => (key.lastIndexOf('rf_', 0) === 0 ? key.replace(/^rf_(.+?)_\d+_[a-z]+(_[a-z]+)?$/, '$1') : key);
    const memo = Object.create(null);
    /* desenho do monstro, ou null = usa a espécie dele mesmo. def.arte: de quem é o desenho, para criatura com ficha própria (alvos do Rei) */
    function of(key, def) {
        key = (def && def.arte) || key || ''; let t = memo[key]; if (t === undefined) t = memo[key] = T[baseKey(key)] || null;
        return t && (!def || !def.species || def.species === t.was) && PX.Mob.has(t.sp) ? t : null;
    }

    /* altura do desenho parado, em pixels de arte acima do pé (nome e barra de vida ficam logo acima) */
    const tops = Object.create(null);
    function top(t, c1, c2) {
        const id = t.sp + ':' + t.v; if (tops[id]) return tops[id];
        const r = PX.Mob.frame(t.sp, { view: 'front', w: -1, act: 0, c1, c2, v: t.v, t: 0 }), cv = r.cv, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let y = 0; while (y < cv.height - 1) { let n = 0; for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 60) n++; if (n) break; y++; }
        return (tops[id] = (r.fy - y) * (r.scale || 1));
    }
    const old = root.Art.creatureTop;
    root.Art.creatureTop = function (o, def) {
        const t = PX.on() && of(o.dbKey, def); if (!t) return old.apply(this, arguments);
        const D = PX.Mob.SP[t.sp], s = (o.w || 30) / D.w;
        return o.y + (o.h || 30) - top(t, (def && def.c1) || '#8e44ad', (def && def.c2) || '#f1c27d') * U * s - (D.own ? (o._a && o._a.pl && o._a.pl.z || 0) * PX.DKin.KIN[D.own].z * U : D.fly || 0) * s;   // dragão no ar: nome e vida sobem com ele
    };
    PX.Kinds = { of, baseKey, LOOKS, T };
})(window);
