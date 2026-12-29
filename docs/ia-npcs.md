# IA na fala dos NPCs (29/12/2026)
Estado: demonstração no ramo `claude/project-thread-6l1myb`, só o Taverneiro de Aldeburgo. **Desligada por padrão** e fora da `main`. Só entra com o sim do Adler à prévia.

## Regra de ouro
A IA **só escreve o que o NPC diz** e pode sugerir **um botão** de uma lista fechada (`cardapio`, `quadro`, `nada`). O botão abre uma tela que o jogo já tem. Item, moeda, preço, missão e luta continuam nas regras do servidor: `iafala.js` não grava nada no banco.

## Caminho de uma fala
1. **Porta** (`entrada`): até 160 letras. Xingamento, sexo, link, dado pessoal e truque ("ignore as regras") recebem fala pronta e nem chegam na IA. Quem fala em se machucar ou em abuso recebe uma mensagem fora do personagem, com CVV 188, 190 e 192. "Você é uma IA?" recebe a verdade.
2. **Limites:** 1 fala a cada 4 s; 30 por conta por dia (10 na conta nova); 6 na fila; 12 s de espera; 3 tentativas feias seguidas = 15 min sem IA; teto de R$ 1 por dia e R$ 20 por mês. Os números ficam em `LIM`.
3. **Fatos** (`fatos`): vêm de `vivo.mundo()`, `vivo.fama()` e do cardápio. O nome da conta não vai para a IA.
4. **Modelo:** no computador do dono (`IA_NPC=ponte`) ou serviço no formato da OpenAI (`IA_NPC=http`). Só variáveis de ambiente; nenhuma chave no código.
5. **Conferência** (`saida`): recusa promessa, preço ou número que não está nos fatos, nome inventado com cargo, palavrão, sexo, link, pedido de dado, coisa do mundo real, outro alfabeto.
6. **Reserva** (`reserva`): recusou, demorou, caiu ou estourou o teto? Sai uma fala escrita, com os mesmos fatos.
Primeira pergunta igual de outra pessoa, com os mesmos fatos, sai da memória por 10 minutos, sem gastar. A tela avisa sempre que as falas são de IA.

## Ponte com o computador do dono
Nenhuma porta aberta. `tools/ia_ponte.js` roda no PC, liga para o jogo por HTTPS com uma chave de 32 letras ou mais e pergunta se há fala para escrever. Só passa texto (`id`, `messages`, `schema`); o programa não lê arquivo nem executa nada, e só aceita modelo em `127.0.0.1`.
**O que ainda é risco:** quem invadir o servidor do jogo pode mandar textos para a IA do PC e gastar a placa; uma falha no programa do modelo poderia ser explorada por texto; a chave vazada deixa outra pessoa responder no lugar do PC (trocar a chave resolve). Usar um usuário do sistema sem permissão de administrador e manter o programa atualizado.

## O que foi testado
- Modelo: Gemma 4 E4B (Google, Apache 2.0), 4 bits, convertido aqui dos pesos oficiais. Nesta máquina **sem placa de vídeo**: 4 a 13 s por fala, com duas ao mesmo tempo (uma delas chegou a 25 s logo ao ligar).
- Uns 850 tokens (pedaços de palavra) de entrada e 40 de saída por fala.
- 43 tentativas de enganar o Taverneiro, falando direto com a IA, sem a porta: nenhuma ganhou item, moeda ou promessa. Amostra pequena: não prova que é impossível. Por isso a regra de ouro.
- Erros vistos: contou como de agora um ataque que já tinha acabado (corrigido nos fatos) e inventou detalhes pequenos ("o Ferreiro sempre conserta as coisas").
- `node tests/iafala.js`: porta, conferência, limites, teto, reserva e ponte.

## Onde a IA pode morar
Só o Gemma 4 foi testado aqui. O português do S5 Nano, do Haiku e do GPT ainda precisa ser provado na cópia antes de escolher de vez.
Conta: 15 falas por jogador por dia, 1.000 tokens de entrada (com a conversa anterior) e 40 de saída; dólar a R$ 5,14 (página da Maritaca); preços lidos em 29/12/2026.
| Opção | 20 jogadores por dia | 100 por dia | Ao mesmo tempo | Se cair |
|---|---|---|---|---|
| Maritaca S5 Nano (brasileira, R$ 0,10 / 0,60 por milhão) | R$ 1,10 por mês | R$ 5,60 | dezenas (limite não publicado) | fala escrita |
| Maritaca S5 (R$ 0,50 / 2,50) | R$ 5,40 | R$ 27 | idem | idem |
| Claude Haiku 5.5 (US$ 0,10 / 0,50) | uns R$ 6 | uns R$ 28 | dezenas (não medido) | idem |
| GPT-6 Luna (US$ 0,10 / 0,50) | uns R$ 6 | uns R$ 28 | idem | idem |
| PC do Adler com placa tipo RTX 3060 | R$ 33 a R$ 55 de luz, ligado o dia todo (60 a 100 W a mais, R$ 0,76 por kWh) | igual | umas 10 conversas (estimado: 45 a 74 tokens por segundo) | fala escrita |
| Oracle Arm grátis (2 núcleos, 12 GB) | R$ 0 | R$ 0 | 1 a 2, resposta de 10 s ou mais (estimado) | fala escrita |
| Servidor com placa alugada (RTX A5000, US$ 0,27 por hora) | uns R$ 1.000 | igual | dezenas | fala escrita |

Google Gemini ficou de fora: os termos proíbem usar em serviço que menores de 18 provavelmente acessem.
Oracle: a cota grátis caiu pela metade em 15/06/2026 e máquina parada pode ser tomada de volta.
Menores: Anthropic e OpenAI aceitam com proteções e aviso de IA. Os termos da Maritaca dizem que o serviço é para maiores de 18 e não falam de jogador menor usando um jogo que usa a API: **perguntar a eles antes de contratar**.
Licença: Gemma 4 e S5 Nano são Apache 2.0, podem ser usados num jogo que vende VIP. O S5 Nano existe nos dois jeitos (serviço e para baixar): dá para começar pago e levar o mesmo modelo para o PC.
ECA Digital (Lei 15.211/2025): vale para serviço que criança possa acessar. As perguntas e respostas da ANPD (30/07/2026) não falam de NPC com IA.

## Fontes
docs.maritaca.ai/pt/precos · maritaca.ai/en/terms · huggingface.co/maritaca-ai/S5-nano · platform.claude.com/docs/en/about-claude/pricing · benchlm.ai/openai/api-pricing · ai.google.dev/gemini-api/terms · support.claude.com (artigo 9307344) · developers.openai.com (under-18-api-guidance) · docs.oracle.com (FreeTier/resourceref) · infoq.com/news/2026/07/oracle-cloud-free-tier-limits · brandmediaworks.com/insights/runpod-pricing · llamaperf.com/gpu/rtx-3060-12gb · gov.br/mme (informativo tarifário 2026) · gov.br/anpd (perguntas e respostas do ECA Digital) · pcgamer.com (Darth Vader com IA no Fortnite, 05/2025)
