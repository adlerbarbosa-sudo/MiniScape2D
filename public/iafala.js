/* Conversa com IA no NPC (servidor: iafala.js). Só aparece se o servidor disser que está ligada. A IA só escreve a fala; o botão sugerido abre uma tela que o jogo já tem. */
(() => {
    'use strict';
    const $ = (i) => document.getElementById(i); let on = false, busy = false, npc = '';
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
    const go = { cardapio: () => { const s = $('vv-shop'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, quadro: () => { if (window.Vivo) Vivo.board(); } };
    function box() {
        let b = $('ia-box'); if (b) return b; const d = $('npc-dialog'); if (!d) return null; b = el('div'); b.id = 'ia-box';
        const log = el('div', 'ia-log'), f = el('form', 'ia-f'), i = el('input'), s = el('button', '', 'Falar'); log.id = 'ia-log'; log.setAttribute('aria-live', 'polite'); i.id = 'ia-in'; i.maxLength = 160; i.autocomplete = 'off'; i.placeholder = 'Pergunte alguma coisa...'; s.type = 'submit';
        for (const k of ['keydown', 'keyup', 'keypress']) i.addEventListener(k, (e) => e.stopPropagation()); f.append(i, s); f.onsubmit = (e) => { e.preventDefault(); send(i.value); };
        b.append(log, f, el('p', 'ia-n', 'Falas escritas por inteligência artificial. Pode errar. Não conte seus dados.')); d.after(b); return b;
    }
    function line(c, x) { const l = $('ia-log'), e = el('div', 'ia-' + c, x); l.append(e); while (l.children.length > 24) l.firstChild.remove(); l.scrollTop = 1e6; return e; }
    async function send(t) {
        t = String(t).trim(); if (!t || busy) return; busy = true; const i = $('ia-in'); i.value = ''; i.disabled = true; line('eu', t); const w = line('npc ia-w', '...');
        try {
            const h = { 'Content-Type': 'application/json' }; if (typeof authToken !== 'undefined' && authToken) h.Authorization = 'Bearer ' + authToken; const r = await (await fetch(API_BASE + '/ia/fala', { method: 'POST', headers: h, body: JSON.stringify({ npc, texto: t }) })).json();
            w.classList.remove('ia-w'); if (!r.ok) { w.textContent = r.error || r.erro || 'Agora não.'; } else { w.textContent = r.fala; if (r.fora) w.classList.add('ia-fora'); if (r.rotulo && go[r.botao]) { const b = el('button', 'ia-b', r.rotulo); b.type = 'button'; b.onclick = go[r.botao]; w.append(b); } }
        } catch (e) { w.classList.remove('ia-w'); w.textContent = 'Não ouvi direito. Tente de novo.'; }
        busy = false; i.disabled = false; $('ia-log').scrollTop = 1e6; if (!document.documentElement.classList.contains('touch')) i.focus();
    }
    window.addEventListener('load', () => setTimeout(async () => {
        try { on = (await (await fetch(API_BASE + '/ia')).json()).on; } catch (e) { } if (!on) return; const os = window.openShop; if (typeof os !== 'function') return;
        window.openShop = function (d) { const r = os.apply(this, arguments); const old = $('ia-box'); if (old) old.remove(); npc = ''; if (d && d === npcDB.barkeep_npc && window.Vivo && Vivo.on() && (currentMap === 'lumbridge' || /^taverna/.test(currentMap))) { npc = 'taverneiro'; box(); } return r; };
        const c = el('style'); c.textContent = '#ia-box{margin:8px 0 12px;text-align:left}.ia-log{display:flex;flex-direction:column;gap:7px;max-height:250px;overflow:auto;padding:2px}.ia-log:empty{display:none}.ia-eu,.ia-npc{max-width:86%;padding:8px 11px;border-radius:12px;font-size:.88rem;line-height:1.4}.ia-eu{align-self:flex-end;background:#3b5a72;color:#eef6ff;border-bottom-right-radius:3px}.ia-npc{align-self:flex-start;background:#4a3420;color:#f6e6c4;border:1px solid #7a5a30;border-bottom-left-radius:3px}.ia-fora{background:#2c3a44;border-color:#5b7a8c;color:#e6f1f7}.ia-w{animation:iaw 1s infinite alternate}@keyframes iaw{to{opacity:.35}}.ia-b{display:block;margin-top:7px;padding:6px 12px;min-height:34px;border-radius:999px;border:1px solid #c9a24a;background:#2a1c10;color:#ffd98a;font:inherit;cursor:pointer}.ia-f{display:flex;gap:6px;margin-top:8px}.ia-f input{flex:1;min-width:0;padding:9px 11px;border-radius:10px;border:1px solid #6a4c22;background:#1c130b;color:#f6e6c4;font:inherit;font-size:16px}.ia-f button{padding:0 16px;min-height:42px;border-radius:10px;border:1px solid #c9a24a;background:#8a5a1e;color:#fff3d6;font:inherit;cursor:pointer}.ia-n{margin:6px 0 0;font-size:.72rem;opacity:.75}'; document.head.append(c);
    }, 60));
})();
