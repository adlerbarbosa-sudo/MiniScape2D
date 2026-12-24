/* Painel do Dev: Inventários. O admin escolhe qualquer conta (online ou offline) e vê equipamento, mochila, banco e o correio pendente
   (presentes/compras que ainda não chegaram). Pode remover uma quantidade de uma entrada, deixar 1 numa pilha inválida ou tirar um item da conta inteira.
   Tudo é validado e aplicado no servidor (/api/admin/inv): o jogador online recebe o estado novo no próximo sync e saves antigos são recusados,
   então o item removido não "volta". Cada remoção fica registrada (admin-gifts.log / security.log). Botões que apagam pedem um 2º clique. */
(function () {
    'use strict';
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const $ = (id) => document.getElementById(id);
    const fn = (n) => Number(n || 0).toLocaleString('pt-BR');
    let built = false, user = '', view = null, searchT = 0, busy = false, armed = null, armT = 0;

    function init(tab, bar) {
        if (built || !tab || !bar) return; built = true;
        const btn = document.createElement('button'); btn.className = 'dev-sub-btn'; btn.id = 'btn-dev-inv'; btn.textContent = 'Inventários'; btn.style.color = '#e67e22'; btn.style.fontWeight = 'bold';
        btn.onclick = function () { openDevSub('dev-inv', btn); if (user) load(); else search(); }; bar.appendChild(btn);
        const box = document.createElement('div'); box.id = 'dev-inv'; box.className = 'dev-sub-content';
        box.innerHTML = `<h3 style="color:#e67e22;margin-top:0;border-bottom:1px solid #333;padding-bottom:5px">Inventário dos jogadores</h3>
<p style="font-size:.72rem;color:#bdc3c7;margin:4px 0">Veja equipamento, mochila, banco e correio pendente de qualquer conta e remova itens. Vale na hora, também com o jogador online (o jogo dele recarrega o inventário sozinho). Jogador online: o que aparece é o último salvamento (poucos segundos atrás).</p>
<input id="dvi-user" class="dev-input" placeholder="Buscar jogador pelo nome..." autocomplete="off" maxlength="30">
<div id="dvi-users" style="max-height:110px;overflow-y:auto;margin:4px 0"></div>
<div id="dvi-head" style="font-size:.78rem;margin:6px 0"></div>
<input id="dvi-filter" class="dev-input" placeholder="Filtrar item..." autocomplete="off" maxlength="40" style="display:none">
<div id="dvi-status" style="font-size:.75rem;margin:4px 0"></div>
<div id="dvi-body" style="font-size:.74rem"></div>`;
        tab.appendChild(box);
        $('dvi-user').addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(search, 200); }); $('dvi-user').addEventListener('focus', search);
        $('dvi-users').addEventListener('click', (e) => { const r = e.target.closest('[data-u]'); if (!r) return; pick(r.dataset.u); });
        $('dvi-filter').addEventListener('input', render);
        $('dvi-head').addEventListener('click', (e) => { if (e.target.closest('[data-refresh]')) load(); });
        $('dvi-body').addEventListener('click', onClick);
    }
    function status(t, c) { const s = $('dvi-status'); if (s) { s.textContent = t || ''; s.style.color = c || '#bdc3c7'; } }
    async function search() {
        const q = ($('dvi-user').value || '').trim();
        try {
            const r = await api('/admin/search?q=' + encodeURIComponent(q)); const box = $('dvi-users'); if (!box) return;
            const list = (r.users || []).slice().sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0));   // online primeiro
            box.innerHTML = list.map((u) => `<div class="dev-ent-item${u.name === user ? ' selected' : ''}" data-u="${esc(u.name)}" style="cursor:pointer">${u.online ? '<span style="color:#2ecc71">●</span>' : '<span style="color:#888">●</span>'} ${esc(u.name)} <small style="opacity:.6">${esc(u.role)}</small></div>`).join('') || '<small style="opacity:.6">Nenhum jogador.</small>';
        } catch (e) { }
    }
    function pick(name) { user = name; $('dvi-user').value = name; $('dvi-users').innerHTML = ''; view = null; render(); load(); }
    async function load() {
        if (!user) return; status('Carregando...');
        try { const r = await api('/admin/inv?user=' + encodeURIComponent(user)); if (r.error) { status(r.error, '#e74c3c'); return; } view = r; user = r.user; status(''); render(); }
        catch (e) { status('Falha de conexão.', '#e74c3c'); }
    }
    const isStack = (it) => it.st === true || (it.st == null && typeof itemDB !== 'undefined' && itemDB[it.name] && itemDB[it.name].stackable);
    const badStack = (it) => !isStack(it) && it.qty > 1;   // item que não empilha com quantidade > 1 (ex.: presente de 999 espadas)
    function row(w, it, extra) {
        const q = it.qty == null ? 1 : it.qty, bad = badStack(it);
        const k = esc(String(it.k)), n = esc(it.name);
        const amt = q > 1 ? `<input type="number" class="dev-input" data-amt min="1" max="${q}" value="${q}" style="width:86px;margin:0;padding:2px 4px">` : '';
        return `<div data-row data-w="${w}" data-k="${k}" data-n="${n}" data-q="${q}" style="display:flex;align-items:center;gap:6px;padding:3px 4px;border-bottom:1px solid #2a211b;${bad ? 'background:#3a1d14' : ''}">
${window.Icons ? Icons.html(it.name, 20) : ''}<div style="flex:1;min-width:0"><b>${n}</b>${it.ench ? ' <small style="color:#9b59b6">+' + it.ench + '</small>' : ''} <span style="color:#f1c40f">× ${fn(q)}</span>${extra || ''}
${bad ? '<div style="color:#e74c3c;font-size:.68rem">⚠ Item NÃO empilhável com quantidade ' + fn(q) + '</div>' : ''}</div>
${amt}<button type="button" class="dev-save-btn" data-act="rm" style="margin:0;padding:2px 8px;width:auto;background:#c0392b">Remover</button>
${bad ? '<button type="button" class="dev-save-btn" data-act="one" style="margin:0;padding:2px 8px;width:auto;background:#d35400">Deixar 1</button>' : ''}
<button type="button" class="dev-save-btn" data-act="all" title="Tira este item da conta inteira: mochila, banco, baú da casa, equipamento e correio" style="margin:0;padding:2px 6px;width:auto;background:#5b2c2c">Tudo</button></div>`;
    }
    function section(title, w, list, cap, extra) {
        const f = ($('dvi-filter').value || '').trim().toLowerCase();
        const shown = list.filter((it) => !f || it.name.toLowerCase().includes(f));
        const bad = list.filter(badStack).length;
        return `<h4 style="color:#e67e22;margin:10px 0 3px">${title} <small style="color:#bdc3c7;font-weight:normal">(${list.length}${cap ? '/' + cap : ''})${bad ? ' <span style="color:#e74c3c">⚠ ' + bad + ' pilha(s) inválida(s)</span>' : ''}</small></h4>
<div style="border:1px solid #3d2e24;max-height:240px;overflow-y:auto">${shown.map((it) => row(w, it, extra ? extra(it) : '')).join('') || '<div style="opacity:.6;padding:4px">' + (f && list.length ? 'Nada com esse filtro.' : 'Vazio.') + '</div>'}</div>`;
    }
    const SLOT = { head: 'cabeça', body: 'corpo', weapon: 'arma', shield: 'escudo', ammo: 'munição', amulet: 'amuleto', ring: 'anel' };
    function render() {
        const head = $('dvi-head'), body = $('dvi-body'), filt = $('dvi-filter'); if (!head || !body) return;
        if (!user || !view) { head.innerHTML = user ? 'Carregando <b>' + esc(user) + '</b>...' : '<i style="opacity:.7">Escolha um jogador na lista.</i>'; body.innerHTML = ''; filt.style.display = 'none'; return; }
        const v = view, when = v.saved ? new Date(v.saved).toLocaleString('pt-BR') : '—';
        head.innerHTML = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="color:#f1c40f;font-size:.9rem">${esc(v.user)}</b> ${v.online ? '<span style="color:#2ecc71">● online</span>' : '<span style="color:#888">● offline</span>'} <small style="opacity:.7">${esc(v.role)} · último save: ${esc(when)}</small>${v.locked ? ' <small style="color:#e67e22">(salvamento suspenso)</small>' : ''}
<button type="button" class="dev-save-btn" data-refresh style="margin:0 0 0 auto;padding:2px 10px;width:auto;background:#2c3e50">Atualizar</button></div>`;
        filt.style.display = '';
        if (!v.hasData && !v.mail.length) { body.innerHTML = '<i style="opacity:.7">Esta conta ainda não tem progresso salvo.</i>'; return; }
        const slots = window.INV_SLOTS || 100, bankSlots = (window.Bank && Bank.SLOTS) || 120;
        body.innerHTML = section('Equipamento', 'eq', v.eq, 0, (it) => ' <small style="opacity:.6">(' + esc(SLOT[it.k] || it.k) + ')</small>')
            + section('Mochila', 'inv', v.inv, slots)
            + section('Banco', 'bank', v.bank, bankSlots)
            + section('Baú da casa', 'chest', v.chest || [], (window.Bank && Bank.CHEST_SLOTS) || 60)
            + section('Correio pendente (ainda não entregue)', 'mail', v.mail, 0, (it) => it.why ? ' <small style="opacity:.6">· ' + esc(it.why) + '</small>' : '');
    }
    function arm(btn, label) {   // 1º clique arma, 2º clique (em até 4 s) confirma: sem caixas de diálogo do navegador
        if (armed === btn) { clearTimeout(armT); armed = null; return true; }
        if (armed) { armed.textContent = armed.dataset.lbl; armed.style.outline = ''; }
        armed = btn; btn.dataset.lbl = btn.textContent; btn.textContent = label; btn.style.outline = '2px solid #f1c40f';
        clearTimeout(armT); armT = setTimeout(() => { if (armed === btn) { btn.textContent = btn.dataset.lbl; btn.style.outline = ''; armed = null; } }, 4000);
        return false;
    }
    async function onClick(e) {
        const btn = e.target.closest('[data-act]'); if (!btn || busy || !view) return; const r = btn.closest('[data-row]'); if (!r) return;
        const w = r.dataset.w, name = r.dataset.n || '', have = Number(r.dataset.q) || 1, act = btn.dataset.act;
        let qty = have, where = w, label;
        if (act === 'rm') { const inp = r.querySelector('[data-amt]'); qty = inp ? Math.floor(Number(inp.value)) : have; if (!(qty >= 1)) return status('Quantidade inválida.', '#e74c3c'); qty = Math.min(qty, have); label = 'Confirmar: remover ' + fn(qty) + '?'; }
        else if (act === 'one') { qty = have - 1; if (qty < 1) return; label = 'Confirmar: deixar 1?'; }
        else { where = 'all'; label = 'Confirmar: tirar TODOS?'; }
        if (!arm(btn, label)) return;
        let key = r.dataset.k; if (w === 'inv' || w === 'bank' || w === 'chest') key = Number(key);
        busy = true; status('Removendo...');
        try {
            const res = await api('/admin/inv', { user: view.user, where, key, name, qty });
            if (res.error) { status(res.error, '#e74c3c'); if (res.code === 'STALE') load(); }
            else { view = res; render(); status(res.removed ? 'Removido: ' + fn(res.removed) + '× ' + name + ' de ' + res.user + (res.online ? ' (o jogo dele atualiza em instantes).' : '.') : (res.note || 'Nada para remover.'), res.removed ? '#2ecc71' : '#bdc3c7'); try { if (window.Gift && Gift.history) Gift.history(); } catch (er) { } }
        } catch (er) { status('Falha de conexão.', '#e74c3c'); }
        busy = false;
    }
    function open(name) { const b = $('btn-dev-inv'); if (!b) return; openDevSub('dev-inv', b); if (name) pick(name); }
    window.DevInv = { init, open, _v: () => view };
})();
