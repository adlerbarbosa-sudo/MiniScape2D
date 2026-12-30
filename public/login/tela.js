/* MiniScape 2D: tela de entrada. As duas abas (já tenho conta, criar conta), o teclado do celular e a hora de ligar a cena viva.
   Entrar e criar conta continuam em login() e register(), no index.html, com os mesmos campos: a aba só troca os textos e qual dos dois o botão chama. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), ov = $('login-overlay'), box = ov.querySelector('.login-box'), root = document.documentElement, user = $('auth-user'), pass = $('auth-pass'), msg = $('login-msg'), tabs = [...box.querySelectorAll('[role=tab]')], kept = { entrar: ['', ''], criar: ['', ''] };
    const TXT = { entrar: { lead: 'Que bom ver você de volta.', btn: 'Entrar no Reino', ic: 'crown', name: 'Seu nome', pw: 'Sua senha secreta', ac: 'current-password' }, criar: { lead: 'Escolha nome e senha. A aparência vem no próximo passo.', btn: 'Escolher aparência', ic: 'flag', name: 'De 2 a 20 letras', pw: 'De 6 a 100 caracteres', ac: 'new-password' } };
    let tab = 'entrar';
    function show(t, focus) {
        if (t !== tab) { kept[tab] = [user.value, pass.value]; tab = t; [user.value, pass.value] = kept[t]; msg.innerText = ''; }
        const x = TXT[t]; box.dataset.tab = t; box.querySelector('.login-lead').textContent = x.lead; const b = box.querySelector('.login-btn'); b.querySelector('span').textContent = x.btn; b.querySelector('use').setAttribute('href', '#i-' + x.ic); user.placeholder = x.name; pass.placeholder = x.pw; pass.autocomplete = x.ac;
        tabs.forEach((q) => { const on = q.dataset.tab === t; q.setAttribute('aria-selected', on); q.tabIndex = on ? 0 : -1; if (on) $('login-panel').setAttribute('aria-labelledby', q.id); if (on && focus === 'tab') q.focus(); }); if (focus === 'field' && !root.classList.contains('touch')) (user.value ? pass : user).focus();
    }
    tabs.forEach((q) => { q.addEventListener('click', () => show(q.dataset.tab, 'field')); q.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(tab === 'entrar' ? 'criar' : 'entrar', 'tab'); } }); });
    /* o formulário aparece antes de o jogo terminar de carregar: quem é rápido espera um instante, sem perder o que digitou */
    let waiting = 0; function send() { const f = tab === 'criar' ? 'register' : 'login'; if (typeof window[f] === 'function' && document.readyState !== 'loading') { clearInterval(waiting); waiting = 0; window[f](); } else if (!waiting) { msg.innerText = 'Carregando o jogo...'; waiting = setInterval(send, 200); } }

    /* teclado do celular: só a caixa, inteira, na parte da tela que sobrou */
    const vv = window.visualViewport; let full = 0, fullW = 0;
    function keys() { const h = vv ? vv.height : innerHeight, w = innerWidth; if (w !== fullW) { fullW = w; full = 0; } full = Math.max(full, innerHeight, h); const a = document.activeElement, on = (a === user || a === pass) && h < full * 0.78 && (root.classList.contains('touch') || matchMedia('(pointer: coarse)').matches); root.classList.toggle('teclado', on); root.classList.toggle('baixo', on && h < 330); if (on) { ov.style.setProperty('--vvh', Math.round(h) + 'px'); ov.style.setProperty('--vvt', Math.round(vv ? vv.offsetTop : 0) + 'px'); } }
    if (vv) { vv.addEventListener('resize', keys); vv.addEventListener('scroll', keys); } window.addEventListener('resize', keys); [user, pass].forEach((q) => { q.addEventListener('focus', () => setTimeout(keys, 60)); q.addEventListener('blur', () => setTimeout(keys, 60)); }); keys();   // guarda a altura da tela já na abertura: num celular lento o teclado subia antes da primeira medida, e o botão ficava escondido

    /* a cena vem depois do formulário: primeiro dá para digitar, depois o castelo aparece */
    const n = ov.dataset.cena; let scene = null;
    const add = (f) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'login/' + f + '.js'; s.async = false; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    function begin() { if (ov.style.display === 'none') return; Promise.all(['motor', 'pecas', 'mapa', 'dragoes', 'cena' + n].map(add)).then(() => { if (ov.style.display === 'none') return; scene = LoginKit.start($('login-scene'), LoginKit.scenes[n]); ov.classList.add('viva'); window._loginScene = scene; }).catch((e) => console.error('[entrada]', e)); }
    if (root.classList.contains('voltando')) setTimeout(begin, 1500); else setTimeout(begin, 0);   // voltando sozinho de uma atualização (resume.js): o jogo tem a vez
    /* quantos estão jogando agora: o servidor manda só o número (GET /api/online). Sem resposta, a plaquinha não aparece */
    const on = $('login-online'), num = (n) => (n > 0 ? '<b>' + n.toLocaleString('pt-BR') + '</b> ' + (n === 1 ? 'jogador online' : 'jogadores online') : 'Ninguém online agora. Seja o primeiro!'); let onT = 0;
    async function count() { clearTimeout(onT); if (ov.style.display !== 'none' && !document.hidden) { try { const r = await fetch((window.MS_HOME || '') + '/api/online'), d = r.ok ? await r.json() : null; if (d && Number.isInteger(d.n) && d.n >= 0) { on.innerHTML = num(d.n); on.classList.toggle('zero', !d.n); on.hidden = false; } } catch (e) { } } onT = setTimeout(count, ov.style.display === 'none' ? 5000 : 30000); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && ov.style.display !== 'none') count(); }); if (location.protocol !== 'file:') count();
    window.LoginTela = { send, show, tab: () => tab }; show('entrar');
})();
