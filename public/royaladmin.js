/* MiniScape 2D — Dev > Eventos > Favores do Rei (só admin; tudo é validado de novo em /api/admin/royal).
   "Habilitar um favor" sorteia um desafio pelo nível e pela dificuldade; cada prova pode ser mudada, sorteada de novo ou apagada antes de anunciar. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const TIERS = (window.ROYAL && ROYAL.TIERS) || [], KN = { hunt: 'Caçada', deliver: 'Entrega rara', tour: 'Viagem contra o relógio', rush: 'Caçada contra o relógio', lords: 'Chefes', duel: 'Duelo final' };
    let D = null, ed = null;
    const B = 'margin:0;padding:3px 8px;width:auto;', btn = (a, t, c, x) => `<button class="dev-save-btn" data-ra="${a}" ${x || ''} style="${B}background:${c}">${t}</button>`;
    const status = (t, c) => { const s = $('ra-status'); if (s) { s.textContent = t; s.style.color = c || '#bdc3c7'; } };
    const post = async (b) => { let r = null; try { r = await api('/admin/royal', b); } catch (e) { } return r || { ok: false, error: 'Falha de conexão.' }; };
    const opt = (l, v) => l.map((o) => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('');

    function init(box) {
        const d = document.createElement('div'); d.innerHTML = `<h4 style="color:#ffd24a;margin:12px 0 2px">♛ Favores do Rei</h4>
<p style="font-size:.72rem;color:#bdc3c7;margin:4px 0">Desafios de provas muito difíceis, em sequência. Quem vencer ganha um favor e escolhe uma relíquia da sala do tesouro ou a chave do porão.</p>
<div style="display:flex;gap:4px;flex-wrap:wrap">${btn('new', '+ Habilitar um favor', '#a8741a')}${btn('grant', 'Dar ou tirar favor', '#555')}</div><div id="ra-status" style="font-size:.75rem;margin:4px 0"></div><div id="ra-list" style="font-size:.74rem"></div>`;
        const at = $('ev-list'); if (at) at.insertAdjacentElement('afterend', d); else box.appendChild(d); d.addEventListener('click', onList);
    }
    async function load() { let r = null; try { r = await api('/admin/royal'); } catch (e) { } if (r && r.ok) { D = r; render(); } else status((r && r.error) || 'Falha de conexão.', '#e74c3c'); }
    const mobN = (k) => { const m = D && D.mobs.find((x) => x[0] === k); return m ? m[1] + ' (nv ' + m[2] + ')' : k; }, mapN = (k) => { const m = D && D.maps.find((x) => x[0] === k); return m ? m[1] : k; };
    const line = (t) => (t.k === 'hunt' ? t.n + '× ' + mobN(t.species) : t.k === 'deliver' ? 'entregar ' + t.n + '× ' + t.item : t.maps.map(mapN).join(' → ')) + (t.mins ? ', ' + t.mins + ' min' : '') + (t.alive ? ', sem cair' : '');
    function render() {
        const L = $('ra-list'); if (!L) return;
        L.innerHTML = D.events.map((e) => { const days = e.end ? Math.max(0, (e.end - D.now) / 86400000) : 0; return `<div class="dev-ent-item" data-id="${esc(e.id)}" style="display:block;border-left:3px solid ${e.open ? '#ffd24a' : '#7f8c8d'};margin:4px 0;padding:6px"><b>${esc(e.name)}</b> <small style="opacity:.7">[${esc(TIERS[e.tier])}, nv ${e.lvl}+]</small> ${e.open ? '<span style="color:#2ecc71">NO AR</span>' : '<span style="color:#95a5a6">parado</span>'}<br>
<small>${e.left} de ${e.slots} favor(es) livres${e.end ? ', ' + (days ? 'faltam ' + days.toFixed(1).replace('.', ',') + ' dias' : 'prazo encerrado') : ', sem prazo'}</small><ol style="margin:4px 0 4px 18px;padding:0">${e.trials.map((t) => '<li>' + esc(line(t)) + '</li>').join('')}</ol>
<small>${e.players.length ? e.players.slice(0, 12).map((p) => esc(p.u) + (p.won ? ' ♛ venceu' : ': prova ' + (p.i + 1) + '/' + e.trials.length)).join(' · ') : 'Ninguém aceitou ainda.'}</small>
<span style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">${btn('toggle', e.open ? 'Encerrar' : 'Pôr no ar', e.open ? '#7f8c8d' : '#27ae60')}${btn('edit', 'Editar', '#2980b9')}${btn('del', 'Apagar', '#c0392b')}</span></div>`; }).join('') || '<i style="opacity:.6">Nenhum desafio criado.</i>';
        if (D.holders.length) L.innerHTML += '<div style="margin-top:6px"><b>Quem já foi atendido</b><br><small>' + D.holders.map((h) => esc(h.u) + ': ' + [h.favors ? h.favors + ' favor(es) guardado(s)' : '', h.taken ? h.taken + ' relíquia(s)' : '', h.vault ? 'porão' : ''].filter(Boolean).join(', ')).join('<br>') + '</small></div>';
    }
    async function onList(ev) {
        const b = ev.target.closest('[data-ra]'); if (!b) return; const a = b.dataset.ra, row = b.closest('[data-id]'), e = row && D && D.events.find((x) => x.id === row.dataset.id);
        if (a === 'new') { if (!D) await load(); const r = await post({ a: 'draft', tier: 2, lvl: 50 }); if (!r.ok) return status(r.error, '#e74c3c'); ed = r.draft; return form(); }
        if (a === 'grant') return grant();
        if (!e) return;
        if (a === 'edit') { ed = JSON.parse(JSON.stringify(e)); ed.days = e.end ? Math.max(0.1, Math.round((e.end - D.now) / 8640000) / 10) : 0; ed.frozen = e.players.length > 0; return form(); }
        let r = null; if (a === 'toggle') r = await post({ a: 'toggle', id: e.id, active: !e.open });
        if (a === 'del') { if (!await gameConfirm('Apagar "' + e.name + '" e o andamento de todos? Quem já ganhou o favor continua com ele.', { danger: true, ok: 'Apagar' })) return; r = await post({ a: 'delete', id: e.id }); }
        if (r) { status(r.ok ? 'Feito.' : r.error, r.ok ? '#2ecc71' : '#e74c3c'); load(); }
    }
    function grant() {
        openModal(`<div style="width:min(90vw,340px);font-size:.82rem"><h3 style="margin:0 0 8px;color:#ffd24a">Dar ou tirar favor</h3><label>Jogador:</label><input id="ra-gu" class="dev-input" maxlength="40"><label>Quantos (negativo tira):</label><input id="ra-gn" class="dev-input" type="number" min="-10" max="10" value="1"><div id="ra-ge" style="color:#e74c3c;min-height:1.2em"></div><div style="display:flex;gap:6px;justify-content:flex-end">${btn('x', 'Cancelar', '#555')}${btn('ok', 'Confirmar', '#a8741a')}</div></div>`);
        $('custom-modal-box').onclick = async (ev) => { const b = ev.target.closest('[data-ra]'); if (!b || !$('ra-gu')) return; if (b.dataset.ra === 'x') return closeModal(); const r = await post({ a: 'grant', user: $('ra-gu').value, n: Number($('ra-gn').value) }); if (r.ok) { closeModal(); status(r.user + ' agora tem ' + r.favors + ' favor(es).', '#2ecc71'); load(); } else $('ra-ge').textContent = r.error; };
    }
    function read() {   // o que está nos campos volta para o rascunho antes de redesenhar
        if (!$('ra-form')) return; ed.name = $('raf-name').value; ed.desc = $('raf-desc').value; ed.tier = +$('raf-tier').value; ed.lvl = +$('raf-lvl').value; ed.slots = +$('raf-slots').value; ed.days = +$('raf-days').value; ed.on = $('raf-on').checked;
        document.querySelectorAll('#ra-form [data-ti]').forEach((d) => { const t = ed.trials[+d.dataset.ti], q = (k) => d.querySelector('[data-f="' + k + '"]'); if (!t || !q('title')) return; t.title = q('title').value; if (q('n')) t.n = +q('n').value; if (q('mins')) t.mins = +q('mins').value; if (q('alive')) t.alive = q('alive').checked; if (q('species')) t.species = q('species').value; if (q('item')) t.item = q('item').value.trim(); if (t.k === 'tour') t.maps = [...d.querySelectorAll('[data-m]')].map((s) => s.value).filter(Boolean); });
    }
    function trialHtml(t, i) {
        if (ed.frozen) return `<li style="margin:3px 0">${esc(t.title)}: ${esc(line(t))}</li>`;
        const inp = (f, v, w, x) => `<input class="dev-input" data-f="${f}" value="${esc(v)}" ${x || ''} style="width:${w};margin:2px 0;display:inline-block">`, num = 'type="number" min="0" max="100000"';
        const time = `<label style="white-space:nowrap">minutos ${inp('mins', t.mins || 0, '64px', num)}</label> <label style="white-space:nowrap"><input type="checkbox" data-f="alive" ${t.alive ? 'checked' : ''}> sem cair</label>`;
        const mid = t.k === 'hunt' ? `<select class="dev-input" data-f="species" style="margin:2px 0">${opt(D.mobs.map((m) => [m[0], 'nv ' + m[2] + ' ' + m[1] + (m[3] ? ' (chefe)' : '')]), t.species)}</select><label style="white-space:nowrap">derrotar ${inp('n', t.n, '74px', num)}</label> ${time}`
            : t.k === 'deliver' ? `${inp('item', t.item, '100%', 'list="ra-items" maxlength="40"')}<label>quantos ${inp('n', t.n, '84px', num)}</label>`
                : `${t.maps.map((m, k) => `<select class="dev-input" data-m="${k}" style="margin:2px 0">${opt([['', '(tirar)']].concat(D.maps), m)}</select>`).join('')}<button class="dev-save-btn" data-ra="addmap" data-i="${i}" style="${B}background:#555">+ mapa</button> ${time}`;
        return `<div data-ti="${i}" style="border:1px solid #6a4c22;border-radius:8px;padding:6px;margin:5px 0;background:rgba(0,0,0,.25)"><div style="display:flex;gap:4px;align-items:center"><b>${i + 1}.</b>${inp('title', t.title, '100%', 'maxlength="40"')}${btn('re', 'Sortear outra', '#7a4a9a', 'data-i="' + i + '" title="Sorteia outra prova do mesmo tipo"')}${btn('rm', '✕', '#c0392b', 'data-i="' + i + '" title="Tirar esta prova"')}</div>${mid}</div>`;
    }
    function form(err) {
        const items = Object.keys(itemDB || {}).filter((k) => !window.ItemInput || ItemInput.valid(k)).sort(), sc = $('ra-form') ? $('ra-form').scrollTop : 0;
        openModal(`<div id="ra-form" style="width:min(92vw,520px);max-height:82vh;overflow:auto;color:#eadfc4;font-size:.8rem"><h3 style="margin:0 0 6px;color:#ffd24a">♛ ${ed.id ? 'Editar desafio' : 'Habilitar um favor do Rei'}</h3>
<label>Nome:</label><input id="raf-name" class="dev-input" maxlength="40" value="${esc(ed.name)}"><label>Texto do Rei:</label><input id="raf-desc" class="dev-input" maxlength="200" value="${esc(ed.desc)}">
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:6px"><label>Dificuldade<select id="raf-tier" class="dev-input">${opt([[1, TIERS[1]], [2, TIERS[2]], [3, TIERS[3]]], ed.tier)}</select></label><label>Nível de combate<input id="raf-lvl" class="dev-input" type="number" min="1" max="99" value="${ed.lvl}"></label><label>Quantos favores<input id="raf-slots" class="dev-input" type="number" min="1" max="1000" value="${ed.slots}"></label><label>Dias (0 = sem prazo)<input id="raf-days" class="dev-input" type="number" min="0" max="365" step="0.1" value="${ed.days}"></label></div>
${ed.frozen ? '<p style="color:#ffcf8a;margin:6px 0">Alguém já aceitou este desafio, então as provas não mudam mais.</p><ol style="margin:0 0 0 18px;padding:0">' + ed.trials.map(trialHtml).join('') + '</ol>' : `<div style="display:flex;gap:6px;align-items:center;margin:8px 0 2px"><b style="flex:1">Provas, nesta ordem</b>${btn('all', 'Sortear todas de novo', '#7a4a9a')}</div>${ed.trials.map(trialHtml).join('')}<div style="display:flex;gap:4px;align-items:center"><select id="raf-kind" class="dev-input" style="margin:0">${opt(Object.keys(KN).map((k) => [k, KN[k]]), 'hunt')}</select>${btn('add', '+ Prova', '#2980b9')}</div>`}
<datalist id="ra-items">${items.map((k) => '<option value="' + esc(k) + '">').join('')}</datalist><label style="display:flex;gap:6px;align-items:center;margin:8px 0"><input type="checkbox" id="raf-on" ${ed.on !== false && (!ed.id || ed.active) ? 'checked' : ''}> No ar: o arauto avisa todos os jogadores</label>
<div id="raf-err" style="color:#ff7a6a;min-height:1.2em">${esc(err || '')}</div><div style="display:flex;gap:6px;justify-content:flex-end">${btn('x', 'Cancelar', '#555')}${btn('save', 'Salvar', '#a8741a')}</div></div>`);
        const bx = $('custom-modal-box'); bx.style.cssText = 'width:auto;max-width:96vw'; bx.onclick = onForm; $('ra-form').scrollTop = sc; try { if (window.ItemInput) document.querySelectorAll('#ra-form [data-f="item"]').forEach((e) => ItemInput.attach(e)); } catch (e) { }
    }
    const kindOf = (t) => (t.k !== 'hunt' ? t.k : (D.mobs.find((m) => m[0] === t.species) || [])[3] ? (t.mins ? 'duel' : 'lords') : t.mins ? 'rush' : 'hunt');
    async function onForm(ev) {
        const b = ev.target.closest('[data-ra]'); if (!b || !$('ra-form')) return; const a = b.dataset.ra, i = +b.dataset.i; if (a === 'x') return closeModal(); read();
        const used = ed.trials.map((t) => t.species || t.item).filter(Boolean);
        if (a === 'all') { const r = await post({ a: 'draft', tier: ed.tier, lvl: ed.lvl }); if (r.ok) ed.trials = r.draft.trials; return form(r.error); }
        if (a === 're') { const r = await post({ a: 'reroll', kind: kindOf(ed.trials[i]), tier: ed.tier, lvl: ed.lvl, used }); if (r.ok) ed.trials[i] = r.trial; return form(r.error); }
        if (a === 'add') { if (ed.trials.length >= 8) return form('No máximo 8 provas.'); const r = await post({ a: 'reroll', kind: $('raf-kind').value, tier: ed.tier, lvl: ed.lvl, used }); if (r.ok) ed.trials.push(r.trial); return form(r.error); }
        if (a === 'rm') { ed.trials.splice(i, 1); return form(); }
        if (a === 'addmap') { if (ed.trials[i].maps.length < 12) ed.trials[i].maps.push(D.maps[0][0]); return form(); }
        if (a === 'save') { const r = await post({ a: 'save', event: Object.assign({}, ed, { active: ed.on }) }); if (!r.ok) return form(r.error); closeModal(); status(ed.on ? 'Desafio no ar. O arauto já avisou o reino.' : 'Desafio salvo.', '#2ecc71'); load(); }
    }
    window.RoyalAdmin = { init, load };
})();
