/* Dragonmoor — letra colorida em cima de pergaminho (dica dos itens, Guia). As cores do jogo (raridade, conjunto, efeito dracônico, Mímico, requisito) nasceram para fundo escuro e somem no papel claro.
   Aqui cada uma fica viva e ganha uma sombra escura de 1 px na própria letra, sem caixa atrás e sem borrão (o desfoque estraga a fonte de pixel). A cor continua a mesma: só muda a luz dela.
   Quem escreve na dica usa a cor normal do jogo em style="color:..."; Legivel.paint(elemento) cuida do resto. Cor que já é escura (tinta) fica como está. */
(function (root) {
    'use strict';
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const hsl = (c) => { const [r, g, b] = c.map((v) => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; return [d ? 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
    const rgb = (h, s, l) => [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); });
    /* ls e ws = respiro entre letras e palavras, para o contorno de uma não encostar na outra. leve: a letra escurece até dar para ler e a sombra só dá o relevo, embaixo e à direita. forte: a letra fica clara e a sombra dá a volta nela, como nos nomes dos ícones do Windows */
    const INK = 0.075, GREY = 0.25, STYLES = {
        leve: { min: 0, max: 0.08, sh: '1px 1px 0 rgba(36,20,10,.32)' },
        forte: { min: 0.34, max: 0.5, edge: 0.022, ls: '.3px', ws: '1.5px' }
    };
    let mode = 'forte';
    /* mesma cor com a luz dentro da faixa do estilo; quase cinza não ganha cor que não tinha e fica sempre no estilo leve (cinza claro com contorno só suja) */
    const light = (h, s, y) => { let a = 0, b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (lum(rgb(h, s, m)) > y) b = m; else a = m; } return rgb(h, s, a); };
    function tone(c, st) { const y = lum(c), to = y > st.max ? st.max : y < st.min ? st.min : 0; if (!to) return c; const [h, s0] = hsl(c), s = s0 < GREY ? s0 : Math.max(s0, 0.9); return light(h, s, to); }
    /* contorno na mesma cor, bem escura: some como tinta em vez de virar uma moldura preta */
    const edge = (c, y) => { const [h, s] = hsl(c), k = 'rgb(' + light(h, Math.min(s, 0.85), y).join(',') + ')'; return ['0 -1px', '-1px 0', '1px 0', '0 1px', '1px 1px'].map((o) => o + ' 0 ' + k).join(','); };
    function paint(el) {
        if (!el) return;
        el.querySelectorAll('[style*="color"]').forEach((e) => { if (e._lg || !e.style.color) return; const m = /^rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(e).color); if (!m) return; e._lg = 1; const c = [+m[1], +m[2], +m[3]]; if (lum(c) <= INK) return; const st = STYLES[hsl(c)[1] < GREY ? 'leve' : mode]; e.style.color = 'rgb(' + tone(c, st).join(',') + ')'; e.style.textShadow = st.sh || edge(c, st.edge); if (st.ls) { e.style.letterSpacing = st.ls; e.style.wordSpacing = st.ws; } });
    }
    root.Legivel = { paint, tone, lum, STYLES, INK, get mode() { return mode; }, set mode(m) { if (STYLES[m]) mode = m; } };
})(typeof window !== 'undefined' ? window : module.exports);
