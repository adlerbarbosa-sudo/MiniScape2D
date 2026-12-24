/* VIP, trajes e Pacote Fundador, lado do navegador (as regras ficam em vippromo.js, no servidor). O login e cada save trazem o cargo atual e
   { until } ou { promo, days }, mais { founder, wear }. Aqui ficam os avisos, a janela "VIP e trajes" (Menu) e a linha de cada conta em Dev > Contas. */
(function () {
    'use strict';
    let cur = null, lastRole = '';
    const $ = (id) => document.getElementById(id), day = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const say = (text) => { try { setActionText(text, '#f1c40f'); chatMessages.push({ sender: 'Sistema', msg: text, color: '#f1c40f' }); updateChatUI(); } catch (e) { console.error(e); } };
    const vipName = (r) => (Balance.VIP[r] ? 'VIP ' + Balance.VIP[r].name : ''), pct = (r) => Math.round((Balance.VIP[r].xp - 1) * 100);
    function apply(data) {
        const before = cur, was = lastRole; cur = data.vip || null; if (data.role && userRole !== 'admin' && data.role !== 'admin') userRole = data.role; lastRole = userRole;
        const until = cur && cur.until, had = before && before.until, up = was && was !== userRole && Balance.VIP[userRole];
        if (cur && cur.founder && was && !(before && before.founder)) say('Você agora é Fundador do reino! O traje e o título são seus para sempre: veja em Menu > VIP e trajes.');
        if (until && (until !== had || up) && Balance.VIP[userRole]) say((up ? 'Você ganhou ' + vipName(userRole) + '! ' : '') + 'Seu ' + vipName(userRole) + ' (+' + pct(userRole) + '% de XP) vale até ' + day(until) + '.' + (up ? ' O traje está em Menu > VIP e trajes.' : ''));
        else if (had && !until && !Balance.VIP[userRole]) say('O prazo do seu ' + (vipName(was) || 'VIP') + ' terminou. Obrigado por jogar!');
        stamp(); if (window.refreshQuestTracker) refreshQuestTracker();
    }
    /* o próprio boneco usa o mesmo traje e brasão que o servidor mostra aos outros */
    function stamp() {
        const l = typeof player !== 'undefined' && player && player.look; if (!l) return; const w = (cur && cur.wear) || '', ok = w && Balance.canWear(w, userRole, cur.founder) ? w : '', b = Balance.perks(userRole).badge;
        if ((l.of || '') === ok && (l.bd || '') === b) return; const n = Object.assign({}, l); if (ok) n.of = ok; else delete n.of; if (b) n.bd = b; else delete n.bd; player.look = n;
    }
    /* linha extra no painel das primeiras missões */
    const hint = () => cur && cur.promo && cur.promo > Date.now() ? 'Termine as 8 até ' + day(cur.promo - 1) + ' e ganhe ' + cur.days + ' dias de VIP Lord!' : '';
    const founder = () => !!(cur && cur.founder) || userRole === 'admin';

    /* ---------- janela VIP e trajes ---------- */
    const CARDS = [   // preços aprovados: 30 dias e 90 dias (o pagamento é por fora, com o Admin)
        { id: 'nobre', role: 'vip_light', p: ['9,90', '24,90'], l: ['Brasão de prata ao lado do nome', 'Capa de Nobre'] },
        { id: 'lord', role: 'vip_full', p: ['19,90', '49,90'], l: ['Brasão de ouro ao lado do nome', 'Traje de Lord e manta na montaria', '4 emotes exclusivos'] },
        { id: 'rei', role: 'vip_rei', p: ['34,90', '89,90'], l: ['Casa inclusa', 'Coroa, manto real e manta na montaria', 'Nome brilhante e chegada anunciada no chat', '4 emotes exclusivos'] },
        { id: 'founder', l: ['Traje e título de Fundador para sempre', 'Manta exclusiva na montaria', '30 dias de VIP Rei, com casa'] }
    ];
    const CSS = `#vt{font-size:.86rem;line-height:1.4}#vt h3{margin:0 0 4px;color:#ffd24a}#vt p{margin:0 0 10px;color:#cdbb96}#vt .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
#vt .c{display:flex;flex-direction:column;background:#1c130b;border:2px solid #5a3f22;padding:8px}#vt .c.on{border-color:#ffd24a}#vt .c canvas{width:100%;height:118px;background:radial-gradient(#4a5a34,#1d2614);image-rendering:pixelated;display:block}
#vt .c b{font-size:1rem;margin-top:6px}#vt .c .pr{color:#ffe9b0}#vt .c small{color:#b9a780}#vt .c ul{margin:4px 0 8px;padding-left:16px;flex:1}#vt .c button{margin:0;padding:7px 8px;width:100%}#vt .c button:disabled{opacity:.6;cursor:default}#vt .ft{margin-top:10px;padding:8px 10px;border:2px solid #5a3f22;background:#1c130b}`;
    const views = ['front', 'side', 'back', 'side']; let raf = 0;
    const saleEnd = () => { const t = window.EventToggles && EventToggles.fundador; return Number.isFinite(t) ? t : 0; };
    function card(c) {
        const v = c.role && Balance.VIP[c.role], own = Balance.canWear(c.id, userRole, cur && cur.founder), on = !!own && player.look.of === c.id, end = saleEnd(), sold = !v && end && end < Date.now();
        const price = v ? 'R$ ' + c.p[0] + ' por 30 dias<br><small>R$ ' + c.p[1] + ' por 90 dias</small>' : sold ? 'Venda encerrada<br><small>Não volta mais</small>' : 'R$ 79,90, uma vez só<br><small>' + (end ? 'À venda até ' + day(end) : 'Por tempo limitado') + '</small>';
        const li = (v ? ['+' + pct(c.role) + '% de XP', 'Banco com ' + v.bank + ' espaços e ' + v.ads + ' anúncios no mercado'] : []).concat(c.l);
        return `<div class="c${on ? ' on' : ''}"><canvas width="340" height="236" data-of="${c.id}"></canvas><b style="color:${v ? v.color : '#7ff0dc'}">${v ? 'VIP ' + v.name : 'Pacote Fundador'}</b><span class="pr">${price}</span><ul>${li.map((x) => '<li>' + x + '</li>').join('')}</ul><button type="button" class="dev-save-btn" data-wear="${on ? '' : c.id}"${own ? '' : ' disabled'} style="background:${on ? '#6a4a22' : '#27643a'}">${on ? 'Tirar traje' : own ? 'Usar traje' : 'Fale com o Admin'}</button></div>`;
    }
    function html() {
        const v = Balance.VIP[userRole], st = userRole === 'admin' ? 'Você é Admin e pode usar todos os trajes.' : v ? 'Você é <b>VIP ' + v.name + '</b>' + (cur && cur.until ? ' até ' + day(cur.until) : '') + '.' : 'Você ainda não é VIP.';
        return `<style>${CSS}</style><div id="vt"><h3>VIP e trajes</h3><p>${st} Os trajes só mudam a aparência: sua armadura continua valendo por baixo.</p><div class="g">${CARDS.map(card).join('')}</div>
<div class="ft"><b style="color:#ffd24a">Só a casa:</b> R$ 19,90 por 30 dias ou R$ 49,90 por 90 dias. <b style="color:#ffd24a">Nobre + casa:</b> R$ 24,90 por 30 dias ou R$ 64,90 por 90 dias.<br><small style="color:#b9a780">Para comprar, fale com o Admin. Nada disso aumenta seu dano ou sua defesa.</small></div><div style="text-align:right;margin-top:10px"><button type="button" class="dev-btn" onclick="closeModal()" style="background:#5a3f22;color:#fff;border-radius:6px;padding:7px 18px">Fechar</button></div></div>`;
    }
    function draw() {
        const root = $('vt'); if (!root || !root.offsetParent) { raf = 0; return; } raf = requestAnimationFrame(draw); const t = performance.now(), view = views[Math.floor(t / 1700) % 4];
        root.querySelectorAll('canvas[data-of]').forEach((c) => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; const l = Object.assign({}, player.look || Art.defaultLook(), { of: c.dataset.of }); try { Art.drawLook(g, 170, 206, l, view, { scale: 3, t: t / 1000, equip: Object.assign({}, player.equipment, { weapon: null, shield: null }) }); } catch (e) { } });
    }
    function openShop() {
        if (typeof player === 'undefined' || !player) return; openModal(html()); const box = $('custom-modal-box'); box.style.width = 'min(94vw,900px)'; box.style.maxWidth = '94vw'; box.style.boxSizing = 'border-box';
        box.onclick = async (ev) => {
            const b = ev.target.closest('[data-wear]'); if (!b || b.disabled) return; b.disabled = true; let r = null; try { r = await api('/outfit', { k: b.dataset.wear }); } catch (e) { }
            if (!r || !r.ok) { setActionText((r && r.error) || 'Falha de conexão. Tente de novo.', '#e74c3c'); b.disabled = false; return; } cur = r.vip || null; stamp(); if ($('vt')) openShop();
        };
        if (!raf) raf = requestAnimationFrame(draw);
    }
    function menuButton() {
        const cfg = $('tab-cfg'); if (!cfg || $('btn-vip')) return; const b = document.createElement('button'); b.id = 'btn-vip'; b.type = 'button'; b.className = 'dev-save-btn'; b.style.cssText = 'background:linear-gradient(#8a6420,#5a3a10);margin-top:8px'; b.textContent = 'VIP e trajes'; b.onclick = openShop;
        const after = $('btn-look') || cfg.querySelector('button'); if (after) after.after(b); else cfg.appendChild(b);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', menuButton); else menuButton();

    /* ---------- Dev > Contas: VIP por dias e Pacote Fundador ---------- */
    function devRow(r) {
        if (r.role === 'admin') return ''; const B = 'width:auto;margin:0;padding:4px 8px;', v = Balance.VIP[r.role];
        const st = [v ? 'VIP ' + v.name + (r.until ? ' até ' + day(r.until) : ' sem prazo') : '', r.back ? 'depois volta ao ' + vipName(r.back) + (r.backUntil ? ' até ' + day(r.backUntil) : '') : '', r.founder ? 'Fundador' : ''].filter(Boolean).join(' · ');
        return `<div data-vu="${esc(r.u)}" style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-top:5px"><select class="dev-select vp-r" aria-label="VIP" style="width:auto;margin:0">${Object.keys(Balance.VIP).map((k) => `<option value="${k}"${k === r.role ? ' selected' : ''}>VIP ${Balance.VIP[k].name}</option>`).join('')}</select><select class="dev-select vp-d" aria-label="Prazo" style="width:auto;margin:0"><option value="30">30 dias</option><option value="90">90 dias</option></select><button class="dev-save-btn" style="${B}background:#27ae60" onclick="VipPromo.dev(this,'add')">Dar VIP</button><button class="dev-save-btn" style="${B}background:#1f8f80" onclick="VipPromo.dev(this,'${r.founder ? 'unfounder' : 'founder'}')">${r.founder ? 'Tirar Fundador' : 'Pacote Fundador'}</button>${st ? '<small style="flex-basis:100%;color:#d8c898">' + st + '</small>' : ''}</div>`;
    }
    async function dev(btn, a) {
        const w = btn.closest('[data-vu]'), user = w.dataset.vu, role = w.querySelector('.vp-r').value, days = +w.querySelector('.vp-d').value;
        const q = a === 'add' ? 'Dar ' + days + ' dias de ' + vipName(role) + ' para ' + user + '?' + (role === 'vip_rei' ? ' A casa vem junto pelo mesmo tempo.' : '') : a === 'founder' ? user + ' vira Fundador para sempre e ganha 30 dias de VIP Rei com casa. Confirma?' : 'Tirar o traje e o título de Fundador de ' + user + '? O VIP dele não muda.';
        if (!await gameConfirm(q, { ok: 'Confirmar' })) return; btn.disabled = true; let r = null; try { r = await api('/admin/vip', { a, user, role, days }); } catch (e) { } btn.disabled = false;
        if (!r || !r.ok) return setActionText((r && r.error) || 'Falha de conexão.', '#e74c3c'); const x = r.row; setActionText((a === 'unfounder' ? user + ' não é mais Fundador.' : user + ': ' + (a === 'founder' ? 'Fundador, ' : '') + vipName(x.role) + (x.until ? ' até ' + day(x.until) : ' sem prazo') + '.') + (r.note ? ' ' + r.note : ''), '#2ecc71'); loadDevPlayers();
    }
    window.VipPromo = { apply, hint, stamp, founder, open: openShop, devRow, dev };
})();
