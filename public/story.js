/* MiniScape 2D — História "A Coroa Partida" (missões dos mapas novos, maps3.js).
   Quando o Rei Esquecido Aldric caiu, a coroa dele se partiu em pedaços que selavam os males antigos do reino.
   A Ordem do Eclipse, liderada por Vesperina, está juntando os fragmentos para apagar o sol. O Cronista Aurélio (praça da Vila Real)
   manda o aventureiro atrás de cada fragmento: um capítulo por região, sempre na ordem de nível.
   Cada missão tem story:'coroa' e ch:<capítulo> para o futuro modo história juntar tudo. Missões secundárias (story ausente) ensinam ofícios nas cidades novas.
   Tipos de objetivo: 'kill', 'have' e 'talk' (levar um recado: entrega-se ao NPC de destino). */
(function () {
    'use strict';
    const CHAPTERS = [
        { ch: 0, name: 'Prólogo', title: 'A Coroa Partida', where: 'Vila Real', lvl: '12+' },
        { ch: 1, name: 'Capítulo 1', title: 'Costa dos Ventos', where: 'Falésias do Vento, Vila do Farol, Baía dos Piratas', lvl: '12-34' },
        { ch: 2, name: 'Capítulo 2', title: 'A Selva que Sussurra', where: 'Mangue das Raízes, Selva de Jade, Aldeia de Yara', lvl: '16-50' },
        { ch: 3, name: 'Capítulo 3', title: 'Areias Rubras', where: 'Dunas Vermelhas, Cânion Escarlate, Savana Dourada, Sol-Poente', lvl: '20-48' },
        { ch: 4, name: 'Capítulo 4', title: 'Brumas do Noroeste', where: 'Clareira das Fadas, Colinas Enevoadas, Vila Alta, Planalto dos Ventos', lvl: '18-58' },
        { ch: 5, name: 'Capítulo 5', title: 'O Norte Silencioso', where: 'Rota da Caravana, Estepe, Tundra, Invernia, Lago Congelado, Picos de Cristal', lvl: '18-72' },
        { ch: 6, name: 'Capítulo 6', title: 'A Noite de Corvália', where: 'Charneca dos Corvos, Corvália, Bosque Morto, Solar Carmesim', lvl: '26-70' }
    ];
    const CHN = {}; CHAPTERS.forEach((c) => { CHN[c.ch] = c.name + ': ' + c.title; });
    const L = [];
    // q(id, capítulo ou null, quem dá, req, título, introdução, conclusão, objetivo, recompensa, onde)
    const q = (id, ch, giver, req, title, intro, done, obj, reward, where) => L.push(Object.assign({ id, giver, title, intro, done, obj, reward }, req ? { req } : {}, where ? { where } : {}, ch !== null ? { story: 'coroa', ch, chName: CHN[ch] } : {}));
    const kill = (mob, qty) => ({ type: 'kill', mob, qty }), have = (item, qty) => ({ type: 'have', item, qty }), talk = (npc) => ({ type: 'talk', npc });
    const R = (coins, xp, items) => Object.assign({ coins }, xp ? { xp } : {}, items ? { items } : {});

    /* ---------------- Prólogo ---------------- */
    q('h0_cronica', 0, 'npc_aurelio', null, 'A Coroa Partida',
        'Sente-se, aventureiro. Quando o Rei Esquecido caiu, a coroa dele rachou e as seis pedras voaram para longe. Eram elas que prendiam os males antigos do reino. Agora alguém está caçando esses fragmentos: a Ordem do Eclipse. Comece pela costa oeste: o farol que vigia o mar se apagou de repente. Vá pela Trilha Élfica até as Falésias do Vento e procure a Faroleira Marina, na Vila do Farol.',
        'O Aurélio te mandou? Então o farol apagado não foi acidente. Ainda bem que você chegou.',
        talk('npc_marina'), R(80, { combat: 30 }), 'Vila do Farol, a oeste das Falésias do Vento');
    q('h0_cultistas', 0, 'npc_aurelio', 'h0_cronica', 'O Broche do Sol Apagado',
        'Gente de manto escuro com um broche de sol apagado anda pelas estradas novas. São da Ordem do Eclipse. Derrote 5 deles (há alguns nas Falésias do Vento) e me traga notícias.',
        'Os broches são todos iguais. A Ordem é maior do que eu pensava.',
        kill('cultista_eclipse', 5), R(200, { combat: 90 }, [['Health Potion', 2]]), 'Falésias do Vento e outras regiões novas');

    /* ---------------- Capítulo 1: Costa dos Ventos ---------------- */
    q('h1_lenha', 1, 'npc_marina', 'h0_cronica', 'Luz Apagada',
        'Alguém jogou água do mar na fornalha do farol. Preciso de 12 Lenha para acender o fogo de novo. As bétulas das Falésias servem bem.',
        'O farol está aceso! Os barcos já conseguem voltar para casa.',
        have('Logs', 12), R(150, { woodcutting: 80, firemaking: 40 }), 'Falésias do Vento');
    q('h1_gaivotas', 1, 'npc_marina', 'h1_lenha', 'Olhos no Mar',
        'As gaivotas das falésias ficaram ferozes desde que o farol apagou. Elas atacam quem sobe para vigiar o mar. Derrote 6 Gaivotas Ferozes.',
        'Agora dá para subir no farol sem perder um olho. Vi velas pretas na baía!',
        kill('gaivota_feroz', 6), R(180, { combat: 100 }), 'Falésias do Vento');
    q('h1_piratas', 1, 'npc_lucia', 'h1_gaivotas', 'Velas Pretas na Baía',
        'As velas pretas são do Capitão Sal-Negro. Os piratas dele acamparam na Baía dos Piratas, ao sul da vila. Derrote 8 Piratas Saqueadores.',
        'Oito a menos! Ainda são muitos, mas agora eles têm medo de nós.',
        kill('pirata_saqueador', 8), R(260, { combat: 140 }, [['Iron Sword', 1]]), 'Baía dos Piratas');
    q('h1_bruxos', 1, 'npc_lucia', 'h1_piratas', 'A Neblina dos Bruxos',
        'Os Bruxos da Maré chamam a neblina para esconder os navios. Sem eles, os piratas ficam cegos. Derrote 4 Bruxos da Maré na baía.',
        'A neblina sumiu. E olha só: eles também usavam o broche do sol apagado.',
        kill('bruxo_mar', 4), R(280, { combat: 140, magic: 40 }, [['Water Rune', 30]]), 'Baía dos Piratas');
    q('h1_gaspar', 1, 'npc_lucia', 'h1_bruxos', 'O Velho das Falésias',
        'Precisamos achar o esconderijo do Sal-Negro. O Eremita Gaspar mora na cabana do penhasco, nas Falésias do Vento. Ele vê tudo que acontece no mar. Vá falar com ele.',
        'A Capitã mandou você, é? Eu vi, sim. Os barcos piratas entram numa gruta na ponta leste da baía.',
        talk('npc_gaspar'), R(120, { combat: 40 }), 'Falésias do Vento');
    q('h1_contrabando', 1, 'npc_gaspar', 'h1_gaspar', 'Caixas Marcadas',
        'Na Gruta dos Contrabandistas eles guardam caixas com o símbolo do Eclipse. Entre pela boca da caverna na Baía dos Piratas e derrote 6 Contrabandistas.',
        'Você viu o que tinha nas caixas? Mapas antigos... de onde estão os fragmentos da coroa.',
        kill('contrabandista', 6), R(400, { combat: 200 }, [['Greater Health Potion', 2]]), 'Gruta dos Contrabandistas');
    q('h1_salnegro', 1, 'npc_gaspar', 'h1_contrabando', 'O Capitão Sal-Negro',
        'O capitão guarda o primeiro fragmento na cabine, no fundo da gruta. Ele é forte e não luta limpo. Leve comida e poções. Derrote o Capitão Sal-Negro.',
        'Você trouxe o fragmento! Ele brilha como um sol pequeno. Leve-o ao Cronista Aurélio.',
        kill('capitao_sal_negro', 1), R(900, { combat: 450, hp: 120 }, [['Steel Shield', 1], ['Greater Health Potion', 2]]), 'Gruta dos Contrabandistas');
    q('h1_volta', 1, 'npc_gaspar', 'h1_salnegro', 'Notícias para o Cronista',
        'O fragmento precisa ficar longe do mar. Leve-o ao Cronista Aurélio, na praça da Vila Real.',
        'O primeiro fragmento! A Ordem vai sentir falta dele. Mas ainda há outros...',
        talk('npc_aurelio'), R(250, { combat: 80 }), 'Vila Real');
    // secundárias da costa
    q('h1s_sardinha', null, 'npc_joaquim', null, 'Sardinhas para o Farol',
        'Os vigias do farol trabalham a noite toda e com fome. Pesque sardinhas no mar (o cais da vila é ótimo), asse na fogueira e me traga 6 Sardinha Cozida.',
        'Sardinha no ponto! Os vigias agradecem.',
        have('Sardinha Cozida', 6), R(140, { fishing: 80, cooking: 50 }, [['Isca de Camarão', 20]]), 'Vila do Farol');
    q('h1s_cais', null, 'npc_dalva', null, 'Pregos para o Cais',
        'A maré levou metade do cais. Preciso de 5 Barra de Ferro para fazer pregos novos. Funda Minério de Ferro na fornalha da vila.',
        'Com isso o cais aguenta mais cem anos. Ou dez. Toma aqui.',
        have('Iron Bar', 5), R(220, { smithing: 120 }, [['Iron Helmet', 1]]), 'Vila do Farol');
    q('h1s_ensopado', null, 'npc_nuno', null, 'Ensopado do Nuno',
        'Meu ensopado de peixe é famoso, mas acabou o peixe. Traga 8 Peixe Assado (Cooked Fish).',
        'Hmm, que cheiro! Vai uma tigela por conta da casa.',
        have('Cooked Fish', 8), R(160, { cooking: 70 }, [['Cooked Meat', 4]]), 'Vila do Farol');
    q('h1s_coral', null, 'npc_italo', null, 'Gosma de Coral',
        'Dizem que a Gosma de Coral rende um pó ótimo para tinta. Derrote 5 Gosmas de Coral na baía e eu te pago bem.',
        'Negócio fechado! Vou ficar rico com essa tinta.',
        kill('gosma_coral', 5), R(200, { combat: 90 }), 'Baía dos Piratas');

    /* ---------------- Capítulo 2: A Selva que Sussurra ---------------- */
    q('h2_inicio', 2, 'npc_aurelio', 'h1_volta', 'Sussurros da Selva',
        'O segundo fragmento está no sul, depois do Pântano de Brejo Negro: o Mangue das Raízes leva à Selva de Jade. Procure a Anciã Jacira na Aldeia de Yara, a oeste da selva.',
        'Você veio pelo mangue? Corajoso. A selva anda doente, e eu sei o motivo.',
        talk('npc_jacira'), R(150, { combat: 50 }), 'Aldeia de Yara, a oeste da Selva de Jade');
    q('h2_mangue', 2, 'npc_jacira', 'h2_inicio', 'O Mangue Doente',
        'Uma gosma doente está tomando o mangue e envenenando a água que desce para a aldeia. Derrote 8 Gosmas do Mangue.',
        'A água já está mais clara. Obrigada, viajante.',
        kill('gosma_mangue', 8), R(300, { combat: 150 }), 'Mangue das Raízes');
    q('h2_ervas', 2, 'npc_jacira', 'h2_mangue', 'Febre da Selva',
        'Muitos na aldeia pegaram a febre do mangue. Plante Semente de Erva nos canteiros da aldeia e me traga 5 Erva Curativa.',
        'Com essas ervas eu salvo a aldeia inteira. Que a mata te proteja.',
        have('Healing Herb', 5), R(260, { farming: 120 }, [['Health Potion', 3]]), 'Aldeia de Yara');
    q('h2_onca', 2, 'npc_ubirata', 'h2_inicio', 'Caça à Onça',
        'As onças desceram da mata alta e já levaram duas cabras. Algo assustou elas lá em cima. Derrote 5 Onças-Pintadas.',
        'Boa caçada! Mas o que espanta uma onça? Isso me preocupa.',
        kill('onca_pintada', 5), R(320, { combat: 160 }, [['Leather Body', 1]]), 'Selva de Jade');
    q('h2_irmaos', 2, 'npc_ubirata', 'h2_onca', 'Irmãos Perdidos',
        'Meus irmãos caçadores foram ao templo antigo e voltaram com os olhos vazios. Eles atacam qualquer um. Derrote 6 Guerreiros Corrompidos. Talvez o feitiço se quebre.',
        'Alguns acordaram e lembraram de uma voz de serpente. Vá falar com a Exploradora Helena, ela conhece o templo.',
        kill('guerreiro_corrompido', 6), R(380, { combat: 190 }), 'Selva de Jade');
    q('h2_helena', 2, 'npc_ubirata', 'h2_irmaos', 'A Exploradora',
        'A Exploradora Helena acampa no meio da Selva de Jade, perto das estátuas do templo. Diga a ela que eu mandei você.',
        'O Ubiratã te mandou? Ótimo, eu precisava de alguém que soubesse bater forte.',
        talk('npc_helena'), R(150, { combat: 50 }), 'Selva de Jade');
    q('h2_sacerdotes', 2, 'npc_helena', 'h2_helena', 'Escamas de Jade',
        'Dentro do Templo da Serpente, sacerdotes rezam para Ixara e para a Senhora do Eclipse. Desça pela escadaria entre as estátuas e derrote 6 Sacerdotes da Serpente.',
        'Eles falavam de uma "Senhora do Eclipse". O nome dela é Vesperina. Anote isso.',
        kill('sacerdote_serpente', 6), R(600, { combat: 300, magic: 60 }, [['Earth Rune', 40]]), 'Templo da Serpente');
    q('h2_ixara', 2, 'npc_helena', 'h2_sacerdotes', 'Ixara, a Serpente-Rainha',
        'Ixara guarda o segundo fragmento no salão do fundo do templo. Ela é enorme e venenosa. Derrote Ixara.',
        'O segundo fragmento! Brilha verde como jade. Leve ao Cronista antes que a Ordem descubra.',
        kill('ixara', 1), R(1200, { combat: 600, hp: 150 }, [['Greater Health Potion', 3], ['Gold Ring', 1]]), 'Templo da Serpente');
    q('h2_volta', 2, 'npc_helena', 'h2_ixara', 'Dois Fragmentos',
        'Leve o fragmento de jade ao Cronista Aurélio, na Vila Real.',
        'Dois fragmentos! E agora temos um nome: Vesperina. Vou procurar nos meus livros.',
        talk('npc_aurelio'), R(300, { combat: 100 }), 'Vila Real');
    // secundárias da selva
    q('h2s_seda', null, 'npc_moema', null, 'Redes de Seda',
        'A seda da Aranha-Tigre é a mais forte da selva. Preciso de 6 Seda de Aranha para tecer redes de dormir.',
        'Que seda bonita! Faço uma rede para você também.',
        have('Spider Silk', 6), R(260, { crafting: 100 }, [['Mana Potion', 2]]), 'Aldeia de Yara');
    q('h2s_peixe', null, 'npc_iara', null, 'Peixe da Lagoa',
        'A lagoa da aldeia está cheia de tilápia. Pesque, asse e me traga 6 Tilápia Cozida.',
        'Hoje tem festa na aldeia!',
        have('Tilápia Cozida', 6), R(180, { fishing: 90, cooking: 60 }, [['Minhoca', 30]]), 'Aldeia de Yara');
    q('h2s_carvao', null, 'npc_tania', null, 'Carvão Vulcânico',
        'Na Encosta Fumegante o carvão brota das pedras. Minere 12 Carvão para mim e eu te ensino um segredo da forja.',
        'Carvão do bom! O segredo: nunca deixe a forja esfriar. Pronto, ensinei.',
        have('Coal', 12), R(320, { mining: 160 }, [['Steel Pickaxe', 1]]), 'Encosta Fumegante');
    q('h2s_salamandra', null, 'npc_tania', 'h2s_carvao', 'Salamandras no Garimpo',
        'As salamandras de brasa queimaram minha tenda duas vezes. Derrote 6 Salamandras de Brasa.',
        'Agora dá para garimpar em paz.',
        kill('salamandra_brasa', 6), R(420, { combat: 210 }), 'Encosta Fumegante');
    q('h2s_mosquitos', null, 'npc_ze_remo', null, 'Praga de Mosquitos',
        'Ninguém atravessa o mangue com esses mosquitos gigantes. Derrote 8 Mosquitos Gigantes e meu barco volta a ter clientes.',
        'Ufa! Agora só sobram os mosquitos normais.',
        kill('mosquito_gigante', 8), R(220, { combat: 110 }), 'Mangue das Raízes');

    /* ---------------- Capítulo 3: Areias Rubras ---------------- */
    q('h3_inicio', 3, 'npc_aurelio', 'h2_volta', 'Caravanas Perdidas',
        'Nenhuma caravana chega do sul há semanas. Depois do Deserto de Sahr ficam as Dunas Vermelhas e o Cânion Escarlate. Procure a Caravaneira Nadira em Sol-Poente, depois da Savana Dourada.',
        'O Cronista te mandou? Então ele também acha que não são bandidos comuns.',
        talk('npc_nadira'), R(180, { combat: 60 }), 'Sol-Poente, ao sul da Savana Dourada');
    q('h3_bandidos', 3, 'npc_nadira', 'h3_inicio', 'Caravana Atacada',
        'Bandidos atacam minhas caravanas nas Dunas Vermelhas. Derrote 8 Bandidos do Deserto.',
        'Eles carregavam ordens assinadas com um sol apagado. De novo essa Ordem!',
        kill('bandido_deserto', 8), R(380, { combat: 190 }), 'Dunas Vermelhas');
    q('h3_abutres', 3, 'npc_nadira', 'h3_bandidos', 'Abutres no Caminho',
        'Os abutres seguem os bandidos e atacam quem fica para trás. Derrote 6 Abutres.',
        'O caminho está mais seguro. O Arqueólogo Fausto pediu para falar com você.',
        kill('abutre', 6), R(320, { combat: 160 }), 'Dunas Vermelhas e Savana Dourada');
    q('h3_fausto', 3, 'npc_nadira', 'h3_abutres', 'O Arqueólogo do Cânion',
        'O Arqueólogo Fausto acampa no Cânion Escarlate, perto das ruínas a leste. Ele leu umas inscrições sobre a coroa. Vá falar com ele.',
        'Finalmente! As paredes do cânion falam de um rei-escorpião que engoliu uma pedra brilhante.',
        talk('npc_fausto'), R(150, { combat: 50 }), 'Cânion Escarlate');
    q('h3_golems', 3, 'npc_fausto', 'h3_fausto', 'Guardiões de Arenito',
        'Os Golems de Arenito Rubro não me deixam chegar perto das inscrições. Derrote 3 deles.',
        'Agora consigo ler: o ninho fica embaixo do cânion, na caverna a sudoeste.',
        kill('golem_rubro', 3), R(500, { combat: 250, mining: 60 }), 'Cânion Escarlate');
    q('h3_ninho', 3, 'npc_fausto', 'h3_golems', 'Ninho Profundo',
        'O Ninho dos Escorpiões está cheio de operários. Abra caminho: derrote 8 Escorpiões Operários.',
        'O túnel está aberto. Lá no fundo está o rei deles.',
        kill('escorpiao_operario', 8), R(600, { combat: 300 }), 'Ninho dos Escorpiões');
    q('h3_zahrak', 3, 'npc_fausto', 'h3_ninho', 'O Rei-Escorpião',
        'Zahrak engoliu o terceiro fragmento e ficou do tamanho de uma carroça. Derrote Zahrak, o Rei-Escorpião.',
        'O terceiro fragmento, vermelho como o cânion! Leve-o ao Cronista.',
        kill('zahrak', 1), R(1300, { combat: 650, hp: 160 }, [['Ring of Fury', 1], ['Greater Health Potion', 3]]), 'Ninho dos Escorpiões');
    q('h3_volta', 3, 'npc_fausto', 'h3_zahrak', 'Três Fragmentos',
        'Leve o fragmento rubro ao Cronista Aurélio, na Vila Real.',
        'Três! Descobri nos livros: Vesperina já foi aprendiz da corte. Ela conhece a coroa melhor que ninguém.',
        talk('npc_aurelio'), R(350, { combat: 120 }), 'Vila Real');
    // secundárias das areias
    q('h3s_leao', null, 'npc_ayo', null, 'O Rei da Savana',
        'Três leões dourados estão rondando o bebedouro e ninguém consegue buscar água. Derrote 3 Leões Dourados.',
        'Você é um caçador de verdade. Leve esta pele de presente.',
        kill('leao_dourado', 3), R(520, { combat: 260 }, [['Wolf Hide Body', 1]]), 'Savana Dourada');
    q('h3s_hienas', null, 'npc_kofi', null, 'Risadas na Noite',
        'As hienas assustam meus camelos toda noite. Derrote 8 Hienas.',
        'Os camelos dormiram em paz pela primeira vez no mês!',
        kill('hiena', 8), R(360, { combat: 180 }), 'Savana Dourada');
    q('h3s_aco', null, 'npc_baruk', null, 'Aço para a Caravana',
        'As caravanas precisam de rodas com aro de aço. Traga 4 Barra de Aço (ferro + 2 carvão na fornalha).',
        'Rodas que aguentam o deserto inteiro. Obrigado!',
        have('Steel Bar', 4), R(480, { smithing: 220 }, [['Steel Helmet', 1]]), 'Sol-Poente');
    q('h3s_carne', null, 'npc_salma', null, 'Churrasco da Savana',
        'Hoje é dia de festa em Sol-Poente! Traga 8 Carne Assada (Cooked Meat). Javalis da savana dão carne boa.',
        'Que festa! Volte sempre, a casa é sua.',
        have('Cooked Meat', 8), R(240, { cooking: 100 }, [['Bread', 5]]), 'Sol-Poente');
    q('h3s_omar', null, 'npc_omar', null, 'Escorpiões na Areia',
        'Os escorpiões rubros entram nas minhas botas à noite. Derrote 8 Escorpiões Rubros.',
        'Que as estrelas guiem você, amigo.',
        kill('escorpiao_rubro', 8), R(300, { combat: 150 }), 'Dunas Vermelhas');

    /* ---------------- Capítulo 4: Brumas do Noroeste ---------------- */
    q('h4_inicio', 4, 'npc_aurelio', 'h3_volta', 'A Vila acima das Nuvens',
        'Os livros falam de um rei anão, Durmak, que guardou um fragmento debaixo da montanha. Suba por Silvaluz até a Clareira das Fadas e as Colinas Enevoadas. Procure o Burgomestre Otávio em Vila Alta.',
        'Um enviado do Cronista! Bem-vindo a Vila Alta. Pena que chegou num momento ruim.',
        talk('npc_otavio'), R(180, { combat: 60 }), 'Vila Alta, a leste das Colinas Enevoadas');
    q('h4_ogros', 4, 'npc_otavio', 'h4_inicio', 'Ogros nas Colinas',
        'Ogros desceram do planalto e roubam nossas ovelhas. Derrote 4 Ogros das Colinas.',
        'Eles fugiam de alguma coisa lá em cima. A Druida Lis sabe mais.',
        kill('ogro_colinas', 4), R(420, { combat: 210 }), 'Colinas Enevoadas');
    q('h4_lis', 4, 'npc_otavio', 'h4_ogros', 'A Druida da Clareira',
        'A Druida Lis cuida da Clareira das Fadas, ao sul das colinas. Vá falar com ela.',
        'Você veio na hora certa. As fadas enlouqueceram e eu sei quem fez isso.',
        talk('npc_lis'), R(150, { combat: 50 }), 'Clareira das Fadas');
    q('h4_fadas', 4, 'npc_lis', 'h4_lis', 'Fadas Enfeitiçadas',
        'Um cultista sussurrou feitiços no ouvido das fadas. Derrote 8 Fadas Travessas para quebrar o encanto da clareira.',
        'A clareira respira de novo. As fadas contaram que o Vigia Rurik viu cultistas subindo para o planalto.',
        kill('fada_travessa', 8), R(400, { combat: 200, magic: 50 }), 'Clareira das Fadas');
    q('h4_rurik', 4, 'npc_lis', 'h4_fadas', 'O Vigia do Planalto',
        'O Vigia Rurik guarda a entrada dos Salões de Durmak, no Planalto dos Ventos, ao norte das colinas. Vá até ele.',
        'Você é o aventureiro de que todos falam? Ótimo, porque a porta dos salões abriu sozinha ontem.',
        talk('npc_rurik'), R(160, { combat: 50 }), 'Planalto dos Ventos');
    q('h4_gargulas', 4, 'npc_rurik', 'h4_rurik', 'Pedra que Vigia',
        'As gárgulas da entrada acordaram e atacam qualquer um. Derrote 4 Gárgulas.',
        'Caminho livre. Agora o difícil: entrar.',
        kill('gargula', 4), R(520, { combat: 260 }), 'Planalto dos Ventos');
    q('h4_saloes', 4, 'npc_rurik', 'h4_gargulas', 'Os Salões Esquecidos',
        'Os guerreiros anões de Durmak ainda defendem os salões, mesmo mortos. Derrote 8 Guerreiros Anões Mortos.',
        'O caminho até o trono está aberto. Que os ancestrais te protejam.',
        kill('anao_morto', 8), R(700, { combat: 350 }), 'Salões de Durmak');
    q('h4_durmak', 4, 'npc_rurik', 'h4_saloes', 'O Rei sob a Montanha',
        'Durmak trocou o próprio povo pelo fragmento e virou pedra e ouro. Derrote Durmak, o Rei sob a Montanha.',
        'O quarto fragmento! Pesado como uma montanha. O Cronista precisa vê-lo.',
        kill('durmak', 1), R(1500, { combat: 750, hp: 180, mining: 120 }, [['Mithril Pickaxe', 1], ['Greater Health Potion', 3]]), 'Salões de Durmak');
    q('h4_volta', 4, 'npc_rurik', 'h4_durmak', 'Quatro Fragmentos',
        'Leve o fragmento de ouro ao Cronista Aurélio, na Vila Real.',
        'Quatro. Faltam dois. E um deles está no norte gelado, onde ninguém vai por vontade própria.',
        talk('npc_aurelio'), R(400, { combat: 140 }), 'Vila Real');
    // secundárias do noroeste
    q('h4s_minerio', null, 'npc_brom', null, 'Minério das Colinas',
        'As colinas têm ferro na superfície. Minere 12 Minério de Ferro e traga para mim.',
        'Bom minério! Meu avô ficaria orgulhoso.',
        have('Iron Ore', 12), R(300, { mining: 150 }), 'Vila Alta');
    q('h4s_la', null, 'npc_rosalia', null, 'Lã para o Inverno',
        'O inverno aqui em cima é longo. Tosquie ovelhas (derrote-as) e me traga 10 Lã.',
        'Vou tricotar blusas para a vila inteira!',
        have('Wool', 10), R(200, { crafting: 80 }, [['Cooked Mutton', 5]]), 'Vila Alta');
    q('h4s_tomos', null, 'npc_selene', null, 'Tomos Perdidos',
        'Magos sombrios carregam tomos antigos da corte. Traga 3 Tomo Sombrio e eu decifro o que diz sobre a coroa.',
        'Aqui diz: "seis pedras, seis guardiões, uma coroa". Você já sabe o resto.',
        have('Dark Tome', 3), R(500, { magic: 200 }, [['Fire Rune', 50]]), 'Vila Alta');
    q('h4s_bandidos', null, 'npc_tiburcio', null, 'Pedágio Ilegal',
        'Bandidos cobram pedágio nas Colinas Enevoadas. Derrote 6 Bandidos das Colinas.',
        'Agora quem cobra pedágio sou eu. Brincadeira!',
        kill('bandido_colinas', 6), R(300, { combat: 150 }), 'Colinas Enevoadas');
    q('h4s_ovelhas', null, 'npc_venancio', null, 'Bodes Bravos',
        'Os bodes montanheses estão derrubando minhas cercas. Derrote 5 Bodes Monteses.',
        'Minhas ovelhas agradecem. Méééé.',
        kill('bode_montes', 5), R(220, { combat: 110 }), 'Colinas Enevoadas');

    /* ---------------- Capítulo 5: O Norte Silencioso ---------------- */
    q('h5_inicio', 5, 'npc_aurelio', 'h4_volta', 'O Norte Silencioso',
        'O quinto fragmento está com Hálvora, a Rainha Gélida. Saia pelo norte do Oásis de Lahur, siga a Rota da Caravana, a Estepe e a Tundra até Invernia. Fale com a Jarl Bjorna.',
        'Um sulista na minha cidade! Se o Cronista te mandou, você deve ser duro de matar.',
        talk('npc_bjorna'), R(200, { combat: 70 }), 'Invernia, a oeste da Tundra dos Uivos');
    q('h5_lobos', 5, 'npc_bjorna', 'h5_inicio', 'Uivos na Tundra',
        'Os Lobos Uivantes cercam a cidade toda noite. Derrote 8 deles.',
        'Silêncio, finalmente. Mas não por muito tempo.',
        kill('lobo_uivante', 8), R(480, { combat: 240 }), 'Tundra dos Uivos');
    q('h5_yeti', 5, 'npc_bjorna', 'h5_lobos', 'O Yeti',
        'Os lobos fugiam dos Yetis. Eles nunca desciam tanto. Derrote 3 Yetis na tundra.',
        'Um herói de verdade! O Skald Eirik vai querer cantar sobre isso.',
        kill('yeti', 3), R(650, { combat: 320 }, [['Steel Body', 1]]), 'Tundra dos Uivos');
    q('h5_lago', 5, 'npc_eirik', 'h5_yeti', 'A Canção do Lago',
        'O Lago Congelado, ao norte da cidade, começou a cantar. Os espíritos dele estão bravos. Derrote 6 Espíritos do Lago e a canção acaba.',
        'Agora eu entendi a canção: "a Rainha dorme nos picos e sonha com o sol apagado".',
        kill('espirito_lago', 6), R(600, { combat: 300 }), 'Lago Congelado');
    q('h5_nils', 5, 'npc_eirik', 'h5_lago', 'O Explorador dos Picos',
        'O Explorador Nils conhece o caminho dos Picos de Cristal, ao norte do lago. Ele acampa no pé da montanha.',
        'Você quer subir até a caverna da Rainha? Gostei de você. Vamos planejar.',
        talk('npc_nils'), R(200, { combat: 60 }), 'Picos de Cristal');
    q('h5_serpes', 5, 'npc_nils', 'h5_nils', 'Serpes de Gelo',
        'As Serpes de Gelo vigiam a entrada da caverna. Derrote 4 Serpes de Gelo.',
        'A entrada está livre. Lá dentro é mais frio do que a morte.',
        kill('serpe_gelo', 4), R(800, { combat: 400 }), 'Picos de Cristal');
    q('h5_halvora', 5, 'npc_nils', 'h5_serpes', 'A Rainha Gélida',
        'Hálvora congelou o próprio coração para guardar o fragmento. Entre na Caverna da Rainha Gélida e derrote Hálvora.',
        'O quinto fragmento, frio como gelo e brilhante como estrela! Corra até o Cronista.',
        kill('halvora', 1), R(1800, { combat: 900, magic: 150, hp: 200 }, [['Mystic Hat', 1], ['Greater Health Potion', 4]]), 'Caverna da Rainha Gélida');
    q('h5_volta', 5, 'npc_nils', 'h5_halvora', 'Cinco Fragmentos',
        'Leve o fragmento gelado ao Cronista Aurélio, na Vila Real.',
        'Cinco... e uma péssima notícia: a Ordem já tem o sexto. Vesperina está em Corvália.',
        talk('npc_aurelio'), R(450, { combat: 160 }), 'Vila Real');
    // secundárias do norte
    q('h5s_chacais', null, 'npc_leila', null, 'Chacais na Rota',
        'Os chacais seguem minha caravana desde o oásis. Derrote 6 Chacais.',
        'Agora o sal chega ao norte inteiro!',
        kill('chacal', 6), R(220, { combat: 110 }), 'Rota da Caravana');
    q('h5s_estepe', null, 'npc_temur', null, 'Lobos da Estepe',
        'Os Lobos da Estepe estão rondando meu rebanho. Derrote 6.',
        'O vento voltou ao normal. As ovelhas também.',
        kill('lobo_estepe', 6), R(320, { combat: 160 }), 'Estepe Ventosa');
    q('h5s_mithril', null, 'npc_sigrid', null, 'Mithril do Norte',
        'Para forjar lâminas que aguentam o frio preciso de 2 Barra de Mithril (1 minério + 3 carvão na fornalha).',
        'Lâminas para a guarda inteira. Toma uma para você!',
        have('Mithril Bar', 2), R(900, { smithing: 400 }, [['Mithril Sword', 1]]), 'Invernia');
    q('h5s_gelo', null, 'npc_torvald', null, 'Peixe-do-Gelo',
        'Faça um buraco no gelo (os pontos de pesca do lago da cidade) e traga 6 Peixe-do-Gelo Cozido.',
        'É o melhor peixe do mundo. Não discuta.',
        have('Peixe-do-Gelo Cozido', 6), R(300, { fishing: 150, cooking: 80 }, [['Isca Brilhante', 15]]), 'Invernia');
    q('h5s_hella', null, 'npc_hella', null, 'Poções para o Frio',
        'Os caçadores voltam da tundra congelados. Preciso de 4 Poção de Vida Maior (Greater Health Potion).',
        'Vão salvar muitas vidas. Que o fogo te aqueça.',
        have('Greater Health Potion', 4), R(700, { alchemy: 250 }), 'Invernia');
    q('h5s_ake', null, 'npc_ake', null, 'Gosmas no Gelo',
        'Gosmas geladas entopem meus buracos de pesca. Derrote 6 Gosmas Geladas.',
        'Agora sim, dá para pescar!',
        kill('gosma_gelada', 6), R(450, { combat: 220 }), 'Lago Congelado');
    q('h5s_geleira', null, 'npc_freya', null, 'Gelo Vivo',
        'Os Elementais de Gelo da Geleira Azul congelam quem tenta passar para o Vale de Hrimgar. Derrote 6.',
        'Hidromel quente para o herói! Por conta da casa.',
        kill('elemental_gelo', 6), R(600, { combat: 300 }), 'Geleira Azul');

    /* ---------------- Capítulo 6: A Noite de Corvália ---------------- */
    q('h6_inicio', 6, 'npc_aurelio', 'h5_volta', 'A Noite de Corvália',
        'Vesperina está no Solar Carmesim, perto de Corvália. Desça a Estrada Sombria, passe o Cemitério das Brumas e a Charneca dos Corvos. Procure o Prefeito Edmundo Gris.',
        'O Cronista te mandou? Graças. Corvália não aguenta mais uma noite.',
        talk('npc_edmundo'), R(250, { combat: 80 }), 'Corvália, ao sul da Charneca dos Corvos');
    q('h6_corvos', 6, 'npc_edmundo', 'h6_inicio', 'Corvos Carniceiros',
        'Os corvos são os olhos de Vesperina. Enquanto eles voarem, ela vê tudo. Derrote 10 Corvos Carniceiros na charneca.',
        'O céu ficou limpo. Agora ela está cega por aqui.',
        kill('corvo_carniceiro', 10), R(450, { combat: 220 }), 'Charneca dos Corvos');
    q('h6_espantalhos', 6, 'npc_livia', 'h6_corvos', 'Espantalhos Malditos',
        'Os espantalhos da charneca andam à noite. Derrote 6 Espantalhos Malditos.',
        'Palha e maldade. Mas agora é só palha.',
        kill('espantalho', 6), R(500, { combat: 250 }), 'Charneca dos Corvos');
    q('h6_agua', 6, 'npc_bartolomeu', 'h6_corvos', 'Água Benta',
        'Para entrar no solar você precisa de proteção. Traga 4 Poção de Vida e eu as abençoo.',
        'Abençoadas. Que a luz vá com você.',
        have('Health Potion', 4), R(300, { prayer: 150 }, [['Greater Health Potion', 4]]), 'Corvália');
    q('h6_lobisomem', 6, 'npc_livia', 'h6_espantalhos', 'Lua Cheia',
        'No Bosque Morto, a leste da cidade, há lobisomens. Eles guardam o caminho do solar. Derrote 2 Lobisomens.',
        'O caminho do solar está aberto. Agora é com você.',
        kill('lobisomem', 2), R(700, { combat: 350 }), 'Bosque Morto');
    q('h6_servos', 6, 'npc_livia', 'h6_lobisomem', 'As Portas do Solar',
        'O Solar Carmesim fica no fundo do Bosque Morto. Os servos mortos guardam os corredores. Derrote 8 Servos Carmesins.',
        'Você chegou aos salões de cima. Os cavaleiros dela vêm aí.',
        kill('servo_carmesim', 8), R(900, { combat: 450 }), 'Solar Carmesim');
    q('h6_cavaleiros', 6, 'npc_livia', 'h6_servos', 'Cavaleiros Carmesins',
        'Os Cavaleiros Carmesins juraram lealdade ao Eclipse. Derrote 4 deles e Vesperina fica sozinha.',
        'Ela está sozinha. Termine isso.',
        kill('cavaleiro_carmesim', 4), R(1000, { combat: 500 }), 'Solar Carmesim');
    q('h6_vesperina', 6, 'npc_livia', 'h6_cavaleiros', 'Vesperina, Senhora do Eclipse',
        'Vesperina tem o sexto fragmento e quer apagar o sol. Derrote Vesperina no salão do trono do Solar Carmesim.',
        'Ela caiu! O sexto fragmento é seu. Mas o que foi aquilo que ela disse, sobre olhar para baixo? Leve tudo ao Cronista.',
        kill('vesperina', 1), R(2500, { combat: 1200, magic: 200, hp: 250 }, [['Amulet of Warding', 1], ['Greater Health Potion', 5]]), 'Solar Carmesim');
    q('h6_coroa', 6, 'npc_livia', 'h6_vesperina', 'A Coroa Restaurada',
        'Os seis fragmentos estão com você. Leve-os ao Cronista Aurélio, na Vila Real, para que a coroa volte a ser uma só.',
        'Seis fragmentos, uma coroa. A tranca está fechada de novo, por enquanto. Vesperina passou a vida com medo de alguma coisa lá embaixo, e eu quero saber o quê. De onde vieram estas pedras? Dizem que em Solaris ainda há quem lembre.',
        talk('npc_aurelio'), R(3000, { combat: 800, hp: 300 }, [['Soul Gem', 2], ['Dragonscale Helmet', 1]]), 'Vila Real');
    // secundárias de Corvália
    q('h6s_ecto', null, 'npc_morgana', null, 'Ectoplasma Fresco',
        'Minhas melhores poções levam ectoplasma. Traga 6 Ectoplasma (fantasmas e almas penadas deixam cair).',
        'Fresquinho! Vou fazer maravilhas com isso.',
        have('Ectoplasm', 6), R(400, { alchemy: 150, magic: 60 }, [['Mana Potion', 3]]), 'Corvália');
    q('h6s_ossos', null, 'npc_silas', null, 'Ossos em Paz',
        'Os mortos andando deixaram ossos espalhados pela charneca. Traga 15 Ossos para eu enterrar direito.',
        'Agora eles descansam. Espero.',
        have('Bones', 15), R(250, { prayer: 120 }), 'Corvália');
    q('h6s_ofelia', null, 'npc_ofelia', null, 'O Lobo que Levou meu Marido',
        'Os Lobos Sarnentos da charneca levaram meu marido. Derrote 6 deles. É o que me resta.',
        'Obrigada. Pelo menos agora ninguém mais vai sofrer como eu.',
        kill('lobo_sarnento', 6), R(350, { combat: 170 }, [['Wolf Hood', 1]]), 'Charneca dos Corvos');
    q('h6s_aranhas', null, 'npc_celeste', null, 'Teias de Névoa',
        'A seda das Aranhas da Névoa vale ouro em Corvália. Derrote 6 delas no Bosque Morto.',
        'Que negócio! Volte sempre que quiser.',
        kill('aranha_nevoa', 6), R(500, { combat: 250 }), 'Bosque Morto');
    q('h6s_arvores', null, 'npc_ambrosio', null, 'Árvores Sombrias',
        'Preciso de lenha para a taverna, mas as árvores do bosque agora andam e mordem. Derrote 3 Árvores Sombrias.',
        'Lenha que não foge. Perfeito.',
        kill('arvore_sombria', 3), R(500, { combat: 250, woodcutting: 80 }), 'Bosque Morto');

    function install() {
        if (!window.Quests || !Quests.add) return false;
        L.forEach((x) => Quests.add(x));
        return true;
    }
    if (!install()) window.addEventListener('load', install);
    window.Story = { CHAPTERS, QUESTS: L, list: (ch) => L.filter((x) => x.story && (ch === undefined || x.ch === ch)), version: 1 };
})();
