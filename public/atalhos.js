/* MiniScape 2D — o teclado é do jogo enquanto se joga.
   Atacar é Ctrl e andar é WASD: juntos eles são atalhos do navegador (Ctrl+W fecha a aba, Ctrl+S salva a página, Ctrl+D favorita, Ctrl+A seleciona tudo).
   1) Jogando, a página segura todo atalho que o navegador deixa segurar. Continuam valendo: copiar, colar, zoom (Ctrl com + - 0 ou a roda), F5, F11, F12 e tudo o que se digita em campo de texto.
   2) Ctrl+W, Ctrl+T e Ctrl+N o navegador só entrega à página em tela inteira. Na janela comum, fechar com o Ctrl apertado faz o navegador perguntar antes. Só nesse caso:
      o × da aba, F5, Sair e a volta sozinha depois das atualizações (resume.js) não perguntam nada.
   3) Tela inteira: F11, Menu > Interface ou o botão do aviso que aparece depois de um quase fechamento.
   Carregado antes de todos os outros. Aqui só se cancela o que o navegador faria: nenhuma tecla deixa de chegar ao jogo. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), root = document.documentElement, MAC = /Mac/.test(navigator.platform || ''), FX = /Firefox\//.test(navigator.userAgent), BACK = 'ms_inteira', TOLD = 'ms_inteira_dica';
    const playing = () => { try { return !!currentUser && !_sessionDead && $('login-overlay').style.display === 'none' && $('game-wrapper').style.display !== 'none'; } catch (e) { return false; } };
    const field = (t) => !!t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName || '') || (t.tagName === 'INPUT' && !/^(button|checkbox|radio|range|color|file|submit|reset)$/.test(t.type)));
    const full = () => document.fullscreenElement === root, can = () => !!root.requestFullscreen && !(window.Mobile && Mobile.on());

    /* ---------- o que segurar ---------- */
    const CTRL_OK = new Set(['c', 'v', 'x', 'z', 'y', '+', '-', '=', '_', '0', 'insert', 'f5', 'f11', 'f12']), DEV = new Set(['i', 'j', 'c']), CLOSERS = new Set(['w', 't', 'n']);
    const PLAIN = new Set(['F1', 'F3', 'F6', 'F7', 'F10', '/', "'"]);   // ajuda, busca, barra de endereço, cursor de texto, menu e busca rápida do Firefox
    function holds(e) {
        const k = (e.key || '').toLowerCase(), f = field(e.target); if (e.metaKey || e.isComposing || (e.getModifierState && e.getModifierState('AltGraph'))) return false;
        if (e.ctrlKey && e.altKey) return false;   // AltGr escreve / e ? em alguns teclados
        if (e.ctrlKey) { if (k === 'control' || k === 'shift') return false; if (f) return !MAC && CLOSERS.has(k); return !(CTRL_OK.has(k) && !(e.shiftKey && /^[a-z]$/.test(k))) && !(e.shiftKey && DEV.has(k)); }
        if (f) return false;
        if (k === 'alt') return true; if (e.altKey) return k !== 'f4' && k !== ' ' && k !== 'tab';   // Alt sozinho abre o menu do navegador; Alt+setas volta e avança a página
        if (k === 'tab') { const a = document.activeElement; return (!a || a === document.body || a.id === 'gameCanvas') && !(window.UIWin && UIWin.isOpen()); }
        return PLAIN.has(e.key);
    }
    let ctrl = false, last = -1e9, side = -1e9, told = false; const now = () => performance.now();
    const track = (v) => { if (ctrl && !v) last = now(); ctrl = v; };
    function key(e) {
        track(e.type === 'keyup' && e.key === 'Control' ? false : !!e.ctrlKey || (e.type === 'keydown' && e.key === 'Control')); if (!playing()) return;
        if (e.key === 'F11' && FX && !e.repeat && e.type === 'keydown' && !document.fullscreenElement && !e.ctrlKey && !e.altKey && !e.shiftKey && can()) { e.preventDefault(); return enter(); }   // o F11 do próprio Firefox não entrega o Ctrl+W ao jogo; o da página entrega
        if (e.cancelable && holds(e)) e.preventDefault();
        if (FX && e.key === 'Control' && e.type === 'keydown' && !told && !document.fullscreenElement && can()) { told = true; try { if (sessionStorage.getItem(TOLD)) return; sessionStorage.setItem(TOLD, '1'); } catch (er) { } warn('fx'); }   // no Firefox, W segurado fecha a aba mesmo com a pergunta aberta: avisa no primeiro ataque, uma vez
    }
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true);
    window.addEventListener('blur', () => { track(false); });
    /* botões voltar e avançar do mouse */
    ['mousedown', 'mouseup', 'auxclick'].forEach((ev) => window.addEventListener(ev, (e) => { if ((e.button === 3 || e.button === 4) && playing()) { side = now(); e.preventDefault(); } }, true));

    /* ---------- a pergunta antes de fechar, só quando foi sem querer ---------- */
    window.addEventListener('beforeunload', (e) => {
        const goes = !!(window.Resume && Resume.leaving()); if (goes && full()) { try { sessionStorage.setItem(BACK, '1'); } catch (er) { } }
        if (goes || !playing() || !(ctrl || now() - last < 500 || now() - side < 1500)) return;
        e.preventDefault(); e.returnValue = true; const mouse = !ctrl && now() - last >= 500;
        ctrl = false; last = side = -1e9; try { releaseKeys(); } catch (er) { }   // quem solta a tecla com a pergunta aberta não volta andando sozinho
        setTimeout(warn, 60, mouse ? 'mouse' : 'quase');   // só chega a rodar se a pessoa ficou
    });

    /* ---------- tela inteira ---------- */
    async function enter() {
        if (!can() || document.fullscreenElement) return false;
        try { await root.requestFullscreen({ navigationUI: 'hide', keyboardLock: 'browser' }); } catch (e) { try { await root.requestFullscreen(); } catch (er) { return false; } }   // keyboardLock: Firefox e Safari
        try { if (navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock(['Escape', 'KeyW', 'KeyT', 'KeyN']); } catch (e) { }   // Chrome e Edge: o Esc continua fechando as janelas do jogo; segurar o Esc sai
        return true;
    }
    const leave = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
    /* a página recarregou sozinha depois de uma atualização: o navegador só deixa voltar à tela inteira num toque da pessoa, então é no primeiro */
    let again = false; try { again = sessionStorage.getItem(BACK) === '1'; sessionStorage.removeItem(BACK); } catch (e) { }
    if (again) { const go = (e) => { if (!playing() || /^(Escape|Control|Shift|Alt|Meta|F\d+)$/.test(e.key || '')) return; ['keydown', 'pointerup'].forEach((ev) => window.removeEventListener(ev, go, true)); enter(); }; ['keydown', 'pointerup'].forEach((ev) => window.addEventListener(ev, go, true)); }

    let box = null, boxT = 0; const close = () => { clearTimeout(boxT); if (box) { box.remove(); box = null; } };
    function warn(why) {
        if (!playing()) return; close(); const mouse = why === 'mouse', go = !mouse && can() && !document.fullscreenElement; box = document.createElement('div'); box.id = 'quase'; box.setAttribute('role', 'status');
        box.innerHTML = '<style>#quase{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:9000;box-sizing:border-box;width:max-content;max-width:min(460px,calc(100vw - 24px));padding:12px 18px;text-align:center;background:rgba(42,28,13,.96);border:2px solid #c9a24a;border-radius:9px;color:#f0e2bd;font:15px/1.4 serif;box-shadow:0 4px 18px #0009}#quase b{color:#f1c40f}#quase p{margin:2px 0 10px}#quase button{min-height:34px;margin:0 4px;padding:5px 14px;font:700 14px serif;color:#f0e2bd;background:linear-gradient(#5a3d1e,#3a2410);border:2px solid #8a6a30;border-radius:7px;cursor:pointer}#quase .go{border-color:#f1c40f}</style><b></b><p></p>' + (go ? '<button type="button" class="go">Jogar em tela inteira</button>' : '') + '<button type="button" class="no">Fechar aviso</button>';
        box.querySelector('b').textContent = why === 'fx' ? 'Lute em tela inteira.' : 'O navegador quase fechou o jogo.'; box.querySelector('p').textContent = mouse ? 'O botão lateral do mouse volta para a página anterior.' : 'Ctrl + W é o atalho dele para fechar a aba.' + (go ? ' Em tela inteira esse atalho não funciona e você luta sem susto.' : '');
        const b = box.querySelector('.go'); if (b) b.onclick = () => { close(); enter(); }; box.querySelector('.no').onclick = close;
        document.body.appendChild(box); boxT = setTimeout(close, 15000);
    }
    window.addEventListener('load', () => setTimeout(() => {   // Menu > Interface (o painel nasce no load de uiwin.js)
        const host = $('ui-panel-opt'); if (!host || !can()) return; const d = document.createElement('div'); d.style.marginTop = '8px';
        d.innerHTML = '<button type="button" id="inteira-btn" class="dev-save-btn" style="background:linear-gradient(#5a3f22,#33220f)"></button><div style="font-size:.7rem;opacity:.7">Em tela inteira o navegador não fecha a aba com Ctrl + W no meio da luta. Também liga com F11.</div>';
        host.appendChild(d); const b = $('inteira-btn'), face = () => { b.textContent = full() ? 'Sair da tela inteira' : 'Jogar em tela inteira'; }; face(); document.addEventListener('fullscreenchange', face);
        b.addEventListener('click', () => { b.blur(); if (document.fullscreenElement) leave(); else enter(); });
    }, 0));
    document.addEventListener('fullscreenchange', () => { if (full()) close(); });
    window.Atalhos = { holds, enter, leave, playing };
})();
