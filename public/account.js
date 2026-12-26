/* MiniScape 2D — senha e recuperação (par de accounts.js).
   Menu > Senha e recuperação: trocar a senha e criar o código de recuperação. Tela de entrada > Esqueci a senha: nome + código + senha nova.
   Dev > Contas > Código de senha: o Admin dá um código de 48 h a quem não tem o seu. O código aparece uma vez só e nunca é guardado no aparelho. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), KEY = 'ms_rec_later_', LATER = 7 * 86400000;
    let ov = null, busy = false, back = null, lock = false, fresh = '', has = 0;
    const el = (tag, o, kids) => { const e = document.createElement(tag); Object.assign(e, o || {}); (kids || []).forEach((k) => k && e.append(k)); return e; };
    const online = () => { try { return !!currentUser && !!authToken && !isOfflineMode; } catch (e) { return false; } };

    function css() {
        if ($('acc-css')) return; const st = el('style', { id: 'acc-css' });
        st.textContent = '#acc{position:fixed;inset:0;z-index:100001;display:flex;overflow-y:auto;padding:22px 12px;box-sizing:border-box;background:rgba(6,3,2,.72)}#acc .login-box{box-sizing:border-box;width:min(388px,100%);max-width:100%;margin:auto;padding:22px 24px}#acc h3{margin:0 0 8px;font:700 1.25rem "PixelifySans",serif;color:#ffe27a;text-shadow:0 2px 0 #1b1109}#acc h4{margin:20px 0 6px;padding-top:14px;border-top:2px solid #6a4824;font:600 1.05rem "PixelifySans",serif;color:#ffd75a}#acc p{margin:0 0 12px;font:400 .95rem/1.35 "PixelifySans",sans-serif;color:#f0dcb0;user-select:text}'
            + '#acc .login-input{padding-left:12px;box-sizing:border-box}#acc .login-input.cod{font:700 1.05rem Consolas,"Courier New",monospace;text-transform:uppercase}#acc .acc-msg{min-height:20px;margin:2px 0 6px;font:600 .92rem/1.3 "PixelifySans",sans-serif;text-align:center;color:#ffb4a4}#acc .acc-msg.good{color:#a8f0a0}#acc .acc-code{display:block;margin:4px 0 14px;padding:14px 6px;text-align:center;background:#1b1109;box-shadow:inset 0 0 0 2px #ffd75a;color:#fff3d0;font:700 clamp(1rem,5vw,1.3rem) Consolas,"Courier New",monospace;letter-spacing:1px;white-space:nowrap;user-select:all;-webkit-user-select:all}#acc .acc-x{position:absolute;right:12px;top:12px;width:44px;height:44px;border:0;background:none;color:#ffd75a;font-size:1.5rem;cursor:pointer}#acc .login-btn[disabled]{opacity:.6;cursor:default}#acc button:focus-visible{outline:3px solid #fff3d0;outline-offset:2px}'
            + '.acc-need{position:relative}.acc-need::after{content:"";position:absolute;right:3px;top:3px;width:9px;height:9px;background:#e0402f;box-shadow:0 0 0 2px #1b1109}';
        document.head.appendChild(st);
    }
    function close() { if (!ov || lock) return; ov.remove(); ov = null; busy = false; try { if (back && back.isConnected) back.focus(); } catch (e) { } back = null; }
    /* locked: o código está na tela e só sai com "Já guardei" */
    function sheet(title, kids, locked) {
        css(); if (!ov) { back = document.activeElement; try { releaseKeys(); } catch (e) { } ov = el('div', { id: 'acc' }); ['keydown', 'keyup', 'keypress'].forEach((k) => ov.addEventListener(k, (e) => { e.stopPropagation(); if (k !== 'keydown') return; if (e.key === 'Escape') { e.preventDefault(); close(); } if (e.key === 'Tab') { const f = [...ov.querySelectorAll('input,button')].filter((q) => !q.disabled), a = f.indexOf(document.activeElement); if (f.length && (e.shiftKey ? a <= 0 : a === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } })); document.body.appendChild(ov); }
        lock = !!locked; busy = false; const box = el('div', { className: 'login-box' }, [el('h3', { textContent: title, id: 'acc-t' }), ...kids]); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'acc-t');
        if (!locked) { const x = el('button', { type: 'button', className: 'acc-x', textContent: '×', onclick: close }); x.setAttribute('aria-label', 'Fechar'); box.append(x); } ov.replaceChildren(box);
        const f = box.querySelector('input:not([type=hidden])') || box.querySelector('.login-btn'); if (f && !document.documentElement.classList.contains('touch')) f.focus();
    }
    let n = 0; const field = (label, o) => { const id = 'acc-f' + (++n), i = el('input', Object.assign({ id, className: 'login-input', type: 'password', maxLength: 100, required: true }, o)); i.setAttribute('autocapitalize', 'off'); i.spellcheck = false; return [i, el('div', { className: 'login-field' }, [el('label', { htmlFor: id, textContent: label }), i])]; };
    const note = () => { const m = el('div', { className: 'acc-msg' }); m.setAttribute('role', 'status'); return m; }, btn = (text, reg) => el('button', { type: 'submit', className: 'login-btn' + (reg ? ' reg' : ''), textContent: text });
    /* go: devolve o texto do erro, ou nada quando deu certo */
    function form(kids, m, b, go) {
        const f = el('form', { noValidate: true }, [...kids, m, b]); f.addEventListener('submit', async (e) => {
            e.preventDefault(); if (busy) return; busy = true; b.disabled = true; m.className = 'acc-msg'; m.textContent = 'Um instante...'; let r = ''; try { r = await go(); } catch (er) { r = 'Sem conexão com o jogo. Tente de novo.'; }
            busy = false; b.disabled = false; if (f.isConnected && r !== undefined) m.textContent = r;
        }); return f;
    }
    const pair = (a, b) => (a.length < 6 || a.length > 100 ? 'A senha deve ter de 6 a 100 caracteres.' : a !== b ? 'As duas senhas novas não são iguais.' : '');

    function showCode(title, text, code, done, label) {
        const c = el('code', { className: 'acc-code', textContent: code }), m = note();
        const cp = el('button', { type: 'button', className: 'login-btn reg', textContent: 'Copiar código', onclick: async () => { try { await navigator.clipboard.writeText(code); m.className = 'acc-msg good'; m.textContent = 'Copiado.'; } catch (e) { const s = getSelection(), g = document.createRange(); g.selectNodeContents(c); s.removeAllRanges(); s.addRange(g); m.textContent = 'Copie ou anote o código marcado.'; } } });
        sheet(title, [el('p', { textContent: text }), c, m, el('button', { type: 'button', className: 'login-btn', textContent: label || 'Já guardei', onclick: () => { lock = false; close(); if (done) done(); } }), cp], true);
    }
    const KEEP = 'Anote num papel ou guarde num lugar seu. Se esquecer a senha, é com ele que você volta. Ele aparece só agora. Não mostre a ninguém.';

    function open() {
        if (!online()) return gameAlert('Entre no jogo com internet para mexer na senha.');
        const u = el('input', { type: 'text', value: currentUser, autocomplete: 'username', hidden: true, readOnly: true }), [a, fa] = field('Senha atual', { autocomplete: 'current-password' }), [b, fb] = field('Senha nova', { autocomplete: 'new-password' }), [c, fc] = field('Repita a senha nova', { autocomplete: 'new-password' }), m1 = note();
        const f1 = form([u, fa, fb, fc], m1, btn('Trocar a senha'), async () => {
            const x = a.value.trim(), y = b.value.trim(), z = c.value.trim(); if (!x) return 'Digite a senha atual.'; const why = pair(y, z); if (why) return why;
            const r = await api('/password', { current: x, next: y }); if (!r.ok) return r.error || 'Não deu para trocar agora. Tente de novo.';
            if (window.Resume) Resume.entered(r); a.value = b.value = c.value = ''; m1.className = 'acc-msg good'; return 'Senha trocada. Quem usava a antiga saiu.';
        });
        const [p, fp] = field('Senha atual', { autocomplete: 'current-password' }), m2 = note();
        const f2 = form([fp], m2, btn(has ? 'Criar outro código' : 'Criar meu código', true), async () => {
            const x = p.value.trim(); if (!x) return 'Digite a senha atual.'; const r = await api('/recovery', { password: x }); if (!r.ok) return r.error || 'Não deu para criar agora. Tente de novo.'; has = 1; mark(); showCode('Seu código de recuperação', KEEP, r.code);
        });
        sheet('Senha e recuperação', [f1, el('h4', { textContent: 'Código de recuperação' }), el('p', { textContent: has ? 'Você já tem um código. Se perdeu, crie outro.' : 'Você ainda não tem um código. Sem ele, só o Admin pode ajudar quem esquece a senha.' }), f2]);
    }

    function forgot() {
        const [u, fu] = field('Nome do aventureiro', { type: 'text', maxLength: 20, autocomplete: 'username', value: $('auth-user').value.trim() }), [c, fc] = field('Código', { type: 'text', className: 'login-input cod', maxLength: 40, autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX-XXXX' }), [a, fa] = field('Senha nova', { autocomplete: 'new-password' }), [b, fb] = field('Repita a senha nova', { autocomplete: 'new-password' });
        sheet('Esqueci a senha', [el('p', { textContent: 'Use o seu código de recuperação para escolher outra senha. Não tem o código? Peça um ao Admin do jogo.' }), form([fu, fc, fa, fb], note(), btn('Salvar senha nova'), async () => {
            const name = u.value.trim(), pw = a.value.trim(); if (!name || !c.value.trim()) return 'Preencha o nome e o código.'; const why = pair(pw, b.value.trim()); if (why) return why;
            const r = await api('/recover', { username: name, code: c.value, next: pw }); if (!r.ok) return r.error || 'Não deu para salvar agora. Tente de novo.';
            showCode('Senha nova salva', 'O código antigo não vale mais. Este é o seu código novo. ' + KEEP, r.code, () => { if (window.LoginTela) LoginTela.show('entrar'); $('auth-user').value = r.username; $('auth-pass').value = pw; login(); }, 'Já guardei, jogar');
        })]);
    }

    function give(user) {
        const [p, fp] = field('A sua senha de Admin', { autocomplete: 'current-password' });
        sheet('Código de senha', [el('p', { textContent: 'Gera um código para ' + user + ' escolher uma senha nova. Antes, tenha certeza de que é o dono da conta quem está pedindo.' }), form([fp], note(), btn('Gerar código'), async () => {
            const r = await api('/admin/recovery', { user, password: p.value.trim() }); if (!r.ok) return r.error || 'Não deu para gerar agora. Tente de novo.';
            showCode('Código para ' + r.user, 'Mande só para o dono da conta. Ele abre o jogo, toca em "Esqueci a senha" e usa este código. Vale ' + r.hours + ' horas e uma vez só. A senha de agora continua até lá.', r.code, null, 'Pronto');
        })]);
    }

    /* sem código: uma marca vermelha em Menu e no botão da senha (nada por cima do jogo) e, no máximo uma vez por semana neste aparelho, um recado na linha de avisos */
    function mark() { css(); const on = online() && !has; ['btn-cfg', 'btn-pass'].forEach((q) => { const b = $(q); if (b) b.classList.toggle('acc-need', on); }); }
    function tip() { const k = KEY + currentUser; try { if (Date.now() - (+localStorage.getItem(k) || 0) < LATER) return; localStorage.setItem(k, Date.now()); } catch (e) { } setActionText('Proteja a sua conta: crie o código de recuperação em Menu > Senha e recuperação.', '#f1c40f'); }
    /* ao entrar: conta nova vê o código dela; conta antiga sem código ganha o lembrete */
    function entered(d) {
        has = d.rec ? 1 : 0; mark(); const p = $('auth-pass'); if (p) p.value = ''; const c = fresh; fresh = ''; if (c) return void setTimeout(() => { if (online()) showCode('Guarde o seu código', KEEP, c, null, 'Já guardei, jogar'); }, 900);
        if (d.rec === 0 && !d.resumed) { const me = currentUser; setTimeout(() => { if (online() && currentUser === me && !has && !ov) tip(); }, 15000); }
    }
    window.Account = { open, forgot, give, entered, fresh: (c) => { fresh = typeof c === 'string' ? c : ''; }, isOpen: () => !!ov };
})();
