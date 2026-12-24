/* MiniScape 2D — janelas e HUD que se adaptam à tela.
   1) Escala da interface: --ui no <html> cresce com a janela do navegador (e com a escolha em Menu > Interface). O CSS aplica com `zoom` nas peças da HUD e nas janelas (ui.css).
      Quem posiciona uma peça ampliada por JS em pixels da tela divide por UIWin.z().
   2) Moldura única das janelas (UIWin.frame): cabeçalho fixo com título e ×, abas na lateral e só o conteúdo rola; o tamanho não muda ao trocar de aba.
   3) Fechar clicando fora (e o mesmo clique já anda para lá), no × ou com Esc. Trocas, convites e formulários com texto digitado não fecham por engano.
   4) No computador: barra de menus com ícones no alto e base da HUD (vida, mana, habilidades e itens) no centro embaixo. No celular a HUD continua a de mobile.js. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const touch = () => !!(window.Mobile && Mobile.on && Mobile.on());
    const inGame = () => { const w = $('game-wrapper'); return !!w && w.style.display !== 'none' && typeof player !== 'undefined' && !!player && typeof currentUser !== 'undefined' && !!currentUser; };
    const icon = (n) => '<svg class="ic"><use href="#i-' + n + '"/></svg>';

    /* ============ escala ============ */
    const SIZES = { p: 0.85, a: 1, g: 1.15, x: 1.3 }; let size = 'a', Z = 1;
    try { const v = localStorage.getItem('ms_uisize'); if (SIZES[v]) size = v; } catch (e) { }
    function calc() {
        const w = window.innerWidth, h = window.innerHeight; if (touch() || w <= 850) return 1;
        const fit = Math.min(w / 1520, h / 780), max = Math.min(w / 1130, h / 560);   // max: acima disso as peças da HUD se encostariam
        return Math.round(Math.max(0.8, Math.min(3, max, Math.max(0.9, fit) * SIZES[size])) * 100) / 100;
    }
    function apply() { Z = calc(); document.documentElement.style.setProperty('--ui', Z); }
    function setSize(v) { if (!SIZES[v]) return; size = v; try { localStorage.setItem('ms_uisize', v); } catch (e) { } apply(); window.dispatchEvent(new Event('resize')); }
    /* câmera no computador: telas maiores ampliam o mundo em vez de só mostrar mais mapa com tudo miúdo */
    const viewZoom = (w, h) => { if (touch() || window.innerWidth <= 850) return 1; if (window.HudFull && HudFull.on()) ({ w, h } = HudFull.normal()); return Math.max(1, Math.min(w / 1560, h / 930)); };   // em tela cheia (hudfull.js) o zoom não muda: aparece mais mapa
    apply(); window.addEventListener('resize', apply, true);

    /* ============ moldura ============ */
    /* o = {id, title, icon, sub, tabs:[[id, nome, ícone, aviso]], cur, attr (data-* da aba), bodyId, bodyCls, body} */
    function frame(o) {
        const nav = o.tabs ? '<div class="w-nav" role="tablist">' + o.tabs.map((t) => '<button type="button" role="tab" aria-selected="' + (t[0] === o.cur) + '" data-' + o.attr + '="' + esc(t[0]) + '" class="' + (t[0] === o.cur ? 'on' : '') + '">' + icon(t[2] || 'star') + '<span>' + esc(t[1]) + '</span>' + (t[3] ? '<i class="w-dot">' + (t[3] === true ? '' : esc(t[3])) + '</i>' : '') + '</button>').join('') + '</div>' : '';
        return '<div class="w-frame' + (o.tabs ? '' : ' solo') + '" id="' + o.id + '"><div class="w-head">' + icon(o.icon || 'book') + '<h3>' + esc(o.title) + '</h3><button type="button" class="w-x" data-wx="1" aria-label="Fechar" title="Fechar (Esc)">×</button></div>' + nav +
            '<div class="w-main">' + (o.sub ? '<div class="w-sub">' + o.sub + '</div>' : '') + '<div class="w-body ' + (o.bodyCls || '') + '" id="' + (o.bodyId || o.id + '-body') + '">' + o.body + '</div></div></div>';
    }

    /* ============ fechar ============ */
    const overlay = () => $('custom-modal-overlay'), box = () => $('custom-modal-box');
    const isOpen = () => { const o = overlay(); return !!o && o.style.display !== 'none' && o.style.display !== ''; };
    function mustKeep(b) {   // janelas que pedem uma resposta, ou com texto já digitado, não fecham sem querer
        if (b.dataset.trade === '1' || b.querySelector('#soc-yes,#soc-gyes,#sq-form')) return true; if (b._esc || b.querySelector('.w-frame')) return false;
        return [...b.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea')].some((i) => i.value !== i.defaultValue);
    }
    function dismiss() {
        const b = box(); if (!b || !isOpen()) return false;
        if (mustKeep(b)) { b.classList.remove('w-shake'); void b.offsetWidth; b.classList.add('w-shake'); return false; }
        if (b._esc) b._esc(); else closeModal(); return true;
    }
    function opened() {   // chamado por openModal
        const b = box(), win = !!b.querySelector('.w-frame'); b.classList.toggle('win', win); b.classList.remove('w-shake'); document.body.classList.add('modal-open'); emoClose();
        if (!win && !mustKeep(b)) { const x = document.createElement('button'); x.type = 'button'; x.className = 'w-x w-xs'; x.dataset.wx = '1'; x.setAttribute('aria-label', 'Fechar'); x.textContent = '×'; b.appendChild(x); }
    }
    function through(e) {   // o clique que fechou a janela vale também no mundo: o personagem já anda para lá
        if (touch() || e.button !== 0 || (window.MapEdit && MapEdit.on())) return; const c = $('gameCanvas'); if (!c || document.elementFromPoint(e.clientX, e.clientY) !== c) return;
        const o = { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, button: 0 }; c.dispatchEvent(new MouseEvent('mousedown', o)); c.dispatchEvent(new MouseEvent('mouseup', o));
    }
    function wireClose() {
        document.addEventListener('modalclose', () => document.body.classList.remove('modal-open'));
        overlay().addEventListener('mousedown', (e) => { if (e.target === overlay() && e.button === 0) { e.preventDefault(); if (dismiss()) through(e); } });
        overlay().addEventListener('click', (e) => { if (e.target.closest('[data-wx]')) { e.stopPropagation(); dismiss(); } }, true);
        window.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return; const g = $('gdlg'); if (g && g.style.display === 'flex') return;
            if (isOpen()) { e.preventDefault(); e.stopImmediatePropagation(); dismiss(); } else if (emoOpen()) { e.stopImmediatePropagation(); emoClose(); }
        }, true);
        $('game-container').addEventListener('mousedown', (e) => { if (e.target.id !== 'gameCanvas') return; emoClose(); for (const w of [window.Pets, window.Mimic]) try { if (w && w.close) w.close(); } catch (er) { } }, true);
    }

    /* ============ barra de menus (computador) ============ */
    const MENU = [
        ['sk', 'Habilidades', 'star', 'K', () => SkillTree.toggle(), '#sk-btn'], ['hub', 'Diário', 'book', 'J', () => Hub.open('daily'), '.hub-btn'], ['eng', 'Jornada', 'gift', 'L', () => Engage.open('today'), '.eng-btn'],
        ['map', 'Mapa', 'map', 'M', () => Hub.open('map')], ['mkt', 'Mercado', 'coin', 'B', () => Hub.open('market')], ['soc', 'Social', 'users', 'O', () => Net.openSocial(), '.soc-btn'], ['emo', 'Emotes', 'smile', 'T', () => emoToggle()]
    ];
    let menu = null, pop = null;
    function buildMenu() {
        menu = document.createElement('div'); menu.id = 'menu-bar'; menu.setAttribute('role', 'toolbar'); menu.setAttribute('aria-label', 'Menus');
        menu.innerHTML = MENU.map((m) => '<button type="button" data-m="' + m[0] + '" title="' + m[1] + ' (' + m[3] + ')" aria-label="' + m[1] + '">' + icon(m[2]) + '<span>' + m[1] + '</span><u>' + m[3] + '</u><i></i></button>').join('');
        menu.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; b.blur(); const m = MENU.find((x) => x[0] === b.dataset.m); try { m[4](); } catch (er) { console.error(er); } });
        $('game-container').appendChild(menu);
        pop = document.createElement('div'); pop.id = 'emo-pop'; $('game-container').appendChild(pop);
        pop.addEventListener('click', (e) => { const b = e.target.closest('[data-em]'); if (b && Life.emote(b.dataset.em)) emoClose(); });
        document.addEventListener('mousedown', (e) => { if (emoOpen() && !pop.contains(e.target) && !e.target.closest('[data-m="emo"]')) emoClose(); });
        document.addEventListener('keydown', (e) => {
            if (!inGame() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isOpen() || document.body.classList.contains('sk-open') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
            const k = e.key.toLowerCase(); if (k === 't') emoToggle(); else if (k === 'o') MENU[5][4](); else if (k === 'b') MENU[4][4]();
        });
    }
    function badges() {   // os contadores continuam vindo dos botões antigos (que no computador ficam escondidos)
        for (const m of MENU) {
            const b = menu.querySelector('[data-m="' + m[0] + '"]'), src = m[5] && document.querySelector(m[5]), i = src && src.querySelector('i'), off = !!m[5] && (!src || src.style.display === 'none');
            const n = !off && i && i.style.display !== 'none' ? i.textContent.trim() : '', t = n && n !== '0' ? (+n > 99 ? '99+' : n) : '', el = b.querySelector('i');
            if (el.textContent !== t) { el.textContent = t; b.classList.toggle('has', !!t); } b.disabled = off;
        }
    }
    const emoOpen = () => !!pop && pop.classList.contains('on');
    function emoClose() { if (pop) pop.classList.remove('on'); }
    function emoToggle() {
        if (!pop || !window.Life || !Life.EM) return; if (emoOpen()) return emoClose();
        if (!pop.firstChild) {
            pop.innerHTML = Life.EM.map((k) => '<button type="button" data-em="' + k + '"><canvas width="80" height="80"></canvas><span>' + esc(Life.EM_NAME[k]) + '</span></button>').join('');
            pop.querySelectorAll('canvas').forEach((c) => { const g = c.getContext('2d'); g.scale(2.6, 2.6); try { Emotes.draw(g, 15, 30, { k: c.parentNode.dataset.em, until: Date.now() + 999999 }); } catch (e) { } });
        }
        pop.classList.add('on');
    }

    /* ============ base da HUD (computador): vida, mana, habilidades e itens numa peça só ============ */
    let dock = null, dockH = 0;
    function buildDock() {
        const hp = $('bar-hp').parentNode, mp = $('bar-mp').parentNode, wrap = hp.parentNode;
        dock = document.createElement('div'); dock.id = 'hud-dock'; dock.innerHTML = '<div class="hd-vit"></div><div class="hd-row"></div>'; $('game-container').appendChild(dock);
        dock.firstChild.append(hp, mp);
        const info = document.createElement('div'); info.id = 'hud-info'; info.innerHTML = '<b></b><span></span>'; wrap.insertBefore(info, wrap.firstChild);   // no lugar das barras: onde você está e quantas moedas tem
    }
    function tick() {
        if (!dock || !inGame()) return;
        const row = dock.lastChild, sb = $('sk-bar'), qb = $('qb'); if (sb && sb.parentNode !== row) row.insertBefore(sb, row.firstChild); if (qb && qb.parentNode !== row) row.appendChild(qb);
        const h = dock.offsetHeight + 10; if (h !== dockH) { dockH = h; document.documentElement.style.setProperty('--dock-h', h + 'px'); }
        const inf = $('hud-info'), m = gameMaps[currentMap], nm = (m && m.name) || '', co = fmtNum(getInvCount('Coins')) + ' moedas';
        if (inf.firstChild.textContent !== nm) inf.firstChild.textContent = nm; if (inf.lastChild.textContent !== co) inf.lastChild.textContent = co;
        const hp = $('bar-hp').parentNode; hp.classList.toggle('low', player.stats.hp > 0 && player.stats.hp / player.stats.maxHp < 0.25);
        badges();
    }

    /* ============ opção em Menu ============ */
    function option() {
        const host = $('tab-cfg'); if (!host || $('uisize-sel')) return; const d = document.createElement('div'); d.className = 'book-page'; d.id = 'ui-panel-opt'; d.style.marginBottom = '10px';
        d.innerHTML = '<h3 style="margin:0 0 6px">Interface</h3><label class="aud-row"><span>Tamanho</span><select id="uisize-sel" style="flex:1"><option value="p">Pequeno</option><option value="a">Automático (pela tela)</option><option value="g">Grande</option><option value="x">Muito grande</option></select></label><div style="font-size:.7rem;opacity:.7">Aumenta ou diminui menus, textos e barras. O automático já acompanha a resolução.</div>';
        host.insertBefore(d, host.firstChild); const s = $('uisize-sel'); s.value = size; s.addEventListener('change', () => setSize(s.value));
    }

    window.UIWin = { z: () => Z, apply, setSize, viewZoom, frame, icon, opened, dismiss, isOpen, through, emotes: emoToggle, desk: () => !touch() };
    window.addEventListener('load', () => {
        apply(); wireClose(); if (touch()) return;
        buildMenu(); buildDock(); option(); setInterval(() => { try { tick(); } catch (e) { } }, 250);
    });
})();
