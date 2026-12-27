/* MiniScape 2D — evento Invasão (cliente). O servidor (engagesrv.js e invasaosrv.js) decide a hora, o mapa, a espécie, os ids dos invasores, quem ajudou, o que sai no baú e o que se monta;
   aqui eles aparecem no mapa durante os 15 minutos do evento e somem no fim. Vida/XP/loot seguem o fluxo normal dos monstros (o servidor conhece os ids via extraMob).
   Caídos, vitória e baús chegam em `iv` no sync. A aba Invasão da Jornada (engage_ui.js) usa html() e click(). Números e peças: horda.js; desenhos: pixelicon.js (PX.hordaArt). */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), H = window.Horda, N = 10;
    let info = null, recv = 0, lastFetch = 0, announced = -1, warned = -1, spawnedFor = -1, busy = false;
    let skew = 0; const NOW = () => Date.now(), SN = () => Date.now() + skew;
    const ready = () => typeof gameMaps !== 'undefined' && typeof npcDB !== 'undefined' && typeof player !== 'undefined' && player;
    const inGame = () => { try { return ready() && !!currentUser && $('login-overlay').style.display === 'none'; } catch (e) { return false; } };
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fn = (n) => (window.fmtNum ? fmtNum(n) : String(n)), nameOf = (n) => { try { return itemLabel(n); } catch (e) { return n; } }, sound = (k) => { try { Sfx.play(k); } catch (e) { } };
    async function fetchInfo(force) {
        if (busy || (!inGame() && !window._ivTest) || (!force && NOW() - lastFetch < 25000) || (typeof isOfflineMode !== 'undefined' && isOfflineMode && !window._ivTest)) return; busy = true; lastFetch = NOW();
        try { const r = await api('/engage', { a: 'state' }); if (r && typeof r.now === 'number') skew = r.now - NOW(); if (r && r.ok !== false && r.invasion !== undefined) { info = r.invasion; recv = NOW(); } if (r && r.inv) setInv(r.inv); } catch (e) { } busy = false;
    }

    /* ---------- o que o servidor conta no sync: hora . caídos . venceu . ajudei . limite do dia . baús ---------- */
    let sg = null, who = '', S = { h: 0, down: 0, won: 0, mine: 0, full: 0, chests: 0 }, inv = null, wonSeen = -1;
    const sig = () => { if (typeof currentUser !== 'undefined' && who !== currentUser) { who = currentUser; sg = null; inv = null; S = { h: 0, down: 0, won: 0, mine: 0, full: 0, chests: 0 }; } return sg; };
    function onSync(d) {
        if (!d || d.iv === undefined) return; const old = S, first = sg === null; sg = d.iv; const v = d.iv ? d.iv.split('.').map(Number) : []; S = { h: v[0] || 0, down: v[1] || 0, won: v[2] || 0, mine: v[3] || 0, full: v[4] || 0, chests: v[5] || 0 };
        if (S.won && wonSeen !== S.h) { wonSeen = S.h; if (!first) victory(); }
        if (S.mine && !old.mine && old.h === S.h && !S.won) say('Você está ajudando nesta invasão. Se os dez caírem, tem baú para você.', '#ffb45a');
        if (S.chests !== old.chests) { fetchInfo(true); } hud();
    }
    function setInv(v) { inv = v; grantBanner(); chip(); }
    const say = (t, c) => { try { setActionText(t, c || '#ffb45a'); } catch (e) { } };
    function victory() {
        const where = info && info.mapName ? info.mapName : ''; sound('quest');
        if (S.full) return ann('Invasão vencida' + (where ? ' em ' + where : '') + '! Você já ganhou os ' + H.RULES.PER_DAY + ' baús de hoje.');
        if (S.mine) return ann('Invasão vencida' + (where ? ' em ' + where : '') + '! Seu baú chegou: toque em Baú da invasão.'); ann('Invasão vencida' + (where ? ' em ' + where : '') + '.');
    }

    /* ---------- invasores no mapa ---------- */
    const rnd = (seed) => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
    /* só lugares a que se chega andando (o maior pedaço livre do mapa) e em terra firme para quem não nada: se um invasor nascesse preso, ninguém venceria a invasão */
    function reach(m) {
        const W = m.width || 1600, H0 = m.height || 1200, G = pfBlockedFn(m.entities || [], W, H0), n = G.cols * G.rows, comp = new Int32Array(n); let best = 0, size = 0, c = 0;
        for (let i = 0; i < n; i++) { if (comp[i] || G.grid[i]) continue; c++; let k = 0; const q = [i]; comp[i] = c; while (q.length) { const j = q.pop(), x = j % G.cols, y = (j / G.cols) | 0; k++; if (x && !comp[j - 1] && !G.grid[j - 1]) { comp[j - 1] = c; q.push(j - 1); } if (x < G.cols - 1 && !comp[j + 1] && !G.grid[j + 1]) { comp[j + 1] = c; q.push(j + 1); } if (y && !comp[j - G.cols] && !G.grid[j - G.cols]) { comp[j - G.cols] = c; q.push(j - G.cols); } if (y < G.rows - 1 && !comp[j + G.cols] && !G.grid[j + G.cols]) { comp[j + G.cols] = c; q.push(j + G.cols); } } if (k > size) { size = k; best = c; } }
        return (x, y) => comp[Math.min(G.rows - 1, Math.max(0, (y / PF_CELL) | 0)) * G.cols + Math.min(G.cols - 1, Math.max(0, (x / PF_CELL) | 0))] === best;
    }
    function spots(m, d, ids) {
        const W = m.width || 1600, H0 = m.height || 1200, w = d.w || 30, h = d.h || 30, r = rnd(ids[0]);
        const ents = (m.entities || []).filter((o) => o && o.active !== false && o.type !== 'paint' && o.type !== 'ground_item' && o.type !== 'enemy' && o.type !== 'npc');
        const hit = (x, y) => ents.some((o) => x < o.x + (o.w || 30) + 12 && x + w > o.x - 12 && y < o.y + (o.h || 30) + 12 && y + h > o.y - 12);
        let ok = () => true; try { ok = reach(m); } catch (e) { } const wet = (x, y) => { try { return Art.isWater(m, x, y); } catch (e) { return false; } }, fine = (x, y) => ok(x + w / 2, y + h - 4) && !wet(x + w / 2, y + h - 3);
        const homes = (m.entities || []).filter((o) => o && o.type === 'enemy' && !o.iv).map((o) => [o.homeX !== undefined ? o.homeX : o.x, o.homeY !== undefined ? o.homeY : o.y]).filter((p) => fine(p[0], p[1]));   // último recurso: a casa de um bicho do próprio mapa
        return ids.map((id, i) => {
            for (let k = 0; k < 60; k++) { const x = 60 + r() * (W - 120 - w), y = 60 + r() * (H0 - 120 - h); if (!hit(x, y) && fine(x, y)) return { x: Math.round(x), y: Math.round(y) }; }
            if (homes.length) { const p = homes[i % homes.length]; return { x: Math.round(p[0]), y: Math.round(p[1]) }; } return { x: Math.round(W / 2 + r() * 80), y: Math.round(H0 / 2 + r() * 80) };
        });
    }
    function spawn(i) {
        const m = gameMaps[i.map], d = npcDB[i.sp]; if (!m || !d) return; if (!m.entities) m.entities = [];
        const sp = spots(m, d, i.ids);
        i.ids.forEach((id, k) => { if (m.entities.some((o) => o && o.id === id)) return; m.entities.push({ id, type: 'enemy', dbKey: i.sp, name: d.name + ' da Invasão', force: i.dmg || 1, x: sp[k].x, y: sp[k].y, w: d.w || 30, h: d.h || 30, hp: i.hp || d.hp, maxHp: i.hp || d.hp, attackCooldown: 0, active: true, wb: true, iv: true, homeX: sp[k].x, homeY: sp[k].y }); });
    }
    function clear() { for (const k in gameMaps) { const m = gameMaps[k]; if (m && m.entities) { for (let j = m.entities.length - 1; j >= 0; j--) if (m.entities[j] && m.entities[j].iv) m.entities.splice(j, 1); } } spawnedFor = -1; }

    /* ---------- na tela: placar da invasão e botão do baú ---------- */
    let note = '', noteTill = 0; function ann(t) { note = t; noteTill = NOW() + 7000; hud(); }   // o aviso ocupa o lugar do placar por alguns segundos, inteiro (sem cortar o nome do mapa)
    let box = null, btn = null, last = '';
    function build() {
        const gc = $('game-container'); if (!gc) return false; css(); box = document.createElement('div'); box.id = 'inv-hud'; box.style.display = 'none'; gc.appendChild(box);
        box.innerHTML = '<span class="iv-tx"></span><button type="button">Guia</button>'; box.lastChild.onclick = (e) => { e.currentTarget.blur(); const v = live(); if (v && window.Guia) Guia.start(v.map, { kind: 'inv', from: v.from }); hud(); };
        btn = document.createElement('button'); btn.id = 'inv-chest'; btn.type = 'button'; btn.style.display = 'none'; btn.onclick = () => { btn.blur(); showChest(); }; gc.appendChild(btn); return true;
    }
    function hud() {
        if (!box && !build()) return; const show = (h) => { if (h !== last) { last = h; box.firstChild.innerHTML = h; } const v = live(); box.lastChild.style.display = v && window.Guia && v.map !== currentMap && Guia.to() !== v.map ? '' : 'none'; box.style.display = h ? '' : 'none'; };
        if (!inGame()) return show(''); const talk = NOW() < noteTill; box.classList.toggle('talk', talk); if (talk) return show('<span>' + esc(note) + '</span>'); if (!info) return show('');
        const left = info.active ? info.until - SN() : info.from - SN(), t = Math.max(0, Math.floor(left / 1000)), tt = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), here = S.h === Math.floor(info.from / 3600000);
        if (!info.active) return show(left > 300000 ? '' : `Invasão de <b>${esc(info.name)}</b> em ${esc(info.mapName)} começa em ${tt}`);
        if (won() || (info.active && left <= 0)) return show('');   // venceu: o aviso da vitória já falou por alguns segundos; o baú fica no botão até ser aberto
        const down = here ? S.down : 0; show(`Invasão: <b>${esc(info.name)}</b> em ${esc(info.mapName)}<span class="iv-pips">${'<i class="x"></i>'.repeat(down)}${'<i></i>'.repeat(Math.max(0, N - down))}</span>${tt}` + (here && S.mine ? '<em>Você ajudou</em>' : ''));
    }
    /* a invasão de que o aviso está falando (acontecendo, ou a 5 minutos de começar): para o guia (guia.js) e o mapa-múndi */
    const live = () => { const now = SN(); return info && gameMaps[info.map] && now < info.until && (info.active || info.from - now <= 300000) && !won() ? info : null; };
    const won = () => !!info && wonSeen === Math.floor(info.from / 3600000);   // esta invasão já foi vencida (vale mesmo depois que o servidor passa para a próxima hora)
    const art = (k, px) => { try { return '<img class="iv-art" alt="" draggable="false" src="' + PX.hordaArt(k).toDataURL() + '" style="width:' + px + 'px;height:' + px + 'px">'; } catch (e) { return ''; } };
    function chip() {
        if (!btn && !build()) return; const n = inGame() ? S.chests || (inv && inv.chests.length) || 0 : 0; if (!n) { btn.style.display = 'none'; return; }
        const s = String(n); if (btn._n !== s) { btn._n = s; btn.innerHTML = art('chest', 40) + '<span>Baú da invasão' + (n > 1 ? '<b>' + n + '</b>' : '') + '</span>'; } btn.style.display = '';
    }
    function tick() {
        if (!ready()) return; fetchInfo();
        if (info && info.active && info.until > SN()) {
            if (announced !== info.from) { announced = info.from; if (!S.won) ann(`Invasão de ${info.name} em ${info.mapName}! Se os dez caírem, quem ajudou ganha um baú.`); }
            if (spawnedFor !== info.from && npcDB[info.sp] && gameMaps[info.map]) { spawn(info); spawnedFor = info.from; }
        } else {
            if (spawnedFor !== -1) clear();
            if (info && !info.active && info.from - SN() < 125000 && warned !== info.from) { warned = info.from; ann(`Uma invasão de ${info.name} começa em 2 minutos em ${info.mapName}.`); }
        }
        hud(); chip(); document.querySelectorAll('[data-ivt]').forEach((e) => { e.textContent = clock(e.dataset.ivt - SN()); });
    }

    /* ---------- peças ---------- */
    function merge() { if (!H) return; for (const k of Object.keys(H.ITEMS)) if (!itemDB[k]) { itemDB[k] = Object.assign({}, H.ITEMS[k], { req: Object.assign({}, H.ITEMS[k].req) }); try { if (window.Content && Content.mark) Content.mark(); } catch (e) { } } }
    function grantBanner() {   // o estandarte é móvel: quem tem recebe um no Estoque da casa (o servidor confere no salvamento)
        if (!inv || !inv.got.includes('estandarte') || !ready() || (window.World2 && World2.decorOpen && World2.decorOpen())) return; const K = H.PIECES.estandarte.home;
        if (!player.house || !Array.isArray(player.house.items)) player.house = { items: [] }; const h = player.house; if (!h.stock || typeof h.stock !== 'object') h.stock = {};
        if (h.stock[K] > 0 || h.items.some((x) => x && x.k === K)) return; h.stock[K] = 1; try { saveDataLogic(); } catch (e) { }
    }
    const RAR = () => (window.Rarity ? Rarity.COLORS[3] : '#c07aff');
    function stats(id) {
        const it = H.ITEMS[H.PIECES[id].item]; if (!it) return '<span>Decoração da casa</span>'; const d = (typeof itemDB !== 'undefined' && itemDB[it.name]) || it, L = (window.Stats && Stats.LABEL) || {}, F = (window.Stats && Stats.FMT) || {}, o = [];
        if (d.bonusDmg) o.push(['Dano', '+' + d.bonusDmg]); if (d.defBonus) o.push(['Defesa', '+' + d.defBonus]); ['crit', 'critDmg', 'moveSpd', 'atkSpd', 'lifesteal', 'dr'].forEach((k) => { if (d[k]) o.push([L[k] || k, F[k] ? F[k](d[k]) : '+' + d[k]]); });
        return o.map((s) => '<span>' + esc(s[0]) + ' <b>' + esc(s[1]) + '</b></span>').join('');
    }
    const reqText = (id) => { const it = H.ITEMS[H.PIECES[id].item], q = it && it.req; return q ? 'Pede ' + ({ combat: 'Combate', defence: 'Defesa', cmb: 'nível de combate' })[q.skill] + ' ' + q.lvl : 'Vai para o Estoque da casa'; };

    /* ---------- aba Invasão da Jornada ---------- */
    const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    function html(st) {
        const v = (st && st.inv) || inv; if (!v) return '<div class="hub-row lock"><div class="g">Carregando…</div></div>'; if (st && st.inv) inv = st.inv;
        const live = info && info.active, now = !info ? 'A próxima começa na hora cheia.' : live ? (v.won ? '<b>Invasão vencida</b> em ' + esc(info.mapName) + '.' : '<b>' + esc(info.name) + '</b> em ' + esc(info.mapName) + ': ' + v.down + ' de ' + N + ' já caíram. Acaba em <span data-ivt="' + info.until + '">' + clock(info.until - SN()) + '</span>.') : 'Invasão de <b>' + esc(info.name) + '</b> em ' + esc(info.mapName) + ' começa em <span data-ivt="' + info.from + '">' + clock(info.from - SN()) + '</span>.';
        const help = live && !v.won ? '<small>' + (v.helped ? 'Você já ajudou o bastante para ganhar o baú.' : 'Para ganhar o baú, tire ' + fn(v.goal) + ' de vida dos invasores. Você tirou ' + fn(Math.min(v.goal, v.mine)) + '.') + '</small>' : '<small>Derrubem os dez invasores em 15 minutos. Todo mundo que ajudou ganha um baú.</small>';
        let h = '<div class="hub-row"><div class="g">' + now + help + '</div></div>';
        h += '<div class="iv-two"><div class="iv-card">' + art('shard', 52) + '<div class="g"><b>Estilhaços da Horda</b><div class="hub-bar"><i style="width:' + Math.min(100, v.frags / v.need * 100) + '%"></i></div><small>' + (v.frags >= v.need ? 'Você tem ' + fn(v.frags) + '. Cada peça gasta ' + v.need + '.' : v.frags + ' de ' + v.need + ' para montar uma peça') + '</small></div></div>' +
            '<div class="iv-card">' + art('chest', 52) + '<div class="g"><b>Baús de hoje: ' + v.today + ' de ' + v.cap + '</b>' + (v.chests.length ? '<small>' + (v.chests.length > 1 ? v.chests.length + ' fechados' : '1 fechado') + '</small><button class="hb go" data-e="x" data-iv="chest">Abrir</button>' : '<small>Volta a zero em ' + Math.floor(v.dayLeft / 3600000) + 'h ' + Math.floor(v.dayLeft % 3600000 / 60000) + 'min</small>') + '</div></div></div>';
        h += '<h4>Peças da Horda</h4><div class="iv-grid">' + H.IDS.map((id) => { const p = H.PIECES[id], got = v.got.includes(id); return '<div class="iv-piece' + (got ? ' got' : '') + '">' + art(id, 64) + '<div class="g"><b style="color:' + RAR() + '">' + esc(p.item) + '</b><small>' + esc(p.d) + '</small><div class="iv-st">' + stats(id) + '</div><small>' + reqText(id) + '</small></div>' + (got ? '<span class="iv-ok">Já é sua</span>' : '<button class="hb go" data-e="x" data-iv="craft" data-id="' + id + '"' + (v.frags >= v.need ? '' : ' disabled') + '>Montar</button>') + '</div>'; }).join('') + '</div>';
        return h + '<div class="iv-foot">Todo baú traz moedas e poções. Em ' + Math.round(H.RULES.SHARD * 100) + ' de cada 100 vem também um estilhaço, e em 1 de cada ' + fn(Math.round(1 / H.RULES.WHOLE)) + ', uma peça inteira. Estilhaços e peças são só seus: não dá para vender nem trocar.</div>';
    }
    let acting = false;
    async function act(b) { if (acting) return null; acting = true; try { const r = await api('/engage', b); if (r && r.state) setInv(r.state); return r; } catch (e) { return null; } finally { acting = false; } }
    async function click(el) {
        if (el.dataset.iv === 'chest') return showChest(); const id = el.dataset.id, p = H.PIECES[id]; if (!p) return;
        if (!await gameConfirm('Gastar ' + H.RULES.NEED + ' estilhaços para montar: ' + p.item + '? A peça é só sua e não pode ser vendida nem trocada.', { title: 'Montar peça', ok: 'Montar' })) return;
        const r = await act({ a: 'icraft', id }); if (!r || !r.ok) return say((r && r.error) || 'Sem conexão. Tente de novo.', '#e74c3c'); party(id, 'Você juntou os estilhaços e montou a peça.'); if (window.Engage) Engage.refresh(true);
    }
    function party(id, text) {
        const p = H.PIECES[id]; try { closeModal(); } catch (e) { } if (window.RoyalFavor && RoyalFavor.ceremony) RoyalFavor.ceremony(p.item, text + (p.home ? ' Está no Estoque da sua casa.' : ' Ela chega pelo correio.'), { html: art(id, 160) }); try { if (window.Hub && Hub.claimMail) Hub.claimMail(); } catch (e) { }
    }

    /* ---------- abrir o baú ---------- */
    async function showChest() {
        if (!inv || !inv.chests.length) { await fetchInfo(true); if (!inv || !inv.chests.length) return; } const c = inv.chests[0], more = inv.chests.length - 1;
        openModal('<div id="iv-open"><div class="iv-stage"><i></i>' + art('chest', 160) + '</div><h3>Baú da invasão</h3><p>' + esc(c.map) + ', nível ' + c.lv + (more ? '. Você tem mais ' + more + ' para abrir.' : '.') + '</p><div class="iv-loot"></div><div class="iv-btns"><button class="hb" data-x="1">Depois</button><button class="hb go" data-o="1">Abrir</button></div></div>');
        const b = $('custom-modal-box'); b.dataset.social = '0'; b.dataset.hub = ''; b.style.cssText = 'width:min(94vw,430px)';
        b.onclick = async (e) => {
            const q = e.target.closest('button'), o = $('iv-open'); if (!q || !o) return; if (q.dataset.x) return closeModal(); if (q.dataset.n) return showChest(); if (!q.dataset.o || q.disabled) return;
            q.disabled = true; const st = o.querySelector('.iv-stage'); st.classList.add('shake'); sound('chest'); const [r] = await Promise.all([act({ a: 'iopen', id: c.id }), new Promise((k) => setTimeout(k, 650))]); if (!$('iv-open') || $('iv-open') !== o) return;
            if (!r || !r.ok) { st.classList.remove('shake'); q.disabled = false; say((r && r.error) || 'Sem conexão. O baú continua guardado, tente de novo.', '#e74c3c'); if (r && r.code === 'DONE') { closeModal(); fetchInfo(true); } return; }
            st.className = 'iv-stage open'; st.innerHTML = '<i></i>' + art('chest_open', 160); sound('coin'); reveal(o, r);
        };
    }
    function reveal(o, r) {
        const row = (img, t, c) => '<div class="' + (c || '') + '">' + img + '<span>' + t + '</span></div>', ic = (n) => { try { return Icons.html(n, 36); } catch (e) { return ''; } };
        o.querySelector('.iv-loot').innerHTML = row(ic('Coins'), fn(r.coins) + ' moedas') + r.items.map((x) => row(ic(x[0]), x[1] + '× ' + esc(nameOf(x[0])))).join('') + (r.shard ? row(art('shard', 36), '1 ' + H.SHARD, 'hot') : '') + (r.whole ? row(art(r.whole, 36), esc(H.PIECES[r.whole].item), 'epic') : '');
        const n = inv ? inv.chests.length : 0; o.querySelector('p').textContent = r.shard ? 'Você tem ' + inv.frags + ' de ' + inv.need + ' estilhaços.' : 'Desta vez não veio estilhaço. Você tem ' + (inv ? inv.frags : 0) + ' de ' + H.RULES.NEED + '.';
        o.querySelector('.iv-btns').innerHTML = n ? '<button class="hb" data-x="1">Fechar</button><button class="hb go" data-n="1">Abrir outro (' + n + ')</button>' : '<button class="hb go" data-x="1">Fechar</button>';
        try { if (window.Hub && Hub.claimMail) Hub.claimMail(); } catch (e) { } chip(); if (r.whole && !r.dup) setTimeout(() => party(r.whole, 'Que sorte! Veio inteira no baú da invasão.'), 1400);
    }

    function css() {
        if ($('inv-css')) return; const s = document.createElement('style'); s.id = 'inv-css'; s.textContent = `
        #inv-hud{position:absolute;left:50%;top:132px;transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:7px;padding:4px 12px;border-radius:10px;font:600 .78rem sans-serif;color:#ffe9c9;background:linear-gradient(#5a2a14ee,#2c1209ee);border:2px solid #e67e22;box-shadow:0 2px 8px #0009;pointer-events:none;white-space:nowrap}#inv-hud b{color:#ffc98a}.iv-tx{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}#inv-hud.talk .iv-tx{display:block}#inv-hud em{font-style:normal;padding:0 7px;border-radius:7px;background:#2f6a3a;color:#d8ffd8;font-size:.7rem}
        #inv-hud.talk{white-space:normal;width:max-content;max-width:430px;text-align:center;line-height:1.35}html.touch #inv-hud.talk{white-space:normal;max-width:300px!important}.iv-pips{display:inline-flex;gap:3px}.iv-pips i{width:7px;height:10px;background:#ff8a2a;border:1px solid #2c1209;box-shadow:inset 0 2px 0 #ffd08a}.iv-pips i.x{background:#6a5046;box-shadow:none}
        #inv-chest{position:absolute;right:14px;top:112px;z-index:58;display:flex;align-items:center;gap:8px;padding:3px 14px 3px 8px;border-radius:12px;border:2px solid #ff9d3a;background:linear-gradient(#6a2f16,#30140a);color:#ffe9c9;font:700 .82rem sans-serif;cursor:pointer;box-shadow:0 3px 14px #000a}#inv-chest:hover{filter:brightness(1.2)}#inv-chest b{margin-left:7px;padding:0 7px;border-radius:8px;background:#ff9d3a;color:#2c1209}#inv-chest .iv-art{animation:ivHop 2.6s ease-in-out infinite}
        html:not(.touch) :is(#inv-hud,#inv-chest){zoom:var(--ui)}html.touch #inv-hud{font-size:.6rem;gap:7px;padding:2px 8px;max-width:100%!important}html.touch #inv-hud .iv-tx{flex-wrap:wrap;justify-content:center;gap:0 5px;line-height:1.35;white-space:normal}html.touch #inv-hud em{display:none}html.touch .iv-pips i{width:4px;height:7px}html.touch .iv-grid{grid-template-columns:1fr}html.touch #inv-chest{right:auto;left:8px;top:88px;font-size:.66rem;padding:1px 10px 1px 5px}html.touch #inv-chest .iv-art{width:28px!important;height:28px!important}
        .iv-art{image-rendering:pixelated;flex:none}.iv-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}.iv-card{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;border:1px solid #a8562a;background:linear-gradient(100deg,#4a2010,#2a140c)}.iv-card .g{flex:1;min-width:0}.iv-card small{display:block;font-size:.74rem;opacity:.85;margin-top:3px}.iv-card .hb{margin-top:5px}
        .iv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:8px}.iv-piece{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;border:1px solid #6a4c22;background:#ffffff0a}.iv-piece .g{flex:1;min-width:0}.iv-piece small{display:block;font-size:.73rem;line-height:1.35;opacity:.85}.iv-piece.got{border-color:#7bd68f}.iv-ok{color:#7bd68f;font-size:.74rem;white-space:nowrap}.iv-st{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}.iv-st span{padding:1px 6px;border-radius:6px;background:#0005;border:1px solid #6a4c22;font-size:.7rem}.iv-st b{color:#8fe0a0}.iv-foot{margin:10px 2px 2px;font-size:.76rem;line-height:1.45;opacity:.85}
        #iv-open{text-align:center}#iv-open h3{margin:8px 0 2px;color:#ffc98a}#iv-open p{margin:2px 0 8px;font-size:.84rem;opacity:.9}.iv-stage{position:relative;height:190px;display:grid;place-items:center;overflow:hidden;border-radius:12px;border:2px solid #a8562a;background:radial-gradient(circle at 50% 60%,#7a3416,#30140a 62%,#180a06)}.iv-stage .iv-art{position:relative}.iv-stage>i{position:absolute;left:50%;top:56%;width:440px;height:440px;margin:-220px;border-radius:50%;opacity:0;background:repeating-conic-gradient(#ffb45a38 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 14%,transparent 62%);mask:radial-gradient(circle,#000 14%,transparent 62%)}.iv-stage.open>i{opacity:1;animation:ivSpin 26s linear infinite}.iv-stage.shake .iv-art{animation:ivShake .16s linear infinite}
        .iv-loot{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}.iv-loot div{display:flex;align-items:center;gap:6px;padding:4px 10px 4px 5px;border-radius:9px;border:1px solid #6a4c22;background:#0004;font-size:.82rem;animation:ivPop .3s both}.iv-loot div:nth-child(2){animation-delay:.12s}.iv-loot div:nth-child(3){animation-delay:.24s}.iv-loot div:nth-child(n+4){animation-delay:.42s}.iv-loot img{image-rendering:pixelated}.iv-loot .hot{border-color:#ff9d3a;background:#6a2f1688}.iv-loot .epic{border-color:#c07aff;background:#4a2a6a88}.iv-btns{display:flex;gap:8px;justify-content:center;margin-top:12px}.iv-btns .hb{padding:8px 18px;font-size:.84rem}
        @keyframes ivSpin{to{transform:rotate(360deg)}}@keyframes ivShake{0%,100%{transform:translateX(-3px) rotate(-1.5deg)}50%{transform:translateX(3px) rotate(1.5deg)}}@keyframes ivPop{from{opacity:0;transform:translateY(-16px) scale(.7)}}@keyframes ivHop{0%,86%,100%{transform:none}92%{transform:translateY(-3px)}}
        @media(max-width:700px){.iv-two{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){.iv-stage>i,.iv-stage .iv-art,#inv-chest .iv-art,.iv-loot div{animation:none!important}}`; document.head.appendChild(s);
    }
    setInterval(tick, 1000);
    window.Invasao = { info: () => info, live, now: SN, sig, onSync, merge, html, click, open: showChest, spots, state: () => inv, refresh: () => fetchInfo(true) };   // now = relógio do servidor (também usado por ninfas.js)
})();
