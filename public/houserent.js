/* MiniScape 2D — aluguel das casas, lado do navegador (as regras e os prazos são do servidor: houserent.js na raiz).
   Admin: Dev > Casas (liberar, renovar, trocar prazo) e o mesmo quadro na janela "Porta de Casa".
   Jogador: aviso de quanto falta, saída da casa quando o aluguel vence e troca pela casa vazia quando ela é apagada. */
(function (root) {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const HOUR = 3600000, DAY = 24 * HOUR, SOON = 3 * DAY, day = (t) => new Date(t).toLocaleDateString('pt-BR'), full = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    function left(ms) { if (ms < HOUR) return 'menos de 1 hora'; const h = Math.floor(ms / HOUR), d = Math.floor(ms / DAY); return h < 48 ? h + (h === 1 ? ' hora' : ' horas') : d + ' dias'; }

    /* ---------- jogador ---------- */
    let me = { s: '', t: 0, rv: 0 }, sigNow = '', who = '', busy = false, chip = null, leaving = 0;
    function onSync(d) {
        if (who !== currentUser) { who = currentUser; sigNow = ''; me = { s: '', t: 0, rv: 0 }; }
        if (d.hx && currentMap === 'casa') leave(d.hx === 2 ? 'Você não tem mais convite para esta casa.' : '');
        const s = d.hr || ''; if (s !== sigNow) { sigNow = s; const p = s.split('|'); me = { s: p[0] || '', t: +p[1] || 0, rv: +p[2] || 0 }; tell(); }
        if (((player.house && player.house.rv) || 0) !== me.rv) adopt();
        paintChip();
    }
    function leave(why) {   // aluguel vencido ou convite retirado: sai pela porta por onde entrou
        if (Date.now() - leaving < 3000) return; leaving = Date.now(); const x = document.querySelector('#house-ed [data-close]'); if (x && $('house-ed').style.display !== 'none') x.click();
        const e = player.house && player.house.exit; if (e && gameMaps[e.m] && e.m !== 'casa') switchMap(e.m, e.x, e.y); else { const s = gameMaps.lumbridge && gameMaps.lumbridge.spawn; switchMap('lumbridge', s ? s.x : 1500, s ? s.y : 800); }
        try { ensurePlayerFree(); } catch (er) { }
        setActionText(why || 'Esta casa está fechada: o aluguel venceu.', '#e67e22');
    }
    async function adopt() {   // a casa daqui não é mais a que vale no servidor
        if (busy) return; busy = true;
        try { const r = await api('/me'), h = r && r.ok && r.playerData && r.playerData.house; if (h && (h.rv || 0) === me.rv) { player.house = h; if (currentMap === 'casa' && root.World2) World2.refreshHouse(); } } catch (e) { /* o próximo sync tenta de novo */ } finally { setTimeout(() => { busy = false; }, 3000); }
    }
    const once = (k) => { const key = 'ms_rent_' + who; try { if (localStorage.getItem(key) === k) return false; localStorage.setItem(key, k); } catch (e) { } return true; };
    function box(title, text) { openModal('<div style="font-size:.9rem;line-height:1.45"><h3 style="margin:0 0 8px;color:#ffd24a">' + title + '</h3><p style="margin:0 0 12px">' + text + '</p><div style="text-align:right"><button class="dev-btn" onclick="closeModal()" style="background:#2a5a3a;color:#fff;border-radius:6px;padding:6px 16px">Entendi</button></div></div>'); }
    const chestNote = () => { const n = Array.isArray(player.chest) ? player.chest.length : 0; return n ? ' <b>Os itens do baú da casa estão a salvo</b> (' + n + '): retire em qualquer banco, na aba Baú da casa.' : ''; };
    function tell() {
        if (me.s === 'late') box('Aluguel vencido', 'Sua casa está fechada, com tudo guardado do jeito que você deixou. Fale com o Admin para renovar até <b>' + day(me.t) + '</b>. Depois desse dia você perde a casa, os móveis e o estoque.' + chestNote());
        else if (me.s === 'gone') { if (once(sigNow)) box('Sua casa foi encerrada', 'O aluguel ficou 15 dias sem pagamento, e a casa, os móveis e o estoque foram removidos. Se quiser outra, fale com o Admin.' + chestNote()); }
        else if (me.s === 'on' && me.t - Date.now() < SOON) setActionText('O aluguel da sua casa acaba em ' + left(me.t - Date.now()) + '. Fale com o Admin para renovar.', '#f1c40f');
    }
    const status = () => (me.s === 'on' ? 'Aluguel pago até ' + day(me.t) : me.s === 'late' ? 'Aluguel vencido: renove até ' + day(me.t) : '');
    function paintChip() {   // dentro da própria casa: até quando está paga
        const on = me.s === 'on' && currentMap === 'casa' && root.World2 && World2.houseKey() === 'casa_' + String(who).toLowerCase().replace(/[^\w\-]/g, '_').slice(0, 34); if (!chip) { if (!on) return; chip = document.createElement('div'); chip.id = 'rent-chip'; chip.style.cssText = 'position:absolute;left:50%;top:92px;transform:translateX(-50%);z-index:59;padding:2px 10px;font-size:12px;white-space:nowrap;background:rgba(28,19,11,.85);border:1px solid #6a4a22;border-radius:8px;pointer-events:none'; ($('game-container') || document.body).appendChild(chip); }
        chip.style.display = on ? '' : 'none'; if (on) { const soon = me.t - Date.now() < SOON, t = soon ? 'Aluguel acaba em ' + left(me.t - Date.now()) : status(); if (chip.textContent !== t) chip.textContent = t; chip.style.color = soon ? '#f1c40f' : '#d8c898'; }
    }

    /* ---------- Admin ---------- */
    const post = async (b) => { let r = null; try { r = await api('/admin/rent', b); } catch (e) { } return r && (r.ok || r.error) ? r : { ok: false, error: 'Falha de conexão.' }; };
    const B = 'margin:0;padding:4px 9px;width:auto;', btn = (a, t, c) => `<button class="dev-save-btn" data-hr="${a}" style="${B}background:${c}">${t}</button>`;
    const TAG = { on: ['#2ecc71', 'EM DIA'], late: ['#e74c3c', 'VENCIDA'], '': ['#95a5a6', 'SEM PRAZO'], gone: ['#7f8c8d', 'ENCERRADA'] };
    function info(r, now) {
        if (r.s === 'on') return 'Paga até ' + full(r.until) + ' (faltam ' + left(r.until - now) + ')'; if (r.s === 'late') return 'Venceu em ' + full(r.until) + '. Some em ' + full(r.end) + ' (faltam ' + left(Math.max(0, r.end - now)) + ')';
        return r.s === 'gone' ? 'Removida em ' + full(r.gone) + ' por falta de pagamento' : 'Livre: nunca vence e nunca é removida';
    }
    const fields = () => `<div class="hr-f" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:5px"><input class="dev-input hr-n" type="number" min="1" max="1000" value="30" aria-label="Tempo" style="width:64px;margin:0"><select class="dev-input hr-u" aria-label="Unidade" style="width:auto;margin:0"><option value="${DAY}">dias</option><option value="${HOUR}">horas</option></select>`;
    const actions = (s) => fields() + (s === 'on' ? btn('add', 'Renovar (somar)', '#27ae60') + btn('set', 'Trocar prazo', '#2980b9') : btn('add', s === 'late' ? 'Renovar' : 'Liberar', '#27ae60')) + (s ? btn('free', 'Tirar prazo', '#555') : '') + '</div>';
    const card = (r, now) => { const t = TAG[r.s]; return `<div class="dev-ent-item" data-hu="${esc(r.u)}" data-hs="${r.s}" style="display:block;cursor:default;border-left:3px solid ${t[0]};margin:4px 0;padding:6px"><b>${esc(r.u)}</b> <span style="color:${t[0]}">${t[1]}</span><br><small>${info(r, now)}<br>${r.doors.length ? 'Porta: ' + esc(r.doors.join(', ')) : 'Sem porta: defina este jogador como dono de uma Porta de Casa'} · ${r.items} móvel(is), ${r.stock} no estoque</small>${actions(r.s)}</div>`; };
    async function act(row, a) {   // lê os campos do quadro, confirma o que tira tempo e manda
        const u = row.dataset.hu, ms = Math.round(+row.querySelector('.hr-n').value * +row.querySelector('.hr-u').value);
        if (a === 'set' && !await gameConfirm('A casa de ' + u + ' passa a vencer em ' + full(Date.now() + ms) + '. Confirma?', { ok: 'Trocar' })) return null;
        if (a === 'free' && !await gameConfirm('A casa de ' + u + ' fica sem prazo: nunca vence e nunca é removida. Confirma?', { ok: 'Tirar prazo' })) return null;
        return post({ a, user: u, ms });
    }
    const said = (r) => (r.row.s === 'on' ? r.row.u + ': pago até ' + full(r.row.until) + '.' : r.row.u + ' ficou sem prazo.') + (r.was === 'gone' ? ' A casa antiga já tinha sido removida, então começa vazia.' : '') + (r.row.doors.length ? '' : ' Falta definir a porta dele.');
    const msg = (t, c) => { const s = $('hr-status'); if (s) { s.textContent = t; s.style.color = c || '#bdc3c7'; } };
    function init(el) {
        el.innerHTML = `<h3 style="color:#ffd24a;margin-top:0;border-bottom:1px solid #333;padding-bottom:5px">Casas</h3><h4 style="color:#ffd24a;margin:6px 0 2px">Aluguel</h4>
<p style="font-size:.72rem;color:#bdc3c7;margin:4px 0">Recebeu o pagamento? Libere ou renove aqui. Quando o tempo acaba a casa fecha com tudo guardado. Com 15 dias sem renovar, os móveis e o estoque são apagados e a porta fica sem dono. Os itens do baú da casa nunca são apagados: o jogador retira em qualquer banco.</p>
<div data-hu="" id="hr-new"><input id="hr-user" class="dev-input" placeholder="Nome do jogador" maxlength="40" autocomplete="off" style="margin:0">${fields()}${btn('add', 'Liberar', '#27ae60')}</div></div>
<div id="hr-status" role="status" style="font-size:.75rem;margin:6px 0;min-height:1.1em"></div><div id="hr-list" style="font-size:.78rem"></div><button class="dev-save-btn" data-hr="door" style="background:#6a4a22">Colocar uma Porta de Casa no mapa</button>`;
        el.addEventListener('click', async (ev) => {
            const b = ev.target.closest('[data-hr]'); if (!b) return; if (b.dataset.hr === 'door') { openDevSub('dev-map', $('btn-dev-map')); const i = document.querySelector('#dev-entity-list [data-v="house_door"]'); if (i) { i.click(); i.scrollIntoView({ block: 'center' }); } return; }
            const row = b.closest('[data-hu]'), isNew = row.id === 'hr-new'; if (isNew) { row.dataset.hu = $('hr-user').value.trim(); if (!row.dataset.hu) return msg('Escreva o nome do jogador.', '#e74c3c'); }
            b.disabled = true; const r = await act(row, b.dataset.hr); b.disabled = false; if (!r) return; if (!r.ok) return msg(r.error, '#e74c3c'); if (isNew) $('hr-user').value = ''; msg(said(r), '#2ecc71'); load();
        });
    }
    async function load() {
        const L = $('hr-list'); if (!L) return; let r = null; try { r = await api('/admin/rent'); } catch (e) { } if (!r || !r.ok) return msg((r && r.error) || 'Falha de conexão.', '#e74c3c');
        L.innerHTML = r.rows.map((x) => card(x, r.now)).join('') || '<i style="opacity:.7">Nenhuma casa com dono ainda.</i>';
    }
    /* janela "Porta de Casa": o aluguel do dono digitado aparece logo abaixo */
    function doorBox() {
        const inp = $('hd-owner'), m = $('hd-msg'); if (!inp || !m) return; const d = document.createElement('div'); d.id = 'hd-rent'; d.style.cssText = 'font-size:.8rem;margin-bottom:8px'; m.after(d); let t = 0, n = 0;
        const show = (r) => { d.innerHTML = r.ok ? `<div data-hu="${esc(r.row.u)}"><b>Aluguel:</b> <span style="color:${TAG[r.row.s][0]}">${TAG[r.row.s][1]}</span><br>${info(r.row, r.now)}${r.row.s === 'gone' ? '. Libere de novo para a porta aceitar este dono' : ''}${actions(r.row.s)}</div>` : ''; };
        const ask = async () => { const k = ++n, u = inp.value.trim(); if (!u) { d.innerHTML = ''; return; } const r = await post({ a: 'get', user: u }); if (k === n && d.isConnected) show(r); };
        inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(ask, 400); }); ask();
        d.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-hr]'); if (!b) return; const r = await act(b.closest('[data-hu]'), b.dataset.hr); if (!r) return; if (!r.ok) { m.textContent = r.error; return; } setActionText(said(r), '#2ecc71'); if (!d.isConnected) return; show(r); inp.dispatchEvent(new Event('input')); });   // 'input' grava o dono de novo: a porta de uma casa encerrada só aceita dono depois de liberada
    }
    root.addEventListener('load', () => { const W = root.World2; if (!W) return; const ed = W.editDoor; W.editDoor = function () { const r = ed.apply(this, arguments); try { doorBox(); } catch (e) { console.error(e); } return r; }; });
    root.HouseRent = { onSync, init, load, status, state: () => me };
})(window);
