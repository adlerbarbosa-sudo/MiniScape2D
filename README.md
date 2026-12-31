# Dragonmoor

*As Terras do Dragão* (antes MiniScape 2D; o repositório, as pastas do servidor e o que fica salvo no navegador continuam com o nome antigo, para ninguém perder conta nem progresso).

MMO 2D estilo RuneScape: servidor Node/Express + cliente em canvas (`public/index.html`).
Editor de mapas, itens e NPCs integrado (aba **DEV**, só para admin).

## Rodar
```
npm install
ADMIN_PASSWORD=sua-senha-forte npm start
```
Abra http://localhost:3000 e entre com usuário `Admin` e a senha definida.

## Testes
`npm test` roda o teste de fumaça (`tests/smoke.js`): sobe o servidor numa pasta temporária (com `database.json` e com SQLite), entra como admin e como jogador no navegador, salva, confere multiplayer, sessão única, mundo em cache, reinício do servidor e se as missões e passagens entre mapas apontam para coisas que existem. Precisa do Playwright: `npm i --no-save playwright && npx playwright install chromium`. O GitHub Actions roda o mesmo teste em todo PR e em todo push na `main`.

`npm run test:spells` (`tests/spells.js`) confere as magias: cada cena desenha sem erro, cidades, casas e castelo ficam protegidos, árvore e minério voltam no tempo normal, o mapa não muda e outro jogador vê a magia.

`npm run test:cities` (`tests/cities.js`) confere as cidades: tudo que o jogador usa é alcançável a pé, moradores nos lugares e rotas livres, o que foi posto à mão antes não fica por cima da cidade nova, chafariz no meio da praça, rodar de novo não muda nada, cada casa e enfeite desenha sem erro e o mundo é gravado no servidor.

`npm run test:farm` (`tests/farm.js`) confere as plantações (`public/farmground.js`): canteiros e hortas são desenhados junto com o chão, nas duas câmeras, e crescer não refaz os blocos do chão.

`npm run test:tilt` (`tests/tilt.js`) confere as paredes na câmera inclinada (`public/tiltwalls.js`): muros, paredes de castelo e cercas são desenhados como blocos em pé, com o lado visível conforme a distância do meio da tela, e as casas ganham lateral e telhado para trás sem pesar no quadro. Banco, fornalha, poço, quadro de avisos, mausoléu e bocas de caverna seguem a mesma regra (tabelas `HOUSE` e `BLOCK`). Moinho e torre do mago são redondos e têm desenho próprio em `public/roundtowers.js`. Só o desenho muda; colisão, posição e a câmera plana são os mesmos.

`npm run test:tiltfurn` (`tests/tiltfurn.js`) confere os móveis do castelo na câmera inclinada (`public/tiltfurn.js`): cama, mesa, sofá, estante, armário e cozinha têm tampo, frente e lado, na mesma perspectiva das paredes, com as bordas retas. A frente é recortada do desenho de `castleart.js`; para dar volume a outra peça, acrescente o tipo dela em `M`. Só o desenho muda, e a câmera plana não usa este arquivo.

`npm run test:hudfull` (`tests/hudfull.js`, aceita `pc` ou `celular`) confere o modo tela cheia da HUD (`public/hudfull.js`): o mapa ocupa a janela com o mesmo zoom, só o essencial fica à vista, o clique acerta o chão, mochila, loja e banco abrem por cima do mapa, a escolha volta ao recarregar e o modo normal volta igual.

`npm run test:devwin` (`tests/devwin.js`) confere as janelas soltas do painel Dev (`public/devwin.js`) e a grade de mapas: cada parte sai numa janela que arrasta e muda de tamanho sem sair da tela, o que foi digitado não se perde, nada na janela mexe o personagem nem aciona atalho, com o menu recolhido elas continuam, fechar devolve ao mesmo lugar e os nomes da grade cabem e crescem com a janela. Aba nova do Dev já ganha o botão se seguir o padrão (botão `.dev-sub-btn` na barra e caixa `.dev-sub-content`); se o botão não chamar `openDevSub` no `onclick` do HTML, acrescente o par dele em `idOf`.

`npm run test:seats` (`tests/seats.js`, aceita `mapas`, `clique` ou `casa` para rodar só uma parte) confere sentar nos bancos e cadeiras (`public/seat.js`): com mouse e dedo, nas duas câmeras, o clique leva até o assento e senta, os outros jogadores veem, lugar ocupado não aceita outro e quem levanta sai em chão livre. Vale para todo banco, mesa com banquetas, cadeira, sofá e trono, inclusive os que o Dev puser depois; para uma peça nova virar assento, acrescente o tipo dela em `KINDS`.

`npm run test:fence` (`tests/fence.js`, aceita `flat` ou `tilt` e `fence` ou `wall` para rodar só uma parte) confere cercas e muros em linha no Modo Construção (`public/mapline.js`): um clique começa, outro fecha, as pontas grudam no que já existe (reto, quina ou T), o cercado fecha sem mirar e sem vão, e Ctrl+Z tira a linha inteira.

`npm run test:walk` (`tests/walk.js`) confere o andar: de frente e de costas a passada tem 8 quadros e mexe tanto quanto a de lado, o boneco e a montaria do jogador não tremem na tela em nenhum eixo, o chão da câmera inclinada entra em pixel inteiro e as pernas de moradores, monstros, outros jogadores e montarias não tremem em telas de 30 a 240 Hz. A animação anda no passo do jogo (`Art.steps`, contado em `Art.tickAll`), nunca por quadro desenhado: estado de animação novo deve usar `Art.steps`.

`npm run test:biomes` (`tests/biomes.js`) confere a transição de biomas: os dois lados de cada passagem se encontram no meio, nada fica bloqueado, nada além de vegetação e pedra muda, o que o Dev editou depois não é tocado e a cópia do mundo antigo volta.

`npm run test:borders` (`tests/borders.js`) confere as bordas dos mapas: não sobra fileira de pedra, saídas, moradores e recursos continuam ao alcance, o que o Dev colocou não some, rodar de novo não muda nada, o relevo pintado emenda entre os blocos do chão e a cópia do mundo antigo volta.

`npm run test:emendas` (`tests/emendas.js`) confere os mapas emendados (`public/mapseam.js`): nas divisas, rio, lago e mar continuam do outro lado (ou acabam antes, ou passam por baixo de ponte), não há fileira de árvore ou pedra dos dois lados, muro em dobro nem chão que muda em linha reta; ninguém fica preso, o que o Dev colocou não muda, rodar de novo não faz nada e a cópia do mundo antigo (`emendas-*.json`) volta. `node tests/emendas.js v` lista o que o mundo de antes tinha de errado. Mapa novo com rio até a borda precisa do mesmo rio no vizinho: este teste acusa.

`npm run test:mobs` (`tests/mobs.js`) confere os monstros redesenhados: cada um desenha em todas as vistas, passos e golpes sem erro, sem corte e com os pés no chão, o andar não pula entre quadros, a troca de desenho vale na Fenda e respeita a espécie escolhida pelo admin, e os bichos novos entram uma vez só em cada mapa. O desenho de cada monstro fica na tabela `LOOKS` de `public/mobkinds.js` (nome, vida, drops e jeito de andar não mudam); os corpos ficam em `public/pixelfauna.js` (bichos) e `public/pixelfolk.js` (gente, mortos e gigantes). Os bichos novos e os mapas onde entram ficam em `public/newmobs.js` (marca `m.nm1`, nunca em mapa editado no Dev; o nível fica em `balance.js`).

`npm run test:umbragor` (`tests/umbragor.js`) confere o chefe Umbragor, o Que Dorme Embaixo (`public/umbragor.js`, desenho em `public/pixelumbragor.js`): ele não existe em catálogo, mapa, evento nem mundo salvo, os quadros cabem inteiros, cada golpe acerta quem fica na área e poupa quem sai. A ficha, a história e os golpes ficam em `DEF`, `LORE` e `ATK`; ele só passa a existir se algo chamar `Umbragor.register()` e puser a criatura num mapa.

`npm run test:wildlife` (`tests/wildlife.js`) confere a vida dos animais (`public/wildlife.js`): vaca, ovelha, porco, cervo, javali, bode, galinha e coelho pastam, ciscam, comem as frutinhas dos arbustos e bebem água na beira; todos no mapa veem a mesma ação e o mesmo arbusto, e a frutinha volta. Arbusto e água novos no editor já valem. Para outro bicho entrar, acrescente a espécie em `DIET` e `REACH` e o campo `gz` no desenho dele.

`npm run test:letters` (`tests/legivel.js`) confere as letras coloridas das descrições (`public/legivel.js`): na dica de todo item, em cada raridade e com o efeito dracônico, toda cor passa de 4,5 de contraste sobre o pergaminho, sem borrão, sem caixa atrás e sem mudar de tom. Cor nova na dica: escreva a cor normal do jogo em `style="color:..."`, que o contorno entra sozinho.

`npm run test:itemlevel` (`tests/itemlevel.js`, aceita `contas`, `servidor`, `dono`, `telas` ou `jogo` para rodar só uma parte) confere o nível e a raridade do equipamento (`public/itemlevel.js`, `itemlevelsrv.js`): melhorar e girar a roleta no Ferreiro cobra uma vez só e no servidor, monstro solta peça no nível dele com a raridade sorteada, nível ou raridade escritos no save não valem, a peça leva os dois na troca, no mercado e no chão sem que cópia nenhuma leve junto, e cada Mímico no nível 50 passa da melhor peça comum.

`npm run test:quedas` (`tests/quedas.js`, aceita `contas` ou `mundo`) confere a chance do equipamento na lista de cada monstro (`public/quedas.js`): mundo salvo com a chance antiga é corrigido ao subir, o que o admin mudou no Dev fica, e a tabela segue a conta escrita no arquivo.

`npm run test:receitas` (`tests/receitas.js`, aceita `contas` ou `mundo`) confere as receitas das peças de chefe (`public/receitas.js`): cada uma pede o troféu do chefe que a solta (1 por vitória) na conta do nível da peça, mundo salvo antes ganha as receitas e os troféus ao subir, o que o admin mudou no Dev fica, e fazer, desmanchar ou vender não dá lucro. O desenho de cada troféu fica em `CHF`, em `public/pixelicon.js`.

`npm run test:smithshop` (`tests/smithshop.js`, aceita `montagem`, `mundo`, `editor`, `flat`, `tilt` ou `mapa` para rodar só uma parte) confere as lojas do Ferreiro (`public/smithshop.js`, desenho em `public/forgeart.js`): **toda** ferraria do mundo é uma casa com porta e interior próprio, e o ferreiro, a fornalha e a bigorna que ficavam na rua vão para dentro com o mesmo id. No editor (Dev > Colocar > *Loja do Ferreiro*), a porta e a loja aparecem na hora e acompanham a casa ao mover, aumentar, copiar, apagar e desfazer (`SmithShop.edited`, chamado antes de cada gravação do mundo); casa apagada devolve à rua quem veio da rua. `SmithShop.closeAll(gameMaps)` fecha todas e volta tudo ao lugar. A loja é um **mundo interno** (`public/innerworlds.js`): todo mapa com o campo `inner: 'Grupo'` some do mapa-múndi e entra sozinho na aba *Mundos internos* do mapa (tecla M), que só o Admin vê. A vidraça da fachada mostra a própria loja, com o ferreiro que está lá dentro: `inside`, em `forgeart.js`, monta a cena com o boneco e as peças do interior (`PX.npcLook`, `PX.piece`).

`npm run test:consertos` (`tests/consertos.js`, aceita `conjuntos`, `textos`, `porta` ou `jogo`) confere que todo conjunto ativa o bônus com as peças que existem, que a criação de personagem e o Guia dizem os números do jogo que nada toma o lugar de uma porta para quem está parado na frente dela, que a missão do dia cabe no nível da pessoa e que o marco de visitar todos os mapas pode ser fechado.

`npm run test:guia` (`tests/guia.js`, aceita `regras`, `andar`, `telas`, `missao` ou `invasao` para rodar só uma parte) confere o guia até um mapa (`public/guia.js`): no mapa-múndi ou no aviso da invasão, o botão *Guia* liga uma trilha de setas no chão até o lugar escolhido; no menu *Missões*, o botão *Guiar* de cada uma. O teste segue as setas nas duas câmeras e confere que elas desviam de parede, casa, árvore e água, que há trilha de toda chegada a toda saída de cada mapa, que sair dela, morrer ou teleportar refaz dali, e que o guia acaba ao chegar, no botão *Parar* ou quando a invasão termina. O caminho dentro do mapa é preparado uma vez, ao entrar nele, e nunca por quadro. Mapa, porta e passagem novos do Dev já valem; mundo interno nunca é destino. Com o guia ligado, a seta da missão no minimapa (`questnav.js`) espera.

`npm run test:missoes` (`tests/missoes.js`) confere o menu de missões do alto da tela (`public/missoes.js`): junta as missões de NPC e as da guilda aceitas (o servidor manda as da guilda no `/api/sync`, campo `gm`, só quando mudam), com o progresso e o botão *Guiar* / *Parar* de cada uma. Os primeiros passos ficam no fim da lista e não escondem mais as missões.

`npm run test:maps` (`tests/maps.js`) confere o acesso: um jogador comum clica no portão do castelo e em todas as passagens e entra, todo mapa tem caminho, a porta do castelo não se perde nas trocas de versão e os retoques dos mapas (`public/mapfix.js`, marca `m.c11`, uma vez por mapa e nunca em mapa editado no Dev) não se repetem.

`npm run test:doors` (`tests/doors.js`) confere a entrada nas casas e o uso das coisas do mapa: com Espaço e com clique de verdade, nas câmeras plana e inclinada, a porta de casa abre em cada estilo de casa, o personagem dá a volta e para na frente dela, e o Espaço aciona cada passagem, morador e bancada.

`npm run test:window` (`tests/window.js`) confere a vista das janelas (`public/windowview.js`): de dentro da casa ou do castelo aparece uma cena animada do lugar onde a porta fica, com clima, hora do dia e as casas de perto, sem pesar; o castelo dá para o jardim dele. Para uma região nova, acrescente uma linha em `T`.

`npm run test:login` (`tests/login.js`) confere a tela de entrada (`public/login/`): abas "Já tenho conta" e "Criar conta", conta nova, nome lembrado, volta sozinha, teclado do celular aberto, menos movimento e cena parada com o jogo aberto. A cena não depende do resto do jogo: `motor.js` guarda o número da cor de cada pixel e a hora do dia troca só a tabela de cores, `pecas.js` pinta torres, casas e gente, `cena1.js` é a vila aos pés do castelo. Bonecos e dragões são folhas de imagem tiradas do motor do jogo (`mapa.js` diz onde está cada quadro). `dragoes.js` cuida do voo: Ancião, Serpe, Celestial e Espectral se revezam em três distâncias (`dragoes/*_l|m|p.png`: longe, meio, perto); velocidade que varia entra sempre somada quadro a quadro, nunca multiplicando o relógio. `login()` e `register()` continuam no `index.html`.

`npm run test:password` (`tests/password.js`, aceita `servidor`, `admin`, `banco` ou `tela`) confere a troca e a recuperação de senha (`accounts.js`, `public/account.js`) e a trava do banco antigo.

`npm run test:resume` (`tests/resume.js`, aceita `casa`, `mundo`, `itens`, `mapa`, `versao`, `queda`, `fogos`, `luzes` ou `seguranca` para rodar só uma parte) confere a volta depois de uma atualização ou queda (`resumesrv.js`, `public/resume.js`), com reinícios de verdade: antes de fechar o servidor espera todo mundo salvar, a página espera, recarrega se houver versão nova, entra sozinha e retoma a ação no mesmo lugar (treino, assento, pesca, coleta, fundição, cozimento, luta, caminho); itens no chão, trocas e grupos não somem nem se repetem. O navegador nunca guarda a senha: usa um código que só serve para voltar, vale 12 horas, muda a cada uso, fica no servidor só como hash e é cancelado ao sair, ao trocar a senha e quando a conta entra em outro lugar.

`npm run test:ground` (`tests/ground.js`, aceita `chao` ou `senha` para rodar só uma parte) confere os itens no chão (com dois jogadores, por todos os jeitos de pegar, no computador e no celular, a soma nunca muda) e que nenhuma senha fica escrita no aparelho.

`npm run test:market` (`tests/market.js`, aceita `conta`, `anuncio`, `publicar`, `devolver`, `compra`, `comprar`, `venda`, `troca`, `trocar`, `atualizar`, `banco` ou `acerto` para rodar só uma parte) confere o mercado, o correio e a troca com a internet falhando em cada passo: somando mochilas, bancos, chão, anúncios e correio, nada some e nada aparece.

`npm run test:idle` (`tests/idle.js`) confere os jogadores parados (`idlekick.js`, `public/idle.js`): aviso com contagem, qualquer tecla ou clique cancela, quem segue parado salva e cai mesmo com o personagem agindo sozinho, e dono, convidado e Admin não caem.

`npm run test:rent` (`tests/rent.js`) confere o aluguel das casas: casa sem prazo ou em dia nunca é apagada, vencida fecha com tudo guardado, só some 15 dias depois, e aba antiga não a traz de volta. `STORAGE=sqlite` testa o outro banco.

`npm run test:vip` (`tests/vip.js`) confere o VIP com prazo e a promoção de lançamento (`vippromo.js`): conta nova que termina as 8 primeiras missões até 31/01/2027 ganha 30 dias de VIP Lord uma vez só, conta antiga e outros cargos não mudam, o VIP acaba sozinho e o cargo que o Admin escolhe na mão não tem prazo. `STORAGE=sqlite` testa o outro banco.

**VIP, trajes e Pacote Fundador** (`vippromo.js` no servidor, `public/vippromo.js` e `public/outfits.js`): o Admin recebe por fora e libera em Dev > Contas (*Dar VIP* por 30 ou 90 dias, *Pacote Fundador*). O VIP Rei soma o mesmo tempo ao aluguel da casa. Benefícios de cada nível ficam em `Balance.VIP`/`perks` (banco, anúncios) e os preços mostrados ao jogador em `CARDS`. Traje, brasão e título de Fundador são carimbados pelo servidor (`look.of`, `look.bd`); são só visuais. O Fundador é vendido até `db.toggles.fundador` (30 dias a partir da primeira subida desta versão). `node tests/vip.js trajes` testa só esta parte.

`npm run test:housesign` (`tests/housesign.js`) confere a plaquinha com o nick do dono (`public/housesign.js`): aparece em cima da porta quando o Admin define o dono, balança de leve, não recebe clique e não pesa.

`npm run test:guild` (`tests/guild.js`, aceita `contas` para rodar só as regras, sem navegador) confere a base da guilda: estandarte, quem entra, baú com pedido repetido, resposta perdida e servidor derrubado, doação, treino da guilda separado do da casa, missões pagas uma vez, quem sai e a guilda sem base na Casa dos Aventureiros.

`npm run test:house` (`tests/house.js`, aceita `editor`, `treino` ou `visita` para rodar só uma parte) confere o interior das casas e o editor com mouse e dedo de verdade nas duas câmeras: o fantasma fica debaixo do cursor e gira no lugar, clicar pega a peça que se vê, cancelar e guardar não perdem nada, a cama barra o jogador nos 4 lados, os treinos não são interrompidos, a saída leva para a rua e recarregar dentro da casa de outro continua nela.

`npm run test:decor` (`tests/decor.js`) confere os móveis e enfeites dos mapas (`public/pixeldecor.js`): cada banco, mesa, vaso, barril, arbusto ou poste desenha inteiro e com os pés no chão em qualquer tamanho, fica guardado depois de pintado e não muda o mapa. Para polir outra peça, acrescente o desenho dela em `D`. O cenário (`public/pixelscene.js`: mausoléu, bocas de mina e de caverna, arco em ruínas, cratera do dragão, cacto, palmeira, árvore seca, coluna, rochedo, ossada, lápide, lava, gelo, barco, poço, caldeirão…) entra na mesma lista e passa pelo mesmo teste; as árvores secas e palmeiras de cortar usam os mesmos desenhos. No editor, a tecla R troca o modelo das peças que têm três.

Prédios, castelo, móveis, Fenda e relíquias continuam com o desenho deles, mas a conversão para pixel é a nítida (`public/pixelcrisp.js`, `PX.crisp`): uma cor por pixel, poucos tons e luz nas bordas. Ela custa mais que o `PX.pixelize`, então só serve para o que é pintado uma vez e guardado. Muros, cercas, escadas e o anel dos portais são pintados à mão em `public/pixelwall.js`, que também dá a textura do muro na câmera inclinada (`PX.Wall.tex`).

`npm run test:nymphs` (`tests/ninfas.js`) confere as ninfas (`public/ninfas.js`, desenho em `public/ninfaart.js`): os altares aparecem só em florestas, em chão livre e alcançável, mudam a cada 2 horas e são iguais para todos; a oferenda sai da mochila; a bênção dura 1h30, vale uma por vez e continua ao recarregar; o altar não entra no mundo salvo. Para mudar a oferenda ou o efeito de uma ninfa, mexa na tabela `NYMPHS`; para incluir uma floresta nova, ponha "Floresta", "Bosque", "Selva" ou "Mata" no nome do mapa.

`npm run test:oracao` (`tests/oracao.js`, aceita `contas` para rodar só as regras, sem navegador) confere as orações (`public/oracao.js`; níveis, força e gasto na tabela `LIST` de `public/oracaodata.js`, que o servidor também usa): escolher por tecla, vela e toque, o efeito de cada uma na luta, o Milagre, o grupo, ossos, igreja, reza e conta antiga. Para mexer no equilíbrio, mude a tabela e rode `node tools/sim_oracao.js`, que mostra quantas lutas se ganha com e sem cada oração.

`npm run test:crowd` (`tests/crowd.js`) confere os outros jogadores no mapa (`crowdsrv.js` no servidor, `public/crowd.js` no navegador): cada jogador recebe só o que mudou nos outros. Quem está na tela chega a cada sync, quem está longe 1 vez por segundo (minimapa e lista *Por perto*), e roupa, aparência e pet só na primeira vez e quando mudam. O anfitrião do mapa recebe todas as posições a cada sync, porque move os monstros. O teste confere roupa, emote, magia, pet, quem entra e sai, resposta perdida, reinício do servidor e aba antiga. Campo novo visível em outro jogador: ponha em `s` (`note`, em `crowdsrv.js`) e em `syncMultiplayer`.

`npm run test:atlas` (`tests/atlas.js`) desenha as mesmas cenas com a folha de figuras e sem ela e confere que a imagem é igual, que figura repintada sai da folha e que ela se desliga quando atrasa o quadro.

`npm run test:fps` (`tests/fps.js`) confere o ritmo do desenho com um relógio de mentira, em telas de 30, 60, 144 e 240 Hz: andar, bater, coletar, chuva, números de dano, mortes e magias duram o mesmo tempo em todas, o limite de quadros é respeitado e Menu > Gráficos mostra as taxas. Regra para código novo: o que muda dentro do desenho anda por tempo (`performance.now()`) ou multiplica por `Fps.k`, nunca "um tanto por quadro".

`npm run test:pace` (`tests/pace.js`) confere o ritmo da conversa com o servidor (`public/pace.js`): 10 envios por segundo para quem joga com outros no mapa ou move os monstros deles, 3 para quem está parado ou sozinho no mapa (parado, os outros são desenhados com 0,6 s de atraso em vez de 0,25 s, para continuarem andando liso), e golpes, troca de mapa e teleporte na hora. O save automático sai 2,5 s depois da primeira mudança e, jogando sem parar, 1 vez a cada 10 s; fechar ou minimizar a aba, sair, trocar e vender salvam na hora.

**Servidor cheio** (`ritmo.js`): até uns 60 jogadores nada muda. Acima disso, o intervalo entre os envios cresce em degraus de 50 ms (até 300) para o total caber em `SYNC_ALVO` por segundo (padrão 600), e sobe mais um degrau se o servidor se atrasar; quando folga, volta sozinho. Golpes, troca de mapa e teleporte continuam na hora, e os outros são desenhados com o atraso que o intervalo pede. A resposta do sync leva só o que mudou desde a última que o navegador leu: o navegador manda `df: 1`, e `Crowd.read` (`public/crowd.js`) remonta a resposta inteira antes de o jogo ler. **Campo novo na resposta do sync** já entra nisso sozinho; se for um acontecimento do momento (vale uma vez só), ponha o nome nas duas listas, `ALWAYS` em `crowdsrv.js` e `OWN` em `public/crowd.js`. `npm run test:leve` (`tests/leve.js`, 1 segundo, sem navegador) confere que o remontado é igual à resposta inteira, até com respostas perdidas; `npm run test:praca` (`tests/praca.js`) põe 30 pessoas andando na tela e mede se alguma anda aos trancos.

`npm run test:itch` (`tests/itch.js`, aceita `servidor` ou `jogo`) confere o jogo dentro do itch.io (`itchpack.js`): o pacote roda na moldura de outro site e fala com o servidor, pacote velho abre a versão nova ali mesmo, e qualquer outro site continua barrado. Para montar o arquivo que se envia: `node itchpack.js https://dragonmoor.duckdns.org dragonmoor-itch.zip`. Reenviar a cada mudança do jogo é opcional.

## Variáveis de ambiente
| Nome | Para quê |
|---|---|
| `ADMIN_PASSWORD` | senha do admin (**defina sempre**). Sem ela, o servidor gera uma senha aleatória e mostra nos logs. |
| `ADMIN_USER` | nome da conta admin (padrão `Admin`) |
| `DATA_DIR` | pasta do `database.json`. No Render, aponte para um **Disk** persistente (ex.: `/data`) para não perder contas. |
| `PORT` | porta (padrão 3000) |
| `ITCH` | `0` fecha o acesso pelo itch.io (padrão: ligado) |
| `TRUST_PROXY` | de quem aceitar `X-Forwarded-For` (IP real do jogador). Padrão: `loopback` (Caddy/nginx na mesma máquina); com `RENDER` definido, `1`. Aceita número de saltos, `true`/`false` ou lista de IPs/sub-redes. Sem proxy na frente, o IP não pode ser forjado para furar os limites por IP |
| `REG_PER_IP_HOUR` | contas novas por IP por hora (padrão 5; `0` = sem limite) |
| `SECURITY_STRICT` | `1` (padrão) aplica as correções da validação de save/sync; `0` só registra no `security.log` (modo observação) |
| `SEC_LOCK_STRIKES` | nº de infrações em 30 min que suspende os saves por 10 min (padrão 40) |
| `MOB_RESPAWN_MS` | tempo para monstros comuns voltarem depois de mortos (padrão 15000). O servidor decide, mesmo sem admin online e com o mapa vazio |
| `IDLE_KICK_MIN` | minutos parado no mundo até ser desconectado (padrão 20; `0` desliga). Dentro de casa não conta |
| `IDLE_WARN_MIN` | quantos minutos antes de cair o aviso aparece (padrão 2) |
| `BOSS_RESPAWN_MS` | idem para chefes de área, `group:'chefe'` (padrão = `MOB_RESPAWN_MS`; o chefe de mundo volta a cada hora cheia) |

## Segurança
O jogo é **cliente-autoritativo** (inventário, XP, moedas e posição nascem no navegador), então o servidor faz validação de envelope e de plausibilidade, sem nunca atrapalhar quem joga limpo.

**Contas e sessão**
- Trocar a senha (Menu > Senha e recuperação) pede a atual e desconecta quem mais estiver na conta. Cada conta tem um código de recuperação, mostrado uma vez e guardado só como hash; com ele, "Esqueci a senha" na entrada define outra. O Admin gera um código de 48 h em Dev > Contas.
- `ADMIN_PASSWORD` vale quando muda: a senha do Admin também pode ser trocada pelo jogo, e isso não é desfeito no reinício.
- Com `database.sqlite` mais novo que o `database.json`, o servidor não inicia se não conseguir usar o SQLite (em vez de subir com o banco antigo). O aviso no registro diz qual cópia usar.
- Senhas com scrypt + comparação em tempo constante (contas antigas em texto puro migram no próximo login). Mínimo 6 caracteres; lista de senhas triviais e "senha igual ao nome" são recusadas.
- Token aleatório de 32 bytes, validade de 30 dias renovável (1 gravação/h); sair invalida o token no servidor.
- **Sessão única por conta** (vale para todos, inclusive admin): um novo login derruba o anterior na hora. O servidor guarda só um token válido por conta (`sid` cresce a cada login) e marca os antigos como "derrubados" (motivo `outro_login`); qualquer rota (sync, save, mercado, troca/social, casa, chat, ranking, admin, missões, WebSocket) responde **401 `code:'session_replaced'`** para o token antigo (`code:'AUTH'` continua sendo "expirou"). No login o servidor: grava o último save válido; remove o jogador antigo do mapa (sem fantasma); cancela convites/trocas abertas (o depósito volta a quem já tinha tirado da mochila); fecha o WebSocket antigo; e registra `[session_replaced]` no `security.log` (com limite de frequência). Logins simultâneos da mesma conta são atendidos em fila (mutex por usuário): só o último vence. Um save da sessão antiga que chegue depois da derrubada (inclusive um corpo grande ainda sendo lido) é descartado e nunca sobrescreve o da sessão nova, o que impede duplicar itens usando duas abas (banco, troca, drop, mercado). O cliente, ao receber `session_replaced`, para o loop e a sincronização, não salva de volta, não reconecta sozinho e mostra "Sua conta foi conectada em outro lugar. Você foi desconectado." com o botão **Entrar novamente** (volta ao login). A sessão nova recebe o aviso "Você desconectou outra sessão desta conta" quando a outra estava online. Os tokens derrubados ficam gravados (JSON/SQLite) para o aviso funcionar mesmo após reiniciar o servidor.
- Login: atraso progressivo por usuário (até 3 s, nunca bloqueia a conta) e bloqueio curto de 5 min por IP/usuário só depois de muitas falhas seguidas. Registro: `REG_PER_IP_HOUR` contas por IP por hora.
- Só admin altera mundo, itens, NPCs, cargos, backup/restauração e dá itens; toda rota admin confere a sessão e o cargo **no servidor**.

**Rede e cabeçalhos**
- Sem CORS aberto: só mesma origem e os jogos hospedados no itch.io (`https://*.itch.zone`, sem cookies; chamadas de outro site são recusadas; `file://` só em loopback). `x-powered-by` desligado.
- CSP (`default-src 'self'`, só o itch.io abre o jogo em moldura (`frame-ancestors`; com `ITCH=0`, ninguém), `object-src 'none'`; `unsafe-inline` ainda é necessário porque o cliente tem script/estilo inline), `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS em HTTPS.
- Limite de corpo por rota (login/chat 4 KB, social/casa/mercado 16 KB, sync 64 KB, save 8 MB, restore 30 MB), JSON profundo/`__proto__`/NaN são recusados ou limpos.
- Arquivos sensíveis (`database.json`, `.env`, `security.log`, dumps) não são servidos; `%00`, `\` e `..` nas URLs dão 400/404.
- `deploy/hook.js`: HMAC `timingSafeEqual`, payload máx. 2 MB, só `refs/heads/main`, escuta em 127.0.0.1.
- XSS: texto de jogador (nome, chat, título, pet, casa, mapa-múndi, anúncios) é escapado ou entra via `textContent`; o servidor também normaliza nomes de habilidade, `house.items/guests` e equipamento visto por outros.

**Validação de save e sync (`security.js`)**
- Envelope: itens só com nomes conhecidos (catálogo do jogo + `itemnames.json` + `learned-items.json` aprendido do admin), quantidade inteira 1..2.147.483.647, campos numéricos com teto, listas (mochila 40, banco 130) e subobjetos limpos por whitelist.
- Plausibilidade com **orçamento por minuto** (balde) para moedas, itens empilháveis/não-empilháveis, itens novos distintos, XP por habilidade, níveis de Mímico, coleções (pets/montarias/Mímicos) e XP de montaria. Os tetos são generosos de propósito; só o campo suspeito volta ao valor do save anterior e conta uma infração. Ganhos legítimos entregues pelo servidor (correio do mercado, trocas, presentes) são descontados.
- Infrações: com `SEC_LOCK_STRIKES` em 30 min os saves ficam suspensos por 10 min (HTTP 423). Contas **nunca** são apagadas e o admin é isento. 1 caso isolado só gera log.
- Posição/velocidade: deslocamento acima de 3x o máximo possível (270 px/s) em 2 s ignora a posição enviada (e, se persistir por 3 syncs, é aceito como teleporte/respawn); nunca desconecta por uma ocorrência.
- Combate: dano por golpe tem teto pelo nível de combate, máx. 20 reports/s, vida máxima do mob vem do mundo (não do cliente) e um chefe não morre com 1 report.
- Limites de ritmo: chat ≤ 200 caracteres, 700 ms entre mensagens, 20/min e mensagem repetida; sync 25/s por usuário e 150/s por IP; save com rajada máx. 12 por 10 s; WebSocket ≤ 20 conexões por IP.
- `DATA_DIR/security.log` (rotativo, 1 MB + `.1`) registra infrações, saves recusados, locks, ações de admin (cargo, backup, restore, presentes).

**O que continua sendo do cliente (limitações conhecidas)**
- Itens, XP e moedas ganhos *dentro dos tetos* vêm do gameplay local e não são reconferidos; recompensas de chefe e posição salva também.
- Colisão com parede, alcance de ataque e linha de visão não são validados no servidor; um cliente adulterado pode atravessar paredes ou bater de longe (dentro do teto de dano e de velocidade).
- `unsafe-inline` na CSP; o token fica só em memória e nenhuma senha é escrita no aparelho (as que versões antigas guardavam são apagadas ao abrir o jogo). Quem tinha progresso só no aparelho continua entrando nele quando não há conexão; dele fica guardado só o nome (`miniscape_local`).
- Recomendações: HTTPS atrás de proxy, `ADMIN_PASSWORD` forte, backup do `DATA_DIR`, acompanhar o `security.log` na primeira semana de testes (`SECURITY_STRICT=0` para só observar), e, para o futuro, mover inventário/loot para o servidor.

### Protocolo cliente-servidor (save, mercado, troca, loot)
O cliente (`public/index.html`, `hub.js`, `net.js`) fala exatamente este protocolo; mudar um lado sem o outro quebra o jogo.
- **`POST /api/save`**: leva `seq` crescente (baseado no relógio, sobrevive a recarregar a página; o servidor ignora `seq` menor ou igual ao último da sessão). Os saves saem em fila (nunca dois ao mesmo tempo; chamadas simultâneas viram um save só com o estado mais novo) e `saveDataNow()` devolve `true` só se o servidor gravou. Respostas: **423 `LOCKED`** (`until`, `retryAfter`): o cliente para de salvar até acabar a pausa e avisa "Seu progresso está temporariamente em pausa por atividade suspeita (volta em N min)" (também avisado via `lock` do `/sync`); **429 `RATE`**: recuo de 3, 6, 12 s, sem laço; **400 `INVALID`**: aviso único; **200 com `adjusted`/`warn:'ADJUSTED'`**: aviso "Alguns valores foram ajustados pelo servidor" e `GET /api/me` aplica o estado do servidor só em mochila, banco, equipamento, perícias e Mímicos; `warnings` (save de mundo do admin) aparecem em Dev > Mapas e em `window.lastWorldWarnings`.
- **Mercado (duas fases)**: remove o item/moedas da mochila, grava `player.mkt` (nonce) e **salva com confirmação**; só então chama `create`/`buy`. Se vier "Salvamento pendente", salva de novo e repete **uma** vez (se o save não confirmar, a operação fica pendente e tenta depois; nada é devolvido nem duplicado). Recusa definitiva devolve o item/moedas. O correio entrega à mochila, **salva** (`pd.mailDone`) e só então manda `ack`.
- **Troca**: `trade_ready` só sai depois do save do depósito (`pd.escrow`) confirmar; se não salvar, o depósito volta e a troca é cancelada. Em `done` o cliente entrega, salva (`pd.tradeDone`) e só então manda `trade_ack`; "Salvamento pendente" salva de novo e repete uma vez, com espera entre tentativas.
- **Itens no chão**: cada item tem uma marca (`sid`) do começo ao fim, e o servidor entrega cada marca uma vez (`POST /api/drop`). Todo jeito de pegar passa por `DropSync.pick` (`public/drops.js`): quem criar outro deve usar o mesmo. O que saiu da mochila (`np`) só aparece para os outros depois que o servidor gravou a mochila sem ele, e o que volta com a página (`act.gi`) é conferido em `backItems` (`server.js`).
- **Loot de monstro (online)**: o golpe final só gera loot quando o `/sync` devolve o id do monstro em `kills[]` (o servidor decide quem matou); mortes simultâneas não duplicam e o modo offline continua soltando na hora.
- Dev: os campos de texto de item (presentes, missões especiais, editor de itens) só aceitam os caracteres de `ITEM_RE` (`security.js`), até 40.

## Multiplayer
- O servidor escolhe 1 "host" por mapa que simula os monstros e repassa as posições; os outros jogadores só interpolam.
- Vida/morte/respawn dos monstros é decidida pelo servidor; cada jogador recebe o próprio dano.
- **Respawn autoritativo**: o servidor guarda a hora da morte de cada monstro em `db.mobDeaths` (persistida em `database.json`/SQLite) e um relógio de 1 s (`tickRespawns`) reativa chefes de área (`BOSS_RESPAWN_MS`), monstros comuns (`MOB_RESPAWN_MS`) e o chefe de mundo (regra própria, a cada hora cheia). Não depende de ninguém online (nem do admin), de o mapa estar vazio nem de quem salvou o mundo por último; reiniciar o servidor mantém os mortos até o prazo e quem passou do prazo volta ao subir. Mapas `casa_` não participam. Mundo salvo com monstro `active:false`/`hp:0` é curado (`healWorld`/`cleanWorld`) e o cliente também reativa o monstro quando o servidor não tem mais registro dele (`syncMultiplayer`). A sincronia segue validada pelo `security.js` como antes.

## Criação de personagem e aparência
- **Criar novo aventureiro** (tela de login) abre o painel de criação (`public/chargen.js`): nick (mesmas regras do servidor: 2 a 20 letras/números/espaço/`_ . -`), sexo, raça, classe, cabelo (8 estilos + cores), cor da pele (paleta por raça) e cor da roupa, com prévia animada (frente/lado/costas). Só ao confirmar a conta é criada (`POST /api/register`) e o login é automático; erros do servidor (nome em uso etc.) voltam ao painel sem perder as escolhas. Sem conexão a conta não é criada: o painel avisa, guarda as escolhas e deixa tentar de novo.
- **Classes** (todas recebem Picareta e Machado de Bronze, Isqueiro, Rede e 100 moedas): Guerreiro = Espada + Escudo de Bronze equipados, +3 vida máx; Arqueiro = Arco curto equipado + 50 flechas de bronze como munição; Mago = Cajado equipado + 50 runas de Ar e 50 de Mente, +8 mana máx.
- **Raças** (bônus pequenos, sem mexer em fórmulas de combate): Humano +5% de XP (em `addXP`), Elfo +4 mana máx, Anão +4 vida máx, Orc +2 vida máx e −2 mana máx (mana nunca abaixo de 6). Escala visual entre −10% e +10% (anão mais baixo e largo, elfo mais esguio, orc mais largo); hitbox e jogabilidade não mudam.
- `player.look` (`{sex, race, hairStyle, hair, skin, shirt, pants, beard}`), `player.cls` e `player.race` ficam no `playerData`. Contas antigas ganham uma aparência padrão estável (masculino, humano, cabelo curto, cores de antes) e o botão **Mudar aparência** (aba Menu) reabre o painel só com a parte visual (grátis; não troca classe, raça de bônus nem itens).
- Multiplayer: o cliente manda `look` no `/sync` quando muda (e a cada ~10 s por segurança); o servidor (`cleanLook` em `server.js`) só aceita sexo `m|f`, raça `human|elf|dwarf|orc`, `hairStyle` inteiro 0–7 e cores `#rrggbb`; qualquer outra coisa é descartada e o valor anterior (ou o salvo em `playerData.look`) é mantido. Só os campos conhecidos são guardados e reenviados aos outros jogadores.
- Arte (`public/art.js`): `Art.human(g, o)` aceita `sex, race, hairStyle, hair, skin, shirt, pants`; `Art.drawPlayer(..., extra)` usa `extra.look`; `Art.drawLook(ctx, x, y, look, view, {t, scale, weapon, shield, body, head, flip, anim, mv, ph})` desenha a prévia (pés em x,y) sem nome. De costas, a arma é desenhada atrás do tronco e o escudo fica preso nas costas; a capa do jogador foi removida (NPCs com capa usam a capa nova, que funciona nas 3 vistas).

## Arte e catálogo
- `public/art.js` e `public/artworld.js`: toda a arte é desenhada em código (canvas), sem imagens: criaturas animadas, humanos/NPCs, prédios, decoração, árvores, minérios, terreno e efeitos.
- `public/catalog.js`: dados de criaturas (com `species`, `behavior`, `range`, `speed`), itens, construções e decoração. É mesclado com o banco salvo no login; o que o admin editou vale mais que o catálogo.
- `public/pixelicon.js`: ícones de item no modo Pixel, desenhados direto numa grade de 32x32 (5 tons por material, contorno de 1 pixel). `icons.js` escolhe o desenho pelo item; nomes em português (pacotes e itens criados no Dev) são reconhecidos pela palavra do começo (lista `WORDS`). Sem desenho próprio, cai no ícone antigo reduzido.
- `public/dragonforms.js`: dragões em volume (corpo, asas e cabeça por profundidade, na grade de 2 px do mundo). Tem o Ancião (Forma de Dragão da raça draconiana, desenhada por `draconic.js` `drawNew`; anda no chão, corre, pula uma vez, voa e pousa depois de `PX.DragonAir.AIR.LAND_AFTER` parado, 30 s), as montarias **míticas** (raridade 5: Serpe, Dragão Celestial e Dragão Espectral, 4 fases, três vistas, `PX.DragonMount`; mesma decolagem e pouso, e no chão esbarram nas coisas; `fl` na sincronia avisa os outros jogadores) e os modelos guardados que o jogo ainda não usa (Titã, Cristalino e as versões a pé). As míticas ainda não caem de nenhuma criatura: só o admin entrega a sela.
- `public/rarity.js`: raridade do item (Comum, Incomum, Raro, Épico, Lendário) e a luz dele no chão. Nada é salvo: sai do próprio item (peixe/pet/montaria > tabela `BY_NAME` > nível para equipar > preço). Para mudar a raridade de um item, ponha o nome em `BY_NAME`.
- Comportamentos: `aggressive` (ataca ao ver), `neutral` (revida), `passive` (foge se atacado), `skittish` (foge ao ver), `npc`.

## Conteúdo e sistemas (módulos em `public/`)
- `env.js`: ciclo de dia e noite (20 min reais por dia), clima e luz por região com transições suaves (chuva, tempestade, neblina, neve, areia, cinzas, calor, névoa sombria; tabela na seção *Clima por região*), luzes de lampiões, tochas e cristais. Interiores (casas, cavernas, catacumbas, torres) nunca têm chuva e ficam escuros, com tochas nas paredes.
- `sfx.js`: efeitos e ambiente sintetizados por WebAudio (golpes, arco, magia, poção, equipar, passos por terreno). Volumes na aba Menu.
- `music.js`: trilha RPG composta em código, uma música por bioma (aldeia, floresta, rio, mar, pântano, serra, neve, deserto, oásis, mina, covil, cemitério, vulcão, casa) mais combate e combate sombrio. Só muda ao trocar de bioma ou entrar/sair de combate. Faixas próprias: `audio/music/index.json` (`{"village":"village.mp3"}`) + arquivos na mesma pasta.
- `remotefx.js`: magias e flechas de outros jogadores (o servidor repassa `fx` no sync); liga/desliga em Menu > Gráficos. Telas grandes desenham menos pixels (`Quality.renderScale`).
- `quests.js`: missões de NPC com marcador `!`/`?`, entrega segura e integração ao diário. Novas missões: `Quests.add({...})`.
- `content.js`: carvão e mithril, aço e mithril (fornalha), agricultura (canteiros, sementes do Fazendeiro, crescimento em tempo real), alquimia (caldeirão) e encantamento (mesa). Os itens/peças são colocados uma única vez por mapa (`m.c3`), sem sobrescrever o que o admin editou.
- `world2.js`: Bestiário (aba Ofícios), Casa do Aventureiro e Catacumbas com o Lich Rei Ossian.
  - A casa é o mapa `casa`: cada jogador decora a sua (guardada em `playerData.house`); os móveis são reconstruídos localmente e nunca vão para o mundo salvo.
  - **Desenho da casa:** `houseroom.js` (sala, paredes, lareira, janelas, tapetes, porta de saída, fantasma do editor e clique por aquilo que se vê) e `housefurn.js` (cada móvel, com os 4 lados, banheira com quem está dentro e miniaturas do editor). O chão que a peça ocupa no editor (`o.base`) é o mesmo de antes; `o.foot` é a parte sólida e só pode ser menor, então casas já decoradas não precisam de ajuste.
  - **Aluguel (Dev > Casas):** o Admin recebe por fora e libera a casa por um tempo; renovar soma ao que falta. Os prazos ficam em `db.rent` (`houserent.js`; a tela é `public/houserent.js`), nunca no save do jogador.
    - Vencida: a casa fecha para o dono e os convidados, com tudo guardado, e quem está dentro sai. O Admin sempre entra.
    - 15 dias depois (`GRACE_MS`, contados de quando o servidor viu vencer): móveis, estoque e convidados são apagados e as portas ficam sem dono. O que havia vai para `casas-removidas.log` na pasta de dados, fora do banco; sem conseguir gravar esse registro, nada é apagado.
    - **Baú da casa** (`playerData.chest`, 60 espaços, janela de `bank.js`): vem com a casa (`World2.ensureChest`), só o dono abre e o conteúdo nunca vai para os convidados (`/api/house` só manda os móveis). Fica fora de `playerData.house`, então nem o fim do aluguel nem a troca de dono da porta o apagam: com a casa fechada, encerrada ou sem porta, o banco mostra a aba *Baú da casa*, só para retirar. `npm run test:chest`.
    - **Casa sem registro em `db.rent` não tem prazo** e nunca é apagada. É o caso de todas as que já existiam.
    - `playerData.house.rv` conta quantas vezes a casa foi apagada: um save com `rv` diferente do servidor (aba antiga) não traz os móveis de volta. Mundo salvo com dono de casa encerrada também perde o dono até ela ser liberada de novo.
  - **Porta de casa (Dev):** no painel Dev > Estações, "Porta de Casa (dono)" — coloque sobre a porta de qualquer construção e informe o nome do dono. A peça é invisível (só aparece tracejada no modo Dev e como plaquinha quando o jogador chega perto). O dono decora e convida jogadores por nome (Decorar > Visitantes autorizados); a lista fica em `playerData.house.guests` e o acesso é checado no servidor (`POST /api/house`). Cada casa é uma instância separada no multiplayer (`casa_<dono>`).
  - **Editor de casa (estilo Dev):** botão *Decorar casa* abre painel com abas Loja / Estoque / Na casa / Visitas. Comprar move o móvel para o **Estoque**; clicar no item o "segura" e um fantasma segue o mouse (encaixe de 8 px, verde = cabe, vermelho = não cabe). **R** gira (tapetes e móveis), clique coloca, botão direito/Esc cancela, clicar numa peça a pega para mover, **Guardar** devolve ao estoque. Limite de 60 peças; `playerData.house` guarda `items` (`k,x,y,r`), `stock`, `train` e `exit` (saída correta ao recarregar dentro da casa); tudo sanitizado em `security.js`.
  - **Móveis de treino** (comprados): manequim (Combate), alvo de arco (Arco), saco de pancada (Defesa), biblioteca (Magia), banheira quente (Vitalidade + cura 25%). **Treino automático (AFK)**: um clique e repete sozinho até andar, levar dano, abrir o editor ou clicar de novo. **XP fixa por sessão** (padrão 40 XP / 8 s), sem limite diário; o admin edita a XP de cada móvel e os segundos por sessão na aba **Dev → Treino** (guardado em `gameMaps.casa.trainXp/trainSecs`). Móveis girados mostram frente, costas e perfil com profundidade e sombra.
  - **Isolamento:** cada dono sincroniza em `casa_<dono>`; o servidor recusa entrar em casa alheia sem convite.
  - Os mapas `casa` e `catacumbas` (e a entrada no Covil) são criados pelo admin no login e salvos no servidor; jogadores comuns os recebem depois disso.
- `ui.js` e `ui.css`: tema, tela de login, livro de ofícios, guia (H), primeiros passos.

## Mundo expandido: 26 mapas novos (`public/maps2.js`)

**História.** Aldeburgo prospera, mas o **Rei Esquecido Aldric** despertou na cripta sob o Cemitério das Brumas e o general **Morthak** reergueu a Fortaleza para servi-lo; ao sul, o **Dragão Negro Kharzul** acordou no vulcão. A Coroa abriu a **Vila Real** e chama aventureiros: a oeste o bosque élfico de Silvaluz guarda a torre do **Mago Louco Zarthul**; ao sul o Vale do Rio leva ao Porto de Marés e ao Pântano (covil do chefe goblin **Grakk**); a leste o deserto esconde as ruínas do **Faraó Sahr-Kal**; ao norte a serra leva à mina abandonada (**Grumbak**) e ao Vale Gelado do gigante **Hrimgar**.

**Como funciona.** O admin, ao entrar, cria os mapas que faltam (`World2.placeInWorld` → `Maps2.place`); tudo é idempotente (mapa só nasce se `!maps[id]`; portas em mapas antigos levam a marca `c6` + `Content.mark()`). Os outros jogadores recebem os mapas pelo `worldData` salvo no servidor. Os mapas externos se ligam **andando até uma abertura de estrada na borda** (seção *Passagens naturais*); só lugares fechados (masmorras, cavernas, torres, túmulos) usam portal, sempre numa entrada física desenhada no cenário. Dentro das cidades há banco e guardas/mercadores numa zona sem monstros. O nome do portal agora aparece em cima dele e na dica.

**Criaturas garantidas (`b.topUp` / `Maps2.refill`).** Em mapas de cenário lotado (floresta, salas de masmorra) o posicionamento aleatório antigo desistia e deixava ~87 criaturas sem nascer (inclusive Dragão Negro, Ent Ancião, Aranha Venenosa). Agora `Builder.finish` completa cada pedido de `b.mobs` (até 1500 tentativas, ampliando a região, fora de zona segura/água/sólidos) e `Maps2.refill(maps)` repara mundos já salvos (marca `c6.mtu`), sem duplicar nem mexer em mapas já completos.

| id | Nome | Tamanho | Nível sugerido | Liga com |
|---|---|---|---|---|
| campos | Campos de Aldeburgo | 2000x1400 | 1-5 | Vale do Rio (oeste), Estrada do Rei (leste) |
| estrada_rei | Estrada do Rei | 1600x700 | 3-6 | Campos (oeste), Vila Real (leste) |
| vila_real | Vila Real | 1800x1300 | cidade | Estrada do Rei (oeste), Estrada das Areias (leste), Estrada Sombria (sul) |
| trilha_elfica | Trilha Élfica | 700x1600 | 6-10 | Floresta Sombria (leste, ponta sul), Silvaluz (oeste, ponta norte) |
| silvaluz | Bosque Élfico de Silvaluz | 2000x1400 | 12-20 | Trilha Élfica (leste); porta da Torre do Mago |
| torre_mago | Masmorra da Torre do Mago | 1600x1400 | 34-65 | porta da torre em Silvaluz |
| estrada_costa | Estrada da Costa | 700x1600 | 4-8 | Vale do Rio (leste), Porto de Marés (sul) |
| porto_mares | Porto de Marés | 1800x1300 | cidade | Estrada da Costa (norte), Praia dos Naufrágios (oeste) |
| praia_naufragios | Praia dos Naufrágios | 2000x1400 | 9-14 | Porto de Marés (leste) |
| pantano | Pântano de Brejo Negro | 2000x1400 | 10-16 | Vale do Rio (norte); caverna do Covil dos Goblins |
| covil_goblins | Covil dos Goblins | 1600x1200 | 8-28 | caverna no Pântano |
| estrada_areias | Estrada das Areias | 1600x700 | 10-14 | Vila Real (oeste), Deserto (leste) |
| deserto | Deserto de Sahr | 2000x1400 | 14-22 | Estrada das Areias (oeste), Oásis (leste) |
| oasis | Oásis de Lahur | 1600x1100 | cidade | Deserto (oeste); escadaria das Ruínas |
| ruinas | Ruínas de Sahr-Kal | 2000x1400 | 28-45 | escadaria no Oásis |
| trilha_serra | Trilha da Serra | 700x1600 | 12-18 | Mina de Pedra (sul), Pedralta (norte) |
| pedralta | Pedralta | 1800x1300 | cidade | Trilha da Serra (sul), Passo Gelado (leste); entrada da Mina Abandonada |
| mina_abandonada | Mina Abandonada de Pedralta | 1600x1200 | 20-45 | entrada de mina em Pedralta |
| passo_gelado | Passo Gelado | 1800x800 | 22-32 | Pedralta (oeste), Vale Gelado (leste) |
| vale_gelado | Vale Gelado de Hrimgar | 2000x1400 | 32-55 | Passo Gelado |
| estrada_sombria | Estrada Sombria | 700x1600 | 14-20 | Vila Real (norte), Cemitério (sul) |
| cemiterio | Cemitério das Brumas | 2000x1400 | 18-28 | Estrada Sombria (norte), Fortaleza (oeste); túmulo da Catacumba |
| cripta_real | Catacumba do Rei Esquecido | 1600x1400 | 30-70 | túmulo no Cemitério |
| fortaleza | Fortaleza de Morthak | 2000x1400 | 38-60 | Cemitério (leste), Vulcão (oeste) |
| vulcao | Vulcão Brasa-Viva | 2000x1400 | 45-65 | Fortaleza (leste); cratera do Ninho do Dragão |
| ninho_dragao | Ninho do Dragão Negro | 1600x1200 | 50-80 | cratera no Vulcão |

## Mundo expandido 2: "A Coroa Partida" (`public/maps3.js` e `public/story.js`)

**História.** Quando o Rei Esquecido Aldric caiu, a coroa dele se partiu em seis fragmentos que prendiam os males antigos do reino. A **Ordem do Eclipse**, liderada por **Vesperina**, está caçando os fragmentos para apagar o sol. O **Cronista Aurélio** (praça da Vila Real) manda o aventureiro atrás de cada fragmento, um capítulo por região, em ordem de nível. Cada capítulo termina num chefe de masmorra e numa volta ao Cronista.

**31 mapas novos** (mesmo construtor do `maps2.js`: `Maps2.H` exporta os ajudantes; os mapas entram em `Maps2.MAPS/LINKS` e as bordas em `Edges.EDGE_LINKS`, então `Maps2.place` + `Edges.migrate` criam tudo uma vez só no login do admin). Ids de entidade a partir de 1.100.000 (não colidem com os pacotes). Biomas sempre em transição com o vizinho:
| Região (capítulo) | Mapas | Nível | Liga com |
|---|---|---|---|
| Costa dos Ventos (1) | Falésias do Vento, Vila do Farol (cidade), Baía dos Piratas, Gruta dos Contrabandistas (masmorra) | 12-34 | Trilha Élfica (sul), Praia dos Naufrágios (norte) |
| Selva de Jade (2) | Mangue das Raízes, Selva de Jade, Aldeia de Yara (aldeia), Encosta Fumegante, Templo da Serpente (masmorra) | 16-50 | Pântano (sul), Vulcão (sul) |
| Areias Rubras (3) | Dunas Vermelhas, Cânion Escarlate, Savana Dourada, Sol-Poente (cidade), Ninho dos Escorpiões (masmorra) | 20-48 | Deserto de Sahr (sul) |
| Brumas do Noroeste (4) | Clareira das Fadas, Colinas Enevoadas, Vila Alta (vila), Planalto dos Ventos, Salões de Durmak (masmorra) | 18-58 | Silvaluz (norte) |
| Norte Silencioso (5) | Rota da Caravana, Estepe Ventosa, Tundra dos Uivos, Invernia (cidade), Geleira Azul, Lago Congelado, Picos de Cristal, Caverna da Rainha Gélida (masmorra) | 18-72 | Oásis (norte) e Vale Gelado (leste): fecha um anel areia → estepe → tundra → gelo |
| Noite de Corvália (6) | Charneca dos Corvos, Corvália (cidade), Bosque Morto, Solar Carmesim (masmorra) | 26-70 | Cemitério das Brumas (sul) |

Também: 61 criaturas novas (níveis na tabela `MOBS` do `balance.js`), 55 NPCs com nome próprio (cada um com `dbKey` próprio, então diálogo, loja e missões são só deles), clima/música por região (`env.js`, `music.js`), pesca (`fishing.js`), árvores (`econ.js`) e posições no mapa-múndi (`hub.js`). O Cronista Aurélio é colocado na Vila Real uma vez (marca `m.c8`).

**Missões (`story.js`): 84** = 53 da história (`story:'coroa'`, `ch` 0 a 6, base do futuro modo história; `Story.CHAPTERS` e `Story.list(ch)`) + 31 secundárias que ensinam ofícios nas cidades novas (pesca, cozinha, mineração, forja, agricultura, alquimia). Novo tipo de objetivo em `quests.js`: `talk` (levar um recado; a missão é entregue ao NPC de destino, que ganha o `?`). Campo `where` mostra o lugar no objetivo.

### História em seis livros (`public/lore.js`)
As seis pedras da coroa são brasas do sol apagado de Solaris e trancam o Abismo; quem usa a coroa vai sendo esquecido (foi o que houve com Aldric). Os livros 1 (Primeiros Passos) e 2 (A Coroa Partida) usam missões que já existiam; `lore.js` acrescenta **41 missões**: livro 3 em Solaris (13, nível 7-58), livro 4 sobre Aldric (8, 50-60, depois das missões do Rei), livro 5 sobre Kharzul (8, 60-78) e livro 6 nas Terras Sombrias (12, 56-78, exige os livros 2 e 3).
- `Story.BOOKS` alimenta a aba História do Diário. `req` de uma missão aceita uma lista (todas concluídas) e `lvl` é o nível de combate mínimo.
- `SCENES`: legenda na tela na queda de um chefe da história. `TALK`: fala que muda depois de uma missão. `Lore.caption`: legenda de quadros que muda para quem já fez a missão.
- `Lore.fix`: troca nomes antigos gravados no mundo salvo (Conselheiro Celso, Rainha Beatriz, Porto de Marés...), só onde o texto ainda é o original.
- Missão de derrotar: conta também a criatura que você feriu e outro jogador terminou (até 60 s, no mesmo mapa).
- **Teste**: `npm run test:lore` (`SHOTS=pasta` grava fotos).

### Passagens naturais entre mapas (`public/edges.js`)
Os mapas antigos e novos se ligam como um mundo contínuo: o jogador **anda até uma abertura de estrada na borda** e passa ao mapa vizinho (fade curto), chegando na abertura correspondente do outro lado. Nada de portal no meio do mato.
- **Dados:** cada mapa de borda tem `m.edges = [{id, d, a, b, to, td, ta, tb}]` (lado `n/s/e/w`, faixa `a..b` na borda, mapa destino, lado e faixa de chegada). `Edges.step` (chamado em `update()`) dispara a 22 px da borda, chega a 72 px do outro lado, com recarga de 40 quadros contra vai-e-volta. Mapa com `edges` ignora a lógica antiga de grade; mapa sem `edges` (casa, masmorras) segue como antes. O editor do admin continua funcionando: `edges` é só dado do mapa e o servidor guarda o `worldData` como veio.
- **Estrada nos dois lados:** a migração limpa um corredor de árvores, rochas e criaturas e pinta uma estrada (`paint` com id `c7_<ligação>_...`) em ambos os mapas; passagens com portão (Vila Real, Fortaleza, Pedralta) ganham duas torres de vigia.
- **Migração idempotente:** marca `m.c7[ligação:lado]`, `dg:<masmorra>` e `torches` em cada mapa e chama `Content.mark()`. Roda no admin (`World2.placeInWorld` → `Maps2.place` → `Edges.migrate`); jogadores novos e o segundo login do admin recebem o mundo salvo sem duplicar nada (verificado: mesma contagem de entidades, bordas, portais e tochas em 3 logins).
- **Geografia (`WM_POS` em hub.js):** Vale do Rio é o cruzamento (norte Aldeburgo, sul Pântano, oeste Estrada da Costa, leste Campos); Estrada da Costa -> Porto de Marés -> Praia dos Naufrágios; Floresta -> Trilha Élfica -> Silvaluz; Mina de Pedra -> Trilha da Serra -> Pedralta -> Passo Gelado -> Vale Gelado; Campos -> Estrada do Rei -> Vila Real -> Estrada das Areias -> Deserto -> Oásis; Vila Real -> Estrada Sombria -> Cemitério -> Fortaleza -> Vulcão. O mapa-múndi mostra as saídas de cada mapa (`m.edges` + portais).
- **Auditoria:** busca em largura sobre o grafo (bordas + portais) a partir de Aldeburgo alcança os 32 mapas jogáveis (a `casa` é só por porta); toda borda tem volta; os pontos de chegada e de saída de cada mapa estão livres e ligados entre si pelo `pfFind`.

### Masmorras com sentido
Cada masmorra tem **entrada física** desenhada no mundo (corpos sólidos em código, `Edges.installArt`) e a saída leva ao mesmo ponto. Interiores são escuros (`m.env`: `dark`/`dim`) com tochas a cada ~230 px de parede e ao lado da saída (`decor` `torch`, brilho no `env.js`).
| Masmorra | Entrada | Onde |
|---|---|---|
| Catacumba do Rei | túmulo com escada | ponta leste da estrada do Cemitério |
| Catacumba (Lich) | túmulo | Covil (Aldeburgo) |
| Torre do Mago | porta da torre (prédio) | Silvaluz |
| Covil dos Goblins | boca de caverna | Pântano |
| Ruínas de Sahr-Kal | arco com escadaria | Oásis (clima nublado) |
| Mina Abandonada | portão de mina | Pedralta |
| Ninho do Dragão | borda da cratera | Vulcão |

### Clima por região (`env.js`)
O clima vem de um relógio global (sem sincronizar com o servidor): um ruído suave em janelas de ~6 min, comparado com um limiar por região. As intensidades (0 a 1) **nunca mudam mais que 12%/s** (`RATE`; medido <= 14%/s) e a luz/escuridão e o fator interior/exterior usam o mesmo limite, então nada vira de repente. Perto da borda o alvo se mistura com a região vizinha (até 50% na própria borda, em 30% do mapa), então a transição acontece andando. Interiores têm alvo 0 de tudo (sem chuva).
| Região | Mapas | Clima possível |
|---|---|---|
| Temperado | Aldeburgo, Campos, Estrada do Rei, Vila Real | chuva, tempestade rara, neblina matinal |
| Floresta | Floresta, Trilha Élfica, Silvaluz | chuva frequente, neblina |
| Rio | Vale do Rio | chuva, neblina |
| Serra | Mina de Pedra (interior ralo), Trilha da Serra, Pedralta | chuva leve, neblina |
| Gelo | Passo Gelado, Vale Gelado | neve e neblina |
| Litoral | Estrada da Costa, Porto de Marés, Praia dos Naufrágios | chuva, tempestade (a mais forte do mundo), neblina |
| Pântano | Pântano de Brejo Negro | neblina densa, chuva |
| Estrada das Areias / Deserto | Estrada das Areias, Deserto | areia ao vento, calor |
| Oásis | Oásis de Lahur | calor leve, areia rara |
| Sombria | Estrada Sombria | neblina sombria |
| Cemitério | Cemitério das Brumas | neblina sombria, chuva |
| Fortaleza | Fortaleza de Morthak | chuva, tempestade, neblina, cinzas, névoa sombria |
| Vulcão | Vulcão Brasa-Viva | cinzas, calor |
| Interior | casas, cavernas, catacumbas, torre, ninho; Ruínas e Mina Abandonada ficam em penumbra (`dim`) | nenhum, escuro com tochas |
API compatível: `Env.rainLevel`, `weatherLabel` (pesca e Vida procuram "Neblina"/"Chuva"), `isNight`, `daylight`, `rangeMul`, `setDebugFrac`; novos: `forceWeather('auto'|'clear'|'rain'|'storm'|'fog'|'snow'|'sand'|'ash')`, `state()`, `targets()`, `regionOf(id)`.

### Linha de visão (`public/los.js`)
Não se ataca (nem se é atacado) através de paredes. `LOS.clear(ax,ay,bx,by)` testa o segmento contra as caixas de colisão (`getHitbox`) dos sólidos altos (casas, muros, rochedos, colunas, árvores, estátuas); objetos baixos (cercas, barris, arbustos, minérios, lápides, caixotes) não bloqueiam. Vale para: ataque corpo a corpo e à distância do jogador (sem linha de visão a mensagem "Sem linha de visão: contorne a parede." aparece e o personagem contorna), projéteis (somem na parede: "O tiro bateu na parede.") e criaturas (só enxergam e golpeiam com linha livre). O servidor não valida alcance nem parede: o dano vem do `combatLogs` do cliente, limitado só por orçamento de dano; a validação de linha de visão é do cliente.

### Aviso do Colosso de Pedra
Faixa fina de uma linha no topo (`#wb-hud`: "Colosso mm:ss · <mapa>"; no mapa dele, com barra de 90 px) e anúncios (`#wb-ann`, `Life.ann`) que somem em ~5 s ou ao clicar. No celular ficam centralizados no topo, em fonte menor, sem cobrir joystick nem botões.

Também adiciona 38 criaturas novas (mescladas em `npcDB` só se ainda não existirem) e 11 decorações novas (rochedo, cacto, palmeira, barco, árvore seca, coluna, sarcófago, lava, juncos, espinho de gelo, rede). O mapa-múndi (`hub.js`) está descrito na seção abaixo.

## Proteção contra clique acidental e Ofícios
- `public/itemsel.js`: na mochila (e nos slots equipados) um clique só **seleciona** o item e mostra a barra Usar/Comer/Equipar · Jogar fora · Cancelar; clique/toque duplo usa direto; Esc, clicar fora ou trocar de aba cancela; arrastar (`inv2.js`) não seleciona. Menu > **Confirmar uso de itens** (padrão ligado, `localStorage ms_confirm_use`) volta ao clique direto. Barra rápida 1–5 continua direta. Compras caras (NPC ≥ 100 moedas) e do mercado pedem um segundo toque.
- Ofícios (`ui.js`): clicar numa receita só a seleciona (detalhe no topo: ingredientes possuídos/necessários, resultado, quantidade −/+/Máx); apenas o botão **Criar** (ou Enter no campo/receita focada) fabrica (`craftItem(nome, vezes)` em `index.html`, com `craftInfo` para máximo possível). O painel só é reconstruído quando algo muda (antes, cliques se perdiam quando a lista era redesenhada entre o botão pressionado e solto).

**Auditoria de servidor: persistência, economia e operação (acrescentado)**
- Variáveis extras: `HOST` (endereço de escuta; o `oracle-setup.sh` usa `127.0.0.1` atrás do Caddy), `SYNC_IP_MAX` (sync por IP/s, padrão 600). Com `STORAGE` vazio e já existindo `database.sqlite`, o servidor **recusa iniciar** (evita subir um banco vazio por engano).
- Gravação: `database.json` é escrito de forma atômica (tmp + fsync + rename + fsync da pasta), com `.bak` e snapshots por hora. Na partida o servidor tenta `.json`, `.tmp`, `.bak` e `backups/`; se tudo estiver ilegível ele **sai com erro sem apagar nada** (cópias `.corrompido`, máx. 3). SIGTERM/SIGINT salvam e fecham o banco; erro não tratado repetido ou falta de memória encerram o processo para o systemd reiniciar. Operações de dinheiro/itens (mercado, troca, missão especial, presentes, save com pendência) gravam em disco na hora (`persistNow`).
- Economia: mercado, troca e missões especiais só liberam o que estiver **salvo antes** no personagem (nonce/escrow); cada oferta, compra, cancelamento, ack de correio e troca só vale uma vez, mesmo com requisições paralelas. Correio limitado (1000; compra recusada acima de 900). Créditos de correio/troca só são descontados do orçamento de `security.js` uma vez. Infrações iguais seguidas contam no máximo 1 a cada 20 s; erro de envelope só gera log e é corrigido sem punir.
- `/api/save`: aceita `seq` crescente opcional (saves antigos são ignorados) e responde `adjusted`/`warn:'ADJUSTED'`/`warnings` quando o servidor corrige algo; suspensão devolve **423 `code:'LOCKED'`** com `until`/`retryAfter`; também `400 INVALID` e `429 RATE`. Novas rotas: `GET /api/me` (estado salvo) e `POST /api/admin/unlock` (admin libera uma conta). O sync devolve `kills[]` (mortes confirmadas) e `lock`. Acertos a mais de 1400 px do mob são ignorados. Respawn e chefes são decididos no servidor (chefe de mundo pelo relógio do evento, `extras.bossHour`).
- Mundo (admin): o servidor valida o mapa enviado (nomes, `casa_*`, ids únicos, tipos, dimensões; recusa mundo vazio, `itemDB`/`npcDB` vazios), mantém backup do mundo anterior (≤ 1 a cada 5 min, 20 arquivos) e devolve avisos. Nomes de conta reservados (`admin`, `sistema`, propriedades de objeto etc.) são recusados no registro; admin tem limite de ritmo e as ações ficam no log.
- Logs rotativos numerados (`security.log` e `gifts.log`, com `LOG_KEEP`). `deploy/hook.js`: corpo máx. **1 MB**, assinatura comparada em bytes, `HOOK_REPO` opcional, `node --check` antes de reiniciar e rollback automático se o jogo não subir. `deploy/oracle-setup.sh` é idempotente: usuário `miniscape` sem root, env com permissão 600, unit systemd com limites, `DATA` em 750, backup diário (14 dias) e logrotate.

## Notas de operação
- Nada disso exige reinstalar mapas: o conteúdo novo entra sozinho no mundo salvo quando o admin entra (o mundo é salvo logo em seguida). Quem já editou os mapas mantém tudo.
- Dados de jogador (fazenda, buffs, missões, bestiário, casa) ficam em `playerData`, salvo no servidor.

## Rede, grupo, troca e SQLite
- `wsserver.js`: WebSocket em `/ws` sem dependências. O cliente (`public/net.js`) usa WebSocket para o sync e cai para HTTP sozinho se o host não suportar (tenta 3 vezes e desiste). Nada muda no jogo se o WebSocket não funcionar.
- `chatsrv.js` e `public/fala.js`: a conversa. Cada linha tem a hora (`t`, crescente, também é o número da linha) e quem falou (`u`); o navegador mostra data e hora no relógio de quem lê e faz o balão sobre a cabeça de quem fala (HTML por cima do canvas; `Fala.mark` recebe o ponto do desenho do jogador, montado, voando ou em forma de dragão). Fala de grupo e de guilda só chega, em linha ou balão, a quem é do grupo ou da guilda. Entrar com a senha começa a conversa do zero (`cs` na sessão); recarregar ou voltar de uma atualização continua a mesma. O servidor guarda as últimas 50 linhas por até 12 h, só para essa volta, e o convite de casa espera a pessoa entrar por até 30 dias. Teste: `node tests/fala.js`.
- `onlinesrv.js` e `public/online.js`: quem está online, mensagens entre dois jogadores e bloqueio (abas **Online** e **Mensagens** da janela Social; ações por `social.js`). `GET /api/online` devolve só `{ n }`, sem login, para a tela de entrada; a conta é refeita no máximo a cada 5 s. O Admin não entra no número nem na lista, e o mapa de ninguém sai do servidor (só "neste mapa"). Limites: 3 mensagens sem resposta, 6 conversas novas a cada 10 min, convite repetido espera 30 s (2 min se foi recusado), 8 convites por minuto. Mensagens ficam na memória por até 12 h e atravessam o reinício em `live.json`; bloqueios ficam em `db.blocks`. Teste: `npm run test:online`.
- `social.js`: grupo (até 5, vida dos membros na tela, chat só do grupo com `/g texto`) e troca entre jogadores em fases: convite, oferta, os dois confirmam, cada lado tira as peças da mochila para um depósito salvo no personagem, só então cada um recebe. Se algo falhar, o depósito volta. Trocas pendentes ficam gravadas no banco até os dois confirmarem. Itens encantados não são trocáveis.
- `STORAGE=sqlite` (opcional, Node 22.5+): grava em `database.sqlite` (uma linha por conta, só o que mudou) em vez de `database.json`. Na primeira execução o `database.json` existente é importado e mantido. Sem a variável, tudo continua como antes. Backups por hora em `backups/` (`.sqlite` neste modo). O `deploy/oracle-setup.sh` já liga `STORAGE=sqlite` (instalação nova ou reexecução). Num servidor que já está no ar: `echo STORAGE=sqlite | sudo tee -a /etc/miniscape.env && sudo systemctl restart miniscape`. Depois de ligar, não tire a variável (o servidor recusa iniciar sem ela para não subir com o JSON antigo).

## Vida no mundo, mercado e ranking
- `public/life.js`: conquistas (com título ao lado do nick), 3 missões diárias por dia (mudam à meia-noite, com sequência e bônus), pesca por clima e hora (salmão na chuva, enguia na neblina, peixe-lua à noite, carpa dourada de dia), emotes (balões; `/e heart`) e o **Colosso de Pedra**, chefe de mundo que só existe com o evento ligado (Dev > Eventos, padrão DESLIGADO). O admin clica no mapa onde ele fica (`toggles.colossoEm`); ele desperta na hora, fica 25 minutos e volta a cada 1 h contada de `toggles.colossoT` (`extras.bossInfo`). Mudar de lugar mantém a vida e o relógio; o servidor recusa golpes nele fora do mapa e do horário. Desenho em `public/pixelcolosso.js`. Todo mundo que causar dano ganha a recompensa. O chefe não é salvo no mundo.
- `public/uiwin.js`: janelas e HUD que se adaptam à tela (só no computador; no celular a escala é 1). Escala `--ui` pelo tamanho da janela do navegador e pela opção Menu > Interface > Tamanho; posições em pixels de tela feitas em JS devem ser divididas por `UIWin.z()`. `UIWin.frame()` monta a moldura padrão (título, abas, corpo que rola, × sempre à vista), e clicar fora ou Esc fecha (`mustKeep` protege troca, convites e formulários preenchidos). Também cuida da barra de menus (K J L M B O T), do seletor de emotes e do painel inferior (`#hud-dock`: vida, mana, habilidades e barra rápida).
- `public/fps.js`: ritmo do desenho. As contas do jogo rodam a 60 por segundo e o desenho acompanha a tela; `Fps.k` diz quantos sessenta avos de segundo passaram desde o quadro anterior, `Fps.game()` e `Fps.browser()` são as taxas mostradas em Menu > Gráficos e `Fps.cap()` é o limite escolhido (`ms_fps_cap`, 0 = sem limite). O teto é sempre o do navegador: nada na página passa dele.
- `public/atlas.js`: folha de figuras. Para a placa de vídeo, cada canvas pequeno é uma troca de textura; as figuras prontas, marcadas com `Atlas.still(canvas)`, são copiadas para poucas folhas grandes e o desenho sai delas, com a mesma imagem. Só marque figura que ninguém vai mudar (pedir o contexto dela de novo tira a marca). `Atlas.rect(ctx, cor, x, y, l, a)` faz o mesmo com quadradinhos de cor. Sem placa de vídeo, ou se medir que atrasa o quadro, ela se desliga sozinha.
- `public/netfps.js`: contador pequeno de quadros por segundo e ping no canto da tela (liga e desliga em Menu > Gráficos, `ms_netfps`). O ping é a menor ida e volta dos envios que o jogo já faz (`Net.ping()`), então não gera tráfego.
- `public/hudfull.js`: modo tela cheia da HUD. O medalhão na emenda do painel (ou a tecla **U**) gira e recolhe o painel lateral; o mapa ocupa a janela e ficam só vida, mana, habilidades, itens, minimapa e atalhos pequenos (`html.hf`). Loja, banco e as teclas I/C/H abrem o painel por cima do mapa sem sair do modo (`body.hf-peek`). O canvas é redimensionado uma vez e a animação é só translação. O chat some quando parado e volta com mensagem nova. A escolha fica no aparelho (`ms_hudfull`). No celular esconde missão, relógio, Social, Diário e Jornada.
- `public/hub.js`: Diário do Aventureiro (tecla **J**; **M** abre o mapa): diárias, conquistas, mercado, ranking, mapa-múndi e emotes.
- `extras.js` (servidor): `/api/market` e `/api/rank`. O mercado usa **correio com confirmação**: quem vende/compra grava a operação pendente no personagem antes de falar com o servidor (o mesmo `nonce` nunca duplica), e itens/moedas chegam pelo correio, que só é apagado depois que o cliente entrega e salva. Taxa de 5%, anúncios de 3 dias (depois voltam pelo correio), no máximo 8 por jogador. O ranking sai dos personagens salvos (cache de 30 s).
- `public/inv2.js`: arrastar e soltar (mouse e toque) na mochila: trocar de lugar, pôr na barra rápida ou jogar no chão (pilhas perguntam a quantidade; itens encantados não podem ser jogados).
- `public/qol.js`: barra rápida (teclas 1–5): o jogador arrasta qualquer item da mochila para um slot (guardado por nome em `player.qb`); botão direito limpa, arrastar troca de lugar e qualidade gráfica (Menu; ajusta sozinha se o jogo ficar lento).
- `public/fx.js`: números de dano (com golpes fortes), morte animada e partículas (poeira, lascas, faíscas, respingos).
- `public/sfx.js`: chuva em camadas (lençol de água + gotas individuais), vento, pássaros, grilos, coruja, sapos, água e pingos de caverna, tudo gerado por código.

## Pesca, ataque à distância, água e desempenho
- `public/fishing.js` (pesca, reescrita): **Rede** e **Vara** com escolha de modo, lançamento animado, minigame e 24 espécies.
  - **Escolher o modo:** ao interagir com um ponto de pesca (clique, Espaço ou toque) tendo rede e vara, abre um seletor compacto (Rede / Vara com trocador de isca ◀ ▶: automática, as iscas que você tem, ou sem isca). Se só tem uma ferramenta, vai direto; sem nenhuma: "Você precisa de uma rede ou vara de pesca". A escolha fica em `localStorage` (`ms_fishmode`) e, durante a pesca, a barrinha embaixo mostra **◀ isca ▶ · Trocar modo · Parar**. Botão direito no ponto continua oferecendo Rede ou Vara direto.
  - **Lançamento:** o personagem arremessa; a linha (curva leve, ponta da vara calculada a partir da mão do desenho, nas 4 direções) voa até 120-200 px, sempre sobre água (escolhe a direção com mais água), a boia cai com respingo e ondas, balança, e quando o peixe belisca ela afunda com bolhas e aparece o **!** sobre o personagem. Há ~1,3 s para fisgar (**Espaço**, clique, toque, botão **AÇÃO**); perdeu a janela, o peixe escapa e a isca é consumida (a isca só é gasta quando o peixe morde). A rede é um lançamento curto: a rede boia, e é puxada de volta com os peixes.
  - **Minigame (vara):** barra vertical ao lado do personagem. Zona **verde** = onde o peixe está (ele puxa e dá arrancadas conforme a espécie); o cursor branco é a tensão da linha: **segure** (Espaço, botão do mouse, toque na tela ou botão AÇÃO) para subir e **solte** para descer. Medidor da esquerda = captura (enche no verde, esvazia fora; zerou, o peixe escapa); medidor da direita = linha (enche no topo vermelho; cheio: "A linha estourou! O peixe escapou", perde peixe e isca, nunca a boia). Dificuldade = raridade + tamanho do peixe − nível de Pesca − tier da isca (zona menor, mais rápida, mais arrancadas). Esc, andar ou levar dano cancela. Tudo roda no desenho do mundo (sem DOM por quadro).
  - **Espécies** (`SPECIES` em fishing.js; raridade comum, incomum, raro, épico, lendário; cm e kg sorteados na faixa de cada espécie, peixe grande dá mais XP e, os gigantes, 2 unidades): rios/lagos (Tilápia, Carpa, Truta, Salmão, Carpa Dourada, Peixe-lua), mar (Sardinha, Robalo, Atum, Peixe-espada), pântano (Bagre-do-Brejo, Piranha, Enguia Elétrica), gelo (Peixe-do-Gelo, Esturjão Glacial), oásis (Lambari-do-Oásis), caverna (Peixe-Cego, Peixe-Lanterna, Coelacanto) e lava (Peixe-Brasa, Peixe-dragão de Lava), mais Bota Velha e Baú do Tesouro. O tipo de água vem do mapa (`zoneOf`: pantano, praia/porto/costa, vale/passo gelado, oásis/deserto, vulcão/ninho, minas/cavernas/criptas, senão rio). Clima ainda pesa (salmão na chuva, enguia na neblina, peixe-lua à noite, carpa dourada de dia). Sem isca: só peixes comuns; iscas melhores aumentam raros e grandes (e baú, na Dourada). Foram adicionados lagos com ponto de pesca em `vale_gelado`, `vulcao` e `mina_abandonada` (`maps2.js`; só valem para mundos novos ou após "Instalar mapas novos").
  - **Diário de pesca** (Menu): espécies pescadas, recorde de cm/kg, quantidade, raridade e o bônus do prato. Fica em `playerData.fish = {espécie:{max,kg,count}}`; o servidor (`cleanFishData` em `server.js`) descarta qualquer outra estrutura, e valida também `playerData.buffs`.
  - **Cozidos e bônus:** cada peixe tem versão crua e cozida (`<Peixe> Cru/Cozido`; Truta e Robalo continuam "Assado"). O prato cura por raridade (8 a 48) e dá bônus temporário: Pesca rápida, XP de pesca, Sorte de pesca, Regeneração (vida), Mana, Força e Defesa (os dois últimos usam os efeitos que já existiam, `Content.buff`). Bônus do mesmo tipo não acumulam, só renovam a duração (mantém o maior valor). Aparecem como ícones pequenos com tempo no canto direito do jogo. Cozinhar peixe pode queimar (`Peixe Queimado`; 26% no nível 1, cai 1,2% por nível de Culinária, mínimo 2%).
  - **Compatibilidade:** iscas (Minhoca, Brilhante, Camarão, Dourada), escolha de isca pela mochila (`itemsel.js`), barra rápida, `Rede de Pesca` (migração de `Net`), conquistas (`rarefish`, `chests`) e missões diárias seguem iguais. API de teste: `Fishing.roll({zone, L, bait, weather})`, `Fishing.state()`, `Fishing.cfg.wait`, `Fishing.cfg.force = {id, t}`, `Fishing.setHold('test', bool)`.
- Bug da rede: o item se chamava `Net` mas o nome guardado era `Fishing Net`, e o código procurava o nome `Net` (nunca achava). Agora é `Rede de Pesca` (chave = nome); contas antigas (mochila, banco, equipamento, barra rápida) e lojas são migradas sozinhas no login (`Fishing.migrate/merge`).
- Ataque no clique: com arco ou cajado, clicar no inimigo (mouse ou toque) faz o personagem parar no alcance (arco 220, cajado 200, com linha de visão), virar e atacar sozinho no ciclo normal (gasta flechas/runas; sem flechas mostra "Sem flechas equipadas!" e para; sem runas o cajado usa o Dardo Arcano). Fora do alcance ele persegue só até entrar; clicar no chão, em outra coisa ou andar cancela. Corpo a corpo não mudou. Um anel vermelho marca o alvo.
- **Alvo marcado** (`focusTarget`, `liveFocus()` em `index.html`): o primeiro inimigo atacado (Ctrl, botão Atacar, clique ou habilidade) fica marcado, e o Ctrl e as habilidades de alvo seguem só nele, mesmo com outro mais perto. Fora do alcance, o Ctrl vai atrás dele. Andar ou clicar no chão não desmarca; clicar em outro inimigo troca. Solta quando ele morre, na troca de mapa ou a mais de 500 px. Habilidade que não alcança o marcado usa o mais próximo, sem trocar a marca. Teste: `npm run test:focus`.
- Água: bichos terrestres não entram na água (e, se já estão dentro, saem para a margem); voadores ignoram; cobras nadam. Quem está na água é desenhado com só a parte de cima aparecendo (linha d'água, ondinhas e parte de baixo esmaecida), inclusive o jogador. A colisão do jogador não mudou. `Art.isWater(mapa, x, y)` usa uma grade refeita quando a pintura muda.
- Desempenho (`artworld.js`): o chão e toda a pintura (caminhos, água base, costa) ficam num cache por mapa, refeito só quando o mapa muda (enquanto o admin edita, a pintura é desenhada ao vivo e depois reassada); só as ondinhas da água são animadas. Árvores, prédios e decoração viram sprites em canvas (cache LRU); fumaça e bandeiras dos prédios continuam animadas ao vivo e desenhos que se mexem de verdade (fonte, cristal, moinho...) continuam vetoriais. O contexto 2D é `alpha:false, desynchronized:true`; sem `ctx.filter` nem `shadowBlur`. **Menu > Gráficos** (Alto/Médio/Baixo, `localStorage ms_quality`): Baixo corta partículas ambientes, luzes, sombras de criaturas e ondinhas; se o fps medido ao entrar ficar abaixo de 40 o jogo passa sozinho para Médio (e abaixo de 26 para Baixo), a menos que o jogador já tenha escolhido.
- **Sem engasgo andando:** o chão (blocos de 512 px) é montado em segundo plano por `groundwork.js` (Web Worker com os mesmos arquivos de desenho; lista em `FILES`), com a volta da tela e a chegada dos mapas vizinhos prontas antes de aparecer. O worker só recebe as pinturas (`type:'paint'`) e os campos simples dos mapas mais `edges`: o desenho do chão não pode depender de outra coisa. Sem suporte ou com erro, monta na hora como antes. `warm.js` adianta casas, árvores, pedras e decoração em volta da tela, com tempo limitado por quadro. Ao entrar num mapa, uma cortina escura curta (no máximo 1,2 s) cobre o que ainda falta.

## Deploy automático (Oracle/VPS)
`deploy/oracle-setup.sh` instala tudo; `deploy/hook.js` é um webhook que o GitHub chama a cada push na `main`. A VM faz `git fetch`, `npm install`, reinicia o jogo e confere `/healthz`; se o jogo não subir, volta sozinha para a versão anterior. O webhook só aceita chamadas com assinatura HMAC (segredo em `/etc/miniscape.hook`). As contas ficam em `/var/lib/miniscape`, fora do código, e nunca são tocadas pelo deploy. Logs: `journalctl -u miniscape-hook -f`.

Servidor de produção: https://miniscape2d.duckdns.org (Oracle Cloud, São Paulo).

## Mapa-múndi, moedas e celular

**Mapa-múndi (`hub.js`, tecla M).** Lista *todos* os mapas (menos `casa`/`casa_*`), cada um em uma célula própria: `WM_POS` fixa a geografia dos mapas conhecidos (Aldeburgo no centro; oeste = floresta/Silvaluz/torre; leste = Campos, Vila Real, deserto; norte = serra, Pedralta, gelo; sul = Vale do Rio (cruzamento), costa, porto, praia, pântano; sudeste = Estrada Sombria, cemitério, fortaleza, vulcão; masmorras ficam ao lado do mapa da entrada). Mapas fora da tabela usam `gridX/gridY` se a célula estiver livre; senão ficam na célula livre mais próxima de um mapa ligado por portal (determinístico). A grade se ajusta ao modal, tem botões − / + / Ajustar, arrasto com o mouse, rolagem nativa no toque e linhas tracejadas entre mapas ligados (por bordas ou portais; o painel do mapa lista as *Saídas*). Tocar num mapa mostra criaturas, NPCs, recursos e portais (não viaja, como antes). `gx/gy` de `maps2.js` foram alinhados a essa geografia.

**Moedas e pilhas.** O limite antigo (254 por pilha, em `addInvItem`/`invSpaceFor`/banco/fabricação/troca) virou `STACK_MAX = 2.147.483.647` para todo empilhável: Coins ocupa 1 slot só. Exibição: `fmtNum` (1.234.567) na dica/mercado/troca e `fmtQty` na célula (99.999, 100K, 1,2M, 2,1B). Banco junta pilhas e retira o que couber; `mergeStacks` roda no login e junta pilhas repetidas de Coins/empilháveis (mochila e banco) e corrige quantidades inválidas. Servidor: troca (`social.js`) e mercado (`extras.js`) aceitam quantidade/preço até 2.147.483.647; a troca ganhou o campo "Quantidade por clique". `playerData` segue opaco no servidor (só limite de tamanho).

**Ajustes de layout (revisão de bugs).** No celular (844x390) o texto de ação (`#action-text`) tem largura máxima `min(46vw, max(120px, 100vw-600px))` para não cobrir os botões Social/Diário; entre 851 e 1300 px de largura a dica de teclas (`#key-hints`) fica oculta (era cortada); com a barra rápida visível (`QuickBar.place`, `qol.js`) o chat fechado é limitado (`max-width`) para não passar por baixo dela. `Mimic.grant` (admin) não registra a peça se a mochila estiver cheia.

**Celular (`mobile.js`, `html.touch` em `ui.css`).** Liga em aparelhos de toque (`pointer:coarse`) ou com `?touch=1`. Só paisagem: em retrato aparece "Gire o celular para jogar" (+ botão Tela cheia, que também tenta `screen.orientation.lock('landscape')`). Canvas ocupa a tela (100dvh, safe-area, sem rolagem da página, `touch-action`/`overscroll-behavior` bloqueiam pinça, toque duplo e puxar para atualizar). O painel vira gaveta (botão da mochila; abre sozinha em loja/banco; tocar no mundo fecha). Metade esquerda: joystick flutuante discreto (8 direções, zona morta; toque curto = interagir como clique); metade direita: tap-para-interagir, segurar = menu. Botões AÇÃO (Espaço) e Atacar de 78/58 px, HUD de vida/mana compacto, chat como sobreposição (botão de chat), barra rápida compacta. Desktop não muda.

**Piscadas no celular.** Suspeitas principais: `desynchronized:true` (removido), canvas redimensionado dentro do quadro quando a barra de endereço/teclado/rotação mudava o tamanho (agora só em eventos, com debounce de 140 ms, via `resizeCanvas`), cache de chão em 2 canvases do tamanho do mapa (agora blocos de 512 px sob demanda, LRU de 48, no máximo 513x513 cada), `will-change`/`translateZ` no canvas e `backdrop-filter` sobre o canvas (removidos no toque). Menu > Gráficos: Baixo no celular desenha em 75% da resolução (`Quality.renderScale`); celular começa em Médio.

## Vistas de personagens e criaturas (frente / costas / perfil)
Jogador, NPCs e criaturas escolhem a vista pelo movimento (com histerese de ~8 quadros, sem piscar): andando para baixo/cima aparece de frente/costas, para os lados o perfil (espelhado). Parado, o jogador volta a olhar para a frente após ~2,8 s; NPCs olham para o jogador (cabeça/olhos acompanham, piscam) e nunca dão as costas parados. Em `public/art.js` cada espécie pode ter `S.especie.v = { front, back, side }` (+ `home`); sem `v` usa o desenho de perfil de sempre. Bípedes (goblin, orc, esqueleto, troll, golem, mago sombrio, fantasma, gosma, morcego), quadrúpedes/aves (lobo, javali, rato, vaca, ovelha, porco, cervo, galinha, coelho), aranha, cobra e dragões têm as três vistas; o ataque ganhou antecipação (recuo de ~5 quadros) e giro suave ao trocar de vista. Hitboxes e jogabilidade não mudam.

## Banco
- O banco é uma **janela à parte** (`public/bank.js`, `#bank-win`) sobre o mapa; a Mochila continua visível e ativa no painel (no celular a gaveta abre ao lado). Depositar: arraste da mochila para a janela, ou selecione o item e use **Depositar** (clique duplo deposita); retirar: clique no item do banco (1 / 10 / Tudo / Qtd) ou arraste para a mochila. Pilhas pedem quantidade (padrão Tudo); 120 slots, busca, **Depositar tudo**; Esc/X/afastar/abrir outra janela fecha; itens encantados e dados extras são preservados e o banco fica bloqueado durante trocas.

## Desmanche, compra em quantidade, conjuntos e atributos (`gear.js`, `stats.js`, `qty.js`, `recycle.js`)

**Desmanchar** (`Recycle`): botão "Desmanchar" no menu do item do inventário (só inventário; não vale para equipado, em troca/escrow ou com o banco aberto). Mostra "Você receberá:" antes de confirmar. Item normal devolve 50% (piso) de cada material da receita; se der 0 e a receita tiver 2+ unidades, devolve 1 do material principal; receita de 1 unidade não pode ser desmanchada (evita loop de XP de ofício). Item **encantado** devolve 35% dos materiais + **Pó Arcano** (1 + 25% do material do encanto por nível). Itens sem receita usam uma tabela de sucata. Pilhas são desmanchadas em lotes de `craftQty`, um lote por vez. Operação atômica com rollback (inventário cheio = nada acontece). Item encantado continua sem poder ser jogado fora: o aviso manda usar Desmanchar. API: `Recycle.can(item)`, `preview(item,lotes)`, `run(item,lotes)`, `ask(item)`, `blockReason`.

**Quantidade** (`Qty`): `Qty.pick({title,name,per,unit,cost,max,limits,onOk,...})` — campo, −/+, 1/10/Máx, total, máximo limitado por moedas/estoque/espaço, confirmação em 2 toques se total ≥ 100. Usado nas lojas de NPC (`Qty.shop`, compra atômica) e no mercado entre jogadores. No mercado, `extras.js` aceita `{a:'buy', id, nonce, qty, cost}`: `cost` precisa bater com `lotCost(price, qty, n)` (BigInt, mesma fórmula do cliente `Qty.mktCost`), senão "O preço mudou". Compra parcial mantém o resto do anúncio; anúncio de preço 1 só é comprado inteiro.

**Conjuntos** (`Gear.SETS`): capacete/corpo/arma/escudo evolutivos para guerreiro (Bronze, Ferro, Aço, Ouro, Mithril, Dragonscale), arqueiro (Couro, Cravejado, Lobo, Patrulheiro, Dragonhide + arcos e flechas Aço/Mithril/Dragão) e mago (Aprendiz, Adepto, Místico, Arcano + cajados Ar/Água/Terra/Fogo/Místico/Arquimago, runas Terra/Fogo). Tiers baixos na loja (ferreiro/mago), altos por forja (Barra de Ouro: 2 Minério de Ouro, ferraria 40) ou drop de chefe. Bônus de conjunto com 3 peças, ou com as 2 nos conjuntos que só têm cabeça e tronco (`Gear.need`). Novos slots: amuleto e anel (joias). Campos de item: `crit, critDmg, moveSpd, atkSpd, lifesteal, luck, dr, spellDmg, save, req{skill,lvl}, set, col, hat, robe, gem`.

**Atributos** (`Stats`): teto crit 75%, dano crítico +200%, velocidade +50%, vel. de ataque +50%, roubo de vida 25%, sorte 100%, redução de dano 50%, dano mágico 60%, poupar munição/runa 60%. API: `Stats.addSource(nome, () => ({crit, moveSpd, ...}))`, `removeSource`, `hasSource`, `get()`, `rollAttack(dmg)→{dmg,crit}`, `reduce(dmg)`, `lifestealHeal`, `cd(base)`, `luckMul()`, `canEquip(item)`. Painel compacto na aba de equipamento e linhas no tooltip.

**Correr**: Shift (segurar) ou R (alternar); no celular, botão "CORRER". +45% de velocidade, teto total +80%, gasta energia (barra `#en-bar`, 5/s; recupera 3/s andando e 7/s parado; ao zerar só volta a correr com 12). Passada mais rápida e poeira. `player.energy` (0..100) é salvo; o servidor limita em `cleanStatsData`. O servidor não valida deslocamento no /sync (como antes).

**Classes novas**: arqueiro começa com 250 Flechas de Bronze equipadas; mago com 250 Runas do Ar e 250 Runas da Mente. Contas existentes não mudam.

## Pets e Montarias (`pixelpet.js`, `pixeldrake.js`, `pets.js`)

- **Itens**: "Pet X" (`type:'pet'`, `petId`) e "Sela X" (`type:'mount'`, `mountId`). Usar o item consome e adiciona a espécie à coleção (`player.pets`, `player.mounts`); duplicata fica no inventário. Estado de montado é só em runtime (`P.mounted`), nunca persistido.
- **Pets (12)**: gato, cachorro, coelho, raposa, coruja, slime, lobinho, fada, golem, dragãozinho de gelo/fogo e fênix, de comum a lendário, com atributos em % (moedas, XP, dano, crítico, sorte, cura e mana por segundo, velocidade). Nível máx. 30, com evolução no 10, no 20 e no 30; o pet recebe 35% do XP ganho.
- **Números** (`public/petdata.js`): bônus, níveis, evoluções e curvas de XP num arquivo só, usado pelo navegador e pelo servidor. O bônus está escrito no valor do **nível 30**; no nível 1 o pet dá 26% dele. XP para subir: pet `360 x nível^1,7`, montaria `480 x nível`.
- **O que está escrito é o que ele dá**: painel, coleção, dica da mochila e aba Dev usam as mesmas frases (`Pets.phrases`). `regen` e `mregen` são **% da vida/mana máxima por segundo**. A dica da mochila sai sempre do texto de agora (`Pets.tipDesc`), mesmo em item antigo.
- **Dev > Pets** (`public/petsadmin.js`, `POST /api/admin/pets`): o admin troca o que cada pet dá (valor no nível 30). Fica em `db.toggles.pets`, só com os pets modificados, e chega a todos pelo `/api/sync`, sem recarregar a página.
- **Contas de antes** (`PetData.migrate`, marca `playerData.petV = 2`): pet de 1 a 10 vira 1 a 30 e montaria de 1 a 30 vira 1 a 100, na mesma fase e com a mesma força ou mais. Acontece uma vez, quando o servidor sobe, e também em save de aba antiga. `PetData.keepBest` não deixa um save antigo baixar nível.
- **Seguir**: direção por steering com colisão (sólidos estáticos, água para não voadores), teleporte com poeira se preso/longe/troca de mapa; animações idle/andar/dormir, 4 direções, sombra, ordenação por y e culling.
- **Desenho** (`pixelpet.js`, `PX.Pet`): todos os pets e montarias em pixel art própria, 12 quadros por passada (parado, andando, correndo, dormindo). O pet cresce com o nível, muda de forma no **10** e no **20** e no **30 evolui para a forma final** (outro corpo, bem maior: o lobinho ganha juba, o golem fica do tamanho de uma árvore). O desenho tem 10 tamanhos; `PetData.petArt` diz qual vale em cada nível. As montarias mudam nas quatro fases. O Dragão Jovem é o `pixeldrake.js`, que também desenha os dragõezinhos de fogo e gelo com cores próprias. `petart.js` é o desenho antigo, usado só com o pixel desligado.
- **Jeito de montar**: cada montaria tem a sua pose em `PX.Pet.RIDE` (pernas, inclinação do tronco, braços na rédea), desenhada por `PX.drawRider` em `pixelhook.js`: de pé no dragãozinho de gelo, de joelhos na fênix, de lado no unicórnio, na cacunda do golem, e a fada (uma ninfa da mata) carrega o jogador pelo cangote.
- **Andar e correr**: todo pet e montaria tem um passo de andar e outro de correr; os outros jogadores veem a corrida pelo campo `rn` do /sync.
- **Dragões** (`dragonkin.js`, `dragondecor.js`, `dragonmount.js`): motor e desenho de todos os dragões do mundo (monstros, peças de cenário e itens, montaria Dragão Jovem e os dois Dragãozinhos). Só o desenho: nome, vida, golpes, caixa e prêmios são os de sempre. Todos andam no chão, correm, pulam e só então voam; parados, pousam (montaria 30 s, pets 7 s, monstros 12 s).
- **Asas** (`wings.js`): base única em esqueleto 3D (dragão, penas, fada) usada pelo dragão (`pixeldrake.js`), pelos pets, pelas roupas com asa, pelo elmo alado e pela raça draconiana. 12 quadros por batida, tudo opaco.
- **Voo**: coruja, fada, fênix, dragõezinhos e Dragão Jovem passam por cima da água, árvores, pedras, minérios, cercas e enfeites de rua (`canFlyOver` em `index.html`), seguindo o dono ou montados. Casas, muros e chefes barram. Quem desmonta em cima de algo pousa no chão livre mais perto.
- **Teste**: `npm run test:petdata` (números, contas antigas e servidor, sem navegador), `npm run test:pets` (o bônus medido no jogo é o que o painel diz, Dev > Pets, tamanhos, poses, quem é montável, velocidade e fôlego) e `npm run test:wings` (asas e voo; `SHOTS=pasta` grava fotos).
- **Painel**: ícone abaixo do nível (tecla `P`). Modos: seguir, atacar (nunca mata, só ajuda no alvo do jogador), coletar itens, só moedas, coletar tudo. A coleta usa o mesmo caminho do jogador (`invSpaceFor` + `addInvItem`), raio 160, recarga de 1,2 s; itens soltos pelo jogador (`np`), encantados ou de outro dono são ignorados; inventário cheio deixa o item no chão.
- **Montarias (9)**: cavalos marrom/branco/de guerra, lobo gigante, cavalo esqueleto, cavalo de fogo, unicórnio, pantera e dragão (+65% a +150% de velocidade andando). Total com itens limitado a +180% andando montado (`Pets.cfg.RIDE_WALK_CAP`); a pé o teto continua +80% (`SPD_CAP`). **Correr montado** (Shift, R ou CORRER) soma mais 80% (`RIDE_RUN`) e gasta o **fôlego da montaria** (`Stats.breath()`, 0..100, barra verde: até 7/s, menos com o nível dela; recupera 5/s andando e 9/s parada), não a energia do jogador. O fôlego é um só, então trocar de montaria não o enche. Tecla `V` (botão ao lado de Ação no celular). **Montado na montaria comum o jogador luta normalmente** (corpo a corpo, arco e magia, com gasto de flechas/runas; ser atingido não desmonta). Pets **raros, épicos e lendários** no nível 30 também são montáveis e **também se luta montado neles** (ver abaixo). Monta e anda montado em QUALQUER lugar (interiores, casa, masmorras, loja, banco, NPCs, pesca, portais, bordas, mapa-múndi): não há desmontar automático por local ou ação; só desmonta ao morrer, por comando (V/botão) ou ao reconectar (o estado montado nunca é persistido). A hitbox do jogador não muda.
- **Como obter**: drops raríssimos (tabela abaixo), baús, pesca, lojas (Mercador: Pet Gato, Sela Cavalo Branco; Fazendeiro: Pet Coelho, Sela Cavalo Marrom) e craft (Sela Cavalo Marrom).
- **Chances de drop (dev)** — `Pets.cfg.DROP_CH` em `public/pets.js`. Nada é garantido. Por morte/evento há **uma única rolagem** de "pet OU montaria"; se acertar, sorteia um candidato da lista da criatura (`DROP`/`SRC`). Pet/montaria **lendário** (raridade 4 para cima) só sai em metade das rolagens que acertam. A sorte (`Stats.luckMul`/pet de sorte) multiplica a rolagem em **no máximo 1,5x** (`Pets.cfg.LUCK_CAP`).

  | Origem | Chance-base por morte/evento |
  |---|---|
  | Chefe (`group:'chefe'`, ex.: Troll, Golem, Dragão Ancestral, Lich Rei, chefes das regiões e guardiões da Fenda) | **0,2%** (1 em 500) |
  | Chefe de mundo (Colosso de Pedra, `wboss_golem`) | **0,6%** |
  | Baú do tesouro (pesca) e peixe raro | **0,1%** cada |
  | Monstro comum, animal e dragão pequeno (Filhote de Dragão, Dragonete Vulcânico, Filhote de Magma, Serpe de Gelo, Serpe Ancestral e tudo da espécie `whelp`), também na Fenda | **0%**, nem por tabela do admin (`Pets.canDrop`) |

  Só chefe solta pet ou montaria. Chefes sem entrada em `DROP` usam um pet aleatório incomum a épico (nunca lendário), e os dragõezinhos só saem de dragão grande: nos outros chefes a vaga fica vazia (`''`), e a chance dos demais não sobe. O Cachorro é do Grakk, Chefe Goblin. Essas vagas são usadas em três chefes (`EXTRA`): Capitão Dente-de-Ferro (Gato e Cavalo Marrom, 1 em 4.000 cada), Ent Ancião (Coelho, 1 em 2.000) e Rei Esquecido Aldric (Cavalo Branco, 1 em 2.000). Tabelas de loot editadas pelo admin (`lootStr`) que contenham um item de pet/montaria também ficam limitadas a 0,1% nos chefes (e sorte ≤ 1,5x) em `index.html` (`dropLootNow`) e `Pets.postKill`. Contas existentes mantêm o que já têm. O servidor não sorteia loot (só confirma a morte), então não há tabela no servidor. Até dezembro de 2026 cada morte sorteava duas vezes, então a chance de verdade já era esta; hoje a rolagem é uma e o número é o da tabela.
- **Atributos**: crítico e sorte entram como fonte `'pets'` em `Stats.addSource`; demais bônus em `Pets.bonus()`; velocidade via `Pets.speedFactor()` aplicada só durante `update()`.
- **Rede**: `/api/sync` leva `pet {id,l}` e `mount`; o servidor sanitiza (`extras.cleanPetSync`, `cleanMountId`) e `/api/save` passa por `extras.cleanPetData` (whitelist de ids/modos, nome 14 chars, nível 1..30). Pets de outros jogadores são simulados localmente (máx. 40 por câmera).
- **Evolução das montarias**: cada sela tem nível 1..100 e XP própria, em `player.mounts[id] = {lvl, xp, name?}` (o formato antigo `1` é migrado para nível 1). Ganha ~1 XP a cada 40 px cavalgados + 1 XP a cada 10 s andando montado; o XP para subir é `480 x nível` (só cavalgando: nível 15 em ~3 h, 40 em ~21 h, 100 em ~130 h). A velocidade é a base `x (1 + até 20% no nível 100)` até o teto de +180%. Cada espécie ganha um bônus secundário a cada fase (só montado): Marrom moedas +2%, Branco cura 1% da vida por segundo, de Guerra XP +2%, Lobo/Pantera sorte +2%, Esqueleto 0,6% da mana por segundo, de Fogo XP +2%, Unicórnio cura 1,3% da vida por segundo, Dragão XP +3% (por fase, até 3 fases).
- **Fases visuais** (níveis 15/40/100): 1 arreios; 2 aura (e armadura de cavalo de guerra nos cavalos comuns); 3 penacho/crista e aura forte com faíscas; cavalo de fogo deixa rastro de brasas; o dragão cresce +5% por fase (até +15%, só visual, a hitbox não muda). Os outros jogadores veem a fase pelo campo `ms` (0..3) do `/api/sync` (sanitizado em `extras.cleanMountStage`).
- **Painel**: aba Montarias (tecla `P`) mostra nome (editável, 14 caracteres), nível, fase, barra de XP, bônus atuais e o que vem no próximo nível/fase.
- **XP da montaria vindo do seu XP** (`playerData.mountPct`, 0..40, passos de 5, padrão 0%): controle "XP do jogador para a montaria" no painel de Montarias (como o dos Mímicos). A montaria **equipada** (montado ou não) recebe essa % de todo XP que o jogador ganha em qualquer perícia, além do XP de cavalgar (que continua igual). O jogador recebe o resto: a soma é exata (restos acumulados, nada se perde) e a montaria nível 100 não recebe mais (o excedente volta ao jogador). **Ordem com os Mímicos**: primeiro os Mímicos (`player.mimicPct`), depois a montaria, e **juntos desviam no máximo 70%**: a montaria recebe `min(%, 70 - %Mímicos)`, então com a montaria ligada o jogador sempre fica com **30% ou mais** (Mímicos sozinhos continuam podendo ir a 100%). O painel mostra "Você recebe X% / Mímicos Y% / Montaria Z%" e avisa quando o limite reduz a fatia. Implementação: `addXP` (index.html) chama `Pets.xpShare(xp final)`; o servidor clampa `mountPct` (`extras.cleanPetData`: 41 vira 40, valores ruins viram 0, passos de 5) e o orçamento de XP de montaria (`security.js`) subiu para cap 150.000 / 30.000 por minuto, pois agora ela também cresce com o XP do jogador (que já tem orçamento próprio). Estimativa para um jogador de ~100 mil XP/h com 40%: ~1 h até o nível 15, ~9 h até o 40 e ~55 h até o 100.
- **Servidor**: `extras.cleanPetData` limita pet 1..30 e montaria 1..100, XP >= 0 e abaixo do necessário, ids por whitelist e nome só com letras/números; `security.checkCollections` impõe orçamento de XP de montaria por minuto (montaria nova começa no nível 1) e reverte só a montaria suspeita.
- **Pet raro para cima vira montaria no nível 30** (lobinho, fada, golem, dragõezinhos e fênix; `Pets.petRide`, conferido também em `extras.cleanPetSync`): comuns e incomuns evoluem e dão o bônus base, mas não são montáveis. Botão **Montar no pet** no painel (tecla `P`) e tecla `V` (se houver montaria comum equipada, `V` monta nela; o painel do pet tem botão próprio). Montado: o jogador assume a pose daquele pet, o seguidor some e **o jogador PODE lutar montado no pet**, igual às montarias comuns (corpo a corpo, arco e magia com gasto de flechas/runas, habilidades da árvore e de set); a mensagem "Desmonte do pet para lutar" e os bloqueios foram removidos. Os **atributos do pet valem SEMPRE, montado ou não**: equipado, o pet dá o valor **base** (`Pets.petBase`: 26% do valor no nível 1 até 100% no nível 30); **montado** (raro para cima, nível 30) os atributos sobem (`PM_MUL` = 1,5x) e entra a velocidade extra de 16% mais 4% por raridade (só montado; teto `RIDE_WALK_CAP` +180% andando, somado a atributos). Desmontado o pet segue, coleta e ajuda a atacar nos modos de sempre. Montado, o seguidor some; ao desmontar reaparece ao lado e os pets seguem o jogador em qualquer mapa (teleportam junto nos portais). Ser atingido NÃO desmonta (nem no pet nem na montaria); só desmonta ao morrer, por comando ou ao reconectar. Visual conferido em frente/costas/perfil com espada, arco e cajado (sem sobreposição estranha). A hitbox do jogador não muda. Montar no pet e montar na montaria comum são exclusivos. Ao subir o pet para o nível 30 aparece o aviso. Os outros jogadores veem o pet crescido pelo campo `m` em `pet {id,l,m}` do `/api/sync` (`extras.cleanPetSync` só aceita `m` com nível 30). Painel do pet mostra, para cada bônus, a frase com o valor de agora, o do nível 30 e o de montado.
- **Depuração**: `Pets.state()`, `Pets.isMounted()`, `Pets.isPetMounted()`, `Pets.mountPet()`, `Pets._P`.

## Itens Mímicos (`public/mimic.js`, `mimicnames.js`, `specialquests.js`)

Equipamentos raros e "vivos" que **evoluem com o personagem** e que **só o administrador entrega**. Três sets: **Mímico do Guerreiro** (6 peças: Elmo, Peitoral, Espada, Escudo, Anel, Amuleto), **Mímico do Arqueiro** (5: Capuz, Gibão, Arco, Anel, Amuleto) e **Mímico do Mago** (5: Chapéu, Manto, Cajado, Anel, Amuleto). Nome do item: `Elmo Mímico do Guerreiro`, `Arco Mímico do Arqueiro`, `Cajado Mímico do Mago`... (sem nível mínimo: dá para usar desde o início e elas crescem com você).

- **Exclusivos (não dá para obter jogando)**: nenhum chefe, chefe de mundo, masmorra, baú ou peixe raro dropa Mímicos; **não existe Caixa Mímica nem receita de craft**; não estão em loja nem no mercado. Só chegam por **(1) presente do admin** (DEV > Presentes, catálogo inteiro, inclui peças e aparências) ou **(2) recompensa de Missão Especial** (abaixo), sempre pelo correio (`db.market.mail`, entrega idempotente). Quem já tinha peças antes mantém as que tem (contas existentes não perdem nada; a Caixa Mímica que sobrou vira 5.000 moedas). O servidor reverte qualquer peça que apareça sem estar no save anterior nem no correio (`security.js`: `mimic-sem-presente`) e peça repetida vira XP da que o jogador já tem.
- **Evolução**: cada peça tem estado próprio `player.mimic[nome] = {lvl 1..50, xp, skin?}` (uma de cada por conta). XP para o próximo nível: `round(50 * 1.11^(lvl-1))`. Defesa/dano base e os atributos (crítico, dano crítico, vel. de movimento/ataque, roubo de vida, sorte, redução de dano, dano mágico, poupar munição) crescem do nível 1 ao 50; os atributos entram em `Stats.addSource('mimic', ...)` só enquanto a peça está equipada.
- **Aparência evolui com o nível** (estágios visuais, nas 3 vistas, no ícone, no painel e para os outros jogadores): **1 Despertar** (nível 1), **2 Desperto** (10: olhos extras e runas), **3 Ancestral** (25: runas orbitando e brilho forte), **4 Lendário** (50: halo e asas de energia). O servidor calcula o estágio a partir do nível salvo (`mimicnames.syncVisual`), o cliente não escolhe o que os outros veem.
- **Aparências (skins) e escolha**: cada classe tem 6 aparências por nível da peça: **Violeta** (padrão, nv 1), **Dourado** (10), **Carmesim** (20), **Gelo** (30), **Sombra** (40), **Esmeralda** (50) e as **especiais dadas pelo admin**: **Aurora** e **Eclipse** (itens `Aparência Mímica Aurora/Eclipse`; usar o item consome e libera a aparência na conta, `player.mimicSkins`). No painel dos Mímicos (tecla **N**) cada peça tem seu seletor de aparência (bolinhas de cor) e o botão **Aplicar a todo o set**; a **prévia** mostra frente, perfil e costas e deixa ver cada estágio. A escolha fica em `player.mimic[nome].skin` e o servidor saneia (só aparências liberadas pelo nível ou presente; senão volta ao Violeta).
- **XP desviado** (tecla **N**): `player.mimicPct` (0..100, passos 0/10/20/25/.../100, padrão 0). De todo XP ganho em qualquer perícia, X% vai para os Mímicos equipados (dividido igualmente entre as peças abaixo do nível 50) e o jogador recebe (100-X)%. Restos de arredondamento são acumulados.
- **Bônus de set**: peças do mesmo set equipadas. Parcial (2+ peças) = bônus base × peças/total; completo = bônus cheio + marcos pelo nível médio (10/25/50). Guerreiro: +10% dano corpo a corpo, 5% redução; Arqueiro: +12% crítico, 15% poupar munição; Mago: +12% dano mágico, +8% regen. de mana por 10 s (marcos extras por nível médio). O painel mostra "Set 4/6" e os marcos.
- **Ligados à conta**: não vão ao mercado nem à troca, não se desmancham, não se encantam nem se jogam fora (podem ir ao banco).
- **Missões Especiais** (`specialquests.js`, DEV > *Missões Especiais* em `public/sqadmin.js`; jogadores veem na aba **Especiais** do Diário): o admin cria missão com nome, descrição, **objetivo** (**código secreto**, **matar N de uma espécie**, **entregar N de um item** ou **chegar a um mapa**) e **recompensa** (qualquer item do catálogo, inclusive Mímicos e aparências, ou moedas), **ativa/desativa**, edita, zera resgates e apaga. Cada jogador resgata **1 vez** (limite total de resgates opcional). Progresso (matar/mapa) é contado **no servidor** (`sq.onKill`, `sq.onVisit`); o código nunca vai para o cliente; entrega confere o item salvo na conta. O resgate marca a conta antes de gravar o prêmio no correio (não duplica ao relogar) e é registrado em `admin-gifts.log`. Rotas: `GET /api/specialquest/list`, `POST /api/specialquest/claim {id, code?}`, `GET/POST /api/admin/specialquest` (admin).
- **Servidor**: `mimicnames.js` guarda a lista branca de nomes e `cleanMimicData` (chamado em `/api/save`): nomes inventados saem, `lvl` 1..50, `xp` 0..1e7, `skin` só liberada, `mst/msk` dos itens recalculados e `mimicPct` 0..100.
- **Testes/depuração** (admin): `Mimic.grant(nome)` (só funciona com conta admin), `Mimic.addXp(nome, n)`, `Mimic.setPct(50)`, `Mimic.state()`, `Mimic.setSkin(nome, id)`, `Mimic.setSkinAll(classe, id)`. Integração: ganchos em `addXP`, `applyDamage`, `useItem`, `Stats.tipHtml`, ícones (`icons.js`, a chave de cache inclui a aparência) e desenho do personagem (`art.js`).

## Favores do Rei (`royalfavor.js`, `public/royalfavor.js`, `public/royaladmin.js`, `public/royalitems.js`)
Evento que só o admin habilita, em **Dev > Eventos > Favores do Rei**. "Habilitar um favor" sorteia um desafio pelo nível de combate e pela dificuldade (Muito difícil, Brutal, Lendário); cada prova pode ser editada, sorteada de novo ou apagada antes de ir ao ar. O arauto avisa o reino no chat e na tela.
- **Provas, em sequência**: caçada, entrega rara, viagem por mapas na ordem, caçada contra o relógio, chefes e duelo final. Tempo esgotado reinicia a prova; nas marcadas "sem cair", a queda também. As provas travam assim que alguém aceita o desafio.
- **Número de favores** (vagas): só os primeiros a terminar ganham. Quando acabam, o desafio fecha sozinho.
- **Um favor compra uma coisa**: uma das 12 relíquias da sala do tesouro ou o acesso permanente ao porão (`castelo_porao`). O pedido precisa ser feito dentro do castelo (`castelo_*`).
- **Quem decide é o servidor** (`db.royal`): mortes e mapas vêm do sync, a entrega confere a mochila gravada, a relíquia chega pelo correio e uma relíquia sem origem é retirada do save. A exceção é a queda, que o navegador informa. Relíquias não podem ser vendidas, trocadas, jogadas fora nem desmanchadas.
- **Ligação com outros módulos**: vitrines são decorações com `relic:'<id>'`; `RoyalFavor.hasVault()` no navegador e `royal.hasVault(user)` no servidor dizem quem entra no porão. O admin sempre entra.
- **Teste**: `npm run test:royal` (`SHOTS=pasta` grava fotos).

## Raça draconiana (`dracosrv.js`, `public/draconic.js`, `public/dracoskills.js`)
No porão do castelo fica o **Altar do Sangue Antigo** (decoração `dragon_altar`, `ascend:1`). Quem tem o favor do rei (`royal.hasVault`) pode ascender: todas as perícias voltam ao nível 1, as três árvores comuns somem e entra só a Árvore Draconiana. O equipamento usado vai para o banco. Itens, moedas, banco, missões, favores, pets, casa e estrelas de Prestígio ficam. A janela lista o que se perde e só confirma com a caixa marcada e o botão segurado por 2,5 s.
- **Quem decide é o servidor**: `db.draco[conta] = {at, c, snap}`. `stamp()` corrige raça, escamas (`look.dr`) e árvore de todo save, então a marca não pode ser forjada, e o `irev` novo recusa saves de antes da ascensão. `POST /api/ascend {c}`; `POST /api/ascend/undo` é só do admin e devolve as perícias e árvores de antes.
- **Árvore** (`TREES.dragon` em `skillnodes.js`): Punho do Dragão (mãos vazias, a garra acompanha o nível), Sangue Ancestral (qualquer arma) e Sábio Dracônico (cajado, gasta menos mana). Os pontos somam Combate, Arquearia e Magia, e começam em 3. O custo total passa do máximo de pontos: é preciso escolher.
- **Magias**: regra e desenho em `dracoskills.js`. O fogo usa a cor das escamas. Queda do Dragão, Sopro e Chuva de Meteoros chamam `SpellTerrain.blast`.
- **Forma de Dragão**: não dá para virar dragão montado (`no` em `d_forma`), nem montar na forma (`mountBlock` em `pets.js`). Tudo o que se lança na forma sai da boca, para quem joga e para quem olha: `dragonforms.js` diz onde está a boca em cada quadro, e `draconic.js` (`launch`, `fly`, `mouthAt`) e `Draco.jet` levam o desenho dali até o alvo. É só o desenho: mira, alcance, tempo e dano continuam saindo do personagem. Na rede, `r: 1` em magia, flecha e `d_orbe` quer dizer "saiu da boca". Magia nova que parte do jogador: use `A.shoot` sem `x`/`y` (ou com `own`), ou `Draco.jet`.
- **Itens**: ataque e defesa valem igual, e cada peça ganha um efeito passivo só para draconianos (`passives()` em `draconic.js`: por material, por nome e por lugar do corpo). Três peças do mesmo conjunto aumentam esses efeitos em 50% no lugar do bônus comum de conjunto.
- **Aparência**: chifres, asas, cauda e escamas são desenhados por cima do personagem do jogador (`draconic()` em `pixelhum.js`). `look.race` continua a raça original.
- **Teste**: `npm run test:draconic` (`SHOTS=pasta` grava fotos).

## Balanceamento (v2): XP do RuneScape, vida 100+10/nível, dano em faixa fixa (`public/balance.js`)

Toda a matemática do jogo mora em **um único arquivo**, `public/balance.js` (UMD: `window.Balance` no navegador e `require('./public/balance.js')` no servidor). O cliente (`index.html`, `skilltree.js`, `pets.js`...), o servidor (`security.js`, `server.js`) e o simulador usam as mesmas funções. As chaves internas de itens/perícias não mudaram (a Defesa é a única perícia nova: `defence`).

**Constantes que você pode mexer** (todas no topo de `balance.js`):

| Constante | Padrão | Efeito |
|---|---|---|
| `XP_RATE` | 0,65 | multiplicador global de TODO ganho de XP (1 = ritmo puro do RuneScape). Também por ambiente: `XP_RATE=2 node server.js` (o servidor entrega o valor ao navegador em `/balance.js`) |
| `XP_PER_DMG` | 0,09 | XP base **padrão por ponto de vida** de uma criatura sem XP definido: `xpBase padrão = vida x 0,09` (criaturas do jogo). Criaturas do Dev usam o `XP base` que o admin digitar |
| `TAKEN_XP` | 0,80 | XP base por ponto de dano **sofrido**, para Vitalidade e para Defesa (cada uma), para uma criatura de XP padrão; criaturas com mais XP por vida rendem mais (veja abaixo) |
| `TIER_K` | 0,018 | escala de XP dos ofícios por nível (recursos melhores): 1x no nível 1, ~2,8x no 99 |
| `LEVEL_POWER(L)` | 8,5 + 0,5 L + 0,011 L² | "ESCALA" do dano: dano-base do nível L sem arma |
| `RATING_W` | 0,05 | cada ponto de poder de arma (`bonusDmg`) soma 5% ao dano-base |
| `HP_BASE`/`HP_PER_LEVEL` | 100 / 10 | vida = 100 + 10 x (nível de Vitalidade - 1) |
| `MP_BASE`/`MP_PER_LEVEL` | 50 / 5 | mana = 50 + 5 x (nível de Magia - 1) |
| `HEAL_MULT`/`MP_MULT` | 10 / 5 | itens guardam valores "brutos" (Peixe 8 = antigo); na hora de usar viram x10 de vida e x5 de mana |
| `ARMOR_W`, `DEF_K`, `DEF_K_LVL` | 4, 60, 2 | armadura/defesa (veja abaixo) |
| `MOBS` | tabela | nível e camada de cada criatura (`[nível, 'common'|'elite'|'boss'...]`) |
| `TIERS` | tabela | por camada: golpes do jogador para matar (`hits`) e golpes do monstro para matar o jogador (`ttd`) |

### Fórmulas

- **XP por nível** (RuneScape): `xp(L) = floor(1/4 * soma_{l=1}^{L-1} floor(l + 300 * 2^(l/7)))`. Vale para TODAS as perícias (combate e ofícios). O save guarda o **XP total** (`{level, xp, next}`, `next` = XP total do próximo nível); o nível é sempre derivado do XP (`levelForXp`). Conferência: nível 2 = 83, 10 = 1.154, 50 = 101.333, 99 = 13.034.431.

| Nível | XP total | Nível | XP total |
|---|---|---|---|
| 2 | 83 | 5 | 388 |
| 10 | 1.154 | 15 | 2.411 |
| 20 | 4.470 | 25 | 7.842 |
| 30 | 13.363 | 40 | 37.224 |
| 50 | 101.333 | 60 | 273.742 |
| 70 | 737.627 | 80 | 1.986.068 |
| 90 | 5.346.332 | 99 | 13.034.431 |


- **Pontos de habilidade** continuam `floor((nível - 1) / 2)`. Humano continua +5% de XP e o desvio de XP para os Mímicos continua funcionando (acontece antes, em `addXP`).
- **Vida máxima** = `100 + 10 x (Vitalidade - 1)` + classe (Guerreiro +30) + raça (Anão +40, Orc +20) + bônus da árvore (já x10: Vigor +40/rank...). **Mana máx.** = `50 + 5 x (Magia - 1)` + classe (Mago +40) + raça (Elfo +20, Orc -10), mínimo 30. Subir de nível de Vitalidade/Magia soma +10 de vida / +5 de mana na hora.
- **Regeneração**: 2% da vida máxima a cada 5 s; mana `1,25/s + 0,6% da máxima`; passivas da árvore e fonte de pets/pescados já na escala nova (x10 vida, x5 mana).
- **Dano do jogador** (corpo a corpo, à distância e mágico usam a mesma função, `Balance.playerDmgRange(nível, poder, estilo)`):
  - `base = LEVEL_POWER(nível da perícia) x (1 + 0,05 x poder)`, em que poder = `bonusDmg` da arma (+ munição, + dano da magia ativa e dano mágico, + poção de força).
  - Cada golpe é um inteiro uniforme em **[floor(0,9 x base), ceil(1,5 x base)]**. Nunca 0/1 por sorte e **não existe erro** de ataque do jogador. O crítico (x1,5, de `Stats`) multiplica depois. A dica da arma mostra `Dano: 9-17` (faixa para o seu nível atual).
  - Habilidades ativas: `base x multiplicador do rank (2 a 4,2) x (1 + dano%) x 0,92..1,08` (por isso 400 a 1.500 em nível alto). Pets em modo ataque: ~5 x (1 + nível/3) + bônus.
- **Defesa**: perícia nova. `R = Defesa + 4 x (armadura equipada + poção)`; redução = `R / (R + 60 + 2 x nível do monstro)` (teto 80%). A chance de o monstro acertar é `0,80 + 0,02 x (nível do monstro - Defesa)` (entre 50% e 97%); quando erra aparece "Esquivou". Dano de monstros acima do seu nível de combate sobe 4% por nível de diferença (mob +20 níveis = x1,8; teto x3,5); abaixo, cai (piso x0,5).
- **XP de combate (proporcional ao dano, regra do admin)**: cada golpe que acerta uma criatura rende à perícia ofensiva usada (Combate/Arquearia/Magia; habilidades ativas contam pela perícia do estilo) `XP = xpBase x (dano efetivo / vida máxima FINAL da criatura)`, com dano efetivo limitado à vida que ela ainda tinha (sem overkill). Ex.: XP base 1000 e vida 1000 = **1 XP por 1 HP tirado**; XP base 1000 e vida 2000 = 0,5 por HP. `XP_RATE`, humano (+5%), VIP, Mímicos e montaria entram por cima em `addXP` (frações são sorteadas, sem perder XP em golpes pequenos); a soma de uma criatura inteira é `xpBase x XP_RATE x bônus`. Pets não dão XP. **Defesa e Vitalidade** ganham por dano **sofrido** (depois da redução e da barreira, sem XP para esquiva, bloqueio total, cura ou morte): `dano x 0,80 x XP_RATE x relevância x (xpBase/vida da criatura ÷ 0,09)` (fator até x100), então criatura forte com XP base alto rende mais XP defensivo. Relevância por nível do monstro: nível < metade do seu nível de combate = x0,25; entre metade e igual sobe linear; igual ou maior = x1. O nível de combate é `0,5 x max(Combate, Arquearia, Magia) + 0,25 x (Defesa + Vitalidade)`.

| Nível | Vida máx. (base) | Mana máx. (base) | Poder de arma típico | Dano normal (arma típica) | Média | Redução de armadura típica |
|---|---|---|---|---|---|---|
| 1 | 100 | 50 | 4.2 | 9-17 | 13 | 30% |
| 5 | 140 | 70 | 5.1 | 12-22 | 17 | 34% |
| 10 | 190 | 95 | 6.2 | 17-29 | 23 | 37% |
| 20 | 290 | 145 | 8.4 | 29-49 | 39 | 42% |
| 30 | 390 | 195 | 10.6 | 45-77 | 61 | 44% |
| 40 | 490 | 245 | 12.8 | 68-114 | 91 | 46% |
| 50 | 590 | 295 | 15.0 | 96-161 | 129 | 47% |
| 60 | 690 | 345 | 17.2 | 130-218 | 174 | 48% |
| 70 | 790 | 395 | 19.4 | 172-288 | 230 | 49% |
| 80 | 890 | 445 | 21.6 | 222-371 | 297 | 49% |
| 90 | 990 | 495 | 23.8 | 281-469 | 375 | 50% |
| 99 | 1080 | 540 | 25.8 | 341-570 | 456 | 50% |


Armas e ativas nos níveis altos (melhor arma do nível):

| Nível | Melhor arma do nível | Golpe normal | Ativa x3 (média) | Ativa x4,2 com +30% de bônus |
|---|---|---|---|---|
| 30 | poder 18 | 57-96 | 190 | 346 |
| 60 | poder 30 | 175-293 | 586 | 1066 |
| 99 | poder 34 | 402-672 | 1343 | 2444 |


- **Tempo para subir** (simulado, 50% de aproveitamento do tempo em combate, `XP_RATE` = 1,5; lenhador sem tempo de deslocamento leva ~49 h para o 99):

| Nível | Combate/Arquearia/Magia (h) | Vitalidade e Defesa (h) |
|---|---|---|
| 10 | 0.1 | 0.0 |
| 20 | 0.3 | 0.1 |
| 30 | 0.7 | 0.2 |
| 40 | 1.3 | 0.5 |
| 50 | 2.4 | 1.1 |
| 60 | 4.6 | 2.4 |
| 70 | 9.1 | 5.4 |
| 80 | 18.2 | 12.7 |
| 90 | 37.5 | 30.0 |
| 99 | 73.3 | 66.2 |


- **Monstros**: tabela por nível (`Balance.mobTable(nível, camada)`): vida = golpes para matar x dano médio de um jogador típico do nível; dano = vida do jogador do nível / (golpes para morrer x (1 - redução típica) x 0,8). Comuns ~7 golpes para matar e ~15 para morrer, chefes ~30 / ~7, elites 14 / 10, Colosso de Pedra 250 / 6, Kharzul 60 / 6. Criaturas de recurso (vaca, galinha...) não atacam. Nível, vida e dano ficam na definição (`level`, `hp`, `dmin`, `dmax`, `maxHit = dmax`, `balV = 2`); o ataque do monstro sorteia em `[dmin, dmax]`. Só as criaturas **padrão do jogo** (sem `adm`) usam essa tabela; o XP base padrão delas é `vida x 0,09`. **O que o admin digita no editor DEV manda** (veja a seção a seguir).

- **Criaturas do Dev (DEV > NPCs/Monstros)**: os campos agora são respeitados, nunca sobrescritos pela tabela. Tudo mora em `Balance.applyMob` / `Balance.mobHp` (a mesma função no cliente, em `server.js` e em `security.js`), então o HP do mapa, o `maxHp` dos monstros vivos do servidor e a validação de dano usam o **mesmo HP final**.
  - **HP final = HP base (`dn-hp`) + HP por nível (`dn-hplvl`) x nível (`dn-level`)**. HP por nível padrão: **10** (comum) ou **100** (Grupo *Chefe*, `dn-group`); pode ser qualquer valor, inclusive **0**. Nível 0/vazio = só o HP base. Ex.: base 1000, nível 100, 10/nível = **2.000**; Chefe base 500, nível 50, 100/nível = **5.500**. HP base 0 = personagem sem vida (NPC).
  - **Dano**: `dn-hit` (Dano base) + `dn-hitlvl` (Dano por nível, vazio = 0) x nível = dano base **B**; cada golpe sorteia em `[0,9 x B, 1,5 x B]`. Se o Dano ficar **vazio** e houver nível, usa a tabela v2 daquele nível (e do tipo comum/chefe). O dano do Dev não recebe o fator por diferença de nível (o número digitado é o que bate).
  - **XP base (`dn-xp`)** vale a regra de XP acima (vazio = vida x 0,09). Velocidade, alcance, tamanho, comportamento, loot, nome, cores etc. voltam a ser salvos e valem. O editor mostra uma **prévia** (HP final, faixa de dano, XP por HP) e dicas.
  - **Migração sem destruir**: criaturas salvas antes (sem `hpBase`): as que já passaram pelo v2 mantêm a vida final como base (HP/nível 0); as do admin ainda sem v2 viram "definidas pelo admin" (o HP vira o base e, se tiverem nível, soma o HP por nível). Ao salvar o catálogo, o servidor recalcula o HP das criaturas do mundo e dos monstros vivos. Campos novos na definição: `hpBase`, `hpLvl`, `hit`, `hitLvl`, `adm`.
  - **Servidor/segurança**: o orçamento de XP aceito nos saves sobe junto com o maior XP base do catálogo (monstros do Dev com XP alto não geram strikes em jogo honesto).

| Criatura | Nv | Camada | Vida | Dano | Golpes para matar | Golpes para morrer |
|---|---|---|---|---|---|---|
| `rabbit_base` | 1 | critter | 35 | - | 2.7 | - |
| `chicken_base` | 1 | critter | 35 | - | 2.7 | - |
| `sheep_base` | 2 | critter | 35 | - | 2.5 | - |
| `cow_base` | 2 | critter | 35 | - | 2.5 | - |
| `pig_base` | 2 | critter | 35 | - | 2.5 | - |
| `rat_base` | 2 | trash | 40 | 6-11 | 2.9 | 23.4 |
| `bat_base` | 3 | trash | 45 | 6-12 | 3.0 | 24.5 |
| `slime_base` | 3 | light | 75 | 9-16 | 5.0 | 17.7 |
| `goblin_base` | 4 | light | 80 | 10-17 | 5.2 | 18.0 |
| `deer_base` | 5 | critter | 45 | - | 2.6 | - |
| `snake_base` | 5 | light | 85 | 11-19 | 5.0 | 17.6 |
| `wolf_base` | 7 | common | 135 | 15-26 | 6.9 | 15.1 |
| `boar_base` | 7 | common | 135 | 15-26 | 6.9 | 15.1 |
| `salt_slime` | 9 | light | 110 | 14-25 | 5.0 | 18.2 |
| `spider_base` | 9 | common | 155 | 17-30 | 7.0 | 15.1 |
| `orc_base` | 10 | common | 160 | 18-32 | 7.0 | 15.2 |
| `ghost_base` | 10 | common | 160 | 18-32 | 7.0 | 15.2 |
| `swamp_snake` | 11 | common | 170 | 20-34 | 6.9 | 14.9 |
| `bog_slime` | 12 | light | 130 | 17-30 | 5.0 | 18.1 |
| `skeleton_base` | 12 | common | 180 | 21-36 | 6.9 | 14.9 |
| `marsh_wisp` | 13 | common | 190 | 22-38 | 7.0 | 15.0 |
| `drowned` | 14 | common | 200 | 23-40 | 7.0 | 15.0 |
| `goblin_brute` | 14 | common | 200 | 23-40 | 7.0 | 15.0 |
| `forest_wisp` | 15 | common | 210 | 24-42 | 7.0 | 15.1 |
| `darkmage_base` | 16 | common | 220 | 26-44 | 7.0 | 14.9 |
| `dune_snake` | 16 | common | 220 | 26-44 | 7.0 | 14.9 |
| `whelp_base` | 16 | elite | 440 | 39-66 | 14.0 | 9.9 |
| `venom_spider` | 17 | common | 230 | 27-46 | 6.9 | 15.0 |
| `dire_wolf` | 18 | common | 250 | 28-48 | 7.0 | 15.0 |
| `sand_skeleton` | 20 | common | 270 | 31-52 | 6.9 | 15.0 |
| `troll_base` | 20 | boss | 1.150 | 66-111 | 29.5 | 7.0 |
| `grave_ghost` | 22 | common | 300 | 33-56 | 7.0 | 15.1 |
| `goblin_chief` | 22 | boss | 1.300 | 71-120 | 30.2 | 7.0 |
| `zombie` | 24 | common | 330 | 36-61 | 7.0 | 14.9 |
| `ice_bat` | 24 | common | 330 | 36-61 | 7.0 | 14.9 |
| `golem_base` | 24 | boss | 1.400 | 77-129 | 29.8 | 7.0 |
| `ent_elder` | 26 | boss | 1.550 | 82-138 | 30.1 | 7.0 |
| `sand_wraith` | 28 | common | 400 | 41-69 | 7.1 | 14.9 |
| `frost_wolf` | 30 | common | 430 | 43-73 | 7.0 | 15.0 |
| `sand_golem` | 30 | boss | 1.850 | 93-156 | 30.3 | 7.0 |
| `skeleton_knight` | 32 | common | 470 | 46-77 | 7.1 | 15.0 |
| `frost_ghost` | 33 | common | 490 | 47-80 | 7.1 | 15.0 |
| `apprentice` | 36 | common | 550 | 51-86 | 7.1 | 15.0 |
| `crypt_knight` | 36 | elite | 1.100 | 77-129 | 14.1 | 10.0 |
| `troll_elder` | 38 | boss | 2.550 | 115-193 | 30.2 | 7.0 |
| `necromancer` | 40 | elite | 1.250 | 84-142 | 13.7 | 10.0 |
| `dragon_boss` | 40 | boss | 2.750 | 121-202 | 30.2 | 7.0 |
| `ice_golem` | 42 | boss | 2.950 | 126-212 | 30.3 | 7.0 |
| `mummy_king` | 43 | boss | 3.050 | 129-216 | 30.2 | 7.0 |
| `dark_knight` | 44 | elite | 1.450 | 92-155 | 13.9 | 10.0 |
| `arcane_golem` | 45 | boss | 3.250 | 135-226 | 30.0 | 7.0 |
| `fire_whelp` | 46 | elite | 1.600 | 96-161 | 14.2 | 10.0 |
| `ash_bat` | 47 | common | 810 | 65-110 | 7.0 | 15.0 |
| `lich_boss` | 48 | boss | 3.600 | 143-240 | 30.1 | 7.0 |
| `ember_skeleton` | 49 | elite | 1.750 | 102-171 | 14.2 | 10.0 |
| `wboss_golem` | 50 | world | 32.000 | 174-291 | 249.0 | 6.0 |
| `frost_giant` | 52 | boss | 4.100 | 154-258 | 30.0 | 7.0 |
| `lava_golem` | 54 | boss | 4.350 | 160-268 | 29.9 | 7.0 |
| `forgotten_king` | 55 | boss | 4.500 | 163-273 | 30.0 | 7.0 |
| `mad_mage` | 58 | boss | 4.950 | 171-287 | 30.1 | 7.0 |
| `warlord` | 58 | boss | 4.950 | 171-287 | 30.1 | 7.0 |
| `drake` | 62 | boss | 5.500 | 183-306 | 29.8 | 7.0 |
| `black_dragon` | 78 | raid | 17.000 | 266-445 | 60.2 | 6.0 |


  Contra monstros 20 níveis acima do jogador típico (dano x1,8 pelo nível, mais acerto e menos redução):

| Jogador | Monstro +20 níveis | Dano médio por golpe | Golpes para morrer | Golpes para matar |
|---|---|---|---|---|
| 10 | 30 | 75 | 2.6 | 19 |
| 30 | 50 | 105 | 3.8 | 15 |
| 50 | 70 | 135 | 4.5 | 12 |
| 70 | 90 | 165 | 4.9 | 12 |


- **Cura**: `Balance.healOf(bruto) = bruto x 10` (Pão 60, Peixe 80, Salmão 140, Poção de Vida 200, Poção Maior 400, Peixe-dragão 480); mana `x 5` (Poção de Mana 75). Descrições antigas ("Cura 20 HP") são reescritas na tela por `Balance.fixDesc`. Dica de armadura mostra `Defesa +4 x defBonus`; dica de munição/amuleto mostra `Dano +5% x bônus`.
- **Requisitos de nível** de armas, armaduras, minérios, receitas e magias foram **dobrados** (`Balance.reqLevel`: Aço 20, Mithril 30, Dragão 60...). Conquistas por nível e recompensas de XP de missões/diárias foram reescaladas (x2 nos níveis, x6 e x4 no XP).

### Segurança e migração

- `security.js` usa `Balance`: o nível é derivado do XP (nível sem XP = revertido), orçamento de XP por perícia de ~4.600 XP/s sustentados ou 1.000.000 de uma vez (jogo limpo nunca chega perto; VIP Rei x1,5 e humano x1,05 inclusos), `maxHp <= 100 + 10 x (Vit-1) + 70 (classe/raça) + árvore + 40` (mana análoga), golpe máximo `Balance.hitCap(nível)` (melhor arma do nível x habilidade até x4,2 x dano% da árvore x crítico x conjunto/marca, com folga; habilidades ativas só existem a partir do nível 5) e dano por segundo `hitCap x 3,3` (L1: 54 / 179 por s; L30: 2.229 / 7.356; L99: 42.137 / 139.053). A vida dos monstros vem do catálogo/mundo do servidor (`expectedMaxHp`, até 2.000.000). Admin continua isento.
- **Migração das contas** (`playerData.balV = 2`, idempotente): o nível de cada perícia é preservado; o XP antigo vira o XP mínimo daquele nível na tabela nova **mais a mesma fração de progresso** dentro do nível (save com só o nível = XP mínimo do nível). A Defesa nasce igual ao nível de Combate antigo. Vida e mana máximas são recalculadas pela fórmula nova (com classe, raça e árvore) e curadas por inteiro; inventário e o resto não mudam. Roda **no servidor ao iniciar** (`balanceMigrate` em `server.js`: contas, `npcDB` salvo e criaturas do mundo salvo; também depois de `/api/restore`) e **no cliente no login** (caso o servidor entregue um save antigo). Um cliente desatualizado que tente salvar sem `balV` recebe `409 {code:'OUTDATED'}` ("recarregue a página").
- Monstros do `npcDB`/mundo salvos antes do balanceamento (sem `balV`) são convertidos uma vez; os que o admin editar depois no DEV já saem com `balV` e valem como digitados.

### Como ajustar

1. Edite as constantes de `public/balance.js` (ou a tabela `MOBS`/`TIERS`) e rode `node tools/sim_balance.js` (ver abaixo) para ver XP/vida/dano/tempo por nível e golpes para matar/morrer por criatura, até ficar saudável e monotônico.
2. Mais rápido/lento para todos: `XP_RATE`. Combate mais letal ou mais fácil: `TIERS[...].ttd`. Monstros mais duros: `TIERS[...].hits`. Armas mais fortes: `RATING_W`.
3. Mexeu no dano ou na vida? Os tetos do servidor acompanham sozinhos (`hitCap`, `dmgPerSecCap`, `maxHpAllowed` são derivados das mesmas fórmulas).

### Simulador e testes

`tools/sim_balance.js` reproduz as fórmulas e imprime as tabelas deste capítulo (`node tools/sim_balance.js [xp|hp|time|mobs]`). O teste de navegador do balanceamento cobre: faixa de dano fixa e XP por dano (guerreiro, arqueiro, mago), Defesa/Vitalidade só ao apanhar (fraco x forte), comida e poções, morte e renascimento, chefes, auditoria de todos os monstros (sem `undefined`/NaN/0), migração de conta antiga, relogin, conta nível 99 jogando limpo (ativa acima de 400 de dano e zero strikes no `security.log`) e celular 844x390.

## Magias e terreno que quebra (`public/spells.js`, `spellart.js`, `spellfx.js`, `spellterrain.js`)

- **Cenas** (`spells.js`): cada magia é uma cena em pixel (`SpellFx.play(nome, {x, y, tx, ty, r, c, net:true})`). Com `net:true` os outros jogadores veem a mesma cena. O tamanho desenhado é o raio de verdade da magia.
- **Dardo Arcano (ataque básico)**: magia `arcane_bolt` em `spellbookDB`, só com o cajado, sem runas e sem nível mínimo. Custa 2 de mana e causa 75% do dano do Golpe de Vento (cresce com a perícia Magia, o cajado e o dano mágico). O jogador pode escolhê-lo na aba Magias; `spellNow()` também o usa quando faltam runas ou nível para a magia escolhida. Sem mana, o alvo continua marcado e o golpe sai quando ela volta. `npm run test:basic` (`tests/basicattack.js`) confere tudo.
- **Magias supremas do Mago**: Fúria da Terra, Tornado, Meteoro, Colapso Arcano e Era Glacial. Elas quebram o terreno, por isso não saem (nem gastam mana) em cidades, casas e no castelo (`SpellTerrain.whyNot()`). Sem inimigo por perto, vão para a frente do personagem. O Terremoto do Guerreiro continua valendo em todo lugar, mas só quebra o terreno onde é permitido.
- **Terreno** (`spellterrain.js`): abre cratera ou rachadura, derruba árvores, quebra pedras, enfeites e casas. A colisão continua igual e nada é salvo no mapa: depois de alguns segundos o chão esmaece e as peças voltam ao lugar. Árvores e minérios voltam no mesmo tempo de quem corta ou minera (`NODE_RESPAWN_MS`).
- **Recursos**: chance de 2% a 10% de cair 1 madeira ou minério (quanto mais raro, menor), no máximo 2 por magia e sem XP.
- **Proficiência** (`skillTree.pf`): cada lançamento que acerta um inimigo conta 1 uso. São 10 níveis (de 10 a 700 usos), com +4% de área cada, até +40%. Vale para toda habilidade com `rad`. O servidor limpa o valor em `SkillNodes.clean`.

## Árvore de Habilidades (`public/skillnodes.js`, `skilltree.js`)
- **Abrir**: tecla **K**, botão de estrela ao lado de Social/Diário (no celular, na fileira do topo) ou cartão na aba Perícias. Modal grande com abas Guerreiro / Arqueiro / Mago (★ marca a árvore da sua classe, mas qualquer um pode investir em qualquer árvore). Arraste para mover, roda/pinça para zoom, botões +, − e ajustar. Toque/clique num nó para ver descrição, rank atual e próximo, pré-requisitos e o botão Aprender.
- **Pontos**: `floor((nível - 1) / 2)` por perícia (Combate -> Guerreiro, Arquearia -> Arqueiro, Magia -> Mago), não transferíveis entre árvores (nível 3 = 1 ponto, nível 99 = 49). A UI mostra "Pontos: X disponíveis / Y totais".
- **Nós** (`skillnodes.js` é compartilhado cliente/servidor): ~19 passivas por árvore (rank 1-5, 1 ponto por rank) somam atributos em `Stats.addSource('skilltree')` e bônus próprios (dano %, dano de habilidade %, vida/mana máx., regenerações, redução de recarga); 6 ativas por árvore (rank 1-3, 2 pontos por rank) vão para a barra de habilidades.
- **Barra**: 4 slots, teclas **Q E F G** em um **selo dourado bem visível** no canto de cada slot (no celular o selo mostra a ordem 1-4), mais a **recarga base** (embaixo à esquerda), o **custo** de mana/flechas (embaixo à direita) e a recarga circular com contagem. O slot da habilidade de set é roxo, com selo **Z** (celular: SET). Teclas não disparam com chat aberto, modal aberto ou campo de texto focado. Funcionam montado (montaria ou pet).
- **Editar a barra** (qualquer ativa aprendida em qualquer slot): **botão direito** num slot remove; passar o mouse mostra um **×** vermelho e a dica "Clique direito: remover · Arraste: reordenar"; **arraste** um slot para outro para trocar de lugar ou **para fora da barra** para remover; **clique num slot vazio** (ou no lápis ✎ + clique num ocupado) abre o seletor com todas as ativas aprendidas (nome, rank, custo, recarga e o slot atual), inclusive "Esvaziar o slot"; escolher uma que já está na barra troca as duas de lugar. No celular: **toque longo** num slot (ou o botão ✎) liga o modo editar (× em todos os slots, toque para trocar, arraste para reordenar). Dentro da árvore (K) há a faixa **"Sua barra"** no rodapé (mesmas teclas, × e arrastar; com um nó ativo selecionado, tocar num slot vazio o equipa) e o painel do nó tem "Equipar na barra: Q/E/F/G" mostrando o que cada slot substitui e "Remover da barra". Tudo salva em `skillTree.bar` e o servidor saneia (ids inexistentes, repetidos ou não aprendidos viram vazio).
- **Barra recolhível e móvel** (`skilltree.js` + `ui.css`): a alça **⠿** (à esquerda da barra) arrasta a barra com mouse ou toque; a posição fica salva neste aparelho (`localStorage` `ms_sk_barui`, em fração da tela, então se ajusta ao girar/redimensionar e nunca sai da tela). O botão **▾ / ▴ Hab.** recolhe a barra para uma abinha pequena e expande de novo (estado salvo; **padrão: recolhida no celular, aberta no computador**). No modo editar (✎) aparece **Resetar posição**. A barra fica **abaixo** do HUD, do chat, da barra rápida e dos botões (z-index 88), e **some sozinha** com modal, banco, janelas (Mímicos, Mascotes, Estatísticas), árvore de habilidades ou gaveta do celular abertos. Posição padrão: acima da barra rápida (computador) / acima dos botões Ação e Atacar (celular).
- **Requisitos de arma** (mensagens claras): Guerreiro = arma corpo a corpo; Arqueiro = arco + flechas (gasta flechas, respeita "poupar munição"); Mago = cajado + mana (a mana agora regenera sozinha: 0,25 + 0,6% da máxima por segundo, mais passivas).
- **Ativas**: Guerreiro Golpe Poderoso, Grito de Guerra, Investida, Furor, Muralha, Terremoto. Arqueiro Tiro Preciso (crítico garantido), Disparo Múltiplo, Passo Sombrio, Marca da Presa, Flecha Perfurante, Chuva de Flechas. Mago Bola de Fogo, Raio de Gelo, Cura (Menor/Maior), Nova Arcana, Escudo Arcano, Tempestade.
- **Dano**: dano-base da perícia x multiplicador do rank x (1 + dano% + dano de habilidades%), sempre via `applyDamage` (crítico, roubo de vida, XP, loot, relatório ao servidor, Mímicos e pets). Linha de visão (`LOS`) para mirar e para projéteis (batem na parede). Área: até 8 alvos, lista de inimigos em cache de 200 ms. Pets em modo ataque ajudam como de costume.
- **Tetos do servidor (`security.js`/`server.js`)**: o golpe máximo subiu de 500 para **900** (`HIT_ABS`) e o orçamento de dano por segundo de 1500 para **3000**; o limite de 20 relatórios/s continua. O cliente limita o dano-base das habilidades (conforme o mesmo teto de `hitCap`) e usa uma fila de golpes (~9 golpes/s, ~1100 de dano/s), então jogar honestamente, mesmo em nível 99, não gera strikes (testado com spam de todas as ativas em 8 monstros).
- **Redistribuir**: botão por árvore, com confirmação na própria janela. Primeira vez grátis; depois 250 moedas por ponto gasto naquela árvore. Tira as ativas daquela árvore da barra.
- **Salvamento** (`playerData.skillTree`): `{pts:{warrior,archer,mage}, bar, hint, rs, cd, ap}`. O servidor saneia por lista branca de ids (`SkillNodes.clean`): nó inexistente, árvore errada ou rank acima do máximo = strike `skilltree` e remoção; pré-requisito quebrado ou pontos acima do que as perícias do save permitem = ajuste silencioso (log `SKILLTREE`). Vida/mana máx. vindas da árvore ficam embutidas em `maxHp/maxMp` e o servidor soma o mesmo bônus ao limite de validação.
- **Efeitos**: partículas, projéteis, anéis, raios, barreiras e marcas são desenhados só no cliente de quem usa (outros jogadores só veem a animação de ataque). Lentidão e atordoamento valem para quem simula os monstros do mapa (o host) e para o ataque do monstro. Morte cancela buffs e barreira; trocar de mapa cancela projéteis e zonas; a recarga continua (guardada em `cd`, não reinicia ao relogar).
- **API/depuração**: `SkillTree.open/close/learn(id)/reset(tree)/cast(slot)/castId(id)/points(tree)/state()`; pontos de teste: com conta admin dá para ajustar `player.stats.skills.combat.level` e salvar.

## Habilidades de Set (`public/setskills.js`)
- Um conjunto **completo** equipado libera uma habilidade especial num slot dedicado (tecla **Z**, botão com brilho ao lado da barra; some quando o set é desfeito). Recarga guardada em `skillTree.cd`.
- **Mímico** (todas as peças da classe, recarga 60-120 s, poder cresce com o nível médio das peças): Guerreiro **Fúria Imortal** (barreira + dano + roubo de vida), Arqueiro **Tempestade Fantasma** (chuva espectral), Mago **Eclipse Arcano** (explosão que atordoa e devolve mana).
- **Evolutivos** (todas as peças do conjunto, 3 ou 4; recarga 90-150 s): Bronze Pele de Bronze, Ferro Pele de Ferro, Aço Giro de Aço, Ouro Toque Dourado, Mithril Passo Mítrico, Escama de Dragão Sopro de Dragão, Patrulheiro Olho de Falcão, Couro de Dragão Flecha Dragão, Místico Surto Místico, Arcano Nova Congelante. Conjuntos de 2 peças não têm habilidade.
- Mostrado em "Habilidade do Set: nome - descrição" nas dicas dos itens, no painel Mímico, na aba Equip. e na barra. Não exige tipo de arma; funciona montado (montaria ou pet).

## Dev: dar itens (`public/gift.js`) e itens colocados no mundo
- **Presentes**: DEV > *Presentes*. Busca jogador (online/offline) e item do catálogo inteiro, quantidade 1..2.147.483.647 (item **não empilhável: no máximo 1 por presente**, a quantidade trava na tela e o servidor recusa com `code:'NOSTACK'`) e mensagem opcional. `POST /api/admin/give` (admin verificado no servidor, rate limit, whitelist de itens) grava no **correio do mercado** (`db.market.mail`): id único, entrega atômica com confirmação após salvar, não duplica ao relogar e fica na fila se a mochila estiver cheia (chega online em até ~20 s). Registrado em `DATA_DIR/admin-gifts.log` e `security.log`; histórico em `GET /api/admin/gifts`, busca em `GET /api/admin/search`. Presentes não entram nos tetos anti-trapaça.
- **Trava de itens não empilháveis**: o painel do admin envia o catálogo final (`POST /api/admin/itemmeta {stack[], single[]}`, guardado em `DATA_DIR/learned-stack.json`); o servidor usa isso (e o `itemDB`) para recusar presente ou recompensa de Missão Especial com quantidade > 1 de item que não empilha (`extras.giveMail` também limita a 1 como última defesa). Presentes antigos presos no correio (ex.: 999 espadas, que nunca cabem na mochila) viram 1 na partida do servidor e quando o admin abre o Dev (registrado como `act:'fix'` em `admin-gifts.log`).
- **Inventários**: DEV > *Inventários* (`public/devinv.js`; atalhos em *Presentes* e em *Contas*). Mostra equipamento, mochila, banco e **correio pendente** de qualquer conta (online ou offline; jogador online = último save), destaca pilhas inválidas de item não empilhável e permite **Remover** uma quantidade, **Deixar 1** ou **Tudo** (tira o item da conta inteira, inclusive do correio). Botões pedem 2º clique. Rotas: `GET /api/admin/inv?user=` e `POST /api/admin/inv {user, where:'inv'|'bank'|'eq'|'mail'|'all', key, name, qty}` (o nome precisa bater com a posição, senão `409 STALE`). Cada remoção troca o save por uma cópia nova e sobe `playerData.irev`: o sync manda `irev`, o cliente online recarrega mochila/banco/equipamento/pendências de `GET /api/me` e saves com o estado antigo recebem `409 code:'IREV'`, então o item removido não volta. Tudo vai para `admin-gifts.log` (`act:'remove'`) e `security.log` (`ADMIN-REMOVE`).
- **Itens de mundo (`wi:1`)**: ao colocar um item no modo construção o admin vê a tag tracejada "Item • único" ou "Item • reaparece 5m" (só no modo construção e só para admin); clique abre o modal (quantidade, "reaparece", segundos) e o botão direito/Apagar remove e persiste. Padrão `respawn:false`: cada jogador pega **uma vez** e o item some para ele (`player.taken[mapa_id]`); `respawn:true` volta após `respawnSecs` para quem pegou. Itens largados por jogadores, drops de monstros e `np` nunca entram no mundo salvo (`buildWorldCopy` no cliente e `cleanWorld` no servidor).

## Queda de equipamento (`public/quedas.js`)
- **Ideia:** equipamento se faz, ou se leva o material ao ferreiro. Cair pronto é sorte. Material, moeda, poção, pet e montaria não passam por aqui.
- **Na lista de cada monstro:** a tabela `T` manda (`1 em N`), pelo nível da peça e por quem a solta. Peça de chefe cai mais que as outras do mesmo nível. Os catálogos (`catalog.js`, `maps2.js`, `maps3.js`, `newmobs.js`, `world2.js`) e os pacotes de `packdata/` continuam com a chance antiga escrita: `Quedas.apply` troca ao carregar, no navegador e no servidor. Para mudar uma chance no código, mexa só em `quedas.js`.
- **Mundo já salvo:** ao subir, ao restaurar um backup e a cada save do admin, o servidor troca só a chance que ainda está igual à antiga e carimba o monstro (`qv`). O que o admin mudou em Dev, antes ou depois, fica, e o registro diz o que foi mantido (`[quedas]`).
- **Peça ao acaso**, que qualquer monstro do nível solta: `CHANCE` em `itemlevel.js` (chefe 1 em 100, elite 1 em 250, comum 1 em 600, fraco 1 em 1.200). A Gema de Raridade é outra conta.
- `node tools/sim_quedas.js caminho/database.json` mostra quanto tempo cada peça leva para cair e para ser feita.

## Receitas das peças de chefe (`public/receitas.js`)

- **Troféu:** cada um dos 15 chefes solta 1 por vitória (tabela `T`), e só ele. Não se vende a NPC; dá para trocar e pôr no mercado.
- **Receita:** tabela `R`. O número de troféus segue o nível da peça (8, 12, 18, 24, 30 ou 40), perto de um sexto das vitórias que ela leva para cair pronta. A peça feita sai Comum, no nível inicial.
- **Mundo já salvo:** como nas quedas, o servidor completa ao subir e a cada save do admin, e carimba a peça (`rcv`) e o monstro (`tfv`). Os catálogos e os pacotes não mudam. O que o admin mudou em Dev fica.
- Peça de chefe nova: uma linha em `T` (chefe novo), uma em `R` e o desenho do troféu em `CHF` (`public/pixelicon.js`).

## Progressão por nível, venda a NPC e recarga em itens (`public/econ.js`, `public/progress.js`)
- **Fonte única**: `econ.js` (cliente e servidor) tem a tabela de níveis dos equipamentos, as árvores (comum, carvalho 15, salgueiro 30, bordo 45, teixo 60, mágica 75), rochas (cobre/estanho 1, ferro 15, carvão 30, mithril 55), ferramentas (nível e velocidade), fundição, culinária, Artesanato (60% do nível de equipar) e os preços de venda. `progress.js` liga isso ao jogo.
- **Níveis**: `Stats.reqOf/canEquip` usam `Econ.reqOf` em TODO equipamento (Mímicos continuam sem requisito). O que o jogador não alcança fica bloqueado ao equipar e, se já estiver equipado (item dropado, conta antiga), é guardado na mochila em até ~6 s (admin isento). Árvore e rocha exigem o nível e a ferramenta (machado/picareta tem nível mínimo); Culinária e Artesanato mostram "Requer ... nível N" nas receitas.
- **Mais rápido com o nível**: tempo por golpe/fundição/cozinha = base × `(1 − min(0,45; nível/220))` × velocidade da ferramenta (antes parava de melhorar no nível 30). Chance de falhar o golpe cai com o nível e, nos altos, dá o dobro (`Econ.successChance/doubleChance`).
- **Venda a NPC**: mercadores ganham a seção **Vender** (preço por unidade, 1/10/Tudo; confirmação em vendas ≥ 500). Preço automático: ~15% do preço de loja (equipamento) e ~30% (recursos/comida/poções), sempre menor que o de compra e limitado pelos materiais (sem loop de lucro). **No Dev** (Itens): `Preço de venda (NPC)`: número = preço escolhido, `0` = não vende, vazio = automático; `Nível mínimo (equipar)`. Nunca vendem: Mímicos, pets, montarias, encantados, iscas, caixas, itens de missão.
- **Recarga (`cdr`)**: Mímicos ganham `cdr` (anel/amuleto/elmo/capuz/chapéu; ~15% com o set no nível 50) e há as joias craftáveis **Anel do Foco** (4%) e **Amuleto do Tempo** (6%). Soma com a árvore, teto 40%, mínimo 1,5 s.
- O editor de itens do Dev agora **preserva** os campos que ele não mostra (crítico, set, requisitos...) ao salvar um item existente.

## Pacotes de Conteúdo (adicionar itens, monstros e mapas sem deploy)

Dev > **Injetor de Expansão** (só admin). Cole um pacote JSON (ou o mesmo JSON em Base64), clique em **Pré-visualizar** (valida e lista erros/avisos sem mudar nada) e depois em **Injetar pacote**: o jogo aplica, salva no servidor (que valida de novo e guarda backup do mundo) e todos os jogadores recebem na próxima sincronização. **Desfazer último** restaura os itens, monstros e mapas que o pacote tocou. Reaplicar o mesmo pacote não duplica entidades (elas levam a marca `pk` com o nome do pacote). O botão **Modelo** insere um exemplo.

Formato (arquivo `public/packs.js` tem o cabeçalho completo; `edges: {mapaExistente: [{id,d,a,b,to,td,ta,tb}]}` abre uma saída pela borda num mapa que já existe, com corredor limpo e estrada; reaplicar o pacote remove o que ele deixou antes): `name` (obrigatório), `items` (chave = nome do item; equipamentos com `slot` e `req: {skill, lvl}`; `sell` = preço de venda ao NPC), `npcs` (chave = id sem espaços; `hp`, `maxHit`, `xp`, `lootStr`...), `maps` (mapa novo com `width`, `height`, `entities`; mapa que já existe só recebe as entidades, a menos que `"replace": true`) e `entities` (lista de entidades acrescentadas a mapas existentes, por id do mapa). Dá para pedir ao Claude "gere um pacote com ..." e colar aqui.

### Pacote pronto: Reinos de Solaris (`docs/packs/reinos-de-solaris.json`)

Região nova com 7 mapas ligados por bordas (andar até a beirada); entra-se pela borda leste da **Mina de Pedra** (estrada nova até as Colinas Ventosas); sem portal na Vila. Mapas: **Colinas Ventosas** (nv 7-15, chefe Capitão Dente-de-Ferro), **Floresta dos Cogumelos** (14-24, Rainha dos Esporos), **Lago Cristalino** (13-24, Leviatã do Lago, pesca), **Ruínas Solares** (27-36, Guardião Solar), **Montanha do Trovão** (35-46, Rei Troll Grumak, minério) com a **Caverna dos Cristais** (masmorra, 40-54, Coração de Cristal) e **Cidadela da Tempestade** (48-58, Lorde da Tempestade). Traz 29 monstros/NPCs (vida e dano da tabela do jogo, por nível), 20 itens novos (nível mínimo e preço de venda) e um portal na Vila de Aldeburgo (perto da estrada leste) para as Colinas. Instale em Dev > Injetor de Expansão > **Abrir arquivo .json** > Pré-visualizar > Injetar; **Desfazer último** remove tudo. O arquivo é gerado por `node tools/gen-expansion.js` (determinístico).

### Pacote pronto: Terras Sombrias (`docs/packs/terras-sombrias.json`)

Continente para jogadores fortes (pensado para vitalidade/defesa ~30-40 e muito dano; monstros nv 52-78 pela `Balance.mobTable` com dano reduzido: ×0,8 comuns/elites, ×0,7 chefes). Chega-se andando do **Porto dos Mares** para o sul (borda sul → **Estaleiro de Porto dos Mares**), seguindo o cais para oeste até o **Navio** (convés de ponta a ponta) e daí ao cais da **Costa de Ossos**; o continente segue para o oeste (Pântano Negro, Fortaleza; Floresta Murcha, Cemitério, Cratera). Se o mundo não tiver `porto_mares`, a ligação é ignorada com aviso: use Auditar conexões. Mapas: Costa de Ossos, Pântano Negro, Floresta Murcha, Cemitério dos Reis, Fortaleza de Obsidiana, Cratera de Cinzas (bordas ligadas) e Cripta Abissal (portal no Cemitério; chefe final Rei Lich Vaelor). Itens de nv 58-75 (obsidiana, abissal, cinzas). Gerado por `tools/gen-sombrio.js`. Mar e lagoas usam a água do jogo, então dá para pescar na margem.

### Pacotes embutidos (sem copiar e colar)
`public/packdata/` guarda os pacotes prontos + `manifest.json` (versão = hash). `public/packauto.js`: quando o **admin entra**, aplica sozinho o que o mundo salvo ainda não tem na versão atual (Reinos de Solaris, depois Terras Sombrias), salva no servidor e alinha `gridX/gridY` dos mapas de exterior com o mapa-múndi (M), para a grade do Dev mostrar os mesmos lugares (a grade do Dev agora cresce conforme os mapas). Reaplicar substitui os mapas do pacote (edições do Dev neles se perdem); há o botão **Reaplicar pacotes embutidos** no Dev > Importar. Fluxo ao mudar um pacote: `node tools/gen-expansion.js && node tools/gen-sombrio.js && node tools/build-packdata.js`. Sem portais de teletransporte: tudo se liga por borda/estrada/cais (só entradas de masmorra são portais físicos). Teste de caminhada (BFS com a colisão do jogo) ficou em `docs/` como referência no PENDENTES.

### Auditoria de conexões (Dev > Importar)

**Auditar conexões** lista mapas soltos (sem caminho a partir da Vila por portais ou bordas) e becos sem saída. **Ligar mapas soltos** cria portais de ida e volta em pontos livres (vizinho mais próximo na grade, senão a Vila) e é desfazível por "Desfazer último". Código: `Packs.audit` / `Packs.autoLink`.

### Água viva e pesca em qualquer lago (`public/waterlife.js`)
- **Medida da água**: cada mancha de água do mapa é medida a partir de `Art.waterGrid`, inclusive a que o admin acabou de pintar (atualiza em até 1 s). A partir de 8 quadrados de 40x40 (`FISH_AREA`) é lago ou rio e dá para pescar; menos que isso é poça. As águas dos dois lados de uma ponte contam como uma só.
- **Pescar**: com vara ou rede, clicar na água (ou Espaço/Agir na beira) pesca ali; o botão direito também oferece "Andar aqui". Quem já está dentro da água anda ao clicar. O lugar clicado vira um ponto de pesca temporário (`Fishing.waterSpot`, `wild: 1`) que nunca entra no mapa. Os `fishing_spot` dos mapas continuam valendo e aparecem como um cardume (`WaterLife.shoal`); no modo construção mostram a marca antiga.
- **Vida**: correnteza nos rios, ondinhas na margem, peixes que nadam e fogem de quem entra, pulos em lugares sorteados, pedrinhas, algas, taboas, vitórias-régias e sapinhos (só em água doce), conforme `ZONES`. Plantas e pedras saem da posição do lago (iguais para todos); os bichos são só visuais, na tela de cada um. Nada é salvo. Gráficos no Baixo: sem ondas e com menos peixes.
- **Terra e pedra por cima da água** contam como chão seco em `Art.waterGrid`, como já apareciam na tela (o cais do Lago Cristalino afundava o jogador).
- Teste: `npm run test:water`.

### Pesca da margem
Vara: o jogador para na beira da água (alcance até ~270px) e lança longe. Rede: entra cerca de 30px na água, mais perto do ponto. Lógica em `Fishing.arrived` (usada no movimento de `index.html`).

## Prêmio das invasões (`invasaosrv.js`, `public/horda.js`, `public/invasao.js`)

Toda hora cheia, dez monstros atacam um mapa por 15 minutos. Se os dez caírem a tempo, cada jogador que tirou pelo menos 10% da vida de um invasor ganha um **baú** (no máximo 4 por dia). O invasor caído não volta naquela invasão. O aviso no alto some segundos depois da vitória, e o baú fica no botão até ser aberto.

- **Força (`horda.js`, `FORCE`).** O invasor tem 1,5x a vida e 1,2x o dano da espécie; a espécie que já é dura para o nível dela sobe 1,2x e 1,1x. O servidor fixa a vida quando a invasão começa. O nome aparece em laranja, com "da Invasão". Contas: `node tools/sim_invasores.js`.
- **Números (`horda.js`, `RULES`).** O baú sempre traz moedas (100 + 10 x nível do mapa) e poções. 15% trazem um *Estilhaço da Horda*, 0,1% uma peça inteira. 20 estilhaços montam uma peça à escolha.
- **Peças da Horda (`PIECES`).** Capa, elmo, machado, anel e estandarte para a casa. Épicas, pessoais (sem venda, troca, correio ou baú da guilda) e uma de cada por jogador. `ref` é o nível de referência de cada uma.
- **Quem decide é o servidor.** Mapa, espécie, caídos, quem ajudou, o que sai no baú e a montagem ficam em `db.engage.inv`. O sorteio é gravado na vitória. Pedir de novo devolve a mesma resposta sem entregar outra vez.
- **Na tela.** Placar com quantos faltam, botão do baú e a aba **Invasão** na Jornada. O sync leva só um resumo curto (`iv`), quando muda.
- `npm run test:invasion` testa regras, quedas, reinícios e tentativas de fraude; `node tools/sim_invasao.js` mostra quanto entra no jogo por mês.

## Fenda Instável (`public/fendas.js`, `riftdata.js`, `riftart.js`, `riftitems.js`, `engagesrv.js`)
Masmorra **sem fim**: cada nível é um pedaço de mundo arrancado, flutuando no vazio, e fica mais difícil. Vale até cair ou sair.
- **Lugar.** Em Dev > Eventos, **Ligar e colocar no mapa** prende a fenda ao mouse no Modo Construção; o clique liga o evento e a deixa ali. **Mudar de lugar** faz o mesmo com ela ligada (vale trocar de mapa antes de clicar), ou arraste-a com Selecionar. Esc cancela. O lugar fica no evento (`db.toggles.fendaEm = { m, x, y }`), não no mapa: mudar não regrava o mundo e chega a quem está jogando pelo `/sync`. Sem lugar escolhido, ela abre na Vila.
- **Camadas (`Rift.LAYERS`).** Um tipo de mapa a cada 10 níveis, dez ao todo (Campos Partidos, Bosque Retorcido, Minas Caídas, Pântano Afogado, Areias Sem Tempo, Gelo Estilhaçado, Cripta Invertida, Fornalha Aberta, Corte Carmesim, Coração da Fenda); depois do 100 voltam embaralhadas. A planta de cada nível é sorteada por `Rift.plan` (ilhas, espiral, anel, zigue, cacos, arena). O chão é montado em pedacinhos enquanto se luta no nível anterior, para a troca não travar.
- **Criaturas.** São as do jogo, copiadas como `rf_*` com vida e dano do nível (`Rift.mob`, a partir de `Balance.mobTable`), cores e nome da camada e, às vezes, uma mutação (`Rift.MUT`: Veloz, Colossal, Instável, Voraz, Espectral, Replicante). Só existem na memória de quem está lá dentro: não aparecem no mundo, e o servidor descarta `rf_*` de qualquer save. Acima do nível 99 a vida cresce 5% e o dano 3,5% por nível, sem teto.
- **Guardiões (`Rift.BOSSES`).** Um a cada 10 níveis, 20 diferentes até o 200 (depois, sorteados), cada um com seus golpes no chão, avisados antes de ferir. Com pouca vida perdem o controle e atacam mais rápido. Vencer um abre o começo do nível seguinte (11, 21, 31...). Veterano começa em até 60% do nível de combate.
- **Equilíbrio.** `node tools/sim_rift.js` simula corridas com os números do jogo. Quem está bem equipado para o nível, sem comida, cai perto do próprio nível de combate; com 15 comidas, uns 10 níveis depois. Para deixar mais fácil ou difícil mexa em `TIER`, `HAZ` e `OVER`.
- **Corrida local, resultado no servidor (`/api/engage`: `rstate/rstart/rend/rclaim`).** O mapa `fenda` existe só no navegador. O servidor confere o ponto de partida, o tempo (mínimo de 5 s por nível, máximo de 3 h), a pontuação (`nível alcançado x100 + 150 por guardião`), o prêmio (Fragmentos e moedas pelo correio, contam até 40 níveis) e o placar semanal. **Só as 4 primeiras corridas do dia dão recompensa**; depois ainda pontua no placar.
- **Modificador semanal**, **pódio** da semana anterior e **meta comunitária** (Fúria, Gigantes, Enxame, Penumbra; top 3 resgata; meta = 50 + 15 por conta, níveis somados).
- Estado em `db.engage.rift` (`cleanRift`; `deep` = nível mais fundo de cada um); *Fragmento de Fenda* cadastrado no catálogo do servidor no boot (`riftitems.js`).
- **Teste**: `npm run test:rift` (`SHOTS=pasta` grava fotos; `node tests/rift.js contas` roda só as contas).

### Reforja: raridade e afixos (`public/reforja.js`)
Aba **Reforja** no painel da Fenda Instável. Escolha uma arma, armadura ou joia (equipada ou na mochila; ferramentas e munição não) e reforje com **5 Fragmentos de Fenda + moedas** (250 + 20 x poder do item): a peça ganha 1 a 4 afixos (Incomum 1 · Raro 2 · Épico 3 · Lendário 4 — chances 50/33/13/4%). Dá para **travar 1 afixo** (+5 fragmentos) e reforjar o resto. **Garantia:** após 10 reforjas seguidas sem chegar a 3 afixos, a próxima chega (contador `pt` na peça). Afixos: Crítico, Dano crítico, Roubo de vida, Sorte, Velocidade, Vel. de ataque, Redução de dano, Dano mágico (só magia/joia), Dano, Defesa, Poupar munição/runa (arco/magia); o valor escala com o poder base do item.
Os afixos são somados em campos comuns da peça (`crit`, `lifesteal`...), então `Stats` e o saneamento do servidor (`ITEM_CAPS`) já cobrem tudo; ficam gravados em `rar` (1-4), `aff` (`[[campo, valor], ...]`) e `pt`. Tooltip colorido pela raridade, borda colorida no slot da mochila/equipamento. Peça reforjada não é vendida a NPC (como as encantadas). O mercado entre jogadores só leva o nome do item: afixos não viajam por ele.
Conquistas novas (`life.js`): Selador de Fendas (1 guardião), Domador de Fendas (10 guardiões), Abismo Adentro (nível 50), Coração da Fenda (nível 100) e Forjador de Lendas (peça Lendária).

## Atalhos do navegador durante o jogo (`public/atalhos.js`)
- Atacar é Ctrl (ou Tab) e andar é WASD, e Ctrl com letra é atalho do navegador. Jogando, a página segura Ctrl com letra ou número, Alt, Tab, F1, F3, F6, F7, F10 e os botões laterais do mouse. Copiar, colar, zoom, F5, F11, F12 e a digitação em campos de texto continuam. Só se cancela o que o navegador faria: a tecla chega ao jogo do mesmo jeito.
- **Ctrl+W, Ctrl+T e Ctrl+N** o navegador só entrega à página em tela inteira (F11, Menu > Interface ou o botão do aviso). Na janela comum, Chrome e Edge perguntam antes de fechar quando o Ctrl está apertado; o Firefox pergunta, mas fecha se o W continuar segurado, por isso ele recebe a dica da tela inteira no primeiro ataque.
- A pergunta não aparece ao fechar no ×, no F5, em Sair nem na volta sozinha das atualizações (`Resume.leaving()`). Se a página recarrega sozinha em tela inteira, ela volta à tela inteira no primeiro toque.
- `npm run test:atalhos` confere tudo o que a página decide.

## Jornada (tecla L)

Botão **Jornada** (ou tecla `L`; a `N` é dos Mímicos): recompensa diária com sequência de 7 dias, missões diárias e semanais (+ bônus por concluir todas), Códice (mapas, espécies, chefes, abates), Maestria após o nível 99 (bônus pequenos e com teto em Stats) e placar semanal do Colosso. Tudo que dá recompensa é decidido no servidor (`engagesrv.js`, `/api/engage`) e chega pelo correio; o cliente (`public/engage_ui.js`) só mostra e informa progresso de coleta, pesca, cozinha e fabricação (`Engage.prog`, em lote, com teto por minuto no servidor). `addXP(skill, n, true)` entrega XP bruto (sem multiplicadores) para recompensas de missão.

## Textos para o jogador e nomes em português (`public/labels.js`)
- As **chaves internas** dos itens (`'Bronze Sword'`, `'Iron Bar'`...) não mudam (saves, receitas, servidor, `itemnames.json`). O que o jogador lê vem de `itemLabel(nome)` / `Labels.tr(texto)` em `labels.js`: nome em português para todo item do catálogo, perícias (Combat→Combate...), magias e estações. Uma observação da tela (MutationObserver) troca nomes em inglês em painéis, dicas e menus (não mexe em campos de texto, chat nem no painel Dev) e `setActionText`/`addFloatingText` também passam por `Labels.tr`. Item novo em inglês: acrescente em `Labels.ITEM`; `Labels.missing()` lista o que ficou sem rótulo.
- Regras de texto ao jogador: nunca citar admin/Dev, servidor/cliente, limites técnicos, códigos HTTP ou como a segurança funciona; mensagens curtas, em português, tom de fantasia medieval. Itens exclusivos (Mímicos) só têm lore/efeito na descrição, nunca como se obtêm (presentes e missões especiais continuam existindo, só não são citados ao jogador).

- `public/dialog.js`: janelas do próprio jogo (`gameConfirm`/`gameAlert`); o `alert()` do navegador é substituído e nenhum `confirm()` nativo é usado.
- Personagens: proporção de RPG (cabeça menor, pernas maiores), nariz refeito por raça, arma sempre na mão direita e escudo na esquerda nas 3 vistas, armaduras/elmos/espadas/escudos com forma própria por tier.
- Treino em casa com poses: banheira (personagem de sunga entra na água, vapor e bolhas), arco (afasta-se e atira flechas fictícias que ficam cravadas no alvo), saco de pancada (socos sem arma; o saco balança), biblioteca (senta numa cadeira e lê, virando páginas), manequim (golpeia e ele treme).

## Casa (sala com paredes) e poses rotacionadas
- A casa agora é uma sala aconchegante desenhada no cliente (`World2.drawRoom`): piso de tábuas, paredes com lambri, duas janelas com cortinas e raios de luz, lareira animada, quadros e plantas. Nada disso é salvo; paredes são entidades `house_wall` sólidas (runtime, `hf:true`).
- Móveis são limitados à área interna (`HB`); itens antigos fora dela são reposicionados ao entrar.
- Poses de treino respeitam a rotação do móvel (`r` 0..3): arco/boneco/saco ficam do lado para onde o móvel está virado, e a biblioteca senta do lado da estante.
- Anti-travamento: ao sair do treino, e a cada ~40 frames parado, `ensurePlayerFree()` tira o jogador de dentro de objetos/cantos (vale também para mineração e lenha).

## Terreno em grade, objetos com altura e construções
- **Terreno orgânico** (`public/terrain.js`): terra, pedra, grama escura e água são desenhados como MANCHAS. Peças da mesma espécie que se tocam viram uma mancha só, de contorno arredondado e irregular (campo suavizado + ruído em coordenadas do mundo, então os blocos de cache se emendam). Cada espécie tem bordas próprias (torrões e pedrinhas, tufos, juncos, espuma na costa). Ordem de camadas: grama < água < terra < pedra (ponte de pedra sobre a água, estrada sobre a grama). Os dados continuam sendo retângulos `paint`; se `terrain.js` não carregar, o desenho antigo (retângulos) é usado.
- **Editor de mapa** (`public/mapedit.js`): a visão fantasma é a própria peça. `MapEdit.make` monta o objeto uma vez só (tipo, espécie, tamanho, posição e **id**, que decide o modelo da árvore, a cor da flor etc.); a prévia entra na fila de desenho do jogo (mesma profundidade) e o clique coloca esse mesmo objeto. Chão: `Art.groundRegion` monta o terreno já com a pincelada (prévia) e `Art.patchGround` remenda só os blocos tocados. Pintar uma espécie por cima de outra que o terreno desenha acima (ex.: terra sobre pedra) recorta a de baixo. Botão direito ou borracha apaga o objeto visível sob o cursor; com um chão escolhido, apaga só o chão. Atalhos: **R** troca o modelo, **X** borracha, **Ctrl+Z** desfaz (60 passos), **Esc** sai. Monstro apagado não renasce (o servidor só revive quem está no mapa salvo). Na câmera inclinada, criatura é escolhida pelo desenho em pé (`under`), não pelo chão atrás dela. `npm run test:mapedit` (`tests/mapedit.js`) confere apagar monstros com cliques nas duas câmeras.
- **Editar o que já existe**: no Modo Construção, **V** (Selecionar) pega qualquer peça ou trecho de chão, inclusive o que o jogo criou. Arrastar move (a porta da casa, a rota do morador e o ponto de chegada do portal acompanham), arrastar no vazio seleciona uma área, setas ajustam, **Del** apaga, **E** edita nome, tamanho, posição, modelo e plaquinha, **Ctrl+C / Ctrl+V** copiam (também para outro mapa) e **Ctrl+Z** desfaz. A lista de chão tem os pisos usados no jogo, cor livre e "Tirar o piso"; tamanho e cor de base ficam em Dev > Mundos. Todo mapa editado ganha `m.ed = 1`, e a partir daí nenhum ajuste automático do login (`towns.js`, `packauto.js`, `content.js`, `edges.js`, `maps2.js`, `maps3.js`, `server.js`) mexe nele. Rotinas novas que alterem mapas devem respeitar essa marca.
- **Minérios, flores e caixas que se juntam** (`public/natgroup.js`): minérios a até 26 px um do outro viram um paredão saindo de um buraco no chão, e flores soltas viram um jardim com abelhas e beija-flor (de dia, sem chuva). O formato sai do `id` e da posição das peças, então cada grupo é diferente; a rocha e a beirada seguem o terreno embaixo de cada peça. Só o desenho (e o vão entre minérios da mesma fileira, que fica sólido) muda: cada minério continua separado e nada a mais é salvo. A visão fantasma já mostra a peça entrando no grupo. **Caixas** (`crates`) a até 22 px viram uma pilha só, com fileira de baixo e camadas de cima (a de trás fica mais alta). **Minerar no grupo**: ao clicar, `NatGroup.pick` acha a pedra que aparece debaixo do clique e `NatGroup.stand` escolhe o chão livre encostado no grupo, com caminho, mais perto dela (alcance de 150 px, então as de dentro também valem). Minério esgotado continua sólido (`blocks` no `index.html`), por isso ninguém entra no lugar dele. Teste: `npm run test:natgroup`.
- **Árvores e arbustos enraizados** (`public/rooted.js`): árvore, toco, arbusto, sebe, palmeira, cacto e árvore seca leem o chão onde estão (`NatGroup.terrain`, com as manchas dos biomas vizinhos) e ganham raízes, terra, folhas caídas e sombra no chão, mais capim, neve, areia ou cascalho na frente do pé; a folhagem puxa um pouco para a cor do terreno. Vale para o que já está nos mapas, para peças novas e para a visão fantasma. Só o desenho muda, nada é salvo. O mesmo pedaço serve para várias plantas (até 420 guardados). Teste: `npm run test:rooted`.
- **Cor livre sobre a água**: chão de cor livre colocado depois da água e por cima dela (convés, píer) é desenhado sobre a água.
- **`fixSpots`** (`edges.js`): uma vez por mapa (marca `c7.spots1`), puxa para dentro as tochas que passavam da borda e tira monstros e NPCs de dentro de prédios e objetos.
- **Grade no editor (Dev)**: chão (`paint_*`) fica preso a uma grade de 40 px; tamanhos em múltiplos de 40 (campos W/H têm passo 40); arrastar o mouse pinta várias células de uma vez; a pré-visualização mostra a grade. Salva uma vez ao soltar o mouse.
- **Altura x base**: o que ocupa o chão é só a BASE. Construções, decoração, árvores, minérios e bigorna usam `getHitbox` (parte de baixo); os pés das construções (`foot` em `catalog.js`) ficaram mais rasos e as entradas de masmorra (`edges.js`) só bloqueiam a metade de baixo. Na casa, móveis altos têm `bf` em `FURN` (fração de baixo que ocupa o chão): a estante e outros encostam a base na parede e o desenho sobe sobre ela; colocação, limites e sobreposição usam a base (`footOf`/`fpOf`).
- Celeiro: o telhado estava vazado; agora tem a empena de tábuas com acabamento. Taverna: a placa fica presa à parede, abaixo do beiral.

## Missões vivas: o humor de cada NPC (`mvsrv.js`, `mvvivo.js`, `mvmotor.js`, `mvmundo.js`, `mvfatos.js`, `mvvoz.js`, `mvpt.js`, `mvdata.js`, `public/mv.js`, `public/mvadm.js`, `public/mvperfil.js`)
Todo NPC tem ofício, jeito e um dia. O que aconteceu com ele vira pensamentos com valor (-15 "Voltou da caça sem nada", +13 "A caçada foi ótima"); a soma dá o humor; o fato mais forte decide o que ele pede. Dia bom e dia ruim pedem coisas diferentes, não a mesma tarefa com outro texto.
- **Histórias intactas.** As missões de `quests.js`, da guilda, diárias e do Rei não passam por aqui. O "!" e o "?" continuam sendo delas; o pedido do dia é um balão com o rosto do NPC (borda dourada: tem pedido; verde: entregue aqui).
- **De onde vem o fato.** As 14 cidades do mundo vivo, por `mvvivo.js` (o único arquivo que conhece o motor): caça, ferimento e por qual bicho, colheita, ferramenta gasta, fome, briga, viagem, estoque, ataque, caravana. O que o motor mede (`MEDE`) nunca é sorteado. O resto da vida da pessoa (uma joia perdida, uma encomenda) e quem não está no motor: um diário calculado por hora a partir do nome, sem gastar nada enquanto ninguém olha. Fatos de cidade (ataque, falta, caravana, chuva) só quando são verdade.
- **A missão muda a cidade.** Item entregue entra no estoque (`vivo.recebe`), quem foi ajudado se lembra e melhora o dia (`vivo.lembra`), a fama vai para a cidade certa, e largar uma missão também fica na lembrança. Quem anda pelo mundo leva o humor junto; quem dorme ou saiu não atende.
- **Fixo por 1 hora** (`TURNO`); o fato de verdade, por um terço do dia do jogo. Reabrir a ficha não troca o pedido. No máximo 2 jeitos de ajudar por fato, cada um uma ação diferente: caçada, busca, socorro, entrega, recado, procura, ronda. Nível e mapas alcançáveis são conferidos.
- **Conversa e presente.** Escutar, fazer graça ou falar a real: cada jeito gosta de um e detesta outro. Melhorar o dia de alguém pode abrir uma confidência. Amizade de -50 a 100, com lembrança em 25, 60 e 100.
- **Limites** (`REGRAS`, ajustáveis no painel): 8 missões e 1.600 moedas por conta em 24 h (conta nova: metade), 60 e 9.000 por guilda, 3.000 missões no mundo, 3 pessoas por problema, 3 abertas ao mesmo tempo. Entrega de item nunca paga mais do que ele custa na loja, nem com o prêmio de rapidez.
- **NPC novo.** Dev > NPCs > "Vida do NPC": ofício, jeito, homem ou mulher, gosto, e se pede missões (`npcDB[k].vida`). Vazio, o jogo deduz pelo nome e pela aparência. Fato novo: uma linha em `mvfatos.js` (o comentário do topo explica as lacunas de texto).
- **Painel.** Dev > Missões vivas: humor, motivo e pedidos de cada pessoa, escolher o que aconteceu com ela, ligar e desligar, regras e histórico.
- **Para outros sistemas.** `humor.on('feita', { user, npc, nome, cidade, tipo, dificuldade, tempo, prazo, nota, fama })`, `humor.conhecido(user)` = `{ total, cidades, melhor, feitas }`, `humor.fato({ cidade, tipo, item, horas })`.
- **Segurança.** Entrega cobra e paga na mochila gravada e sobe o `irev`; derrotas contadas pelo servidor; lugares e conversas conferidos pela posição. Estado em `db.mv`, fora do mundo e da conta.
- **Teste:** `npm run test:mv` (`texto`, `motor`, `conta`, `mundo`, `servidor`, `queda`, `jogo`).

## Mercenários e caravanas (`mercdata.js`, `mercsrv.js`, `carvdata.js`, `carvsrv.js`, `estrada.js`, `public/merc.js`, `public/carv.js`, `public/mercadm.js`)

**Mercenários.** Na Casa dos Aventureiros há 16 com nome, preço, prática, amizade e folga, e recrutas quando eles estão ocupados. O jogador escolhe o serviço e quem vai. Eles seguem, lutam, caem, são levantados, e vão embora quando o contrato se cumpre, o tempo acaba ou é cancelado. São três contratos:
  - **Chefe:** até 4, 20 min, até o chefe cair. 30% do preço é prêmio e volta se ele não cair.
  - **Caça ao item:** até 2, 20 min, batem só nos monstros que soltam o item. O primeiro que cair fica guardado para quem contratou (5 min), um deles põe na mochila por `DropSync.pick` e o contrato acaba. Preço: a tabela vezes `raridade()` (1 em 10 custa 2x, 1 em 100 custa 3x, 1 em 1.000 custa 4x). Ficam fora moeda, o que cai em metade das vezes ou mais, e **todo pet e toda montaria**. A chance de queda e a sorte do jogador não mudam. Se o tempo acaba, não volta nada.
  - **Ajuda livre:** até 2, 10 min, qualquer monstro comum (chefe não), pelo dobro da tabela e sem devolução.
- **Fora do contrato eles não tiram vida** (`serve` em `mercsrv.js`): só seguram o monstro e curam. Escolta de carga e alvo da missão do Rei seguem valendo com qualquer monstro.
- **Estender e repetir:** mais 10 min pelo preço por minuto do próprio contrato, de qualquer lugar, até 3 vezes (`ESTENDE`). O último contrato aparece no balcão com um botão para repetir; quem não está livre é trocado por um recruta do mesmo tipo.
- **Quem vê que o item caiu:** equipamento é sorteado no servidor, e `gearDrop` chama `estrada.achou` (a peça nasce com `rs`, só quem contratou vê e pega). O resto é sorteado no navegador, que chama `Merc.loot` e avisa com `{ a: 'achou' }`, aceito só até 20 s depois de derrotar quem solta o item.
- **Contratos por quantidade** (1, 5, 10 ou 20), de antes desta versão, não são mais vendidos, mas os que já estavam em andamento seguem até o fim com as regras deles.
- **O jogador ainda importa:** mercenário só bate no monstro em que o contratante bateu há menos de 8 s, tira no máximo 25% a 50% da vida dele (menos em chefe) e nunca dá o golpe final. Loot, missão e XP seguem as regras de sempre. Ficam fora do Colosso, invasão, portões, Fenda e da caça de uma prova do Rei em andamento (`royalfavor.hunting`).
- **Sem posição pela rede:** o servidor manda quem está com quem, saúde e golpes (`mk` no sync, só o que mudou). Cada navegador faz o boneco andar na trilha do contratante: por onde a pessoa passou, ele passa. `Merc.threat(bicho)` diz se um mercenário segura o monstro; aí ele não ataca o jogador.
- **Moeda:** cobrada na mochila gravada (`irev`); cancelar chefe ou item devolve parte. O que volta vai pelo correio. Limites: 8 contratos por conta em 24 h, 40 mercenários ao mesmo tempo no jogo todo.

**Caravanas.** Sete mercadores viajam entre 13 cidades pelos mapas de verdade, com escolta da guilda. Na praça a carroça vira banca, com coisas da cidade de origem. O assalto é sorteado na saída pelo perigo da estrada contra a escolta, e corre com ou sem gente olhando; quem está perto pode defender. O que se perde não chega: o estoque da cidade cai e o frete para lá sobe.
- **Viagem é plano:** `{ mapa, de, até, t0, t1 }`; o navegador acha o caminho na estrada (`Vivo._.find`) e anima pelo relógio do servidor. Os bandidos são criaturas comuns com id 9.800.000 em diante e a vida no servidor (`estrada.mob`, `estrada.fallen`).
- **Carga do jogador:** o despachante de cada cidade oferece até 3 cargas. A mercadoria nunca entra na mochila. A carroça segue o dono de um mapa ao vizinho; teleporte larga ela na estrada (10 min). Fiança, prazo, frete por distância, risco e necessidade; teto por conta (6 cargas e 1.500 moedas em 24 h) e para o jogo todo (`cofre`).
- **Estoque:** se o motor das cidades tiver `rotas()`, `embarca()` e `chega()`, é ele quem manda; sem isso vale o de `carvsrv.js`.

`estrada.js` junta os dois para o `server.js` e para os outros sistemas: `estrada.on('caravana' | 'carga' | 'contrato' | 'fim' | 'defesa', fn)`, `estrada.viagens()`, `estrada.falta(cidade)`, `estrada.parte(mapa, monstro)`, `estrada.forca(conta)`. Guardado em `db.merc` e `db.carv`, fora do mundo salvo. Dev > Mercenários e caravanas mostra tudo, muda as regras e desliga (devolvendo o que foi pago). Testes: `npm run test:merc`, `npm run test:carv` (sem navegador), `npm run test:estrada` e `npm run test:contratos`.

**Carroça e cavalo na tela (`public/carroca.js`, `public/tiro.js`).** Mercador, caravaneiro da cidade e carga de jogador usam a mesma carroça.
- `PX.Tiro` é o cavalo de carga: três vistas, 16 quadros, quatro pelagens. O passo anda com a distância percorrida (`CICLO`), não com o relógio, por isso a pata não escorrega. É outro desenho, separado da montaria (`cav_*` em `pixelpet.js`).
- `Carroca`: o cavalo vai na frente e a carroça segue o rastro dele. `linha` estica o caminho para lá da divisa.
- **Divisa:** ninguém para na linha do mapa. O mercador anda `FORA` px para lá dela (`carvdata.js` e `Carroca.FORA` têm de ser iguais; o tempo da perna no servidor já conta esse trecho), e morador anda `SAI` px (`vivo.js`). A carroça do caravaneiro termina o próprio caminho depois que o dono passou, e só então some.
- **Banca:** `Carv._.vaga` procura um lugar fora da rua e do meio da praça, longe de casa, árvore e outra caravana. É conta do navegador, igual para todos.
- Teste: `npm run test:caravanas` (dois jogadores no navegador).

## Lutas de NPC (`public/duelo.js`)

Um jeito só de lutar para mercenários, escolta, bandidos, guardas e moradores. É posição e gesto no navegador: dano, vida e hora do golpe continuam com o servidor.
- **Colisão:** quem luta escolhe um lado do monstro, para na distância de um golpe (`Duelo.toque`) e planta os pés. Só volta a andar se o outro se afastar de verdade. O bicho faz igual (`Duelo.mira`), por isso ninguém empurra ninguém; vários bichos no mesmo alvo cercam em vez de empilhar. Quem fica dentro do corpo de um bicho grande sai para a beirada (`Duelo.empurra`).
- **Ritmo:** golpe de NPC dura 430 ms. O do jogador, 380 ms (era 250), com a mesma cadência e o mesmo dano, e insistir no ataque não recomeça o balanço. Bicho grande (56 px ou mais de corpo) bate a cada 1,75 s em vez de 1,17 s, com 1,5 vez o dano por golpe (`Balance.mobCad`): o dano por minuto é o mesmo.
- **Quem cai é quem estava de pé:** o corpo que cai leva a ficha do monstro junto (`_def` em `fx.js`), porque alvos do Rei e outros temporários saem da tabela na hora da morte.
- **Chefe parado enquanto arma o golpe:** quem prende é `o._fica` (hora até quando ele não dá passo), lido em `mobStep`. Não mudar `o.x` dentro do desenho: `drawSmooth` desfaz logo depois, a conta do jogo segue andando por baixo e o chefe pula quando solta.
- Testes: `npm run test:lutas`.

## Mundo vivo: NPCs que trabalham, compram, vendem e viajam (`vivodata.js`, `vivocidades.js`, `vivomente.js`, `vivosim.js`, `vivomundo.js`, `vivoluta.js`, `vivoworld.js`, `vivosrv.js`, `public/vivo.js`, `public/vivoadm.js`)

As 14 cidades vivem um dia de 20 minutos. Cada uma tem estoque, preços, cofre, gente e falta próprios.

- **Quem é quem (`vivocidades.js`):** NPC que já está no mapa ganha casa, ofício e rotina pelo nome e pela figura. Quem tem loja, missão (`giver` em `quests.js`, `lore.js`) ou igreja fica no posto (`fica`), dia e noite; quem aparece em `quests.js` (`da`) não sai nem para comer. Guarda perto de um portão é daquele portão. Os outros produzem, carregam ou defendem, e a cidade ganha gente nova até a maioria produzir ou carregar. NPC novo posto no Dev entra sozinho. Teto: 52 por cidade.
- **Cabeça (`vivomente.js`):** jeito (coragem, esforço, simpatia, generosidade, calma), humor com motivo, até 8 lembranças e relações. Tudo é regra e número, sem IA de conversa. O jeito muda decisões: que bicho caça, quando foge, quanto trabalha, com quem anda.
- **Turno em pedaços:** entre um e outro a pessoa decide de novo (fome, ferimento, ferramenta quebrada, falta na cidade). Folga em rodízio: no máximo um terço do ofício por dia. Quem está de folga e tem coragem pode levar carga para vender fora.
- **Comércio (`vivomundo.js`):** a cidade que tem de sobra manda caravaneiro à que precisa, a pé e pelos mapas de verdade. `auditoria()` soma cidades, estrada e perdas. Cidade sem jogador vive em números, uma por vez, a cada 45 s.
- **Mercenários** moram na cidade, treinam, leem o quadro e reforçam o portão enquanto não têm contrato (`livres`, `empresta`, `devolve`).
- **Por evento, não por quadro.** Cada morador tem uma atividade com começo e fim (`act`). O servidor só trabalha quando uma acaba (umas 0,15 por segundo na vila inteira) e manda o PLANO, só quando muda (`vv` no sync). O navegador calcula o caminho uma vez e anima pelo relógio do servidor.
- **Conta fechada.** Moeda e mercadoria só nascem ou somem pelos registros de `flow`. `audit()` refaz a soma; o painel do Admin mostra se fecha.
- **Preço** anda no máximo 2% por dia do jogo, entre 0,75 e 1,75 da base, conforme o estoque sobre o alvo. Peça da vitrine nunca fica abaixo de 0,9.
- **Limites** (em 24 h reais, mudam no painel): por conta, por guilda (soma os membros e o que foi comprado em nome dela) e da vila inteira, que é o que segura contas soltas combinadas. Encomenda: uma conta entrega até 30%, uma guilda até 60%, e o pagamento fica separado desde a abertura.
- **Nunca trava:** os básicos (`BASICS`) não acabam, 8 pratos ficam para os moradores, e uma caravana socorre se a comida acabar.
- **Compra e entrega** usam o caminho do Ferreiro: grava a mochila, o servidor cobra na mochila gravada e sobe o `irev`. A peça da vitrine não vai ao mercado nem à troca por 3 dias (`db.vivo.hold`).
- **Cópia de antes**: na primeira vez que o servidor sobe com o mundo vivo, guarda o banco como estava em `backups/antes-do-mundo-vivo-*` (fora do rodízio, nunca apagada; `healthz` responde `cp: 1`). Para voltar só o código, basta voltar a versão: contas e mundo seguem iguais e a versão antiga ignora o que é novo (no SQLite, o mundo vivo continua de onde parou quando a versão nova voltar). Para voltar também os dados, pare o jogo, ponha a cópia no lugar de `database.sqlite` (apagando `-wal` e `-shm`) e suba.
- **O ferreiro que tem vitrine compra dos jogadores pelo valor fixo do item** (`Econ.makeValuer`, o mesmo de qualquer loja): nunca olha para a vitrine, o mercado, as trocas ou as encomendas, e é sempre menor que o preço mais baixo de compra em qualquer lugar, então revender dá prejuízo (`tests/vivo.js contrato`). O que ele compra sai do jogo e a moeda é a mesma de qualquer loja: não entra no cofre, no estoque nem na vitrine da vila, para ninguém empurrar o preço dela. A regra `compra` (Vila viva → Regras) desliga em todas as cidades de uma vez (`Vivo.noSell()`).
- **Bichos:** cada região tem uma população que se reproduz. Com menos da metade, o monstro do mapa demora mais para voltar (até 4 vezes), os caçadores mudam de presa e a carne encarece.
- **Portões:** ataques de noite. Os guardas correm para o portão e a força depende da arma, da comida e da prática. Jogador pode ajudar.
- **Luta à vista (`vivoluta.js`):** com jogador no mapa, caça e briga são golpe a golpe, com o servidor decidindo os dois lados. A caça mansa foge e pode escapar; lobo, javali e monstro revidam (`Vivo.threat`); bicho bravo ataca quem passa perto (o navegador que move os bichos avisa em `va`, o servidor confere em `ambush`). Bicho em que um jogador bate é do jogador: o morador larga. Sem ninguém olhando, o mesmo turno sai em números (`work`), com risco parecido; o que já foi visto conta na cota (`feito`).
- **Ninguém morre.** Com pouca saúde a pessoa foge; em zero cai (`caido`, 40 s). Um vizinho perto larga tudo e acode; jogador que toca na pessoa também levanta (`a: 'ajuda'`, fama uma vez por dia do jogo e por morador). Sem ajuda, perde metade da carga. Depois vai mancando para a igreja e o turno daquele dia acaba.
- **A vila reage:** ataque no portão (sino rápido; quem não é guarda corre para casa e depois volta ao que fazia), chuva (`vivoworld.rain` é a mesma conta de `env.js`; mudou lá, muda aqui) manda para a taverna quem está à toa na rua, a carroça da caravana cruza a vila de 4 em 4 dias, o sino toca às 6, 12 e 18 h, a janela apaga quando o dono deita (`Vivo.dark`), guardas andam de tocha, e as conversas na mesa contam o que está no registro da vila (`gossip`). Cachorro e gato são só da tela (não aparecem na qualidade Baixa).
- **Lugares** são buscas no mapa salvo (`PLACES`), não coordenadas: cidade redesenhada, os moradores se mudam sozinhos. Um mapa `taverna...` com portal na vila passa a ser usado como interior.
- **Guardado** em `db.vivo.c` (uma parte por cidade, até 16 KB cada, uns 160 KB no total; no SQLite, uma linha por cidade), fora do mundo salvo. Dev > Mundo vivo mostra quem trabalha e o que cada ofício rendeu, liga, desliga (a loja volta a ser a de antes), recomeça e controla os recursos.

**Mundo vivo: o que os outros sistemas podem ler** (contrato `v: 2`; só acrescentar campos, nunca mudar o sentido de um que existe). No `server.js`, `vivo` é o objeto:
- `vivo.mundo()`: `{ v, on, t, dia, hora, chuva, refeicoes, falta[], sobra[], bichos[], encomendas[], npcs[], fatos[], ataque, ultimoAtaque }`. `falta` e `sobra`: `{ item, nome, tem, alvo, nivel, dias }` (nivel 1 = no alvo; falta é abaixo de 0,35; `dias` = há quantos dias do jogo falta). `bichos`: `{ mapa, regiao, bicho, nome, tem, cabem, nivel }`. `fatos`: `{ t, texto, tipo }`, os últimos 20 (`perigo`, `caca`, `falta`, `caravana`, `enc`, `pratica`, `vila`). `ataque`: o de agora, ou null; `ultimoAtaque`: `{ id, venceu, quantos, ajudou[] }`. É cópia, refeita no máximo a cada 3 s. Vila desligada ou ainda dormindo: `on: 0` e listas vazias.
- `vivo.fama(conta)`: `{ n, grau, titulo, proximo }`, grau 0 a 3 (50, 200, 600). Vale com a vila desligada e não some quando o Admin recomeça a vila.
- `vivo.addFama(conta, q, motivo)`: soma até 200 por vez, só conta que existe; devolve a fama nova. Hoje dão fama: encomenda entregue, levantar um morador (5, uma vez por dia do jogo por morador) e defender o portão (8, para quem tirou pelo menos 10% da vida de um monstro).
- `vivo.on(evento, fn)`: `fama { user, grau, titulo, n, por }` (subiu de grau), `ataque { id, venceu, quantos, ajudou }` (acabou), `ajuda { user, npc }`, `entrega { user, item, qty }`. Erro em quem escuta não derruba a vila. Também: `falta`, `humor`, `caiu` e `caravana`.
- `vivo.cidades()`, `cidade(id)` (com `trabalho`, o censo), `npc(ref)`, `npcDe(mapa, nome, x, y)`, `lembra`, `anima`, `conta`, `recebe`, `rotas`, `embarca`, `chega`, `perde`, `viagens`, `caravanas('fora')`, `livres`, `empresta`, `devolve`. `ref` = `cidade/nome_sem_acento`.

`node tools/sim_mundo.js banco.json [dias] [vazio|guilda|monopolio|sabota|soltas|cacada]` roda o mundo acelerado (`OF=1` mostra quanto cada ofício rende). `npm run test:vivo` (`motor`, `luta`, `contrato`, `mundo`, `servidor`, `queda`, `jogo`) confere tudo.

## Missões do Rei feitas para cada jogador (`reidata.js`, `reisim.js`, `reimissao.js`, `reitexto.js`, `reisrv.js`, `public/rei.js`, `public/reiadm.js`)
O jogador fica conhecido em cada cidade pelo que faz. Quando o nome chega ao castelo, o Rei manda um mensageiro com uma missão que nasce do que está acontecendo no mundo e tem a medida de quem recebe. Não é o evento do Admin (Favores do Rei), que continua igual; daqui só se usa `royal.award`.
- **Fama:** 9 tipos de feito (`FAMA`), cada um com pontos e limite por dia, 40 por dia no total. O Rei escreve com 60 de fama e pelo menos 2 tipos de feito: entregar encomenda, que aceita item comprado, sozinho não chama ninguém.
- **De onde vem a missão** (`reimissao.candidatas`): região sem caça há dias, chefe que ninguém derruba, falta de comida, portão que cedeu, morador ferido, caravana perdida, invasão não vencida. `sorteia` pesa isso pelo nível da pessoa, pelo que ela já fez, onde é conhecida, o que já enfrentou e quantos já foram para lá.
- **Força** (`reisim.forca`, `recorde`): o melhor equipamento que a conta TEM, vestido ou guardado, do que o nível deixa usar, e o melhor já visto (a diferença cai pela metade a cada 30 dias). Guardar ou emprestar a espada não baixa a dureza; receber uma melhor no meio da luta faz o alvo crescer junto.
- **Luta final** (`reisim.luta`): vida do alvo = segundos do dano da pessoa, dano = parte da vida dela. Só ela consegue bater, 3 goles de cura, relógio, golpes marcados no chão que atrapalham o jeito dela. Três tentativas. A dureza (`g`) sobe a cada vitória e nunca desce por derrota.
- **Nota 0 a 100:** tempo da luta contra o ritmo da própria pessoa (45), quedas (25), tempo até lá (20), vida que sobrou (10). Com 90 ou mais, um Favor do Rei, no máximo um a cada 14 dias. Com mercenários a nota para em 89. Tudo isso é regra do painel Dev > Missões do Rei.
- **Queda de conexão:** a luta espera até 3 minutos, uma vez. Servidor que reinicia no meio desfaz a luta sem gastar tentativa.
- **Guardado** em `db.rei` (chave própria, até 95 KB). Contas da luta: `node tools/sim_rei.js`. Testes: `npm run test:rei` (`motor` e `servidor` sem navegador, `tela` com playwright).
- **Para os outros sistemas** (objeto `rei` no `server.js`): `feito(conta, tipo, { cidade, detalhe, n })`, `sinal(causa, { reg, cidade, nome, peso })`, `prova(conta)`, `ajudante(mapa, id, dano, conta)`, `on('carta' | 'missao', fn)`.

## Cidades (remodelagem de 2026-12)
- **`public/towns.js`**: a planta das 13 cidades (`H`), escrita com peças simples: `T.street` (rua), `T.plaza`, `T.row` (fileira de casas de frente para a rua), `T.bank`, `T.fountain`, `T.stall`, `T.bunting`, `T.npc`... Roda uma vez por cidade, quando o **admin entra**, depois dos pacotes embutidos (`packauto.js`), e salva no servidor; se o servidor recusar, tudo volta como estava. A marca é `mapa.c9 = VER`: para refazer as cidades num mundo já salvo, aumente `VER`.
- **Tamanho**: `grow` em cada cidade abre o mapa em alguns cortes (`x: [[posição, quanto abre]]`); ruas, praça e água esticam, o resto anda junto (inclusive passagens, píeres e portas que vêm de outros mapas), e `expand` preenche o que abriu com ruas, casas e feira. Vila Real já é escrita no tamanho novo (`first: true`), com o castelo numa área murada com jardim.
- **Cópia e volta**: antes de gravar as cidades novas o servidor guarda o mundo antigo em `backups/cidades-*.json` (nunca é apagado; se não der para guardar, o save é recusado). Em Dev > Importar > **Cópias do mundo** dá para voltar só as cidades ou o mundo inteiro (`/api/admin/worldbackups`); o que volta ganha `c9x` e não é remodelado de novo.
- O que o Dev colocou à mão fica (se cair em cima de uma casa ou rua nova, vai para o lugar livre mais perto). Passagens, água, píeres, canteiros e portas de casa de jogador são preservados.
- **`public/townart.js`**: chafariz de duas bacias, 6 barracas de feira (`o.v`: 1 frutas, 2 peixe, 3 pão e queijo, 4 tecidos, 5 flores, 6 poções), plaquinhas penduradas (`o.sign`: `caneca`, `pao`, `espada`, `livro`, `cama`...) e enfeites novos do Dev (banco, floreira, varal, bandeirolas, mural, espantalho, boneco de neve...).
- **`public/townlife.js`**: moradores que passeiam (`npc.walk = "x,y;x,y"`, pontos dos pés), pombos nos chafarizes e borboletas. Só na tela; não passa pelo servidor.
- **Partes vivas das casas** (`artworld.js` + `pixelbuild.js`): a casa fica em cache e só fumaça, luz das janelas, bandeiras, placas, sino, cata-vento e pás do moinho são redesenhados. Cor da casa: `o.v`.
- **Versão 2 (`c9 = 2`)**: a versão 1 mantinha tudo o que tinha sido posto à mão no Dev, e isso ficou por cima das cidades novas. Agora a cidade nova substitui; ficam só passagens (portais), portas de casa de jogador e moradores que ela não tem. Cidade em `c9 = 1` é refeita uma vez a partir do mapa original, que o servidor lê das cópias `cidades-*.json` (`GET /api/admin/worldbackups/cities`); sem a cópia, fica como está. Depois disso `m.ed` protege o que o admin editar. `square()` arruma a praça depois que ela cresce: peça central no meio, barracas em fileiras fora das ruas e quem passeia dá a volta.
- **`window._worldHold`**: enquanto pacotes e cidades mexem no mundo, a sincronização não troca os mapas por uma cópia antiga do servidor (antes uma parte da atualização podia se perder no login do admin).

## Base da guilda
- **Construções (Dev > Colocar > Construções Medievais):** `guildhall` (Castelo da Guilda, só visual, com o estandarte grande) e `advhall` (Casa dos Aventureiros, já nasce com a porta). Arte em `public/guildart.js`; o estandarte é um desenho de 24 x 32 quadradinhos (`public/guildflag.js`, usado também pelo servidor para conferir).
- **Entrada da Base (Dev > Colocar > Estações):** `house_door` com `gb: 1` e `gk` = chave da guilda. Posta em cima de qualquer construção, pendura o estandarte dela ali. Sem `gk`, a base está fechada.
- **Mapas de dentro:** `base_guilda` e `aventureiros` (`inner: 'Guildas'`), criados uma vez no login do Admin (`public/guildbase.js`) e depois editáveis. No servidor cada guilda tem a sua sala, `guilda_<chave>`; só membro ou Admin fica nela.
- **Servidor (`guildbase.js`, rota `/api/guild`):** baú e doação seguem a conta do mercado: o item sai da mochila, o pendente é gravado (`player.mkt.gild`) e só então vale, uma vez por `nonce`. Retirada e pagamento de missão chegam pelo correio do mercado. Valores das missões em `RANKS` e `pay`; taxa da doação em `COINS_PER_XP`.
- **Guilda sem base:** doa e faz missão com o Mestre, na Casa dos Aventureiros (`served`, `perDay`): 1 por dia para cada membro (`PER_DAY_HALL`), contra 3 na base (`PER_DAY`). Quem tem base continua atendido só na base. A conta do dia é da pessoa (`db.gbase.day`), então ganhar ou perder a base, ou trocar de guilda, no mesmo dia nunca passa do limite. Baú, treinos e capa são só de quem tem base.
- **Treino da guilda:** separado das perícias e do treino da casa. O XP fica no servidor, em `g.tr[usuário][móvel]`; cada sessão (`TR` em `guildbase.js`: 10 XP a cada 8 s) é conferida pelo relógio do servidor. O nível n pede 100 x n de XP e, ao ser alcançado, dá 5 x n de XP à guilda. O líder abre, fecha e põe um treino em foco (`g.tc`, rende o dobro) no Menu da guilda (`#gb-hud`). Poses e efeitos em `public/world2.js`; luvas de boxe em `public/pixelhum.js` (`o.box`).
- **Capa:** `PX.Outfit.flag` (`public/outfits.js`) monta a capa com as cores do estandarte; o servidor só carimba `gc` em quem é membro de guilda com base.
- **Dev > Casas > Guildas:** pedidos de base e o botão de apagar desenho e descrição.
