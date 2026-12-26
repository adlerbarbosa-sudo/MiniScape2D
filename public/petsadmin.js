/* MiniScape 2D — Dev > Pets (só admin; o servidor confere tudo de novo em /api/admin/pets).
   Troca o que cada pet dá. O número digitado é o do nível 30; a prévia mostra o que sai no 1, no 10, no 20, no 30 e montado.
   Vale para todos os jogadores na hora, inclusive para quem já tem o pet, e a descrição da mochila e do painel muda junto. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const D = window.PetData; let built = false, open = '', busy = false;
    const btn = (a, t, c) => `<button type="button" class="dev-save-btn" data-pa="${a}" style="margin:0;padding:4px 12px;width:auto;background:${c}">${t}</button>`;
    const status = (t, c) => { const s = $('pa-status'); if (s) { s.textContent = t; s.style.color = c || '#bdc3c7'; } };
    const changed = (id) => { const c = (window.EventToggles || {}).pets; return !!(c && c[id]); };

    function init(tab, bar) {
        if (built || !tab || !bar || !window.Pets) return; built = true;
        const b = document.createElement('button'); b.className = 'dev-sub-btn'; b.id = 'btn-dev-pets'; b.textContent = 'Pets'; b.style.color = '#6ff09a'; b.style.fontWeight = 'bold';
        b.onclick = () => { openDevSub('dev-pets', b); render(); }; bar.appendChild(b);
        const box = document.createElement('div'); box.id = 'dev-pets'; box.className = 'dev-sub-content';
        box.innerHTML = `<h3 style="color:#6ff09a;margin-top:0;border-bottom:1px solid #333;padding-bottom:5px">Pets</h3>
<p style="font-size:.72rem;color:#bdc3c7;margin:4px 0">Mude o que cada pet dá. Vale na hora para todos os jogadores, inclusive para quem já tem o pet, e a descrição muda junto. Ninguém precisa recarregar o jogo.</p>
<div id="pa-status" style="font-size:.75rem;margin:4px 0;min-height:1.1em"></div><div id="pa-list" style="font-size:.76rem"></div>`;
        tab.appendChild(box); box.addEventListener('click', onClick); box.addEventListener('input', (e) => { if (e.target.closest('#pa-form')) preview(); });
    }
    function render() {
        const L = $('pa-list'); if (!L) return; Pets.applyCfg();
        L.innerHTML = Pets.PET_IDS.map((id) => {
            const p = Pets.PETS[id], ed = open === id;
            return `<div data-id="${id}" style="border-left:3px solid ${Pets.RARC[p[1]]};background:rgba(0,0,0,.25);border-radius:6px;margin:5px 0;padding:7px"><div style="display:flex;gap:8px;align-items:center"><img alt="" src="${PetArt.portrait(id, 'pet', 48, 10).toDataURL()}" width="40" height="40">
<div style="flex:1;min-width:0"><b>${esc(p[0])}</b> <small style="opacity:.7">${Pets.RARN[p[1]]}</small>${changed(id) ? ' <small style="color:#ffd24a">modificado</small>' : ''}<br><small style="color:#9ff0b6">Nível 30: ${esc(Pets.phrases(p[2]))}</small></div>${ed ? '' : btn('edit', 'Editar', '#2980b9')}</div>${ed ? form(p[2]) : ''}</div>`;
        }).join(''); if (open) preview();
    }
    function form(st) {
        return `<div id="pa-form" style="margin-top:8px"><div style="font-size:.72rem;color:#bdc3c7;margin-bottom:4px">Quanto ele dá no nível 30, em %. Vazio ou 0 = não dá.</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:6px">${D.STAT_IDS.map((k) => `<label style="font-size:.72rem">${D.STATS[k][1]}<input class="dev-input" data-st="${k}" type="number" inputmode="decimal" min="0" max="${D.STATS[k][2]}" step="0.1" value="${st[k] || ''}" placeholder="0 a ${D.STATS[k][2]}"></label>`).join('')}</div>
<div id="pa-prev" style="margin:8px 0;font-size:.72rem;line-height:1.5"></div><div style="display:flex;gap:6px;flex-wrap:wrap">${btn('save', 'Salvar', '#27ae60')}${btn('cancel', 'Cancelar', '#555')}${changed(open) ? btn('reset', 'Voltar ao original', '#a8741a') : ''}</div></div>`;
    }
    const read = () => { const o = {}; document.querySelectorAll('#pa-form [data-st]').forEach((i) => { o[i.dataset.st] = i.value.replace(',', '.'); }); return D.cleanStats(o); };
    function preview() {
        const el = $('pa-prev'); if (!el) return; const st = read();
        el.innerHTML = [1, 10, 20, 30].map((l) => `<div><b>Nível ${l}:</b> ${esc(Pets.phrases(D.statsAt(st, l)))}</div>`).join('') + (Pets.petRide(open) ? `<div><b>Montado:</b> esses bônus do nível 30 x${String(Pets.PM_MUL).replace('.', ',')}, mais a velocidade da montaria</div>` : '');
    }
    async function send(body, msg) {
        if (busy) return; busy = true; let r = null; try { r = await api('/admin/pets', body); } catch (e) { } busy = false;
        if (r && r.ok) { window.EventToggles = r.toggles; open = ''; render(); status(msg, '#2ecc71'); } else status((r && r.error) || 'Falha de conexão.', '#e74c3c');
    }
    function onClick(e) {
        const b = e.target.closest('[data-pa]'), row = e.target.closest('[data-id]'); if (!b || !row) return; const id = row.dataset.id, a = b.dataset.pa, n = Pets.PETS[id][0];
        if (a === 'edit') { open = id; status(''); render(); } else if (a === 'cancel') { open = ''; render(); }
        else if (a === 'save') send({ id, st: read() }, n + ' salvo. Já vale para todos os jogadores.'); else if (a === 'reset') send({ id, reset: true }, n + ' voltou ao original.');
    }
    window.PetsAdmin = { init, render };
})();
