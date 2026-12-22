/* MiniScape 2D — Mapas 3: "A Coroa Partida".
   31 mapas novos em 6 regiões, sempre com transição de bioma coerente com o vizinho:
     Costa dos Ventos   Trilha Élfica (floresta) -> Falésias do Vento (mata costeira) -> Vila do Farol / Baía dos Piratas -> Praia dos Naufrágios
     Selva de Jade      Pântano -> Mangue das Raízes -> Selva de Jade -> Aldeia de Yara / Encosta Fumegante -> Vulcão
     Areias Rubras      Deserto -> Dunas Vermelhas -> Cânion Escarlate -> Savana Dourada -> Sol-Poente
     Norte Silencioso   Oásis -> Rota da Caravana -> Estepe Ventosa -> Tundra dos Uivos -> Invernia -> Geleira Azul -> Vale Gelado (fecha o anel)
                        Invernia -> Lago Congelado -> Picos de Cristal
     Brumas do Noroeste Silvaluz -> Clareira das Fadas -> Colinas Enevoadas -> Vila Alta / Planalto dos Ventos
     Noite de Corvália  Cemitério -> Charneca dos Corvos -> Corvália -> Bosque Morto
   + 6 masmorras com entrada física (Gruta dos Contrabandistas, Templo da Serpente, Ninho dos Escorpiões, Caverna da Rainha Gélida, Salões de Durmak, Solar Carmesim).
   Usa o mesmo construtor do maps2.js (Maps2.Builder): os mapas entram em Maps2.MAPS/LINKS e as bordas em Edges.EDGE_LINKS antes do login do admin,
   então Maps2.place + Edges.migrate criam tudo uma vez só (idempotente, mesma lógica dos 26 mapas anteriores).
   Também define as criaturas e os NPCs com nome próprio (cada um com dbKey próprio, para ter diálogo e missões próprias; ver story.js). */
(function () {
    'use strict';
    const M2 = window.Maps2, ED = window.Edges;
    if (!M2 || !M2.H || !ED) { console.error('[maps3] maps2.js/edges.js não carregados'); return; }
    const { def, link, ring, gridWalls, roomRect, floors, HB, flora, lampRow, doorPath, VOAK, VPINE, VMIX, VBIRCH } = M2.H;
    const dsz = M2.dsz;

    /* ============================ CRIATURAS ============================ */
    const BASE = { goblin: [30, 34], orc: [40, 46], wolf: [44, 30], skeleton: [30, 44], slime: [32, 26], bat: [36, 28], spider: [46, 30], rat: [28, 18], snake: [42, 20], boar: [42, 30], ghost: [30, 46], troll: [58, 70], golem: [60, 66], darkmage: [32, 48], whelp: [64, 52], dragon: [150, 120] };
    // [chave, nome, espécie, comportamento, escala, alcance, velocidade, vida, golpe, xp, cor1, cor2, loot, descrição, bioma, grupo, nível, camada]
    // vida/golpe/xp são só o ponto de partida: o balance.js (tabela MOBS) recalcula pelo nível e pela camada
    const CR = [
        // Costa dos Ventos
        ['gaivota_feroz', 'Gaivota Feroz', 'bat', 'aggressive', 1.0, 130, 1.6, 30, 5, 40, '#eef2f5', '#f2b33a', 'Feather,1,4|Raw Fish,0.3,1', 'Rouba peixe, chapéu e, se der, o seu dedo.', 'Costa dos Ventos', 'fera'],
        ['serpente_marinha', 'Serpente Marinha', 'snake', 'aggressive', 1.3, 90, 1.15, 40, 6, 50, '#2a7a8a', '#a8e0d0', 'Raw Fish,0.5,2|Coins,0.5,30', 'Sobe nas pedras quando a maré está alta.', 'Costa dos Ventos', 'fera'],
        ['gosma_coral', 'Gosma de Coral', 'slime', 'neutral', 1.1, 60, 0.6, 36, 5, 40, '#f08a7a', '#ffd0c0', 'Slime Ball,0.8,2|Coins,0.5,25', 'Coral vivo que aprendeu a rastejar.', 'Costa dos Ventos', 'monstro'],
        ['pirata_saqueador', 'Pirata Saqueador', 'orc', 'aggressive', 1.0, 100, 1.0, 50, 7, 70, '#8a2a2a', '#d8a070', 'Bones,1,1|Coins,1,60|Iron Bar,0.15,1|Cooked Fish,0.3,2', 'Navega sob a bandeira do Capitão Sal-Negro.', 'Costa dos Ventos', 'monstro'],
        ['bruxo_mar', 'Bruxo da Maré', 'darkmage', 'aggressive', 1.05, 170, 0.9, 55, 8, 85, '#1f4a6a', '#7fe0ff', 'Water Rune,0.8,10|Mind Rune,0.5,6|Coins,0.8,70|Mana Potion,0.1,1', 'Chama a neblina para esconder os navios piratas.', 'Costa dos Ventos', 'monstro'],
        ['contrabandista', 'Contrabandista', 'orc', 'aggressive', 1.1, 100, 1.0, 70, 9, 100, '#3a3a46', '#c89060', 'Bones,1,1|Coins,1,90|Steel Bar,0.15,1|Health Potion,0.12,1', 'Guarda as caixas da Ordem do Eclipse na gruta.', 'Gruta dos Contrabandistas', 'monstro'],
        ['morcego_gruta', 'Morcego da Gruta', 'bat', 'aggressive', 1.1, 140, 1.6, 40, 6, 50, '#4a3a5a', '#c8a0ff', 'Bat Wing,0.8,1|Coins,0.4,25', 'Mora no teto da gruta e odeia lanternas.', 'Gruta dos Contrabandistas', 'fera'],
        ['capitao_sal_negro', 'Capitão Sal-Negro', 'orc', 'aggressive', 1.7, 150, 0.9, 300, 14, 700, '#1a1a22', '#c0392b', 'Bones,1,1|Coins,1,450|Gold Bar,0.5,2|Steel Sword,0.2,1|Steel Body,0.12,1|Gold Ring,0.15,1|Greater Health Potion,0.6,2', 'Pirata que vendeu a alma (e o navio) à Ordem do Eclipse.', 'Gruta dos Contrabandistas', 'chefe'],
        // Selva de Jade
        ['cobra_dagua', "Cobra-d'Água", 'snake', 'aggressive', 1.15, 85, 1.15, 40, 6, 50, '#3a6a4a', '#c8e070', 'Raw Meat,0.4,1|Coins,0.4,25', 'Nada entre as raízes do mangue sem fazer barulho.', 'Selva de Jade', 'fera'],
        ['gosma_mangue', 'Gosma do Mangue', 'slime', 'neutral', 1.2, 60, 0.6, 44, 6, 50, '#5a6a2a', '#b8c86a', 'Slime Ball,0.9,2|Coins,0.5,25|Healing Herb,0.15,1', 'Lodo doente que cresce onde a água parou.', 'Selva de Jade', 'monstro'],
        ['mosquito_gigante', 'Mosquito Gigante', 'bat', 'aggressive', 0.8, 140, 1.7, 30, 5, 40, '#5a4a3a', '#e05a3a', 'Bat Wing,0.5,1|Coins,0.3,20', 'Do tamanho de um gato. E com muita sede.', 'Selva de Jade', 'fera'],
        ['onca_pintada', 'Onça-Pintada', 'wolf', 'aggressive', 1.15, 140, 1.4, 70, 10, 110, '#d9a23a', '#3a2a1a', 'Raw Meat,1,2|Wolf Pelt,0.5,1|Coins,0.4,40', 'Rainha da mata. Você só a vê quando ela quer.', 'Selva de Jade', 'fera'],
        ['aranha_tigre', 'Aranha-Tigre', 'spider', 'aggressive', 1.15, 110, 1.2, 70, 10, 110, '#d87a2a', '#2a1a10', 'Spider Silk,1,3|Coins,0.5,40', 'Listrada como o bicho que lhe deu o nome.', 'Selva de Jade', 'fera'],
        ['guerreiro_corrompido', 'Guerreiro Corrompido', 'orc', 'aggressive', 1.05, 110, 1.0, 80, 11, 120, '#3a6a3a', '#8a5a3a', 'Bones,1,1|Coins,1,90|Healing Herb,0.3,2|Health Potion,0.12,1', 'Caçador de Yara enfeitiçado pelo sussurro do templo.', 'Selva de Jade', 'monstro'],
        ['serpente_esmeralda', 'Serpente Esmeralda', 'snake', 'aggressive', 1.4, 95, 1.2, 70, 11, 110, '#1f9a5a', '#e8f07a', 'Raw Meat,0.6,1|Coins,0.6,50', 'Filha de Ixara. As escamas valem ouro.', 'Selva de Jade', 'fera'],
        ['salamandra_brasa', 'Salamandra de Brasa', 'snake', 'aggressive', 1.2, 90, 1.2, 90, 13, 140, '#c0441a', '#ffcf5a', 'Coal,0.6,2|Coins,0.6,60', 'Dorme dentro das rochas quentes da encosta.', 'Encosta Fumegante', 'fera'],
        ['golem_basalto', 'Golem de Basalto', 'golem', 'neutral', 1.1, 100, 0.55, 220, 15, 330, '#3a3436', '#ff8a3a', 'Stone Core,0.6,1|Coal,1,3|Iron Ore,0.6,3|Coins,0.8,140', 'Rocha vulcânica que esfriou de mau humor.', 'Encosta Fumegante', 'monstro'],
        ['sacerdote_serpente', 'Sacerdote da Serpente', 'darkmage', 'aggressive', 1.05, 190, 0.9, 120, 16, 260, '#1f7a5a', '#e0d070', 'Dark Tome,0.3,1|Earth Rune,0.8,10|Coins,1,140|Mana Potion,0.2,1', 'Reza para Ixara e para a Senhora do Eclipse.', 'Templo da Serpente', 'monstro'],
        ['guardiao_jade', 'Guardião de Jade', 'golem', 'neutral', 1.15, 100, 0.55, 260, 17, 380, '#2a9a6a', '#c8ffd8', 'Stone Core,0.8,1|Gold Ore,0.4,2|Coins,1,160', 'Estátua de jade que ainda cumpre ordens antigas.', 'Templo da Serpente', 'monstro'],
        ['mumia_jade', 'Múmia de Jade', 'skeleton', 'aggressive', 1.05, 100, 0.95, 110, 14, 200, '#7ab88a', '#2a5a3a', 'Bones,1,1|Coins,1,110|Gold Ore,0.2,1', 'Sacerdote antigo enfaixado em folhas de jade.', 'Templo da Serpente', 'monstro'],
        ['ixara', 'Ixara, a Serpente-Rainha', 'snake', 'aggressive', 2.6, 170, 1.0, 420, 20, 1500, '#0f7a4a', '#ffd24a', 'Coins,1,700|Gold Bar,0.8,3|Soul Gem,0.4,1|Elven Bow,0.12,1|Amulet of Haste,0.1,1|Greater Health Potion,0.8,2', 'Guardou o segundo fragmento da coroa por mil anos.', 'Templo da Serpente', 'chefe'],
        // Areias Rubras
        ['abutre', 'Abutre', 'bat', 'aggressive', 1.25, 140, 1.4, 60, 9, 80, '#4a3a2a', '#e8d0b0', 'Feather,1,5|Bones,0.5,1', 'Espera. Sempre espera.', 'Areias Rubras', 'fera'],
        ['escorpiao_rubro', 'Escorpião Rubro', 'spider', 'aggressive', 1.0, 100, 1.15, 60, 9, 80, '#b03a1a', '#3a1a10', 'Raw Meat,0.4,1|Coins,0.6,40', 'Pequeno, rápido e muito mal-educado.', 'Areias Rubras', 'fera'],
        ['bandido_deserto', 'Bandido do Deserto', 'orc', 'aggressive', 1.0, 110, 1.05, 70, 10, 100, '#c8a060', '#8a5a3a', 'Bones,1,1|Coins,1,80|Iron Bar,0.2,1', 'Ataca caravanas por ordem de um tal "Eclipse".', 'Areias Rubras', 'monstro'],
        ['lagarto_pedra', 'Lagarto-de-Pedra', 'snake', 'aggressive', 1.35, 90, 1.05, 80, 11, 110, '#8a5a3a', '#d8a070', 'Raw Meat,0.6,2|Coins,0.5,50', 'Parece pedra até você pisar nele.', 'Cânion Escarlate', 'fera'],
        ['harpia_canion', 'Harpia do Cânion', 'bat', 'aggressive', 1.3, 150, 1.5, 80, 11, 110, '#a04a2a', '#f0c080', 'Feather,1,4|Coins,0.6,50', 'Grita do alto das paredes vermelhas.', 'Cânion Escarlate', 'monstro'],
        ['golem_rubro', 'Golem de Arenito Rubro', 'golem', 'neutral', 1.1, 100, 0.55, 220, 15, 320, '#a8482a', '#ffd0a0', 'Stone Core,0.6,1|Iron Ore,1,3|Gold Ore,0.3,1|Coins,0.8,140', 'Esculpido pelo vento e pelo tempo.', 'Cânion Escarlate', 'monstro'],
        ['hiena', 'Hiena', 'wolf', 'aggressive', 1.0, 140, 1.35, 80, 11, 110, '#b8945a', '#4a3a2a', 'Raw Meat,0.9,2|Bones,0.6,1', 'Ri de tudo, principalmente de você.', 'Savana Dourada', 'fera'],
        ['javali_savana', 'Javali da Savana', 'boar', 'neutral', 1.2, 90, 1.1, 80, 10, 100, '#7a5030', '#e8d8b0', 'Raw Meat,1,2|Boar Tusk,0.6,1', 'Pasta em paz até ver alguém com fome.', 'Savana Dourada', 'fera'],
        ['leao_dourado', 'Leão Dourado', 'wolf', 'aggressive', 1.45, 150, 1.3, 180, 15, 300, '#d8a84a', '#8a4a1a', 'Raw Meat,1,3|Wolf Pelt,0.8,2|Coins,0.8,120', 'O rei da savana não divide a sombra.', 'Savana Dourada', 'monstro'],
        ['escorpiao_operario', 'Escorpião Operário', 'spider', 'aggressive', 1.15, 100, 1.15, 100, 13, 150, '#8a2a14', '#ff9a5a', 'Raw Meat,0.4,1|Coins,0.8,60', 'Cava túneis para a rainha... digo, para o rei.', 'Ninho dos Escorpiões', 'fera'],
        ['escorpiao_gigante', 'Escorpião Gigante', 'spider', 'aggressive', 1.6, 110, 1.05, 240, 17, 380, '#6a1a0a', '#ffcc5a', 'Coins,1,160|Gold Ore,0.4,2|Greater Health Potion,0.12,1', 'A cauda tem o comprimento de uma lança.', 'Ninho dos Escorpiões', 'monstro'],
        ['zahrak', 'Zahrak, o Rei-Escorpião', 'spider', 'aggressive', 2.4, 170, 1.0, 460, 21, 1700, '#3a0a06', '#ff5a1a', 'Coins,1,800|Gold Bar,0.8,3|Soul Gem,0.5,1|Ring of Fury,0.12,1|Greater Health Potion,0.8,3|Strength Potion,0.5,1', 'Engoliu o terceiro fragmento e ficou maior desde então.', 'Ninho dos Escorpiões', 'chefe'],
        // Norte Silencioso
        ['chacal', 'Chacal', 'wolf', 'aggressive', 0.9, 130, 1.4, 50, 8, 70, '#c8a070', '#6a4a2a', 'Raw Meat,0.8,1|Bones,0.5,1', 'Segue as caravanas de longe, esperando um descuido.', 'Rota da Caravana', 'fera'],
        ['saqueador_estepe', 'Saqueador da Estepe', 'orc', 'aggressive', 1.0, 110, 1.05, 60, 9, 80, '#6a5a4a', '#c89060', 'Bones,1,1|Coins,1,70|Wool,0.4,2', 'Cavaleiro sem cavalo. Ainda está procurando.', 'Estepe Ventosa', 'monstro'],
        ['lobo_estepe', 'Lobo da Estepe', 'wolf', 'aggressive', 1.1, 140, 1.4, 80, 11, 110, '#8a8a80', '#d8d8c8', 'Wolf Pelt,0.8,1|Raw Meat,0.8,2', 'Caça em bando quando o vento esfria.', 'Estepe Ventosa', 'fera'],
        ['javali_lanudo', 'Javali Lanudo', 'boar', 'neutral', 1.3, 90, 1.0, 90, 11, 110, '#6a5a48', '#e8e0d0', 'Raw Meat,1,3|Boar Tusk,0.6,1|Wool,0.8,3', 'Pelo grosso para o frio e presas para o resto.', 'Estepe Ventosa', 'fera'],
        ['aguia_estepe', 'Águia da Estepe', 'bat', 'aggressive', 1.3, 150, 1.6, 70, 10, 100, '#5a4030', '#f0e8d8', 'Feather,1,6|Coins,0.4,40', 'Vê um coelho a uma légua. E você também.', 'Estepe Ventosa', 'fera'],
        ['lobo_uivante', 'Lobo Uivante', 'wolf', 'aggressive', 1.2, 140, 1.45, 110, 14, 160, '#dfe8f0', '#7a8a9a', 'Wolf Pelt,0.9,2|Raw Meat,0.8,2|Coins,0.4,50', 'O uivo dele dá nome à tundra.', 'Tundra dos Uivos', 'fera'],
        ['yeti', 'Yeti', 'troll', 'aggressive', 1.25, 130, 0.85, 300, 18, 450, '#f2f6fa', '#8ab0d0', 'Troll Tooth,0.8,1|Raw Meat,1,3|Coins,1,180|Greater Health Potion,0.15,1', 'Ninguém acreditava nele. Agora ninguém volta para contar.', 'Tundra dos Uivos', 'monstro'],
        ['elemental_gelo', 'Elemental de Gelo', 'ghost', 'aggressive', 1.15, 140, 0.9, 130, 16, 200, '#8fd8ff', '#ffffff', 'Water Rune,1,12|Ectoplasm,0.6,1|Coins,0.8,90', 'Vento de neve com vontade própria.', 'Geleira Azul', 'monstro'],
        ['gigante_gelo_menor', 'Gigante de Gelo', 'troll', 'aggressive', 1.35, 150, 0.8, 340, 20, 520, '#9fc8e8', '#e8f4ff', 'Troll Tooth,1,1|Mithril Ore,0.4,1|Coins,1,200', 'Primo distante de Hrimgar. Bem menos simpático.', 'Geleira Azul', 'monstro'],
        ['gosma_gelada', 'Gosma Gelada', 'slime', 'neutral', 1.2, 60, 0.6, 120, 14, 160, '#a8e0ff', '#ffffff', 'Slime Ball,0.8,2|Water Rune,0.6,8', 'Meio gosma, meio sorvete. Nenhuma parte é gostosa.', 'Lago Congelado', 'monstro'],
        ['espirito_lago', 'Espírito do Lago', 'ghost', 'aggressive', 1.05, 140, 0.9, 130, 16, 200, '#7ab8e8', '#e0f4ff', 'Ectoplasm,0.9,2|Mana Potion,0.15,1|Coins,0.8,90', 'Canta debaixo do gelo nas noites sem lua.', 'Lago Congelado', 'monstro'],
        ['harpia_gelida', 'Harpia Gélida', 'bat', 'aggressive', 1.35, 150, 1.6, 140, 18, 220, '#a8c8e8', '#ffffff', 'Feather,1,6|Water Rune,0.6,10|Coins,0.8,100', 'Faz ninho nos picos onde nem o vento sobe.', 'Picos de Cristal', 'monstro'],
        ['golem_cristal', 'Golem de Cristal', 'golem', 'neutral', 1.2, 100, 0.55, 360, 22, 560, '#8ad8ff', '#e0faff', 'Stone Core,1,1|Mithril Ore,0.8,2|Coins,1,220', 'Brilha bonito. Bate feio.', 'Picos de Cristal', 'monstro'],
        ['serpe_gelo', 'Serpe de Gelo', 'whelp', 'aggressive', 1.15, 160, 1.05, 300, 21, 500, '#5a9ad8', '#e0f4ff', 'Dragon Scale,0.5,1|Mithril Ore,0.4,1|Coins,1,200', 'Prima dos dragões que escolheu o frio.', 'Picos de Cristal', 'monstro'],
        ['guardiao_cristalino', 'Guardião Cristalino', 'skeleton', 'aggressive', 1.2, 120, 1.0, 340, 23, 560, '#bfe8ff', '#3a6a9a', 'Bones,1,1|Mithril Bar,0.3,1|Coins,1,240', 'Soldado congelado no serviço da Rainha Gélida.', 'Caverna da Rainha Gélida', 'monstro'],
        ['serpe_ancestral', 'Serpe Ancestral', 'whelp', 'aggressive', 1.4, 170, 1.0, 420, 25, 700, '#2a5a9a', '#bff0ff', 'Dragon Scale,0.8,2|Dragon Bones,0.3,1|Coins,1,300', 'Dorme no gelo há séculos. Acordou de mau humor.', 'Caverna da Rainha Gélida', 'monstro'],
        ['halvora', 'Hálvora, a Rainha Gélida', 'darkmage', 'aggressive', 2.0, 260, 0.85, 700, 30, 3000, '#bfe8ff', '#3a8ad8', 'Coins,1,1200|Mithril Bar,1,3|Soul Gem,1,1|Mystic Staff,0.15,1|Mystic Robe,0.12,1|Greater Health Potion,1,3|Guard Potion,0.7,1', 'Congelou o próprio coração para guardar o quinto fragmento.', 'Caverna da Rainha Gélida', 'chefe'],
        // Noite de Corvália
        ['corvo_carniceiro', 'Corvo Carniceiro', 'bat', 'aggressive', 0.95, 140, 1.6, 50, 8, 60, '#1a1a22', '#5a5a6a', 'Feather,1,3|Bones,0.4,1', 'Os olhos da Senhora do Eclipse na charneca.', 'Noite de Corvália', 'fera'],
        ['lobo_sarnento', 'Lobo Sarnento', 'wolf', 'aggressive', 1.05, 140, 1.35, 80, 11, 110, '#4a4a3a', '#8a8a6a', 'Wolf Pelt,0.6,1|Raw Meat,0.8,2', 'Magro, doente e com mais fome do que medo.', 'Noite de Corvália', 'fera'],
        ['espantalho', 'Espantalho Maldito', 'skeleton', 'aggressive', 1.1, 100, 0.9, 100, 12, 140, '#c8a050', '#5a3a1a', 'Wheat,0.8,3|Wheat Seed,0.3,2|Coins,0.8,70', 'Espanta corvos de dia. De noite, gente.', 'Noite de Corvália', 'monstro'],
        ['aranha_nevoa', 'Aranha da Névoa', 'spider', 'aggressive', 1.2, 110, 1.15, 120, 15, 190, '#6a6a7a', '#c8c8e0', 'Spider Silk,1,3|Coins,0.5,60', 'Tece teias que parecem neblina.', 'Bosque Morto', 'fera'],
        ['arvore_sombria', 'Árvore Sombria', 'golem', 'neutral', 1.25, 100, 0.5, 300, 18, 450, '#3a3a2a', '#7a9a4a', 'Logs,1,6|Yew Logs,0.3,2|Stone Core,0.4,1|Coins,0.8,130', 'Bebeu a seiva do Eclipse e criou raízes ruins.', 'Bosque Morto', 'monstro'],
        ['lobisomem', 'Lobisomem', 'wolf', 'aggressive', 1.6, 150, 1.4, 320, 20, 480, '#3a2e2a', '#c8b08a', 'Wolf Pelt,1,3|Raw Meat,1,3|Coins,1,170|Wolf Hood,0.08,1', 'De dia é o moleiro. De noite... bem.', 'Bosque Morto', 'monstro'],
        ['morcego_vampiro', 'Morcego Vampiro', 'bat', 'aggressive', 1.2, 150, 1.6, 120, 16, 180, '#6a0a1a', '#ff5a6a', 'Bat Wing,0.8,1|Coins,0.6,70', 'Mordida pequena, apetite grande.', 'Solar Carmesim', 'fera'],
        ['servo_carmesim', 'Servo Carmesim', 'skeleton', 'aggressive', 1.05, 110, 1.0, 300, 21, 480, '#c8b8a8', '#8a1a2a', 'Bones,1,1|Coins,1,150|Steel Bar,0.3,1', 'Mordomo do solar. Morto, mas ainda pontual.', 'Solar Carmesim', 'monstro'],
        ['feiticeira_sanguinea', 'Feiticeira Sanguínea', 'darkmage', 'aggressive', 1.1, 210, 0.9, 320, 22, 500, '#5a0a1a', '#ff3a5a', 'Dark Tome,0.4,1|Fire Rune,1,12|Coins,1,180|Mana Potion,0.25,1', 'Aprendiz favorita de Vesperina.', 'Solar Carmesim', 'monstro'],
        ['cavaleiro_carmesim', 'Cavaleiro Carmesim', 'skeleton', 'aggressive', 1.25, 120, 1.0, 380, 24, 600, '#3a0a12', '#d8b04a', 'Bones,1,1|Coins,1,220|Mithril Ore,0.3,1|Greater Health Potion,0.15,1', 'Jurou lealdade ao Eclipse em troca da imortalidade.', 'Solar Carmesim', 'monstro'],
        ['vesperina', 'Vesperina, Senhora do Eclipse', 'darkmage', 'aggressive', 2.1, 280, 0.9, 900, 34, 5000, '#1a0a2a', '#c03aff', 'Coins,1,2000|Soul Gem,1,2|Arcane Robe,0.12,1|Archmage Staff,0.1,1|Amulet of Time,0.08,1|Greater Health Potion,1,4|Strength Potion,1,1', 'Quer reunir os fragmentos da coroa para apagar o sol.', 'Solar Carmesim', 'chefe'],
        // Brumas do Noroeste
        ['fada_travessa', 'Fada Travessa', 'ghost', 'aggressive', 0.7, 140, 1.1, 50, 8, 70, '#ffb8e8', '#fff0ff', 'Mana Blossom,0.4,1|Mind Rune,0.6,6|Coins,0.5,30', 'Era só brincadeira, até o Eclipse sussurrar no ouvido dela.', 'Brumas do Noroeste', 'monstro'],
        ['lobo_bosque', 'Lobo do Bosque', 'wolf', 'aggressive', 1.0, 140, 1.4, 60, 9, 80, '#6a5a3a', '#c8b890', 'Wolf Pelt,0.7,1|Raw Meat,0.8,2', 'Defende a clareira de quem pisa nas flores.', 'Brumas do Noroeste', 'fera'],
        ['gosma_musgo', 'Gosma de Musgo', 'slime', 'neutral', 1.1, 60, 0.6, 50, 7, 60, '#5a8a3a', '#c8f07a', 'Slime Ball,0.8,2|Healing Herb,0.2,1|Coins,0.4,20', 'Cheira a chuva e a coisa velha.', 'Brumas do Noroeste', 'monstro'],
        ['bode_montes', 'Bode Montês', 'boar', 'neutral', 1.05, 90, 1.2, 60, 9, 80, '#d8d0c0', '#6a5a4a', 'Raw Meat,1,2|Boar Tusk,0.4,1|Wool,0.5,2', 'Sobe onde ninguém sobe e dá cabeçadas em quem tenta.', 'Colinas Enevoadas', 'fera'],
        ['bandido_colinas', 'Bandido das Colinas', 'orc', 'aggressive', 1.0, 110, 1.05, 70, 10, 100, '#5a6a3a', '#c89060', 'Bones,1,1|Coins,1,70|Iron Ore,0.3,2', 'Esconde-se na neblina para cobrar "pedágio".', 'Colinas Enevoadas', 'monstro'],
        ['ogro_colinas', 'Ogro das Colinas', 'troll', 'aggressive', 1.15, 120, 0.8, 200, 14, 300, '#8a9a5a', '#c8a070', 'Troll Tooth,0.6,1|Coins,1,140|Iron Bar,0.4,2', 'Come ovelhas inteiras. Às vezes o pastor junto.', 'Colinas Enevoadas', 'monstro'],
        ['harpia_ventos', 'Harpia dos Ventos', 'bat', 'aggressive', 1.3, 150, 1.6, 90, 12, 130, '#8a7ab0', '#f0e8ff', 'Feather,1,5|Air Rune,0.8,10|Coins,0.6,60', 'Canta antes da tempestade.', 'Planalto dos Ventos', 'monstro'],
        ['orc_alturas', 'Orc das Alturas', 'orc', 'aggressive', 1.15, 110, 1.0, 110, 13, 160, '#4a5a6a', '#9aa8b0', 'Bones,1,1|Coins,1,100|Steel Bar,0.15,1', 'Respira ar rarefeito e bate como se fosse pouco.', 'Planalto dos Ventos', 'monstro'],
        ['gargula', 'Gárgula', 'golem', 'neutral', 0.95, 100, 0.65, 220, 15, 330, '#6a6a72', '#ff5a3a', 'Stone Core,0.6,1|Coins,0.9,140', 'Vigia a porta dos salões anões. Nunca pisca.', 'Planalto dos Ventos', 'monstro'],
        ['anao_morto', 'Guerreiro Anão Morto', 'skeleton', 'aggressive', 0.85, 100, 0.95, 130, 16, 200, '#b8a890', '#6a4a2a', 'Bones,1,1|Coins,1,110|Iron Bar,0.3,2|Coal,0.4,3', 'Ainda defende o rei que o traiu.', 'Salões de Durmak', 'monstro'],
        ['forjador_espectral', 'Forjador Espectral', 'ghost', 'aggressive', 1.1, 140, 0.9, 140, 17, 210, '#ffb070', '#fff0d0', 'Ectoplasm,0.8,2|Steel Bar,0.3,1|Coins,0.8,110', 'Martela uma bigorna que ninguém mais vê.', 'Salões de Durmak', 'monstro'],
        ['automato_bronze', 'Autômato de Bronze', 'golem', 'neutral', 1.1, 100, 0.6, 300, 19, 460, '#c08040', '#ffe0a0', 'Stone Core,0.8,1|Bronze Bar,1,4|Steel Bar,0.4,2|Coins,1,180', 'Engrenagens anãs que nunca pararam de girar.', 'Salões de Durmak', 'monstro'],
        ['durmak', 'Durmak, o Rei sob a Montanha', 'golem', 'aggressive', 1.6, 140, 0.6, 600, 26, 2400, '#8a5a2a', '#ffcc5a', 'Coins,1,1000|Mithril Bar,1,2|Gold Bar,1,3|Mithril Pickaxe,0.15,1|Steel Helmet,0.3,1|Greater Health Potion,1,3', 'Trocou o próprio povo pelo quarto fragmento. Virou pedra e ouro.', 'Salões de Durmak', 'chefe'],
        // a Ordem do Eclipse aparece em todas as regiões
        ['cultista_eclipse', 'Cultista do Eclipse', 'darkmage', 'aggressive', 1.0, 180, 0.9, 70, 10, 100, '#2a1a3a', '#ffb03a', 'Dark Tome,0.15,1|Mind Rune,0.8,8|Coins,1,80|Mana Potion,0.1,1', 'Usa um broche de sol apagado. Procura os fragmentos da coroa.', 'Ordem do Eclipse', 'monstro']
    ];
    const CREATURES = {};
    CR.forEach((c) => { const b = BASE[c[2]] || [30, 40], s = c[4];
        CREATURES[c[0]] = { name: c[1], group: c[15] || 'monstro', species: c[2], behavior: c[3], range: c[5], speed: c[6], w: Math.round(b[0] * s), h: Math.round(b[1] * s), hp: c[7], maxHit: c[8], xp: c[9], c1: c[10], c2: c[11], lootStr: c[12], dialog: '', shopStr: '', desc: c[13], biome: c[14] };
    });

    /* ============================ NPCs COM NOME PRÓPRIO ============================
       cada um tem dbKey próprio (diálogo e missões só dele). Espécie = roupa/visual (merchant, guide, smith, fisher, guard, priest, wizard, farmer, barkeep). */
    const SHOP = {
        merchant: 'Rede de Pesca,20|Tinderbox,50|Bronze Pickaxe,100|Bronze Axe,80|Health Potion,60|Empty Vial,8|Bronze Arrow,2|Iron Arrow,5|Bread,10',
        smith: 'Bronze Pickaxe,100|Iron Pickaxe,450|Bronze Axe,80|Iron Sword,400|Iron Shield,380|Iron Body,600|Iron Helmet,300|Steel Pickaxe,1200',
        fisher: 'Rede de Pesca,20|Vara de Pesca,60|Minhoca,2|Isca de Camarão,5|Tinderbox,50',
        priest: 'Health Potion,60|Empty Vial,8|Healing Herb,25',
        wizard: 'Air Rune,4|Mind Rune,4|Water Rune,6|Earth Rune,6|Fire Rune,8|Staff,150|Mana Potion,120',
        barkeep: 'Cooked Meat,15|Cooked Fish,18|Bread,10|Baked Potato,12|Cooked Chicken,14',
        farmer: 'Wheat Seed,5|Carrot Seed,6|Potato Seed,6|Herb Seed,15|Mana Seed,30|Egg,4',
        guide: '', guard: ''
    };
    const NPCS = {};
    // [chave, nome, espécie, cor da roupa, pele, fala, loja ('' = padrão da espécie, '-' = sem loja)]
    const NP = [
        ['npc_aurelio', 'Cronista Aurélio', 'wizard', '#6a4a2a', '#f1c27d', 'Escrevo a história do reino há quarenta anos. E nunca tive tanto medo do próximo capítulo.', '-'],
        // Vila do Farol
        ['npc_marina', 'Faroleira Marina', 'guide', '#c0392b', '#e0ac7a', 'O farol nunca se apagou em cem anos. Até a semana passada.', '-'],
        ['npc_lucia', 'Capitã Lúcia Brisamar', 'guard', '#1f5a8a', '#c68642', 'A Guarda Costeira sou eu e mais seis. Piratas são duzentos. Faça as contas.', '-'],
        ['npc_joaquim', 'Pescador Joaquim', 'fisher', '#2a7a8a', '#f1c27d', 'Sardinha boa é a que pula do mar para a frigideira.', ''],
        ['npc_dalva', 'Ferreira Dalva', 'smith', '#8a4a2a', '#8d5524', 'Ferro salgado enferruja. Ferro bem forjado, não.', ''],
        ['npc_nuno', 'Taverneiro Nuno', 'barkeep', '#6a3a2a', '#e0ac7a', 'Ensopado de peixe, histórias de pirata e cerveja morna. Qual vai ser?', ''],
        ['npc_italo', 'Mercador Ítalo', 'merchant', '#3a7a5a', '#f1c27d', 'Compro, vendo, troco. Só não empresto.', ''],
        ['npc_gaspar', 'Eremita Gaspar', 'wizard', '#5a5a4a', '#e0ac7a', 'Moro nas falésias há trinta anos. O mar me conta tudo.', '-'],
        // Aldeia de Yara
        ['npc_jacira', 'Anciã Jacira', 'priest', '#2a8a5a', '#8d5524', 'A selva respira. Ultimamente, respira com dificuldade.', ''],
        ['npc_ubirata', 'Caçador Ubiratã', 'guard', '#5a7a2a', '#8d5524', 'Meus irmãos foram ao templo e voltaram com os olhos vazios.', '-'],
        ['npc_moema', 'Curandeira Moema', 'wizard', '#3a9a7a', '#a0662a', 'Toda erva cura alguma coisa. Até as que matam.', ''],
        ['npc_iara', 'Pescadora Iara', 'fisher', '#1f8a9a', '#8d5524', 'O rio da selva tem peixe que morde de volta.', ''],
        ['npc_tiberio', 'Mercador Tibério', 'merchant', '#8a6a2a', '#e0ac7a', 'Atravessei o mangue de barco só para te vender isto.', ''],
        ['npc_helena', 'Exploradora Helena', 'guide', '#8a6a3a', '#f1c27d', 'Mapeei metade da selva. A outra metade tentou me comer.', '-'],
        ['npc_tania', 'Garimpeira Tânia', 'smith', '#5a3a2a', '#c68642', 'Onde a terra fumega tem carvão do bom. E salamandra também.', ''],
        ['npc_ze_remo', 'Barqueiro Zé do Remo', 'fisher', '#4a6a3a', '#a0662a', 'Mangue tem raiz que anda. Não pise nas que piscam.', '-'],
        // Sol-Poente
        ['npc_nadira', 'Caravaneira Nadira', 'guide', '#c8782a', '#8d5524', 'Minhas caravanas cruzam o deserto há vinte anos. Este ano, nenhuma chegou.', '-'],
        ['npc_kofi', 'Domador Kofi', 'farmer', '#a85a2a', '#5a3a1a', 'Domo camelos, cavalos e, num dia ruim, leões.', ''],
        ['npc_baruk', 'Ferreiro Baruk', 'smith', '#7a3a1a', '#8d5524', 'O sol do deserto forja metade do trabalho. Eu faço o resto.', ''],
        ['npc_zuri', 'Mercadora Zuri', 'merchant', '#d8a02a', '#5a3a1a', 'Especiarias, tecidos e lâminas. Tudo vindo de longe.', ''],
        ['npc_amani', 'Sentinela Amani', 'guard', '#a8482a', '#5a3a1a', 'Da torre eu vejo o cânion inteiro. E não gosto do que vejo.', '-'],
        ['npc_salma', 'Taverneira Salma', 'barkeep', '#8a2a4a', '#a0662a', 'Chá de tâmara bem gelado, o melhor da savana.', ''],
        ['npc_fausto', 'Arqueólogo Fausto', 'guide', '#a88a5a', '#f1c27d', 'As paredes do cânion guardam inscrições mais velhas que o reino.', '-'],
        ['npc_omar', 'Andarilho Omar', 'merchant', '#b89a6a', '#8d5524', 'As dunas mudam de lugar toda noite. Eu sigo as estrelas.', ''],
        ['npc_ayo', 'Caçadora Ayo', 'guard', '#8a6a2a', '#5a3a1a', 'Na savana, quem corre é o jantar.', '-'],
        // Norte Silencioso
        ['npc_leila', 'Caravaneira Leila', 'merchant', '#a8743a', '#e0ac7a', 'Levo sal do sul e trago peles do norte. Quando os chacais deixam.', ''],
        ['npc_temur', 'Pastor Temur', 'farmer', '#6a5a3a', '#c68642', 'Meu rebanho conta os dias pelo vento. Esse vento está errado.', ''],
        ['npc_bjorna', 'Jarl Bjorna', 'guard', '#3a5a7a', '#f1d6b8', 'Invernia não se ajoelha para o frio. Nem para bruxas.', '-'],
        ['npc_eirik', 'Skald Eirik', 'guide', '#5a3a6a', '#f1d6b8', 'Canto as sagas do norte. Preciso de um herói para a próxima.', '-'],
        ['npc_sigrid', 'Ferreira Sigrid', 'smith', '#6a3a2a', '#f1d6b8', 'Mithril e frio: a combinação perfeita para uma lâmina.', ''],
        ['npc_torvald', 'Pescador Torvald', 'fisher', '#2a5a7a', '#f1d6b8', 'Abra um buraco no gelo e tenha paciência. Muita paciência.', ''],
        ['npc_hella', 'Curandeira Hella', 'priest', '#c8d8e8', '#f1d6b8', 'O frio conserva os vivos e os mortos. Prefiro os vivos.', ''],
        ['npc_ulf', 'Mercador Ulf', 'merchant', '#5a6a7a', '#f1d6b8', 'Peles, botas e sopa quente. Tudo que o norte pede.', ''],
        ['npc_freya', 'Taverneira Freya', 'barkeep', '#8a3a3a', '#f1d6b8', 'Hidromel quente para quem volta da tundra. Inteiro.', ''],
        ['npc_nils', 'Explorador Nils', 'guide', '#4a6a8a', '#f1d6b8', 'Subi os Picos de Cristal duas vezes. Desci uma e meia.', '-'],
        ['npc_ake', 'Pescador do Gelo Åke', 'fisher', '#3a4a6a', '#f1d6b8', 'O lago canta à noite. Eu prefiro não ouvir.', ''],
        // Corvália
        ['npc_edmundo', 'Prefeito Edmundo Gris', 'guide', '#3a3a4a', '#e0ac7a', 'Corvália já foi alegre. Antes dos corvos. E da névoa. E do solar.', '-'],
        ['npc_livia', 'Caçadora Lívia Corvo', 'guard', '#2a2a3a', '#f1c27d', 'Caço o que a noite traz. Ultimamente, a noite traz muito.', '-'],
        ['npc_bartolomeu', 'Padre Bartolomeu', 'priest', '#e8e2d0', '#e0ac7a', 'Rezo por Corvália toda noite. Às vezes a noite reza de volta.', ''],
        ['npc_morgana', 'Boticária Morgana', 'wizard', '#4a2a5a', '#f1c27d', 'Poções para tudo. Até para o que você ainda não sabe que tem.', ''],
        ['npc_silas', 'Coveiro Silas', 'farmer', '#4a4a3a', '#c68642', 'Enterro os mortos. Eles insistem em não ficar.', ''],
        ['npc_ambrosio', 'Taverneiro Ambrósio', 'barkeep', '#5a2a2a', '#e0ac7a', 'A taverna fecha ao anoitecer. Por motivos óbvios.', ''],
        ['npc_celeste', 'Mercadora Celeste', 'merchant', '#3a4a7a', '#f1c27d', 'Velas, alho, água benta e uma boa faca. O kit de Corvália.', ''],
        ['npc_ofelia', 'Viúva Ofélia', 'farmer', '#2a2a2a', '#e0ac7a', 'Meu marido saiu para caçar lobos. Os lobos voltaram, ele não.', '-'],
        // Vila Alta
        ['npc_otavio', 'Burgomestre Otávio', 'guide', '#6a2a4a', '#f1c27d', 'Vila Alta fica acima das nuvens. Os problemas, infelizmente, sobem também.', '-'],
        ['npc_rosalia', 'Pastora Rosália', 'farmer', '#8a6a4a', '#e0ac7a', 'Minhas ovelhas sumiram na neblina. Os ogros sabem onde.', ''],
        ['npc_brom', 'Mestre-Minerador Brom', 'smith', '#5a4a3a', '#e0ac7a', 'Meu avô cavou para Durmak. Eu cavo para mim.', ''],
        ['npc_selene', 'Erudita Selene', 'wizard', '#3a3a8a', '#f1c27d', 'Os livros dizem que a coroa tinha seis pedras. Os livros raramente erram.', ''],
        ['npc_tiburcio', 'Guarda Tibúrcio', 'guard', '#4a5a3a', '#c68642', 'Ninguém passa sem pagar. Brincadeira. Passe logo.', '-'],
        ['npc_iris', 'Mercadora Íris', 'merchant', '#8a3a7a', '#f1c27d', 'Lã das colinas, queijo de cabra e cordas para escalar.', ''],
        ['npc_lis', 'Druida Lis', 'priest', '#4a8a3a', '#f1c27d', 'As fadas estão bravas. E fada brava é pior que ogro.', ''],
        ['npc_venancio', 'Pastor Venâncio', 'farmer', '#7a6a4a', '#a0662a', 'Lá em cima venta tanto que as ovelhas voam.', '-'],
        ['npc_rurik', 'Vigia Rurik', 'guard', '#6a5a4a', '#e0ac7a', 'Vigio a entrada dos salões. Algo lá dentro está acordando.', '-']
    ];
    NP.forEach((n) => {
        const sp = n[2], shop = n[6] === '-' ? '' : (n[6] || SHOP[sp] || '');
        NPCS[n[0]] = { name: n[1], group: 'npc', species: sp, behavior: 'npc', w: sp === 'guard' || sp === 'smith' || sp === 'barkeep' ? 32 : 30, h: sp === 'wizard' ? 50 : sp === 'guard' || sp === 'priest' ? 46 : 44, hp: 0, maxHit: 0, xp: 0, c1: n[3], c2: n[4], lootStr: '', dialog: n[5], shopStr: shop, desc: 'Morador do reino.', biome: 'Cidades' };
    });
    try { if (window.Balance) Balance.applyNpcDB(CREATURES); } catch (e) { }
    function mergeAll() {
        if (typeof npcDB === 'undefined') return;
        Object.keys(CREATURES).forEach((k) => { const cur = npcDB[k]; if (!cur || !cur.species) npcDB[k] = Object.assign({}, CREATURES[k]); });
        Object.keys(NPCS).forEach((k) => { const cur = npcDB[k]; if (!cur || !cur.species) npcDB[k] = Object.assign({}, NPCS[k]); });
    }
    try { mergeAll(); } catch (e) { }

    /* ============================ AJUDANTES ============================ */
    const SAND = '#cdb57a', SANDD = '#b99d63', RED = '#c27a4a', REDD = '#a85e38', SNOW = '#e3ecf3', SNOWD = '#c9d8e5', ICE = '#b7dcef', PASS = '#b8a78a', ASH = '#6b5b52',
        MOOR = '#5a5a48', MUD = '#4a4a2a', GOLD = '#c9b46a', GOLDD = '#b39a50', JUNGLE = '#2f6a34', STEPPE = '#9a9a6e', DIRT = '#5c4033', STONE = '#7f8c8d';
    const P = { w: [190, 700, 'right'], e: [1810, 700, 'left'], n: [1000, 220, 'down'], s: [1000, 1180, 'up'] };   // portas padrão de mapa grande 2000x1400
    const PT = { w: [150, 650, 'right'], e: [1650, 650, 'left'], n: [900, 200, 'down'], s: [900, 1150, 'up'] };   // portas padrão de cidade 1800x1300
    const ports = (b, sides, tab, safe) => sides.forEach((s) => { const p = (tab || P)[s]; b.port(s, p[0], p[1], p[2], safe ? { safe } : undefined); });
    const ALL = [60, 60, 1940, 1340];
    // estrada em "T" ligando todas as portas ao centro (cx,cy)
    function hub(b, sides, cx, cy, w, o, tab) { sides.forEach((s) => { const p = (tab || P)[s]; if (s === 'w' || s === 'e') b.road([[p[0], p[1]], [cx, p[1]], [cx, cy]].filter((q, i, a) => i === 0 || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1]), w, o); else b.road([[p[0], p[1]], [p[0], cy], [cx, cy]].filter((q, i, a) => i === 0 || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1]), w, o); }); }
    // NPC com nome: tenta o ponto pedido e, se estiver ocupado, o lugar livre mais próximo (nunca fica sem nascer)
    function npc(b, key, x, y) {
        const nm = (NPCS[key] || {}).name; let o = b.npc(key, x, y, nm); if (o) return o;
        for (let r = 16; r < 420 && !o; r += 16) for (let a = 0; a < 16 && !o; a++) o = b.npc(key, Math.round(x + Math.cos(a / 16 * 6.283) * r), Math.round(y + Math.sin(a / 16 * 6.283) * r), nm);
        return o || b.npc(key, x, y, nm, { force: true });
    }
    const many = (b, list) => list.forEach((m) => b.mobs(m[0], m[1], m[2] || ALL));

    /* ============================ A. COSTA DOS VENTOS ============================ */
    def('falesias', { idx: 101, name: 'Falésias do Vento', lvl: '12-18', w: 2000, h: 1400, color: '#6d8f4a', gx: -2, gy: 1, build(b) {
        ports(b, ['n', 's', 'w']);
        // ao norte ainda é mata (vem da Trilha Élfica); ao sul o capim vira areia e pedra, e o mar aparece a oeste
        b.paint('#8a9a5a', 60, 760, 1880, 280); b.paint('#c8b880', 60, 1040, 1880, 300); b.paint('water', 40, 1080, 360, 280);
        hub(b, ['n', 's', 'w'], 1000, 700, 100, { amp: 30 });
        ring(b, 'boulder', 50, 38, { sides: 'b', tone: 'grey' }); b.treeBorder({ sides: 'tr', v: VBIRCH(b) }); ring(b, 'boulder', 50, 38, { sides: 'l', tone: 'grey', from: 700 });
        // cabana do eremita na beira do penhasco
        b.house('cabin', 1420, 520); b.decor('campfire', 1560, 640); b.fire(1500, 700); b.decor('netrack', 1380, 660); npc(b, 'npc_gaspar', 1470, 720);
        b.decor('sign', 1080, 610, { onPath: true }); b.decor('sign', 900, 1080, { onPath: true }); b.decor('lamp', 1060, 820, { onPath: true }); b.decor('lamp', 600, 640, { onPath: true });
        b.fish(220, 1120); b.fish(320, 1220); b.decors('reeds', 5, [60, 1040, 420, 1340], { onWater: true });
        b.forest(40, [60, 60, 1940, 640], { v: VBIRCH(b) }); b.forest(14, [60, 640, 1940, 1000], { v: VOAK(b) }); b.decors('palm', 8, [400, 1040, 1940, 1300]);
        b.decors('boulder', 14, [400, 760, 1940, 1300], { tone: 'grey' }); b.decors('bush', 12, ALL); flora(b, 20, 8, 6, [60, 60, 1940, 1000]); b.decors('bones', 4, [400, 1040, 1940, 1300]);
        b.item('Coins', 1720, 1200, 90); b.item('Health Potion', 300, 380, 1);
        many(b, [['gaivota_feroz', 6, [400, 760, 1940, 1340]], ['serpente_marinha', 4, [400, 1000, 1940, 1340]], ['wolf_base', 3, [60, 60, 1940, 640]], ['boar_base', 2, [60, 60, 1940, 640]], ['cultista_eclipse', 3, [1200, 860, 1900, 1300]], ['deer_base', 3, [60, 60, 1940, 640]], ['rabbit_base', 3]]);
    } });
    def('vila_farol', { idx: 102, name: 'Vila do Farol', lvl: 'cidade costeira', w: 1800, h: 1300, color: '#a9a473', gx: -3, gy: 1, build(b) {
        const H2 = HB(b);
        ports(b, ['e', 's'], PT, 100);
        b.paint('water', 40, 40, 300, 1220); ring(b, 'boulder', 52, 40, { sides: 'l', tone: 'grey' });   // o mar a oeste
        b.road([[1650, 650], [380, 650]], 120, { kind: 'stone' }); b.road([[900, 650], [900, 1150]], 110, { kind: 'stone' }); b.paint('stone', 720, 540, 360, 230, true);
        b.paint('dirt', 340, 600, 140, 100, true); b.paint('dirt', 340, 300, 70, 400, true); b.paint('dirt', 340, 900, 70, 300, true);   // cais
        // farol na ponta do cabo (torre de vigia + cristal de luz)
        H2('watchtower', 420, 420); b.decor('crystal', 470, 160, { force: true }); b.decor('lamp', 530, 440, { onPath: true, force: true });
        H2('tavern', 1150, 540); H2('cottage', 1400, 540); H2('stone_house', 640, 540); H2('smithy', 1120, 1000); H2('cottage', 1420, 1000); H2('market', 640, 900, { onPath: true }); H2('cabin', 1500, 1180);
        b.bank(770, 560, { force: true }); b.decor('fountain', 870, 600, { onPath: true, force: true }); b.decor('well', 1300, 780);
        b.furnace(1300, 900); b.anvil(1370, 930); b.cauldron(560, 760); b.fire(1000, 800, { onPath: true });
        [[150, 400], [140, 820], [180, 1040]].forEach((p) => b.decor('boat', p[0], p[1], { onWater: true }));
        b.fish(200, 300); b.fish(220, 640); b.fish(200, 960); b.fish(260, 1160); b.decor('netrack', 430, 720, { onPath: true }); b.decor('netrack', 430, 840, { onPath: true }); b.decors('barrel', 4, [380, 560, 700, 1200]); b.decors('crates', 3, [380, 560, 700, 1200]);
        npc(b, 'npc_marina', 520, 470); npc(b, 'npc_lucia', 960, 700); npc(b, 'npc_joaquim', 450, 980); npc(b, 'npc_dalva', 1250, 860); npc(b, 'npc_nuno', 1260, 600); npc(b, 'npc_italo', 700, 840);
        b.npc('guard_npc', 1580, 590, 'Guarda do Portão'); b.npc('guard_npc', 840, 1090, 'Guarda do Cais Sul');
        lampRow(b, 480, 1560, 720, 270); b.decors('palm', 8, [400, 60, 1740, 1240]); b.forest(10, [1000, 60, 1740, 440], { v: VOAK(b) }); flora(b, 16, 8, 2, [400, 60, 1740, 1240]);
    } });
    def('baia_piratas', { idx: 103, name: 'Baía dos Piratas', lvl: '16-24', w: 2000, h: 1400, color: '#c9b886', gx: -3, gy: 2, build(b) {
        ports(b, ['n']); b.port('g', 1640, 520, 'down', { safe: 120 });
        // enseada: mar ao sul e a oeste, rochedos ao leste; acampamento pirata na areia
        b.paint('water', 40, 1000, 1920, 360); b.paint('water', 40, 500, 380, 500); ring(b, 'boulder', 52, 40, { sides: 'tr', tone: 'sand' }); ring(b, 'boulder', 52, 40, { sides: 'b', tone: 'grey' });
        b.road([[1000, 220], [1000, 760], [1640, 760], [1640, 520]], 100, { amp: 0 }); b.road([[1000, 760], [520, 760]], 90);
        [[200, 1100], [620, 1160], [1100, 1080], [1500, 1150], [160, 640]].forEach((p) => b.decor('boat', p[0], p[1], { onWater: true }));
        b.house('tent', 600, 560); b.house('tent', 760, 480); b.house('tent', 1240, 520); b.decor('campfire', 700, 680); b.fire(1180, 640); b.decor('banner', 860, 560); b.decor('banner', 1340, 600);
        b.decors('barrel', 8, [460, 420, 1500, 960]); b.decors('crates', 8, [460, 420, 1500, 960]); b.decors('netrack', 2, [460, 820, 1500, 960]);
        b.decors('palm', 14, [440, 100, 1900, 960]); b.decors('boulder', 10, [440, 100, 1900, 960], { tone: 'sand' }); b.decors('bones', 8, [440, 100, 1900, 960]); b.decors('bush', 6, [440, 100, 1900, 960]);
        b.fish(300, 900); b.fish(800, 1060); b.fish(1300, 1040); b.item('Coins', 820, 900, 200); b.item('Iron Bar', 1400, 900, 2); b.item('Health Potion', 560, 300, 2);
        many(b, [['pirata_saqueador', 10, [460, 300, 1900, 960]], ['bruxo_mar', 5, [460, 300, 1900, 960]], ['gosma_coral', 4, [440, 820, 1900, 980]], ['gaivota_feroz', 4, [440, 100, 1900, 960]], ['serpente_marinha', 3, [440, 820, 1900, 980]]]);
    } });
    def('gruta_contrabandistas', { idx: 104, name: 'Gruta dos Contrabandistas', lvl: '20-34', w: 1600, h: 1200, color: '#1e1a1c', gx: -4, gy: 2, build(b) {
        const xs = [0, 560, 1040, 1600], ys = [0, 400, 800, 1200];
        b.wallBorder({ tone: 'dark' }); floors(b, xs, ys, ['stone', 'dirt', 'stone', 'dirt', 'water', 'dirt', 'dirt', 'dirt', 'dirt']);
        gridWalls(b, xs, ys, [[1, 1, 'd'], [0, 2, 'r'], [1, 2, 'r'], [0, 1, 'r'], [1, 1, 'r'], [1, 0, 'd'], [0, 0, 'd'], [2, 0, 'd']]);
        b.port('s', 800, 1070, 'up');
        const R = (i, j, m) => roomRect(xs, ys, i, j, m || 80);
        // salão central alagado com barcos de contrabando; depósitos dos lados; cabine do capitão no fundo
        b.paint('stone', 640, 520, 300, 160, true); b.decor('boat', 600, 440, { force: true }); b.decor('boat', 860, 700, { force: true }); b.fish(700, 690); b.fish(900, 480);
        b.decors('crates', 6, R(0, 2)); b.decors('barrel', 4, R(0, 2)); b.decors('crates', 6, R(2, 2)); b.decors('barrel', 4, R(2, 2)); b.fire(1400, 1050); b.fire(160, 1040);
        b.decors('crates', 4, R(0, 1)); b.decors('bones', 4, R(0, 1)); b.decors('barrel', 4, R(2, 1)); b.decors('netrack', 1, R(2, 1)); b.decors('bones', 3, R(2, 1));
        b.decors('crates', 5, R(0, 0)); b.item('Coins', 200, 200, 250); b.item('Gold Bar', 260, 160, 1); b.decors('barrel', 4, R(2, 0)); b.item('Health Potion', 1380, 260, 2); b.item('Steel Bar', 1340, 160, 2);
        b.decor('banner', 640, 70, { force: true }); b.decor('banner', 920, 70, { force: true }); b.decors('crates', 3, R(1, 0)); b.item('Coins', 760, 300, 400);
        b.mobs('contrabandista', 3, R(0, 2)); b.mobs('contrabandista', 3, R(2, 2)); b.mobs('morcego_gruta', 4, R(1, 1)); b.mobs('pirata_saqueador', 3, R(0, 1)); b.mobs('bruxo_mar', 2, R(2, 1)); b.mobs('contrabandista', 2, R(2, 1));
        b.mobs('contrabandista', 2, R(0, 0)); b.mobs('morcego_gruta', 3, R(2, 0)); b.mobs('cultista_eclipse', 2, R(2, 0)); b.mobs('capitao_sal_negro', 1, [700, 130, 880, 250]); b.mobs('contrabandista', 2, [620, 120, 960, 330]);
    } });

    /* ============================ B. SELVA DE JADE ============================ */
    def('mangue', { idx: 105, name: 'Mangue das Raízes', lvl: '16-22', w: 2000, h: 1400, color: '#3f5230', gx: 0, gy: 3, build(b) {
        ports(b, ['n', 's']);
        // a lama do pântano vira mangue: canais de água entre ilhas de raízes
        b.road([[1000, 220], [1000, 500], [700, 500], [700, 900], [1000, 900], [1000, 1180]], 90, { amp: 0 });
        [[300, 300, 220, 120], [1500, 320, 260, 140], [360, 1050, 240, 140], [1560, 1000, 300, 150], [1300, 650, 160, 90], [380, 680, 150, 100]].forEach((l) => b.lake(l[0], l[1], l[2], l[3], { irr: 0.3 }));
        b.paint(MUD, 820, 560, 300, 140); b.paint(MUD, 1100, 1060, 260, 120);
        b.house('cabin', 1120, 700); b.decor('boat', 1260, 620, { onWater: true }); b.decor('netrack', 1080, 860); npc(b, 'npc_ze_remo', 1180, 880); b.fire(1050, 920);
        b.fish(300, 290); b.fish(1460, 310); b.fish(1560, 1000); b.fish(380, 1040); b.decors('lily', 14, ALL, { onWater: true }); b.decors('reeds', 26, ALL, { onWater: true }); b.decors('reeds', 14, ALL);
        b.treeBorder({ v: VBIRCH(b) }); b.forest(46, ALL, { v: VBIRCH(b) }); b.decors('deadtree', 14, ALL); b.decors('mushrooms', 14, ALL); b.decors('bush', 14, ALL); b.decors('stump', 6, ALL);
        b.item('Healing Herb', 520, 820, 2); b.item('Coins', 1700, 700, 120);
        many(b, [['cobra_dagua', 6], ['gosma_mangue', 6], ['mosquito_gigante', 6], ['swamp_snake', 2], ['marsh_wisp', 2, [100, 100, 900, 1340]]]);
    } });
    def('selva_jade', { idx: 106, name: 'Selva de Jade', lvl: '22-30', w: 2000, h: 1400, color: '#2c6430', gx: 0, gy: 4, build(b) {
        ports(b, ['n', 'w', 'e']); b.port('t', 1000, 1120, 'up', { safe: 160 });
        hub(b, ['n', 'w', 'e'], 1000, 700, 90, { amp: 40 }); b.road([[1000, 700], [1000, 1120]], 90);
        b.lake(520, 1040, 260, 140, { irr: 0.25 }); b.lake(1520, 320, 200, 120, { irr: 0.25 }); b.fish(460, 1020); b.fish(600, 1080); b.fish(1500, 300);
        // acampamento da exploradora
        b.house('tent', 1280, 760); b.decor('campfire', 1240, 880); b.decor('crates', 1400, 860); b.decor('sign', 1080, 620, { onPath: true }); npc(b, 'npc_helena', 1320, 900);
        b.decor('statue', 880, 1020, { onPath: true }); b.decor('statue', 1080, 1020, { onPath: true }); b.decor('pillar', 820, 900, { tone: 'moss' }); b.decor('pillar', 1140, 900, { tone: 'moss' });
        b.treeBorder({ v: VOAK(b) }); b.forest(80, ALL, { v: VMIX(b) }); b.decors('palm', 18, ALL); b.decors('bush', 26, ALL); flora(b, 30, 10, 12, ALL); b.decors('boulder', 8, ALL, { tone: 'moss' }); b.decors('lily', 6, ALL, { onWater: true }); b.decors('reeds', 8, ALL, { onWater: true });
        b.item('Healing Herb', 300, 300, 2); b.item('Coins', 1700, 1200, 160);
        many(b, [['onca_pintada', 5], ['aranha_tigre', 5], ['guerreiro_corrompido', 6], ['serpente_esmeralda', 4], ['mosquito_gigante', 3], ['cultista_eclipse', 3, [600, 600, 1400, 1100]]]);
    } });
    def('aldeia_yara', { idx: 107, name: 'Aldeia de Yara', lvl: 'aldeia da selva', w: 1800, h: 1300, color: '#3a7038', gx: -1, gy: 4, build(b) {
        ports(b, ['e'], PT, 100);
        b.road([[1650, 650], [500, 650]], 110, { kind: 'dirt' }); b.paint('dirt', 640, 480, 520, 340, true);
        b.lake(300, 1000, 220, 150, { irr: 0.2 }); b.fish(240, 980); b.fish(380, 1040); b.decors('lily', 5, [80, 850, 520, 1150], { onWater: true });
        // ocas (casas compridas) em volta da praça com a fogueira sagrada
        b.house('longhouse', 600, 260); b.house('longhouse', 980, 260); b.house('longhouse', 600, 860); b.house('longhouse', 980, 860); b.house('cabin', 1380, 300); b.house('cabin', 1380, 860); b.house('market', 1220, 520, { onPath: true });
        b.decor('campfire', 880, 630, { onPath: true, force: true }); b.fire(820, 700, { onPath: true }); b.decor('statue', 700, 520, { onPath: true }); b.decor('statue', 1080, 520, { onPath: true });
        b.bank(720, 740, { force: true }); b.cauldron(1100, 720); b.furnace(1500, 520); b.anvil(1560, 560); for (let i = 0; i < 4; i++) b.plot(240 + i * 66, 300, { force: true });
        npc(b, 'npc_jacira', 900, 560); npc(b, 'npc_ubirata', 1520, 690); npc(b, 'npc_moema', 1150, 780); npc(b, 'npc_iara', 440, 940); npc(b, 'npc_tiberio', 1260, 640);
        b.treeBorder({ v: VOAK(b) }); b.forest(30, ALL, { v: VMIX(b) }); b.decors('palm', 14, ALL); flora(b, 24, 10, 6, ALL); lampRow(b, 1200, 1560, 590, 180);
    } });
    def('encosta_fumegante', { idx: 108, name: 'Encosta Fumegante', lvl: '30-38', w: 2000, h: 1400, color: '#4f4a36', gx: 1, gy: 4, build(b) {
        ports(b, ['w', 'n']);
        // a oeste ainda há selva; para o norte e o leste o chão escurece em cinza e aparecem poças de lava
        b.paint('#3c4a2c', 60, 60, 700, 1280); b.paint('#3a302c', 1200, 60, 740, 1280); b.paint('#2f2523', 1500, 300, 400, 700);
        hub(b, ['w', 'n'], 1000, 700, 90, { kind: ASH, amp: 20 });
        b.house('tent', 1100, 860); b.decor('cart', 1240, 900); b.decor('crates', 1000, 920); npc(b, 'npc_tania', 1180, 1010); b.fire(1300, 1020);
        [[1500, 380], [1700, 600], [1560, 860], [1760, 1060], [1320, 300]].forEach((p) => { b.decor('lava', p[0], p[1], { force: true }); b.decor('lava', p[0] + 70, p[1] + 40, { force: true }); });
        b.rock('rock_coal', 1300, 1150); b.rock('rock_coal', 1380, 1180); b.rock('rock_coal', 1440, 1120); b.rock('rock_iron', 860, 1150); b.rock('rock_iron', 1260, 480); b.rock('rock_mithril', 1820, 220, { force: false });
        b.forest(22, [60, 60, 760, 1340], { v: VMIX(b) }); b.decors('palm', 8, [60, 60, 760, 1340]); b.decors('bush', 10, [60, 60, 760, 1340]); b.decors('deadtree', 14, [760, 60, 1940, 1340]); b.decors('boulder', 18, [760, 60, 1940, 1340], { tone: 'ash' }); b.decors('bones', 6, ALL);
        ring(b, 'boulder', 50, 38, { sides: 'trb', tone: 'ash' }); ring(b, 'boulder', 50, 38, { sides: 'l', tone: 'moss' });
        b.item('Coins', 1700, 240, 200); b.item('Greater Health Potion', 400, 1200, 1);
        many(b, [['salamandra_brasa', 6, [760, 60, 1940, 1340]], ['golem_basalto', 4, [1000, 60, 1940, 1340]], ['ash_bat', 3, [1000, 60, 1940, 1340]], ['onca_pintada', 2, [60, 60, 760, 1340]], ['aranha_tigre', 2, [60, 60, 760, 1340]]]);
    } });
    def('templo_serpente', { idx: 109, name: 'Templo da Serpente', lvl: '32-50', w: 1600, h: 1200, color: '#14201a', gx: -1, gy: 5, build(b) {
        const xs = [0, 560, 1040, 1600], ys = [0, 400, 800, 1200], J = '#3d6a4a';
        b.wallBorder(); floors(b, xs, ys, [J, 'stone', J, 'stone', J, 'stone', J, 'stone', J]);
        gridWalls(b, xs, ys, [[1, 1, 'd'], [0, 2, 'r'], [1, 2, 'r'], [0, 1, 'r'], [1, 1, 'r'], [1, 0, 'd'], [0, 0, 'd'], [2, 0, 'd']]);
        b.port('s', 800, 1070, 'up'); const R = (i, j, m) => roomRect(xs, ys, i, j, m || 80);
        b.paint('water', 680, 520, 240, 160); b.decors('lily', 3, [680, 520, 920, 680], { onWater: true });   // espelho d'água no salão central
        [R(0, 2), R(2, 2), R(0, 1), R(2, 1), R(0, 0), R(2, 0)].forEach((r) => { b.decors('pillar', 2, r, { tone: 'moss' }); b.decors('statue', 1, r); b.decors('bones', 2, r); });
        b.decors('sarcophagus', 3, R(0, 1)); b.decors('sarcophagus', 3, R(2, 1)); b.decors('crystal', 2, R(1, 1)); b.decors('mushrooms', 4, R(0, 2)); b.decors('bush', 3, R(2, 2));
        b.item('Gold Ore', 200, 200, 3); b.item('Coins', 1380, 260, 300); b.item('Greater Health Potion', 1340, 160, 2); b.decor('banner', 640, 70, { force: true }); b.decor('banner', 920, 70, { force: true }); b.item('Coins', 760, 300, 500);
        b.mobs('mumia_jade', 3, R(0, 2)); b.mobs('serpente_esmeralda', 3, R(2, 2)); b.mobs('sacerdote_serpente', 3, R(1, 1)); b.mobs('guardiao_jade', 2, R(0, 1)); b.mobs('mumia_jade', 2, R(2, 1)); b.mobs('sacerdote_serpente', 2, R(2, 1));
        b.mobs('guardiao_jade', 2, R(0, 0)); b.mobs('sacerdote_serpente', 2, R(2, 0)); b.mobs('cultista_eclipse', 2, R(2, 0)); b.mobs('ixara', 1, [690, 120, 880, 250]); b.mobs('serpente_esmeralda', 2, [620, 120, 960, 330]);
    } });

    /* ============================ C. AREIAS RUBRAS ============================ */
    const sandRoad = (b, pts, w, o) => b.road(pts, w, Object.assign({ kind: SAND }, o || {}));
    def('dunas_vermelhas', { idx: 110, name: 'Dunas Vermelhas', lvl: '20-28', w: 2000, h: 1400, color: '#d6b07a', gx: 5, gy: 2, build(b) {
        ports(b, ['n', 's']); ring(b, 'boulder', 52, 40, { sides: 'tblr', tone: 'sand' });
        // a areia do Deserto de Sahr vai ficando avermelhada rumo ao cânion
        [[200, 160, 500, 220], [1200, 200, 560, 240]].forEach((p) => b.paint(SANDD, p[0], p[1], p[2], p[3])); [[300, 900, 600, 260], [1100, 880, 640, 300], [700, 600, 500, 200]].forEach((p) => b.paint(REDD, p[0], p[1], p[2], p[3]));
        sandRoad(b, [[1000, 220], [1000, 600], [700, 600], [700, 900], [1000, 900], [1000, 1180]], 90);
        b.house('tent', 1240, 560); b.decor('campfire', 1360, 680); npc(b, 'npc_omar', 1300, 720); b.decor('cart', 1140, 700); b.decor('barrel', 1460, 640);
        b.decor('pillar', 400, 400, { tone: 'sand' }); b.decor('pillar', 470, 420, { tone: 'sand' }); b.decor('sarcophagus', 430, 500);
        b.decors('cactus', 20, ALL); b.decors('palm', 4, ALL); b.decors('boulder', 14, ALL, { tone: 'sand' }); b.decors('deadtree', 8, ALL); b.decors('bones', 14, ALL);
        b.item('Coins', 1700, 300, 140); b.item('Health Potion', 300, 1200, 2);
        many(b, [['bandido_deserto', 7], ['escorpiao_rubro', 7], ['abutre', 5], ['dune_snake', 3], ['sand_skeleton', 2]]);
    } });
    def('canion_escarlate', { idx: 111, name: 'Cânion Escarlate', lvl: '26-34', w: 2000, h: 1400, color: '#b8704a', gx: 5, gy: 3, build(b) {
        ports(b, ['n', 'e']); b.port('c', 420, 1100, 'up', { safe: 140 });
        // paredes do cânion (fileiras de rochedos) formam um corredor em zigue-zague
        ring(b, 'boulder', 50, 38, { sides: 'tblr', tone: 'sand' });
        b.road([[1000, 220], [1000, 500], [400, 500], [400, 1100]], 100, { kind: RED }); b.road([[1000, 500], [1000, 700], [1810, 700]], 100, { kind: RED });
        [[600, 600, 1.0], [1300, 300, 1.0], [1300, 900, 1.0], [700, 1000, 1.0]].forEach((c) => { for (let i = 0; i < 6; i++) b.decor('boulder', c[0] + i * 54, c[1] + (i % 2) * 14, { tone: 'sand' }); });
        b.house('tent', 1480, 420); b.decor('campfire', 1600, 520); b.decor('crates', 1460, 560); npc(b, 'npc_fausto', 1560, 600);
        b.decor('pillar', 1700, 300, { tone: 'sand' }); b.decor('statue', 1780, 340); b.decor('ruinarch', 1620, 980, { force: false });
        b.decors('cactus', 12, ALL); b.decors('boulder', 22, ALL, { tone: 'sand' }); b.decors('deadtree', 8, ALL); b.decors('bones', 10, ALL);
        b.rock('rock_iron', 300, 300); b.rock('rock_iron', 360, 260); b.rock('rock_copper', 1700, 1180); b.rock('rock_tin', 1760, 1200); b.rock('rock_coal', 1100, 1200);
        b.item('Coins', 1800, 1200, 180); b.item('Iron Bar', 200, 800, 2);
        many(b, [['lagarto_pedra', 6], ['harpia_canion', 6], ['golem_rubro', 4], ['escorpiao_rubro', 4], ['cultista_eclipse', 3, [500, 400, 1400, 1100]]]);
    } });
    def('savana_dourada', { idx: 112, name: 'Savana Dourada', lvl: '28-36', w: 2000, h: 1400, color: '#bfa95a', gx: 6, gy: 3, build(b) {
        ports(b, ['w', 's']);
        // o arenito do cânion vira capim alto e dourado, com acácias e um bebedouro
        b.paint(GOLDD, 60, 560, 400, 300); [[700, 160, 520, 220], [1300, 900, 560, 260], [300, 1000, 400, 220]].forEach((p) => b.paint(GOLDD, p[0], p[1], p[2], p[3]));
        hub(b, ['w', 's'], 1000, 700, 90, { amp: 30 });
        b.lake(1440, 420, 230, 130, { irr: 0.2 }); b.fish(1380, 400); b.fish(1520, 440); b.decors('reeds', 8, [1180, 260, 1700, 580], { onWater: true });
        b.house('tent', 640, 860); b.decor('campfire', 760, 960); npc(b, 'npc_ayo', 700, 1000);
        ring(b, 'boulder', 52, 40, { sides: 'tbr', tone: 'sand' }); ring(b, 'boulder', 52, 40, { sides: 'l', tone: 'sand', from: 820 });
        b.decors('deadtree', 18, ALL); b.forest(16, ALL, { v: VOAK(b) }); b.decors('bush', 20, ALL); b.decors('boulder', 10, ALL, { tone: 'sand' }); b.decors('haystack', 6, ALL); b.decors('bones', 8, ALL); b.decors('flowers', 10, ALL);
        b.item('Coins', 1800, 1200, 180);
        many(b, [['hiena', 7], ['javali_savana', 6], ['leao_dourado', 3, [1100, 100, 1900, 1300]], ['abutre', 4], ['deer_base', 4], ['rabbit_base', 3]]);
    } });
    def('sol_poente', { idx: 113, name: 'Sol-Poente', lvl: 'cidade da savana', w: 1800, h: 1300, color: '#c4ab66', gx: 6, gy: 4, build(b) {
        const H2 = HB(b); b.wallBorder({ tone: 'sand' });
        ports(b, ['n'], PT, 100);
        b.road([[900, 200], [900, 1100]], 110, { kind: SAND }); b.road([[260, 650], [1560, 650]], 110, { kind: SAND }); b.paint('stone', 720, 520, 360, 260, true);
        H2('tavern', 1150, 540); H2('stone_house', 1400, 540); H2('market', 560, 540, { onPath: true }); H2('cottage', 260, 540); H2('smithy', 1150, 1000); H2('manor', 260, 1060); H2('watchtower', 1560, 1080); H2('market', 640, 1000, { onPath: true });
        b.house('tent', 1400, 820); b.house('tent', 480, 820);
        b.bank(770, 560, { force: true }); b.decor('fountain', 870, 620, { onPath: true, force: true }); b.decor('well', 1300, 780); b.furnace(1350, 900); b.anvil(1420, 940); b.cauldron(560, 760);
        b.fenceRect(1440, 160, 300, 240, { side: 'b', at: 1590, len: 100 }); b.mobs('cow_base', 2, [1470, 190, 1710, 370], { margin: 30 }); b.decor('haystack', 1300, 260);
        npc(b, 'npc_nadira', 980, 700); npc(b, 'npc_kofi', 1480, 440); npc(b, 'npc_baruk', 1260, 880); npc(b, 'npc_zuri', 620, 720); npc(b, 'npc_amani', 1500, 980); npc(b, 'npc_salma', 1240, 600);
        b.npc('guard_npc', 820, 270, 'Guarda do Portão Norte');
        lampRow(b, 300, 1500, 720, 240); b.decors('palm', 10, [140, 120, 1680, 1200]); b.decors('deadtree', 4, [140, 120, 1680, 1200]); b.decors('flowers', 12, [140, 120, 1680, 1200]); b.decors('barrel', 5, [140, 120, 1680, 1200]); b.decors('crates', 4, [140, 120, 1680, 1200]);
    } });
    def('ninho_escorpioes', { idx: 114, name: 'Ninho dos Escorpiões', lvl: '32-48', w: 1600, h: 1200, color: '#2a140c', gx: 5, gy: 4, build(b) {
        const xs = [0, 560, 1040, 1600], ys = [0, 400, 800, 1200];
        b.wallBorder(); floors(b, xs, ys, [REDD, 'dirt', REDD, 'dirt', REDD, 'dirt', REDD, 'dirt', REDD]);
        gridWalls(b, xs, ys, [[1, 1, 'd'], [0, 2, 'r'], [1, 2, 'r'], [0, 1, 'r'], [1, 1, 'r'], [1, 0, 'd'], [0, 0, 'd'], [2, 0, 'd']]);
        b.port('s', 800, 1070, 'up'); const R = (i, j, m) => roomRect(xs, ys, i, j, m || 80);
        [R(0, 2), R(2, 2), R(0, 1), R(1, 1), R(2, 1), R(0, 0), R(2, 0)].forEach((r) => { b.decors('bones', 4, r); b.decors('boulder', 2, r, { tone: 'sand' }); });
        b.rock('rock_iron', 140, 900); b.rock('rock_coal', 1440, 900); b.rock('rock_mithril', 1460, 140, { force: false });
        b.item('Gold Ore', 200, 200, 3); b.item('Coins', 1380, 260, 300); b.item('Greater Health Potion', 300, 600, 1); b.item('Coins', 760, 300, 500);
        b.mobs('escorpiao_operario', 4, R(0, 2)); b.mobs('escorpiao_operario', 4, R(2, 2)); b.mobs('escorpiao_gigante', 2, R(1, 1)); b.mobs('escorpiao_operario', 3, R(0, 1)); b.mobs('escorpiao_gigante', 2, R(2, 1));
        b.mobs('escorpiao_gigante', 2, R(0, 0)); b.mobs('escorpiao_operario', 3, R(2, 0)); b.mobs('zahrak', 1, [690, 120, 880, 250]); b.mobs('escorpiao_operario', 2, [620, 120, 960, 330]);
    } });

    /* ============================ D. NORTE SILENCIOSO ============================ */
    def('rota_caravana', { idx: 115, name: 'Rota da Caravana', lvl: '18-24', w: 700, h: 1600, color: '#b8a878', gx: 6, gy: 0, build(b) {
        ports(b, ['n', 's'], { n: [350, 220, 'down'], s: [350, 1380, 'up'] });
        // vindo do oásis: areia embaixo, capim ralo no meio, chão frio e pedregoso em cima
        b.paint(SAND, 60, 1000, 580, 540); b.paint(STEPPE, 60, 60, 580, 600);
        b.road([[350, 1380], [350, 220]], 100, { kind: PASS, amp: 50 });
        b.house('tent', 120, 760); b.decor('cart', 460, 820); b.decor('crates', 520, 880); b.decor('campfire', 250, 880); npc(b, 'npc_leila', 230, 950); b.decor('sign', 430, 1300, { onPath: true }); b.decor('sign', 250, 330, { onPath: true });
        ring(b, 'boulder', 50, 38, { sides: 'lr', tone: 'sand' });
        b.decors('cactus', 8, [60, 1000, 640, 1540]); b.decors('palm', 3, [60, 1000, 640, 1540]); b.decors('bush', 10, [60, 60, 640, 1000]); b.forest(8, [60, 60, 640, 660], { v: VPINE(b) }); b.decors('boulder', 10, [60, 60, 640, 1540], { tone: 'grey' }); b.decors('bones', 5, [60, 60, 640, 1540]);
        b.item('Coins', 560, 500, 80);
        many(b, [['chacal', 5, [60, 400, 640, 1500]], ['saqueador_estepe', 3, [60, 200, 640, 900]], ['dune_snake', 2, [60, 1000, 640, 1500]], ['rabbit_base', 3, [60, 60, 640, 1500]]]);
    } });
    def('estepe_ventosa', { idx: 116, name: 'Estepe Ventosa', lvl: '26-32', w: 2000, h: 1400, color: '#8f9468', gx: 6, gy: -1, build(b) {
        ports(b, ['n', 's']);
        // capim frio: neve aparece ao norte, terra seca ao sul
        b.paint(SNOWD, 60, 60, 1880, 260); b.paint('#a89a70', 60, 1100, 1880, 240);
        b.road([[1000, 1180], [1000, 700], [1300, 700], [1300, 400], [1000, 400], [1000, 220]], 100, { kind: PASS });
        b.house('tent', 600, 600); b.house('tent', 760, 540); b.decor('campfire', 720, 700); npc(b, 'npc_temur', 820, 760); b.fenceRect(420, 820, 380, 240, { side: 't', at: 610, len: 100 }); b.mobs('sheep_base', 4, [450, 860, 770, 1030], { margin: 30 });
        b.lake(1560, 1000, 200, 110, { irr: 0.2 }); b.fish(1500, 990); b.fish(1620, 1010);
        ring(b, 'boulder', 50, 38, { sides: 'lr', tone: 'grey' }); b.forest(24, ALL, { v: VPINE(b) }); b.decors('boulder', 16, ALL, { tone: 'grey' }); b.decors('bush', 14, ALL); b.decors('haystack', 4, ALL); b.decors('bones', 6, ALL); b.decors('flowers', 8, [60, 400, 1940, 1340]);
        b.item('Coins', 1800, 200, 150);
        many(b, [['lobo_estepe', 6], ['javali_lanudo', 5], ['aguia_estepe', 4], ['saqueador_estepe', 4], ['cultista_eclipse', 2, [1100, 300, 1800, 900]], ['deer_base', 3]]);
    } });
    def('tundra_uivos', { idx: 117, name: 'Tundra dos Uivos', lvl: '34-42', w: 2000, h: 1400, color: SNOW, gx: 6, gy: -2, build(b) {
        ports(b, ['s', 'w']);
        b.paint('#cfd8d0', 60, 1100, 1880, 240); [[300, 200, 520, 220], [1200, 220, 560, 240], [800, 700, 520, 220]].forEach((p) => b.paint(SNOWD, p[0], p[1], p[2], p[3]));
        hub(b, ['s', 'w'], 1000, 700, 100, { kind: PASS, amp: 30 });
        b.house('cabin', 1300, 820); b.decor('campfire', 1260, 960); b.decor('netrack', 1440, 900); b.fire(1360, 1000);
        b.lake(500, 1000, 180, 100, { irr: 0.15 }); b.fish(450, 990); b.fish(560, 1010);
        ring(b, 'boulder', 50, 38, { sides: 'tre', tone: 'snow' }); b.forest(26, ALL, { v: VPINE(b) }); b.decors('icespire', 12, ALL); b.decors('boulder', 14, ALL, { tone: 'snow' }); b.decors('bones', 8, ALL); b.decors('stump', 6, ALL);
        b.item('Coins', 1800, 200, 200); b.item('Greater Health Potion', 200, 300, 1);
        many(b, [['lobo_uivante', 8], ['yeti', 3, [1000, 100, 1900, 700]], ['frost_wolf', 3], ['ice_bat', 4], ['frost_ghost', 2]]);
    } });
    def('invernia', { idx: 118, name: 'Invernia', lvl: 'cidade do norte', w: 1800, h: 1300, color: '#dfe7ee', gx: 5, gy: -2, build(b) {
        const H2 = HB(b); b.wallBorder();
        ports(b, ['e', 'w', 'n'], PT, 100);
        b.road([[150, 650], [1650, 650]], 120, { kind: PASS }); b.road([[900, 200], [900, 650]], 110, { kind: PASS }); b.paint(STONE, 700, 540, 400, 240, true);
        H2('longhouse', 220, 540); H2('longhouse', 1200, 540); H2('stone_house', 520, 540); H2('tavern', 1440, 540, { force: false }); H2('smithy', 1180, 1000); H2('longhouse', 240, 1000); H2('church', 600, 1060); H2('cabin', 1480, 1000); H2('market', 940, 1000, { onPath: true });
        b.bank(770, 560, { force: true }); b.decor('fountain', 870, 620, { onPath: true, force: true }); b.decor('statue', 1040, 560, { onPath: true }); b.furnace(1400, 860); b.anvil(1460, 900); b.cauldron(500, 800); b.enchant(700, 860);
        b.lake(1520, 280, 160, 90, { irr: 0.1 }); b.fish(1470, 270); b.fish(1580, 290);
        npc(b, 'npc_bjorna', 960, 520); npc(b, 'npc_eirik', 820, 760); npc(b, 'npc_sigrid', 1300, 880); npc(b, 'npc_torvald', 1400, 380); npc(b, 'npc_hella', 680, 980); npc(b, 'npc_ulf', 1060, 860); npc(b, 'npc_freya', 1560, 600);
        b.npc('guard_npc', 200, 590, 'Guarda do Portão Oeste'); b.npc('guard_npc', 1580, 700, 'Guarda do Portão Leste'); b.npc('guard_npc', 840, 270, 'Guarda do Portão Norte');
        lampRow(b, 260, 1560, 720, 220); b.forest(14, [130, 120, 1690, 1200], { v: VPINE(b) }); b.decors('boulder', 6, [130, 120, 1690, 1200], { tone: 'snow' }); b.decors('barrel', 4, [130, 120, 1690, 1200]); b.decors('crates', 4, [130, 120, 1690, 1200]);
    } });
    def('geleira_azul', { idx: 119, name: 'Geleira Azul', lvl: '40-50', w: 2000, h: 1400, color: '#d6e6f2', gx: 4, gy: -2, build(b) {
        ports(b, ['e', 'w']);
        b.paint(ICE, 400, 300, 1200, 260); b.paint(ICE, 300, 860, 1400, 260); b.paint('#9ec7e0', 800, 560, 400, 300);
        b.road([[190, 700], [1810, 700]], 100, { kind: PASS, amp: 50 });
        b.house('tent', 1000, 420); b.decor('campfire', 1120, 520); b.decor('crates', 900, 520);
        ring(b, 'boulder', 50, 38, { sides: 'tb', tone: 'snow' }); b.decors('icespire', 26, ALL); b.forest(12, ALL, { v: VPINE(b) }); b.decors('boulder', 12, ALL, { tone: 'snow' }); b.decors('crystal', 6, ALL); b.decors('bones', 6, ALL);
        b.rock('rock_mithril', 1700, 240, { force: false }); b.rock('rock_coal', 300, 1180); b.rock('rock_coal', 360, 1200);
        b.item('Coins', 1800, 1200, 260); b.item('Greater Health Potion', 600, 200, 2);
        many(b, [['elemental_gelo', 6], ['gigante_gelo_menor', 3, [500, 100, 1600, 1300]], ['frost_ghost', 4], ['ice_golem', 2, [500, 100, 1600, 1300]], ['lobo_uivante', 3]]);
    } });
    def('lago_congelado', { idx: 120, name: 'Lago Congelado', lvl: '38-46', w: 2000, h: 1400, color: '#dde8f1', gx: 5, gy: -3, build(b) {
        ports(b, ['s', 'n']);
        b.paint(ICE, 360, 300, 1280, 760); b.lake(1000, 680, 300, 170, { irr: 0.1 });   // lago gelado com um buraco aberto no meio
        b.road([[1000, 1180], [1000, 1000], [1700, 1000], [1700, 300], [1000, 300], [1000, 220]], 100, { kind: PASS });
        b.house('cabin', 1500, 1060); b.decor('netrack', 1440, 900, { onPath: true }); npc(b, 'npc_ake', 1340, 940); b.fire(1250, 940, { onPath: true });
        b.fish(800, 620); b.fish(950, 760); b.fish(1150, 620); b.fish(1220, 720);
        ring(b, 'boulder', 50, 38, { sides: 'lr', tone: 'snow' }); b.forest(30, ALL, { v: VPINE(b) }); b.decors('icespire', 14, ALL); b.decors('boulder', 10, ALL, { tone: 'snow' }); b.decors('stump', 6, ALL);
        b.item('Coins', 200, 200, 200); b.item('Mana Potion', 1800, 1200, 2);
        many(b, [['gosma_gelada', 6], ['espirito_lago', 6], ['ice_bat', 4], ['frost_wolf', 3]]);
    } });
    def('picos_cristal', { idx: 121, name: 'Picos de Cristal', lvl: '48-60', w: 2000, h: 1400, color: '#cfe0ee', gx: 5, gy: -4, build(b) {
        ports(b, ['s']); b.port('c', 1000, 360, 'down', { safe: 160 });
        b.road([[1000, 1180], [1000, 900], [500, 900], [500, 600], [1000, 600], [1000, 360]], 100, { kind: PASS });
        [[200, 160, 600, 240], [1200, 160, 600, 280], [1200, 860, 600, 300]].forEach((p) => b.paint(SNOWD, p[0], p[1], p[2], p[3])); b.paint('#a8d4ef', 1200, 400, 500, 300);
        npc(b, 'npc_nils', 1100, 1000); b.house('tent', 1180, 1060); b.decor('campfire', 1300, 1120);
        ring(b, 'boulder', 50, 38, { sides: 'tblr', tone: 'snow' }); b.decors('icespire', 24, ALL); b.decors('crystal', 16, ALL); b.decors('boulder', 18, ALL, { tone: 'snow' }); b.forest(8, ALL, { v: VPINE(b) });
        b.rock('rock_mithril', 300, 1100, { force: false }); b.rock('rock_mithril', 1700, 300, { force: false }); b.rock('rock_coal', 360, 1160);
        b.item('Coins', 1800, 1200, 300); b.item('Greater Health Potion', 200, 300, 2);
        many(b, [['harpia_gelida', 6], ['golem_cristal', 4], ['serpe_gelo', 4, [400, 100, 1800, 1000]], ['elemental_gelo', 3]]);
    } });
    def('caverna_gelida', { idx: 122, name: 'Caverna da Rainha Gélida', lvl: '55-72', w: 1600, h: 1200, color: '#121a24', gx: 5, gy: -5, build(b) {
        const xs = [0, 560, 1040, 1600], ys = [0, 400, 800, 1200];
        b.wallBorder(); floors(b, xs, ys, [ICE, 'stone', ICE, 'stone', ICE, 'stone', ICE, 'stone', ICE]);
        gridWalls(b, xs, ys, [[1, 1, 'd'], [0, 2, 'r'], [1, 2, 'r'], [0, 1, 'r'], [1, 1, 'r'], [1, 0, 'd'], [0, 0, 'd'], [2, 0, 'd']]);
        b.port('s', 800, 1070, 'up'); const R = (i, j, m) => roomRect(xs, ys, i, j, m || 80);
        [R(0, 2), R(2, 2), R(0, 1), R(1, 1), R(2, 1), R(0, 0), R(2, 0), R(1, 0, 120)].forEach((r) => { b.decors('icespire', 3, r); b.decors('crystal', 2, r); });
        b.rock('rock_mithril', 140, 900, { force: false }); b.rock('rock_mithril', 1440, 160, { force: false });
        b.item('Mithril Bar', 200, 200, 1); b.item('Coins', 1380, 260, 400); b.item('Greater Health Potion', 300, 600, 2); b.item('Coins', 760, 300, 700);
        b.mobs('guardiao_cristalino', 3, R(0, 2)); b.mobs('golem_cristal', 2, R(2, 2)); b.mobs('serpe_ancestral', 2, R(1, 1)); b.mobs('guardiao_cristalino', 3, R(0, 1)); b.mobs('elemental_gelo', 3, R(2, 1));
        b.mobs('serpe_ancestral', 2, R(0, 0)); b.mobs('guardiao_cristalino', 3, R(2, 0)); b.mobs('halvora', 1, [690, 120, 880, 250]); b.mobs('golem_cristal', 2, [620, 120, 960, 330]);
    } });

    /* ============================ E. NOITE DE CORVÁLIA ============================ */
    def('charneca_corvos', { idx: 123, name: 'Charneca dos Corvos', lvl: '26-34', w: 2000, h: 1400, color: '#555a46', gx: 3, gy: 4, build(b) {
        ports(b, ['n', 's']);
        [[200, 200, 600, 260], [1200, 300, 600, 280], [300, 900, 600, 300], [1200, 950, 560, 260]].forEach((p) => b.paint(MOOR, p[0], p[1], p[2], p[3]));
        b.road([[1000, 220], [1000, 1180]], 90, { kind: STONE, amp: 40 });
        b.house('cottage', 1300, 560); b.decor('well', 1500, 700); npc(b, 'npc_ofelia', 1380, 760); b.fenceRect(1260, 820, 360, 220, { side: 't', at: 1440, len: 100 });
        b.fenceRect(300, 520, 440, 300, { side: 'r', at: 670, len: 100 }); for (let i = 0; i < 6; i++) b.plot(330 + (i % 3) * 120, 560 + Math.floor(i / 3) * 120, { force: true });
        b.treeBorder({ v: VPINE(b) }); b.decors('deadtree', 26, ALL); b.forest(16, ALL, { v: VPINE(b) }); b.decors('gravestone', 10, ALL); b.decors('bones', 10, ALL); b.decors('boulder', 10, ALL, { tone: 'moss' }); b.decors('mushrooms', 10, ALL); b.decors('bush', 10, ALL);
        b.item('Coins', 1800, 1200, 160);
        many(b, [['corvo_carniceiro', 8], ['lobo_sarnento', 5], ['espantalho', 5, [300, 500, 800, 900]], ['zombie', 3], ['cultista_eclipse', 3, [1100, 200, 1900, 600]]]);
    } });
    def('corvalia', { idx: 124, name: 'Corvália', lvl: 'cidade sombria', w: 1800, h: 1300, color: '#4f5748', gx: 3, gy: 5, build(b) {
        const H2 = HB(b); b.wallBorder({ tone: 'dark' });
        ports(b, ['n', 'e'], PT, 100);
        b.road([[900, 200], [900, 650], [1650, 650]], 110, { kind: STONE }); b.road([[260, 650], [900, 650]], 110, { kind: STONE }); b.road([[900, 650], [900, 1100]], 100, { kind: STONE }); b.paint(STONE, 720, 540, 360, 240, true);
        H2('church', 260, 560); H2('townhouse', 520, 540); H2('manor', 1130, 540); H2('tavern', 1400, 1060); H2('stone_house', 1100, 1060); H2('cottage', 260, 1060); H2('townhouse', 540, 1060); H2('market', 1460, 560, { onPath: true });
        b.bank(770, 560, { force: true }); b.decor('statue', 870, 600, { onPath: true, force: true }); b.cauldron(700, 860); b.enchant(1060, 860); b.furnace(1520, 760); b.anvil(1580, 800); b.decor('well', 1300, 780);
        b.fenceRect(200, 140, 480, 240, { side: 'b', at: 440, len: 110 }); b.decors('gravestone', 10, [230, 170, 650, 340]);
        npc(b, 'npc_edmundo', 980, 720); npc(b, 'npc_livia', 1580, 590); npc(b, 'npc_bartolomeu', 400, 620); npc(b, 'npc_morgana', 760, 900); npc(b, 'npc_silas', 460, 400); npc(b, 'npc_ambrosio', 1360, 840); npc(b, 'npc_celeste', 1400, 640);
        b.npc('guard_npc', 840, 270, 'Vigia do Portão Norte');
        lampRow(b, 300, 1560, 720, 200); b.decors('deadtree', 8, [130, 120, 1690, 1200]); b.forest(8, [130, 120, 1690, 1200], { v: VPINE(b) }); b.decors('barrel', 4, [130, 120, 1690, 1200]); b.decors('mushrooms', 6, [130, 120, 1690, 1200]);
    } });
    def('bosque_morto', { idx: 125, name: 'Bosque Morto', lvl: '34-44', w: 2000, h: 1400, color: '#3a4032', gx: 4, gy: 5, build(b) {
        ports(b, ['w']); b.port('t', 1640, 700, 'left', { safe: 160 });
        b.road([[190, 700], [1640, 700]], 90, { kind: '#4a3e34', amp: 50 });
        [[300, 200, 500, 300], [1100, 220, 600, 260], [400, 950, 600, 300], [1200, 1000, 500, 260]].forEach((p) => b.paint('#2e3428', p[0], p[1], p[2], p[3]));
        b.lake(700, 1000, 200, 110, { irr: 0.25 }); b.fish(650, 990); b.decors('reeds', 6, [460, 860, 940, 1140], { onWater: true });
        b.house('cabin', 900, 420); b.decor('campfire', 1000, 560);
        b.treeBorder({ v: VPINE(b) }); b.decors('deadtree', 40, ALL); b.forest(34, ALL, { v: VPINE(b) }); b.decors('mushrooms', 20, ALL); b.decors('bones', 12, ALL); b.decors('gravestone', 6, ALL); b.decors('stump', 8, ALL);
        b.item('Coins', 200, 1200, 200); b.item('Greater Health Potion', 1800, 200, 1);
        many(b, [['aranha_nevoa', 6], ['arvore_sombria', 4], ['lobisomem', 3, [800, 100, 1900, 1300]], ['lobo_sarnento', 4], ['grave_ghost', 3]]);
    } });
    def('solar_carmesim', { idx: 126, name: 'Solar Carmesim', lvl: '46-70', w: 1600, h: 1400, color: '#1a0e12', gx: 4, gy: 6, build(b) {
        const xs = [0, 560, 1040, 1600], ys = [0, 470, 940, 1400], CAR = '#5a1a24';
        b.wallBorder(); floors(b, xs, ys, [CAR, 'stone', CAR, 'stone', CAR, 'stone', CAR, 'stone', CAR]);
        gridWalls(b, xs, ys, [[1, 1, 'd'], [0, 2, 'r'], [1, 2, 'r'], [0, 1, 'r'], [1, 1, 'r'], [1, 0, 'd'], [0, 0, 'd'], [2, 0, 'd']]);
        b.port('s', 800, 1270, 'up'); const R = (i, j, m) => roomRect(xs, ys, i, j, m || 80);
        [R(0, 2), R(2, 2), R(0, 1), R(2, 1), R(0, 0), R(2, 0)].forEach((r) => { b.decors('statue', 1, r); b.decors('banner', 1, r); b.decors('barrel', 1, r); b.decors('crates', 1, r); });
        b.decors('sarcophagus', 3, R(0, 1)); b.decors('bones', 6, R(1, 1)); b.decors('crystal', 2, R(1, 1)); b.decors('gravestone', 4, R(2, 1));
        b.decor('banner', 640, 70, { force: true }); b.decor('banner', 920, 70, { force: true }); b.decor('crystal', 780, 120, { force: true });
        b.item('Coins', 200, 200, 500); b.item('Soul Gem', 1380, 260, 1); b.item('Greater Health Potion', 300, 700, 2); b.item('Coins', 760, 340, 900);
        b.mobs('morcego_vampiro', 4, R(0, 2)); b.mobs('servo_carmesim', 3, R(2, 2)); b.mobs('servo_carmesim', 3, R(1, 1)); b.mobs('feiticeira_sanguinea', 2, R(0, 1)); b.mobs('cavaleiro_carmesim', 2, R(2, 1)); b.mobs('morcego_vampiro', 2, R(2, 1));
        b.mobs('cavaleiro_carmesim', 2, R(0, 0)); b.mobs('feiticeira_sanguinea', 2, R(2, 0)); b.mobs('vesperina', 1, [690, 140, 880, 280]); b.mobs('cavaleiro_carmesim', 2, [620, 130, 960, 380]);
    } });

    /* ============================ F. BRUMAS DO NOROESTE ============================ */
    def('clareira_fadas', { idx: 127, name: 'Clareira das Fadas', lvl: '18-26', w: 2000, h: 1400, color: '#3f7f4c', gx: -3, gy: -1, build(b) {
        ports(b, ['s', 'n']);
        b.road([[1000, 1180], [1000, 220]], 90, { amp: 60 });
        b.paint('#4f9a5a', 700, 500, 600, 360); b.decor('fountain', 950, 640, { force: true });   // anel de cogumelos e flores em volta da fonte
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.decor(i % 2 ? 'mushrooms' : 'flowers', 1000 + Math.cos(a) * 240, 680 + Math.sin(a) * 140, { force: true }); }
        b.decor('crystal', 760, 560, { force: true }); b.decor('crystal', 1220, 560, { force: true }); b.house('cabin', 1360, 960); npc(b, 'npc_lis', 1300, 880); b.cauldron(1480, 1080);
        b.lake(400, 400, 200, 120, { irr: 0.2 }); b.fish(350, 390); b.fish(460, 420); b.decors('lily', 5, [200, 280, 600, 520], { onWater: true });
        b.treeBorder({ v: VBIRCH(b) }); b.forest(60, ALL, { v: VBIRCH(b) }); b.forest(20, ALL, { v: VPINE(b) }); flora(b, 40, 14, 20, ALL); b.decors('crystal', 8, ALL); b.decors('stump', 5, ALL);
        b.item('Mana Blossom', 1700, 300, 2); b.item('Healing Herb', 300, 1200, 2);
        many(b, [['fada_travessa', 7], ['lobo_bosque', 5], ['gosma_musgo', 5], ['forest_wisp', 2], ['deer_base', 4], ['rabbit_base', 4]]);
    } });
    def('colinas_enevoadas', { idx: 128, name: 'Colinas Enevoadas', lvl: '22-30', w: 2000, h: 1400, color: '#6d8a5e', gx: -3, gy: -2, build(b) {
        ports(b, ['s', 'n', 'e']);
        // a mata vai rareando e o chão sobe: pinheiros, pedras com musgo e pastos de ovelha
        [[200, 200, 560, 280], [1200, 200, 560, 260], [300, 900, 600, 300]].forEach((p) => b.paint('#7f9470', p[0], p[1], p[2], p[3]));
        hub(b, ['s', 'n', 'e'], 1000, 700, 90, { amp: 40 });
        b.house('cabin', 400, 560); b.fenceRect(260, 760, 420, 260, { side: 't', at: 470, len: 100 }); b.mobs('sheep_base', 4, [290, 800, 650, 990], { margin: 30 }); npc(b, 'npc_venancio', 560, 720);
        b.house('tent', 1400, 960); b.decor('campfire', 1500, 1060); b.decors('bones', 3, [1300, 900, 1700, 1200]);
        ring(b, 'boulder', 50, 38, { sides: 'tbl', tone: 'moss' }); b.forest(40, ALL, { v: VPINE(b) }); b.decors('boulder', 20, ALL, { tone: 'moss' }); b.decors('bush', 12, ALL); flora(b, 14, 6, 6, ALL); b.decors('stump', 6, ALL);
        b.rock('rock_iron', 1600, 300); b.rock('rock_iron', 1660, 340); b.rock('rock_copper', 200, 1200); b.rock('rock_tin', 260, 1240);
        b.item('Coins', 1800, 1250, 140);
        many(b, [['ogro_colinas', 4, [1100, 800, 1900, 1300]], ['bandido_colinas', 6], ['bode_montes', 5], ['lobo_bosque', 3], ['cultista_eclipse', 3, [1100, 150, 1800, 600]]]);
    } });
    def('vila_alta', { idx: 129, name: 'Vila Alta', lvl: 'vila das colinas', w: 1800, h: 1300, color: '#6f8a62', gx: -2, gy: -2, build(b) {
        const H2 = HB(b);
        ports(b, ['w'], PT, 100);
        b.road([[150, 650], [1500, 650]], 110, { kind: STONE }); b.road([[900, 650], [900, 300]], 100, { kind: STONE }); b.road([[900, 650], [900, 1050]], 100, { kind: STONE }); b.paint(STONE, 720, 540, 360, 240, true);
        H2('windmill', 1400, 540); H2('stone_house', 520, 540); H2('tavern', 1130, 540); H2('church', 640, 1100); H2('smithy', 1120, 1050); H2('cottage', 300, 1050); H2('wizard_tower', 1500, 1100); H2('market', 360, 540, { onPath: true });
        b.bank(770, 560, { force: true }); b.decor('well', 870, 620, { onPath: true, force: true }); b.furnace(1300, 900); b.anvil(1360, 940); b.cauldron(520, 800); b.enchant(1460, 820);
        b.fenceRect(1160, 120, 480, 260, { side: 'b', at: 1400, len: 100 }); b.mobs('sheep_base', 4, [1190, 160, 1610, 340], { margin: 30 }); b.decor('haystack', 1040, 200);
        for (let i = 0; i < 6; i++) b.plot(220 + (i % 3) * 66, 200 + Math.floor(i / 3) * 58, { force: true });
        npc(b, 'npc_otavio', 980, 720); npc(b, 'npc_rosalia', 1300, 420); npc(b, 'npc_brom', 1240, 880); npc(b, 'npc_selene', 1560, 920); npc(b, 'npc_tiburcio', 240, 600); npc(b, 'npc_iris', 460, 720);
        b.treeBorder({ v: VPINE(b) }); lampRow(b, 300, 1500, 720, 240); b.forest(14, ALL, { v: VPINE(b) }); b.decors('boulder', 8, ALL, { tone: 'moss' }); flora(b, 16, 8, 4, ALL); b.decors('barrel', 3, ALL); b.decors('crates', 3, ALL);
    } });
    def('planalto_ventos', { idx: 130, name: 'Planalto dos Ventos', lvl: '30-40', w: 2000, h: 1400, color: '#8b9180', gx: -3, gy: -3, build(b) {
        ports(b, ['s']); b.port('m', 1000, 380, 'down', { safe: 160 });
        b.road([[1000, 1180], [1000, 800], [600, 800], [600, 500], [1000, 500], [1000, 380]], 100, { kind: '#8a7f6a' });
        [[200, 160, 600, 260], [1200, 160, 600, 300], [300, 1000, 600, 260], [1200, 900, 600, 300]].forEach((p) => b.paint('#7e8576', p[0], p[1], p[2], p[3]));
        b.house('watchtower', 1180, 1000); b.decor('banner', 1120, 1080); npc(b, 'npc_rurik', 1100, 1120); b.fire(1300, 1200);
        ring(b, 'boulder', 50, 38, { sides: 'tblr', tone: 'grey' }); b.forest(14, ALL, { v: VPINE(b) }); b.decors('boulder', 26, ALL, { tone: 'grey' }); b.decors('pillar', 6, ALL, { tone: 'grey' }); b.decors('statue', 3, ALL); b.decors('bones', 8, ALL);
        b.rock('rock_iron', 300, 300); b.rock('rock_coal', 360, 340); b.rock('rock_coal', 1700, 1200); b.rock('rock_mithril', 1760, 300, { force: false });
        b.item('Coins', 1800, 1250, 200);
        many(b, [['harpia_ventos', 6], ['orc_alturas', 6], ['gargula', 4, [400, 200, 1600, 900]], ['troll_base', 2], ['bode_montes', 3]]);
    } });
    def('saloes_durmak', { idx: 131, name: 'Salões de Durmak', lvl: '38-58', w: 1600, h: 1200, color: '#1c1814', gx: -3, gy: -4, build(b) {
        const xs = [0, 560, 1040, 1600], ys = [0, 400, 800, 1200];
        b.wallBorder(); floors(b, xs, ys, ['stone', 'stone', 'stone', 'stone', 'dirt', 'stone', 'stone', 'stone', 'stone']);
        gridWalls(b, xs, ys, [[1, 1, 'd'], [0, 2, 'r'], [1, 2, 'r'], [0, 1, 'r'], [1, 1, 'r'], [1, 0, 'd'], [0, 0, 'd'], [2, 0, 'd']]);
        b.port('s', 800, 1070, 'up'); const R = (i, j, m) => roomRect(xs, ys, i, j, m || 80);
        b.furnace(200, 860); b.anvil(280, 900); b.furnace(1350, 860); b.anvil(1430, 900);   // forjas antigas ainda funcionam
        [R(0, 2), R(2, 2), R(0, 1), R(2, 1), R(0, 0), R(2, 0)].forEach((r) => { b.decors('statue', 1, r); b.decors('crates', 2, r); b.decors('barrel', 1, r); b.decors('bones', 2, r); });
        b.decors('cart', 2, R(1, 1)); b.decors('pillar', 4, R(1, 1), { tone: 'grey' });
        b.rock('rock_iron', 140, 520); b.rock('rock_coal', 220, 600); b.rock('rock_mithril', 1440, 520, { force: false }); b.rock('rock_coal', 1380, 600);
        b.item('Gold Bar', 200, 200, 2); b.item('Coins', 1380, 260, 400); b.item('Steel Bar', 1340, 160, 3); b.item('Coins', 760, 300, 600);
        b.mobs('anao_morto', 4, R(0, 2)); b.mobs('forjador_espectral', 3, R(2, 2)); b.mobs('automato_bronze', 2, R(1, 1)); b.mobs('anao_morto', 3, R(0, 1)); b.mobs('forjador_espectral', 2, R(2, 1)); b.mobs('automato_bronze', 2, R(2, 1));
        b.mobs('anao_morto', 3, R(0, 0)); b.mobs('automato_bronze', 2, R(2, 0)); b.mobs('durmak', 1, [690, 120, 880, 250]); b.mobs('anao_morto', 2, [620, 120, 960, 330]);
    } });

    /* ============================ MASMORRAS (portal na entrada física) ============================ */
    link('l3_baia_gruta', 'baia_piratas', 'g', 'gruta_contrabandistas', 's', 'Gruta dos Contrabandistas', 'Sair da Gruta');
    link('l3_selva_templo', 'selva_jade', 't', 'templo_serpente', 's', 'Templo da Serpente', 'Sair do Templo');
    link('l3_canion_ninho', 'canion_escarlate', 'c', 'ninho_escorpioes', 's', 'Ninho dos Escorpiões', 'Sair do Ninho');
    link('l3_picos_caverna', 'picos_cristal', 'c', 'caverna_gelida', 's', 'Caverna da Rainha Gélida', 'Sair da Caverna');
    link('l3_bosque_solar', 'bosque_morto', 't', 'solar_carmesim', 's', 'Solar Carmesim', 'Sair do Solar');
    link('l3_planalto_saloes', 'planalto_ventos', 'm', 'saloes_durmak', 's', 'Salões de Durmak', 'Sair dos Salões');
    const DG = [
        { id: 'l3_baia_gruta', out: ['baia_piratas', 'c6_l3_baia_gruta_a'], inn: ['gruta_contrabandistas', 'c6_l3_baia_gruta_b'], look: 'cave', outName: 'Entrar na Gruta dos Contrabandistas', inName: 'Sair para a Baía', env: 'dark' },
        { id: 'l3_selva_templo', out: ['selva_jade', 'c6_l3_selva_templo_a'], inn: ['templo_serpente', 'c6_l3_selva_templo_b'], look: 'ruins', outName: 'Descer ao Templo da Serpente', inName: 'Subir à Selva', env: 'dark' },
        { id: 'l3_canion_ninho', out: ['canion_escarlate', 'c6_l3_canion_ninho_a'], inn: ['ninho_escorpioes', 'c6_l3_canion_ninho_b'], look: 'cave', outName: 'Entrar no Ninho dos Escorpiões', inName: 'Sair para o Cânion', env: 'dark' },
        { id: 'l3_picos_caverna', out: ['picos_cristal', 'c6_l3_picos_caverna_a'], inn: ['caverna_gelida', 'c6_l3_picos_caverna_b'], look: 'cave', outName: 'Entrar na Caverna da Rainha Gélida', inName: 'Sair para os Picos', env: 'dim' },
        { id: 'l3_bosque_solar', out: ['bosque_morto', 'c6_l3_bosque_solar_a'], inn: ['solar_carmesim', 'c6_l3_bosque_solar_b'], look: 'tomb', outName: 'Entrar no Solar Carmesim', inName: 'Sair para o Bosque', env: 'dark' },
        { id: 'l3_planalto_saloes', out: ['planalto_ventos', 'c6_l3_planalto_saloes_a'], inn: ['saloes_durmak', 'c6_l3_planalto_saloes_b'], look: 'mine', outName: 'Portão dos Salões de Durmak', inName: 'Sair para o Planalto', env: 'dim' }
    ];
    DG.forEach((d) => { if (!ED.DUNGEONS.some((x) => x.id === d.id)) ED.DUNGEONS.push(d); if (ED.DUNGEON_MAPS.indexOf(d.inn[0]) < 0) ED.DUNGEON_MAPS.push(d.inn[0]); });

    /* ============================ BORDAS NATURAIS (andar até a estrada na borda) ============================ */
    const E = (id, A, B) => ({ id, A, B });
    const S = (m, d, c, via, o) => Object.assign({ m, d, c, w: 100, via }, o || {});
    const NEWEDGES = [
        // Costa dos Ventos
        E('l3_trilha_falesias', S('trilha_elfica', 's', 350, [[350, 1380]]), S('falesias', 'n', 1000, [[1000, 230]])),
        E('l3_falesias_praia', S('falesias', 's', 1000, [[1000, 1170]]), S('praia_naufragios', 'n', 1300, [[1300, 480]])),
        E('l3_falesias_farol', S('falesias', 'w', 700, [[200, 700]]), S('vila_farol', 'e', 650, [[1640, 650]], { col: STONE, gate: true })),
        E('l3_farol_baia', S('vila_farol', 's', 900, [[900, 1140]], { col: STONE }), S('baia_piratas', 'n', 1000, [[1000, 230]])),
        // Selva de Jade
        E('l3_pantano_mangue', S('pantano', 's', 1450, [[1450, 1160]]), S('mangue', 'n', 1000, [[1000, 230]])),
        E('l3_mangue_selva', S('mangue', 's', 1000, [[1000, 1170]]), S('selva_jade', 'n', 1000, [[1000, 230]])),
        E('l3_selva_yara', S('selva_jade', 'w', 700, [[200, 700]]), S('aldeia_yara', 'e', 650, [[1640, 650]])),
        E('l3_selva_encosta', S('selva_jade', 'e', 700, [[1800, 700]]), S('encosta_fumegante', 'w', 700, [[200, 700]], { col: ASH })),
        E('l3_encosta_vulcao', S('encosta_fumegante', 'n', 1000, [[1000, 230]], { col: ASH }), S('vulcao', 's', 1600, [[1600, 1000], [1400, 1000]], { col: ASH })),
        // Areias Rubras
        E('l3_deserto_dunas', S('deserto', 's', 1500, [[1500, 700]], { col: SAND }), S('dunas_vermelhas', 'n', 1000, [[1000, 230]], { col: SAND })),
        E('l3_dunas_canion', S('dunas_vermelhas', 's', 1000, [[1000, 1170]], { col: SAND }), S('canion_escarlate', 'n', 1000, [[1000, 230]], { col: RED })),
        E('l3_canion_savana', S('canion_escarlate', 'e', 700, [[1800, 700]], { col: RED }), S('savana_dourada', 'w', 700, [[200, 700]])),
        E('l3_savana_sol', S('savana_dourada', 's', 1000, [[1000, 1170]]), S('sol_poente', 'n', 900, [[900, 210]], { col: SAND, gate: true })),
        // Norte Silencioso
        E('l3_oasis_rota', S('oasis', 'n', 1200, [[1200, 550]], { col: SAND }), S('rota_caravana', 's', 350, [[350, 1370]], { col: PASS })),
        E('l3_rota_estepe', S('rota_caravana', 'n', 350, [[350, 230]], { col: PASS }), S('estepe_ventosa', 's', 1000, [[1000, 1170]], { col: PASS })),
        E('l3_estepe_tundra', S('estepe_ventosa', 'n', 1000, [[1000, 230]], { col: PASS }), S('tundra_uivos', 's', 1000, [[1000, 1170]], { col: PASS })),
        E('l3_tundra_invernia', S('tundra_uivos', 'w', 700, [[200, 700]], { col: PASS }), S('invernia', 'e', 650, [[1640, 650]], { col: PASS, gate: true })),
        E('l3_invernia_geleira', S('invernia', 'w', 650, [[160, 650]], { col: PASS, gate: true }), S('geleira_azul', 'e', 700, [[1800, 700]], { col: PASS })),
        E('l3_geleira_vale', S('geleira_azul', 'w', 700, [[200, 700]], { col: PASS }), S('vale_gelado', 'e', 1000, [[700, 1000], [700, 700]], { col: PASS })),
        E('l3_invernia_lago', S('invernia', 'n', 900, [[900, 210]], { col: PASS, gate: true }), S('lago_congelado', 's', 1000, [[1000, 1170]], { col: PASS })),
        E('l3_lago_picos', S('lago_congelado', 'n', 1000, [[1000, 230]], { col: PASS }), S('picos_cristal', 's', 1000, [[1000, 1170]], { col: PASS })),
        // Noite de Corvália
        E('l3_cemiterio_charneca', S('cemiterio', 's', 1100, [[1100, 760]], { col: STONE }), S('charneca_corvos', 'n', 1000, [[1000, 230]], { col: STONE })),
        E('l3_charneca_corvalia', S('charneca_corvos', 's', 1000, [[1000, 1170]], { col: STONE }), S('corvalia', 'n', 900, [[900, 210]], { col: STONE, gate: true })),
        E('l3_corvalia_bosque', S('corvalia', 'e', 650, [[1640, 650]], { col: STONE, gate: true }), S('bosque_morto', 'w', 700, [[200, 700]])),
        // Brumas do Noroeste
        E('l3_silva_clareira', S('silvaluz', 'n', 1000, [[1000, 400]]), S('clareira_fadas', 's', 1000, [[1000, 1170]])),
        E('l3_clareira_colinas', S('clareira_fadas', 'n', 1000, [[1000, 230]]), S('colinas_enevoadas', 's', 1000, [[1000, 1170]])),
        E('l3_colinas_vilaalta', S('colinas_enevoadas', 'e', 700, [[1800, 700]]), S('vila_alta', 'w', 650, [[160, 650]], { col: STONE })),
        E('l3_colinas_planalto', S('colinas_enevoadas', 'n', 1000, [[1000, 230]]), S('planalto_ventos', 's', 1000, [[1000, 1170]], { col: '#8a7f6a' }))
    ];
    NEWEDGES.forEach((L) => { if (!ED.EDGE_IDS.has(L.id)) { ED.EDGE_LINKS.push(L); ED.EDGE_IDS.add(L.id); } });

    /* ============================ ITENS PÓS-CRIAÇÃO NOS MAPAS ANTIGOS ============================
       - Cronista Aurélio entra na praça da Vila Real (começo da história), uma vez só (marca m.c8).
       - Covil dos Goblins e Ninho do Dragão mudam de célula na grade do Dev para abrir espaço ao Mangue e à Encosta (só a posição no Dev/mapa-múndi). */
    const mark = () => { try { if (window.Content && Content.mark) Content.mark(); } catch (e) { } };
    const flag = (m, k) => { if (!m.c8 || typeof m.c8 !== 'object') m.c8 = {}; if (m.c8[k]) return false; m.c8[k] = true; mark(); return true; };
    function spotNear(m, hx, hy, w, h) {
        const ents = (m.entities || []).filter((o) => o && o.active !== false && o.type !== 'paint' && o.type !== 'ground_item');
        const vis = (o) => o.type === 'tree' ? [o.x - 12, o.y - 30, 100, 126] : [o.x, o.y, o.w || 30, o.h || 30];
        const free = (x, y) => x > 60 && y > 60 && x + w < (m.width || 800) - 60 && y + h < (m.height || 600) - 60 && !ents.some((o) => { const v = vis(o); return x - 16 < v[0] + v[2] && x + w + 16 > v[0] && y - 16 < v[1] + v[3] && y + h + 16 > v[1]; });
        for (let r = 0; r < 500; r += 12) for (let a = 0; a < (r ? 24 : 1); a++) { const x = Math.round(hx + Math.cos(a / 24 * 6.283) * r), y = Math.round(hy + Math.sin(a / 24 * 6.283) * r); if (free(x, y)) return { x, y }; }
        return null;
    }
    function extras(maps) {
        const vr = maps.vila_real;
        if (vr && !vr.ed && Array.isArray(vr.entities) && !(vr.c8 && vr.c8.aurelio) && npcDB.npc_aurelio) {
            const p = spotNear(vr, 760, 790, 30, 50);
            if (p) { vr.entities.push({ id: 'c8_aurelio', type: 'npc', dbKey: 'npc_aurelio', name: NPCS.npc_aurelio.name, x: p.x, y: p.y, w: 30, h: 50, hp: 0, maxHp: 0, active: true }); flag(vr, 'aurelio'); }
        }
        // o enfeite automático das entradas de masmorra (edges.js) é pensado para deserto/pântano: troca pelo que combina com o bioma
        const SWAP = { selva_jade: { cactus: ['bush'] }, picos_cristal: { reeds: ['icespire'], mushrooms: ['boulder', 'snow'] }, canion_escarlate: { reeds: ['cactus'], mushrooms: ['boulder', 'sand'] } };
        Object.keys(SWAP).forEach((id) => { const m = maps[id]; if (!m || !Array.isArray(m.entities) || !(m.c7 && Object.keys(m.c7).some((k) => /^dg:l3_/.test(k))) || !flag(m, 'dgswap')) return;
            m.entities.forEach((o) => { const t = o && o.type === 'decor' && typeof o.id === 'string' && o.id.indexOf('c7_dc_') === 0 && SWAP[id][o.kind]; if (!t) return; const s = dsz(t[0]); o.kind = t[0]; o.name = ((window.CATALOG && CATALOG.DECOR[t[0]]) || {}).name || t[0]; o.w = s[0]; o.h = s[1]; if (t[1]) o.tone = t[1]; else delete o.tone; }); });
        [['covil_goblins', 1, 2], ['ninho_dragao', 2, 4]].forEach((r) => { const m = maps[r[0]]; if (m && flag(m, 'grid')) { m.gridX = r[1]; m.gridY = r[2]; } });
    }

    /* ============================ LIGAÇÃO COM O JOGO ============================ */
    // o World2.placeInWorld (admin) chama Maps2.place e Edges.migrate; os mapas, masmorras e bordas acima já estão nas listas deles
    const W2 = window.World2;
    if (W2 && W2.placeInWorld && !W2.placeInWorld._m3) {
        const op = W2.placeInWorld;
        W2.placeInWorld = function (maps) { try { mergeAll(); } catch (e) { } const r = op.apply(this, arguments); try { if (typeof userRole !== 'undefined' && userRole === 'admin' && maps && maps.lumbridge) extras(maps); } catch (e) { console.error('[maps3] extras', e); } return r; };
        W2.placeInWorld._m3 = true;
    }
    if (W2 && W2.merge && !W2.merge._m3) { const om = W2.merge; W2.merge = function () { const r = om.apply(this, arguments); try { mergeAll(); } catch (e) { } return r; }; W2.merge._m3 = true; }
    window.Maps3 = { CREATURES, NPCS, EDGES: NEWEDGES, DUNGEONS: DG, mergeAll, extras, version: 1 };
})();
