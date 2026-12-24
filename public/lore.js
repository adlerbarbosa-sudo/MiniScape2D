/* MiniScape 2D — LORE: os seis livros da história. O documento completo é o GDD da lore; aqui fica o que o jogo usa.
   A verdade por trás de tudo: as seis pedras da coroa são brasas do sol apagado de Solaris e trancam o Abismo. A coroa cobra em memória: quem a usa é esquecido.
   • BOOKS: livros e capítulos na ordem do Diário (hub.js, aba História). Os livros 1 e 2 e o começo do 4 usam missões que já existiam (quests.js, story.js, castles.js).
   • Missões novas: livros 3 (sol), 4 (rei), 5 (dragao) e 6 (noite). `req` aceita lista: todas precisam estar concluídas. `lvl` = nível de combate mínimo.
   • TALK: a fala de um morador muda depois que o jogador conclui uma missão. SCENES: legenda na tela ao derrotar um chefe da história ou fechar um livro.
   • fix(): troca nomes e textos antigos gravados no mundo salvo, só quando o texto ainda é o original (o que o admin mudou no Dev fica).
   Precisa carregar depois de quests.js, story.js e castles.js. */
(function () {
    'use strict';
    if (!window.Quests || !window.Story) return;
    const L = [];
    const kill = (mob, qty) => ({ type: 'kill', mob, qty: qty || 1 }), have = (item, qty) => ({ type: 'have', item, qty }), talk = (npc) => ({ type: 'talk', npc });
    const GHP = 'Greater Health Potion';
    // recompensa pelo nível da missão: recado paga pouco, tarefa paga o normal, chefe paga o dobro
    function reward(lvl, obj, boss, items) { const k = obj.type === 'talk' ? 0.35 : boss ? 2 : 1, r = { coins: Math.round(lvl * 34 * k / 10) * 10, xp: { combat: Math.round(lvl * 12 * k / 10) * 10 } }; if (boss) r.xp.hp = Math.round(lvl * 3 / 10) * 10; if (items) r.items = items; return r; }
    let book = '', ch = 0, chName = '', prev = null;
    const chapter = (b, c, name) => { if (b !== book) prev = null; book = b; ch = c; chName = name; };
    // q(id, quem dá, nível, título, pedido, agradecimento, objetivo, onde, {boss, items, req})
    function q(id, giver, lvl, title, intro, done, obj, where, o) {
        o = o || {}; const x = { id, giver, lvl, title, intro, done, obj, where, reward: reward(lvl, obj, o.boss, o.items), story: book, ch, chName }, req = o.req || prev;
        if (req) x.req = req; L.push(x); prev = id;
    }

    /* ==================== LIVRO 3: O SOL QUE SE APAGOU ==================== de onde vieram as pedras? */
    chapter('sol', 30, 'Livro 3: O Sol que se Apagou');
    q('n3_farinha', 'guard_npc', 7, 'Farinha que Não Chega', 'O Moleiro Tobias manda farinha toda semana. Esta semana, nada. Passe pela Mina de Pedra, siga para o leste até as Colinas Ventosas e veja se ele está bem.',
        'A guarda lembrou de mim! A farinha está pronta, mas ninguém desce a estrada. Os salteadores tomaram as colinas.', talk('moleiro_npc'), 'Colinas Ventosas, a leste da Mina de Pedra');
    q('n3_pedagio', 'moleiro_npc', 9, 'Pedágio nas Colinas', 'Eles cobram um saco de farinha por carroça. Eu só tenho uma carroça! Derrote 8 Salteadores das Colinas.',
        'A estrada respira. Mas olhe que estranho: eles não roubavam moedas. Procuravam uma pedra.', kill('ladrao_colina', 8), 'Colinas Ventosas', { items: [['Bread', 5]] });
    q('n3_pedra', 'moleiro_npc', 15, 'A Pedra Morna', 'O Capitão Dente-de-Ferro dorme abraçado com uma pedra que nunca esfria. Quem quer tanto uma pedra não quer coisa boa. Derrote-o.',
        'Ainda está quente! E ele a roubou faz meses. Isto não é carvão, amigo. Parece um pedaço de meio-dia.', kill('capitao_salteadores'), 'Colinas Ventosas', { boss: 1, items: [['Health Potion', 4]] });
    q('n3_brilho', 'moleiro_npc', 15, 'Quem Entende de Brilho', 'A Herbalista Mirta estuda tudo que brilha. Leve a pedra até ela, na Floresta dos Cogumelos.',
        'Guarde isso, guarde! A floresta inteira se virou para você. Os cogumelos crescem na direção dessa luz.', talk('herbalista_npc'), 'Floresta dos Cogumelos');
    q('n3_esporos', 'herbalista_npc', 24, 'A Rainha Debaixo do Chapéu', 'A Rainha dos Esporos engoliu uma lasca igual à sua. Desde então ela não dorme, e a floresta também não. Derrote-a.',
        'Silêncio, enfim. A lasca dela aponta para o lago, como agulha de bússola. O Pescador Caio conhece aquelas águas.', kill('rainha_esporos'), 'Floresta dos Cogumelos', { boss: 1, items: [[GHP, 1]] });
    q('n3_leviata', 'pescador_lago', 24, 'O Dono das Águas Fundas', 'Tem uma luz no fundo do lago e um bicho deitado em cima dela. Meu avô já falava desse bicho. Derrote o Leviatã do Lago.',
        'A luz subiu sozinha quando ele caiu! Tem uma cidade lá embaixo, eu vi. Uma cidade virada para um sol que não está mais no céu.', kill('serpente_lago'), 'Lago Cristalino', { boss: 1, items: [['Isca Brilhante', 20]] });
    chapter('sol', 31, 'Livro 3: O Sol que se Apagou');
    q('n3_nefri', 'pescador_lago', 27, 'Um Sol que Já se Apagou', 'A Arqueóloga Nefri compra tudo que eu tiro da rede com desenho de sol. Conte a ela o que você viu. Ela fica nas Ruínas Solares.',
        'Uma cidade no fundo do lago? Então os textos não mentem. Solaris era enorme, e aqui era só o templo.', talk('arqueologa_npc'), 'Ruínas Solares');
    q('n3_brasas', 'arqueologa_npc', 30, 'Brasas do Templo', 'Preciso comparar a sua pedra com as daqui. Traga 5 Fragmentos Solares. Os escaravelhos e os sacerdotes carregam alguns.',
        'São iguais! Mornos há mil anos. Solaris prendeu um pedaço do sol numa torre, para nunca mais ter noite. Que gente corajosa. Que gente tola.', have('Fragmento Solar', 5), 'Ruínas Solares', { items: [['Mana Potion', 4]] });
    q('n3_zelador', 'arqueologa_npc', 36, 'O Zelador', 'O Guardião Solar vigia a última sala. Ele não é mau, só cumpre a ordem de um povo que já se foi. Alguém precisa dispensá-lo. Derrote-o.',
        'Na parede dizia: "a luz acordou o que dorme embaixo, e nós apagamos o sol para que ele não subisse". Eles fizeram de propósito! O Anão Brokk, na Montanha do Trovão, fala de um cristal que viu esse dia.', kill('guardiao_solar'), 'Ruínas Solares', { boss: 1, items: [[GHP, 2]] });
    q('n3_grumak', 'ferreiro_montanha', 46, 'O Martelo de Grumak', 'A Nefri te mandou? A porta da caverna de cristal só abre com barulho grande, e o martelo está com o Rei Troll Grumak. Derrote o Grumak e deixe o martelo comigo.',
        'Ha! Que peso! Meu povo saiu dos Salões de Durmak com as mãos vazias. Hoje um anão volta a bater numa porta.', kill('rei_troll'), 'Montanha do Trovão', { boss: 1, items: [['Mithril Bar', 2]] });
    q('n3_coracao', 'ferreiro_montanha', 54, 'O Coração que Lembra', 'O cristal guarda o que viu. O maior deles, o Coração de Cristal, viu tudo. Ele não vai mostrar por bem. Derrote-o na Caverna dos Cristais.',
        'Eu vi também, no brilho dele! O sol se apagando, e seis brasas voando para seis lados. Seis, como as pedras da coroa! A torre fica na Cidadela da Tempestade. Procure o Intendente Valdric.', kill('cristal_ancestral'), 'Caverna dos Cristais', { boss: 1, items: [['Soul Gem', 1]] });
    q('n3_torre', 'intendente_cidadela', 58, 'A Torre do Sol Preso', 'Foi no alto desta cidadela que prenderam o sol. Agora o Lorde da Tempestade tenta acender a torre de novo, por ordem de um rei morto. Derrote-o antes que consiga.',
        'O raio parou. Achei uma carta com ele, assinada "Vaelor". Dizia: "acenda a luz, e ele subirá". Subirá quem?', kill('senhor_tempestade'), 'Cidadela da Tempestade', { boss: 1, items: [[GHP, 4], ['Mithril Bar', 2]] });
    q('n3_cronista', 'intendente_cidadela', 58, 'O Sol e as Seis Brasas', 'Isso é grande demais para um intendente. Leve a carta e tudo que você viu ao Cronista Aurélio, em Vila Real.',
        'Brasas de um sol... Então as pedras não enfeitam a coroa. Elas trancam o Abismo, e a coroa é a chave. Preciso me sentar.', talk('npc_aurelio'), 'praça da Vila Real');

    /* ==================== LIVRO 4: O REI ESQUECIDO ==================== quem riscou o retrato? */
    chapter('rei', 41, 'Livro 4: O Rei Esquecido');
    q('n4_retrato', 'npc_duquesa', 50, 'O Retrato Riscado', 'O senhor da guerra caiu dizendo que protegia "o rei". Que rei? Só há um retrato riscado neste castelo. A Erudita Selene, de Vila Alta, já me escreveu sobre Aldric. Fale com ela, longe daqui.',
        'A Duquesa finalmente perguntou! Todos os livros sobre Aldric foram arrancados das estantes. Todos menos os proibidos.', talk('npc_selene'), 'Vila Alta', { req: 'k_rei8' });
    q('n4_tomos', 'npc_selene', 50, 'O que Não Foi Queimado', 'Magos sombrios copiaram a crônica antes que a corte a queimasse. Traga 5 Tomos Sombrios e eu junto as páginas.',
        'Escute: "o rei usa a coroa todas as noites, para que a coisa de baixo não suba. Hoje ele me perguntou o meu nome pela terceira vez".', have('Dark Tome', 5), 'aprendizes, espectros e necromantes', { items: [['Mana Potion', 5]] });
    q('n4_biblioteca', 'npc_selene', 50, 'A Biblioteca que Guarda a Si Mesma', 'Quem escreveu isso foi Zarthul, quando ainda era o mago da corte. O diário dele está na torre, em Silvaluz. Derrote 2 Golens Arcanos para eu mandar alguém buscá-lo.',
        'Ele tentou engarrafar o tempo para desfazer aquela noite. Não era loucura no começo. Era culpa. O Arqueólogo Fausto precisa ler isto.', kill('arcane_golem', 2), 'Torre do Mago, em Silvaluz', { items: [[GHP, 2]] });
    q('n4_farao', 'npc_fausto', 50, 'O Testamento do Faraó', 'As paredes do cânion citam um sacerdote que fugiu de Solaris com um segredo: Sahr-Kal. Ele virou faraó e levou o segredo para o túmulo. Só que se levantou. Derrote-o.',
        'Está no sarcófago: "a tranca pede um guardião, e o guardião paga em memória". Aldric não era um tirano. Ele estava pagando. O norte também viu isso: fale com a Jarl Bjorna.', kill('mummy_king'), 'Ruínas de Sahr-Kal, no Oásis de Lahur', { boss: 1, items: [['Soul Gem', 1]] });
    q('n4_hrimgar', 'npc_bjorna', 52, 'O Gigante que Estava Lá', 'Hrimgar é velho o bastante para ter visto a noite da Queda. Gigante só responde a quem o derruba. Derrote-o no Vale Gelado e lembre do que ele disser.',
        '"O rei pequeno segurou a porta sozinho." Foi isso que ele disse? Então temos uma saga errada para consertar. Conte ao seu Rei.', kill('frost_giant'), 'Vale Gelado de Hrimgar', { boss: 1, items: [[GHP, 3]] });
    q('n4_ordem', 'npc_rei', 54, 'A Última Ordem', 'Há meses eu sonho com uma voz contando os dias. Agora sei de quem é. Os Guardiões da Cripta ainda cumprem a última ordem dele. Derrote 10 e abra o caminho até o trono.',
        'Quando o último caiu, a voz parou de contar. Ele sabe que você vem.', kill('crypt_knight', 10), 'Catacumba do Rei Esquecido', { items: [['Guard Potion', 3]] });
    q('n4_aldric', 'npc_rei', 55, 'Qual Era o Meu Nome?', 'Ele reinou neste salão, e nós riscamos até a lembrança dele. Vá até a cripta e dê descanso ao Rei Esquecido. Se ele perguntar alguma coisa, responda.',
        'Ele perguntou o próprio nome... E foi ele quem riscou o retrato, não foi? Olhou para o quadro e não conheceu o rosto. Quando a coroa estiver inteira, volte aqui.', kill('forgotten_king'), 'Catacumba do Rei Esquecido', { boss: 1, items: [['Soul Gem', 2], [GHP, 4]] });
    q('n4_nome', 'npc_rei', 60, 'O Nome de Volta', 'O Cronista me trouxe a coroa com as seis pedras. Eu não vou colocá-la. Vá até a Duquesa Amélia, diante do retrato, e diga em voz alta o nome dele.',
        'Aldric. Rei Aldric, meu tataravô. Achei o nome no verso da moldura, com a letra dele: "para eu não esquecer". Obrigada por lembrar por nós.', talk('npc_duquesa'), 'Castelo Real', { req: ['n4_aldric', 'h6_coroa'], items: [['Soul Gem', 1]] });

    /* ==================== LIVRO 5: O SANGUE DO DRAGÃO ==================== dá para matar o que não morre? */
    chapter('dragao', 50, 'Livro 5: O Sangue do Dragão');
    q('n5_cranio', 'npc_guardiao', 60, 'Os Olhos do Crânio', 'O altar lá embaixo ficou quente, e eu guardo esta porta há vinte anos. Pergunte à Tesoureira Firmina se alguma coisa mudou na sala do tesouro.',
        'Mudou, sim. Os olhos do crânio de Kharzul acenderam. Eu cobri com um pano. O pano queimou.', talk('npc_tesoureira'), 'Sala do Tesouro, no castelo', { req: 'n4_aldric' });
    q('n5_ossos', 'npc_guardiao', 60, 'Ossos em Chamas', 'Sir Aldren matou o corpo do dragão. A alma voltou ao ninho e vem juntando fogo desde então. Os Esqueletos de Brasa são a lenha dela. Derrote 10.',
        'O altar esfriou um dedo. É pouco, mas prova que estamos no caminho certo.', kill('ember_skeleton', 10), 'Vulcão Brasa-Viva', { items: [['Strength Potion', 2]] });
    q('n5_escamas', 'npc_guardiao', 60, 'Escama por Escama', 'Fogo de dragão não atravessa escama de dragão. Traga 10 Escamas de Dragão, e a forja do castelo faz o resto.',
        'Aldren levou um escudo comum. Você não vai cometer o mesmo erro. Fique com isto.', have('Dragon Scale', 10), 'dragonetes, serpes e dragões', { items: [['Dragonscale Shield', 1]] });
    q('n5_porta', 'npc_guardiao', 60, 'A Porta da Cratera', 'Dois Golens de Lava fecharam a descida do ninho. Pedra derretida não negocia. Derrote os 2.',
        'O caminho abriu. Agora escute: lá embaixo há filhotes que já cospem fogo como adultos.', kill('lava_golem', 2), 'Vulcão Brasa-Viva', { items: [[GHP, 4]] });
    q('n5_jovens', 'npc_guardiao', 62, 'Os que Aprendem Rápido', 'Kharzul ensina os Dragões Jovens a odiar quem bebeu da chama. Derrote 3, antes que a lição termine.',
        'Quem bebeu da chama... Sim, houve gente que bebeu, no Pacto do Fogo. O norte guarda essa história. O Explorador Nils sabe onde.', kill('drake', 3), 'Ninho do Dragão Negro', { items: [[GHP, 4]] });
    q('n5_primas', 'npc_nils', 62, 'As Primas do Frio', 'As Serpes Ancestrais estavam vivas no dia do Pacto. Cada uma guarda um pedaço da lembrança no gelo. Derrote 3 e leia o que derreter.',
        '"O fogo dado não volta sozinho." É isso! Kharzul só morre se quem o enfrenta não tiver medo de queimar. Leve essa frase a Sir Ulrico.', kill('serpe_ancestral', 3), 'Caverna da Rainha Gélida', { items: [['Guard Potion', 3]] });
    q('n5_kharzul', 'npc_guardiao', 78, 'A Fera se Levantou', 'Não vá sozinho. Junte um grupo, coma bem e leve poções. Kharzul quer de volta a chama que os homens beberam. Mostre que ela já tem dono. Derrote o Dragão Negro.',
        'O altar se acalmou. E a Firmina veio correndo: os olhos do crânio se fecharam. Acabou, depois de tantos anos.', kill('black_dragon'), 'Ninho do Dragão Negro, em grupo', { boss: 1, items: [['Soul Gem', 3], ['Dragonscale Body', 1]] });
    q('n5_aldren', 'npc_guardiao', 78, 'Aldren Descansa', 'Conte ao Rei Teodoro. Durante muito tempo, este castelo fingiu que a história de Aldren tinha um final feliz.',
        'Hoje o sino tocou uma vez por Sir Aldren e outra por você. O quadro da galeria não mente mais.', talk('npc_rei'), 'salão do trono, no castelo', { items: [['Soul Gem', 1]] });

    /* ==================== LIVRO 6: A NOITE DE BAIXO ==================== Vesperina tinha razão? */
    chapter('noite', 60, 'Livro 6: A Noite de Baixo');
    q('n6_baixo', 'npc_aurelio', 56, 'Olhe para Baixo', '"Agora olhe para baixo." Foi o que Vesperina disse, e a carta de Solaris tem o nome de Vaelor, o rei das Terras Sombrias. O buraco do Abismo é lá. A Capitã Marlene faz a travessia, no estaleiro ao sul do Porto de Marés.',
        'O Cronista paga a passagem? Então suba. Lá, procure a Elara, no acampamento da praia. Ela sobreviveu sozinha. Ouça o que ela disser.', talk('capita_marlene'), 'Estaleiro, ao sul do Porto de Marés', { req: ['h6_coroa', 'n3_cronista'] });
    q('n6_vorgan', 'sobrevivente_elara', 56, 'O Primeiro Guardião', 'Toda noite o Capitão Vorgan chama uma pedra que perdeu no mar. Sal-Negro a tirou do navio dele, não foi? Derrote Vorgan e diga que a pedra está segura.',
        'Ele soltou o leme. Mil anos agarrado naquilo. Siga para o Pântano Negro: o Eremita Oswin conhece o caminho seco.', kill('capitao_afogado'), 'Costa de Ossos', { boss: 1, items: [[GHP, 4]] });
    q('n6_hidra', 'eremita_oswin', 62, 'O Lodo Vale Ouro', 'O lodo preto vem de baixo e deixa os bichos enormes. A Hidra do Brejo bebeu demais. Derrote-a, ou ninguém passa.',
        'Cortou todas as cabeças? Bom. Na Floresta Murcha, ache o Caçador Dren antes que os lobos achem você.', kill('hidra_brejo'), 'Pântano Negro', { boss: 1, items: [['Strength Potion', 3]] });
    q('n6_mortalha', 'cacador_dren', 66, 'Já Foi um Guardião', 'O Ent Ancião Mortalha cuidava desta mata. O Abismo entrou pela raiz e hoje ele cuida só da morte dela. Derrote-o. Ele pediria isso, se ainda soubesse pedir.',
        'Nasceu um broto verde onde ele caiu. É o primeiro que vejo aqui. O Coveiro Ambrose vai querer saber disso, no Cemitério dos Reis.', kill('ent_mortalha'), 'Floresta Murcha', { boss: 1, items: [[GHP, 4]] });
    q('n6_juramento', 'coveiro_ambrose', 66, 'O Juramento Vazio', 'Um broto? Aqui? Então ainda dá tempo. Os Cavaleiros Caídos juraram servir Vaelor até a morte, e ele acabou com a morte. Derrote 10 e solte essa gente do juramento.',
        'Enterrei os dez. Ficaram enterrados! Você não sabe a alegria que isso me dá.', kill('cavaleiro_caido', 10), 'Cemitério dos Reis', { items: [['Guard Potion', 3]] });
    q('n6_isolde', 'coveiro_ambrose', 68, 'O Grito de Isolde', 'A Rainha Isolde implorou que Vaelor deixasse os mortos em paz. Ele não deixou nem ela. O grito é o mesmo pedido, toda noite. Derrote-a e atenda ao pedido.',
        'Que silêncio bonito. Agora a fortaleza: o Intendente Kael vende para o Lorde, mas também vende segredos.', kill('rainha_banshee'), 'Cemitério dos Reis', { boss: 1, items: [['Soul Gem', 1]] });
    chapter('noite', 61, 'Livro 6: A Noite de Baixo');
    q('n6_nome', 'intendente_kael', 72, 'O Nome Roubado', 'Quer um segredo? O Lorde não se chama Kharzul. É um homem que bebeu da chama e roubou o nome do dragão. Quem rouba um nome tem medo de perdê-lo. Derrote-o, e o segredo sai de graça.',
        'Gritou o nome verdadeiro no fim? Ninguém escutou. Que castigo... A Vulcanóloga Pyra espera na cratera. O chão de lá anda nervoso.', kill('lorde_kharzul'), 'Fortaleza de Obsidiana', { boss: 1, items: [['Soul Gem', 1], [GHP, 4]] });
    q('n6_ignaros', 'vulcanologo_pyra', 74, 'Fogo que Não Obedece', 'Ignaros dormia em cima da rachadura e, sem querer, ajudava a tapá-la. Vaelor o acordou. Agora ele se debate e abre mais o buraco. Derrote o Dragão das Cinzas.',
        'O tremor parou. Mas dá para ouvir gente rezando lá embaixo. O Coveiro Ambrose conhece a entrada da cripta.', kill('dragao_cinzas'), 'Cratera de Cinzas', { boss: 1, items: [['Soul Gem', 1], [GHP, 4]] });
    q('n6_cultistas', 'coveiro_ambrose', 74, 'Os que Rezam para Baixo', 'Os Cultistas do Abismo guardam a porta da cripta. Eles não querem poder. Querem que acabe. Derrote 5, e a porta fica sem reza.',
        'Sabe quem ensinou a Ordem do Eclipse a temer a luz? Vaelor. Vesperina passou a vida obedecendo a um sussurro dele.', kill('cultista_morto', 5), 'Cemitério dos Reis', { items: [['Strength Potion', 3]] });
    q('n6_vaelor', 'coveiro_ambrose', 78, 'O Último Rei', 'Vaelor quer a noite completa. Na noite completa, os mortos andam sozinhos, e só ele sabe mandá-los parar. Desça à Cripta Abissal e termine o reinado dele.',
        'Eles se deitaram. Todos, de uma vez, como quem termina um dia de trabalho. Vá para casa. Alguém precisa escrever isso.', kill('rei_lich_vaelor'), 'Cripta Abissal, no Cemitério dos Reis', { boss: 1, items: [['Soul Gem', 3], [GHP, 6]] });
    q('n6_pagina', 'coveiro_ambrose', 78, 'A Última Página', 'Existe um cronista na sua terra, não existe? Conte tudo a ele. Inclusive os nomes. Principalmente os nomes.',
        'Quarenta anos escrevendo, e a última página é esta. Só que a tranca ainda pede um guardião. E o Rei já sabe disso.', talk('npc_aurelio'), 'praça da Vila Real');
    q('n6_povos', 'npc_aurelio', 78, 'Seis Pedras, Seis Povos', 'Se Teodoro puser a coroa, ela fecha o Abismo, e um dia ninguém lembrará dele. Ele mandou chamar você antes de decidir. Vá ao castelo.',
        'Uma cabeça só não aguenta esse peso. Aldric provou isso. Então ninguém vai usar a coroa. Cada povo leva uma pedra, e todos seguram a porta juntos. Você me ensinou isso, andando de um lado a outro deste reino.', talk('npc_rei'), 'salão do trono, no castelo', { items: [['Soul Gem', 3]] });

    /* ==================== LIVROS E CAPÍTULOS ==================== */
    const C = (c, name, title, where, lvl, ids) => ({ ch: c, name, title, where, lvl, ids });
    const BOOKS = [
        { n: 1, id: 'passos', title: 'Primeiros Passos', start: 'Comece com o Guarda Real, em Aldeburgo.', chapters: [
            C(10, 'Capítulo 1', 'A Vila e o Dragão', 'Aldeburgo, Mina de Pedra, Covil do Dragão', '1-40', ['q_goblins', 'q_orcs', 'q_troll', 'q_dragon']),
            C(11, 'Capítulo 2', 'O Rei sem Coroa', 'Aldeburgo, Catacumbas Esquecidas', '5-48', ['q_bars', 'q_steel', 'q_cata', 'q_lich'])] },
        { n: 2, id: 'coroa', title: 'A Coroa Partida', start: 'Comece com o Cronista Aurélio, na praça da Vila Real.', chapters: Story.CHAPTERS },
        { n: 3, id: 'sol', title: 'O Sol que se Apagou', start: 'Comece com o Guarda Real, em Aldeburgo.', chapters: [
            C(30, 'Capítulo 1', 'A Pedra Morna', 'Colinas Ventosas, Floresta dos Cogumelos, Lago Cristalino', '7-24'), C(31, 'Capítulo 2', 'A Torre do Sol Preso', 'Ruínas Solares, Montanha do Trovão, Cidadela da Tempestade', '27-58')] },
        { n: 4, id: 'rei', title: 'O Rei Esquecido', start: 'Comece com o Pajem Tomé, em Vila Real.', chapters: [
            C(40, 'Capítulo 1', 'A Serviço do Rei', 'Castelo Real, Cemitério das Brumas, Fortaleza de Morthak', '10-58', ['k_convite', 'k_rei1', 'k_rei2', 'k_rei3', 'k_rei4', 'k_rei5', 'k_rei6', 'k_rei7', 'k_rei8']),
            C(41, 'Capítulo 2', 'O Nome Riscado', 'Vila Alta, Ruínas de Sahr-Kal, Vale Gelado, Catacumba do Rei', '50-60')] },
        { n: 5, id: 'dragao', title: 'O Sangue do Dragão', start: 'Comece com Sir Ulrico, na Sala do Tesouro.', chapters: [C(50, 'Capítulo único', 'A Fera se Levantou', 'Vulcão Brasa-Viva, Ninho do Dragão Negro', '60-78')] },
        { n: 6, id: 'noite', title: 'A Noite de Baixo', start: 'Abre quando os livros 2 e 3 terminam.', chapters: [
            C(60, 'Capítulo 1', 'A Terra dos Mortos', 'Costa de Ossos, Pântano Negro, Floresta Murcha, Cemitério dos Reis', '56-68'), C(61, 'Capítulo 2', 'O Último Rei', 'Fortaleza de Obsidiana, Cratera de Cinzas, Cripta Abissal', '72-78')] }
    ];
    L.forEach((x) => Quests.add(x));
    Story.BOOKS = BOOKS; Story.LORE = L;
    Story.quests = (c) => (c.ids ? c.ids.map(Quests.byId).filter(Boolean) : c.ch < 10 ? Story.list(c.ch) : L.filter((x) => x.ch === c.ch));

    /* ==================== CENAS ==================== [missão, 'killed' (o chefe cai) ou 'done' (entregou), quem fala, texto] */
    const SCENES = [
        ['q_lich', 'killed', 'Lich Rei Ossian', 'Trezentos anos sem coroa... e quem a usa agora?'],
        ['k_rei8', 'killed', 'Morthak', 'A última ordem... era proteger o rei. Do reino inteiro, se preciso.'],
        ['h6_vesperina', 'killed', 'Vesperina', 'Você juntou as seis por mim. Agora olhe para baixo.'],
        ['n3_torre', 'killed', 'Lorde da Tempestade', 'Ele não quer o sol. Quer o que vem atrás da luz.'],
        ['n4_aldric', 'killed', 'Rei Esquecido', 'Eu segurei a porta... todas as noites. Diga-me, viajante: qual era o meu nome?'],
        ['n4_nome', 'done', 'O retrato', 'Por um instante, o rosto riscado parece sorrir. O nome voltou ao quadro: Aldric.'],
        ['n5_kharzul', 'killed', 'Kharzul', 'O fogo dado... não volta sozinho. Guardem-no bem, ladrões pequenos.'],
        ['n6_nome', 'killed', 'Lorde Kharzul', 'Não me chame assim! Eu tinha outro nome. Eu tinha...'],
        ['n6_vaelor', 'killed', 'Rei Lich Vaelor', 'Tolos. Sem mim, quem vai mandar os mortos pararem? ... Ah. Eles já pararam.'],
        ['n6_povos', 'done', 'Fim da história', 'O Rei desfez a coroa. Seis pedras, seis povos, e uma porta que ninguém mais precisa segurar sozinho.']
    ];
    let line = [], showing = 0;
    function scene(who, text) {
        line.push([who, text]); if (!showing) next();
    }
    function next() {
        const s = line.shift(), host = document.getElementById('game-container') || document.body; let el = document.getElementById('lore-scene');
        if (!s) { showing = 0; if (el) el.classList.remove('on'); return; }
        if (!el) {
            const st = document.createElement('style'); st.textContent = '#lore-scene{position:absolute;left:50%;bottom:24%;transform:translate(-50%,8px);width:min(520px,86%);box-sizing:border-box;padding:12px 18px;background:rgba(20,12,8,.92);border:2px solid #c9a24a;border-radius:6px;color:#f0e2bd;text-align:center;font:1rem/1.45 "Palatino Linotype",Georgia,serif;opacity:0;pointer-events:none;transition:opacity .5s,transform .5s;z-index:60}#lore-scene.on{opacity:1;transform:translate(-50%,0)}#lore-scene b{display:block;color:#ffd98a;margin-bottom:3px}@media (max-height:480px){#lore-scene{bottom:auto;top:43%;font-size:.86rem;padding:8px 12px;width:min(420px,60%)}}';
            document.head.appendChild(st); el = document.createElement('div'); el.id = 'lore-scene'; el.setAttribute('role', 'status'); host.appendChild(el);
        }
        el.textContent = ''; const b = document.createElement('b'); b.textContent = s[0]; el.append(b, s[1]); void el.offsetWidth; el.classList.add('on');
        showing = setTimeout(next, 4500 + s[1].length * 45);
    }
    window.addEventListener('ms-quest', (e) => { const d = e.detail || {}; SCENES.forEach((s) => { if (s[0] === d.id && s[1] === d.what) scene(s[2], s[3]); }); });

    /* ==================== FALAS QUE MUDAM ==================== [quem, missão concluída, fala]; vale a última da lista que já aconteceu */
    const TALK = [
        ['npc_marina', 'h1_lenha', 'O farol está aceso, e eu durmo com um olho nele. Obrigada, de novo.'],
        ['npc_jacira', 'h2_ixara', 'A selva respira fundo outra vez. Você ouve? É assim que ela agradece.'],
        ['npc_nadira', 'h3_zahrak', 'Três caravanas chegaram esta semana! Já nem lembrava como era contar camelos.'],
        ['npc_brom', 'h4_durmak', 'Meu avô cavou para Durmak e nunca foi pago. Você acertou a conta por ele.'],
        ['npc_bjorna', 'h5_halvora', 'O frio agora é só frio. Com isso, Invernia sabe lidar.'],
        ['npc_edmundo', 'h6_vesperina', 'O sol nasceu em Corvália! Metade da cidade saiu de casa só para olhar.'],
        ['npc_aurelio', 'h6_coroa', 'A coroa está inteira, e eu durmo pior do que antes. De onde vieram essas pedras?'],
        ['npc_aurelio', 'n3_cronista', 'Brasas de um sol apagado. Reli minhas crônicas, e estava tudo lá, escrito como lenda.'],
        ['npc_aurelio', 'n6_povos', 'Acabei a crônica. Agora começo outra, e o seu nome está na primeira linha.'],
        ['npc_rei', 'k_rei8', 'As estradas estão seguras, mas eu durmo mal. Há uma voz contando os dias.'],
        ['npc_rei', 'n4_aldric', 'Dormi a noite inteira, pela primeira vez em meses. Descanse, velho rei.'],
        ['npc_rei', 'n6_povos', 'Elfos, anões, orcs e homens na mesma mesa! O banquete durou três dias. A porta está bem guardada.'],
        ['npc_princesa', 'n4_aldric', 'Papai dormia dizendo "Aldric". Agora ele ronca. Prefiro assim.'],
        ['npc_princesa', 'n6_povos', 'Papai me deixou viajar! Vou levar a pedra dos elfos para a Nimwe, eu mesma.'],
        ['npc_principe', 'n6_povos', 'Um dia tudo isto vai ser meu, e não vou precisar usar aquela coroa. Que alívio.'],
        ['npc_conselheiro', 'n4_aldric', 'Os conselheiros guardaram esse segredo por cento e vinte e cinco anos. Eu devia ter contado ao Rei.'],
        ['npc_duquesa', 'n4_nome', 'Mandei limpar o quadro. Ele tem os meus olhos, já reparou?'],
        ['npc_sombra', 'h6_vesperina', 'Li o Tomo do Eclipse. Ela não mentia em tudo. É isso que me preocupa.'],
        ['npc_guardiao', 'n5_kharzul', 'O altar está calmo. Quem descer agora desce por vontade própria, não porque foi chamado.'],
        ['npc_tesoureira', 'n5_kharzul', 'Os olhos do crânio se fecharam. Já posso tirar o pó dele sem rezar antes.'],
        ['npc_selene', 'n4_nome', 'Devolvi Aldric às estantes. Ficou entre Violante e Rosamund, onde sempre devia ter estado.'],
        ['arqueologa_npc', 'n3_zelador', 'Eles apagaram o próprio sol para salvar gente que nem tinha nascido. Pense nisso quando reclamar do escuro.'],
        ['coveiro_ambrose', 'n6_vaelor', 'Enterrei todos, com nome e tudo. Acho que vou plantar umas flores.'],
        ['sobrevivente_elara', 'n6_vaelor', 'As noites ficaram quietas. Quase dá para chamar isto aqui de praia.']
    ];
    const talkOf = (key) => { let t = null; TALK.forEach((x) => { if (x[0] === key && Quests.done(x[1])) t = x[2]; }); return t; };

    /* legenda de quadros e peças do castelo depois da história (castles.js chama) */
    function caption(o, info) {
        if (/Aldric, o Rei Esquecido/.test(o.name) && Quests.done('n4_nome')) return 'Segurou a porta sozinho, todas as noites. Nós lembramos.';
        if (/^Crânio de Kharzul/.test(o.name) && Quests.done('n5_kharzul')) return 'Os olhos se fecharam. Sir Aldren pode descansar.';
        return info;
    }

    /* ==================== TEXTOS ANTIGOS GRAVADOS NO MUNDO ==================== */
    const NAMES = { 'Conselheiro Otávio': 'Conselheiro Celso', 'Rainha Helena': 'Rainha Beatriz', 'Cetro de Sahrkal': 'Cetro de Sahr-Kal' };
    const INFOS = { 'Os olhos ainda brilham. Ninguém sabe explicar.': 'Os olhos voltaram a brilhar há pouco tempo. Ninguém sabe explicar.' };
    const NPCTEXT = [
        ['npc_tiburcio', 'dialog', 'Ninguém passa sem pagar. Brincadeira. Passe logo.', 'Tenho o nome do Lorde Tibúrcio, o das muralhas. Ele cobrava pedágio. Eu não. Passe logo.'],
        ['lorde_kharzul', 'desc', 'Governa a fortaleza há mil invernos.', 'Bebeu da chama do dragão há mil invernos e roubou o nome dele.'],
        ['rainha_banshee', 'desc', 'Seu grito dura uma noite inteira.', 'Esposa de Vaelor. Seu grito é o mesmo pedido, toda noite.']
    ];
    const port = (s) => s.split('Porto dos Mares').join('Porto de Marés');
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    function fix(maps, npcs) {
        let n = 0; const set = (o, k, v) => { if (o[k] !== v) { o[k] = v; n++; } };
        Object.keys(maps || {}).forEach((id) => {
            const m = maps[id]; if (!m) return; if (typeof m.name === 'string') set(m, 'name', port(m.name));
            (Array.isArray(m.edges) ? m.edges : []).forEach((e) => { if (e && typeof e.label === 'string') set(e, 'label', port(e.label)); });
            (m.entities || []).forEach((o) => { if (!o || typeof o.name !== 'string') return; set(o, 'name', own(NAMES, o.name) ? NAMES[o.name] : port(o.name)); if (typeof o.info === 'string' && own(INFOS, o.info)) set(o, 'info', INFOS[o.info]); });
        });
        if (npcs) { const c = npcs.npc_conselheiro; if (c && own(NAMES, c.name)) set(c, 'name', NAMES[c.name]); NPCTEXT.forEach((x) => { const d = npcs[x[0]]; if (d && d[x[1]] === x[2]) set(d, x[1], x[3]); }); }
        return n;
    }
    let seenM = null, seenN = null, seenC = 0;
    function watch() {   // o mundo chega de novo a cada mudança do admin: só confere quando ele é outro
        if (typeof gameMaps === 'undefined' || typeof npcDB === 'undefined' || window._worldHold) return; const c = Object.keys(gameMaps).length;
        if (gameMaps === seenM && npcDB === seenN && c === seenC) return; seenM = gameMaps; seenN = npcDB; seenC = c; fix(gameMaps, npcDB);
    }
    setInterval(() => { try { watch(); } catch (e) { console.error('[lore]', e); } }, 1000);
    window.addEventListener('load', () => {
        const os = window.openShop; if (typeof os !== 'function') return;
        let key = null; const oi = window.tryInteract;
        if (typeof oi === 'function') window.tryInteract = function (t) { if (t && t.type === 'npc') key = t.dbKey; return oi.apply(this, arguments); };
        window.openShop = function (d) { const r = os.apply(this, arguments); try { const t = d && npcDB[key] === d && talkOf(key), el = document.getElementById('npc-dialog'); if (t && el) el.innerText = `"${t}"`; } catch (e) { } return r; };
    });
    window.Lore = { BOOKS, QUESTS: L, SCENES, TALK, talkOf, caption, fix, watch, scene };
})();
