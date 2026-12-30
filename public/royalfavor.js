/* MiniScape 2D — FAVORES DO REI no jogo: aba "Favor do Rei" do Diário, conversa com o Rei, marcador da prova na tela, vitrines da sala do tesouro e trava do porão.
   Quem decide tudo é royalfavor.js no servidor; aqui só se mostra o estado (GET /api/royal) e se pedem ações (POST /api/royal).
   O estado é buscado de novo quando a assinatura `rv` do sync muda. Dados das relíquias: royalitems.js.
   Para outros módulos: RoyalFavor.hasVault() (acesso ao porão, resposta na hora), RoyalFavor.state(), RoyalFavor.refresh(). */
(function () {
    'use strict';
    const RY = window.ROYAL; if (!RY) return;
    const $ = (id) => document.getElementById(id), KING = 'npc_rei', GOLD = '#ffd24a', BAD = '#e74c3c', GOOD = '#2ecc71';
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fn = (n) => (window.fmtNum ? fmtNum(n) : String(n));
    const say = (t, c) => { try { setActionText(t, c || GOLD); } catch (e) { } };
    const inGame = () => { try { return typeof player !== 'undefined' && !!player && !!currentUser && $('login-overlay').style.display === 'none'; } catch (e) { return false; } };
    const online = () => { try { return !isOfflineMode && !!authToken; } catch (e) { return false; } };
    const inCastle = () => RY.CASTLE_RE.test(typeof currentMap !== 'undefined' ? currentMap : '');
    let st = null, off = 0, rv = '', who = '', loading = false, again = false, busy = false, kingOpen = false;
    const now = () => Date.now() + off;

    function merge() { Object.keys(RY.ITEMS).forEach((k) => { if (!itemDB[k]) { itemDB[k] = Object.assign({}, RY.ITEMS[k], { req: Object.assign({}, RY.ITEMS[k].req) }); try { if (window.Content && Content.mark) Content.mark(); } catch (e) { } } }); }
    const isRelic = (it) => { const n = typeof it === 'string' ? it : it && it.name; return !!n && Object.prototype.hasOwnProperty.call(RY.ITEMS, n); };
    const hasVault = () => { try { if (userRole === 'admin') return true; } catch (e) { } return !!(st && st.vault); };

    /* ---------- estado ---------- */
    function take(r) {
        const old = st; st = r; off = r.now - Date.now(); if (r.sig) rv = r.sig;
        if (old && r.favors > old.favors) { const w = (x) => x.events.filter((e) => e.me && e.me.won).length; ceremony('Favor do Rei', (w(r) > w(old) ? 'Você venceu todas as provas.' : 'O Rei reconhece o seu valor.') + ' Vá ao castelo e peça a sua recompensa.', null); }
        else if (old) { const a = live(old), b = live(r); if (a && b && a.e.id === b.e.id && b.e.me.i > a.e.me.i) { banner('Prova vencida', 'Próxima: ' + b.t.title); sound('quest'); } }
        proclaim(r); refreshViews();
    }
    async function load() {
        if (!online()) return; if (loading) { again = true; return; } loading = true;
        try { const r = await api('/royal'); if (r && r.ok) take(r); } catch (e) { } loading = false; if (again) { again = false; load(); }
    }
    function onSync(d) { if (who !== currentUser) { who = currentUser; st = null; rv = ''; } if (d.rv && d.rv !== rv) { rv = d.rv; load(); } if (d.deny && !hasVault()) kick(); }
    async function act(body) {
        if (busy) return null; busy = true; let r = null; try { r = await api('/royal', body); } catch (e) { } busy = false;
        if (r && r.ok) take(r); else say((r && r.error) || 'Sem conexão. Tente de novo.', BAD); return r && r.ok ? r : null;
    }
    const sound = (k) => { try { Sfx.play(k); } catch (e) { } };
    function refreshViews() { hud(); kingCard(); try { if (window.Hub) Hub.refresh(); } catch (e) { } }

    /* ---------- provas ---------- */
    const need = (t) => (t.k === 'tour' ? t.maps.length : t.n);
    const mob = (k) => (npcDB[k] && npcDB[k].name) || k, mapN = (k) => (gameMaps[k] && gameMaps[k].name) || k, itemN = (k) => (window.TT ? TT(esc(k)) : esc(k));
    function live(s) { s = s || st; if (!s) return null; const e = s.events.find((x) => x.open && x.me && !x.me.won); return e ? { e, t: e.trials[e.me.i] } : null; }
    function goal(t) { return t.k === 'hunt' ? 'Derrote ' + fn(t.n) + '× ' + esc(mob(t.species)) + (t.where ? ' <i>(' + esc(t.where) + ')</i>' : '') : t.k === 'deliver' ? 'Entregue ao Rei ' + fn(t.n) + '× ' + itemN(t.item) : 'Passe, nesta ordem, por: ' + t.maps.map((m) => esc(mapN(m))).join(' → '); }
    const rules = (t) => [t.mins ? 'em até ' + t.mins + ' min' : '', t.alive ? 'sem cair' : ''].filter(Boolean).join(', ');
    const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const leftMs = (e, t) => (t.mins && e.me.at ? e.me.at + t.mins * 60000 - now() : 0);
    const until = (end) => { const m = Math.max(0, Math.floor((end - now()) / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + (m % 60) + 'min' : m + ' min'; };

    /* ---------- aba do Diário ---------- */
    function trialRow(e, t, i) {
        const me = e.me, cur = e.open && me && !me.won && me.i === i, done = me && (me.won || i < me.i), run = cur && (!t.mins || me.at), p = done ? need(t) : cur ? me.p : 0; let act = '';
        if (done) act = '<span class="rf-ok">✔</span>';
        else if (cur && t.k === 'deliver') act = '<button class="hb go" data-rf="deliver" data-id="' + esc(e.id) + '"' + (inCastle() && getInvCount(t.item) >= t.n ? '' : ' disabled') + '>Entregar</button>';
        else if (cur && t.mins && !me.at) act = '<button class="hb go" data-rf="start" data-id="' + esc(e.id) + '">Começar</button>';
        else if (cur && t.mins) act = '<b class="rf-clock" data-rfclock="1">' + clock(leftMs(e, t)) + '</b><button class="hb" data-rf="giveup" data-id="' + esc(e.id) + '">Desistir</button>';
        const have = cur && t.k === 'deliver' ? Math.min(t.n, getInvCount(t.item)) : p, next = run && t.k === 'tour' ? '<small>Agora vá para <b>' + esc(mapN(t.maps[me.p])) + '</b></small>' : '';
        return '<div class="rf-trial' + (done ? ' done' : cur ? ' cur' : '') + '"><i class="rf-n">' + (i + 1) + '</i><div class="g"><b>' + esc(t.title) + '</b><small>' + goal(t) + (rules(t) ? ' <span class="rf-rule">' + rules(t) + '</span>' : '') + '</small>' + next +
            (cur ? '<div class="hub-bar"><i style="width:' + Math.min(100, Math.round(have / need(t) * 100)) + '%"></i></div><small>' + fn(have) + '/' + fn(need(t)) + (t.k === 'deliver' && !inCastle() ? ' · leve ao Rei, no castelo' : '') + '</small>' : '') + '</div><div class="rf-act">' + act + '</div></div>';
    }
    function eventHtml(e) {
        const me = e.me; let foot = '';
        if (me && me.won) foot = '<div class="rf-won">Você venceu este desafio e ganhou um Favor do Rei.</div>';
        else if (!e.open) foot = '<div class="rf-off">Este desafio terminou.</div>';
        else if (!me) foot = st.level < e.lvl ? '<div class="rf-off">Exige nível de combate ' + e.lvl + '. O seu é ' + st.level + '.</div>' : inCastle() ? '<button class="hb go rf-big" data-rf="join" data-id="' + esc(e.id) + '">Aceitar o desafio</button>' : '<div class="rf-off">Para aceitar, fale com o Rei no salão do trono de Vila Real.</div>';
        return '<div class="rf-ev"><div class="rf-h"><div><b>' + esc(e.name) + '</b><small>' + RY.TIERS[e.tier] + ' · nível de combate ' + e.lvl + '+</small></div><div class="rf-r">' + (e.open ? '<b>' + e.left + '</b> favor' + (e.left > 1 ? 'es' : '') + ' em jogo' + (e.end ? '<small>termina em ' + until(e.end) + '</small>' : '') : '<small>encerrado</small>') + '</div></div>' +
            (e.desc ? '<p>' + esc(e.desc) + '</p>' : '') + e.trials.map((t, i) => trialRow(e, t, i)).join('') + foot + '<small class="rf-st">' + (e.rivals ? e.rivals + ' na disputa' : 'Ninguém aceitou ainda') + (e.winners.length ? ' · venceram: ' + e.winners.map(esc).join(', ') : '') + (me && me.tries ? ' · suas tentativas perdidas: ' + me.tries : '') + '</small></div>';
    }
    function html() {
        if (!online()) return '<i>O Rei só recebe quem está conectado ao reino.</i>'; if (!st) { load(); return '<i>Procurando o arauto...</i>'; }
        let h = '<div class="rf-purse' + (st.favors ? ' has' : '') + '"><span class="rf-seal">♛</span><div><b>' + (st.favors ? 'Você tem ' + st.favors + ' Favor' + (st.favors > 1 ? 'es' : '') + ' do Rei' : 'Você não tem nenhum Favor do Rei') + '</b><small>Vale uma relíquia da sala do tesouro ou a chave do porão do castelo.</small></div>' + (st.favors && !st.vault ? '<button class="hb" data-rf="vault">Pedir o porão</button>' : '') + '</div>';
        h += (window.Rei ? Rei.html() : '') + (window.Rei ? '<h4 class="rf-t">Desafio aberto pelo Rei</h4>' : ''); h += st.events.length ? st.events.map(eventHtml).join('') : '<div class="rf-off" style="margin:12px 0">O Rei não abriu nenhum desafio agora. Quando abrir, o arauto avisa o reino inteiro.</div>';
        return h + '<h4 class="rf-t">Relíquias do tesouro real</h4><div class="rf-grid">' + Object.keys(RY.RELICS).map((id) => '<button class="rf-cell' + (st.taken.includes(id) ? ' got' : '') + '" data-rf="relic" data-relic="' + id + '" title="' + esc(RY.RELICS[id].item) + '">' + Icons.html(RY.RELICS[id].item, 44) + '</button>').join('') + '</div>';
    }
    async function click(el) {
        const d = el.dataset, a = d.rf; if (a && a.startsWith('rei:')) return Rei.click(el);   // missões do Rei (rei.js)
        if (a === 'relic') return showRelic(d.relic);
        if (a === 'open') { if (window.Hub) Hub.open('favor'); return; }
        if (a === 'vault') return askVault();
        if (a === 'join') { const r = await act({ a: 'join', id: d.id }); if (r) { sound('accept'); banner('Desafio aceito', 'Vença todas as provas antes dos outros.'); } return; }
        if (a === 'start') { const r = await act({ a: 'start', id: d.id }); if (r) { sound('accept'); const l = live(); if (l) banner(l.t.title, 'O tempo está correndo: ' + l.t.mins + ' min.'); } return; }
        if (a === 'giveup') { if (await gameConfirm('Desistir desta tentativa? A prova volta ao começo.', { ok: 'Desistir', danger: true })) act({ a: 'giveup', id: d.id }); return; }
        if (a === 'deliver') {
            const l = live(); if (!l || l.t.k !== 'deliver') return; if (!await gameConfirm('Entregar ' + fn(l.t.n) + '× ' + (window.TT ? TT(l.t.item) : l.t.item) + ' ao Rei? Os itens não voltam.', { ok: 'Entregar' })) return;
            try { await saveDataNow(); } catch (e) { } const r = await act({ a: 'deliver', id: d.id }); if (r && r.take) { try { removeInvItem(r.take.item, r.take.qty); updateUI(); saveDataLogic(); } catch (e) { } }
        }
    }
    async function askVault() {
        if (!inCastle()) return say('Peça ao Rei, no salão do trono.', BAD);
        if (!await gameConfirm('Gastar um Favor do Rei para abrir o porão do castelo? O acesso fica com você para sempre, mas este favor não poderá mais virar uma relíquia.', { title: 'O porão do castelo', ok: 'Pedir a chave' })) return;
        const r = await act({ a: 'vault' }); if (r) ceremony('A chave do porão', 'O guarda vai deixar você passar. O que dorme lá embaixo é mais antigo que o castelo.', null);
    }

    /* ---------- o Rei ---------- */
    function kingCard() {
        const q = $('npc-quests') || $('npc-dialog'); let h = $('npc-royal'); if (!q) return;
        if (!kingOpen || !online() || !st) { if (h) h.innerHTML = ''; return; }
        if (!h) { h = document.createElement('div'); h.id = 'npc-royal'; h.addEventListener('click', (e) => { const b = e.target.closest('[data-rf]'); if (b) click(b); }); } if (h.previousElementSibling !== q) q.insertAdjacentElement('afterend', h);
        const ev = st.events.filter((e) => e.open), l = live(); let t = 'Hoje não procuro um campeão. Quando eu precisar de um, o reino inteiro vai ouvir.';
        if (st.favors) t = 'Você fez o que ninguém mais fez. Escolha uma relíquia na sala do tesouro ou peça a chave do porão.'; else if (l) t = 'Você ainda está sendo provado. Volte quando terminar: ' + l.t.title + '.'; else if (ev.some((e) => !e.me)) t = 'Procuro alguém digno de um favor meu. As provas são cruéis, e só os primeiros a vencer serão atendidos.';
        const rk = window.Rei ? Rei.king() : '', s = '<h4 class="qh">Favor do Rei</h4><div class="qcard rf-king">' + (rk && !st.favors && !l ? '' : '<div class="qi">' + esc(t) + '</div>') + (st.favors ? '<div class="qo">Favores guardados: ' + st.favors + '</div>' : '') + rk + '<button class="shop-btn" data-rf="open">' + (ev.length ? 'Ver o desafio' : 'Ver as relíquias') + '</button>' + (st.favors && !st.vault ? '<button class="shop-btn" data-rf="vault">Pedir a chave do porão</button>' : '') + '</div>';
        if (h._s !== s) { h._s = s; h.innerHTML = s; } else if (!h.innerHTML) h.innerHTML = s;
    }

    /* ---------- vitrines ---------- */
    const STAT = { bonusDmg: 'Dano', defBonus: 'Defesa' };
    function statList(it) {
        const L = (window.Stats && Stats.LABEL) || {}, F = (window.Stats && Stats.FMT) || {}, o = []; if (it.bonusDmg) o.push([STAT.bonusDmg, '+' + it.bonusDmg]); if (it.defBonus) o.push([STAT.defBonus, '+' + it.defBonus]);
        ['crit', 'critDmg', 'moveSpd', 'atkSpd', 'lifesteal', 'luck', 'dr', 'spellDmg', 'save', 'cdr'].forEach((k) => { if (it[k]) o.push([L[k] || k, F[k] ? F[k](it[k]) : '+' + it[k]]); }); return o;
    }
    function showRelic(id) {
        const r = RY.RELICS[id]; if (!r) return; const it = itemDB[r.item] || RY.ITEMS[r.item], got = !!(st && st.taken.includes(id)), can = !!(st && st.favors && !got), rq = window.Econ ? Econ.reqOf(it, itemDB) : it.req;
        openModal('<div id="rf-case"><div class="rf-glass"><i class="rf-rays"></i>' + Icons.html(r.item, 128) + '</div><h3>' + esc(r.item) + '</h3><p class="rf-lore">' + esc(r.lore) + '</p><p class="rf-short">' + esc(r.short) + '</p><div class="rf-stats">' + statList(it).map((s) => '<span>' + esc(s[0]) + ' <b>' + esc(s[1]) + '</b></span>').join('') + '</div>' +
            (rq && rq.lvl > 1 ? '<small>Para usar: ' + esc(window.Econ ? Econ.skillName(rq.skill) : rq.skill) + ' ' + rq.lvl + '</small>' : '') + '<div class="rf-note">' + (got ? 'Você já levou esta relíquia.' : !can ? 'Protegida pela Coroa. Só quem tem um Favor do Rei pode levar.' : !inCastle() ? 'Vá até a sala do tesouro para levar esta relíquia.' : 'O guarda abre a vitrine e espera a sua escolha.') + '</div>' +
            '<div class="rf-btns"><button class="hb" data-x="1">Fechar</button>' + (can && inCastle() ? '<button class="hb go" data-t="1">Usar meu favor e levar</button>' : '') + '</div></div>');
        const b = $('custom-modal-box'); b.dataset.social = '0'; b.dataset.hub = ''; b.style.cssText = 'width:min(94vw,430px)';
        b.onclick = async (e) => {
            if (!$('rf-case')) return; const q = e.target.closest('button'); if (!q) return; if (q.dataset.x) return closeModal();
            if (!await gameConfirm('Levar ' + r.item + '? Isso gasta um Favor do Rei e não dá para trocar depois. A relíquia é só sua: não pode ser vendida nem trocada.', { title: 'A sua escolha', ok: 'Levar' })) return;
            const k = await act({ a: 'take', relic: id }); if (!k) return; closeModal(); ceremony(r.item, 'A relíquia agora é sua. Ela chega pelo correio.', r.item); try { if (window.Hub && Hub.claimMail) await Hub.claimMail(); } catch (er) { }
        };
    }
    function nearRelic() {
        const m = typeof gameMaps !== 'undefined' && gameMaps[currentMap]; if (!m || !m.entities || !inCastle()) return null; let b = null, bd = 95;
        for (const o of m.entities) { if (!o || !o.relic || o.active === false || !RY.RELICS[o.relic]) continue; const d = Math.hypot(player.x - o.x - (o.w || 40) / 2, (player.y - o.y - (o.h || 40)) * 0.9); if (d < bd) { bd = d; b = o; } } return b;
    }

    /* ---------- na tela: prova em andamento e botão da vitrine ---------- */
    let box = null, chip = null, sig = '';
    function mk(id, tag) { const e = document.createElement(tag); e.id = id; e.style.display = 'none'; ($('game-container') || document.body).appendChild(e); return e; }
    function hud() {
        if (!box) { box = mk('royal-hud', 'button'); box.onclick = () => { if (window.Hub) Hub.open('favor'); }; chip = mk('royal-chip', 'button'); chip.onclick = () => { if (chip._r) showRelic(chip._r); }; }
        const on = inGame() && online(), l = on ? live() : null, dev = typeof isDevBuildMode !== 'undefined' && isDevBuildMode;
        if (!l || dev) { box.style.display = 'none'; sig = ''; } else {
            const t = l.t, me = l.e.me, ms = leftMs(l.e, t); if (t.mins && me.at && ms <= 0 && !loading) load();
            const p = t.k === 'deliver' ? Math.min(t.n, getInvCount(t.item)) : me.p, s = '<span>♛ ' + esc(t.title) + '</span><b>' + (t.mins && !me.at ? 'toque para começar' : fn(p) + '/' + fn(need(t))) + '</b>' + (t.mins && me.at ? '<em class="' + (ms < 60000 ? 'low' : '') + '">' + clock(ms) + '</em>' : '') + (t.k === 'tour' && me.at ? '<small>' + esc(mapN(t.maps[me.p])) + '</small>' : '');
            if (s !== sig) { sig = s; box.innerHTML = s; } box.style.display = '';
        }
        const r = on && !dev ? nearRelic() : null; chip._r = r ? r.relic : null; if (r) { const s = 'Examinar: ' + RY.RELICS[r.relic].item; if (chip.textContent !== s) chip.textContent = s; } chip.style.display = r ? '' : 'none';
        document.querySelectorAll('[data-rfclock]').forEach((c) => { if (l) c.textContent = clock(leftMs(l.e, l.t)); });
    }

    /* ---------- porão ---------- */
    let toldAt = 0;
    function refuse() { const n = Date.now(); if (n - toldAt > 3500) { toldAt = n; say('"Alto! O porão só se abre para quem recebeu esse favor do Rei."', '#e67e22'); sound('error'); } }
    function kick() { if (currentMap !== RY.VAULT_MAP) return; const m = gameMaps.castelo_real || gameMaps.lumbridge, s = (m && m.spawn) || { x: 400, y: 300 }; _switch(gameMaps.castelo_real ? 'castelo_real' : 'lumbridge', s.x, s.y); refuse(); }
    let _switch = null;

    /* ---------- festa ---------- */
    function banner(a, b) { let e = $('royal-ban'); if (!e) { e = document.createElement('div'); e.id = 'royal-ban'; document.body.appendChild(e); } e.innerHTML = '<div><small>♛</small><b>' + esc(a) + '</b><span>' + esc(b) + '</span></div>'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
    function proclaim(r) {   // desafio novo: o arauto aparece uma vez por desafio
        const e = r.events.find((x) => x.open && !x.me); if (!e || !inGame()) return; const k = 'ms_royal_' + currentUser; let seen = ''; try { seen = localStorage.getItem(k) || ''; } catch (er) { } if (seen === e.id) return; try { localStorage.setItem(k, e.id); } catch (er) { }
        banner('O Rei oferece um favor', e.name + '. Procure-o no salão do trono.'); sound('quest');
    }
    function ceremony(title, text, item) {
        const o = document.createElement('div'); o.id = 'royal-fest'; o.innerHTML = '<canvas></canvas><div class="rf-fest"><i class="rf-rays"></i>' + (item && item.html ? item.html : item ? Icons.html(item, 160) : '<span class="rf-crown">♛</span>') + '<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><button class="hb go">Continuar</button></div>';
        const old = $('royal-fest'); if (old) old.remove(); document.body.appendChild(o); sound('quest');
        const c = o.querySelector('canvas'), W = c.width = Math.min(900, innerWidth), H = c.height = Math.round(W * innerHeight / innerWidth), g = c.getContext('2d'), P = [], COL = ['#ffd24a', '#fff3b8', '#e0384a', '#c58bff', '#ffffff']; let t0 = performance.now(), last = t0;
        const burst = (n, x, y, v) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = v * (0.3 + Math.random() * 0.7); P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.4, l: 1.2 + Math.random() * 1.6, t: 0, c: COL[i % COL.length], s: 2 + (i % 3), r: Math.random() * 6 }); } };
        burst(120, W / 2, H * 0.42, W * 0.5); let n = 0;
        const end = () => { document.removeEventListener('keydown', key, true); o.remove(); }, key = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); end(); } }; o.querySelector('button').onclick = end; document.addEventListener('keydown', key, true);
        (function step(t) {
            if (!o.isConnected) return; const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; if (n < 5 && t - t0 > 500 * (n + 1)) { n++; burst(50, W * (0.2 + Math.random() * 0.6), H * (0.2 + Math.random() * 0.3), W * 0.3); }
            g.clearRect(0, 0, W, H); for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t > p.l) { P.splice(i, 1); continue; } p.vx *= 1 - dt * 1.4; p.vy += dt * H * 0.35; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = Math.min(1, (p.l - p.t) * 2); g.fillStyle = p.c; const w = p.s * Math.abs(Math.cos(p.r + p.t * 7)) + 1; g.fillRect(Math.round(p.x), Math.round(p.y), w, p.s + 1); }
            g.globalAlpha = 1; if (P.length || n < 5) requestAnimationFrame(step);
        })(t0);
    }

    function css() {
        const s = document.createElement('style'); s.id = 'royal-css'; s.textContent = `
        .rf-purse{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid #6a4c22;background:rgba(0,0,0,.25);margin-bottom:8px}.rf-purse div{flex:1;min-width:0}.rf-purse small{display:block;opacity:.8;font-size:.74rem}.rf-purse.has{border-color:#ffd24a;background:linear-gradient(100deg,#5a1626,#7a2a1e 60%,#6a4a12)}
        .rf-seal{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-size:1.4rem;color:#8a7a5a;background:#2a1c10;border:2px solid #6a4c22}.has .rf-seal{color:#5a1020;background:radial-gradient(circle at 35% 30%,#fff3b8,#ffd24a 45%,#a8741a);border-color:#fff0b0;box-shadow:0 0 14px #ffd24a88}
        .rf-ev{border:1px solid #a87a2a;border-radius:12px;padding:10px;margin:8px 0;background:linear-gradient(#3a1620,#24120c)}.rf-h{display:flex;gap:10px;justify-content:space-between}.rf-h b{font-size:1rem;color:#ffd98a}.rf-h small{display:block;font-size:.72rem;opacity:.8}.rf-r{text-align:right;font-size:.8rem;white-space:nowrap}.rf-ev p{margin:6px 0;font-size:.8rem;opacity:.9}.rf-st{display:block;margin-top:8px;font-size:.72rem;opacity:.75}
        .rf-trial{display:flex;align-items:center;gap:8px;padding:6px 8px;margin:4px 0;border-radius:8px;background:rgba(255,255,255,.04);border:1px solid rgba(232,196,105,.14);font-size:.8rem;opacity:.72}.rf-trial .g{flex:1;min-width:0}.rf-trial small{display:block;font-size:.75rem;line-height:1.35}.rf-trial.cur{opacity:1;border-color:#e8c469;background:rgba(232,196,105,.12)}.rf-trial.done{opacity:.85;border-color:#4caf6a}
        .rf-n{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font:700 .78rem sans-serif;background:#2a1c10;border:1px solid #6a4c22}.cur .rf-n{background:#e8c469;color:#2a1808}.done .rf-n{background:#2f7a44}.rf-rule{display:inline-block;padding:0 6px;border-radius:8px;background:#7a1f1f;color:#ffe0d0;font-size:.7rem;white-space:nowrap}.rf-act{display:flex;flex-direction:column;align-items:center;gap:4px}.rf-ok{color:#7bd68f;font-size:1.1rem}.rf-clock{font:700 1rem monospace;color:#ffd24a}
        .rf-big{display:block;width:100%;padding:9px;font-size:.88rem;margin-top:8px}.rf-off{font-size:.8rem;opacity:.85;text-align:center;padding:6px}.rf-won{text-align:center;color:#ffd98a;font-weight:700;padding:6px;font-size:.84rem}.rf-t{margin:14px 0 6px;color:#e8c469}
        .rf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:6px}.rf-cell{cursor:pointer;aspect-ratio:1;display:grid;place-items:center;border-radius:10px;border:1px solid #8a6420;background:radial-gradient(circle at 50% 35%,#6a2036,#2a0f1a)}.rf-cell:hover{border-color:#ffd98a;filter:brightness(1.2)}.rf-cell.got{border-color:#7bd68f;box-shadow:inset 0 0 0 1px #7bd68f}.rf-cell img,#rf-case img,.rf-fest img{image-rendering:pixelated}
        .rf-king .shop-btn{margin-top:5px}
        #rf-case{text-align:center}#rf-case h3{margin:8px 0 4px;color:#ffd98a;font-size:1.2rem}.rf-lore{margin:4px 0;font-style:italic;font-size:.86rem;line-height:1.45}.rf-short{margin:4px 0;font-size:.8rem;opacity:.8}.rf-stats{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin:8px 0}.rf-stats span{padding:2px 8px;border-radius:8px;background:rgba(0,0,0,.35);border:1px solid #6a4c22;font-size:.76rem}.rf-stats b{color:#8fe0a0}.rf-note{margin:10px 0;font-size:.82rem;color:#ffcf8a}.rf-btns{display:flex;gap:8px;justify-content:center}.rf-btns .hb{padding:8px 14px;font-size:.82rem}
        .rf-glass{position:relative;height:172px;border-radius:12px;overflow:hidden;display:grid;place-items:center;border:2px solid #c9a24a;background:radial-gradient(circle at 50% 42%,#8a2a48,#3a1020 62%,#1c0810);box-shadow:inset 0 0 0 2px #2a1408,inset 0 -26px 30px #0008}.rf-glass img{position:relative;filter:drop-shadow(0 8px 6px #0009);animation:rfFloat 3.4s ease-in-out infinite}
        .rf-rays{position:absolute;left:50%;top:44%;width:460px;height:460px;margin:-230px;border-radius:50%;background:repeating-conic-gradient(#ffe27a30 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 12%,transparent 62%);mask:radial-gradient(circle,#000 12%,transparent 62%);animation:rfSpin 26s linear infinite;pointer-events:none}
        @keyframes rfSpin{to{transform:rotate(360deg)}}@keyframes rfFloat{50%{transform:translateY(-6px)}}
        #royal-hud{position:absolute;left:50%;top:104px;transform:translateX(-50%);z-index:58;display:flex;align-items:center;gap:8px;max-width:92%;padding:4px 14px;border-radius:999px;border:1px solid #ffd24a;background:linear-gradient(#5a1626ee,#2e0c14ee);color:#ffe9b8;font:600 .76rem sans-serif;white-space:nowrap;cursor:pointer;box-shadow:0 2px 10px #0008}#royal-hud em{font:700 .9rem monospace;color:#ffd24a}#royal-hud em.low{color:#ff6a4a}#royal-hud small{opacity:.85}
        #royal-chip{position:absolute;left:50%;bottom:150px;transform:translateX(-50%);z-index:58;padding:8px 18px;border-radius:999px;border:2px solid #ffd24a;background:linear-gradient(#7a2036,#3a0f1a);color:#ffe9b8;font:700 .84rem sans-serif;cursor:pointer;box-shadow:0 3px 14px #000a}#royal-chip:hover{filter:brightness(1.2)}html:not(.touch) :is(#royal-hud,#royal-chip){zoom:var(--ui)}html.touch #royal-hud{top:62px;font-size:.62rem;padding:2px 10px;gap:6px;max-width:60vw;overflow:hidden}html.touch #royal-chip{bottom:auto;top:92px;font-size:.72rem;padding:7px 14px}
        #royal-ban{position:fixed;left:0;right:0;top:22%;z-index:9000;pointer-events:none;opacity:0;text-align:center}#royal-ban div{display:inline-block;min-width:min(86vw,520px);padding:12px 40px;color:#ffe9b8;background:linear-gradient(90deg,transparent,#5a1626f2 18%,#7a2036f2 50%,#5a1626f2 82%,transparent);border-top:2px solid #ffd24a;border-bottom:2px solid #ffd24a}#royal-ban small{display:block;color:#ffd24a;font-size:1.3rem;line-height:1}#royal-ban b{display:block;font:700 1.35rem var(--serif,serif)}#royal-ban span{font-size:.86rem}#royal-ban.on{animation:rfBan 5.2s ease both}@keyframes rfBan{0%{opacity:0;transform:scaleX(.3)}9%{opacity:1;transform:none}86%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-14px)}}
        #royal-fest{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;background:radial-gradient(circle at 50% 42%,#5a1626e6,#0c0408f2 70%);animation:rfIn .4s both;overflow:hidden}#royal-fest canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated}.rf-fest{position:relative;text-align:center;color:#ffe9b8;padding:20px;max-width:min(92vw,520px)}.rf-fest .rf-rays{width:900px;height:900px;margin:-450px;top:34%;left:50%}.rf-fest>:not(.rf-rays){position:relative}.rf-fest h2{font:700 2rem var(--serif,serif);margin:12px 0 6px;color:#ffd24a;text-shadow:0 2px 0 #3a0c14}.rf-fest p{margin:0 0 16px;font-size:.95rem;line-height:1.5}.rf-fest .hb{padding:9px 26px;font-size:.9rem}.rf-crown{display:block;font-size:7rem;line-height:1;color:#ffd24a;text-shadow:0 0 34px #ffb02e,0 5px 0 #8a5a14;animation:rfFloat 3s ease-in-out infinite}.rf-fest img{animation:rfFloat 3s ease-in-out infinite;filter:drop-shadow(0 0 22px #ffb02e)}@keyframes rfIn{from{opacity:0}}
        @media(prefers-reduced-motion:reduce){.rf-rays,.rf-glass img,.rf-fest img,.rf-crown{animation:none}}`; document.head.appendChild(s);
    }

    function wire() {
        css(); merge(); if (window.Vault) Vault.canEnter = (k) => k === 'porao' && hasVault();   // porta do porão (vault.js)
        const oi = window.tryInteract; window.tryInteract = function (t) { if (t && t.relic && RY.RELICS[t.relic] && t.type === 'decor') { showRelic(t.relic); return; } if (t && t.type === 'npc') { kingOpen = t.dbKey === KING; if (kingOpen && !st) load(); } const r = oi.apply(this, arguments); if (t && t.type === 'npc') kingCard(); return r; };
        _switch = window.switchMap; window.switchMap = function (m) { if (m === RY.VAULT_MAP && !hasVault()) { refuse(); return; } return _switch.apply(this, arguments); };
        const op = window.tryPickupOrInteract; window.tryPickupOrInteract = function () { const r = !player.isPerformingAction && nearRelic(); if (r) { showRelic(r.relic); return; } return op.apply(this, arguments); };
        const or = window.respawnAtVillage; window.respawnAtVillage = function () { const l = live(), run = l && l.t.alive && (l.e.me.at || (!l.t.mins && l.e.me.p)); const r = or.apply(this, arguments); if (run) act({ a: 'fall', id: l.e.id }).then((k) => { if (k) say('Você caiu e a prova voltou ao começo.', BAD); }); return r; };
        setInterval(() => { try { if (inGame() && currentMap === RY.VAULT_MAP && st && !hasVault()) kick(); hud(); } catch (e) { } }, 500);
    }
    window.addEventListener('load', wire);
    window.RoyalFavor = { merge, isRelic, hasVault, state: () => st, refresh: load, onSync, html, click, showRelic, ceremony, banner, live };
})();
