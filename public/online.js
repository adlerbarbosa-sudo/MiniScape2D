/* Dragonmoor — aba Online e mensagens (par de onlinesrv.js). Moram na janela Social, montada em net.js.
   Online: todos os jogadores conectados, em qualquer mapa: mandar mensagem, chamar para o grupo ou para a guilda, bloquear.
   Mensagens: conversa entre dois jogadores. Mensagem nova com a janela fechada vira um aviso no alto da tela e um número no botão Social.
   O texto que outra pessoa escreveu entra na tela só como texto (textContent), nunca como HTML. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), P2 = (n) => String(n).padStart(2, '0');
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const call = (a, o, quiet) => Net.socialCall(a, o, quiet), say = (t, c) => { try { setActionText(t, c || '#2ecc71'); } catch (e) { } };
    let L = null, T = null, C = null, q = '', cur = '', tab = '', dmV = -1, told = 0, first = true, timer = 0; const sent = {}, draft = {};   // L: lista; T: conversas; C: conversa aberta (cur); sent: convites mandados há pouco

    /* ---------- partes comuns ---------- */
    const btn = (text, attr, val, off, tip) => { const b = el('button', 'soc-b', text); b.type = 'button'; b.dataset[attr] = val; if (off) b.disabled = true; if (tip) b.title = tip; return b; };
    const vip = (v) => { const V = window.Balance && Balance.VIP && Balance.VIP[v]; return V || null; };
    const dot = (o) => { const i = el('i', 'on-dot' + (o.on ? ' s' : '')); i.title = o.on ? 'online' : 'fora do jogo'; return i; };
    const when = (t) => { const d = new Date(t), n = new Date(); return (d.toDateString() === n.toDateString() ? '' : P2(d.getDate()) + '/' + P2(d.getMonth() + 1) + ' ') + P2(d.getHours()) + ':' + P2(d.getMinutes()); };
    const wasSent = (k, u) => Date.now() - (sent[k + ':' + u] || 0) < 30000;

    /* ---------- aba Online ---------- */
    function row(o) {
        const S = Net.state(), me = currentUser, p = S.party, g = S.guild, r = el('div', 'hub-row on-row'), a = el('div', 'g'), nm = el('b', '', o.u), V = vip(o.v), b = el('div', 'on-b'), bits = [];
        if (V) nm.style.color = V.color; a.append(dot({ on: 1 }), nm); if (V) a.append(' ', el('span', 'on-vip', V.name));
        if (o.lv) bits.push('Nível total ' + o.lv); if (o.g) bits.push('Guilda ' + o.g); if (o.p) bits.push('em um grupo'); if (o.h) bits.push('neste mapa'); a.append(el('small', '', (bits.join(' · ') || 'Novo no reino').replace(/^./, (c) => c.toUpperCase())));
        b.append(btn('Mensagem', 'dm', o.u));
        const noP = p && p.members.some((m) => m.u === o.u) ? 'Já está no seu grupo' : o.p ? 'Já está em um grupo' : p && p.leader !== me ? 'Só o líder do grupo convida' : p && p.members.length >= 5 ? 'Seu grupo está cheio' : '';
        b.append(btn(wasSent('p', o.u) ? 'Convidado' : '+ Grupo', 'onp', o.u, !!noP || wasSent('p', o.u), noP || 'Chamar para o grupo'));
        if (g && g.leader === me) b.append(btn(wasSent('g', o.u) ? 'Convidado' : '+ Guilda', 'ong', o.u, !!o.g || wasSent('g', o.u), o.g ? 'Já tem guilda' : 'Chamar para a ' + g.name));
        const x = btn('Bloquear', 'onb', o.u, false, 'Bloquear ' + o.u); x.classList.add('on-x'); b.append(x); r.append(a, b); return r;
    }
    function drawList() {
        const box = $('on-list'); if (!box) return; const sc = $('soc-body').scrollTop; box.textContent = '';
        if (!L) { box.append(el('p', '', 'Procurando jogadores...')); return; }
        const n = $('on-n'); if (n) n.textContent = L.n === 0 ? 'Só você no reino agora' : L.n === 1 ? 'Mais 1 jogador no reino agora' : 'Mais ' + L.n + ' jogadores no reino agora';
        const k = q.trim().toLowerCase(), l = L.list.filter((o) => !k || o.u.toLowerCase().includes(k)); for (const o of l) box.append(row(o));
        if (!l.length) box.append(el('p', '', k ? 'Ninguém online com esse nome.' : 'Quando alguém entrar, aparece aqui. Chame seus amigos!'));
        if (L.off.length && !k) { const d = el('details', 'on-off'), s = el('summary', '', 'Bloqueados (' + L.off.length + ')'); d.open = !!drawList.off; d.addEventListener('toggle', () => { drawList.off = d.open; }); d.append(s); for (const u of L.off) { const r = el('div', 'hub-row'); r.append(el('div', 'g', u), btn('Desbloquear', 'onu', u)); d.append(r); } box.append(d); }
        $('soc-body').scrollTop = sc;
    }
    async function load() { const r = await call('online_list', null, true).catch(() => null); if (r && r.ok) { L = r; if (tab === 'on') drawList(); } }

    /* ---------- aba Mensagens ---------- */
    function drawThreads() {
        const box = $('dm-all'); if (!box) return; box.textContent = ''; if (!T) { box.append(el('p', '', 'Abrindo suas mensagens...')); return; }
        if (!T.length) { box.append(el('p', '', 'Nenhuma conversa ainda. Na aba Online, escolha alguém e toque em Mensagem.')); return; }
        for (const o of T) { const r = el('button', 'hub-row dm-t' + (o.n ? ' new' : '')), a = el('div', 'g'); r.type = 'button'; r.dataset.dm = o.u; if (!o.adm) a.append(dot(o)); a.append(el('b', '', (o.adm ? '[ADM] ' : '') + o.u), el('small', '', (o.me ? 'Você: ' : '') + o.x)); r.append(a, el('time', '', when(o.t))); if (o.n) r.append(el('i', 'w-dot', String(o.n))); box.append(r); }
    }
    function drawTalk() {
        const box = $('dm-l'); if (!box || !C || C.u !== cur) return; const end = box.scrollHeight - box.scrollTop - box.clientHeight < 40 || !box.childElementCount; box.textContent = '';
        for (const m of C.l) { const d = el('div', 'dm-m' + (m.me ? ' me' : '')); d.append(el('span', '', m.x), el('time', '', when(m.t))); box.append(d); }
        if (!C.l.length) box.append(el('p', '', 'Mande um oi para ' + cur + '. Só vocês dois veem esta conversa no jogo, e ela some depois de 12 horas.'));
        if (end) box.scrollTop = box.scrollHeight;
        const h = $('dm-st'), off = C.b || (!C.adm && !C.on); h.textContent = C.adm ? 'equipe do jogo' : C.b ? 'bloqueado' : C.on ? 'online' : 'fora do jogo'; h.className = !C.b && (C.on || C.adm) ? 's' : '';
        const i = $('dm-i'); i.disabled = $('dm-go').disabled = !!off; i.placeholder = C.b ? 'Desbloqueie para conversar' : off ? cur + ' saiu do jogo' : 'Escreva para ' + cur; const x = $('dm-x'); x.hidden = !!C.adm; x.textContent = C.b ? 'Desbloquear' : 'Bloquear'; x.dataset[C.b ? 'onu' : 'onb'] = cur; delete x.dataset[C.b ? 'onb' : 'onu'];
    }
    async function loadDm() {
        if (cur) { const u = cur, r = await call('dm_get', { to: u }, true).catch(() => null); if (cur !== u) return; if (r && r.ok) { C = r; drawTalk(); } else if (r && r.error) { cur = ''; say(r.error, '#e74c3c'); redraw(); } }
        else { const r = await call('dm_list', null, true).catch(() => null); if (r && r.ok) { T = r.list; drawThreads(); } }
    }
    async function send() {
        const i = $('dm-i'), m = i ? i.value.trim() : '', u = cur; if (!m || !u || send.busy) { if (i) i.focus(); return; } send.busy = true;
        try { const r = await call('dm_send', { to: u, msg: m }); if (r && r.ok) { delete draft[u]; if (cur === u) { C = r; if ($('dm-i')) $('dm-i').value = ''; drawTalk(); const b = $('dm-l'); if (b) b.scrollTop = b.scrollHeight; } } else { const w = $('dm-w'); if (w) { w.textContent = (r && r.error) || 'Não foi possível enviar. Tente de novo.'; clearTimeout(send.t); send.t = setTimeout(() => { w.textContent = ''; }, 5000); } if (r && r.error && cur === u) loadDm(); } } finally { send.busy = false; if ($('dm-i') && !$('dm-i').disabled) $('dm-i').focus(); }
    }

    /* ---------- janela (net.js chama) ---------- */
    const SUB = { on: '<b>Online</b> <span id="on-n">Jogadores no reino agora</span>', dm: '<b>Mensagens</b> Conversas só entre você e outro jogador.' };
    function body(t) {
        if (t === 'on') return '<input class="hub-in on-q" id="on-q" type="search" maxlength="20" autocomplete="off" placeholder="Procurar jogador"><div id="on-list"></div>';
        if (!cur) return '<div id="dm-all"></div>';
        return '<div class="dm-box"><div class="dm-h"><button type="button" class="soc-b" data-dmback="1">‹ Voltar</button><b id="dm-n"></b><small id="dm-st"></small><button type="button" class="soc-b on-x" id="dm-x">Bloquear</button></div><div id="dm-l" aria-live="polite"></div><div id="dm-w" role="status"></div><div class="dm-f"><input class="hub-in" id="dm-i" maxlength="200" autocomplete="off" enterkeyhint="send" aria-label="Mensagem"><button type="button" class="soc-b" id="dm-go">Enviar</button></div></div>';
    }
    function mount(t) {   // a janela acabou de ser desenhada
        tab = t; clearInterval(timer); timer = 0; keys(); if (t !== 'on' && t !== 'dm') return;
        $('soc-body').classList.toggle('fill', t === 'dm' && !!cur);
        if (t === 'on') { const i = $('on-q'); i.value = q; i.addEventListener('input', () => { q = i.value; drawList(); }); drawList(); load(); }
        else if (cur) { $('dm-n').textContent = cur; const i = $('dm-i'); i.value = draft[cur] || ''; i.addEventListener('input', () => { draft[cur] = i.value; }); i.addEventListener('focus', () => setTimeout(keys, 60)); i.addEventListener('blur', () => setTimeout(keys, 60)); if (C && C.u !== cur) C = null; drawTalk(); loadDm(); if (!document.documentElement.classList.contains('touch')) i.focus(); }
        else { drawThreads(); loadDm(); }
        $('soc-body').querySelectorAll('input').forEach((i) => { i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && i.id === 'dm-i') { e.preventDefault(); send(); } }); i.addEventListener('keyup', (e) => e.stopPropagation()); });   // digitar aqui não anda nem abre outra janela
        timer = setInterval(() => { if (!shown()) { clearInterval(timer); timer = 0; tab = ''; keys(); return; } if (!document.hidden) tab === 'on' ? load() : loadDm(); }, 5000);
    }
    const shown = () => { const o = $('custom-modal-overlay'); return !!o && o.style.display !== 'none' && !!$('soc-box') && (!!$('on-list') || !!$('dm-all') || !!$('dm-l')); };
    const redraw = () => Net.openSocial(tab === 'on' ? 'on' : 'dm');
    function open(u) { cur = u; Net.openSocial('dm'); }
    async function block(u) {
        if (!await gameConfirm('Bloquear ' + u + '? Vocês deixam de trocar mensagens e convites, e o que ' + u + ' disser no chat de todos some para você. Ninguém é avisado.', { ok: 'Bloquear' })) return;
        const r = await call('block', { to: u }); if (!r || !r.ok) return; say(u + ' foi bloqueado.', '#f1c40f'); lastChatVer = 0; if (shown()) { if (cur === u) cur = ''; redraw(); }
    }
    /* cliques da janela Social; devolve true quando era daqui */
    async function click(t) {
        const d = t.dataset; if (d.dm) { open(d.dm); return true; } if (d.dmback) { cur = ''; redraw(); return true; } if (t.id === 'dm-go') { send(); return true; }
        if (d.onb) { block(d.onb); return true; } if (d.onu) { const r = await call('unblock', { to: d.onu }); if (r && r.ok) { say(d.onu + ' foi desbloqueado.'); lastChatVer = 0; tab === 'on' ? load() : loadDm(); } return true; }
        const k = d.onp ? 'p' : d.ong ? 'g' : ''; if (!k) return false; const u = d.onp || d.ong; t.disabled = true;
        const r = await call(k === 'p' ? 'party_invite' : 'guild_invite', { to: u }); if (r && r.ok) { sent[k + ':' + u] = Date.now(); say((k === 'p' ? 'Convite de grupo enviado a ' : 'Convite de guilda enviado a ') + u + '.'); } if (tab === 'on') drawList(); return true;
    }

    /* ---------- o que chega em cada sync ---------- */
    let pop = null, popT = 0;
    function toast(m) {
        if (!pop) { pop = el('button', ''); pop.type = 'button'; pop.id = 'dm-pop'; pop.addEventListener('click', () => { pop.classList.remove('on'); open(pop.dataset.u); }); ($('game-container') || document.body).append(pop); }
        pop.dataset.u = m.f; pop.textContent = ''; pop.append(el('b', '', m.f), el('span', '', m.x)); pop.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => pop.classList.remove('on'), 8000); try { if (window.Sfx) Sfx.play('accept', 0.5); } catch (e) { }
    }
    function onState(s) {
        const d = s.dm || { v: 0, n: 0 }, here = shown() && tab === 'dm'; unread = d.n;
        if (d.v !== dmV) { dmV = d.v; if (here) loadDm(); }
        if (d.last && d.last.t > told) { told = d.last.t; if (!first && !(here && cur === d.last.f)) toast(d.last); } first = false;
        if (!d.n && pop) pop.classList.remove('on'); if (shown() && tab === 'on') drawList();
    }
    let unread = 0;

    /* celular com o teclado aberto: a janela encolhe para o pedaço da tela que sobrou, e o campo de escrever continua à vista */
    const vv = window.visualViewport;
    function keys() { const on = !!vv && !!$('dm-i') && document.activeElement === $('dm-i') && document.documentElement.classList.contains('touch') && vv.height < window.innerHeight * 0.8, b = $('custom-modal-box'); if (!b) return; b.classList.toggle('dm-kb', on); if (on) { b.style.setProperty('--dkh', Math.round(vv.height) + 'px'); b.style.setProperty('--dkt', Math.round(vv.offsetTop) + 'px'); const l = $('dm-l'); l.scrollTop = l.scrollHeight; } }
    if (vv) { vv.addEventListener('resize', keys); vv.addEventListener('scroll', keys); }

    window.Online = { SUB, body, mount, click, open, block, onState, shown, unread: () => unread, back: () => { cur = ''; }, _cur: () => cur };
})();
