/* MiniScape 2D — textos de ajuda no celular.
   Os textos do jogo falam de teclas e mouse (Espaço, Ctrl, botão direito, clique). TT(texto) devolve a versão de toque quando o modo celular está ligado
   (mobile.js) e o texto original no computador. As regras vão da mais específica para a mais geral. */
(function () {
    'use strict';
    const RULES = [
        // frases inteiras do guia e do diário
        [/<b>WASD<\/b> ou setas para andar; no celular, toque no chão\./g, 'Arraste o dedo na <b>metade esquerda</b> da tela para andar.'],
        [/Use <b>WASD<\/b> ou as setas, ou clique no chão\./g, 'Arraste o dedo no lado esquerdo da tela, ou toque no chão.'],
        [/Clique\/toque num ponto/g, 'Toque num ponto'],
        [/<b>K<\/b> abre a árvore/g, 'O botão da <b>estrela</b> abre a árvore'],
        [/ Ativas vão para a barra \(<b>Q E F G<\/b>\)\./g, ' As ativas vão para a barra de habilidades.'],
        [/<b>Botão direito<\/b> \(ou segurar no celular\) abre o menu com todas as ações do que está sob o cursor\./g, '<b>Segure o dedo</b> no lado direito da tela, sobre um alvo, para abrir o menu com todas as ações.'],
        [/<li>Passe o mouse sobre árvores[^<]*<\/li>/g, ''],
        [/Botão direito num slot da barra o limpa\./g, ''],
        [/clique duplo \(ou toque duplo\) usa direto; Esc cancela/g, 'toque duplo usa direto'],
        [/<b>Ctrl<\/b> ou o botão Atacar bate/g, 'O botão <b>Atacar</b> (espada) bate'], [/Para trocar, clique em outro/g, 'Para trocar, toque em outro'],
        [/Passe o mouse na arma/g, 'Toque na arma na mochila'],
        [/<b>Enter<\/b> abre o chat; digite e aperte Enter para enviar — o campo continua aberto para você seguir escrevendo\. <b>Esc<\/b> ou Enter com o campo vazio fecha\./g, 'O botão do <b>balão</b>, no topo, abre o chat; digite e envie pelo teclado do celular.'],
        [/<li>Atalhos: <b>H<\/b>[^]*?<\/li>/g, ''],
        [/Tecla <b>N<\/b> \(ou o botão Mímicos\)/g, 'Botão <b>Mímicos</b>'],
        [/clique na magia para prepará-la; depois use <b>Ctrl<\/b>/g, 'toque na magia para prepará-la; depois use o botão <b>Atacar</b>'],
        [/Digite e aperte Enter \(Esc fecha\)/g, 'Digite sua mensagem'],
        [/Pressione K\./g, 'Toque na estrela, no topo.'], [/\(ou abra a árvore com K\)/g, '(ou abra a árvore pela estrela, no topo)'],
        [/\(clique para oferecer, Shift para todos\)/g, '(toque para oferecer)'],
        [/ · <b>R<\/b> gira · <b>Esc<\/b> cancela/g, ''], [/Clique e mova o mouse/g, 'Toque e escolha o lugar'],
        [/Espaço\/AÇÃO/g, 'AÇÃO'], [/<b>Espaço<\/b> \(ou AÇÃO\)/g, '<b>AÇÃO</b>'], [/mantenha o cursor/g, 'mantenha a barra'],
        [/Botão direito n([ao]) (árvore|rocha)/g, 'Toque n$1 $2'], [/Botão direito numa/g, 'Toque numa'], [/\(Espaço ou botão direito → Falar\)/g, '(toque neles ou use AÇÃO)'], [/\((?:<b>)?botão direito(?:<\/b>)? → Falar\)/g, '(toque nele)'], [/\(botão direito\)/g, '(toque neles)'],
        // arrastar itens no toque: deslizar rola a lista, segurar pega o item (inv2.js)
        [/Arraste itens da mochila até aqui/g, 'Segure o dedo num item da mochila e arraste até aqui'], [/arraste um item da mochila para cá/g, 'segure o dedo num item da mochila e arraste para cá'],
        [/<b>Mochila:<\/b> arraste um item para/g, '<b>Mochila:</b> deslize o dedo para rolar; segure o dedo num item e arraste para'],
        [/um clique só/g, 'um toque só'], [/um clique usa/g, 'um toque usa'], [/clique duas vezes/g, 'toque duas vezes'], [/(com )?clique duplo/g, '$1toque duplo'], [/ · clique direito remove/g, ''],
        [/ na barra rápida \(tecla (\d)\)/g, ' na barra rápida (espaço $1)'],
        // teclas soltas
        [/\s*\((?:tecla )?(?:Esc|[A-Z])\)/g, ''], [/tecla X, botão/g, 'botão'], [/Tecla X \(ou botão na barra\)/g, 'O botão na barra'], [/\(tecla V ou painel do pet\)/g, '(painel do pet)'], [/: tecla [A-Z]\)/g, ')'], [/\(tecla (?:<b>)?[A-Z](?:<\/b>)?\)/g, '(botão na barra)'],
        [/perto dela, ou <b>Espaço<\/b>/g, 'ou <b>AÇÃO</b> perto dela'], [/<b>Espaço<\/b>/g, '<b>AÇÃO</b>'], [/([Aa]perte) Espaço/g, '$1 AÇÃO'], [/<b>Ctrl<\/b>/g, '<b>Atacar</b>'],
        [/\bclique\b/g, 'toque'], [/\bClique\b/g, 'Toque']
    ];
    const HAS = /[Aa]rraste (?:um item|itens)|WASD|Espaço|Ctrl|Shift|Esc\b|Enter\b|[Tt]ecla|[Cc]lique|mouse|cursor|[Bb]otão direito|Pressione|com K\)|<b>[A-Z]<\/b>|\([A-Z]\)/;
    window.TT = function (s) {
        if (typeof s !== 'string' || !(window.Mobile && Mobile.on()) || !HAS.test(s)) return s;
        for (const r of RULES) s = s.replace(r[0], r[1]); return s;
    };
    // textos fixos do index.html
    window.addEventListener('load', () => {
        if (!(window.Mobile && Mobile.on())) return;
        const ci = document.getElementById('chat-input'); if (ci) ci.placeholder = TT(ci.placeholder);
        document.querySelectorAll('.tab-note').forEach((e) => { const t = TT(e.innerHTML); if (t !== e.innerHTML) e.innerHTML = t; });
    });
})();
