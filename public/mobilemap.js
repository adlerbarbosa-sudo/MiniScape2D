/* MiniScape 2D — minimapa no celular. No computador ele fica no cabeçalho do painel, que o modo celular esconde (gaveta); aqui o mesmo canvas vai para o canto
   direito do jogo, com a marca da missão ativa e o próximo mapa do caminho (questnav.js). Tocar no mapa amplia e reduz. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    function build() {
        if (!(window.Mobile && Mobile.on())) return;
        const cv = $('minimapCanvas'), gc = $('game-container'); if (!cv || !gc) return;
        const box = document.createElement('button'); box.type = 'button'; box.id = 'm-map'; box.setAttribute('aria-label', 'Minimapa: toque para ampliar');
        const cap = document.createElement('span'); cap.id = 'm-map-to'; box.appendChild(cv); box.appendChild(cap); gc.appendChild(box);
        box.addEventListener('click', () => { const big = box.classList.toggle('big'); cv.width = big ? 220 : 110; cv.height = big ? 160 : 80; });
        setInterval(() => {
            let t = ''; try { const r = window.QuestNav && QuestNav.info(); if (r && !r.here && QuestNav.guiding()) t = ''; else if (r && !r.here) { const m = gameMaps[r.next]; t = 'Siga para ' + ((m && m.name) || r.next); } else if (r) t = 'Alvo neste mapa'; } catch (e) { }
            if (cap.textContent !== t) cap.textContent = t;
        }, 700);
    }
    window.addEventListener('load', build);
})();
