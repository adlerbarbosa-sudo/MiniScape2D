/* MiniScape 2D — modo tela cheia da HUD: o medalhão (ou a tecla U) gira, o painel lateral sai pela direita e o mapa ocupa a janela toda.
   Fica só o essencial: vida, mana, habilidades e itens embaixo; minimapa e atalhos pequenos no alto. A escolha é guardada neste aparelho (ms_hudfull).
   html.hf = modo ligado. body.hf-peek = painel aberto por cima do mapa sem sair do modo (atalho Mochila, teclas I/C/H, loja e banco). O CSS fica em ui.css.
   No celular o painel já é gaveta: o modo só esconde o que não é essencial. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), KEY = 'ms_hudfull', DUR = 420, EASE = 'cubic-bezier(.45,.05,.2,1)', PANEL = 372, PAD = 12, GAP = 15;
    const root = document.documentElement, touch = () => !UIWin.desk(), wide = () => touch() || window.innerWidth > 850;
    const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const inGame = () => $('game-wrapper').style.display !== 'none' && typeof currentUser !== 'undefined' && !!currentUser;
    let want = false, on = false, peek = false, auto = '', btn = null, map = null, note = null, home = null, turn = 0, settle = null;
    try { want = localStorage.getItem(KEY) === '1'; } catch (e) { }

    /* ---------- medalhão em pixel art: o aro dá uma volta inteira; o miolo gira meia volta e a seta passa a apontar para o outro lado ---------- */
    const N = 30, C = (N - 1) / 2;
    function plot(cv, fn) { const g = cv.getContext('2d'); g.clearRect(0, 0, N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = fn(x - C, y - C); if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); } } }
    function rim(dx, dy) {
        const r = Math.hypot(dx, dy), ax = Math.abs(dx), ay = Math.abs(dy), lit = -(dx + dy) / (r || 1);
        if (r > 13.2) return Math.min(ax, ay) < 2 && r < 15 ? (Math.min(ax, ay) < 1 ? '#f6d98a' : '#1b1109') : r < 14.2 ? '#1b1109' : '';   // quatro pontas, como numa rosa dos ventos
        if (r > 9.6) { const a = Math.atan2(dy, dx) / (Math.PI / 4), k = Math.abs(a - Math.round(a)); if (k < 0.13 && r > 10.4 && r < 12.6) return '#7a4a14'; return r > 12.2 ? (lit > 0 ? '#e8c469' : '#8a5f1c') : lit > 0.7 ? '#fff0b8' : lit > -0.5 ? '#d9a93f' : '#a87722'; }
        return r > 8.7 ? '#1b1109' : '';
    }
    function core(full) {
        const G = full ? ['#c9ffe0', '#4fd08a', '#23905a', '#0f5636'] : ['#ffd0c4', '#ee5a48', '#b02a22', '#6a1412'];
        return (dx, dy) => {
            const r = Math.hypot(dx, dy); if (r > 8.7) return ''; const gx = dx + 2, d = Math.abs(gx) + Math.abs(dy);
            if (d < 5.2) return d > 4.2 ? '#1b1109' : gx < 0 ? (dy < 0 ? G[0] : G[1]) : (dy < 0 ? G[1] : G[2]);
            const tx = dx - 3.5; if (tx >= 0 && tx < 4 && Math.abs(dy) <= 4 - tx) return dy < 0 ? '#fff0b8' : '#e8c469';
            return r > 7.6 ? '#2a1a0e' : dy < 0 ? '#54361c' : '#432a15';
        };
    }
    function build() {
        btn = document.createElement('button'); btn.type = 'button'; btn.id = 'hf-btn'; btn.innerHTML = '<canvas class="hf-rim" width="30" height="30"></canvas><canvas class="hf-core" width="30" height="30"></canvas>';
        plot(btn.firstChild, rim); btn.addEventListener('click', () => { btn.blur(); set(!on); });
        if (touch()) { btn.className = 'm-ib'; const m = $('m-menu'); m.parentNode.insertBefore(btn, m); return; }
        $('game-wrapper').appendChild(btn);
        const gc = $('game-container'); map = document.createElement('div'); map.id = 'hf-map'; note = document.createElement('div'); note.id = 'hf-note'; gc.append(map, note); home = { map: $('minimapCanvas').parentNode, note: $('tab-buttons-container') };
        const bag = document.createElement('button'); bag.type = 'button'; bag.id = 'hf-bag'; bag.title = 'Mochila (I)'; bag.setAttribute('aria-label', 'Mochila'); bag.innerHTML = UIWin.icon('bag') + '<span>Mochila</span><u>I</u>';
        bag.addEventListener('click', () => { bag.blur(); tab('inv'); }); $('menu-bar').insertBefore(bag, $('menu-bar').firstChild);
    }
    function face() {
        plot(btn.lastChild, core(on)); btn.setAttribute('aria-pressed', String(on)); const t = on ? 'Abrir o menu' : 'Tela cheia'; btn.title = t + (touch() ? '' : ' (U)'); btn.setAttribute('aria-label', t);
        btn.firstChild.style.transform = 'rotate(' + turn * 360 + 'deg)'; btn.lastChild.style.transform = 'rotate(' + turn * 540 + 'deg)';
    }

    /* ---------- troca de modo ----------
       O canvas é redimensionado uma vez só. Com o mapa já no tamanho da janela, o deslize é uma translação: o mundo fica parado sob o olhar enquanto o painel passa por cima. */
    const normal = () => { const b = root.classList.contains('px-ui') ? 0 : 6; return { w: window.innerWidth - 2 * PAD - GAP - PANEL * UIWin.z() - b, h: window.innerHeight - 2 * PAD - b }; };
    function shift() {   // quanto o mundo anda na tela (px) entre o modo normal e o de tela cheia; perto da borda do mapa a câmera anda menos
        const lw = canvas._lw, z = canvas._z || 1, full = getCameraOffset().x; canvas._lw = Math.round(normal().w / z); const small = getCameraOffset().x; canvas._lw = lw; return (small - full) * z + PAD;
    }
    function layout(v) {   // tudo o que muda de lugar, sem animação
        root.classList.toggle('hf', v); if (touch()) return;
        const mm = $('minimapCanvas'), at = $('action-text'); if (v) { map.appendChild(mm); note.appendChild(at); } else { home.map.insertBefore(mm, home.map.firstChild); home.note.parentNode.insertBefore(at, home.note); }
        if (inGame()) { resizeCanvas(); try { draw(); } catch (e) { } }   // redesenha já: trocar o tamanho limpa o canvas
    }
    function slide(el, x, back) { return el.animate([{ transform: 'translateX(' + x + 'px)' }, { transform: 'none' }], { duration: DUR, easing: EASE, direction: back ? 'reverse' : 'normal', fill: 'both' }); }
    function set(v, quick) {
        if (settle) settle(); v = !!v && wide(); if (v === on) return; on = v; turn++; if (quick) root.classList.add('hf-cut'); face();
        const anim = !quick && !still() && !touch() && inGame();
        if (!quick) { want = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } try { Sfx.play('dial'); } catch (e) { } }
        if (!anim) { peekOff(); root.classList.add('hf-cut'); layout(v); void $('ui-panel').offsetWidth; root.classList.remove('hf-cut'); return; }
        const dock = $('hud-dock'), n = normal(), dx = PAD + n.w / 2 - window.innerWidth / 2;
        if (v) layout(true); else { home.map.insertBefore($('minimapCanvas'), home.map.firstChild); document.body.classList.add('hf-peek'); }
        const A = [slide(canvas, shift(), !v), slide(dock, dx / UIWin.z(), !v)], t = setTimeout(() => settle && settle(), DUR);
        settle = () => { settle = null; clearTimeout(t); if (!v) { root.classList.add('hf-cut'); peek = false; auto = ''; document.body.classList.remove('hf-peek'); layout(false); void $('ui-panel').offsetWidth; root.classList.remove('hf-cut'); } A.forEach((a) => a.cancel()); };
    }

    /* ---------- painel por cima do mapa ---------- */
    let baseTab = null;
    const active = () => { const t = document.querySelector('.tab-content.active-tab'); return t ? t.id.slice(4) : ''; };
    function peekOn(why) { if (!on || touch()) return; if (!peek) auto = why || ''; peek = true; document.body.classList.add('hf-peek'); $('hf-bag').classList.add('on'); }
    function peekOff() {
        if (!peek) return; peek = false; auto = ''; document.body.classList.remove('hf-peek'); $('hf-bag').classList.remove('on');
        if (isNPCOpen || (window.Bank && Bank.isOpen())) { closeMenus(); baseTab('inv'); }   // sem o painel, loja e banco não servem
    }
    function tab(t) { if (peek && active() === t) return peekOff(); auto = ''; openTab(t); peekOn(); }
    function wire() {
        baseTab = window.openTab;
        window.openTab = function (t) { const r = baseTab.apply(this, arguments); if (on && inGame()) { if (t === 'inv') { if (auto === 'npc') peekOff(); } else peekOn(t === 'npc' ? 'npc' : ''); } return r; };
        $('tab-buttons-container').addEventListener('click', () => { auto = ''; }, true);   // o jogador escolheu a aba: não fecha mais sozinho
        let bank = false; new MutationObserver(() => { const b = document.body.classList.contains('bank-open'); if (b === bank) return; bank = b; if (b) peekOn('bank'); else if (auto === 'bank') peekOff(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
        canvas.addEventListener('mousedown', () => { if (peek && !isDevBuildMode && active() !== 'dev') peekOff(); });
    }
    function keys(e) {
        if (!inGame() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || UIWin.isOpen() || document.body.classList.contains('sk-open') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
        const k = e.key.toLowerCase(), t = { i: 'inv', c: 'craft', h: 'guide' }[k];
        if (k === 'u') set(!on); else if (on && !touch() && t) { e.stopImmediatePropagation(); tab(t); } else if (k === 'escape' && peek) peekOff();
    }
    function chat() {   // o chat parado some; mensagem nova aparece por alguns segundos
        const c = $('chat-container'); let t = 0;
        new MutationObserver(() => { if (!c.querySelector('.fresh')) return; c.classList.add('hf-new'); clearTimeout(t); t = setTimeout(() => c.classList.remove('hf-new'), 9000); }).observe($('chat-box'), { childList: true });
    }

    window.HudFull = { on: () => on, set, normal, peek: () => peek };
    function start() {
        if (touch() && !$('m-menu')) return setTimeout(start, 60);   // a fileira do topo do celular é montada por mobile.js
        build(); face(); chat(); if (!touch()) wire(); document.addEventListener('keydown', keys, true);
        if (want) set(true, true); window.addEventListener('resize', () => { if (on !== (want && wide())) set(want, true); });   // janela estreita: volta ao modo em coluna
    }
    window.addEventListener('load', start);
})();
