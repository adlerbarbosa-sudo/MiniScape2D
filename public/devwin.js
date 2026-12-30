/* MiniScape 2D — janelas soltas do painel Dev (só admin, no computador).
   Cada parte do Dev, e a grade de mapas em separado, sai do painel numa janela que arrasta e muda de tamanho por cima do jogo. Fechar devolve a parte ao mesmo lugar.
   A parte é o mesmo elemento de antes: ele só muda de pai, então o que foi digitado ou escolhido continua lá e nada do código do Dev precisa saber da janela.
   As janelas ficam fora do painel, por isso seguem abertas com o menu recolhido (hudfull.js). Posição, tamanho e letra ficam guardados neste aparelho (ms_devwin). O CSS fica em ui.css. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), KEY = 'ms_devwin', GRID = 'map-grid-ui';
    const admin = () => { try { return userRole === 'admin' && UIWin.desk(); } catch (e) { return false; } };
    const SIZE = { [GRID]: [820, 600], 'dev-map': [380, 640], 'dev-map-manager': [560, 700], 'dev-inv': [500, 640], 'dev-vila': [620, 760], 'dev-mv': [620, 760], 'dev-rei': [600, 700] }, MIN = [280, 180];   // em medidas da interface (x UIWin.z())
    const out = {}, kept = new Set(); let mem = {}, layer = null, top = 1, bar = null;   // out: partes soltas; kept: devolvidas que ainda não foram reabertas no painel
    try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { } };
    const idOf = (b) => ((/openDevSub\('([\w-]+)'/.exec(b.getAttribute('onclick') || '') || [])[1]) || { 'btn-dev-sq': 'dev-sq', 'btn-dev-gifts': 'dev-gifts', 'btn-dev-pets': 'dev-pets', 'btn-dev-inv': 'dev-inv', 'btn-dev-casas': 'dev-casas', 'btn-dev-vila': 'dev-vila', 'btn-dev-mv': 'dev-mv', 'btn-dev-rei': 'dev-rei' }[b.id] || '';
    const tabOf = (id) => [...document.querySelectorAll('#tab-dev .dev-sub-btn')].find((b) => idOf(b) === id);
    const nameOf = (id) => (id === GRID ? 'Grade de mapas' : (tabOf(id) || {}).textContent || 'Dev');
    const active = () => idOf(document.querySelector('#tab-dev .dev-sub-btn.active') || document.createElement('i'));
    const mk = (cls, html, tag) => { const d = document.createElement(tag || 'div'); d.className = cls; d.innerHTML = html || ''; return d; };

    /* ---------- soltar e devolver ---------- */
    function move(el, put) {   // trocar de pai zera a rolagem das listas: guarda e repõe
        const S = [el, ...el.querySelectorAll('*')].filter((e) => e.scrollTop || e.scrollLeft).map((e) => [e, e.scrollLeft, e.scrollTop]); put(); for (const [e, l, t] of S) { e.scrollLeft = l; e.scrollTop = t; }
    }
    function float(id) {
        const el = $(id); if (!admin() || !el) return null; if (out[id]) return front(id);
        if (!layer) { layer = mk(''); layer.id = 'dev-wins'; document.body.appendChild(layer); }
        const nm = nameOf(id), w = mk('dev-win', '<header class="dw-head"><b></b><button type="button" data-dw="less" title="Letras menores">A−</button><button type="button" data-dw="more" title="Letras maiores">A+</button><button type="button" data-dw="x" title="Fechar e devolver ao menu Dev" aria-label="Fechar">×</button></header><div class="dw-body"></div>' + ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => '<i data-rs="' + d + '"></i>').join(''), 'section');
        w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', nm); w.dataset.notr = '1'; w.dataset.part = id; w.querySelector('b').textContent = nm;
        const ph = mk('dw-ph', '<p>Esta parte está solta numa janela.</p><button type="button" class="dev-save-btn" data-ph="front">Mostrar a janela</button><button type="button" class="dev-save-btn" data-ph="back">Devolver para cá</button>');
        if (el.classList.contains('dev-sub-content')) { ph.classList.add('dev-sub-content'); ph.classList.toggle('active', el.classList.contains('active')); }
        ph.addEventListener('click', (e) => { const b = e.target.closest('[data-ph]'); if (b) b.dataset.ph === 'back' ? dock(id) : front(id); });
        const n = Object.keys(out).length, Z = UIWin.z(), s = SIZE[id] || [440, 640], m = mem[id];
        const w0 = Math.min(s[0] * Z, innerWidth * 0.62), beside = Math.max(0, ...Object.values(out).map((o) => o.w.getBoundingClientRect().right)) + 8, free = n && beside + w0 <= $('game-container').getBoundingClientRect().right;   // primeira vez: ao lado das que já estão abertas, se couber sem tapar o painel
        const g = m && m.w ? m : (mem[id] = { x: free ? beside : 24 * Z + n * 34, y: 84 * Z + (free ? 0 : n * 34), w: w0, h: Math.min(s[1] * Z, innerHeight * 0.8), f: 1 });
        out[id] = { w, ph, el, g }; layer.appendChild(w); move(el, () => { el.replaceWith(ph); w.children[1].appendChild(el); }); wire(id); place(id); front(id); sync(); if (id === GRID) fit(true); return w;
    }
    function dock(id) {
        const o = out[id]; if (!o) return; delete out[id]; o.el.classList.toggle('active', o.ph.classList.contains('active')); move(o.el, () => o.ph.replaceWith(o.el)); o.w.remove(); if (id !== GRID) kept.add(id); sync(); if (id === GRID) fit(true);
    }
    function front(id) { const o = out[id]; if (!o) return null; if (+o.w.style.zIndex !== top) o.w.style.zIndex = ++top; return o.w; }

    /* ---------- posição e tamanho: guarda o pedido em g e mostra o que cabe na tela, então a janela nunca some para fora ---------- */
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    function place(id) {
        const { w, g } = out[id], Z = UIWin.z(), W = innerWidth, H = innerHeight, ww = Math.round(cl(g.w, Math.min(MIN[0] * Z, W), W)), hh = Math.round(cl(g.h, Math.min(MIN[1] * Z, H), H));
        Object.assign(w.style, { width: ww + 'px', height: hh + 'px', left: Math.round(cl(g.x, 0, W - ww)) + 'px', top: Math.round(cl(g.y, 0, H - hh)) + 'px' }); w.style.setProperty('--dwf', g.f || 1);
    }
    function wire(id) {
        const { w, g } = out[id]; let d = null;
        w.addEventListener('pointerdown', (e) => {
            front(id); const h = e.target.closest('.dw-head,[data-rs]'); if (e.button !== 0 || !h || e.target.closest('button')) return; e.preventDefault(); if (document.activeElement && w.contains(document.activeElement)) document.activeElement.blur();
            const r = w.getBoundingClientRect(); d = { k: h.dataset.rs || '', x: e.clientX, y: e.clientY, r }; h.setPointerCapture(e.pointerId); w.classList.add('dw-move');
        });
        w.addEventListener('pointermove', (e) => {
            if (!d) return; const Z = UIWin.z(), dx = cl(e.clientX, 0, innerWidth) - d.x, dy = cl(e.clientY, 0, innerHeight) - d.y, r = d.r, k = d.k;
            if (!k) { g.x = cl(r.left + dx, 0, innerWidth - r.width); g.y = cl(r.top + dy, 0, innerHeight - r.height); g.w = r.width; g.h = r.height; }
            else {
                g.x = r.left; g.y = r.top; g.w = r.width; g.h = r.height; const mw = Math.min(MIN[0] * Z, innerWidth), mh = Math.min(MIN[1] * Z, innerHeight);
                if (/e/.test(k)) g.w = cl(r.width + dx, mw, innerWidth - r.left); if (/s/.test(k)) g.h = cl(r.height + dy, mh, innerHeight - r.top);
                if (/w/.test(k)) { g.x = cl(r.left + dx, 0, r.right - mw); g.w = r.right - g.x; } if (/n/.test(k)) { g.y = cl(r.top + dy, 0, r.bottom - mh); g.h = r.bottom - g.y; }
            }
            place(id);
        });
        const end = () => { if (!d) return; d = null; w.classList.remove('dw-move'); save(); }; w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end); w.addEventListener('lostpointercapture', end);
        w.addEventListener('click', (e) => {
            const b = e.target.closest('button,input[type=checkbox]'), a = b && b.dataset.dw; if (b && e.detail) b.blur();   // o clique não deixa o botão com o teclado: o próximo Espaço é do jogo, não dele
            if (a === 'x') dock(id); else if (a) { g.f = cl(Math.round(((g.f || 1) + (a === 'more' ? 0.1 : -0.1)) * 10) / 10, 0.6, 2); place(id); save(); if (id === GRID) fit(); }
        });
    }
    /* tecla dentro de uma janela é da janela: registrado antes de todos os atalhos do jogo. Só o apertar: soltar passa, para nenhuma direção ficar presa */
    window.addEventListener('keydown', (e) => {
        const t = e.target; if (!t || !t.closest || !t.closest('.dev-win')) return; const g = $('gdlg'); if (UIWin.isOpen() || (g && g.style.display === 'flex')) return;
        e.stopImmediatePropagation(); if (e.key === 'Escape') t.blur();
    }, true);
    window.addEventListener('resize', () => { for (const id in out) place(id); });

    /* ---------- grade de mapas: quadradinhos com letra que se lê; na janela eles crescem com a largura dela ---------- */
    let mid = null, last = '', seen = null;
    const soft = (s) => s.replace(/\S{11,}/g, (p) => p.replace(/([aeiouáéíóúâêôãõ])(?=[bcdfgjklmnpqrstvxzç][aeiouáéíóúâêôãõ])/gi, '$1\u00AD'));   // palavra comprida pode quebrar entre sílabas
    function tile(div, name) { const s = document.createElement('span'); s.textContent = soft(name); div.appendChild(s); }
    const cv = document.createElement('canvas').getContext('2d'), wide = {};
    function wordW(s, font) { const k = font + s.textContent; if (!wide[k]) { cv.font = '700 100px ' + font; const w = Math.max(...s.textContent.replace(/\u00AD/g, '').split(/\s+/).map((p) => cv.measureText(p.slice(0, 11)).width)) / 100; if (!document.fonts || document.fonts.status !== 'loaded') return w; wide[k] = w; } return wide[k]; }   // largura da maior palavra, em letras de 1px
    function fit(center) {
        const G = $(GRID); if (!G || !G.clientWidth) return; const cols = +G.dataset.cols || 1, o = out[GRID], cur = G.querySelector('.active-tile'), f = o ? o.g.f || 1 : 1;
        const T = Math.floor(Math.max(o ? 92 : 100, o ? G.clientWidth * f / 6.5 : 0, G.clientWidth / cols - 4)); G.style.setProperty('--mt', T + 'px');
        const S = [...G.querySelectorAll('.map-tile span')], font = S.length ? getComputedStyle(S[0]).fontFamily : ''; S.forEach((s) => { s.style.fontSize = Math.max(11, Math.min(T * 0.17, (T - 13) / wordW(s, font))).toFixed(1) + 'px'; });
        if (mid && !center) { G.scrollLeft = mid.x * G.scrollWidth - G.clientWidth / 2; G.scrollTop = mid.y * G.scrollHeight - G.clientHeight / 2; }
        if (!cur) return; const a = cur.offsetLeft - G.offsetLeft, b = cur.offsetTop - G.offsetTop, off = a < G.scrollLeft || b < G.scrollTop || a + T > G.scrollLeft + G.clientWidth || b + T > G.scrollTop + G.clientHeight;
        if (center || !mid || (last !== currentMap && off)) { G.scrollLeft = a + T / 2 - G.clientWidth / 2; G.scrollTop = b + T / 2 - G.clientHeight / 2; } last = currentMap; note();
    }
    function note() { const G = $(GRID); if (G.clientWidth) mid = { x: (G.scrollLeft + G.clientWidth / 2) / G.scrollWidth, y: (G.scrollTop + G.clientHeight / 2) / G.scrollHeight }; }

    /* ---------- dentro do painel ---------- */
    function sync() {   // botão de soltar, aviso no lugar da parte solta e marca na aba dela
        const id = active(); if (bar) { bar.style.display = id && !out[id] ? '' : 'none'; bar.firstChild.textContent = nameOf(id); }
        document.querySelectorAll('#tab-dev .dev-sub-btn').forEach((b) => b.classList.toggle('dw-out', !!out[idOf(b)])); const gb = $('dw-gridbar'); if (gb) gb.style.display = out[GRID] ? 'none' : '';
        for (const k in out) if (k !== GRID) out[k].ph.classList.toggle('active', k === id);
    }
    function show(id, btn) {   // só troca de aba, sem recarregar a parte (não apaga o que foi digitado nela)
        document.querySelectorAll('.dev-sub-content,.dev-sub-btn').forEach((e) => e.classList.remove('active')); $(id).classList.add('active'); if (btn) btn.classList.add('active'); kept.delete(id); front(id); sync();
    }
    function build() {
        const tab = $('tab-dev'), tabs = tab.querySelector('.dev-sub-tabs'), G = $(GRID), base = window.openDevSub;
        window.openDevSub = function (id, btn) {
            const e = window.event, inWin = !!(e && e.target && e.target.closest && e.target.closest('.dev-win'));   // um botão de uma janela solta que abre outra parte: ela também sai em janela (o menu pode estar recolhido)
            if (out[id] || kept.has(id)) show(id, btn); else { base.apply(this, arguments); sync(); } if (inWin) float(id);
        };
        tab.addEventListener('click', (e) => { const b = e.target.closest('.dev-sub-btn'), id = b && idOf(b); if (id && (out[id] || kept.has(id))) { e.stopPropagation(); show(id, b); } }, true);
        const B = '<button type="button">Soltar em janela</button>'; bar = mk('dw-bar', '<span></span>' + B); bar.lastChild.addEventListener('click', () => float(active())); tabs.after(bar);
        const gb = mk('dw-bar', '<span>Grade de mapas</span>' + B); gb.id = 'dw-gridbar'; gb.lastChild.addEventListener('click', () => float(GRID)); G.before(gb);
        G.addEventListener('scroll', note, { passive: true }); if (window.ResizeObserver) { seen = new ResizeObserver(() => fit()); seen.observe(G); } sync();
    }
    window.DevWin = { float, dock, front, tile, fit, out: () => Object.keys(out) };
    window.addEventListener('load', build);
})();
